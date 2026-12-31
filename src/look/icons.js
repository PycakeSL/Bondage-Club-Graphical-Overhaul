// Draws icons: ours in place of the game's, and the game's own in light instead of black.
import icons from 'icons';
import { ICON_OF, tintOf } from './icon-names.js';
import { INK, SIGNALS } from './palette.js';

const drawings = new Map();
function drawingOf(name) {
  let drawing = drawings.get(name);
  if (!drawing) {
    const { filled, paths } = icons[name];
    drawings.set(name, (drawing = { filled, paths: paths.map((d) => new Path2D(d)) }));
  }
  return drawing;
}

/** Draws one of our icons, `size` high and wide, around a point. */
export function drawIcon(ctx, name, x, y, size, color = INK) {
  const { filled, paths } = drawingOf(name);
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const path of paths) filled ? ctx.fill(path) : ctx.stroke(path);
  ctx.restore();
}

/** One of our icons as an address that a stylesheet can use, with some room around it. */
export function iconAddress(name, color = INK, room = 0) {
  const { filled, paths } = icons[name];
  const look = filled
    ? `fill="${color}"`
    : `fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;
  const lines = paths.map((d) => `<path d="${d}"/>`).join('');
  const box = [-room, -room, 24 + 2 * room, 24 + 2 * room].join(' ');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" ${look}>${lines}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export const colorOf = (name) => SIGNALS[tintOf(name)] ?? INK;
export const iconFor = (url) => ICON_OF.get(url);

const SIZE = 180;
const light = new WeakMap();

/**
 * The game's icons are black lines, made for white paper. Gives the same lines in light, or
 * the picture itself when it has colours of its own or is light already.
 * @param {HTMLImageElement | HTMLCanvasElement} picture
 */
export function inLight(picture) {
  let result = light.get(picture);
  if (result) return result;
  result = picture;
  const scale = Math.min(1, SIZE / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
  try {
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = image;
    let solid = 0;
    let colourful = 0;
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const high = Math.max(data[i], data[i + 1], data[i + 2]);
      const low = Math.min(data[i], data[i + 1], data[i + 2]);
      solid++;
      if (high - low > 60) colourful++;
      if (high < 110) dark++;
    }
    if (colourful < solid * 0.08 && dark > solid * 0.05) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(INK.slice(i, i + 2), 16));
      for (let i = 0; i < data.length; i += 4) {
        const paper = (data[i] + data[i + 1] + data[i + 2]) / 765; // white paper disappears
        data[i + 3] *= 1 - paper;
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
      }
      ctx.putImageData(image, 0, 0);
      result = canvas;
    }
  } catch {
    /* a picture of another website, which nobody may look into: it stays as it is */
  }
  light.set(picture, result);
  return result;
}
