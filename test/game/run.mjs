// Tests the plugin inside the real game, offline.
//   pnpm test:game                  everything
//   pnpm test:game shine movement   only these suites
//   pnpm test:game "sounds, rooms"  only this part of a suite
// A long suite has `parts` instead of `run`: each plays in a game of its own, side by side.
// SLOW=1 leaves the graphics card out, and WIDE=1 plays with pictures of characters that are
// twice as wide, as some addons make them. Suites about the new look of the screens switch it on;
// the others measure the game's own places, so there it is off. Pictures of the run end up in .game/pictures.
import { access, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { login, openGame, withLook } from './game.mjs';
import { addHelpers } from './page-helpers.mjs';
import { GAME, PICTURES, PLUGIN } from './paths.mjs';
import { startServer } from './server.mjs';

const wanted = process.argv.slice(2);
const files = await readdir(new URL('suites/', import.meta.url));
const suites = await Promise.all(files.map((file) => import(`./suites/${file}`)));
const jobs = suites.flatMap((suite) =>
  suite.parts
    ? Object.entries(suite.parts).map(([part, run]) => ({
        ...suite,
        suite: suite.name,
        name: `${suite.name}, ${part}`,
        run,
      }))
    : suite,
);
const chosen = jobs.filter(
  ({ name, suite }) => !wanted.length || wanted.includes(name) || wanted.includes(suite),
);
if (!chosen.length) {
  console.error(`No such suite. There are:\n${jobs.map(({ name }) => `  ${name}`).join('\n')}`);
  process.exit(2);
}
await access(GAME.game).catch(() => {
  console.error('There is no copy of the game to test in yet: run "pnpm game" first.');
  process.exit(2);
});
await mkdir(PICTURES, { recursive: true });

/** How long everything took in the last full run of this kind, in seconds. */
const TIMES = `${PICTURES}/times${process.env.WIDE ? '-wide' : ''}.json`;
const times = JSON.parse(await readFile(TIMES, 'utf8').catch(() => '{}'));

const server = await startServer(GAME);
const plugin = await readFile(PLUGIN, 'utf8');
const results = [];
const took = {};
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const store = (name, url) =>
  writeFile(`${PICTURES}/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));

async function play({ name, atStart, usual, look = !!process.env.LOOK, run }) {
  const started = Date.now();
  const { browser, page, errors } = await openGame(server.url, {
    plugin: atStart && plugin,
    look,
    wide: usual ? false : undefined, // as WIDE says
  });
  let other = null;
  /** A second game next to the first, with the plugin and with wide pictures. */
  const openWide = async () => {
    other = await openGame(server.url, { plugin, look, wide: true });
    await login(other.page);
    await other.page.evaluate(addHelpers);
    return other.page;
  };
  /** Adds the plugin to a game that is already running. */
  const install = async () => {
    await page.addScriptTag({ content: withLook(plugin, look) });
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
    const seconds = Math.round((Date.now() - started) / 1000);
    took[name] = seconds;
    console.log(`      ${name}: ${seconds} s`);
  }
}

// A few games at a time, so that a small computer can keep up. AT_ONCE=3 makes it three, for
// when other programs keep the graphics card busy. What takes longest goes first, so that
// nothing long is left alone at the end.
const secondsOf = ({ name }) => times[name] ?? 60;
const waiting = chosen.toSorted((a, b) => secondsOf(b) - secondsOf(a));
await new Promise((done) => {
  const all = Number(process.env.AT_ONCE) || 5;
  let free = all;
  const next = () => {
    if (!waiting.length && free === all) done();
    const fits = waiting.findIndex(({ games = 1 }) => games <= free || free === all);
    if (fits < 0) return;
    const [job] = waiting.splice(fits, 1);
    const { games = 1 } = job;
    free -= games;
    play(job).then(() => {
      free += games;
      next();
    });
    next();
  };
  next();
});
server.close();
if (!wanted.length) await writeFile(TIMES, JSON.stringify(took, null, 2));

for (const { name, ok, detail } of results) {
  console.log(ok ? `ok   ${name}` : `FAIL ${name}  ${detail}`);
}
const failed = results.filter(({ ok }) => !ok).length;
console.log(failed ? `${failed} of ${results.length} failed` : `All ${results.length} passed`);
process.exit(failed ? 1 : 0);
