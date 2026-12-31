import { enterRoom, settle } from '../game.mjs';

export const name = 'profile';

export async function run({ page, check, install, pictures }) {
  await install();
  await enterRoom(page, { people: 2, background: 'RainyStreetNight', shiny: true });
  await page.evaluate(() => {
    /** The picture on the profile, and a few single points of it as red, green, blue and alpha. */
    window.portrait = (on, time = 0) => {
      CurrentTime += time;
      snap(on);
      const canvas = document.getElementById('information-sheet-portrait');
      const { data } = canvas.getContext('2d').getImageData(0, 0, 500, 1000);
      const at = (x, y) => [...data.slice((y * 500 + x) * 4, (y * 500 + x) * 4 + 4)];
      return { data, corner: at(1, 1), side: at(12, 400), middle: at(250, 500) };
    };
    window.changed = (a, b, limit = 10) => {
      let count = 0;
      for (let i = 0; i < a.data.length; i++) if (Math.abs(a.data[i] - b.data[i]) > limit) count++;
      return count;
    };
  });
  for (const who of [1, 0]) {
    await page.evaluate((i) => InformationSheetLoadCharacter(ChatRoomCharacter[i]), who);
    await page.waitForFunction(() => document.getElementById('information-sheet-portrait'));
    await settle(page);
    const seen = await page.evaluate(() => {
      const off = portrait(false),
        on = portrait(true),
        later = portrait(true, 300),
        again = portrait(false);
      return {
        off: [off.corner, off.side],
        on: [on.corner, on.side],
        moves: changed(on, later),
        lit: changed({ data: [...off.middle] }, { data: [...on.middle] }, 3),
        // The browser itself rounds a little differently after a canvas was read.
        again: changed(off, again, 1),
      };
    });
    const name = who ? "somebody's" : 'the own';
    check(
      `${name} profile shows them in the room, in a box with round corners`,
      seen.on[1][3] === 255 && seen.on[0][3] === 0 && seen.moves > 500,
      JSON.stringify(seen),
    );
    check(
      `${name} profile is the game's own again when everything is off`,
      seen.off[1][3] === 0 && seen.again === 0,
      JSON.stringify(seen),
    );
    await page.evaluate(() => snap(true));
    await page.screenshot({ path: `${pictures}/profile-${who}.png` });
  }
  const covered = await page.evaluate(() => {
    InventoryWear(Player, 'PaddedBlindfold', 'ItemHead');
    CharacterRefresh(Player, false, false);
    const { data } = portrait(['soft', 'reflect']);
    const side = [];
    for (let y = 60; y < 900; y += 20)
      side.push(Math.max(...data.slice((y * 500 + 12) * 4, (y * 500 + 12) * 4 + 3)));
    InventoryRemove(Player, 'ItemHead');
    CharacterRefresh(Player, false, false);
    return Math.max(...side);
  });
  check('a blindfold hides the room on the profile too', covered === 0, String(covered));

  // Outside a chat room there is a place to stand in as well.
  await page.evaluate(async () => {
    ChatRoomLeave();
    await CommonSetScreen('Online', 'ChatSearch');
    await InformationSheetLoadCharacter(Player);
  });
  await page.waitForFunction(() => document.getElementById('information-sheet-portrait'));
  await settle(page);
  const alone = await page.evaluate(() => [ChatRoomData, portrait(true).side]);
  check(
    'the profile works outside a chat room',
    !alone[0] && alone[1][3] === 255 && alone[1].slice(0, 3).some((v) => v > 8),
    JSON.stringify(alone[1]),
  );
}
