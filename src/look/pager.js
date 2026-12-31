// Below the people in a full room: one page back, who is in view, and one page further.
import { drawIcon } from './icons.js';
import { INK, PALE_VIOLET, SOFT } from './palette.js';
import { drawLabel } from './parts.js';
import { drawLight, drawShade, warmth } from './soft.js';

const [X, Y, W, H] = [575, 938, 250, 48];
const SIDE = 58;

/** Where it is, and where its two buttons are. */
export const PAGER = {
  box: [X, Y, W, H],
  back: [X, Y, SIDE, H],
  next: [X + W - SIDE, Y, SIDE, H],
};

/** @param {'back' | 'next' | null} under the button that the mouse is on */
export function drawPager(ctx, label, under) {
  ctx.save();
  drawShade(ctx, X - 20, Y - 10, W + 40, H + 20, 'rgba(9,11,20,0.72)', 34);
  for (const side of ['back', 'next']) {
    const [x, y, w, h] = PAGER[side];
    const warm = warmth(`pager ${side}`, side === under);
    drawLight(ctx, x + w / 2 - 40, y + h / 2 - 40, 80, 80, undefined, warm);
    const name = side === 'back' ? 'chevron-left' : 'chevron-right';
    drawIcon(ctx, name, x + w / 2, y + h / 2, 28, warm > 0.45 ? PALE_VIOLET : INK);
  }
  if (label) drawLabel(ctx, label, X + W / 2, Y + H / 2, W - 2 * SIDE, { color: SOFT, limit: 22 });
  ctx.restore();
}
