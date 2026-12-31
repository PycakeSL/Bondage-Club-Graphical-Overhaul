// What is in the air of the game's room pictures. The names of most rainy and snowy ones
// say so; the others are listed here, judged by eye.
export const RAIN = new Set(['DystopianCity']);
/** Rain on stone and roofs. Between trees it sounds softer. */
export const DOWNPOUR = new Set(['DystopianCity', 'RainyStreetDay', 'RainyStreetNight']);
export const SNOW = new Set(['ParkWinter', 'StreetNight']);
/** Dry open ground, where the wind picks up sand. */
export const SAND = new Set([
  'Desert',
  'MedinaMarket',
  'SchoolRuins',
  'SlumRuins',
  'Wagons',
  'WesternStreet',
]);
/** The game calls these outdoors, but there is a roof, or trees that let in single rays. */
export const DUST = new Set([
  'BeachHotel1',
  'CastleHall1',
  'DeepForest',
  'ForestCave',
  'ForestPath',
  'HeavenEntrance',
  'SpookyForest',
  'Tavern1',
]);
/** The game's tags for rooms with walls around them. */
const INSIDE = ['Indoor', 'Asylum', 'Pandora'];

/**
 * @param {string} name the game's name for the room picture, such as MainHall
 * @param {string[]} tags what the game says about it
 * @returns {'rain' | 'snow' | 'sand' | 'dust' | null}
 */
export function weatherOf(name, tags) {
  if (/^Rain/.test(name) || RAIN.has(name)) return 'rain';
  if (/^Snow/.test(name) || SNOW.has(name)) return 'snow';
  if (SAND.has(name)) return 'sand';
  if (DUST.has(name) || tags.some((tag) => INSIDE.includes(tag))) return 'dust';
  return null;
}

/** @returns {'rain' | 'downpour' | 'snow' | 'sand' | null} what the weather sounds like */
export function soundOf(name, kind) {
  if (kind === 'rain' && DOWNPOUR.has(name)) return 'downpour';
  return kind === 'dust' ? null : kind;
}
