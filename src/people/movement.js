import { giveBack, takeCanvas } from '../core/canvases.js';
import { clamp, smooth } from '../core/maths.js';
import { settings } from '../settings.js';
import { knownRecordOf, recordOf } from './record.js';
import { lowestOf, shadowOf } from './shadows.js';

const FADE = 320; // milliseconds from the old clothes to the new ones
const mixer = document.createElement('canvas').getContext('2d');

/** What somebody wears and how they stand, to tell a change from an animation. */
export const lookOf = (C) =>
  C.Appearance.map(
    (item) =>
      `${item.Asset.Group.Name}/${item.Asset.Name}/${item.Color}/${JSON.stringify(item.Property?.TypeRecord ?? '')}`,
  ).join() + JSON.stringify(C.PoseMapping ?? '');

/** Keeps the picture that is about to be replaced, to fade it out. */
export function keepPicture(C) {
  const record = knownRecordOf(C);
  if (!settings.motion || !record?.shown || CurrentTime - record.shown.time > 500) return null;
  // Clothes often arrive in several steps; they belong to one change.
  if (record.fade && CurrentTime - record.fade.start < FADE) return record.fade;
  const { place } = record.shown;
  let { canvas } = record.shown;
  if (canvas === C.Canvas || canvas === C.CanvasBlink) {
    const copy = takeCanvas(canvas.width, canvas.height);
    copy.getContext('2d').drawImage(canvas, 0, 0);
    canvas = copy;
  }
  return { canvas, place, start: CurrentTime, look: record.look };
}

/** The old picture turning into the new one, `part` of the way. */
function mixed(fade, canvas, place, part) {
  mixer.canvas.width = Math.ceil(place.width);
  mixer.canvas.height = Math.ceil(place.height);
  const { width, height } = mixer.canvas;
  const old = fade.place;
  mixer.imageSmoothingQuality = 'high';
  mixer.globalAlpha = 1 - part;
  mixer.drawImage(
    fade.canvas,
    0,
    old.from,
    fade.canvas.width,
    old.rows,
    (width - old.width) / 2,
    old.y - place.y,
    old.width,
    old.height,
  );
  mixer.globalCompositeOperation = 'lighter'; // adds up to a true mix
  mixer.globalAlpha = part;
  mixer.drawImage(canvas, 0, place.from, canvas.width, place.rows, 0, 0, width, height);
  return mixer.canvas;
}

/** Somebody in a cage or on a cross: the furniture is part of their picture. */
const isHeldStill = (C) => C.IsEnclose() || C.IsMounted() || !!InventoryGet(C, 'ItemDevices');

const STILL = { breath: 0, sway: 0, tall: 0, hanging: false };

let breathing = 0, // how far everybody is, in breaths
  breathedAt = 0;

/** Counts on from the frame before, so that nobody jumps when the pace changes. */
function breathsSoFar() {
  breathing += ((CurrentTime - breathedAt) / 60_000) * settings.pace;
  breathedAt = CurrentTime;
  return breathing;
}

/** How somebody moves right now. Everybody has their own rhythm. */
function motionOf(C, body, place) {
  const own = (C.MemberNumber ?? 0) * 2.399,
    now = CurrentTime / 1000;
  const wave = breathsSoFar() * 2 * Math.PI + own;
  const lying = !!C.PoseMapping?.BodyFull;
  return {
    breath: (settings.breath / 100) * Math.sin(wave + 0.35 * Math.sin(wave)),
    sway: lying ? 0 : Math.sin(now * 0.83 + own) * 0.7 + Math.sin(now * 0.47 + own * 1.7) * 0.5,
    tall: ((body.low - body.high) / place.rows) * place.height,
    hanging: lowestOf(body, place).hanging,
  };
}

/** Draws a picture in thin strips that each move a little. */
function drawStrips({ picture, first, count }, body, { breath, sway, tall, hanging }, place) {
  const { x, y, width, height, from, rows, flipped } = place;
  /** How far down the body a part of the picture is: 0 at the top, 1 at the feet. */
  const downBody = (v) =>
    body ? clamp((from + v * rows - body.high) / (body.low - body.high), 0, 1) : 1;

  MainCanvas.save();
  if (flipped) MainCanvas.scale(-1, -1);
  const strips = clamp(Math.round(height / 28), 8, 36);
  const start = flipped ? -(y + height) : y,
    end = start + height;
  /** Where in the picture a height of the screen shows, from 0 to 1. The chest lifts what is above it. */
  const rowAt = (edge) => {
    const v = (edge - start) / height;
    return clamp(
      v + (0.0034 * tall * breath * (1 - smooth(0.28, 0.62, downBody(v)))) / height,
      0,
      1,
    );
  };
  let top = start;
  for (let i = 0; i < strips; i++) {
    // Whole pixels, so that no gap shows between two strips.
    const bottom = i === strips - 1 ? end : Math.round(start + (height * (i + 1)) / strips);
    const a = rowAt(top),
      b = rowAt(bottom);
    const u = downBody((a + b) / 2);
    // Feet stay on the ground; somebody hanging swings from what holds them.
    const loose = hanging && !flipped ? u : 1 - u;
    const shift = sway * tall * (hanging ? 0.008 : 0.0036) * loose ** 1.4;
    const wide = width * (1 + 0.009 * breath * Math.exp(-(((u - 0.3) / 0.12) ** 2)));
    const left = (flipped ? -(x + width) : x) + (width - wide) / 2 + shift;
    if (bottom > top && b > a)
      MainCanvas.drawImage(
        picture,
        0,
        first + a * count,
        picture.width,
        (b - a) * count,
        left,
        top,
        wide,
        bottom - top,
      );
    top = bottom;
  }
  MainCanvas.restore();
}

/**
 * Draws somebody breathing, swaying and changing clothes softly.
 * @returns {boolean} false when there is nothing to move, so the game can draw them
 */
export function drawMoving(C, canvas, place) {
  const record = recordOf(C);
  const body = shadowOf(C);
  const still = !body || isHeldStill(C);
  const part = record.fade ? (CurrentTime - record.fade.start) / FADE : 1;
  if (record.fade && (part >= 1 || part < 0 || record.fade.place.flipped !== place.flipped)) {
    giveBack(record.fade.canvas);
    record.fade = null;
  }
  if (still && !record.fade) return false;

  let source = { picture: canvas, first: place.from, count: place.rows };
  if (record.fade) {
    const picture = mixed(record.fade, canvas, place, smooth(0, 1, part));
    source = { picture, first: 0, count: picture.height };
  }
  drawStrips(source, body, still ? STILL : motionOf(C, body, place), place);
  return true;
}
