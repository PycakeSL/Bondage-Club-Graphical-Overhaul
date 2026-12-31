import { enterRoom, settle } from '../game.mjs';

export const name = 'blind';

export async function run({ page, check, store, install }) {
  await install();
  await enterRoom(page, { people: 4, background: 'RainyStreetNight', shiny: true });
  await page.evaluate(() => {
    /** How bright, how sharp and how bright at most a part of the room is. */
    window.look = ({ data }, x0, x1, y0 = 230, y1 = 800) => {
      const lum = (x, y) => {
        const i = (y * 2000 + x) * 4;
        return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      };
      let sum = 0,
        sharp = 0,
        most = 0,
        count = 0;
      for (let y = y0; y < y1; y += 2)
        for (let x = x0; x < x1; x += 2) {
          const l = lum(x, y);
          sum += l;
          sharp += Math.abs(l - lum(x + 1, y));
          most = Math.max(most, l);
          count++;
        }
      return { mean: sum / count, sharp: sharp / count, most };
    };
    /** A blindfold for the player; everybody else keeps standing there. */
    window.cover = (name) => {
      InventoryRemove(Player, 'ItemHead');
      if (name) InventoryWear(Player, name, 'ItemHead');
      CharacterRefresh(Player, false, false);
    };
  });
  for (const [level, blindfold] of [
    'ClothBlindfold',
    'LeatherBlindfold',
    'PaddedBlindfold',
  ].entries()) {
    await page.evaluate((n) => cover(n), blindfold);
    await settle(page);
    const seen = await page.evaluate(() => {
      const off = snap(false),
        on = snap(true);
      CurrentTime += 300;
      const later = snap(true);
      return {
        level: Player.GetBlindLevel(),
        self: differ(off, on).x0 < 200,
        moves: differ(on, later).count,
        // The player stands on the left. What is right of them is what the blindfold hides.
        before: look(off, 330, 1000),
        after: look(on, 330, 1000),
        // Somebody at the edge has to fade with the room, or they would stand out in it.
        edgeBefore: look(off, 810, 960),
        edgeAfter: look(on, 810, 960),
        picture: picture(off, on),
      };
    });
    await store(`blind-${level + 1}`, seen.picture);
    delete seen.picture;
    const { before, after } = seen;
    check(
      `blindfold ${level + 1}: the effects stay on`,
      seen.level === level + 1 && seen.self && seen.moves > 500,
      JSON.stringify(seen),
    );
    check(
      `blindfold ${level + 1}: nobody sees more than without the plugin`,
      level < 2
        ? after.mean <= before.mean &&
            after.sharp <= before.sharp &&
            seen.edgeAfter.sharp < seen.edgeBefore.sharp &&
            seen.edgeAfter.most < seen.edgeBefore.most
        : after.mean < 1.5 && after.most < 60,
      JSON.stringify(seen),
    );
  }
  const hidden = await page.evaluate(() => {
    // Whoever is in the room, a total blindfold shows the same.
    const all = ChatRoomCharacter.slice(1).map((C) => [C, C.IsPlayer]);
    const people = snap(['light', 'shine', 'shadows', 'reflect', 'depth']);
    for (const [C] of all) {
      InventoryRemove(C, 'Cloth');
      InventoryWear(C, 'SummerDress', 'Cloth', '#FF2020');
      CharacterRefresh(C, false, false);
    }
    const others = snap(['light', 'shine', 'shadows', 'reflect', 'depth']);
    return differ(people, others, 0).count;
  });
  check('in total darkness nothing gives away who else is there', hidden === 0, String(hidden));

  const eyes = await page.evaluate(async () => {
    cover(null);
    const { GetBlurLevel, GetTints, HasTints } = Player;
    const measure = () => {
      const off = snap(false),
        on = snap(true);
      return {
        before: look(off, 330, 1000),
        after: look(on, 330, 1000),
        on: differ(off, on).count,
      };
    };
    Player.GetBlurLevel = () => 8;
    const blurred = measure();
    Player.GetBlurLevel = GetBlurLevel;
    Player.GetTints = () => [{ r: 0, g: 0, b: 0, a: 0.7 }];
    Player.HasTints = () => true;
    const tinted = measure();
    // Without the parts that change people, they are the game's own, tint and all.
    const plain = differ(snap(false), snap(['soft']), 0);
    Object.assign(Player, { GetTints, HasTints });
    return { blurred, tinted, plain };
  });
  check(
    'blurred sight stays as blurred',
    eyes.blurred.on > 50_000 && eyes.blurred.after.sharp <= eyes.blurred.before.sharp * 1.1,
    JSON.stringify(eyes.blurred),
  );
  check(
    'tinted glasses still tint',
    eyes.tinted.on > 50_000 && eyes.tinted.after.mean < eyes.tinted.before.mean * 1.1,
    JSON.stringify(eyes.tinted),
  );
}
