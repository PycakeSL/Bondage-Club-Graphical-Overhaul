// Where people stand when the room fills the screen. The chat lies to the right of them.

/** The part of the screen that people have to themselves. */
export const WIDTH = 1400;
/** So many people are shown at once. The others are on the next pages. */
export const AT_ONCE = 5;

/** How large people are, and where the floor is, for one person up to five. */
const ZOOM = [0.94, 0.94, 0.94, 0.88, 0.8];
const FLOOR = [955, 955, 955, 935, 905];
/** Two people do not stand at the two ends of the room. */
const WIDEST_STEP = 480;

/** The game draws somebody's shoes at this height of their picture. */
const SHOES = 960;

/** @typedef {{ zoom: number, floor: number, left: number, step: number }} Row */

/** @returns {Row} the row for a number of people */
export function rowFor(count) {
  const people = Math.min(AT_ONCE, Math.max(1, count));
  const step = Math.min(WIDEST_STEP, WIDTH / people);
  const left = (WIDTH - step * (people - 1)) / 2;
  return { zoom: ZOOM[people - 1], floor: FLOOR[people - 1], left, step };
}

/** The place of one person: the left top corner of their picture, as the game counts it. */
export function placeIn(row, index) {
  const centre = row.left + index * row.step;
  return {
    centre,
    zoom: row.zoom,
    x: centre - 250 * row.zoom,
    y: row.floor - SHOES * row.zoom,
    floor: row.floor,
  };
}

/** One step from where the row is to where it should be. */
export function moveRow(row, goal, part) {
  const moved = {};
  for (const key in goal) {
    const next = row[key] + (goal[key] - row[key]) * part;
    moved[key] = Math.abs(goal[key] - next) < 0.002 ? goal[key] : next;
  }
  return moved;
}

/**
 * Who comes first on a page. The last page is always full, so that people never change their
 * size from one page to the next.
 */
const lastStart = (total) => Math.max(0, total - AT_ONCE);
export const pageStart = (start, total) => Math.min(Math.max(0, start), lastStart(total));

/** The page that somebody is on. */
export const pageWith = (index, total) =>
  pageStart(Math.floor(Math.max(0, index) / AT_ONCE) * AT_ONCE, total);

/** One page back (-1) or further (1). After the last page comes the first. */
export function turnPage(start, total, by) {
  const last = lastStart(total);
  if (by > 0) return start >= last ? 0 : pageStart(start + AT_ONCE, total);
  if (start <= 0) return last;
  // From the full last page back to where the page before it begins.
  return Math.max(0, (Math.ceil(start / AT_ONCE) - 1) * AT_ONCE);
}

export const PLATE_HEIGHT = 44;
/**
 * How high the name of somebody is. Other addons draw their signs along the top of the
 * picture, just like the game; then the name goes above those.
 */
export const plateTop = ({ y }, hasSigns) => Math.max(6, hasSigns ? y - PLATE_HEIGHT - 4 : y - 10);

/**
 * Who is under the mouse: whoever is nearest, unless the mouse is above or below them.
 * @param {ReturnType<typeof placeIn>[]} places
 */
export function personAt(places, x, y) {
  let nearest = -1;
  let best = Infinity;
  places.forEach(({ centre, zoom, y: top, floor }, i) => {
    const away = Math.abs(x - centre);
    if (away > 250 * zoom || y < top || y > floor + 40 * zoom) return;
    if (away < best) [best, nearest] = [away, i];
  });
  return nearest;
}
