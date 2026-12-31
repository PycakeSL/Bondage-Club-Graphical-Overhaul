// Puts the modules in src/ together into the one file a userscript has to be.
//   node tools/build.mjs           writes dist/bondage-club-graphics-plus.user.js
//   node tools/build.mjs --check   only says whether that file is up to date
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'rolldown';

const root = new URL('../', import.meta.url);
const FILE = 'dist/bondage-club-graphics-plus.user.js';
const target = new URL(FILE, root);
const { version, description, homepage, license } = JSON.parse(
  await readFile(new URL('package.json', root), 'utf8'),
);

/** The addresses the game can be played at. */
const SITES = [
  'bondageprojects.elementfx.com',
  'bondageprojects.com',
  'bondageeurope.com',
  'bondage-europe.com',
  'bondage-asia.com',
];

const header = [
  ['name', 'Bondage Club Graphics+'],
  ['namespace', 'https://www.bondageprojects.com/'],
  ['version', version],
  ['description', description],
  ...SITES.flatMap((site) => [
    ['match', `https://${site}/*`],
    ['match', `https://www.${site}/*`],
  ]),
  ['homepageURL', homepage],
  ['supportURL', `${homepage}/issues`],
  ['downloadURL', `${homepage}/raw/main/${FILE}`],
  ['license', license],
  ['run-at', 'document-end'],
  ['grant', 'none'],
].map(([key, value]) => `// @${key.padEnd(12)} ${value}`);

const { output } = await build({
  input: fileURLToPath(new URL('src/main.js', root)),
  moduleTypes: { '.vert': 'text', '.frag': 'text', '.opus': 'base64' },
  output: { format: 'iife', minify: false },
  write: false,
  logLevel: 'warn',
});

const script = [
  '// ==UserScript==',
  ...header,
  '// ==/UserScript==',
  '// Copyright (C) 2026 PycakeSL. Free software under the GNU General Public License,',
  '// version 3, without any warranty: https://www.gnu.org/licenses/gpl-3.0.html',
  '// Made from the files in src/ by tools/build.mjs: change those, not this one.',
  '',
  output[0].code,
].join('\n');

if (process.argv.includes('--check')) {
  const existing = await readFile(target, 'utf8').catch(() => '');
  if (existing.replaceAll('\r\n', '\n') !== script) {
    console.error(`${FILE} is out of date: run "pnpm build".`);
    process.exit(1);
  }
  console.log(`${FILE} is up to date.`);
} else {
  await mkdir(new URL('.', target), { recursive: true });
  await writeFile(target, script);
  console.log(`${FILE}, version ${version}, ${Math.round(script.length / 1024)} kB`);
}
