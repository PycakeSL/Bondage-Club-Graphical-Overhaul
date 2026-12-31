import { enterRoom, settle } from '../game.mjs';

export const name = 'moved clothes';

const WAYS = {
  'as it comes': {},
  moved: { TranslationX: 70, TranslationY: 90 },
  smaller: { ScaleX: 0.5, ScaleY: 0.5 },
  bigger: { ScaleX: 1.6, ScaleY: 1.3 },
  turned: { Rotation: 40 },
  'all at once': { TranslationX: -60, TranslationY: 40, ScaleX: 1.4, ScaleY: 0.7, Rotation: -65 },
};

export async function run({ page, check, install }) {
  await install();
  await enterRoom(page, { people: 2, background: 'MainHall' });
  await page.evaluate(() => snap(['shine']));
  const wear = (property) =>
    page.evaluate((property) => {
      const C = ChatRoomCharacter[0];
      InventoryRemove(C, 'ItemNeck', false);
      if (property) {
        InventoryWear(C, 'ShinySteelCollar', 'ItemNeck');
        Object.assign((InventoryGet(C, 'ItemNeck').Property ??= {}), property);
      }
      CharacterRefresh(C, false, false);
    }, property);
  await wear({});
  await settle(page); // the collar's picture has to be there

  await wear(null);
  await page.evaluate(() => {
    const all = (canvas) => partOf(canvas, 0, 0, 500, 1850);
    window.bare = all(ChatRoomCharacter[0].Canvas);
    window.bareMap = all(BCGPlus.surfaceOf(ChatRoomCharacter[0])); // her dress has a ring
    /** The box around every pixel that passes. */
    window.boxOf = (passes) => {
      const box = [500, 1850, 0, 0];
      for (let y = 0; y < 1850; y++)
        for (let x = 0; x < 500; x++)
          if (passes((y * 500 + x) * 4)) {
            box[0] = Math.min(box[0], x);
            box[1] = Math.min(box[1], y);
            box[2] = Math.max(box[2], x);
            box[3] = Math.max(box[3], y);
          }
      return box;
    };
    window.allOf = all;
  });
  for (const [way, property] of Object.entries(WAYS)) {
    await wear(property);
    const { drawn, shines } = await page.evaluate(() => {
      const C = ChatRoomCharacter[0],
        now = allOf(C.Canvas),
        map = allOf(BCGPlus.surfaceOf(C));
      return {
        drawn: boxOf((i) => [0, 1, 2, 3].some((k) => Math.abs(now[i + k] - bare[i + k]) > 24)),
        shines: boxOf((i) => map[i + 1] - bareMap[i + 1] > 60),
      };
    });
    check(
      `a collar ${way} shines where it is drawn`,
      drawn[0] < drawn[2] && drawn.every((edge, i) => Math.abs(edge - shines[i]) <= 4),
      JSON.stringify({ drawn, shines }),
    );
  }
}
