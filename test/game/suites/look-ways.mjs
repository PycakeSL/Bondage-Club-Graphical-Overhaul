import { enterRoom, settle } from '../game.mjs';
import { openPage } from '../pages.mjs';

export const name = 'look: ways to a room';
export const look = true;

const SCALE = 0.8; // the window is 1600 wide, the game counts 2000

/** Runs inside the game's page: notes what a click leads to, instead of going there. */
function addSpies() {
  window.done = [];
  const note = (name, as = (...args) => args.map((arg) => arg?.Name ?? arg)) => {
    window[name] = (...args) => void done.push([name, ...as(...args)].join(' '));
  };
  for (const name of [
    ...['MainHallWalk', 'MainHallMoveToChatSelect', 'MainHallOpenChangelog', 'ChatSelectExit'],
    ...['InformationSheetLoadCharacter', 'CharacterAppearanceLoadCharacter', 'CharacterSetCurrent'],
    ...['CraftingShowScreen', 'confirm', 'ChatSelectStartSearch', 'AudioPlayInstantSound'],
  ])
    note(name);
  /**
   * What the game itself draws as buttons. Not their middle: the button for the full screen
   * lies over the middle of the bell.
   */
  window.readGame = () => {
    const found = [];
    const { DrawButton } = window;
    window.DrawButton = (x, y, w, h, label, color, image, hint, off) =>
      found.push({ x: x + 20, y: y + 20, name: label || hint || image, off: !!off });
    DrawProcess(CurrentTime);
    window.DrawButton = DrawButton;
    return found;
  };
  /** Every text on the game's picture, and where it is. */
  window.readTexts = () => {
    const found = [];
    const { fillText } = MainCanvas;
    MainCanvas.fillText = function (text, x, y, limit) {
      const width = Math.min(limit ?? 2000, this.measureText(text).width);
      const left = { center: x - width / 2, right: x - width }[this.textAlign] ?? x;
      found.push({ text, x: left + width / 2, y, left, right: left + width });
      return fillText.call(this, text, x, y, limit);
    };
    DrawProcess(CurrentTime);
    delete MainCanvas.fillText;
    return found;
  };
}

/** Installs the plugin, and says how to click and how to compare what a page can do. */
async function start({ page, check, install }) {
  await install();
  await enterRoom(page, { people: 1 });
  await page.evaluate(() => (SarahRoomAvailable = true));
  const switchLook = async (on) => {
    await page.evaluate((on) => {
      BCGO.settings.look = on;
      DrawProcess(CurrentTime);
      DrawProcess(CurrentTime);
    }, on);
    await page.waitForTimeout(200);
  };
  const click = async ({ x, y }) => {
    await page.mouse.click(x * SCALE, y * SCALE);
    return page.evaluate(() => {
      const what = done.splice(0).join(', ');
      // The bell calls a maid, who would soon take over the screen.
      MainHallStartEventTimer = MainHallNextEventTimer = null;
      return what;
    });
  };
  /** What the buttons of the game do, by their names, in the game's own look. */
  async function readBefore() {
    await switchLook(false);
    const game = await page.evaluate(() => readGame());
    const before = {};
    for (const one of game)
      before[one.name.replace(/^Bondage Club (?=[CEM])/, '')] = await click(one);
    await switchLook(true);
    return { game, before };
  }
  /** Clicks words, and tells what each of them did. */
  async function clickAll(words) {
    const did = {};
    for (const word of words) did[word.text] = await click(word);
    return did;
  }
  const texts = () => page.evaluate(() => readTexts());

  /** The words do everything that the buttons did, and nothing else does anything. */
  async function compare(title, { count, doing = count }, { game, before }, after, isTaken) {
    const [was, is] = [before, after].map((did) => Object.values(did).filter(Boolean).sort());
    check(
      `${title}: every button is a word now, and does what it did`,
      game.length === count &&
        was.length === doing &&
        new Set(was).size === doing &&
        String([...new Set(is)]) === String(was),
      JSON.stringify([game.length, was, is]),
    );
    const same = Object.keys(after).filter((name) => name in before);
    check(
      `${title}: words that have kept their names lead to the same places`,
      same.length > 0 && same.every((name) => before[name] === after[name]),
      JSON.stringify(same),
    );
    const old = {};
    for (const one of game) if (!isTaken(one)) old[one.name] = await click(one);
    check(
      `${title}: nothing happens where the buttons used to be`,
      Object.keys(old).length > 0 && !Object.values(old).join(''),
      JSON.stringify(old),
    );
  }

  return { click, clickAll, compare, readBefore, texts };
}

