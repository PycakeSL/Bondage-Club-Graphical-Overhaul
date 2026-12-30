import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOORS, floorOf } from '../../src/room/floors.js';

test('a wet street is wet, a dungeon is dull', () => {
  assert.equal(floorOf('Backgrounds/RainyStreetNight.jpg').wet, true);
  assert.equal(floorOf('Backgrounds/Dungeon.jpg'), null);
});

test("somebody's own room picture mirrors nobody, whatever its name", () => {
  assert.equal(floorOf('https://example.org/Backgrounds/RainyStreetNight.jpg'), null);
  assert.equal(floorOf('Backgrounds/constructor.jpg'), null);
});

test('carpets lie inside the picture, from left to right', () => {
  for (const { matte } of Object.values(FLOORS)) {
    if (matte) assert.ok(matte[0] >= 0 && matte[0] < matte[1] && matte[1] <= 1);
  }
});
