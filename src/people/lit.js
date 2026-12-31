import { giveBack, takeCanvas } from '../core/canvases.js';
import { clamp } from '../core/maths.js';
import { settings, strength } from '../settings.js';
import { partsOf } from './furniture.js';
import { paint } from './painter.js';
import { recordOf } from './record.js';
import { lookForLate, surfaceOf, surfaceOfPart } from './surface.js';

const isPainted = () => settings.light || settings.shine || settings.depth || settings.sharp;

/** How a room lights somebody who stands at `place`. */
function lightingOf({ x, width, C, flipped }, { light, lightX, bounds }) {
  // Eight steps are enough to turn the light, and save repainting while people move.
  const across =
    lightX === null
      ? -0.25
      : Math.round(clamp(((lightX - x - width / 2) / bounds.w) * 1.8, -1, 1) * 4) / 4;
  const step = Math.round(clamp(width / C.Canvas.width, 0.25, 1) * 8) / 8;
  return { light, across, flipped, step };
}

/**
 * The place where a finished picture is kept. The game may draw somebody twice in one frame,
 * so there can be several; one that has not been used for a while is painted over.
 */
function keptFor({ lit }, source, key) {
  const own = lit.filter((entry) => entry.source === source).sort((a, b) => a.used - b.used);
  let entry = own.find((one) => one.key === key);
  if (!entry && (own.length > 2 || own[0]?.used < CurrentTime - 100)) [entry] = own;
  if (!entry) {
    entry = { source, key: null, canvas: takeCanvas(source.width, source.height) };
    lit.push(entry);
  }
  entry.used = CurrentTime;
  return entry;
}

/**
 * One of somebody's pictures in the light of the room.
 * @param {string[]} veils colours that the game lays over people when your eyes are covered
 * @param {object} [part] when it is only a part of them, see people/furniture.js
 * @returns {HTMLCanvasElement | null} null when it could not be made
 */
function litCanvas(C, source, { light, across, flipped, step }, veils = [], part = null) {
  if (!isPainted() && !veils.length) return source;
  const inside = !!part?.inside;
  const { light: isLit, shine, depth, sharp } = settings;
  const key = [light.id, across, settings.strength, flipped, isLit, shine, depth, sharp && step]
    .concat(inside, veils)
    .join('|');
  lookForLate(C);
  const record = recordOf(C);
  const kept = keptFor(record, source, key);
  if (kept.key === key) return kept.canvas;
  const up = -0.55;
  // The game turns an upside-down character by half a circle after this.
  const length = Math.hypot(across, up) * (flipped ? -1 : 1);
  const power = strength();
  // Through a blindfold no glint stands out, and nobody gets sharper.
  const covered = veils.length > 0;
  const how = {
    amount: isLit ? power : 0,
    shine: shine ? power * (covered ? 0.5 : 1) : 0,
    depth: depth ? power : 0,
    crisp: sharp && !covered ? 0.55 : 0,
    zoom: step,
    flipped,
    inside,
  };
  let done = true;
  try {
    if (isPainted())
      done = paint(
        source,
        kept.canvas,
        part ? surfaceOfPart(C, flipped, part) : surfaceOf(C, flipped),
        light,
        [across / length, up / length],
        how,
      );
    else {
      kept.canvas.width = source.width; // empties it
      kept.canvas.getContext('2d').drawImage(source, 0, 0);
    }
  } catch {
    done = false; // clothes from an addon that the browser does not let us read
  }
  if (!done) {
    record.lit.splice(record.lit.indexOf(kept), 1);
    giveBack(kept.canvas);
    return null;
  }
  const ctx = kept.canvas.getContext('2d');
  ctx.globalCompositeOperation = 'source-atop';
  for (const veil of veils) {
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, source.width, source.height);
  }
  ctx.globalCompositeOperation = 'source-over';
  kept.key = key;
  return kept.canvas;
}

/** Somebody's whole picture in the light of the room, or as the game made it. */
export const pictureOf = (place, scene) =>
  litCanvas(place.C, place.C.Canvas, lightingOf(place, scene)) ?? place.C.Canvas;

/**
 * What to draw for somebody, from back to front. That is one picture, or several when they
 * are in furniture. `moves` tells which of them breathe.
 * @param {HTMLCanvasElement} asDrawn the picture as the game would draw it
 * @param {boolean} closed whether they are blinking
 * @param {string[]} veils see above
 * @returns {{canvas: HTMLCanvasElement, moves: boolean}[]}
 */
export function picturesOf(place, scene, asDrawn, closed, veils) {
  const { C } = place;
  const lighting = lightingOf(place, scene);
  const apart = isPainted() || settings.motion ? partsOf(C) : null;
  if (apart?.parts.length) {
    const pictures = apart.parts.map((part) => ({
      canvas: litCanvas(C, closed ? part.closed : part.open, lighting, veils, part),
      moves: part.moves,
    }));
    if (pictures.every(({ canvas }) => canvas)) return pictures;
  }
  const own = closed ? C.CanvasBlink : C.Canvas;
  // When it cannot be made, the game's own picture is the safe one: it has the veils on it.
  const canvas = isPainted() ? litCanvas(C, own, lighting, veils) : null;
  return [{ canvas: canvas ?? asDrawn, moves: !apart }];
}
