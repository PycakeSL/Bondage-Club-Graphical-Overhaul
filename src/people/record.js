/**
 * What we made for each character, thrown away when the game redraws them.
 * `lit`       their pictures in the light of the room (people/lit.js)
 * `apart`     themselves and the furniture they are in (people/furniture.js)
 * `kept`      what `apart` can take over from the last time, while their clothes blink
 * `shadow`    their outline as a shadow (people/shadows.js)
 * `layers`    the clothes the game drew, in order
 * `surface`   the map of what shines and what is in the shade (people/surface.js)
 * `late`      addresses of pictures that were still missing for that map
 * `look`      what they wear, `since` when, and when it was last `measured`
 * `shown`     what was drawn last, and where
 * `fade`      the pictures that are fading out (people/movement.js)
 */
const newRecord = () => ({
  lit: [],
  apart: undefined,
  kept: null,
  shadow: undefined,
  layers: [],
  surface: null,
  late: [],
  look: '',
  since: 0,
  measured: 0,
  shown: null,
  fade: null,
});

const records = new WeakMap();

export function recordOf(C) {
  let record = records.get(C);
  if (!record) records.set(C, (record = newRecord()));
  return record;
}

/** The record if there is one, without making it. */
export const knownRecordOf = (C) => records.get(C);
export const forget = (C) => records.delete(C);

/** Every canvas that a record holds on to. */
export const canvasesOf = (record) =>
  [
    record.surface?.canvas,
    record.shadow?.canvas,
    ...record.lit.map(({ canvas }) => canvas),
    ...(record.apart?.parts.flatMap(({ open, closed, surface }) => [
      open,
      closed,
      surface?.canvas,
    ]) ?? []),
    ...[...(record.kept?.surfaces.values() ?? [])].map((surface) => surface?.canvas),
    ...(record.fade?.pictures.map(({ canvas }) => canvas) ?? []),
  ].filter(Boolean);
