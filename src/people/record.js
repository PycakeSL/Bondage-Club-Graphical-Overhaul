/**
 * What we made for each character, thrown away when the game redraws them.
 * `lit`       their picture in the light of the room, for each picture the game has of them
 * `shadow`    their outline as a shadow (people/shadows.js)
 * `layers`    the clothes the game drew, in order
 * `surface`   the map of what shines and what is in the shade (people/surface.js)
 * `look`      what they wear, `since` when, and when it was last `measured`
 * `shown`     what was drawn last, and where
 * `fade`      the picture that is fading out (people/movement.js)
 */
const newRecord = () => ({
  lit: new Map(),
  shadow: undefined,
  layers: [],
  surface: null,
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
