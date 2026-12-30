import assert from 'node:assert/strict';
import { test } from 'node:test';
import { materialFrom } from '../../src/people/materials.js';

const DULL = { gloss: 0, metal: 0 };
const LEATHER = { gloss: 0.5, metal: 0 };
const LATEX = { gloss: 1, metal: 0 };
const METAL = { gloss: 0, metal: 1 };

for (const [what, args, expected] of [
  ['the game says latex', ['MaidDress', [], ['Latex']], LATEX],
  ['the game says metal, whatever the name', ['ShinySteelCollar', [], ['Metal']], METAL],
  ['a tag that is no material changes nothing', ['TShirt1', [], ['Lingerie']], DULL],
  ['without a tag the name tells: latex', ['LatexPants1', [], []], LATEX],
  ['without a tag the name tells: boots', ['TallerBoots', [], []], LEATHER],
  ['sneakers are dull', ['Sneakers1', [], []], DULL],
  ['the buckle of a leather cuff is metal', ['LeatherCuffs', ['Buckle'], ['Leather']], METAL],
  ['a string is not a ring', ['LeatherCuffs', ['String'], ['Leather']], LEATHER],
]) {
  test(what, () => assert.deepEqual(materialFrom(...args), expected));
}
