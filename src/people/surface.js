import { giveBack, takeCanvas } from '../core/canvases.js';
import { settings } from '../settings.js';
import { drawDepth } from './depth.js';
import { drawMaterials, materialFrom } from './materials.js';
import { groupOf, listOf } from './placed.js';
import { recordOf } from './record.js';

const known = new Map();

/** What a clothes picture shows: where it is worn, its name, and what it is made of. */
function pieceOf(C, url) {
  let piece = known.get(url);
  if (piece) return piece;
  const [name, ...parts] = url
    .split('/')
    .at(-1)
    .replace(/\.png$/i, '')
    .split('_');
  const group = groupOf(url);
  const asset =
    AssetGet(C.AssetFamily, group, name) ??
    C.Appearance.find((item) => item.Asset.Name === name)?.Asset;
  const material =
    asset && !asset.Group.Name.startsWith('Hair')
      ? materialFrom(name, parts, asset.Fetish ?? [])
      : { gloss: 0, metal: 0 };
  // Bright edges suit a buckle. On a whole cage they would look like neon tubes.
  if (group === 'ItemDevices') material.metal *= 0.4;
  piece = { group, name, material };
  known.set(url, piece);
  return piece;
}

/**
 * The pictures of these layers. Looking one up is slow, so it is done once for each. One that
 * is still loading is left out, and its address goes to `late`.
 */
function loaded(C, layers, late) {
  const there = [];
  for (const layer of layers) {
    if (layer.clear) {
      there.push(layer);
      continue;
    }
    const image = DrawGetImage(layer.url);
    if (image) there.push({ ...layer, ...pieceOf(C, layer.url), image });
    else late.push(layer.url);
  }
  return there;
}

/**
 * The game draws somebody again when a picture of their clothes arrives, but not for their
 * arms and hands. So we look for those, and throw away what was made without them.
 */
export function lookForLate(C) {
  const record = recordOf(C);
  if (!record.late.some((url) => DrawGetImage(url))) return;
  record.late = [];
  const parts = record.apart?.parts ?? [];
  const kept = record.kept?.surfaces;
  const made = [record, ...parts].map(({ surface }) => surface);
  for (const surface of [...made, ...(kept?.values() ?? [])]) giveBack(surface?.canvas);
  record.surface = null;
  for (const part of parts) part.surface = null;
  kept?.clear();
  for (const picture of record.lit) picture.key = null;
}

/** Adds pictures to a map, each in its own colour. */
function addTo(map, sheets) {
  const { width, height } = map.canvas;
  map.globalCompositeOperation = 'lighter';
  for (const [colour, sheet] of sheets) {
    sheet.globalCompositeOperation = 'source-in';
    sheet.fillStyle = colour;
    sheet.fillRect(0, 0, width, height);
    map.drawImage(sheet.canvas, 0, 0, width, height);
    giveBack(sheet.canvas);
  }
  return map.canvas;
}

/**
 * A map of somebody's clothes for the painter, or null when it would be empty: red is
 * gloss, green is metal, and blue is the shadow that lies on them.
 */
export function surfaceOf(C, flipped = false) {
  const record = recordOf(C);
  const key = `${settings.shine}|${settings.depth && (flipped ? 'up' : 'down')}`;
  if (record.surface?.key === key) return record.surface.canvas;
  giveBack(record.surface?.canvas);
  const { width, height } = C.Canvas;
  const layers = loaded(C, record.layers, record.late);
  const sheets = settings.shine ? drawMaterials(layers, width, height) : [];
  if (settings.depth) sheets.push(['#00F', drawDepth(layers, width, height, flipped)]);
  let canvas = null;
  if (sheets.length) {
    const map = takeCanvas(width, height).getContext('2d');
    map.fillRect(0, 0, width, height);
    canvas = addTo(map, sheets);
  }
  record.surface = { key, canvas };
  return canvas;
}

/**
 * The same map for one part of somebody in furniture. The shadows are those of everything
 * together, but only the part itself shines: not what is behind a wire door on the door too.
 */
export function surfaceOfPart(C, flipped, part) {
  const whole = surfaceOf(C, flipped);
  if (!whole || !settings.shine) return whole;
  const { kept, surface } = recordOf(C);
  const { key } = surface;
  if (part.surface?.key === key) return part.surface.canvas;
  const list = kept && listOf(part.layers);
  if (kept?.surfaces.get(list)?.key === key) {
    part.surface = kept.surfaces.get(list);
    kept.surfaces.delete(list);
    return part.surface.canvas;
  }
  giveBack(part.surface?.canvas);
  const { width, height } = whole;
  const map = takeCanvas(width, height).getContext('2d');
  map.drawImage(whole, 0, 0);
  map.globalCompositeOperation = 'multiply';
  map.fillStyle = '#00F';
  map.fillRect(0, 0, width, height);
  part.surface = {
    key,
    canvas: addTo(map, drawMaterials(loaded(C, part.layers, []), width, height)),
  };
  return part.surface.canvas;
}
