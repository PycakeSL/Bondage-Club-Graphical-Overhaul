import { DOWNPOUR, DUST, RAIN, SAND, SNOW } from '../../../src/room/weather.js';
import { enterRoom } from '../game.mjs';

export const name = 'atmosphere';

export async function run({ page, check, install }) {
  await install();
  await enterRoom(page, { people: 2, background: 'RainyStreetNight' });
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

  const unknown = await page.evaluate(
    (names) => names.filter((n) => !BackgroundsList.some((entry) => entry.Name === n)),
    [...RAIN, ...DOWNPOUR, ...SNOW, ...SAND, ...DUST],
  );
  check('every room with weather is a room of the game', !unknown.length, unknown.join());
  for (const [room, least] of [
    ['DystopianCity', 5_000],
    ['Desert', 50_000],
    ['MainHall', 1_500],
  ]) {
    await enterRoom(page, { people: 2, background: room });
    // Lamp glow is part of the same switch, but it stays the same from frame to frame.
    const moving = await page.evaluate(() => {
      const a = snap(['air']);
      CurrentTime += 4000;
      return differ(a, snap(['air']), 20).count;
    });
    check(`something can be seen in the air of ${room}`, moving > least, String(moving));
  }
}
