import assert from 'node:assert/strict';
import { before, test } from 'node:test';

let airOf;

before(async () => {
  // The little of the game and the browser that this module touches.
  const context = new Proxy({}, { get: () => () => context, set: () => true });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  globalThis.localStorage = { getItem: () => null };
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.BackgroundsTagIndoor = 'Indoor';
  globalThis.BackgroundsTagOutdoor = 'Outdoor';
  globalThis.BackgroundsList = [
    { Name: 'MainHall', Tag: ['Indoor'] },
    { Name: 'RainyStreetNight', Tag: ['Outdoor'] },
    { Name: 'ParkWinter', Tag: ['Outdoor'] },
    { Name: 'BeachSunset', Tag: ['Outdoor'] },
  ];
  ({ airOf } = await import('../../src/room/air.js'));
});

for (const [room, kind] of [
  ['MainHall', 'dust'],
  ['RainyStreetNight', 'rain'],
  ['ParkWinter', 'snow'],
  ['BeachSunset', null],
]) {
  test(`${room}: ${kind ?? 'nothing'} in the air`, () => {
    assert.equal(airOf(`Backgrounds/${room}.jpg`).kind, kind);
  });
}

test("somebody's own room picture is left alone", () => {
  const air = airOf('https://example.org/RainyStreetNight.jpg');
  assert.deepEqual(air, { known: false, outdoors: false, kind: null });
});
