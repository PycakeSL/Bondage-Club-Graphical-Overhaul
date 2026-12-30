import { enterRoom } from '../game.mjs';

export const name = 'depth';

export async function run({ page, server, check, install }) {
  await install();
  await enterRoom(page, server, { people: 3, background: 'MainHall', shiny: true });
  const seen = await page.evaluate(() => {
    const off = snap(false),
      on = snap(['depth']);
    let brighter = 0;
    for (let i = 0; i < off.data.length; i++) if (on.data[i] > off.data[i] + 3) brighter++;
    // The maid has her hands in front of her apron: the map of her clothes, in blue.
    const map = BCGPlus.surfaceOf(ChatRoomCharacter[1]).getContext('2d');
    const shade = (x, y) => map.getImageData(x, y + CanvasUpperOverflow, 10, 6).data[2];
    return {
      changed: differ(off, on).count,
      brighter,
      onHands: shade(265, 420),
      underHands: shade(245, 465),
      underChin: shade(245, 205),
      shines: map.getImageData(0, 0, 500, 1850).data.some((v, i) => i % 4 < 2 && v > 0),
    };
  });
  check('clothes throw shadows', seen.changed > 4_000, JSON.stringify(seen));
  check('shadows only ever darken', seen.brighter === 0, JSON.stringify(seen));
  check(
    'hands in front of an apron are lit, and throw their shadow on it',
    seen.onHands < 10 && seen.underHands > 60,
    JSON.stringify(seen),
  );
  check('without shine the map holds nothing but shade', !seen.shines);
}
