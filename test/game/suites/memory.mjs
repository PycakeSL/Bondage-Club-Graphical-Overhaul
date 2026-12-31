import { enterRoom } from '../game.mjs';

export const name = 'memory';

export async function run({ page, check, install }) {
  await install();
  await enterRoom(page, { people: 3, background: 'MainHall', shiny: true });
  const made = await page.evaluate(async () => {
    let count = 0;
    const create = document.createElement;
    snap(true);
    for (let i = 0; i < 40; i++) {
      if (i === 10)
        document.createElement = function (name, ...rest) {
          if (name === 'canvas') count++;
          return create.call(this, name, ...rest);
        };
      CharacterLoadCanvas(ChatRoomCharacter[i % 3]);
      CurrentTime += 130;
      snap(true);
    }
    document.createElement = create;
    return count;
  });
  check('rebuilding people again and again needs no new canvases', made === 0, String(made));
  const kept = await page.evaluate(() => {
    const C = ChatRoomCharacter[0];
    C.HasScriptedAssets = true;
    const rebuild = (ms) => {
      CurrentTime += ms;
      CharacterLoadCanvas(C);
      snap(true);
      return BCGO.surfaceOf(C);
    };
    rebuild(20_000); // the map is made anew every 10 seconds: not between the two below
    rebuild(2500);
    const a = rebuild(2500),
      b = rebuild(200),
      before = snap(['shine', 'shadows']),
      after = (CharacterLoadCanvas(C), snap(['shine', 'shadows']));
    // The game itself draws about 30 pixels at the edge of a glove differently now and then.
    const same = differ(before, after).count;
    InventoryRemove(C, 'ClothLower');
    CharacterRefresh(C, false, false);
    snap(true);
    return {
      animated: a === b,
      same,
      trousersOff: BCGO.surfaceOf(C)
        ?.getContext('2d')
        .getImageData(215, 580 + CanvasUpperOverflow, 1, 1).data[0],
    };
  });
  check(
    'animated clothes keep their shine map, a real change makes a new one',
    kept.animated && kept.same < 100 && !kept.trousersOff,
    JSON.stringify(kept),
  );
}
