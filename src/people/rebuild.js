import { giveBack } from '../core/canvases.js';
import { keepPicture, lookOf } from './movement.js';
import { forget, knownRecordOf, recordOf } from './record.js';

const urls = (layers) => layers.map((layer) => layer.url ?? layer.clear).join();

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
  if (urls(old.layers) === urls(record.layers)) record.surface = old.surface;
}

/** The game is putting a character's picture together anew: start over, but waste nothing. */
export function rebuild(C, build) {
  const fade = keepPicture(C),
    old = knownRecordOf(C);
  forget(C);
  const result = build();
  const record = recordOf(C);
  record.look = lookOf(C);
  record.since = old?.look === record.look ? old.since : CurrentTime;
  record.measured = CurrentTime;
  // Blinking lights and the like rebuild a character all the time; that is no change.
  if (fade && !(C.HasScriptedAssets && fade.look === record.look)) record.fade = fade;
  if (C.HasScriptedAssets) keepMeasured(record, old);

  const inUse = [record.fade?.canvas, record.surface?.canvas, record.shadow?.canvas];
  const lit = [...(old?.lit.values() ?? [])].map((entry) => entry.canvas);
  for (const canvas of [
    old?.surface?.canvas,
    old?.shadow?.canvas,
    old?.fade?.canvas,
    fade?.canvas,
    ...lit,
  ]) {
    if (!inUse.includes(canvas)) giveBack(canvas);
  }
  return result;
}

/** Passes the clothes on to the game's drawing code, and writes them down on the way. */
export function noteLayers(C, draw) {
  const layers = (recordOf(C).layers = []);
  const image = (name) => (url, x, y, options) => {
    layers.push({ url, x, y, options });
    return draw[name](url, x, y, options);
  };
  return {
    ...draw,
    drawImage: image('drawImage'),
    drawImageColorize: image('drawImageColorize'),
    clearRect: (...clear) => {
      layers.push({ clear });
      return draw.clearRect(...clear);
    },
  };
}
