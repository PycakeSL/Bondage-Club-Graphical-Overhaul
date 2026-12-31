import assert from 'node:assert/strict';
import { before, test } from 'node:test';

let airOf;

before(async () => {
  // The little of the game and the browser that this module touches.
  const context = new Proxy({}, { get: () => () => context, set: () => true });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  globalThis.localStorage = { getItem: () => null };
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.BackgroundsTagOutdoor = 'Outdoor';
  globalThis.BackgroundsList = [
    { Name: 'MainHall', Tag: ['Indoor'] },
    { Name: 'RainyStreetNight', Tag: ['Outdoor'] },
    { Name: 'RainyForestPathDay', Tag: ['Outdoor'] },
    { Name: 'ParkWinter', Tag: ['Outdoor'] },
    { Name: 'BeachSunset', Tag: ['Outdoor'] },
    { Name: 'DystopianCity', Tag: ['Outdoor', 'SciFiFantasy'] },
    { Name: 'StreetNight', Tag: ['Outdoor'] },
    { Name: 'Desert', Tag: ['Outdoor'] },
    { Name: 'PandoraCell0', Tag: ['Pandora'] },
    { Name: 'Tavern1', Tag: ['Outdoor'] },
    { Name: 'PoolBottom', Tag: ['Aquatic'] },
  ];
  ({ airOf } = await import('../../src/room/air.js'));
});

for (const [room, kind] of [
  ['MainHall', 'dust'],
  ['RainyStreetNight', 'rain'],
  ['ParkWinter', 'snow'],
  ['BeachSunset', null],
  ['DystopianCity', 'rain'],
  ['StreetNight', 'snow'],
  ['Desert', 'sand'],
  ['PandoraCell0', 'dust'],
  ['Tavern1', 'dust'],
  ['PoolBottom', null],
]) {
  test(`${room}: ${kind ?? 'nothing'} in the air`, () => {
    assert.equal(airOf(`Backgrounds/${room}.jpg`).kind, kind);
  });
}

test('rain sounds louder in a street than between trees, and dust makes no sound', () => {
  const soundIn = (room) => airOf(`Backgrounds/${room}.jpg`).sound;
  assert.equal(soundIn('RainyStreetNight'), 'downpour');
  assert.equal(soundIn('DystopianCity'), 'downpour');
  assert.equal(soundIn('RainyForestPathDay'), 'rain');
  assert.equal(soundIn('Desert'), 'sand');
  assert.equal(soundIn('MainHall'), null);
});

test("somebody's own room picture is left alone", () => {
  const air = airOf('https://example.org/RainyStreetNight.jpg');
  assert.deepEqual(air, { known: false, outdoors: false, kind: null, sound: null });
});
