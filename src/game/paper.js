// The game's pages on white paper, in the new look: a dark evening, with the room soft in it.
import { addSurface } from '../look/surfaces.js';
import { stage } from '../core/stage.js';
import { drawInFront, inBox } from './draw-room.js';
import { frame } from './frame.js';
import { drawRoom, roomOf } from './portrait.js';

/** The city at night, for whoever is in no room yet. */
export const NIGHT = 'Backgrounds/BalconyNight.jpg';
const SMALL = [100, 50]; // so small that nothing but soft light is left of the room

const sheet = { key: '', canvas: null };

/** The page without anything on it. It only changes when what you can see changes. */
function sheetNow() {
  const isInRoom = ChatRoomData || DrawGetCustomBackground(Player) !== undefined;
  const address = isInRoom ? roomOf() : NIGHT;
  const image = DrawGetImage(address);
  const dark = CharacterGetDarkFactor(Player);
  const tints = Player.GetTints();
  const key = JSON.stringify([address, !!image?.width, dark, tints]);
  if (key === sheet.key) return sheet.canvas;
  sheet.key = key;
  sheet.canvas ??= Object.assign(document.createElement('canvas'), { width: 2000, height: 1000 });
  const ctx = sheet.canvas.getContext('2d');
  ctx.fillStyle = '#0B0D17';
  ctx.fillRect(0, 0, 2000, 1000);
  if (image?.width) {
    const small = document.createElement('canvas');
    [small.width, small.height] = SMALL;
    const tiny = small.getContext('2d');
    tiny.imageSmoothingQuality = 'high';
    tiny.drawImage(image, 0, 0, ...SMALL);
    const veils = [...tints.map(({ r, g, b, a }) => `rgba(${r},${g},${b},${a})`)];
    for (const veil of [...veils, `rgba(0,0,0,${1 - 0.8 * dark})`]) {
      tiny.fillStyle = veil;
      tiny.fillRect(0, 0, ...SMALL);
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.filter = 'blur(14px)';
    ctx.drawImage(small, -40, -20, 2080, 1040);
    ctx.filter = 'none';
    ctx.fillStyle = 'rgba(9,11,20,0.72)';
    ctx.fillRect(0, 0, 2000, 1000);
  }
  return sheet.canvas;
}

export function drawPaper() {
  MainCanvas.drawImage(sheetNow(), 0, 0);
  addSurface(0, 0, 2000, 1000);
}

/** Down to where somebody has a room of their own on such a page, while they are drawn. */
export const niche = { bottom: null };

const edge = { key: '', canvas: null };
/**
 * The page once more, but only along the edges of such a room. Drawn over it, it lets the room
 * fade into the page, and no frame is to be seen.
 */
function edgeOf({ x, y, w, h }) {
  const key = [sheet.key, x, y, w, h].join();
  if (key === edge.key) return edge.canvas;
  edge.key = key;
  edge.canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = edge.canvas.getContext('2d');
  ctx.drawImage(sheet.canvas, -x, -y);
  ctx.globalCompositeOperation = 'destination-out';
  // Take away the middle: everything that is farther from the edge than it takes to fade.
  const hole = document.createElement('canvas');
  [hole.width, hole.height] = [w, h];
  const inner = hole.getContext('2d');
  for (const [from, to, isDown] of [
    [0, w * 0.24, false],
    [w, w * 0.76, false],
    [0, h * 0.07, true],
    [h, h * 0.93, true],
  ]) {
    const fade = inner.createLinearGradient(...(isDown ? [0, from, 0, to] : [from, 0, to, 0]));
    fade.addColorStop(0, 'transparent');
    fade.addColorStop(0.5, 'rgba(0,0,0,0.5)');
    fade.addColorStop(1, '#000');
    inner.globalCompositeOperation = from === 0 && !isDown ? 'source-over' : 'destination-in';
    inner.fillStyle = fade;
    inner.fillRect(0, 0, w, h);
  }
  ctx.drawImage(hole, 0, 0);
  return edge.canvas;
}

/** Lets a picture on such a page fade out at its edges. */
export function fadeEdges(box) {
  if (sheet.canvas) MainCanvas.drawImage(edgeOf(box), box.x, box.y);
}

/** Somebody on such a page stands in a little room of their own. */
export function drawInNiche(x, y, zoom, drawThem) {
  const box = {
    x: Math.round(x - 10 * zoom),
    y: Math.max(0, Math.round(y - 20 * zoom)),
    w: Math.round(520 * zoom),
    h: Math.round(Math.min(1040 * zoom, 1000 - Math.max(0, y - 20 * zoom))),
  };
  const { scene } = frame;
  stage.ctx = MainCanvas;
  let result;
  inBox(box, () => {
    drawRoom(MainCanvas, box);
    niche.bottom = Math.min(box.y + box.h - 44, 985);
    try {
      result = drawThem();
    } finally {
      niche.bottom = null;
    }
    drawInFront(frame.scene);
  });
  fadeEdges(box);
  // Near its edges the room is as dark as the page.
  addSurface(box.x + box.w * 0.12, box.y, box.w * 0.76, box.h, false);
  frame.scene = scene;
  return result;
}
