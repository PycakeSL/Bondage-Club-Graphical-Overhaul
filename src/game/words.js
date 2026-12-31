// Words on the game's picture that can be pressed.
import { FACES } from '../look/palette.js';
import { drawWord, wordWidth } from '../look/parts.js';

const REACH = 14; // a click just beside a word still counts

/**
 * Draws a word, with light behind it while the mouse is on it.
 * @param {number} high how high the line is that the word stands in
 * @returns {[x: number, y: number, w: number, h: number]} where a click counts for it
 */
export function placeWord(x, y, high, what) {
  const box = [x - REACH, y, wordWidth(MainCanvas, what) + 2 * REACH, high];
  const hover = !what.off && !CommonIsMobile && MouseIn(...box);
  const face = what.off ? FACES.off : what.face;
  drawWord(MainCanvas, x, y + high / 2, { ...what, face, hover });
  return box;
}
