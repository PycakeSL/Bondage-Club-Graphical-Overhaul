import { giveBack, takeCanvas } from '../core/canvases.js';
import { settings } from '../settings.js';
import { drawDepth } from './depth.js';
import { drawMaterials, materialFrom } from './materials.js';
import { recordOf } from './record.js';

const known = new Map();

/** What a clothes picture shows: where it is worn, its name, and what it is made of. */
function pieceOf(C, url) {
  let piece = known.get(url);
  if (piece) return piece;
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
  const material =
    asset && !asset.Group.Name.startsWith('Hair')
      ? materialFrom(name, parts, asset.Fetish ?? [])
      : { gloss: 0, metal: 0 };
  piece = { group, name, material };
  known.set(url, piece);
  return piece;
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
  // Looking a picture up is slow, so it is done once for each. One that is still loading is
  // left out: the game draws the character again when it is there.
  const layers = record.layers
    .map((layer) =>
      layer.url ? { ...layer, ...pieceOf(C, layer.url), image: DrawGetImage(layer.url) } : layer,
    )
    .filter((layer) => layer.clear || layer.image);
  const sheets = settings.shine ? drawMaterials(layers, width, height) : [];
  if (settings.depth) sheets.push(['#00F', drawDepth(layers, width, height, flipped)]);
  let canvas = null;
  if (sheets.length) {
    const all = takeCanvas(width, height).getContext('2d');
    all.fillRect(0, 0, width, height);
    all.globalCompositeOperation = 'lighter';
    for (const [colour, sheet] of sheets) {
      sheet.globalCompositeOperation = 'source-in';
      sheet.fillStyle = colour;
      sheet.fillRect(0, 0, width, height);
      all.drawImage(sheet.canvas, 0, 0, width, height);
      giveBack(sheet.canvas);
    }
    canvas = all.canvas;
  }
  record.surface = { key, canvas };
  return canvas;
}
