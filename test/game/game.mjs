// Opens the real game client in a browser, offline, with an invented account in an
// invented room. The fake server lives in server.mjs.
import { chromium } from 'playwright';
import { LOOKS, SHINY, appearance, person } from './people.mjs';
import { WIDE, WINDOW, openRequests } from './server.mjs';

/** Draw with the computer's real graphics card. */
export const CARD = ['--enable-gpu', '--ignore-gpu-blocklist'];
if (process.platform === 'win32') CARD.push('--use-angle=d3d11');

/** Nothing may leave this computer: for these browsers there is no other. */
export const OFFLINE = '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1';

/** The plugin, with the new look of the screens on or off. Most tests know where the game has everything. */
export const withLook = (plugin, look) => `${plugin}\nBCGO.settings.look = ${look};`;

let windows = 0;
/** What the server calls each page. */
const nameOf = new WeakMap();

export async function openGame(
  url,
  {
    width = 1600,
    height = 800,
    headed = false,
    args = process.env.SLOW ? [] : CARD,
    plugin,
    look = false,
    wide = !!process.env.WIDE,
  } = {},
) {
  const browser = await chromium.launch({ headless: !headed, args: [...args, OFFLINE] });
  const page = await browser.newPage({ viewport: { width, height } });
  nameOf.set(page, `window ${++windows}${wide ? WIDE : ''}`);
  await page.setExtraHTTPHeaders({ [WINDOW]: nameOf.get(page) });
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  // The login screen and the main hall dress strangers at random, which would mean new
  // pictures to fetch in every run. Here they all wear the same.
  await page.addInitScript(
    (clothes) =>
      document.addEventListener('DOMContentLoaded', () => {
        for (const name of ['CharacterFullRandomRestrain', 'InventoryWearRandom'])
          if (window[name]) window[name] = () => null;
        window.CharacterAppearanceFullRandom = (C) => {
          for (const { Group, Name, Color } of [
            { Group: 'BodyStyle', Name: 'Original' },
            ...clothes,
          ])
            InventoryWear(C, Name, Group, Color, undefined, undefined, undefined, false);
          CharacterRefresh(C, false, false);
        };
        window.CharacterArchetypeClothes = () => {};
      }),
    appearance(LOOKS[1]),
  );
  // As a userscript manager does it: when the page is read, before the game starts.
  if (plugin)
    await page.addInitScript(
      `document.addEventListener("DOMContentLoaded", () => {\n${withLook(plugin, look)}\n});`,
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
    Appearance: appearance(LOOKS[2]),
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
  // One screen after the other, as for a player: the game does not stop loading the last one.
  await page.evaluate(async () => {
    await ScreenIsLoadingPromise;
    await CommonSetScreen('Online', 'ChatSearch');
    await ScreenIsLoadingPromise;
  });
}

export async function enterRoom(
  page,
  { people = 3, background = 'MainHall', poses = {}, shiny = false } = {},
) {
  const Character = Array.from({ length: people }, (_, i) =>
    person(i, { ActivePose: poses[i] ?? null }, shiny ? SHINY : LOOKS),
  );
  await page.evaluate(
    async (room) => {
      await ScreenIsLoadingPromise;
      if (ChatRoomData) ChatRoomLeave();
      await CommonSetScreen('Online', 'ChatSearch');
      await ChatRoomSync(room);
      await ScreenIsLoadingPromise;
      // Right after a login the game can open the search page twice at once, faster than any
      // player could, and then forgets about the first one.
      for (const left of document.querySelectorAll('body > [id^=chat-search]')) left.remove();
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
  await settle(page);
  // The game sometimes keeps somebody as they were before the last picture had arrived.
  await page.evaluate(() => ChatRoomCharacter.forEach((C) => CharacterLoadCanvas(C)));
  await settle(page);
}

/** Waits until every picture the game asked for has arrived, and everybody on screen has been drawn with it. */
export async function settle(page) {
  const end = Date.now() + 90_000;
  for (let quiet = 0; quiet < 3;) {
    await page.waitForTimeout(150);
    const waiting = await page.evaluate(async () => {
      // A busy computer may not have drawn anything since the last look.
      const drawn = CurrentTime;
      for (let i = 0; i < 40 && CurrentTime === drawn; i++)
        await new Promise((done) => setTimeout(done, 25));
      const waiting = DrawLastCharacters.filter((c) => c.MustDraw).map((c) => `drawing ${c.Name}`);
      // The shine reads clothes from a store that only starts to load them when asked. Once
      // they are there, the game draws the character again.
      if (window.BCGO) for (const c of DrawLastCharacters) BCGO.surfaceOf(c);
      // With and without WebGL the game keeps its pictures in different places.
      for (const [url, { state }] of [...DrawImageCache.cache, ...(GLDrawImageCache?.cache ?? [])])
        if (![CachedImageState.LOADED, CachedImageState.FAILED].includes(state))
          waiting.push(`${url} (${state})`);
      if (ChatRoomData && !DrawGetImage(ChatRoomGetBackgroundURL())) waiting.push('the room');
      return waiting;
    });
    waiting.push(...openRequests(nameOf.get(page)));
    quiet = waiting.length ? 0 : quiet + 1;
    if (Date.now() > end) throw new Error(`Still waiting for ${waiting.slice(0, 6).join(', ')}`);
  }
}
