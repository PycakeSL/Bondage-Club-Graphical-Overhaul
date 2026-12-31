import { enterRoom } from '../game.mjs';

export const name = 'movement';

async function start({ page, install }) {
  await install();
  await enterRoom(page, { people: 2, background: 'BeachSunset' });
}

async function sway(tools) {
  const { page, check } = tools;
  await start(tools);
  const seen = await page.evaluate(() => {
    const at = (ms) => {
      CurrentTime += ms;
      return snap(['motion']);
    };
    const rest = snap(false),
      a = at(0),
      b = at(1100),
      moved = differ(a, b);
    // How far anything ends up from the place the game gave it.
    let far = 0;
    const edge = (frame, y) => {
      for (let x = 0; x < 500; x++) {
        const i = (y * 2000 + x) * 4;
        if (
          Math.abs(frame.data[i] - empty.data[i]) +
            Math.abs(frame.data[i + 1] - empty.data[i + 1]) >
          60
        )
          return x;
      }
      return -1;
    };
    const people = ChatRoomCharacterDrawlist;
    ChatRoomCharacterDrawlist = [];
    const count = ChatRoomCharacterViewCharacterCount;
    const draw = window.DrawCharacter;
    window.DrawCharacter = () => {};
    ChatRoomCharacterDrawlist = people;
    const empty = snap(false);
    window.DrawCharacter = draw;
    for (let step = 0; step < 12; step++) {
      const frame = at(700);
      for (const y of [200, 300, 700]) {
        const [p, q] = [edge(rest, y), edge(frame, y)];
        if (p >= 0 && q >= 0) far = Math.max(far, Math.abs(p - q));
      }
    }
    const feet = [0, 0];
    {
      const f = at(900),
        g = at(1300);
      feet[0] = differ(f, g).y1;
    }

    return { moved, far, feet: feet[0], count };
  });
  check('people breathe and sway', seen.moved.count > 5_000, JSON.stringify(seen));
  check(
    'they move only a little and their feet stay',
    seen.far <= 12 && seen.feet < 985,
    JSON.stringify(seen),
  );
  const fade = await page.evaluate(() => {
    Object.assign(BCGO.settings, { breath: 0, pace: 9 });
    CurrentTime += 1000;
    snap(['motion']);
    const C = ChatRoomCharacter[0],
      dress = C.Appearance.find((item) => item.Asset.Group.Name === 'Cloth');
    const red = (frame) => {
      let sum = 0;
      for (let y = 300; y < 360; y++)
        for (let x = 230; x < 270; x++) sum += frame.data[(y * 2000 + x) * 4 + 2];
      return Math.round(sum / 2400);
    };
    dress.Color = '#200000';
    CharacterLoadCanvas(C);
    snap(['motion']);
    CurrentTime += 1000;
    const before = red(snap(['motion']));
    dress.Color = '#4060FF';
    CharacterLoadCanvas(C);
    const steps = [0, 160, 400].map((ms, i, all) => {
      CurrentTime += ms - (all[i - 1] ?? 0);
      return red(snap(['motion']));
    });
    return { before, steps };
  });
  check(
    'new clothes fade in within a third of a second',
    Math.abs(fade.steps[0] - fade.before) < 12 &&
      fade.steps[1] > fade.before + 20 &&
      fade.steps[1] < fade.steps[2] - 20,
    JSON.stringify(fade),
  );
}

async function breathe(tools) {
  const { page, check } = tools;
  await start(tools);
  const seen = await page.evaluate(() => {
    // How much of the sky the head hides grows with every breath, and not when people sway.
    const breathe = (breath, pace) => {
      Object.assign(BCGO.settings, { breath, pace });
      snap(['motion']);
      const heights = [];
      for (let ms = 0; ms < 40_000; ms += 500) {
        CurrentTime += 500;
        DrawProcess(CurrentTime);
        const { data } = MainCanvas.getImageData(150, 60, 200, 80);
        heights.push(data.reduce((sum, v, i) => sum + (i % 4 === 2 ? v : 0), 0));
      }
      const [low, high] = [Math.min(...heights), Math.max(...heights)];
      const up = heights.map((v) => v > (low + high) / 2);
      return { size: high - low, breaths: up.filter((v, i) => i && v && !up[i - 1]).length };
    };
    return { calm: breathe(50, 6), strong: breathe(150, 15), none: breathe(0, 9) };
  });
  const { calm, strong, none } = seen;
  check(
    'the sliders set how often people breathe',
    Math.abs(calm.breaths - 4) <= 1 && Math.abs(strong.breaths - 10) <= 1,
    JSON.stringify(seen),
  );
  check(
    'and how deep, down to not at all',
    strong.size > calm.size * 1.8 && calm.size > none.size * 3,
    JSON.stringify(seen),
  );
}

export const parts = { 'swaying and new clothes': sway, breathing: breathe };
