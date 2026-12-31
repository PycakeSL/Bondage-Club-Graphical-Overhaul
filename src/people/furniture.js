// Somebody in a cage or on a cross is one picture together with it. To let them breathe while
// it stands still, the game puts them together a second time, and we take a copy whenever it
// changes between clothes and furniture.
import { giveBack, takeCanvas } from '../core/canvases.js';
import { groupOf, noting, watchHole } from './placed.js';
import { recordOf } from './record.js';
import { rowsOf } from './shadows.js';

const HOLDS = ['Enclose', 'OneWayEnclose', 'Mounted'];
/** More changes than this would cost too much memory, and hardly anything has them. */
const MOST = 7;

/** The places on somebody where they wear what holds them, such as ItemDevices. */
const holdersOf = (C) =>
  new Set(
    C.Appearance.filter(
      (item) =>
        item.Asset.Group.Name === 'ItemDevices' ||
        HOLDS.some((effect) => InventoryItemHasEffect(item, effect)),
    ).map(({ Asset }) => Asset.DynamicGroupName ?? Asset.Group.Name),
  );

/** What is being taken apart now. */
let work = null;
/** Whether this is about `C`: a costume may draw a second character on the way. */
export const isTakingApart = (C) => work?.C === C;

/** The sheets the game is drawing on, for open and for closed eyes, and where on them. */
function sheetsNow({ Canvas, CanvasBlink }) {
  const card = GLDrawCanvas?.GL;
  return GLVersion === 'No WebGL' || !card || card.isContextLost()
    ? [
        [Canvas, 0],
        [CanvasBlink, 0],
      ]
    : [
        [GLDrawCanvas, 0],
        [GLDrawCanvas, -GLDrawCanvas.width / 2],
      ];
}

/** Keeps what is there as one part, and starts the next on empty sheets. */
function nextPart(draw) {
  const { C, parts, moves, layers } = work;
  const { width, height } = C.Canvas;
  const [open, closed] = sheetsNow(C).map(([sheet, x]) => {
    const copy = takeCanvas(width, height);
    copy.getContext('2d').drawImage(sheet, x, 0);
    return copy;
  });
  parts.push({ open, closed, moves, layers });
  work.layers = [];
  // Everything, also when an addon has moved where the game starts to count.
  draw.clearRect(-width, 0, 3 * width, height);
  draw.clearRectBlink(-width, 0, 3 * width, height);
}

/** The game's drawing functions, watching for changes between clothes and furniture. */
export function watchParts(draw) {
  const image = (name) => (url, x, y, options) => {
    const moves = !work.holders.has(groupOf(url));
    work.moves ??= moves;
    // What only tints the things below it has to stay with them.
    const tints = options?.BlendingMode && options.BlendingMode !== 'source-over';
    if (moves !== work.moves && !tints) {
      nextPart(draw);
      work.moves = moves;
    }
    return noting(work.layers, draw)[name](url, x, y, options);
  };
  /** Holes go through everything drawn so far. */
  const hole =
    (name, eyes) =>
    (...area) => {
      const { parts } = work;
      const cut = watchHole(() => draw[name](...area));
      const clear = cut ?? area;
      // The card has both on one sheet, next to each other.
      if (cut && eyes === 'closed') clear[0] -= GLDrawCanvas.width / 2;
      for (const part of parts) part[eyes].getContext('2d').clearRect(...clear);
      if (eyes === 'open') for (const { layers } of [...parts, work]) layers.push({ clear });
    };
  return {
    ...draw,
    drawImage: image('drawImage'),
    drawImageBlink: image('drawImageBlink'),
    drawImageColorize: image('drawImageColorize'),
    drawImageColorizeBlink: image('drawImageColorizeBlink'),
    clearRect: hole('clearRect', 'open'),
    clearRectBlink: hole('clearRectBlink', 'closed'),
  };
}

function takeApart(C, holders) {
  const { Canvas, CanvasBlink, MustDraw } = C;
  const { width, height } = Canvas;
  // The finished pictures stay as they are; this second time goes onto sheets of our own.
  const open = takeCanvas(width, height),
    closed = takeCanvas(width, height);
  Object.assign(C, { Canvas: open, CanvasBlink: closed });
  work = { C, holders, parts: [], moves: undefined, layers: [] };
  const { parts } = work;
  try {
    CharacterAppearanceBuildCanvas(C);
    parts.push({ open, closed, moves: work.moves ?? true, layers: work.layers });
  } finally {
    work = null;
    Object.assign(C, { Canvas, CanvasBlink, MustDraw });
  }
  const body =
    recordOf(C).kept?.body ?? rowsOf(parts.filter(({ moves }) => moves).map((part) => part.open));
  if (!body || parts.length > MOST) {
    for (const part of parts) [part.open, part.closed].forEach(giveBack);
    return { parts: [], body: null }; // they stay one picture, and hold still
  }
  const front = parts.findLastIndex(({ moves }) => !moves);
  parts.forEach((part, i) => {
    part.inside = i < front && C.IsEnclose();
    if (part.moves) return;
    giveBack(part.closed); // furniture does not blink
    part.closed = part.open;
  });
  return { parts, body };
}

/**
 * Somebody and the furniture they are in, from back to front, or null when they are in none.
 * Each part has its picture with `open` and with `closed` eyes, the `layers` it is made of,
 * whether it `moves`, and whether it is `inside` something. `body` is where in the picture
 * they are themselves.
 * @returns {null | {parts: object[], body: null | {low: number, high: number}}}
 */
export function partsOf(C) {
  const record = recordOf(C);
  if (record.apart !== undefined) return record.apart;
  const holders = holdersOf(C);
  return (record.apart = holders.size ? takeApart(C, holders) : null);
}
