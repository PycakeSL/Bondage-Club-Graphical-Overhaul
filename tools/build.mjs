// Puts the modules in src/ together into the one file a userscript has to be.
//   node tools/build.mjs           writes the files in dist/
//   node tools/build.mjs --check   only says whether they are up to date
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'rolldown';

const root = new URL('../', import.meta.url);
/**
 * The same script twice. Script managers know a script by its name, and look for new versions
 * where it was installed from. So everybody who installed it under the old name goes on
 * getting it there, and under that name.
 */
const FILES = {
  'dist/bondage-club-graphical-overhaul.user.js': 'Bondage Club Graphical Overhaul',
  'dist/bondage-club-graphics-plus.user.js': 'Bondage Club Graphics+',
};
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

const headerOf = (file, name) =>
  [
    ['name', name],
    ['namespace', 'https://www.bondageprojects.com/'],
    ['version', version],
    ['description', description],
    ...SITES.flatMap((site) => [
      ['match', `https://${site}/*`],
      ['match', `https://www.${site}/*`],
    ]),
    ['homepageURL', homepage],
    ['supportURL', `${homepage}/issues`],
    ['downloadURL', `${homepage}/raw/main/${file}`],
    ['license', license],
    ['run-at', 'document-end'],
    ['grant', 'none'],
  ].map(([key, value]) => `// @${key.padEnd(12)} ${value}`);

/** Makes `import icons from 'icons'` work: the lines of every drawing in src/look/icons. */
const icons = {
  name: 'icons',
  resolveId: (id) => (id === 'icons' ? id : null),
  async load(id) {
    if (id !== 'icons') return null;
    const folder = new URL('src/look/icons/', root);
    const found = {};
    for (const file of (await readdir(folder)).filter((name) => name.endsWith('.svg')).sort()) {
      const svg = await readFile(new URL(file, folder), 'utf8');
      const paths = [...svg.matchAll(/<path\s+d="([^"]+)"/g)].map(([, d]) => d);
      found[file.slice(0, -4)] = { filled: svg.includes('fill="currentColor"'), paths };
    }
    return `export default ${JSON.stringify(found)}`;
  },
};

const { output } = await build({
  input: fileURLToPath(new URL('src/main.js', root)),
  plugins: [icons],
  moduleTypes: { '.vert': 'text', '.frag': 'text', '.css': 'text', '.opus': 'base64' },
  output: { format: 'iife', minify: false },
  write: false,
  logLevel: 'warn',
});

const iconLicense = await readFile(new URL('src/look/icons/LICENSE', root), 'utf8');

const scriptOf = (file, name) =>
  [
    '// ==UserScript==',
    ...headerOf(file, name),
    '// ==/UserScript==',
    '// Copyright (C) 2026 PycakeSL. Free software under the GNU General Public License,',
    '// version 3, without any warranty: https://www.gnu.org/licenses/gpl-3.0.html',
    '// The makers of Bondage Club have an additional permission to build it into the game:',
    `// ${homepage}/blob/main/PERMISSION.md`,
    '// Made from the files in src/ by tools/build.mjs: change those, not this one.',
    '/*',
    'The icons are from Tabler Icons, https://tabler.io/icons, under this license:',
    '',
    iconLicense.replaceAll('\r\n', '\n').trim(),
    '*/',
    '',
    output[0].code,
  ].join('\n');

const isCheck = process.argv.includes('--check');
await mkdir(new URL('dist/', root), { recursive: true });
for (const [file, name] of Object.entries(FILES)) {
  const target = new URL(file, root);
  const script = scriptOf(file, name);
  if (!isCheck) {
    await writeFile(target, script);
    console.log(`${file}, version ${version}, ${Math.round(script.length / 1024)} kB`);
    continue;
  }
  const existing = await readFile(target, 'utf8').catch(() => '');
  if (existing.replaceAll('\r\n', '\n') !== script) {
    console.error(`${file} is out of date: run "pnpm build".`);
    process.exit(1);
  }
  console.log(`${file} is up to date.`);
}
