import { settle } from '../game.mjs';

export const name = 'settings page';
export const look = true;

export async function run({ page, check, install, pictures }) {
  await page.evaluate(() => localStorage.setItem('BCRoomLight', '{"air":false}'));
  await install();
  check(
    'settings from before the new name still count',
    await page.evaluate(() => BCGO.settings.air === false && BCGO.settings.soft === true),
  );
  const button = await page.evaluate(() => PreferenceExtensionsSettings.BCGO.ButtonText);
  check('the button in the list says what it is', button === 'BCGO Settings', button);
  // One page after the other, as a player does: the game opens its own first page late.
  await page.evaluate(() => CommonSetScreen('Character', 'Preference'));
  await page.waitForFunction(() => PreferenceSubscreen?.name === 'Main');
  await page.evaluate(async () => {
    await PreferenceSubscreenExtensionsOpen('BCGO');
  });
  await settle(page);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${pictures}/settings.png` });
  const click = (x, y) => page.mouse.click(x * 0.8, y * 0.8);
  const isNew = () =>
    page.evaluate(() => [
      BCGO.settings.look,
      document.documentElement.classList.contains('bcgo-look'),
      MainCanvas.getImageData(1500, 60, 1, 1).data[0] < 100,
    ]);
  const looks = [];
  for (let i = 0; i < 3; i++) {
    looks.push(await isNew());
    if (i < 2) await click(172, 158); // the look, off and on again
    await page.waitForTimeout(300);
  }
  check(
    'the switch for the look works at once',
    looks.join('|') === 'true,true,true|false,false,false|true,true,true',
    looks.join('|'),
  );
  // The first part, the last part, the wardrobe switch, and Strong.
  for (const row of [1, 9, 10]) await click(172, 158 + 49 * row);
  await click(1015, 859);
  /** Drags the knob of a slider to its left or right end. */
  const drag = async (slider, end) => {
    const box = await page.locator(`#bcgo-${slider}`).boundingBox();
    const y = box.y + box.height / 2;
    const at = await page.evaluate((id) => {
      const { value, min, max } = document.getElementById(id);
      return (value - min) / (max - min);
    }, `bcgo-${slider}`);
    await page.mouse.move(box.x + 16 + at * (box.width - 32), y);
    await page.mouse.down();
    await page.mouse.move(end === 'left' ? box.x - 20 : box.x + box.width + 20, y, { steps: 5 });
    await page.mouse.up();
  };
  const usual = await page.evaluate(() => [BCGO.settings.breath, BCGO.settings.pace]);
  await drag('breath', 'left');
  await drag('pace', 'right');
  await drag('volume', 'left');
  await page.waitForTimeout(200);
  const saved = await page.evaluate(() => [
    JSON.parse(localStorage.getItem('BCGO')),
    { ...BCGO.settings },
  ]);
  check(
    'clicks change the settings and are remembered',
    saved.every(
      (s) =>
        s &&
        s.look === true &&
        s.light === false &&
        s.sharp === false &&
        s.shadows === true &&
        s.motion === true &&
        s.plainWardrobe === true &&
        s.strength === 2,
    ),
    JSON.stringify(saved),
  );
  check(
    'the sliders move, and are remembered',
    usual.join() === '60,9' &&
      saved.every((s) => s.breath === 0 && s.pace === 20 && s.volume === 0),
    JSON.stringify([usual, saved]),
  );
  check(
    'nothing about it is sent to the server',
    await page.evaluate(() => !JSON.stringify(fakeSocket.sent).includes('BCGO')),
  );
  await click(1860, 120);
  await page.waitForTimeout(500);
  check(
    'the exit button leaves the page, and takes the sliders away',
    await page.evaluate(
      () => PreferenceExtensionsCurrent === null && !document.querySelector('input[id^=bcgo]'),
    ),
  );
}
