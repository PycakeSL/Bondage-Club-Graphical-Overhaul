import { enterRoom, settle } from '../game.mjs';

export const name = 'look: blindfolds';
export const look = true;

/** Whoever cannot see much sees no more in the new look than in the game's own. */
export async function run({ page, check, store, install }) {
  await install();
  await enterRoom(page, { people: 5 });
  await page.evaluate(() => {
    const places = [];
    const spy = bcModSdk.registerMod({ name: 'Spy', fullName: 'Spy', version: '1' });
    spy.hookFunction('DrawCharacter', 50, (args, next) => {
      places.push(args);
      return next(args);
    });
    let isAlone = false;
    spy.hookFunction('DrawCharacter', 1000, (args, next) =>
      isAlone && !args[0].IsPlayer() ? undefined : next(args),
    );
    /** The picture with everybody else left out. */
    window.watchAlone = (...how) => {
      isAlone = true;
      try {
        return watch(...how);
      } finally {
        isAlone = false;
      }
    };
    /** What can be seen of everybody else: how bright they are, their names and their signs. */
    window.watch = (look, parts, at = 0) => {
      CurrentTime = 9_000_000 + at;
      BCGO.settings.look = look;
      snap(parts);
      const texts = [];
      const { fillText } = MainCanvas;
      MainCanvas.fillText = function (text, ...rest) {
        texts.push(text);
        return fillText.call(this, text, ...rest);
      };
      places.length = 0;
      DrawProcess(CurrentTime);
      delete MainCanvas.fillText;
      const people = places.slice(1).map(([, x, y, zoom]) => {
        const { data } = MainCanvas.getImageData(
          ...[x + 170 * zoom, y + 200 * zoom, 160 * zoom, 700 * zoom].map(Math.round),
        );
        let sum = 0;
        for (let i = 0; i < data.length; i += 4)
          sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        return sum / (data.length / 4);
      });
      return { texts, people, picture: MainCanvas.getImageData(0, 0, 2000, 1000) };
    };
  });
  for (const [level, blindfold] of [
    null,
    'ClothBlindfold',
    'LeatherBlindfold',
    'PaddedBlindfold',
  ].entries()) {
    await page.evaluate((name) => {
      InventoryRemove(Player, 'ItemHead');
      if (name) InventoryWear(Player, name, 'ItemHead');
      CharacterRefresh(Player, false, false);
    }, blindfold);
    await settle(page);
    if (!level) {
      const others = await page.evaluate(
        () => differ(watch(true, true).picture, watchAlone(true, true).picture, 0).count,
      );
      check('without a blindfold, leaving the others out is noticed', others > 50_000, `${others}`);
    }
    const seen = await page.evaluate(() => {
      const shots = { game: watch(false, false), look: watch(true, false), all: watch(true, true) };
      // Dust drifts past in front of people. Whatever belongs to them is there at any time.
      for (const at of [600, 1200]) {
        const { people } = watch(true, true, at);
        shots.all.people = shots.all.people.map((bright, who) => Math.min(bright, people[who]));
      }
      const all = { level: Player.GetBlindLevel(), picture: picture(shots.look.picture) };
      for (const name in shots) all[name] = { ...shots[name], picture: undefined };
      return all;
    });
    await store(`look-blind-${level}`, seen.picture);
    delete seen.picture;
    const isNoBrighter = ({ people }) =>
      people.length === seen.game.people.length &&
      people.every((bright, i) => bright <= seen.game.people[i] * 1.1 + 1);
    const names = (shot) => shot.texts.filter((text) => /^[A-Z][a-z]+$/.test(text)).sort();
    check(
      `blindfold ${level}: people are no brighter than in the game, and no other names are there`,
      seen.level === level &&
        isNoBrighter(seen.look) &&
        (!level || level > 2 || isNoBrighter(seen.all)) &&
        names(seen.look).every((text) => seen.game.texts.includes(text)) &&
        (level > 0 || names(seen.look).length === 5),
      JSON.stringify(seen),
    );
  }
  // In total darkness there is a faint glow around yourself, and nothing else: the picture is
  // the same whether the others are there or not, and whatever they wear.
  const hidden = await page.evaluate(() => {
    const count = [];
    for (const parts of [false, true]) {
      const { picture } = watch(true, parts);
      count.push(differ(picture, watchAlone(true, parts).picture, 0).count);
    }
    const before = [false, true].map((parts) => watch(true, parts).picture);
    for (const C of ChatRoomCharacter.slice(1)) {
      InventoryRemove(C, 'Cloth');
      InventoryWear(C, 'SummerDress', 'Cloth', '#FF2020');
      CharacterRefresh(C, false, false);
    }
    const after = [false, true].map((parts) => watch(true, parts).picture);
    return [...count, ...before.map((picture, i) => differ(picture, after[i], 0).count)];
  });
  check(
    'in total darkness nobody can be made out',
    hidden.every((count) => count === 0),
    JSON.stringify(hidden),
  );
  // A page has the room softly behind it: with a blindfold that has to be dark as well.
  const sheet = await page.evaluate(async () => {
    const measure = async () => {
      await CommonSetScreen('Character', 'Preference');
      BCGO.settings.look = true;
      DrawProcess(CurrentTime);
      // Beside the player: is there anything but one even colour?
      const { data } = MainCanvas.getImageData(560, 0, 1300, 1000);
      let most = 0;
      for (let part = 0; part < 3; part++) {
        const values = data.filter((_, i) => i % 4 === part);
        const [low, high] = [
          values.reduce((a, b) => Math.min(a, b)),
          values.reduce((a, b) => Math.max(a, b)),
        ];
        most = Math.max(most, high - low);
      }
      await CommonSetScreen('Online', 'ChatRoom');
      return most;
    };
    const blind = await measure();
    InventoryRemove(Player, 'ItemHead');
    CharacterRefresh(Player, false, false);
    return [blind, await measure()];
  });
  check('a page shows no room to somebody blind', sheet[0] <= 1 && sheet[1] > 12, String(sheet));
}