const FOLDERS = ['Games', 'Adventures', 'Places', 'Locked up'];
async function lookAtHall(tools) {
  const { page, check, pictures } = tools;
  const { click, clickAll, compare, readBefore, texts } = await start(tools);
  await openPage(page, 'main hall');
  await page.evaluate(addSpies);
  const own = await readBefore();
  /** The words of the list at the right, and the small ones at the bottom. */
  const words = async () => (await texts()).filter(({ x, y }) => x > 1540 || (y > 915 && x < 700));
  const press = async (name) => click((await words()).find(({ text }) => text === name));
  await page.screenshot({ path: `${pictures}/hall.jpg`, quality: 85 });
  await press('Games'); // is open at first
  const closed = await words();
  const did = await clickAll(closed.filter(({ text }) => !FOLDERS.includes(text)));
  const [sizes, tooLong] = [{}, []];
  for (const folder of FOLDERS) {
    await press(folder);
    const inside = (await words()).filter(({ text }) => !closed.some((one) => one.text === text));
    sizes[folder] = inside.length;
    tooLong.push(...inside.filter(({ right, y }) => right > 1980 || y > 980));
    Object.assign(did, await clickAll(inside));
  }
  await press(FOLDERS.at(-1));
  check(
    'main hall: folders open one at a time, and close again',
    Object.values(sizes).join() === '6,7,8,3' && (await words()).length === closed.length,
    JSON.stringify(sizes),
  );
  await compare(
    'main hall',
    { count: 35 },
    own,
    did,
    ({ x, y }) => x > 1520 || (y > 900 && x < 900),
  );
  check('main hall: no name is too long', !tooLong.length, JSON.stringify(tooLong));
  const others = [
    await click({ x: 1000, y: 500 }),
    await click({ x: 1535, y: 40 }),
    await click({ x: 300, y: 500 }),
  ];
  check(
    'main hall: a click on the player still opens their menu, one beside a word does nothing',
    others.join('|') === 'CharacterSetCurrent Ada||',
    others.join('|'),
  );

  // Another addon adds a button of its own, in the way in which they all do it.
  await page.evaluate(() => {
    const addon = bcModSdk.registerMod({ name: 'Other', fullName: 'Other', version: '1' });
    addon.hookFunction('MainHallDraw', 5, (args, next) => {
      next(args);
      DrawButton(1525, 145, 90, 90, '', 'White', 'Icons/Question.png', 'From another addon');
      DrawButton(1525, 25, 90, 90, '', 'White', 'Icons/Question.png');
    });
    addon.hookFunction('MainHallClick', 5, (args, next) => {
      if (MouseIn(1525, 145, 90, 90)) return void done.push('the addon');
      if (MouseIn(1525, 25, 90, 90)) return void done.push('without a hint');
      return next(args);
    });
  });
  await press('Addons');
  const added = (await words()).find(({ text }) => text === 'From another addon');
  const reached = [await click(added), await click({ x: 1612, y: added.y + 35 })];
  check(
    'main hall: the buttons of another addon work, too',
    reached.join() === 'the addon,without a hint',
    reached.join(),
  );
  await press('Addons');

  const heights = [];
  const panelHeight = () =>
    page.evaluate(() => Math.max(...readTexts().map(({ x, y }) => (x > 1540 ? y : 0))));
  heights.push(await panelHeight());
  await page.evaluate(() => {
    InventoryWear(Player, 'HempRope', 'ItemArms');
    InventoryWear(Player, 'HempRope', 'ItemFeet');
    Player.GameplaySettings.OfflineLockedRestrained = true;
    Player.GameplaySettings.DisableAutoMaid = false;
    CharacterRefresh(Player, false, false);
    window.realTimers = () => {
      MainHallStartEventTimer = CommonTime();
      MainHallNextEventTimer = CommonTime() + 60000;
    };
  });
  await settle(page);
  const tied = await page.evaluate(() => {
    realTimers();
    const bars = [];
    const { DrawProgressBar } = window;
    window.DrawProgressBar = (...args) => (bars.push(args), DrawProgressBar(...args));
    const texts = readTexts().map(({ text }) => text);
    window.DrawProgressBar = DrawProgressBar;
    return { texts, bars: bars.length };
  });
  heights.push(await panelHeight());
  check(
    'main hall: tied up, only a few buttons are left, and the maid is on her way',
    heights[1] < heights[0] - 200 && tied.bars === 1 && tied.texts.length < 10,
    JSON.stringify([heights, tied]),
  );
  await page.screenshot({ path: `${pictures}/hall-tied.jpg`, quality: 85 });
  await page.evaluate(() => {
    InventoryRemove(Player, 'ItemArms');
    InventoryRemove(Player, 'ItemFeet');
    CharacterRefresh(Player, false, false);
  });
}

async function lookAtClubs(tools) {
  const { page, check, pictures } = tools;
  const { click, clickAll, compare, readBefore, texts } = await start(tools);
  await openPage(page, 'which club');
  await page.evaluate(addSpies);
  const own = await readBefore();
  const did = await clickAll(await texts());
  const isTaken = ({ x, y }) => (y > 330 && y < 630) || (y < 110 && (x < 400 || x > 1300));
  await compare('which club', { count: 6, doing: 5 }, own, did, isTaken);
  await page.screenshot({ path: `${pictures}/clubs.jpg`, quality: 85 });
  const refused = await page.evaluate(() => {
    ChatSelectAllowedInFemaleOnly = false;
    const name = TextGet('FemaleOnlyChat').replace('Bondage Club ', '');
    return readTexts().find(({ text }) => text === name);
  });
  check(
    'which club: a club that is closed for the player stays closed',
    (await click(refused)) === '',
  );
}

export const parts = {
  'main hall': lookAtHall,
  'which club': lookAtClubs,
};
