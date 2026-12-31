import { giveBack, takeCanvas } from './canvases.js';

/** What everything is drawn on: the game's picture, or for a moment a sheet in between. */
export const stage = { ctx: null };

/**
 * Draws through the blur that the game has switched on. All at once, because blurring every
 * drop of rain by itself would be far too slow.
 * @param {{x: number, y: number, w: number, h: number}} area
 */
export function throughBlur({ x, y, w, h }, draw) {
  const { ctx } = stage;
  if (!ctx.filter || ctx.filter === 'none') {
    draw();
    return;
  }
  const sheet = takeCanvas(Math.ceil(w), Math.ceil(h));
  stage.ctx = sheet.getContext('2d');
  stage.ctx.setTransform(1, 0, 0, 1, -x, -y);
  try {
    draw();
  } finally {
    stage.ctx = ctx;
  }
  ctx.drawImage(sheet, x, y);
  giveBack(sheet);
}
