import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyse } from '../../src/room/analyse.js';

const WIDTH = 48;
const HEIGHT = 24;

/** The light of a made-up room picture. */
function lightOf(pixel) {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    data.set([...pixel(i % WIDTH, Math.floor(i / WIDTH)), 255], i * 4);
  }
  return analyse(data, WIDTH, HEIGHT);
}

const lamp = lightOf((x, y) => (x > 38 && x < 44 && y < 9 ? [255, 170, 70] : [30, 28, 34]));
const greyWall = lightOf(() => [128, 128, 128]);

test('a lamp on the right is found on the right', () => {
  assert.ok(lamp.key.x > 0.75);
  assert.ok(lamp.key.y < 0.45);
});

test('an orange lamp gives orange light', () => {
  assert.ok(lamp.key.colour[0] > lamp.key.colour[2] * 1.4);
});

test('a lamp in the dark is a strong light', () => {
  assert.ok(lamp.key.strength > 0.9);
  assert.ok(lamp.level < 0.1);
});

test('an even grey wall adds no colour and little direction', () => {
  assert.ok(Math.abs(greyWall.top[0] - greyWall.top[2]) < 0.01);
  assert.ok(greyWall.key.strength < 0.3);
});
