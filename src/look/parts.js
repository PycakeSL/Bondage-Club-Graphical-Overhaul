// The parts that every screen is made of, drawn on the game's picture. Nothing has a box: words
// and icons stand by themselves, and soft light shows what the mouse is on.
import { colorOf, drawIcon, iconFor, inLight } from './icons.js';
import {
  FACES,
  HINT,
  INK,
  LIGHT_VIOLET,
  LINE,
  MUTED,
  PALE_VIOLET,
  SEAT,
  SOFT,
  TEAL,
  VIOLET,
} from './palette.js';
import { drawLight, drawLine, drawShade, warmth } from './soft.js';
import { addSurface, isOnDark } from './surfaces.js';

function shape(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(radius, w / 2, h / 2)));
}

/** A colour that can be chosen: the only thing that still has an edge, so that it is seen. */
export function drawSwatch(ctx, x, y, w, h, color, edge, line) {
  const radius = 10;
  shape(ctx, x + 2, y + 2, w - 4, h - 4, radius);
  ctx.fillStyle = color;
  ctx.fill();
  shape(ctx, x + 2, y + 2, w - 4, h - 4, radius);
  ctx.lineWidth = line;
  ctx.strokeStyle = edge;
  ctx.stroke();
}

const sizes = new Map();
/** Forget how wide every text is, because the letters have changed. */
export const forgetSizes = () => sizes.clear();

/** The largest letters, up to a limit, with which a text fits, and how wide it is then. */
export function fitText(ctx, text, width, limit, weight = 400) {
  const key = `${weight}|${limit}|${Math.round(width)}|${text}`;
  let found = sizes.get(key);
  if (found) return found;
  ctx.font = `${weight} ${CommonGetFont(limit)}`;
  const wide = ctx.measureText(text).width;
  const size = Math.max(10, Math.min(limit, Math.floor((limit * width) / wide)));
  found = { size, wide: Math.min(width, (wide * size) / limit) };
  if (sizes.size > 3000) sizes.clear();
  sizes.set(key, found);
  return found;
}

