// What to do with a colour that was chosen for white paper.
import { FACES, INK, MUTED, tinted } from './palette.js';

let probe = null;
const known = new Map();

/** Red, green, blue (0 to 255) and how solid (0 to 1) any colour is that a browser knows. */
export function rgba(color) {
  let found = known.get(color);
  if (found) return found;
  probe ??= document.createElement('canvas').getContext('2d');
  probe.fillStyle = '#000';
  probe.fillStyle = color;
  const text = probe.fillStyle;
  const [r, g, b, a = 1] = text.startsWith('#')
    ? [1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16))
    : text.match(/[\d.]+/g).map(Number);
  found = { r, g, b, a };
  if (known.size > 2000) known.clear(); // somebody is counting through all colours
  known.set(color, found);
  return found;
}

const linear = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
/** How bright a colour is to the eye, from 0 to 1. */
export const brightness = ({ r, g, b }) =>
  0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

const isGrey = ({ r, g, b }) => Math.max(r, g, b) - Math.min(r, g, b) < 34;

/** The brightness from which text can be read well on our dark glass. */
const READABLE = 0.27;

/** A text colour for dark glass: the same one when it can be read there. */
export function readable(color) {
  const c = rgba(color);
  const light = brightness(c);
  if (light >= READABLE || c.a === 0) return color;
  if (isGrey(c)) return light < 0.12 ? INK : MUTED;
  // Red stays red, only lighter.
  for (let part = 0.15; part < 1; part += 0.1) {
    const mixed = { r: 0, g: 0, b: 0 };
    for (const k in mixed) mixed[k] = Math.round(c[k] + (255 - c[k]) * part);
    if (brightness(mixed) >= READABLE) return `rgb(${mixed.r},${mixed.g},${mixed.b})`;
  }
  return INK;
}

export const isLight = (color) => brightness(rgba(color)) > 0.5;

export const isDark = (color) => brightness(rgba(color)) < 0.03;

/** Whether this is white, or as good as white: the colour of paper. */
export const isPaper = (color) => {
  const c = rgba(color);
  return isGrey(c) && c.a > 0.9 && brightness(c) > 0.6;
};

/** Whether a button of this colour shows the colour itself, as in a paint box. */
export const isColourful = (color) => !isGrey(rgba(color)) && rgba(color).a > 0;

/** @returns {import('./palette.js').Face} the face for a button that the game gives this colour */
export function faceFor(color) {
  const c = rgba(color);
  if (c.a === 0) return FACES.clear;
  if (isGrey(c)) {
    const light = brightness(c);
    return light > 0.72 || light < 0.03 ? FACES.rest : FACES.off;
  }
  // The game marks what is chosen in cyan and light blue.
  const isBlue = c.b > 150 && c.g > 130 && c.r < c.g && c.g - c.r > 34;
  return isBlue ? FACES.chosen : tinted(c);
}
