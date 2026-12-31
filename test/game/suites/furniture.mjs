import { addCrates } from '../crates.mjs';
import { enterRoom, settle } from '../game.mjs';

export const name = 'furniture';

/** What people can be in, how they are then, and whether it closes around them. */
const FURNITURE = [
  ['Cage', null],
  ['WoodenBox', null],
  ['Locker', null],
  ['X-Cross', null],
  ['Kennel', 'AllFours'],
  ['TestCrate', 'AllFours'],
];

/** Somebody alone on a beach. */
async function start({ page, install }) {
  await install();
  await enterRoom(page, { people: 1, background: 'BeachSunset', shiny: true });
  await addCrates(page);
  await page.evaluate(() => {
    window.alone = snap(false);
  });
}

async function getIn(page, thing, pose) {
  await page.evaluate(
    ([thing, pose]) => {
      InventoryRemove(Player, 'ItemDevices');
      InventoryWear(Player, thing, 'ItemDevices');
      if (pose) PoseSetActive(Player, pose);
      CharacterRefresh(Player, false, false);
    },
    [thing, pose],
  );
  await settle(page);
}

const lookAt = (furniture) => async (tools) => {
  const { page, check, store } = tools;
  await start(tools);
  for (const [thing, pose] of furniture) {
    await getIn(page, thing, pose);
    const seen = await page.evaluate(() => {
      // Furniture is what the game draws differently with it, and what does not move with a breath.
      Object.assign(BCGO.settings, { breath: 0, pace: 9 });
      CurrentTime += 1000;
      const off = snap(false),
        still = snap(['motion']);
      BCGO.settings.breath = 150;
      const frames = [0, 1700, 1700, 1700].map((ms) => {
        CurrentTime += ms;
        return snap(['motion']);
      });
      const moved = { x0: 2000, x1: 0, y0: 1000, y1: 0, count: 0 };
      for (const frame of frames.slice(1)) {
        const d = differ(frames[0], frame, 12);
        for (const [key, pick] of Object.entries({
          x0: 'min',
          x1: 'max',
          y0: 'min',
          y1: 'max',
          count: 'max',
        }))
          moved[key] = Math[pick](moved[key], d[key]);
      }
      return {
        same: differ(off, still, 40).count,
        thing: differ(alone, off, 12),
        moved,
        lit: differ(off, snap(['light'])).count,
        picture: picture(off, snap(true)),
      };
    });
    await store(`furniture-${thing}`, seen.picture);
    delete seen.picture;
    check(
      `${thing}: taken apart and put together it looks the same`,
      seen.same < 250,
      JSON.stringify(seen),
    );
    check(
      `${thing}: who is in it breathes, and it stands still`,
      seen.moved.count > 1500 &&
        seen.moved.x0 > seen.thing.x0 + 8 &&
        seen.moved.x1 < seen.thing.x1 - 8,
      JSON.stringify(seen),
    );
    check(`${thing}: has the light of the room`, seen.lit > 40_000, JSON.stringify(seen.lit));
  }
};

