import { enterRoom } from '../game.mjs';

export const name = 'depth';

export async function run({ page, check, install }) {
  await install();
  await enterRoom(page, { people: 3, background: 'MainHall', shiny: true });
  const seen = await page.evaluate(() => {
    const off = snap(false),
      on = snap(['depth']);
    let brighter = 0;
    for (let i = 0; i < off.data.length; i++) if (on.data[i] > off.data[i] + 3) brighter++;
    // The maid has her hands in front of her apron: the map of her clothes, in blue.
    const map = BCGO.surfaceOf(ChatRoomCharacter[1]);
    const shade = (x, y) => partOf(map, x, y + CanvasUpperOverflow, 10, 6)[2];
    return {
      changed: differ(off, on).count,
      brighter,
      onHands: shade(265, 420),
      underHands: shade(245, 465),
      underChin: shade(245, 205),
      shines: partOf(map, 0, 0, 500, 1850).some((v, i) => i % 4 < 2 && v > 0),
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

  // The game draws somebody again when their clothes arrive, but not for their arms and hands.
  const late = await page.evaluate(async () => {
    const isLate = (url) => /\/(Arms|Hands)(Left|Right)\//.test(url);
    const urls = [...DrawImageCache.cache.keys()].filter(isLate);
    for (const url of urls) DrawImageCache.delete(url);
    const maps = () =>
      ChatRoomCharacter.map((C) => BCGO.surfaceOf(C))
        .map((map) => map.getContext('2d').getImageData(0, 0, map.width, map.height).data)
        .map((data) => data.reduce((sum, v, i) => (sum * 31 + v * (i % 4 === 2)) | 0, 0))
        .join();
    for (const C of ChatRoomCharacter) CharacterLoadCanvas(C);
    const without = snap(['depth']);
    const { DrawProcess } = window;
    window.DrawProcess = () => {}; // nothing is drawn while they arrive
    const end = Date.now() + 20_000;
    while (!urls.every((url) => DrawGetImage(url)) && Date.now() < end)
      await new Promise((done) => setTimeout(done, 50));
    window.DrawProcess = DrawProcess;
    // Somebody upside down has a map of their own, which takes the place of the first one.
    for (const C of ChatRoomCharacter) BCGO.surfaceOf(C, true);
    const arrived = snap(['depth']),
      mapsThen = maps();
    for (const C of ChatRoomCharacter) CharacterLoadCanvas(C);
    const anew = snap(['depth']);
    return {
      urls: urls.length,
      changed: differ(without, anew).count,
      // The game itself does not draw a few hairs exactly the same each time.
      wrong: differ(arrived, anew).count,
      same: mapsThen === maps(),
    };
  });
  check(
    'hands that arrive late get their shadows, too',
    late.urls > 3 && late.changed > 500 && late.same && late.wrong < 20,
    JSON.stringify(late),
  );
}
