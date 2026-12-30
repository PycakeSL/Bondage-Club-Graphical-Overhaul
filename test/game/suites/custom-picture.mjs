import { enterRoom, settle } from '../game.mjs';
import { GAME } from '../paths.mjs';
import { startServer } from '../server.mjs';

export const name = 'custom picture';

export async function run({ page, server, check, store, install }) {
  const elsewhere = await startServer(GAME);
  try {
    await page.unrouteAll();
    await install();
    await enterRoom(page, server, { people: 2, background: 'MainHall' });
    await page.evaluate((url) => {
      Player.OnlineSettings.ShowRoomCustomization = ChatRoomCustomization.Always;
      ChatRoomData.Custom = { ImageURL: url };
      DrawProcess(CurrentTime);
    }, `${elsewhere.url}Backgrounds/BeachSunset.jpg`);
    await settle(page, elsewhere);
    const shot = await page.evaluate(() => {
      const off = snap(false),
        on = snap(true);
      return [ChatRoomGetBackgroundURL(), differ(off, on).count, picture(off, on)];
    });
    const blurred = await page.evaluate(() => differ(snap(false), snap(['soft']), 0).count);
    check('a custom room picture is never blurred', blurred === 0, String(blurred));
    check(
      'a custom room picture lights people too',
      shot[0].startsWith(elsewhere.url) && shot[1] > 40_000,
      `${shot[0]} ${shot[1]}`,
    );
    await store('custom', shot[2]);
  } finally {
    elsewhere.close();
  }
}
