import { enterRoom, settle } from '../game.mjs';

export const name = 'shine';

export async function run({ page, server, check, install }) {
  await install();
  await enterRoom(page, server, { people: 3, background: 'MainHall', shiny: true });
  const seen = await page.evaluate(() => {
    const share = (C, x, y, w, h) => {
      const map = BCGPlus.materialsOf(C);
      if (!map) return null;
      const d = map.getContext('2d').getImageData(x, y + CanvasUpperOverflow, w, h).data;
      let gloss = 0,
        metal = 0;
      for (let i = 0; i < d.length; i += 4) {
        gloss += d[i] / 255;
        metal += d[i + 1] / 255;
      }
      return [gloss, metal].map((v) => Number((v / (w * h)).toFixed(2)));
    };
    const [latex, maid] = ChatRoomCharacter;
    return {
      trousers: share(latex, 200, 560, 30, 60),
      shirt: share(latex, 230, 300, 40, 40),
      collar: share(maid, 240, 212, 20, 10),
      changed: differ(snap(false), snap(['shine'])),
    };
  });
  check(
    'latex trousers are glossy, a shirt is not, a steel collar is metal',
    seen.trousers[0] > 0.9 &&
      seen.shirt[0] + seen.shirt[1] === 0 &&
      seen.collar[1] > 0.8 &&
      seen.collar[0] < 0.1,
    JSON.stringify(seen),
  );
  check('shine changes the picture', seen.changed.count > 10_000, JSON.stringify(seen.changed));
  await page.evaluate(() => {
    const C = ChatRoomCharacter[0];
    InventoryWear(C, 'Sweater1', 'Cloth');
    InventoryWear(C, 'Jeans1', 'ClothLower');
    InventoryWear(C, 'Catsuit', 'Suit');
    InventoryWear(C, 'Catsuit', 'SuitLower');
    InventoryRemove(C, 'Gloves');
    CharacterRefresh(C, false, false);
  });
  await settle(page, server);
  const covered = await page.evaluate(() => {
    const map = BCGPlus.materialsOf(ChatRoomCharacter[0]).getContext('2d');
    const at = (x, y) => map.getImageData(x, y + CanvasUpperOverflow, 1, 1).data[0];
    return { sweater: at(250, 300), jeans: at(205, 600) };
  });
  check(
    'clothes over latex hide its shine',
    covered.sweater === 0 && covered.jeans === 0,
    JSON.stringify(covered),
  );
  await enterRoom(page, server, { people: 2, background: 'MainHall' });
  check(
    'nobody shines without shiny clothes',
    await page.evaluate(() => BCGPlus.materialsOf(ChatRoomCharacter[1]) === null),
  );
}
