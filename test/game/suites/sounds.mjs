import { enterRoom, settle } from '../game.mjs';

export const name = 'sounds';

async function listen({ page, install }) {
  // Listens in on what goes to the loudspeakers. The browser of the tests is muted.
  await page.evaluate(() => {
    const { connect } = AudioNode.prototype;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode) {
        window.ear = this.context.createAnalyser();
        ear.fftSize = 32768;
        connect.call(this, ear);
      }
      return connect.call(this, to, ...rest);
    };
    /** How loud it is now: the size of the waves, 1 being the loudest a computer can do. */
    window.loudness = () => {
      if (!window.ear || ear.context.state !== 'running') return 0;
      const waves = new Float32Array(ear.fftSize);
      ear.getFloatTimeDomainData(waves);
      return Math.sqrt(waves.reduce((sum, v) => sum + v * v, 0) / waves.length);
    };
  });
  await install();
  await enterRoom(page, { people: 1, background: 'MainHall' });
  await page.mouse.click(400, 20); // browsers allow no sound before the first click
  await page.evaluate(() => {
    BCGO.settings.volume = 100;
    Player.AudioSettings.Volume = 1;
  });
  /** Waits until it is as loud as wanted, or as quiet, and says how loud it got. */
  return (loud) =>
    page
      .waitForFunction((loud) => (loud ? loudness() > 0.02 : loudness() < 0.0005), loud, {
        timeout: 12_000,
      })
      .then(() => page.waitForTimeout(loud ? 1200 : 0))
      .catch(() => {})
      .then(() => page.evaluate(() => loudness()));
}

export const parts = {
  rooms: async (tools) => {
    const { page, check } = tools;
    const until = await listen(tools);
    await page.waitForTimeout(500);
    check('a dry room is silent', (await page.evaluate(() => !window.ear)) === true);

    const heard = {};
    for (const [room, kind] of [
      ['RainyForestPathDay', 'rain'],
      ['RainyStreetNight', 'heavy rain'],
      ['Desert', 'wind over sand'],
      ['StreetNight', 'wind over snow'],
    ]) {
      await enterRoom(page, { people: 1, background: room });
      heard[kind] = await until(true);
      check(
        `${kind} can be heard in ${room}`,
        heard[kind] > 0.02 && heard[kind] < 0.3,
        String(heard[kind]),
      );
    }
    console.log('      loudness', JSON.stringify(heard));
  },

  silence: async (tools) => {
    const { page, check } = tools;
    const until = await listen(tools);
    await enterRoom(page, { people: 1, background: 'RainyStreetNight' });
    await until(true);
    // What has to silence it, and what brings it back.
    const quiet = async (what, off, on) => {
      await page.evaluate(off);
      const silent = await until(false);
      await page.evaluate(on);
      const back = await until(true);
      check(
        `${what} silences the rain, and it comes back`,
        silent < 0.0005 && back > 0.02,
        `${silent} ${back}`,
      );
    };
    await quiet(
      'the slider at 0',
      () => (BCGO.settings.volume = 0),
      () => (BCGO.settings.volume = 100),
    );
    await quiet(
      "the game's own volume",
      () => (Player.AudioSettings.Volume = 0),
      () => (Player.AudioSettings.Volume = 1),
    );
    await quiet(
      'being deaf',
      () => {
        window.hears = Player.GetDeafLevel;
        Player.GetDeafLevel = () => 4;
      },
      () => (Player.GetDeafLevel = window.hears),
    );
    await page.evaluate(() => {
      InventoryWear(Player, 'PaddedBlindfold', 'ItemHead');
      CharacterRefresh(Player, false, false);
    });
    await settle(page);
    const blind = await until(true);
    check('a blindfold does not cover the ears', blind > 0.02, String(blind));
    await enterRoom(page, { people: 1, background: 'MainHall' });
    const after = await until(false);
    check('it is silent again in the next dry room', after < 0.0005, String(after));
  },
};
