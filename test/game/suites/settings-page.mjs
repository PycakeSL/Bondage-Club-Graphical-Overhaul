import { settle } from '../game.mjs';

export const name = 'settings page';

export async function run({ page, server, check, install, pictures }) {
  await page.evaluate(() => localStorage.setItem('BCRoomLight', '{"air":false}'));
  await install();
  check(
    'settings from before the new name still count',
    await page.evaluate(() => BCGPlus.settings.air === false && BCGPlus.settings.soft === true),
  );
  await page.evaluate(async () => {
    await PreferenceSubscreenExtensionsOpen('BCGPlus');
  });
  await settle(page, server);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${pictures}/settings.png` });
  const click = (x, y) => page.mouse.click(x * 0.8, y * 0.8);
  await click(180, 205);
  await click(180, 205 + 76 * 6);
  await click(890, 768);
  await page.waitForTimeout(200);
  const saved = await page.evaluate(() => [
    JSON.parse(localStorage.getItem('BCGPlus')),
    { ...BCGPlus.settings },
  ]);
  check(
    'clicks change the settings and are remembered',
    saved.every(
      (s) =>
        s &&
        s.light === false &&
        s.sharp === false &&
        s.shadows === true &&
        s.motion === true &&
        s.strength === 2,
    ),
    JSON.stringify(saved),
  );
  check(
    'nothing about it is sent to the server',
    await page.evaluate(() => !JSON.stringify(fakeSocket.sent).includes('BCGPlus')),
  );
  await click(1860, 120);
  await page.waitForTimeout(500);
  check(
    'the exit button leaves the page',
    await page.evaluate(() => PreferenceExtensionsCurrent === null),
  );
}
