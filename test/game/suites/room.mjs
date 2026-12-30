import { enterRoom } from '../game.mjs';

export const name = 'room';

export async function run({ page, server, check, install }) {
  await enterRoom(page, server, { people: 3, background: 'MainHall' });
  await page.evaluate(() => {
    window.untouched = snap(false);
  });
  await install();
  const seen = await page.evaluate(() => {
    const off = snap(false),
      on = snap(true);
    const shadowOnly = snap(['shadows']);
    return {
      off: differ(untouched, off, 0),
      on: differ(off, on),
      shadowOnly: differ(off, shadowOnly),
    };
  });
  check(
    "switched off, the picture is exactly the game's own",
    seen.off.count === 0,
    JSON.stringify(seen.off),
  );
  check('switched on, the characters change', seen.on.count > 60_000, JSON.stringify(seen.on));
  check(
    'nothing outside the room picture changes',
    seen.on.x1 < 1000 && seen.on.y0 >= 83 && seen.on.y1 <= 917,
    JSON.stringify(seen.on),
  );
  check(
    'shadows alone only touch the lower part of the room',
    seen.shadowOnly.count > 5_000 && seen.shadowOnly.y0 > 600,
    JSON.stringify(seen.shadowOnly),
  );

  const blind = await page.evaluate(() => {
    const found = {};
    const measure = (name) => {
      found[name] = [
        Player.GetBlindLevel(),
        Player.GetBlurLevel(),
        differ(snap(false), snap(true), 0).count,
      ];
    };
    for (const name of ['ClothBlindfold', 'LeatherBlindfold', 'PaddedBlindfold']) {
      InventoryWear(Player, name, 'ItemHead');
      CharacterRefresh(Player, false, false);
      measure(name);
    }
    InventoryRemove(Player, 'ItemHead');
    CharacterRefresh(Player, false, false);
    const blur = Player.GetBlurLevel;
    Player.GetBlurLevel = () => 3;
    measure('blurred');
    Player.GetBlurLevel = blur;
    return found;
  });
  check(
    'a blindfold or blurred sight looks exactly as without the plugin',
    Object.values(blind).every(([dark, blur, count]) => (dark || blur) && count === 0),
    JSON.stringify(blind),
  );

  const cached = await page.evaluate(() => {
    const before = snap(['light']);
    const dress = Player.Appearance.find((item) => item.Asset.Group.Name === 'Cloth');
    dress.Color = '#2040C0';
    CharacterLoadCanvas(Player);
    return differ(before, snap(['light'])).count;
  });
  check('new clothes are lit at once', cached > 10_000, String(cached));
}