/** One line of text that becomes smaller when it is too long. Tells how wide it is. */
export function drawLabel(
  ctx,
  text,
  x,
  y,
  width,
  { color = INK, limit = 28, align = 'center', weight = 400 },
) {
  const { size, wide } = fitText(ctx, text, width, limit, weight);
  ctx.font = `${weight} ${CommonGetFont(size)}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 1, width);
  return wide;
}

/** The largest size at which a picture fits in a box, with its place in the middle of it. */
function fitted(picture, x, y, w, h) {
  const scale = Math.min(w / picture.width, h / picture.height);
  const width = picture.width * scale;
  const height = picture.height * scale;
  return [x + (w - width) / 2, y + (h - height) / 2, width, height];
}

/** The grey light behind pictures of clothes and things, which can be of any colour. */
export const drawPlate = (ctx, x, y, w, h, color = '#9AA2B8') =>
  drawShade(ctx, x - 4, y - 4, w + 8, h + 8, color, 22);

/** The picture on a button: one of our icons, the game's own in light, or as it is. */
export function drawPicture(ctx, address, x, y, w, h, color) {
  const name = iconFor(address);
  if (name) {
    const size = Math.min(w, h, 100) * (name === 'pray' ? 0.62 : 0.52);
    drawIcon(ctx, name, x + w / 2, y + h / 2, size, color ?? colorOf(name));
    return;
  }
  const picture = DrawGetImage(address);
  if (!picture?.width) return;
  const isThing = String(address).includes('Assets/');
  if (isThing) drawPlate(ctx, x + 5, y + 5, w - 10, h - 10);
  const inset = Math.min(w, h) * (isThing ? 0.08 : 0.14);
  const place = fitted(picture, x + inset, y + inset, w - 2 * inset, h - 2 * inset);
  ctx.imageSmoothingQuality = 'high';
  const before = ctx.globalAlpha;
  if (color === FACES.off.icon) ctx.globalAlpha = before * 0.45;
  ctx.drawImage(isThing ? picture : inLight(picture), ...place);
  ctx.globalAlpha = before;
}

const placeKey = (x, y, w) => `${Math.round(x)},${Math.round(y)},${Math.round(w)}`;
/** Words and icons become violet while there is light behind them. */
const inkOf = (face, warm) => (warm > 0.45 && face !== FACES.off ? PALE_VIOLET : face.ink);

/** The light behind a word: it reaches a little further than the word, and is gone there. */
function lightWord(ctx, left, y, wide, size, face, warm) {
  const [reach, high] = [size * 1.3, size * 1.75];
  const place = [left - reach, y - high / 2, wide + 2 * reach, high];
  if (face.light) drawLight(ctx, ...place, face.light);
  drawLight(ctx, ...place, undefined, warm);
}

/** The light behind an icon. */
function lightSpot(ctx, x, y, size, face, warm) {
  const place = [x - size / 2, y - size / 2, size, size];
  if (face.light) drawLight(ctx, ...place, face.light);
  drawLight(ctx, ...place, undefined, warm);
}

/**
 * A button with a text, a picture, or both.
 * @param {{ label?: string, image?: string | null, face: import('./palette.js').Face,
 *   hover?: boolean, isPlain?: boolean }} what `isPlain`: without the thin line that shows
 *   that a word can be pressed
 */
export function drawButton(ctx, x, y, w, h, { label, image, face, hover = false, isPlain }) {
  ctx.save();
  const text = label?.trim();
  const middle = y + h / 2;
  const warm = warmth(placeKey(x, y, w), hover);
  const isDark = isOnDark(x + w / 2, middle) || face === FACES.clear;
  const ink = inkOf(face, warm);
  const color = warm > 0.45 ? PALE_VIOLET : face.icon;
  if (image && !text) {
    const size = Math.min(w, h, 130);
    if (!isDark) drawShade(ctx, x + w / 2 - size / 2, middle - size / 2, size, size, SEAT, 34);
    lightSpot(ctx, x + w / 2, middle, size * 1.3, face, warm);
    drawPicture(ctx, image, x, y, w, h, color);
  } else if (text) {
    const limit = Math.max(17, Math.min(28, h * 0.46));
    const side = image ? Math.min(h, w / 3) : 0;
    const room = w - side - Math.min(24, w * 0.1);
    const { wide } = fitText(ctx, text, room, limit);
    // With a picture, the words begin next to it, so that a column of them has one edge.
    const left = image ? x + side + 6 : x + (w - wide) / 2;
    const [from, all] = [image ? x : left, image ? side + 6 + wide : wide];
    if (!isDark) drawShade(ctx, from - 26, middle - limit * 0.95, all + 52, limit * 1.9, SEAT, 24);
    lightWord(ctx, from, middle, all, limit, face, warm);
    if (image) drawPicture(ctx, image, x, y, side, h, color ?? SOFT);
    drawLabel(ctx, text, left, middle, room, { color: ink, limit, align: 'left' });
    if (!image && !isPlain && face !== FACES.off && face !== FACES.clear)
      drawLine(ctx, left - 14, middle + limit * 0.78, wide + 28, 'rgba(238,241,251,0.42)', {
        both: true,
      });
  } else if (face.light || warm) lightWord(ctx, x, middle, w, h / 2, face, warm);
  ctx.restore();
}

/** How much of a word is its tiny icon, and the room before that. */
const tail = ({ icon, image, size }) =>
  icon || image ? { tiny: size * 0.82, gap: size * 0.5 } : { tiny: 0, gap: 0 };

/** How wide a word is, with its icon. */
export function wordWidth(ctx, what) {
  const { tiny, gap } = tail(what);
  return fitText(ctx, what.text, what.width - tiny - gap, what.size, what.weight).wide + gap + tiny;
}

/**
 * A word with a tiny icon after it, as in a list of files.
 * @param {{ text: string, icon?: string, image?: string, size: number, width: number,
 *   color?: string, face?: import('./palette.js').Face, hover?: boolean, key?: string,
 *   weight?: number, turn?: number }} what
 */
export function drawWord(
  ctx,
  x,
  y,
  {
    text,
    icon,
    image,
    size,
    width,
    color,
    face = FACES.rest,
    hover = false,
    key,
    weight,
    turn = 0,
  },
) {
  ctx.save();
  const { tiny, gap } = tail({ icon, image, size });
  const warm = warmth(key ?? placeKey(x, y, width), hover);
  const wide = fitText(ctx, text, width - tiny - gap, size, weight).wide;
  const all = wide + gap + tiny;
  if (!isOnDark(x + 4, y)) drawShade(ctx, x - 26, y - size * 0.95, all + 52, size * 1.9, SEAT, 24);
  lightWord(ctx, x, y, all, size, face, warm);
  const ink = warm > 0.45 ? INK : (color ?? face.ink);
  drawLabel(ctx, text, x, y, width - tiny - gap, {
    color: ink,
    limit: size,
    align: 'left',
    weight,
  });
  const isLit = warm > 0.45 || face === FACES.chosen;
  const tint = isLit ? PALE_VIOLET : (face.icon ?? MUTED);
  if (tiny) {
    ctx.translate(x + wide + gap + tiny / 2, y);
    if (turn) ctx.rotate(turn);
    if (icon) drawIcon(ctx, icon, 0, 0, tiny, tint);
    else drawTinyPicture(ctx, image, tiny, tint);
  }
  ctx.restore();
}

/** A few lines of text on the picture, of which the last one ends at a height. */
export function drawNote(ctx, text, x, bottom, width, size) {
  ctx.save();
  ctx.font = `italic ${CommonGetFont(size)}`;
  const lines = [''];
  for (const word of text.split(/\s+/)) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (ctx.measureText(longer).width > width && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  const high = size * 1.4;
  const top = bottom - lines.length * high;
  const wide = Math.max(...lines.map((line) => ctx.measureText(line).width));
  if (!isOnDark(x, bottom))
    drawShade(ctx, x - 40, top - 24, wide + 80, bottom - top + 48, SEAT, 44);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  lines.forEach((line, i) => ctx.fillText(line, x, top + (i + 0.5) * high));
  ctx.restore();
}

/** The game's own drawing where we have no icon, as dim as the others. */
function drawTinyPicture(ctx, image, size, tint) {
  const name = iconFor(image);
  if (name) return drawIcon(ctx, name, 0, 0, size, tint);
  const picture = DrawGetImage(image);
  if (!picture?.width) return;
  ctx.globalAlpha *= tint === MUTED ? 0.6 : 1;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    inLight(picture),
    ...fitted(picture, -size * 0.6, -size * 0.6, size * 1.2, size * 1.2),
  );
}

/** Something to switch on and off: a ring, and a tick in it when it is on. */
export function drawTick(ctx, x, y, w, h, { ticked, hover, off }) {
  ctx.save();
  if (off) ctx.globalAlpha *= 0.45;
  const size = Math.min(w, h);
  const [cx, cy] = [x + w / 2, y + h / 2];
  const warm = warmth(placeKey(x, y, w), hover);
  if (!isOnDark(cx, cy)) drawShade(ctx, x - 6, y - 6, w + 12, h + 12, SEAT, 26);
  drawLight(ctx, cx - size, cy - size, size * 2, size * 2, undefined, warm);
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.36, 0, 2 * Math.PI);
  ctx.lineWidth = 1.75;
  ctx.strokeStyle = warm > 0.45 ? PALE_VIOLET : ticked ? `${TEAL}66` : 'rgba(238,241,251,0.45)';
  ctx.stroke();
  if (ticked) drawIcon(ctx, 'check', cx + 1, cy - 1, size * 0.72, TEAL);
  ctx.restore();
  addSurface(x, y, w, h);
}

/** A button whose left and right part go one back and one further. */
export function drawBackNext(ctx, x, y, w, h, { label, image, face, side, under }) {
  ctx.save();
  const middle = y + h / 2;
  const limit = Math.max(17, Math.min(28, h * 0.46));
  const text = label?.trim();
  const wide = text ? fitText(ctx, text, w - 72, limit).wide : 0;
  if (!isOnDark(x + w / 2, middle)) drawShade(ctx, x - 8, y, w + 16, h, SEAT, 26);
  if (face.light) lightWord(ctx, x + (w - wide) / 2, middle, wide, limit, face, 0);
  const lit = {};
  for (const [part, from, width] of [
    ['back', x, side],
    ['middle', x + (w - wide) / 2, wide],
    ['next', x + w - side, side],
  ]) {
    const warm = warmth(`${placeKey(x, y, w)},${part}`, under === part);
    lit[part] = warm > 0.45;
    if (part === 'middle') lightWord(ctx, from, middle, width, limit, FACES.rest, warm);
    else {
      const spot = part === 'back' ? x + 18 : x + w - 18;
      const size = Math.min(h * 1.5, 80);
      drawLight(ctx, spot - size / 2, middle - size / 2, size, size, undefined, warm);
    }
  }
  const arrow = Math.min(26, h * 0.5);
  const colorFor = (part) => (lit[part] ? PALE_VIOLET : (face.icon ?? SOFT));
  drawIcon(ctx, 'chevron-left', x + 18, middle, arrow, colorFor('back'));
  drawIcon(ctx, 'chevron-right', x + w - 18, middle, arrow, colorFor('next'));
  if (image) drawPicture(ctx, image, x + 30, y, h, h, face.icon);
  if (text) drawLabel(ctx, text, x + w / 2, middle, w - 72, { color: face.ink, limit });
  ctx.restore();
}

/** The hint next to a button that the mouse is on: words in soft darkness. */
export function drawHint(ctx, text, { x, y, w, h }, onTheLeft) {
  ctx.save();
  const { wide } = fitText(ctx, text, 440, 24);
  const left = onTheLeft ? x - 26 - wide : x + w + 26;
  const middle = y + h / 2;
  drawShade(ctx, left - 42, middle - 38, wide + 84, 76, HINT, 34);
  drawLabel(ctx, text, left, middle, 440, { limit: 24, align: 'left' });
  ctx.restore();
}

/** Something to fill in, or a list: a line to write on. */
export function drawField(ctx, x, y, w, h) {
  ctx.save();
  if (!isOnDark(x + w / 2, y + h / 2)) drawShade(ctx, x - 14, y - 14, w + 28, h + 28, SEAT, 30);
  drawLine(ctx, x, y + h - 1, w, 'rgba(238,241,251,0.4)');
  ctx.restore();
  addSurface(x, y, w, h);
}

/** A bar is a line that fills up. */
export function drawBar(ctx, x, y, w, h, value, color, rest = LINE) {
  const high = Math.max(5, Math.min(12, h * 0.34));
  const top = y + (h - high) / 2;
  ctx.save();
  if (!isOnDark(x + w / 2, y + h / 2)) drawShade(ctx, x - 20, y - 10, w + 40, h + 20, SEAT, 26);
  shape(ctx, x, top, w, high, high / 2);
  ctx.fillStyle = rest;
  ctx.fill();
  ctx.clip();
  if (color) ctx.fillStyle = color;
  else {
    const fill = ctx.createLinearGradient(x, 0, x + w, 0);
    fill.addColorStop(0, VIOLET);
    fill.addColorStop(1, TEAL);
    ctx.fillStyle = fill;
  }
  ctx.fillRect(x, top, (w * value) / 100, high);
  ctx.restore();
  addSurface(x, y, w, h);
}

/**
 * A picture of something with its name under it.
 * @param {() => void} [drawInside] draws the picture and the small signs on it
 */
export function drawTile(ctx, x, y, w, h, { label, face, border, hover = false }, drawInside) {
  ctx.save();
  const text = label?.trim();
  const foot = label ? 42 : 0;
  const warm = warmth(placeKey(x, y, w), hover);
  const isChosen = border || face === FACES.chosen;
  if (!isOnDark(x + w / 2, y + h / 2)) drawShade(ctx, x - 10, y - 10, w + 20, h + 20, SEAT, 30);
  const light = isChosen ? LIGHT_VIOLET : face.light;
  if (light) drawLight(ctx, x - w * 0.22, y - h * 0.18, w * 1.44, h * 1.36, light);
  drawLight(ctx, x - w * 0.22, y - h * 0.18, w * 1.44, h * 1.36, undefined, warm);
  addSurface(x, y, w, h);
  const plate = [x + 7, y + 7, w - 14, h - 14 - foot];
  if (face === FACES.off) ctx.globalAlpha *= 0.55;
  drawPlate(ctx, ...plate, warm > 0.3 || isChosen ? '#B6B2DA' : undefined);
  addSurface(...plate, false);
  drawInside?.();
  if (text)
    drawLabel(ctx, text, x + w / 2, y + h - 22, w - 10, {
      color: isChosen || warm > 0.45 ? PALE_VIOLET : face.ink,
      limit: 23,
    });
  ctx.restore();
}
