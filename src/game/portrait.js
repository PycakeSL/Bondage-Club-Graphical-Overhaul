// Somebody's profile shows them on white paper. Here they stand in the room instead.
import { stage } from '../core/stage.js';
import { drawBlindness, drawInFront, drawInRoom, inBox } from './draw-room.js';
import { enterScene, frame } from './frame.js';

/** The room that the profile was opened in. */
export function roomOf() {
  const custom = DrawGetCustomBackground(Player); // what the player is in, such as a VR headset
  if (custom !== undefined) return custom && `Backgrounds/${custom}.jpg`;
  if (ChatRoomData) return ChatRoomGetBackgroundURL();
  const [, screen] = InformationSheetReturnScreen ?? [];
  const name = globalThis[`${screen}Background`];
  return `Backgrounds/${name && !/^(Sheet|White|Black)/.test(name) ? name : 'MainHall'}.jpg`;
}

/** Does what the game does for a room, on a canvas of its own or in a part of the picture. */
export function drawRoom(ctx, bounds) {
  const { x, y, w, h } = bounds;
  const options = {
    blur: Player.GetBlurLevel(),
    darken: DrawGetDarkFactor(),
    tints: Player.GetTints(),
  };
  const people = enterScene(roomOf(), bounds, options);
  const { backdrop, scene } = frame;
  frame.backdrop = null;
  frame.arriving.rows.push({ people: [], scene });
  ctx.fillStyle = '#000';
  ctx.fillRect(x, y, w, h);
  if (backdrop) {
    if (options.blur > 0) ctx.filter = `blur(${options.blur}px)`;
    ctx.drawImage(backdrop.image, ...backdrop.from, ...backdrop.to);
    drawInRoom(backdrop);
    ctx.filter = 'none';
    const veils = options.tints.map(({ r, g, b, a }) => `rgba(${r},${g},${b},${a})`);
    if (backdrop.filter) veils.unshift(backdrop.filter);
    for (const veil of [...veils, `rgba(0,0,0,${1 - options.darken})`]) {
      ctx.fillStyle = veil;
      ctx.fillRect(x, y, w, h);
    }
  }
  drawBlindness(scene, people);
}

/**
 * Draws the room, somebody in it, and what is in the air in front of them.
 * @param {CanvasRenderingContext2D} ctx the canvas that the profile has for them
 * @param {() => unknown} drawThem lets the game draw them
 */
export function drawPortrait(ctx, drawThem) {
  const before = stage.ctx;
  const { width, height } = ctx.canvas;
  const bounds = { x: 0, y: 0, w: width, h: height };
  stage.ctx = ctx;
  try {
    inBox(bounds, () => {
      drawRoom(ctx, bounds);
      drawThem();
      drawInFront(frame.scene);
    });
  } finally {
    stage.ctx = before;
  }
}
