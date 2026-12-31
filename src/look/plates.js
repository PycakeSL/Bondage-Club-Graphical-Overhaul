// The name of somebody in plain letters, with everything the game shows about them.
import { drawIcon, iconFor, inLight } from './icons.js';
import { readable } from './colours.js';
import { INK, LIGHT_VIOLET, PALE_VIOLET, SIGNALS, TEAL } from './palette.js';
import { drawLight, drawLine, drawShade } from './soft.js';

const HEIGHT = 44;
const ICON = 22;
const GAP = 9;

/** Signs that have another drawing next to a name than on a button. */
const SIGN = {
  'Icons/Admin.png': ['crown', SIGNALS.amber],
  'Icons/RoomWhitelist.png': ['user-check', TEAL],
  'Icons/WhiteList.png': ['user-check', INK],
  'Icons/BlackList.png': ['user-x', SIGNALS.danger],
  'Icons/FriendList.png': ['users', INK],
  'Icons/Lover.png': ['heart', SIGNALS.rose],
  'Icons/Warning.png': ['alert-triangle', SIGNALS.amber],
  'Icons/FocusEnabledWarning.png': ['focus-2', SIGNALS.amber],
};

/** What somebody is doing, by the game's name for it. */
const DOING = {
  Crawl: 'run',
  Orgasm: 'heart',
  Preference: 'settings',
  Shop: 'shopping-bag',
  Struggle: 'link',
  Wardrobe: 'hanger',
};

function drawSign(ctx, source, x, y) {
  const [name = iconFor(source), color = INK] = SIGN[source] ?? [];
  if (name) return drawIcon(ctx, name, x + ICON / 2, y, ICON, color);
  const picture = DrawGetImage(source);
  if (picture?.width) ctx.drawImage(inLight(picture), x, y - ICON / 2, ICON, ICON);
}

/** Three dots for somebody who types, or an icon for anything else. They come and go. */
function drawStatus(ctx, source, x, y) {
  const [, kind, step] = source.match(/([A-Za-z]+)(\d)\.png$/);
  ctx.save();
  if (DOING[kind]) {
    ctx.globalAlpha *= [0.55, 0.8, 1][step] ?? 1;
    drawIcon(ctx, DOING[kind], x + 15, y, ICON, TEAL);
  } else {
    const alpha = ctx.globalAlpha;
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = alpha * (i <= step ? 1 : 0.4);
      ctx.beginPath();
      ctx.arc(x + 5 + i * 11, y, 4, 0, 2 * Math.PI);
      ctx.fillStyle = TEAL;
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * @param {{ place: { centre: number, zoom: number }, top: number, name?: string,
 *   color?: string, signs: string[], status?: string, whisper?: boolean }} plate
 * @returns {{ x: number, y: number, w: number, h: number } | null} where it is now
 */
export function drawName(ctx, { place, top, name = '', color, signs, status, whisper }) {
  if (!name && !signs.length && !status && !whisper) return null;
  ctx.save();
  const parts = signs.map(() => ICON);
  if (status) parts.push(30);
  if (whisper) parts.push(ICON);
  const beside = parts.reduce((sum, width) => sum + width + GAP, 0);
  let size = 24;
  const setFont = () => {
    ctx.font = `600 ${CommonGetFont(size)}`;
  };
  setFont();
  let wide = ctx.measureText(name).width;
  const room = Math.max(110, 236 - beside);
  if (wide > room) {
    size = Math.max(15, Math.floor((size * room) / wide));
    setFont();
    wide = Math.min(room, ctx.measureText(name).width);
  }
  const w = Math.max(HEIGHT, wide + beside + 34 - (name ? 0 : GAP));
  const x = Math.min(Math.max(4, place.centre - w / 2), 2000 - w - 4);
  // Soft darkness, so that the name can be read in front of any room.
  drawShade(ctx, x - 16, top - 6, w + 32, HEIGHT + 12, 'rgba(9,11,20,0.72)', 34);
  if (whisper) {
    drawLight(ctx, x - 20, top - 10, w + 40, HEIGHT + 20, 'rgba(139,92,246,0.7)');
    drawLine(ctx, x, top + HEIGHT - 5, w, LIGHT_VIOLET, { both: true, high: 2 });
  }
  const y = top + HEIGHT / 2;
  let at = x + 17;
  if (name) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = readable(color);
    ctx.fillText(name, at, y + 1, room);
    at += wide + GAP;
  }
  for (const sign of signs) {
    drawSign(ctx, sign, at, y);
    at += ICON + GAP;
  }
  if (status) {
    drawStatus(ctx, status, at, y);
    at += 30 + GAP;
  }
  if (whisper) drawIcon(ctx, 'ear', at + ICON / 2, y, ICON, PALE_VIOLET);
  ctx.restore();
  return { x, y: top, w, h: HEIGHT };
}
