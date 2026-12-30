import { clamp } from '../core/maths.js';
import { settings, strength } from '../settings.js';
import { pictureOf } from './lit.js';
import { lowestOf, shadowOf } from './shadows.js';

const ROW = 3; // a rippled reflection is drawn in rows this high
/** The game leaves little floor below the feet; squeezed like this, more of somebody fits in. */
const SQUEEZE = 0.55;
const mirror = document.createElement('canvas').getContext('2d');

/** Somebody upside down below their own feet, fading out towards us. */
function drawReflection(place, scene) {
  const { C, x, y, width, height, from, rows, flipped } = place;
  const body = C.Canvas && !flipped && shadowOf(C);
  if (!body) return;
  const { lowest, hanging } = lowestOf(body, place);
  const { bounds, floor } = scene;
  // The feet touch their reflection a little above the lowest point of the soles.
  const line = lowest - 0.004 * height;
  const deep = bounds.y + bounds.h - line;
  if (hanging || deep < 2) return;

  // Half the size: floors blur what they mirror.
  const w = (mirror.canvas.width = Math.ceil(width / 2)),
    h = (mirror.canvas.height = Math.ceil(deep / 2));
  mirror.setTransform(0.5, 0, 0, -0.5 * SQUEEZE, 0, ((line - y) / 2) * SQUEEZE);
  mirror.drawImage(
    pictureOf(place, C.Canvas, scene),
    0,
    from,
    C.Canvas.width,
    rows,
    0,
    0,
    width,
    height,
  );
  mirror.setTransform(1, 0, 0, 1, 0, 0);
  const fade = mirror.createLinearGradient(0, 0, 0, height * 0.045);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0.15)');
  mirror.globalCompositeOperation = 'destination-in';
  mirror.fillStyle = fade;
  mirror.fillRect(0, 0, w, h);

  MainCanvas.globalAlpha = clamp((floor.wet ? 0.75 : 0.6) * floor.shine * strength(), 0, 0.9);
  if (!floor.wet) {
    MainCanvas.drawImage(mirror.canvas, x, line, width, deep);
    return;
  }
  const now = settings.motion ? CurrentTime / 1000 : 0;
  for (let row = 0; row < deep; row += ROW) {
    const wave = Math.sin(row * 0.42 - now * 2.1) + 0.6 * Math.sin(row * 0.19 + now * 1.3 + x);
    const shift = (wave * clamp(row / 30, 0.15, 1) * width) / 260;
    const high = Math.min(ROW, deep - row);
    MainCanvas.drawImage(
      mirror.canvas,
      0,
      row / 2,
      w,
      high / 2,
      x + shift,
      line + row,
      width,
      high,
    );
  }
}

/** People in wet and polished floors. Like shadows, from the places of the frame before. */
export function drawReflections(places, scene) {
  const { x, y, w, h } = scene.bounds;
  const { matte } = scene.floor;
  MainCanvas.save();
  MainCanvas.beginPath();
  if (matte) {
    MainCanvas.rect(x, y, clamp(matte[0] - x, 0, w), h);
    MainCanvas.rect(clamp(matte[1], x, x + w), y, clamp(x + w - matte[1], 0, w), h);
  } else MainCanvas.rect(x, y, w, h);
  MainCanvas.clip();
  for (const place of places) drawReflection(place, scene);
  MainCanvas.restore();
}
