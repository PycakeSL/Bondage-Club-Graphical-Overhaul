import { giveBack, takeCanvas } from '../core/canvases.js';
import { clamp, smooth } from '../core/maths.js';
import { stage, throughBlur } from '../core/stage.js';
import { settings } from '../settings.js';
import { knownRecordOf, recordOf } from './record.js';
import { lowestOf, shadowOf } from './shadows.js';

const FADE = 320; // milliseconds from the old clothes to the new ones
const ROOM = 14; // around somebody, for what sways out of their picture

/** What somebody wears and how they stand, to tell a change from an animation. */
export const lookOf = (C) =>
  C.Appearance.map(
    (item) =>
      `${item.Asset.Group.Name}/${item.Asset.Name}/${item.Color}/${JSON.stringify(item.Property?.TypeRecord ?? '')}`,
  ).join() + JSON.stringify(C.PoseMapping ?? '');

/** Keeps the pictures that are about to be replaced, to fade them out. */
export function keepPictures(C) {
  const record = knownRecordOf(C);
  if (!settings.motion || !record?.shown || CurrentTime - record.shown.time > 500) return null;
  // Clothes often arrive in several steps; they belong to one change.
  if (record.fade && CurrentTime - record.fade.start < FADE) return record.fade;
  const { place, body } = record.shown;
  const pictures = record.shown.pictures.map(({ canvas, moves }) => {
    if (![C.Canvas, C.CanvasBlink, TempCanvas.canvas].includes(canvas)) return { canvas, moves };
    const copy = takeCanvas(canvas.width, canvas.height);
    copy.getContext('2d').drawImage(canvas, 0, 0);
    return { canvas: copy, moves };
  });
  return { pictures, place, body, start: CurrentTime, look: record.look };
}

let breathing = 0, // how far everybody is, in breaths
  breathedAt = 0;

/** Counts on from the frame before, so that nobody jumps when the pace changes. */
function breathsSoFar() {
  breathing += ((CurrentTime - breathedAt) / 60_000) * settings.pace;
  breathedAt = CurrentTime;
  return breathing;
}

/** How somebody moves right now. Everybody has their own rhythm. */
function motionOf(C, body, held, place) {
  const own = (C.MemberNumber ?? 0) * 2.399,
    now = CurrentTime / 1000;
  const wave = breathsSoFar() * 2 * Math.PI + own;
  const tall = ((body.low - body.high) / place.rows) * place.height;
  return {
    breath: (settings.breath / 100) * Math.sin(wave + 0.35 * Math.sin(wave)),
    // Nobody sways who lies down, or is held by what they are in.
    sway:
      held || C.PoseMapping?.BodyFull
        ? 0
        : Math.sin(now * 0.83 + own) * 0.7 + Math.sin(now * 0.47 + own * 1.7) * 0.5,
    // Somebody curled up in a cage breathes as deep as somebody who stands.
    tall: held ? Math.max(tall, place.height * 0.5) : tall,
    hanging: lowestOf(body, place).hanging,
  };
}

/** Draws a picture in thin strips that each move a little. */
function drawStrips(picture, body, { breath, sway, tall, hanging }, place) {
  const { x, y, width, height, from, rows, flipped } = place;
  /** How far down the body a part of the picture is: 0 at the top, 1 at the feet. */
  const downBody = (v) =>
    clamp((from + v * rows - body.high) / Math.max(1, body.low - body.high), 0, 1);
  const strips = clamp(Math.round(height / 28), 8, 140);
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
  stage.ctx.save();
  if (flipped) stage.ctx.scale(-1, -1);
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
      stage.ctx.drawImage(
        picture,
        0,
        from + a * rows,
        picture.width,
        (b - a) * rows,
        left,
        top,
        wide,
        bottom - top,
      );
    top = bottom;
  }
  stage.ctx.restore();
}

/** Draws a picture as it is. */
function drawStill(picture, { x, y, width, height, from, rows, flipped }) {
  stage.ctx.save();
  if (flipped) stage.ctx.scale(-1, -1);
  const [left, top] = flipped ? [-(x + width), -(y + height)] : [x, y];
  stage.ctx.drawImage(picture, 0, from, picture.width, rows, left, top, width, height);
  stage.ctx.restore();
}

/** The pictures of one person, on top of each other. `motion` is null when nobody moves. */
function drawStack({ pictures, body, place }, motion) {
  for (const { canvas, moves } of pictures) {
    if (moves && motion && body) drawStrips(canvas, body, motion, place);
    else drawStill(canvas, place);
  }
}

/** The old pictures turning into the new ones, `part` of the way. */
function drawMix(old, now, motion, part) {
  const { stage: main, area } = { stage: stage.ctx, area: areaOf(now.place) };
  const [before, after] = [old, now].map((stack) => {
    stage.ctx = takeCanvas(Math.ceil(area.w), Math.ceil(area.h)).getContext('2d');
    stage.ctx.imageSmoothingQuality = main.imageSmoothingQuality;
    stage.ctx.setTransform(1, 0, 0, 1, -area.x, -area.y);
    drawStack(stack, motion);
    stage.ctx.setTransform(1, 0, 0, 1, 0, 0);
    return stage.ctx;
  });
  stage.ctx = main;
  after.globalCompositeOperation = 'destination-in';
  after.globalAlpha = part;
  after.fillRect(0, 0, area.w, area.h);
  after.globalCompositeOperation = 'lighter'; // adds up to a true mix
  after.globalAlpha = 1 - part;
  after.drawImage(before.canvas, 0, 0);
  main.drawImage(after.canvas, area.x, area.y);
  giveBack(before.canvas);
  giveBack(after.canvas);
}

const areaOf = ({ x, y, width, height }) => ({
  x: Math.floor(x) - ROOM,
  y: Math.floor(y) - ROOM,
  w: width + 2 * ROOM + 1,
  h: height + 2 * ROOM + 1,
});

/**
 * Draws somebody: breathing, swaying and changing clothes softly, as far as that is on.
 * @param {{canvas: HTMLCanvasElement, moves: boolean}[]} pictures from back to front
 */
export function drawSomebody(C, pictures, place) {
  const record = recordOf(C);
  const now = { pictures, place, body: record.apart ? record.apart.body : shadowOf(C) };
  let { fade } = record;
  const part = fade ? (CurrentTime - fade.start) / FADE : 1;
  if (fade && (!settings.motion || part >= 1 || part < 0 || fade.place.flipped !== place.flipped)) {
    for (const { canvas } of fade.pictures) giveBack(canvas);
    fade = record.fade = null;
  }
  const motion =
    settings.motion && now.body && pictures.some(({ moves }) => moves)
      ? motionOf(C, now.body, !!record.apart, place)
      : null;
  throughBlur(areaOf(place), () => {
    if (fade) {
      // The old clothes go where the new ones are, so that nobody is seen twice.
      const old = {
        ...fade,
        place: { ...fade.place, x: place.x + (place.width - fade.place.width) / 2 },
      };
      drawMix(old, now, motion, smooth(0, 1, part));
    } else drawStack(now, motion);
  });
  if (settings.motion) record.shown = { ...now, time: CurrentTime };
}
