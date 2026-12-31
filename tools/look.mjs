// Pictures to judge by eye: rooms without the plugin (left) and with it (right).
//   pnpm look [room,room] [people] [shiny]
// They end up in .game/pictures.
import { mkdir, writeFile } from 'node:fs/promises';
import { enterRoom, login, openGame } from '../test/game/game.mjs';
import { GAME, PICTURES, PLUGIN } from '../test/game/paths.mjs';
import { startServer } from '../test/game/server.mjs';

const ROOMS = 'MainHall,Dungeon,BeachSunset,BalconyNight,NightClub,Bedroom';
const [rooms = ROOMS, people = '3', clothes] = process.argv.slice(2);
await mkdir(PICTURES, { recursive: true });
const server = await startServer(GAME);

/** Runs inside the game: the same room twice, side by side. */
async function sideBySide() {
  const sheet = Object.assign(document.createElement('canvas'), { width: 2000, height: 1000 });
  const nextFrame = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 120)));
  for (const on of [false, true]) {
    for (const part in BCGO.settings) {
      if (typeof BCGO.settings[part] === 'boolean') BCGO.settings[part] = on && part !== 'look';
    }
    await nextFrame();
    const left = on ? 1000 : 0;
    const context = sheet.getContext('2d');
    context.drawImage(MainCanvas.canvas, 0, 0, 1000, 1000, left, 0, 1000, 1000);
  }
  return sheet.toDataURL('image/jpeg', 0.9);
}

async function shoot(list) {
  const { browser, page, errors } = await openGame(server.url);
  await login(page);
  await page.addScriptTag({ path: PLUGIN });
  await page.evaluate(() => (BCGO.settings.look = false));
  for (const background of list) {
    const shiny = clothes === 'shiny';
    await enterRoom(page, { people: Number(people), background, shiny });
    const picture = await page.evaluate(sideBySide);
    const file = `${PICTURES}/${background}.jpg`;
    await writeFile(file, Buffer.from(picture.split(',')[1], 'base64'));
    console.log(file);
  }
  if (errors.length) console.log('errors:', errors.slice(0, 5));
  await browser.close();
}

const list = rooms.split(',');
await Promise.all([0, 1, 2].map((n) => shoot(list.filter((_, i) => i % 3 === n))));
server.close();
