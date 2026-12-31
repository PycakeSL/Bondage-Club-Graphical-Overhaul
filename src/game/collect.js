// Some of the game's screens are laid out anew. The game draws them as always, but what it
// draws is kept here first, and then drawn in its new place. A click there reaches the game as
// if it had been in the old place. So the game itself still decides what there is to see, and
// what happens.

let open = null;

/**
 * Lets the game draw, and keeps what is wanted instead of showing it.
 * @param {() => unknown} draw
 * @param {(kind: string, what: object) => boolean} isWanted
 */
export function collect(draw, isWanted) {
  const found = { button: [], text: [], note: [], image: [], bar: [] };
  open = { found, isWanted };
  try {
    draw();
  } finally {
    open = null;
  }
  return found;
}

/** @returns {boolean} whether this was kept, and must not be drawn now */
export function keep(kind, what) {
  if (!open?.isWanted(kind, what)) return false;
  open.found[kind].push(what);
  return true;
}

/** Does something as if the mouse were somewhere else. */
function withMouse([x, y], act) {
  const before = [MouseX, MouseY];
  [MouseX, MouseY] = [x, y];
  try {
    return act();
  } finally {
    [MouseX, MouseY] = before;
  }
}
const NOWHERE = [-1, -1];

/**
 * Passes a click on to the game, from the new place of a button to its old one.
 * @param {{ from: number[], box: number[] }[]} buttons
 * @param {number[]} panel where they are, all together
 * @param {{ from: number[] }[]} all also those that cannot be seen now
 */
export function clickMoved(buttons, panel, click, all = buttons) {
  const hit = buttons.find(({ box }) => MouseIn(...box));
  if (hit) return withMouse([hit.from[0] + hit.from[2] / 2, hit.from[1] + hit.from[3] / 2], click);
  const isOld = all.some(({ from }) => MouseIn(...from));
  return isOld || MouseIn(...panel) ? withMouse(NOWHERE, click) : click();
}
