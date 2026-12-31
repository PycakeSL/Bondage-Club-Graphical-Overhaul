import { LINEAR, clamp, luma, smooth } from '../core/maths.js';
import { stage } from '../core/stage.js';
import { settings, strength } from '../settings.js';

const extras = new Map(); // made once for each room picture

/** A soft copy of the picture, and the glow of its lamps. Both are half size or less. */
function extrasOf(url, image) {
  let made = extras.get(url);
  if (made) return made;
  made = { soft: null, glow: null, power: 1 };
  try {
    const sheet = (width) =>
      Object.assign(document.createElement('canvas'), {
        width,
        height: Math.round((width * image.height) / image.width),
      }).getContext('2d');
    const soft = sheet(Math.min(1000, image.width));
    soft.imageSmoothingQuality = 'high';
    soft.drawImage(image, 0, 0, soft.canvas.width, soft.canvas.height);
    soft.filter = 'blur(1px)';
    soft.drawImage(image, 0, 0, soft.canvas.width, soft.canvas.height);
    made.soft = soft.canvas;

    // Only what is really bright glows, and fades out into the dark around it.
    const small = sheet(320),
      { width, height } = small.canvas;
    small.drawImage(image, 0, 0, width, height);
    const pixels = small.getImageData(0, 0, width, height);
    let bright = 0;
    for (let i = 0; i < pixels.data.length; i += 4) {
      const l = luma([
        LINEAR[pixels.data[i]],
        LINEAR[pixels.data[i + 1]],
        LINEAR[pixels.data[i + 2]],
      ]);
      const keep = smooth(0.3, 0.75, l);
      bright += keep / (width * height);
      for (let k = 0; k < 3; k++) pixels.data[i + k] *= keep;
    }
    small.putImageData(pixels, 0, 0);
    const glow = sheet(320);
    glow.fillRect(0, 0, width, height);
    glow.globalCompositeOperation = 'lighter';
    for (const [size, alpha] of [
      [4, 0.7],
      [12, 0.9],
      [30, 0.8],
    ]) {
      glow.filter = `blur(${size}px)`;
      glow.globalAlpha = alpha;
      glow.drawImage(small.canvas, 0, 0);
    }
    made.glow = glow.canvas;
    made.power = clamp(0.02 / Math.max(bright, 0.001), 0.12, 1); // lamps glow, a bright wall does not
  } catch {
    /* a picture that cannot be read gets neither */
  }
  if (extras.size > 12) extras.clear();
  extras.set(url, made);
  return made;
}

const veils = [];

/** The soft picture as this room shows it. The floor people stand on stays sharp. */
function veilOf(soft, image, bounds, from, to) {
  const key = [bounds.x, bounds.y, bounds.w, bounds.h, ...from, ...to].map(Math.round).join();
  let veil = veils.find((entry) => entry.key === key && entry.soft === soft);
  if (veil) return veil.canvas;
  veil = veils.length < 4 ? { canvas: document.createElement('canvas') } : veils.shift();
  veils.push(Object.assign(veil, { key, soft }));
  const ctx = veil.canvas.getContext('2d'),
    k = soft.width / image.width;
  const width = (veil.canvas.width = Math.ceil(bounds.w / 2)),
    height = (veil.canvas.height = Math.ceil(bounds.h / 2));
  ctx.drawImage(
    soft,
    from[0] * k,
    from[1] * k,
    from[2] * k,
    from[3] * k,
    (to[0] - bounds.x) / 2,
    (to[1] - bounds.y) / 2,
    to[2] / 2,
    to[3] / 2,
  );
  const fade = ctx.createLinearGradient(0, height * 0.68, 0, height * 0.94);
  fade.addColorStop(0, '#000');
  fade.addColorStop(1, 'transparent');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, height);
  return veil.canvas;
}

/** Goes right on top of the room picture, before the game darkens or tints it. */
export function drawBackdrop({ url, image, scene: { light, bounds, air }, from, to }) {
  const { soft, glow, power } = extrasOf(url, image);
  stage.ctx.save();
  if (settings.soft && soft && air.known) {
    const veil = veilOf(soft, image, bounds, from, to);
    stage.ctx.drawImage(veil, bounds.x, bounds.y, bounds.w, bounds.h);
  }
  if (settings.air && glow) {
    const now = CurrentTime / 1000;
    const flame = light.key.colour[0] > light.key.colour[2] * 1.25 && !air.outdoors;
    const flicker = flame ? 0.86 + 0.08 * Math.sin(now * 7.1) + 0.06 * Math.sin(now * 12.7 + 1) : 1;
    stage.ctx.beginPath();
    stage.ctx.rect(bounds.x, bounds.y, bounds.w, bounds.h);
    stage.ctx.clip();
    stage.ctx.globalCompositeOperation = 'screen'; // never burns out
    stage.ctx.globalAlpha = clamp(
      0.8 *
        power *
        flicker *
        light.key.strength *
        (1 - smooth(0.12, 0.4, light.level)) *
        strength(),
      0,
      1,
    );
    const k = glow.width / image.width;
    if (stage.ctx.globalAlpha > 0.01)
      stage.ctx.drawImage(glow, from[0] * k, from[1] * k, from[2] * k, from[3] * k, ...to);
  }
  stage.ctx.restore();
}
