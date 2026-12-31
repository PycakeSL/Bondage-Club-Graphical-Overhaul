// What this look has instead of boxes: soft light, and soft darkness without an edge.
import { GLOW } from './palette.js';
import { rgba } from './colours.js';

const lights = new Map();
/** Light that is strongest in the middle, drawn once for each colour. */
function lightOf(color) {
  let light = lights.get(color);
  if (light) return light;
  const { r, g, b, a } = rgba(color);
  const at = (part) => `rgba(${r},${g},${b},${a * part})`;
  light = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const ctx = light.getContext('2d');
  const shine = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  shine.addColorStop(0, at(1));
  shine.addColorStop(0.55, at(0.45));
  shine.addColorStop(0.8, at(0.12));
  shine.addColorStop(1, at(0));
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, 128, 128);
  if (lights.size > 200) lights.clear();
  lights.set(color, light);
  return light;
}

/** Soft light behind something. It reaches as far as the box, and is nothing at its edge. */
export function drawLight(ctx, x, y, w, h, color = GLOW, strength = 1) {
  if (strength <= 0) return;
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * strength;
  ctx.drawImage(lightOf(color), x, y, w, h);
  ctx.globalAlpha = before;
}

const SMALLER = 4; // nothing in it is sharp, so it can be drawn small
const shades = new Map();
/**
 * A patch of one colour that fades out towards all its edges.
 * @param {number} reach how far the fading goes
 */
function shadeOf(w, h, color, reach) {
  const key = `${w}|${h}|${reach}|${color}`;
  let shade = shades.get(key);
  if (shade) return shade;
  const [wide, high] = [Math.max(2, Math.ceil(w / SMALLER)), Math.max(2, Math.ceil(h / SMALLER))];
  shade = Object.assign(document.createElement('canvas'), { width: wide, height: high });
  const ctx = shade.getContext('2d');
  const image = ctx.createImageData(wide, high);
  const { r, g, b, a } = rgba(color);
  const inside = Math.min(reach, w / 2, h / 2);
  for (let i = 0; i < high; i++)
    for (let j = 0; j < wide; j++) {
      // How far this spot is outside of the part that is one colour, seen from the nearest side.
      const dx = Math.max(0, inside - Math.min(j + 0.5, wide - j - 0.5) * SMALLER) / inside;
      const dy = Math.max(0, inside - Math.min(i + 0.5, high - i - 0.5) * SMALLER) / inside;
      const left = Math.max(0, 1 - Math.hypot(dx, dy));
      const at = (i * wide + j) * 4;
      image.data[at] = r;
      image.data[at + 1] = g;
      image.data[at + 2] = b;
      image.data[at + 3] = 255 * a * left * left * (3 - 2 * left);
    }
  ctx.putImageData(image, 0, 0);
  if (shades.size > 400) shades.clear();
  shades.set(key, shade);
  return shade;
}

export function drawShade(ctx, x, y, w, h, color, reach = 26) {
  // A few sizes only, so that a text that counts does not need a new one each time.
  const wide = Math.ceil(w / 16) * 16;
  const high = Math.ceil(h / 8) * 8;
  ctx.drawImage(
    shadeOf(wide, high, color, reach),
    x - (wide - w) / 2,
    y - (high - h) / 2,
    wide,
    high,
  );
}

/**
 * Darkness from one side of a part of the picture, which is gone where the free part begins.
 * @param {number} from where it begins to be dark
 * @param {number} to where it is as dark as it gets
 * @param {boolean} [isDown] whether it goes up and down instead of left and right
 */
export function drawFall(ctx, [x, y, w, h], from, to, strength, isDown = false) {
  const ends = isDown ? [0, from, 0, to] : [from, 0, to, 0];
  const fall = ctx.createLinearGradient(...ends);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    fall.addColorStop(t, `rgba(9,11,20,${strength * t * t * (3 - 2 * t)})`);
  }
  ctx.fillStyle = fall;
  ctx.fillRect(x, y, w, h);
}

/** A thin line that fades out: to the right, or to both sides. */
export function drawLine(ctx, x, y, w, color, { both = false, high = 1.5 } = {}) {
  const { r, g, b, a } = rgba(color);
  const line = ctx.createLinearGradient(x, 0, x + w, 0);
  const clear = `rgba(${r},${g},${b},0)`;
  if (both) {
    line.addColorStop(0, clear);
    line.addColorStop(0.5, color);
  } else line.addColorStop(0, color);
  line.addColorStop(1, clear);
  ctx.fillStyle = a ? line : clear;
  ctx.fillRect(x, y - high / 2, w, high);
}

const IN = 110; // milliseconds for the light to come
const OUT = 200; // and to go again
const warm = new Map();
/**
 * How bright the light at a place is now, from 0 to 1: it comes and goes softly.
 * @param {string} key says which place it is
 */
export function warmth(key, isHere) {
  const was = warm.get(key);
  if (!isHere && !was) return 0;
  const now = performance.now();
  // Whatever was not drawn for a while was on another screen.
  const since = was && now - was.time < 250 ? now - was.time : 0;
  const before = was && now - was.time < 250 ? was.value : 0;
  const value = Math.min(1, Math.max(0, before + (isHere ? since / IN : -since / OUT)));
  if (!isHere && value === 0) warm.delete(key);
  else warm.set(key, { value, time: now });
  return value;
}
