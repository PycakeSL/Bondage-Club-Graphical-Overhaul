import { enterRoom, settle } from '../game.mjs';

export const name = 'everywhere';

const SCREENS = {
  Appearance: () => CharacterAppearanceLoadCharacter(Player),
  Wardrobe: async () => {
    await CharacterAppearanceLoadCharacter(Player);
    WardrobeFixLength();
    Player.Wardrobe[0] = Player.Appearance.map(WardrobeAssetBundle);
    await WardrobeOpenCharacter(Player);
  },
  Shop2: () => CommonSetScreen('Room', 'Shop2'),
  Preference: () => CommonSetScreen('Character', 'Preference'),
};

export async function run({ page, check, install }) {
  await install();
  await settle(page);
  check(
    'a screen without people stays as it was',
    (await page.evaluate(() => differ(snap(false), snap(true), 0).count)) === 0 &&
      (await page.evaluate(() => DrawGetImage(DrawGetBackgroundURL(false))?.width > 0)),
  );
  await enterRoom(page, { people: 2, background: 'MainHall', shiny: true });
  for (const [screen, open] of Object.entries(SCREENS)) {
    await page.evaluate(async () => {
      if (CurrentScreen !== 'ChatRoom') await CommonSetScreen('Online', 'ChatRoom');
    });
    await page.evaluate(open);
    await page.waitForTimeout(400);
    await settle(page);
    const seen = await page.evaluate(() => {
      const compare = () => {
        // The wardrobe draws its small pictures on their own canvases.
        const small = () =>
          [...document.querySelectorAll('canvas')]
            .filter((c) => c !== MainCanvas.canvas && c.id && c.width && !c.hidden)
            .map((c) => c.toDataURL())
            .join();
        // The game keeps those until something changes, so say that something did.
        const fresh = (parts) => {
          Wardrobe.drawGeneration++;
          return snap(parts);
        };
        const off = fresh(false),
          offSmall = small(),
          on = fresh(true);
        return [differ(off, on, 0).count, offSmall !== small()];
      };
      BCGPlus.settings.plainWardrobe = false;
      const usual = compare();
      BCGPlus.settings.plainWardrobe = true;
      const plain = compare();
      BCGPlus.settings.plainWardrobe = false;
      return { screen: CurrentScreen, usual, plain };
    });
    check(
      `${screen}: people have the effects there too`,
      seen.screen === screen && (seen.usual[0] > 20_000 || seen.usual[1]),
      JSON.stringify(seen),
    );
    check(
      screen === 'Preference'
        ? 'the wardrobe switch changes nothing elsewhere'
        : `${screen}: the wardrobe switch turns them off`,
      screen === 'Preference' ? seen.plain[0] > 20_000 : seen.plain[0] === 0 && !seen.plain[1],
      JSON.stringify(seen),
    );
  }
}
