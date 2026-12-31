// How much time each part costs, with ten people in a room.
//   pnpm speed          on the graphics card
//   pnpm speed slow     without it, like a very weak computer
import { CARD, enterRoom, login, openGame } from '../test/game/game.mjs';
import { GAME, PLUGIN } from '../test/game/paths.mjs';
import { startServer } from '../test/game/server.mjs';

const slow = process.argv[2] === 'slow';
const server = await startServer(GAME);
const { browser, page } = await openGame(server.url, {
  args: [...(slow ? ['--disable-gpu'] : CARD), '--disable-frame-rate-limit', '--disable-gpu-vsync'],
});
await login(page);
await page.addScriptTag({ path: PLUGIN });
await enterRoom(page, { people: 10, background: 'MainHall', shiny: true });
console.log(
  await page.evaluate(
    async (frames) => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const result = {
        card: gl?.getParameter(
          gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
        ),
      };
      GameRun = () => {}; // we draw the frames ourselves, as fast as the card allows
      const measure = (count, each) =>
        new Promise((done) => {
          let n = count < 20 ? -3 : -10,
            start = 0; // the first frames only warm up
          const step = () => {
            if (n === 0) start = performance.now();
            if (n === count) return done(Number(((performance.now() - start) / count).toFixed(2)));
            CurrentTime += 16;
            each?.(n);
            DrawProcess(CurrentTime);
            n++;
            requestAnimationFrame(step);
          };
          step();
        });
      const parts = Object.keys(BCGO.settings).filter(
        (name) => typeof BCGO.settings[name] === 'boolean',
      );
      const set = (on) => {
        for (const name of parts) BCGO.settings[name] = on.includes(name);
      };
      const rounds = {
        nothing: [],
        ...Object.fromEntries(parts.map((name) => [name, []])),
        everything: [],
        'everything, in the new look': [],
        'nothing, one person changing clothes': [],
        'everything, one person changing clothes': [],
        'nothing, animated clothes': [],
        'everything, animated clothes': [],
      };
      for (let round = 0; round < (frames < 20 ? 1 : 3); round++)
        for (const name in rounds) {
          if (name.includes('look')) set(name === 'look' ? ['look'] : parts);
          else
            set(name.startsWith('everything') ? parts.filter((part) => part !== 'look') : [name]);
          for (const C of ChatRoomCharacter) C.HasScriptedAssets = name.includes('animated');
          if (name.includes('animated'))
            for (let i = 0; i < 4; i++) {
              CurrentTime += 2500;
              for (const C of ChatRoomCharacter) CharacterLoadCanvas(C);
              DrawProcess(CurrentTime);
            }
          rounds[name].push(
            await measure(
              frames,
              name.includes('clothes')
                ? (n) => CharacterLoadCanvas(ChatRoomCharacter[Math.abs(n) % 10])
                : undefined,
            ),
          );
        }
      for (const name in rounds) result[name] = rounds[name].join('  ') + ' ms';
      return result;
    },
    slow ? 6 : 100,
  ),
);
await browser.close();
server.close();
