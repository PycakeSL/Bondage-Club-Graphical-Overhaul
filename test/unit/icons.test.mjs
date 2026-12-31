import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { ICON_OF } from '../../src/look/icon-names.js';

const folder = new URL('../../src/look/icons/', import.meta.url);
const files = (await readdir(folder)).filter((name) => name.endsWith('.svg'));
const drawn = new Set(files.map((name) => name.slice(0, -4)));

test('every icon that stands for one of the game’s has a drawing', () => {
  const names = ICON_OF instanceof Map ? [...ICON_OF.values()] : Object.values(ICON_OF);
  assert.ok(names.length > 100);
  assert.deepEqual(
    [...new Set(names)].filter((name) => !drawn.has(name)),
    [],
  );
});

test('no drawing brings a script or an address along', async () => {
  for (const file of files) {
    const svg = await readFile(new URL(file, folder), 'utf8');
    assert.match(svg, /<path\s+d="/, file);
    assert.doesNotMatch(
      svg.replace('http://www.w3.org/2000/svg', ''),
      /script|href|https?:/i,
      file,
    );
  }
});

test('the finished plugin names the makers of the icons', async () => {
  const dist = new URL('../../dist/bondage-club-graphical-overhaul.user.js', import.meta.url);
  const license = await readFile(new URL('LICENSE', folder), 'utf8');
  const script = await readFile(dist, 'utf8');
  assert.ok(script.includes(license.replaceAll('\r\n', '\n').trim()));
});
