import { giveBack } from '../core/canvases.js';
import { isTakingApart, watchParts } from './furniture.js';
import { keepPictures, lookOf } from './movement.js';
import { listOf, noting } from './placed.js';
import { canvasesOf, forget, knownRecordOf, recordOf } from './record.js';

/**
 * The outline and the shine of animated clothes stay the same while the clothes do. The
 * first seconds do not count, because pictures may still be arriving, and now and then
 * we look again.
 */
function keepMeasured(record, old) {
  const settled = CurrentTime - record.since > 3000 && old.measured > record.since + 2000;
  if (!settled || CurrentTime - old.measured >= 10000) return;
  record.measured = old.measured;
  record.shadow = old.shadow;
  if (listOf(old.layers) !== listOf(record.layers)) return;
  record.surface = old.surface;
  record.late = old.late;
  const { apart } = old;
  record.kept = apart?.body
    ? {
        body: apart.body,
        surfaces: new Map(apart.parts.map(({ layers, surface }) => [listOf(layers), surface])),
      }
    : old.kept; // nobody has looked at them since the last time
}

/** The game is putting a character's picture together anew: start over, but waste nothing. */
export function rebuild(C, build) {
  if (isTakingApart(C)) return build();
  const fade = keepPictures(C),
    old = knownRecordOf(C);
  forget(C);
  const result = build();
  const record = recordOf(C);
  record.look = lookOf(C);
  record.since = old?.look === record.look ? old.since : CurrentTime;
  record.measured = CurrentTime;
  // Blinking lights and the like rebuild a character all the time; that is no change.
  if (fade && !(C.HasScriptedAssets && fade.look === record.look)) record.fade = fade;
  if (!old) return result;
  if (C.HasScriptedAssets) keepMeasured(record, old);

  const inUse = new Set(canvasesOf(record));
  const spare = [...canvasesOf(old), ...(fade?.pictures.map(({ canvas }) => canvas) ?? [])];
  for (const canvas of spare) if (!inUse.has(canvas)) giveBack(canvas);
  return result;
}

/** Passes the clothes on to the game's drawing code, and writes them down on the way. */
export function noteLayers(C, draw) {
  if (isTakingApart(C)) return watchParts(draw);
  return noting((recordOf(C).layers = []), draw);
}
