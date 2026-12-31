import { takeCanvas } from '../core/canvases.js';
import { drawPlaced } from './placed.js';

const METAL_PART =
  /metal|steel|chain|buckle|(^|[^tp])ring|stud|lock|zip|rivet|bell|screw|spike|hook|clasp/i;
const METAL = /steel|metal|chain|shackle|iron|handcuff|armou?r/i;
const LATEX = /latex|rubber|pvc|vinyl|shiny|catsuit/i;
const LEATHER = /leather|boot|heel|pump|loafer|harness|belt/i;
const DULL = /sock|sneaker|slipper|sandal|snow|wool|fur|sheer|lace|cotton/i;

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

/**
 * Where gloss and metal show, as pictures with the colour they get in the map. Made the way
 * the game stacks the clothes, so a dull thing over a shiny one hides it.
 */
export function drawMaterials(layers, width, height) {
  const first = layers.findIndex(({ material }) => material && (material.gloss || material.metal));
  if (first < 0) return [];
  const sheet = () => takeCanvas(width, height).getContext('2d');
  const sheets = { gloss: sheet(), metal: sheet() };
  for (const layer of layers.slice(first)) {
    const { options, clear, material } = layer;
    for (const kind in sheets) {
      const map = sheets[kind];
      if (clear) {
        map.clearRect(...clear);
        continue;
      }
      if (options.BlendingMode && options.BlendingMode !== 'source-over') continue; // only tints what is below
      drawPlaced(map, layer, { BlendingMode: 'destination-out' });
      if (material[kind]) drawPlaced(map, layer, { Alpha: (options.Alpha ?? 1) * material[kind] });
    }
  }
  return [
    ['#F00', sheets.gloss],
    ['#0F0', sheets.metal],
  ];
}
