import { addCrates } from './crates.mjs';
import { enterRoom, settle } from './game.mjs';

/**
 * Addons that make the pictures of characters wider must not change what the plugin does:
 * plays the same scenes in the usual game and in one with wide pictures, and compares.
 * Glints change their edges when a picture moves by half a pixel, so shiny clothes are
 * compared `roughly`.
 */
export async function compareWide({ page, check, store, openWide }, scenes) {
  const pages = [page, await openWide()];
  await Promise.all(pages.map(addCrates));
  for (const { name, room, roughly, ...player } of scenes) {
    const shots = await Promise.all(
      pages.map(async (page) => {
        await enterRoom(page, room);
        await page.evaluate(({ crate, blindfold, lifted }) => {
          Player.GraphicsSettings.InvertRoom = false; // turn the people, not the room
          if (crate) {
            InventoryWear(Player, 'TestCrate', 'ItemDevices');
            PoseSetActive(Player, 'AllFours');
            InventoryWear(Player, 'AdmiralTop', 'Cloth'); // most tops do not show in this pose
          }
          if (blindfold) InventoryWear(Player, blindfold, 'ItemHead');
          if (lifted)
            InventoryGet(Player, 'Cloth').Property = {
              OverrideHeight: { Height: 150, Priority: 99 },
            };
          CharacterRefresh(Player, false, false);
        }, player);
        await settle(page);
        return page.evaluate(() => {
          const shoot = (on) => {
            CurrentTime = 9_000_000 + (on ? 3000 : 0);
            snap(on);
            const half = Object.assign(document.createElement('canvas'), {
              width: 1000, // where the people are; the chat is on the right
              height: 1000,
            });
            half.getContext('2d').drawImage(MainCanvas.canvas, 0, 0);
            return half.toDataURL();
          };
          return { off: shoot(false), on: shoot(true), wide: Player.Canvas.width };
        });
      }),
    );
    const seen = await page.evaluate(
      async ([shots, roughly]) => {
        const read = async (url) => {
          const image = new Image();
          image.src = url;
          await image.decode();
          const sheet = Object.assign(document.createElement('canvas'), {
            width: 2000,
            height: 1000,
          }).getContext('2d');
          if (roughly) sheet.filter = 'blur(12px)';
          sheet.drawImage(image, 0, 0);
          return sheet.getImageData(0, 0, 2000, 1000);
        };
        const [usual, wide] = await Promise.all(
          shots.map(async ({ off, on }) => ({ off: await read(off), on: await read(on) })),
        );
        return {
          widths: shots.map(({ wide }) => wide),
          game: differ(usual.off, wide.off, 30),
          plugin: differ(usual.on, wide.on, 30),
          effects: differ(wide.off, wide.on, 30).count,
          picture: picture(usual.on, wide.on),
        };
      },
      [shots, roughly],
    );
    await store(`wide-${name.replaceAll(' ', '-')}`, seen.picture);
    delete seen.picture;
    check(
      `${name}: looks the same when an addon makes the pictures wider`,
      seen.widths.join() === '500,1000' &&
        seen.game.count < 300 &&
        seen.effects > 5000 &&
        seen.plugin.count < 1000, // of a million: thin lines where people end
      JSON.stringify(seen),
    );
  }
}