async function lookIntoCrates(tools) {
  const { page, check, store } = tools;
  await start(tools);
  await getIn(page, 'TestCrate', 'AllFours');
  // What is behind a half see-through door shines half as much, and the door itself does not.
  const shone = {};
  for (const thing of ['TestCrate', 'GlassCrate']) {
    await page.evaluate((thing) => {
      InventoryWear(Player, thing, 'ItemDevices');
      CharacterRefresh(Player, false, false);
    }, thing);
    await settle(page);
    shone[thing] = await page.evaluate(() => {
      const off = snap(false).data,
        on = snap(['shine']).data;
      let sum = 0; // on a shiny glove, between two bars
      for (let y = 780; y < 880; y++)
        for (let x = 430; x < 455; x++) {
          const i = (y * 2000 + x) * 4 + 1;
          sum += Math.abs(off[i] - on[i]);
        }
      return sum / 2500;
    });
  }
  const through = shone.GlassCrate / shone.TestCrate;
  check(
    'shiny clothes look right through a half see-through door',
    shone.TestCrate > 8 && through > 0.42 && through < 0.58,
    JSON.stringify({ ...shone, through }),
  );
  // A crate that closes, on all fours, with a cloth over it: everything at once.
  const crate = await page.evaluate(() => {
    const crate = InventoryGet(Player, 'ItemDevices');
    crate.Property = { ...crate.Property, Effect: ['Enclose', 'BlindHeavy', 'Freeze'] };
    CharacterRefresh(Player, false, false);
    BCGO.settings.breath = 150;
    snap(true);
    CurrentTime += 1000;
    const a = snap(true);
    const later = [1700, 1700, 1700].map((ms) => {
      CurrentTime += ms;
      return differ(a, snap(true), 12).count;
    });
    const off = snap(false);
    CurrentTime += 1000;
    window.crated = picture(off, a);
    // In the dark there is a glow around yourself, so around the crate and not above it.
    const glow = (y) => {
      let sum = 0;
      for (let x = 720; x < 760; x++) sum += a.data[(y * 2000 + x) * 4 + 2];
      return sum / 40;
    };
    return {
      blind: Player.GetBlindLevel(),
      enclosed: Player.IsEnclose(),
      breathes: Math.max(...later),
      lit: differ(off, a).count,
      beside: glow(790),
      above: glow(350),
    };
  });
  check(
    'in a dark, closed crate people still breathe and are lit',
    crate.blind === 3 && crate.enclosed && crate.breathes > 1500 && crate.lit > 40_000,
    JSON.stringify(crate),
  );
  check(
    'in the dark the glow is around the crate',
    crate.beside > crate.above + 3,
    JSON.stringify(crate),
  );
  await store('furniture-dark-crate', await page.evaluate(() => crated));
  // Some costumes draw a second character while the game is still drawing the first.
  const costume = await page.evaluate(() => {
    const crate = InventoryGet(Player, 'ItemDevices');
    crate.Property = { ...crate.Property, Effect: [] };
    CharacterRefresh(Player, false, false);
    BCGO.settings.breath = 150;
    const start = CurrentTime + 1000;
    const breathe = () =>
      [0, 1700, 3400, 5100].map((ms) => {
        CurrentTime = start + ms;
        return snap(['motion']);
      });
    const plain = breathe();
    const { DynamicAfterDraw } = crate.Asset;
    let drawn = 0;
    window[`AssetsItemDevices${crate.Asset.Name}AfterDraw`] = () => {
      const sheet = () =>
        Object.assign(document.createElement('canvas'), { width: 500, height: 1850 });
      const card = GLDrawCanvas;
      GLDrawCanvas = sheet();
      const second = {
        ...Player,
        Canvas: sheet(),
        CanvasBlink: sheet(),
        AppearanceLayers: Player.AppearanceLayers.filter(
          ({ Asset }) => Asset.Group.Name !== 'ItemDevices',
        ),
      };
      CharacterAppearanceBuildCanvas(second);
      GLDrawCanvas = card;
      drawn++;
    };
    crate.Asset.DynamicAfterDraw = true;
    CharacterLoadCanvas(Player);
    const twice = breathe();
    crate.Asset.DynamicAfterDraw = DynamicAfterDraw;
    return { drawn, changed: twice.map((frame, i) => differ(plain[i], frame, 12).count) };
  });
  check(
    'a costume that draws a second person leaves the first as they are',
    costume.drawn > 0 && Math.max(...costume.changed) < 100,
    JSON.stringify(costume),
  );
  // Getting out, and changing clothes inside, leaves nothing behind.
  const out = await page.evaluate(() => {
    InventoryRemove(Player, 'ItemDevices');
    CharacterRefresh(Player, false, false);
    PoseSetActive(Player, null);
    CharacterRefresh(Player, false, false);
    snap(true);
    CurrentTime += 1000;
    snap(true);
    return differ(alone, snap(false), 12).count;
  });
  check('out of the furniture everything is as it was', out < 100, String(out));
}

async function blink(tools) {
  const { page, check } = tools;
  await start(tools);
  await page.evaluate(() => Object.assign(BCGO.settings, { breath: 150, pace: 9 }));
  // Clothes that blink are put together again all the time, and most of the work is kept.
  const blinking = await page.evaluate(() => {
    InventoryWear(Player, 'Cage', 'ItemDevices');
    CharacterRefresh(Player, false, false);
    const still = ['light', 'shine', 'depth', 'sharp'];
    const again = (ms) => {
      CurrentTime += ms;
      CharacterLoadCanvas(Player);
      Player.HasScriptedAssets = true;
      return snap(still);
    };
    again(4000);
    again(4000);
    const changes = [];
    let made = 0;
    const create = document.createElement;
    for (let i = 0; i < 25; i++) {
      if (i === 10)
        document.createElement = function (name, ...rest) {
          if (name === 'canvas') made++;
          return create.call(this, name, ...rest);
        };
      // After so long a time nothing is kept, and everything is made afresh.
      const fresh = again(20_000);
      changes.push(differ(fresh, again(400), 2).count);
    }
    document.createElement = create;
    // The usual one: once in a while the browser itself starts to calculate a little differently.
    return { usual: changes.sort((a, b) => a - b)[12], made };
  });
  check(
    'blinking clothes in a cage look like freshly made ones, and need no new canvases',
    blinking.usual < 60 && blinking.made === 0, // so few are the eyes, which blink too
    JSON.stringify(blinking),
  );

  const made = await page.evaluate(() => {
    InventoryWear(Player, 'Cage', 'ItemDevices');
    let count = 0;
    const create = document.createElement;
    for (let i = 0; i < 40; i++) {
      if (i === 15)
        document.createElement = function (name, ...rest) {
          if (name === 'canvas') count++;
          return create.call(this, name, ...rest);
        };
      CharacterLoadCanvas(Player);
      CurrentTime += 130;
      snap(true);
    }
    document.createElement = create;
    return count;
  });
  check('rebuilding somebody in a cage needs no new canvases', made === 0, String(made));
}

export const parts = {
  'cage and box': lookAt(FURNITURE.slice(0, 2)),
  'locker and cross': lookAt(FURNITURE.slice(2, 4)),
  'on all fours': lookAt(FURNITURE.slice(4)),
  'in a crate': lookIntoCrates,
  'blinking clothes': blink,
};
