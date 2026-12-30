import { enterRoom } from '../game.mjs';

export const name = 'hard cases';
/** The plugin is there before the game starts, as it is for a player. */
export const atStart = true;

export async function run({ page, server, check, store }) {
  for (const [name, options] of [
    ['ten-people', { people: 10, background: 'NightClub' }],
    [
      'poses',
      {
        people: 4,
        background: 'Dungeon',
        poses: { 1: ['Kneel'], 2: ['Suspension'], 3: ['AllFours'] },
      },
    ],
    ['alone', { people: 1, background: 'CozyLivingRoom' }],
  ]) {
    await enterRoom(page, server, options);
    const shot = await page.evaluate(() => {
      const off = snap(false),
        on = snap(true);
      return [differ(off, on).count, picture(off, on)];
    });
    check(`${name}: light and shadows are drawn`, shot[0] > 40_000, String(shot[0]));
    await store(name, shot[1]);
  }
}
