import { enterRoom, settle } from '../game.mjs';

export const name = 'clicking';

export async function run({ page, server, check, store, install }) {
  await install();
  await enterRoom(page, server, { people: 3, background: 'MainHall' });
  // Clicking someone, or yourself, opens them large. The effects stay on there.
  for (const [name, who] of [
    ['someone else', 1],
    ['yourself', 0],
  ]) {
    await page.evaluate((i) => ChatRoomFocusCharacter(ChatRoomCharacter[i]), who);
    await settle(page, server);
    const shot = await page.evaluate(() => {
      const off = snap(false),
        on = snap(true);
      return [CurrentCharacter?.MemberNumber, differ(off, on), picture(off, on)];
    });
    check(
      `clicking ${name} keeps the light and shadows`,
      shot[0] === 100 + who && shot[1].count > 60_000,
      JSON.stringify(shot.slice(0, 2)),
    );
    await store(`clicked-${who}`, shot[2]);
    if (who) {
      const picking = await page.evaluate(() => {
        const C = CurrentCharacter;
        InventoryWear(C, 'LeatherBlindfold', 'ItemHead');
        CharacterRefresh(C, false, false);
        DialogChangeFocusToGroup(C, 'ItemHead');
        DialogChangeMode('colorItem');
        const during = [DialogMenuMode, differ(snap(false), snap(true), 0).count];
        DialogChangeMode('items');
        return [...during, DialogMenuMode, differ(snap(false), snap(true)).count];
      });
      check(
        'a colour picker shows true colours, and only while it is open',
        picking[0] === 'colorItem' && picking[1] === 0 && picking[3] > 60_000,
        JSON.stringify(picking),
      );
    }
    await page.evaluate(() => DialogLeave());
  }
}
