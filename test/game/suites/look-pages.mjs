import { enterRoom } from '../game.mjs';
import { addLegible } from '../legible.mjs';
import { PAGES, openPage } from '../pages.mjs';

export const name = 'look: pages';
export const look = true;

const names = Object.keys(PAGES).filter((name) => !name.startsWith('preferences'));
/** The pages from this one up to that one, which is in the next part. */
const pages = (from, to) => (tools) =>
  checkPages(tools, names.slice(names.indexOf(from), to && names.indexOf(to)));

export const parts = {
  people: pages(names[0], 'profile'),
  'about you and the room': pages('profile', 'crafting'),
  'places in the club': pages('crafting'),
};

/** Laid out anew: these may move. */
const MOVED = [
  ...['chat room', 'room settings', 'customizing a room', 'blocking things in a room'],
  ...['main hall', 'main hall, tied up', 'which club', 'looking for a room', 'more about a room'],
  ...['hiding rooms', 'help with hiding rooms', 'title', 'profile', 'your profile'],
  'your profile, full of things',
];
/** All rooms are in one list, where the game has pages. */
const PAGE_BUTTONS = ['chat-search-room-prev-page', 'chat-search-room-next-page'];
const ROOM_BUTTON = /^chat-search-room-(join|page)-button-\d+$/;
/** Every text can be read, and everything is where the game has it. */
export async function checkPages({ page, check, install, pictures }, names) {
  await install();
  await page.evaluate(addLegible);
  await enterRoom(page, { people: 2 });
  const noticed = await page.evaluate(() => {
    const faint = () =>
      readTexts()
        .filter(({ contrast }) => contrast < 3)
        .map(({ text }) => text);
    const written = Object.assign(document.createElement('p'), { textContent: 'dark on dark' });
    written.style = 'position: fixed; z-index: 99; color: #333; background: #222; top: 40%';
    document.body.append(written);
    const { DrawProcess } = window;
    window.DrawProcess = (time) => {
      DrawProcess(time);
      MainCanvas.fillStyle = '#222';
      MainCanvas.fillRect(400, 480, 400, 40);
      MainCanvas.fillStyle = '#333';
      MainCanvas.fillText('drawn dark on dark', 600, 500);
    };
    const seen = faint();
    Object.assign(window, { DrawProcess });
    written.remove();
    return [seen, faint()];
  });
  check(
    'this test notices what cannot be read',
    JSON.stringify(noticed) === '[["drawn dark on dark","dark on dark"],[]]',
    JSON.stringify(noticed),
  );
  for (const name of names) {
    await openPage(page, name);
    const switchLook = async (on) => {
      await page.evaluate((on) => {
        BCGO.settings.look = on;
        DrawProcess(CurrentTime);
        DrawProcess(CurrentTime);
      }, on);
      await page.waitForTimeout(250);
      // Words fade from one colour to the other, which takes longer on a slow computer.
      await page.evaluate(async () => {
        const fades = document.getAnimations().filter((one) => one instanceof CSSTransition);
        await Promise.allSettled(fades.map(({ finished }) => finished));
      });
    };
    await switchLook(false);
    const before = await page.evaluate(() => readPlaces());
    const covered = await page.evaluate(() => findHidden());
    await switchLook(true);
    const after = await page.evaluate(() => readPlaces());
    const texts = await page.evaluate(() => readTexts());
    await page.screenshot({
      path: `${pictures}/page-${name.replace(/\W+/g, '-')}.jpg`,
      quality: 85,
    });
    const faint = texts
      .filter(({ contrast, off }) => contrast < (off ? 2 : 3))
      .map(
        ({ text, x, y, contrast }) =>
          `${text.slice(0, 40)} (${Math.round(x)},${Math.round(y)}: ${contrast.toFixed(1)})`,
      );
    check(
      `${name}: every text can be read`,
      texts.length > 1 && !faint.length,
      `${texts.length} texts, ${faint.length} faint: ${faint.slice(0, 8).join(' | ')}`,
    );
    const cut = await page.evaluate(() => findCut());
    check(`${name}: no letters are cut off`, !cut.length, cut.slice(0, 8).join(' | '));
    if (name === 'chat room') continue; // has a suite of its own
    // What to search for is always in view, so nothing opens it any more.
    const ids = ({ page }) =>
      page.filter(({ isMenu, isOurs }) => !isMenu && !isOurs).map(({ id }) => id);
    const [now, then] = [ids(after), ids(before)];
    const isListed = then.includes(PAGE_BUTTONS[0]);
    const other = [
      now.filter((id) => !then.includes(id) && !(isListed && ROOM_BUTTON.test(id))),
      then.filter((id) => !now.includes(id) && !PAGE_BUTTONS.includes(id)),
    ];
    const bad = (await page.evaluate(() => findHidden())).filter(
      (one) => !covered.some((old) => old.split(' ')[0] === one.split(' ')[0]),
    );
    check(
      `${name}: everything is there, and can be reached`,
      !other.flat().length && !bad.length,
      JSON.stringify([other, bad]),
    );
    if (MOVED.includes(name)) continue;
    // Rows of square buttons take less room. What is below them moves up.
    const hasBar = after.page.some(({ isBar }) => isBar);
    const moved = after.page.filter(({ id, box, isBar }) => {
      const old = before.page.find((one) => one.id === id);
      if (!id || !old || isBar) return false;
      const limit = /button/i.test(id) ? 12 : 30;
      return box.some((n, i) => Math.abs(n - old.box[i]) > (hasBar && i % 2 ? 45 : limit));
    });
    check(
      `${name}: everything is where the game has it`,
      after.buttons.join() === before.buttons.join() && !moved.length,
      JSON.stringify([moved, before.page.filter(({ id }) => moved.some((m) => m.id === id))]),
    );
  }
}
