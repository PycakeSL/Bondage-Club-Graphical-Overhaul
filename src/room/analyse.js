import { LINEAR, clamp, luma, smooth } from '../core/maths.js';

/** The colour of `c` at brightness 1, softened so that nobody turns fully orange or blue. */
function hue(c, amount) {
  const l = Math.max(luma(c), 0.004);
  const tint = c.map((v) => 1 + (clamp(v / l, 0.35, 1.9) - 1) * amount);
  const after = luma(tint);
  return tint.map((v) => v / after);
}

/**
 * Works out a room's light from a small copy of its picture.
 * @param {Uint8ClampedArray} data RGBA pixels
 */
export function analyse(data, width, height) {
  const count = width * height;
  const lums = new Float32Array(count);
  const top = [0, 0, 0],
    bottom = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    const c = [LINEAR[data[i * 4]], LINEAR[data[i * 4 + 1]], LINEAR[data[i * 4 + 2]]];
    lums[i] = luma(c);
    const half = i < count / 2 ? top : bottom;
    for (let k = 0; k < 3; k++) half[k] += c[k] / (count / 2);
  }
  const mean = (luma(top) + luma(bottom)) / 2;

  // The key light is the brightest part of the picture: lamps, windows, sky.
  const sorted = Float32Array.from(lums).sort();
  const brightest = sorted.subarray(Math.floor(count * 0.96));
  const bright = brightest.reduce((sum, v) => sum + v, 0) / brightest.length;
  const threshold = sorted[Math.floor(count * 0.9)];
  let weight = 0,
    x = 0,
    y = 0;
  const colour = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    if (lums[i] < threshold) continue;
    const w = lums[i] - threshold + 1e-4;
    weight += w;
    x += (w * ((i % width) + 0.5)) / width;
    y += (w * (Math.floor(i / width) + 0.5)) / height;
    for (let k = 0; k < 3; k++) colour[k] += w * LINEAR[data[i * 4 + k]];
  }
  return {
    level: mean,
    top: hue(top, 0.7),
    bottom: hue(bottom, 0.7),
    key: {
      x: x / weight,
      y: y / weight,
      colour: hue(
        colour.map((v) => v / weight),
        0.9,
      ),
      // A lamp in a dark hall is a strong light; an evenly lit wall is none.
      strength: smooth(1.5, 6, bright / Math.max(mean, 0.004)) * 0.75 + 0.25,
    },
  };
}
