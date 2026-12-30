// Opens the real game client in a browser, offline, with an invented account in an
// invented room. The fake server lives in server.mjs.
import { chromium } from 'playwright';
import { LOOKS, SHINY, appearance, person } from './people.mjs';

/** Draw with the computer's real graphics card. */
export const CARD = ['--enable-gpu', '--ignore-gpu-blocklist'];
if (process.platform === 'win32') CARD.push('--use-angle=d3d11');

export async function openGame(
  url,
  { width = 1600, height = 800, headed = false, args = process.env.SLOW ? [] : CARD, plugin } = {},
) {
  const browser = await chromium.launch({ headless: !headed, args });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  // Nothing may leave this computer.
  await page.route(
    (target) => !target.href.startsWith(url) && !/^(data|blob):/.test(target.protocol),
    (route) => route.abort(),
  );
  // The login screen and the main hall dress strangers at random, which would mean new
  // pictures to fetch in every run.
  await page.addInitScript(() =>
    document.addEventListener('DOMContentLoaded', () => {
      for (const name of [
        'CharacterAppearanceFullRandom',
        'CharacterFullRandomRestrain',
        'InventoryWearRandom',
      ])
        if (window[name]) window[name] = () => null;
    }),
  );
  // As a userscript manager does it: when the page is read, before the game starts.
  if (plugin)
    await page.addInitScript(
      `document.addEventListener("DOMContentLoaded", () => {\n${plugin}\n});`,
    );
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(
    () => window.fakeSocket?.handlers.LoginResponse && window.CurrentScreen === 'Login',
    null,
    { timeout: 60_000 },
  );
  // Leaving the login screen before it has built its buttons would strand them.
  await page
    .waitForFunction(
      () =>
        document.querySelectorAll('button').length > 3 &&
        !document.body.innerText.includes('MISSING'),
      null,
      { timeout: 10_000 },
    )
    .catch(() => {});
  return { browser, page, errors };
}

export async function login(page) {
  const me = {
    ...person(0),
    Appearance: appearance(LOOKS[4]),
    AccountName: 'TESTACCOUNT',
    Money: 100,
    Owner: '',
    Log: [],
    Skill: [],
    Wardrobe: undefined,
    FriendList: [],
    GhostList: [],
  };
  await page.evaluate((account) => fakeSocket.handlers.LoginResponse[0](account), me);
  await page.waitForFunction(() => ServerIsLoggedIn() && CurrentScreen !== 'Login', null, {
    timeout: 30_000,
  });
  await page.evaluate(() => CommonSetScreen('Online', 'ChatSearch'));
}

export async function enterRoom(
  page,
  server,
  { people = 3, background = 'MainHall', poses = {}, shiny = false } = {},
) {
  const Character = Array.from({ length: people }, (_, i) =>
    person(i, { ActivePose: poses[i] ?? null }, shiny ? SHINY : LOOKS),
  );
  await page.evaluate(
    async (room) => {
      if (ChatRoomData) ChatRoomLeave();
      await CommonSetScreen('Online', 'ChatSearch');
      await ChatRoomSync(room);
    },
    {
      SourceMemberNumber: 100,
      Name: 'Test room',
      Description: '',
      Admin: [100],
      Whitelist: [],
      Ban: [],
      Background: background,
      Limit: 10,
      Game: '',
      Visibility: ['All'],
      Access: ['All'],
      Locked: false,
      Private: false,
      BlockCategory: [],
      Language: 'EN',
      Space: 'X',
      Character,
    },
  );
  await settle(page, server);
}

/** Waits until every picture the game asked for has arrived, and everybody on screen has been drawn with it. */
export async function settle(page, server) {
  const end = Date.now() + 40_000;
  for (let quiet = 0; quiet < 3 && Date.now() < end;) {
    await page.waitForTimeout(150);
    const drawn = await page.evaluate(
      () =>
        DrawLastCharacters.every((c) => !c.MustDraw) &&
        // The shine reads clothes from a store that only starts to load them when asked. Once
        // they are there, the game draws the character again.
        (!window.BCGPlus ||
          DrawLastCharacters.every((c) => BCGPlus.materialsOf(c) !== undefined)) &&
        [...DrawImageCache.cache.values()].every(({ state }) =>
          [CachedImageState.LOADED, CachedImageState.FAILED].includes(state),
        ) &&
        (!ChatRoomData || DrawGetImage(ChatRoomGetBackgroundURL()) !== undefined),
    );
    quiet = drawn && !server.busy() ? quiet + 1 : 0;
  }
}
