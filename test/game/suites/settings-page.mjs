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
  await click(174, 179); // the first part, the last part, and Strong
  await click(174, 179 + 58 * 8);
  await click(1015, 842);
  /** Drags the knob of a slider to its left or right end. */
  const drag = async (slider, end) => {
    const box = await page.locator(`#bcg-plus-${slider}`).boundingBox();
    const y = box.y + box.height / 2;
    const at = await page.evaluate((id) => {
      const { value, min, max } = document.getElementById(id);
      return (value - min) / (max - min);
    }, `bcg-plus-${slider}`);
    await page.mouse.move(box.x + 16 + at * (box.width - 32), y);
    await page.mouse.down();
    await page.mouse.move(end === 'left' ? box.x - 20 : box.x + box.width + 20, y, { steps: 5 });
    await page.mouse.up();
  };
  const usual = await page.evaluate(() => [BCGPlus.settings.breath, BCGPlus.settings.pace]);
  await drag('breath', 'left');
  await drag('pace', 'right');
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
    'the sliders for breathing move, and are remembered',
    usual.join() === '60,9' && saved.every((s) => s.breath === 0 && s.pace === 20),
    JSON.stringify([usual, saved]),
  );
  check(
    'nothing about it is sent to the server',
    await page.evaluate(() => !JSON.stringify(fakeSocket.sent).includes('BCGPlus')),
  );
  await click(1860, 120);
  await page.waitForTimeout(500);
  check(
    'the exit button leaves the page, and takes the sliders away',
    await page.evaluate(
      () => PreferenceExtensionsCurrent === null && !document.querySelector('[id^=bcg-plus]'),
    ),
  );
}
