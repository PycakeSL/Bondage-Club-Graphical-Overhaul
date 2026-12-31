// Tests the plugin inside the real game, offline.
//   pnpm test:game                  everything
//   pnpm test:game shine movement   only these suites
// SLOW=1 leaves the graphics card out, and WIDE=1 plays with pictures of characters that are
// twice as wide, as some addons make them. Pictures of the run end up in .game/pictures.
import { access, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { login, openGame } from './game.mjs';
import { addHelpers } from './page-helpers.mjs';
import { GAME, PICTURES, PLUGIN } from './paths.mjs';
import { startServer } from './server.mjs';

const wanted = process.argv.slice(2);
const files = await readdir(new URL('suites/', import.meta.url));
const suites = await Promise.all(files.map((file) => import(`./suites/${file}`)));
const chosen = suites.filter(({ name }) => !wanted.length || wanted.includes(name));
if (!chosen.length) {
  console.error(`No such suite. There are: ${suites.map(({ name }) => name).join(', ')}`);
  process.exit(2);
}
await access(GAME.game).catch(() => {
  console.error('There is no copy of the game to test in yet: run "pnpm game" first.');
  process.exit(2);
});
await mkdir(PICTURES, { recursive: true });

const server = await startServer(GAME);
const plugin = await readFile(PLUGIN, 'utf8');
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const store = (name, url) =>
  writeFile(`${PICTURES}/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));

async function play({ name, atStart, usual, run }) {
  const started = Date.now();
  const { browser, page, errors } = await openGame(server.url, {
    plugin: atStart && plugin,
    wide: usual ? false : undefined, // as WIDE says
  });
  let other = null;
  /** A second game next to the first, with the plugin and with wide pictures. */
  const openWide = async () => {
    other = await openGame(server.url, { plugin, wide: true });
    await login(other.page);
    await other.page.evaluate(addHelpers);
    return other.page;
  };
  /** Adds the plugin to a game that is already running. */
  const install = async () => {
    await page.addScriptTag({ path: PLUGIN });
    await page.evaluate(() => {
      for (const C of Character) CharacterLoadCanvas(C);
    });
  };
  try {
    await login(page);
    await page.evaluate(addHelpers);
    await run({ page, check, store, install, openWide, pictures: PICTURES });
    if (other) errors.push(...other.errors);
    check(`${name}: the game reports no errors`, !errors.length, errors.slice(0, 3).join(' | '));
  } catch (error) {
    check(`${name}: finished`, false, [String(error), ...errors].join(' | ').slice(0, 600));
  } finally {
    await browser.close();
    await other?.browser.close();
    console.log(`      ${name}: ${((Date.now() - started) / 1000).toFixed(0)} s`);
  }
}

// A few browsers at a time, so that a small computer can keep up. AT_ONCE=3 makes it three, for
// when other programs keep the graphics card busy.
const waiting = [...chosen];
const worker = async () => {
  while (waiting.length) await play(waiting.shift());
};
await Promise.all(Array.from({ length: Number(process.env.AT_ONCE) || 5 }, worker));
server.close();

for (const { name, ok, detail } of results) {
  console.log(ok ? `ok   ${name}` : `FAIL ${name}  ${detail}`);
}
const failed = results.filter(({ ok }) => !ok).length;
console.log(failed ? `${failed} of ${results.length} failed` : `All ${results.length} passed`);
process.exit(failed ? 1 : 0);
