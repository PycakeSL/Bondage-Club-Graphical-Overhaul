import { giveBack, takeCanvas } from '../core/canvases.js';
import { recordOf } from './record.js';

const METAL_PART =
  /metal|steel|chain|buckle|(^|[^tp])ring|stud|lock|zip|rivet|bell|screw|spike|hook|clasp/i;
const METAL = /steel|metal|chain|shackle|iron|handcuff|armou?r/i;
const LATEX = /latex|rubber|pvc|vinyl|shiny|catsuit/i;
const LEATHER = /leather|boot|heel|pump|loafer|harness|belt/i;
const DULL = /sock|sneaker|slipper|sandal|snow|wool|fur|sheer|lace|cotton/i;
const known = new Map();

/**
 * How much a piece of clothing shines: its gloss, and how far it is metal.
 * @param {string} name the game's name for it, such as LeatherCuffs
 * @param {string[]} parts what the picture shows of it, such as Buckle
 * @param {string[]} tags what the game says it is made of
 */
export function materialFrom(name, parts, tags) {
  // The game says what many things are made of; the names of the others tell.
  const said = tags.filter((tag) => ['Latex', 'Leather', 'Metal'].includes(tag));
  const is = (tag, pattern) => (said.length ? said.includes(tag) : pattern.test(name));
  const latex = is('Latex', LATEX),
    leather = is('Leather', LEATHER),
    metal = is('Metal', METAL);
  if (parts.some((part) => METAL_PART.test(part)) || (metal && !latex && !leather))
    return { gloss: 0, metal: 1 };
  if (DULL.test(name)) return { gloss: 0, metal: 0 };
  return { gloss: latex ? 1 : leather ? 0.5 : 0, metal: 0 };
}

/** The material in a clothes picture. */
function materialOf(C, url) {
  let material = known.get(url);
  if (material) return material;
  // Assets/Female3DCG/<group>/[pose/]<name>_<part>_<part>.png, or Override/<body>/<group>
  const path = url.split('/');
  const [name, ...parts] = path
    .at(-1)
    .replace(/\.png$/i, '')
    .split('_');
  const group = path[2] === 'Override' ? path[4] : path[2];
  const asset =
    AssetGet(C.AssetFamily, group, name) ??
    C.Appearance.find((item) => item.Asset.Name === name)?.Asset;
  material =
    asset && !asset.Group.Name.startsWith('Hair')
      ? materialFrom(name, parts, asset.Fetish ?? [])
      : { gloss: 0, metal: 0 };
  known.set(url, material);
  return material;
}

/**
 * A map of what shines on a character, or null when nothing does. It is made the
 * way the game stacks the clothes, so a dull thing over a shiny one hides it.
 */
export function materialsOf(C) {
  const record = recordOf(C);
  if (record.materials !== undefined) return record.materials;
  const layers = record.layers.map((layer) => ({
    ...layer,
    material: layer.url ? materialOf(C, layer.url) : null,
  }));
  const first = layers.findIndex(({ material }) => material && (material.gloss || material.metal));
  if (first < 0) return (record.materials = null);
  const { width, height } = C.Canvas;
  const sheet = () => takeCanvas(width, height).getContext('2d');
  const maps = [
    ['gloss', '#F00', sheet()],
    ['metal', '#0F0', sheet()],
  ];
  for (const { url, x, y, options, clear, material } of layers.slice(first)) {
    for (const [kind, , map] of maps) {
      if (clear) {
        map.clearRect(...clear);
        continue;
      }
      if (options.BlendingMode && options.BlendingMode !== 'source-over') continue; // only tints what is below
      const plain = { ...options, HexColor: undefined };
      DrawImageEx(url, map, x, y, { ...plain, BlendingMode: 'destination-out' });
      if (material[kind])
        DrawImageEx(url, map, x, y, { ...plain, Alpha: (options.Alpha ?? 1) * material[kind] });
    }
  }
  const both = sheet();
  both.fillRect(0, 0, width, height);
  both.globalCompositeOperation = 'lighter';
  for (const [, colour, map] of maps) {
    map.globalCompositeOperation = 'source-in';
    map.fillStyle = colour;
    map.fillRect(0, 0, width, height);
    both.drawImage(map.canvas, 0, 0);
    giveBack(map.canvas);
  }
  return (record.materials = both.canvas);
}
