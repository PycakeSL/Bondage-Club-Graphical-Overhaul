import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import * as palette from '../../src/look/palette.js';

const HERE = new URL('../../', import.meta.url);
const STYLES = new URL('src/look/css/', HERE);

test('DESIGN.md names every colour as it is in the code', async () => {
  const design = await readFile(new URL('DESIGN.md', HERE), 'utf8');
  const rows = [...design.matchAll(/^\| (\w+) +\| `(#[0-9A-F]{6})` \|/gm)];
  const told = Object.fromEntries(rows.map(([, name, color]) => [name, color]));
  const named = Object.entries(palette).filter(
    ([, color]) => typeof color === 'string' && color.startsWith('#'),
  );
  const { success, ...signals } = palette.SIGNALS;
  assert.equal(success, palette.TEAL);
  assert.deepEqual(told, { ...Object.fromEntries(named), ...signals });
});

test('nothing in the stylesheets has a frame around it', async () => {
  const framed = [];
  for (const file of await readdir(STYLES)) {
    const css = (await readFile(new URL(file, STYLES), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, name, own] of css.matchAll(/([^{};]+)\{([^{}]*)/g)) {
      const border = own.match(/(?:^|[\s;])border:\s*([^;]+)/)?.[1];
      if (!border || /^(0|none|unset)\b|transparent/.test(border)) continue;
      // The ring of a switch is the only one.
      if (!/border-radius:\s*50%/.test(own)) framed.push(`${file}: ${name.trim()} { ${border} }`);
    }
  }
  assert.deepEqual(framed, []);
});
