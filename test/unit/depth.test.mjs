import assert from 'node:assert/strict';
import { test } from 'node:test';
import { castOf } from '../../src/people/depth.js';

test('make-up and faces are painted on: no shadow, and nothing hides under them', () => {
  for (const group of ['Blush', 'Eyes', 'Eyes2', 'Mouth', 'BodyMarkings']) {
    assert.equal(castOf(group), null);
  }
});

test('one body has no shadows at its seams', () => {
  for (const group of ['BodyUpper', 'BodyLower', 'ArmsLeft']) assert.equal(castOf(group).dark, 0);
});

test('a loose coat throws more shadow than stockings', () => {
  assert.ok(castOf('ClothOuter').far > castOf('Socks').far);
  assert.ok(castOf('ClothOuter').dark > castOf('Socks').dark);
});
