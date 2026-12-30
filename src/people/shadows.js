import { takeCanvas } from '../core/canvases.js';
import { clamp } from '../core/maths.js';
import { strength } from '../settings.js';
import { recordOf } from './record.js';

const SMALL = 4; // shadows are soft, so a quarter of the size is plenty
const outline = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

/** The outline of a character as a soft shadow, and where it touches the ground. */
export function shadowOf(C) {
  const record = recordOf(C);
  if (record.shadow !== undefined) return record.shadow;
  const width = Math.ceil(C.Canvas.width / SMALL),
    height = Math.ceil(C.Canvas.height / SMALL);
  const ctx = outline;
  ctx.canvas.width = width;
  ctx.canvas.height = height;
  ctx.drawImage(C.Canvas, 0, 0, width, height);
  let alpha;
  try {
    alpha = ctx.getImageData(0, 0, width, height).data;
  } catch {
    return (record.shadow = null);
  }

  const solid = (x, y) => alpha[(y * width + x) * 4 + 3] > 110;
  const rowUsed = (y) => {
    for (let x = 0; x < width; x++) if (solid(x, y)) return true;
    return false;
  };
  let low = height - 1,
    high = 0;
  while (low > 0 && !rowUsed(low)) low--;
  while (high < low && !rowUsed(high)) high++;
  if (low <= high) return (record.shadow = null);

  // Everything within a hand's breadth of the lowest point rests on the ground.
  const touches = [];
  const band = Math.max(high, low - 9);
  for (let x = 0, from = -1; x <= width; x++) {
    let on = false;
    for (let y = band; x < width && y <= low && !on; y++) on = solid(x, y);
    if (on && from < 0) from = x;
    if (!on && from >= 0) {
      if (x - from > 2) touches.push([from * SMALL, x * SMALL]);
      from = -1;
    }
  }
  if (!touches.length) return (record.shadow = null);

  // Black, soft, and fading with the distance from the ground.
  const soft = takeCanvas(width, height).getContext('2d');
  soft.filter = 'blur(2.5px)';
  soft.drawImage(ctx.canvas, 0, 0);
  soft.filter = 'none';
  soft.globalCompositeOperation = 'source-in';
  const fade = soft.createLinearGradient(0, high, 0, low);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(0.55, 'rgba(0,0,0,0.45)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  soft.fillStyle = fade;
  soft.fillRect(0, 0, width, height);
  return (record.shadow = {
    canvas: soft.canvas,
    low: (low + 1) * SMALL,
    high: high * SMALL,
    touches,
  });
}

/** One soft round spot, stretched into every contact shadow. */
const spot = (function () {
  const ctx = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext(
    '2d',
  );
  const round = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  round.addColorStop(0, 'rgba(0,0,0,1)');
  round.addColorStop(0.45, 'rgba(0,0,0,0.6)');
  round.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = round;
  ctx.fillRect(0, 0, 64, 64);
  return ctx.canvas;
})();

function drawSpot(x, y, width, height, alpha) {
  MainCanvas.globalAlpha = clamp(alpha, 0, 1);
  MainCanvas.drawImage(spot, x - width / 2, y - height / 2, width, height);
}

/** How far somebody's lowest point is above the floor, as a part of the picture's height. */
export function lowestOf(shadow, { y, height, from, rows, flipped }) {
  const lowest = flipped
    ? y + height - ((shadow.high - from) / rows) * height
    : y + ((shadow.low - from) / rows) * height;
  const floor = y + height * 0.965;
  const raised = (floor - lowest) / height;
  return { lowest, floor, raised, hanging: flipped || raised > 0.06 };
}

/** @param {{C: object, x: number, y: number, width: number, height: number, from: number, rows: number, flipped: boolean}} place */
function drawShadow(place, scene) {
  const { C, x, width } = place;
  const shadow = C.Canvas && shadowOf(C);
  if (!shadow) return;
  const power = strength();
  const scale = width / C.Canvas.width;
  const { lowest, floor, raised, hanging } = lowestOf(shadow, place);

  if (hanging) {
    // Hanging: only a wide, faint pool on the floor below.
    drawSpot(
      x + width / 2,
      floor,
      width * 0.6,
      width * 0.13,
      (0.4 - clamp(raised, 0, 0.5) * 0.4) * power,
    );
    return;
  }

  const { touches } = shadow;
  const left = touches[0][0],
    right = touches.at(-1)[1];
  const middle = (left + right) / 2;
  const ground = lowest - 6 * scale;

  // The body's shadow lies on the floor, away from the light.
  const away = -clamp(((scene.lightX - (x + width / 2)) / scene.bounds.w) * 1.8, -1, 1) * 0.75;
  MainCanvas.save();
  MainCanvas.globalAlpha = clamp((0.2 + 0.4 * scene.light.key.strength) * power, 0, 0.8);
  MainCanvas.transform(1, 0, -away, 0.24, x + middle * scale, ground);
  MainCanvas.drawImage(
    shadow.canvas,
    -middle * scale,
    -shadow.low * scale,
    width,
    C.Canvas.height * scale,
  );
  MainCanvas.restore();

  drawSpot(x + middle * scale, ground, (right - left + 130) * scale, 58 * scale, 0.5 * power);
  for (const [a, b] of touches)
    drawSpot(
      x + ((a + b) / 2) * scale,
      ground + 2 * scale,
      (b - a + 34) * scale,
      26 * scale,
      0.85 * power,
    );
  MainCanvas.globalAlpha = 1;
}

/**
 * Shadows belong under everybody, so they are drawn before the first person, from
 * the places of the frame before. That is a few hundredths of a second old.
 */
export function drawShadows(places, scene) {
  const { x, y, w, h } = scene.bounds;
  MainCanvas.save();
  MainCanvas.beginPath();
  MainCanvas.rect(x, y, w, h);
  MainCanvas.clip();
  for (const place of places) drawShadow(place, scene);
  MainCanvas.restore();
}
