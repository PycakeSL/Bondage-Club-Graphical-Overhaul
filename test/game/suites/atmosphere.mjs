import { enterRoom } from '../game.mjs';

export const name = 'atmosphere';

export async function run({ page, server, check, install }) {
  await install();
  check(
    'screens without people stay untouched',
    (await page.evaluate(() => differ(snap(false), snap(true), 0).count)) === 0,
  );
  await enterRoom(page, server, { people: 2, background: 'RainyStreetNight' });
  const rain = await page.evaluate(() => {
    const off = snap(false),
      a = snap(['air']);
    CurrentTime += 200;
    const b = snap(['air']);
    const still = MainCanvas.getImageData(0, 0, 2000, 1000);
    ChatRoomCharacterViewLoopCharacters(() => {}); // as a click does
    return {
      on: differ(off, a),
      moves: differ(a, b).count,
      click: differ(still, MainCanvas.getImageData(0, 0, 2000, 1000), 0).count,
      soft: differ(off, snap(['soft'])),
    };
  });
  check(
    'rain falls in a rainy street, inside the room picture only',
    rain.on.count > 5_000 && rain.moves > 1_000 && rain.on.x1 < 1000,
    JSON.stringify(rain),
  );
  check('a click draws nothing', rain.click === 0, String(rain.click));
  check(
    'the soft background leaves the floor in front alone',
    rain.soft.count > 50_000 && rain.soft.y1 < 985,
    JSON.stringify(rain.soft),
  );
}
