import { FLOORS } from '../../../src/room/floors.js';
import { enterRoom } from '../game.mjs';

export const name = 'reflections';

export async function run({ page, server, check, install }) {
  await install();
  const unknown = await page.evaluate(
    (names) => names.filter((n) => !BackgroundsList.some((entry) => entry.Name === n)),
    Object.keys(FLOORS),
  );
  check('every floor in the list is a room of the game', !unknown.length, unknown.join());

  const change = () => page.evaluate(() => differ(snap(false), snap(['reflect']), 6));
  await enterRoom(page, server, { people: 3, background: 'RainyStreetNight', shiny: true });
  const wet = await change();
  // With three people the room picture ends at 917, and their feet are at about 880.
  check(
    'a wet street mirrors people, only below their feet',
    wet.count > 1_500 && wet.y0 > 860 && wet.y1 < 918,
    JSON.stringify(wet),
  );

  await enterRoom(page, server, { people: 3, background: 'MainHall' });
  const hall = await page.evaluate(() => {
    const off = snap(false),
      on = snap(['reflect']);
    const count = (from, to) => {
      let sum = 0;
      for (let y = 860; y < 917; y++)
        for (let i = (y * 2000 + from) * 4; i < (y * 2000 + to) * 4; i++)
          if (off.data[i] !== on.data[i]) sum++;
      return sum;
    };
    return { floor: count(0, 380) + count(630, 1000), carpet: count(400, 600) };
  });
  check(
    'the polished floor of the main hall mirrors people, its carpet does not',
    hall.floor > 1_000 && hall.carpet === 0,
    JSON.stringify(hall),
  );

  await enterRoom(page, server, { people: 3, background: 'Dungeon' });
  const stone = await change();
  check('a dull floor mirrors nobody', stone.count === 0, JSON.stringify(stone));
}
