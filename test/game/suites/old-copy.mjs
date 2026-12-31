import { enterRoom } from '../game.mjs';

export const name = 'old copy';
export const look = true;

/** Up to 0.4.1 the plugin had another name, and both can be there at once. */
export async function run({ page, check, install }) {
  await page.evaluate(() => {
    localStorage.setItem('BCGPlus', '{"air":false,"volume":15,"strength":2}');
    window.BCGPlus = { settings: { light: true, air: true, volume: 40, strength: 1 } };
  });
  await install();
  await enterRoom(page, { people: 1 });
  const seen = await page.evaluate(() => {
    snap(true);
    return {
      old: BCGPlus.settings,
      saved: localStorage.getItem('BCGPlus'),
      volume: BCGO.settings.volume,
      strength: BCGO.settings.strength,
    };
  });
  check(
    'a copy with the old name is quiet, so that nothing is lit twice',
    !seen.old.light && !seen.old.air && seen.old.volume === 0,
    JSON.stringify(seen),
  );
  check(
    'the settings of the old name are taken over, and stay as they were there',
    seen.volume === 15 && seen.strength === 2 && seen.saved.includes('"volume":15'),
    JSON.stringify(seen),
  );
}
