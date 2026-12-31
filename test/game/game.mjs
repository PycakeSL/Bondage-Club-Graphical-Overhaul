// Opens the real game client in a browser, offline, with an invented account in an
// invented room. The fake server lives in server.mjs.
import { chromium } from 'playwright';
import { LOOKS, SHINY, appearance, person } from './people.mjs';
import { WINDOW, openRequests } from './server.mjs';

/** Draw with the computer's real graphics card. */
export const CARD = ['--enable-gpu', '--ignore-gpu-blocklist'];
if (process.platform === 'win32') CARD.push('--use-angle=d3d11');

/**
 * Some addons give the picture of every character room on both sides: 1000 pixels instead of
 * 500, with the character in the middle. What they change in the game, file by file.
 */
const WIDER = {
  GLDraw: [
    [/GLDrawCanvas\.width = 1000;/, 'GLDrawCanvas.width = 2000;'],
    [/(GLDrawClearRect\([\w.]+, 0, 0, )1000,/g, '$12000,'],
    [/blinkOffset = 500;/, 'blinkOffset = 1000;'],
    [/(src, gl, x, y, opts|- y - h, w, h), (0|blinkOffset)\)/g, '$1, $2 + 250)'],
    [/(gl, Img, x, y), (0|blinkOffset),/g, '$1, $2 + 250,'],
  ],
  CommonDraw: [
    [/\.width = 500;/g, '.width = 1000;'],
    [/clearRect\(0, 0, 500,/g, 'clearRect(0, 0, 1000,'],
  ],
  Drawing: [
    [/TempCanvas\.canvas\.width = CanvasDrawWidth;/, 'TempCanvas.canvas.width = 1000;'],
    [/Width: 500 \* HeightRatio/, 'Width: 1000 * HeightRatio'],
    [/(DrawImageEx\(Canvas, destCanvas, X \+ )XOffset \*/, '$1(XOffset - 250 * HeightRatio) *'],
    [/(DrawCanvasSegment\(C\.Canvas, Left)/, '$1 + 250'],
  ],
};

async function widenPictures(page) {
  for (const [file, changes] of Object.entries(WIDER))
    await page.route(`**/Scripts/${file}.js*`, async (route) => {
      const response = await route.fetch();
      let body = await response.text();
      for (const [from, to] of changes) {
        const changed = body.replace(from, to);
        if (changed === body) throw new Error(`The game's ${file}.js is no longer like ${from}`);
        body = changed;
      }
      await route.fulfill({ response, body });
    });
}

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
    wide = !!process.env.WIDE,
  } = {},
) {
  const browser = await chromium.launch({ headless: !headed, args });
  const page = await browser.newPage({ viewport: { width, height } });
  nameOf.set(page, `window ${++windows}`);
  await page.setExtraHTTPHeaders({ [WINDOW]: nameOf.get(page) });
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  // Nothing may leave this computer.
  await page.route(
    (target) => !target.href.startsWith(url) && !/^(data|blob):/.test(target.protocol),
    (route) => route.abort(),
  );
  if (wide) await widenPictures(page);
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
      if (window.BCGPlus) for (const c of DrawLastCharacters) BCGPlus.surfaceOf(c);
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
