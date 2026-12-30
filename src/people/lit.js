import { takeCanvas } from '../core/canvases.js';
import { clamp } from '../core/maths.js';
import { settings, strength } from '../settings.js';
import { paint } from './painter.js';
import { recordOf } from './record.js';
import { surfaceOf } from './surface.js';

function litCanvas(C, source, light, screenX, zoom, flipped) {
  // Eight steps are enough to turn the light, and save repainting while people move.
  const across =
    Math.round(clamp(((screenX.light - screenX.person) / screenX.width) * 1.8, -1, 1) * 4) / 4;
  const step = Math.round(clamp(zoom, 0.25, 1) * 8) / 8;
  const key = `${light.id}|${across}|${settings.strength}|${flipped}|${settings.light}|${settings.shine}|${settings.depth}|${settings.sharp && step}`;
  const record = recordOf(C);
  let done = record.lit.get(source);
  if (done?.key === key) return done.canvas;
  done ??= { canvas: takeCanvas(source.width, source.height) };
  const up = -0.55;
  // The game turns an upside-down character by half a circle after this.
  const length = Math.hypot(across, up) * (flipped ? -1 : 1);
  try {
    const power = strength();
    const how = {
      amount: settings.light ? power : 0,
      shine: settings.shine ? power : 0,
      depth: settings.depth ? power : 0,
      crisp: settings.sharp ? 0.55 : 0,
      zoom: step,
      flipped,
    };
    if (
      !paint(source, done.canvas, surfaceOf(C, flipped), light, [across / length, up / length], how)
    )
      return null;
  } catch {
    return null; // clothes from an addon that the browser does not let us read
  }
  done.key = key;
  record.lit.set(source, done);
  return done.canvas;
}

/** Somebody's picture in the light of the room, or as the game made it when nothing changes. */
export function pictureOf({ C, x, width, flipped }, source, { light, lightX, bounds }) {
  if (!(settings.light || settings.shine || settings.depth || settings.sharp)) return source;
  const where = { light: lightX, person: x + width / 2, width: bounds.w };
  return litCanvas(C, source, light, where, width / source.width, flipped) ?? source;
}
