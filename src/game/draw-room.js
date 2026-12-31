// What we draw in a room besides people, in the order in which it lies on top of each other.
import { stage, throughBlur } from '../core/stage.js';
import { drawReflections } from '../people/reflections.js';
import { drawShadows, seenAt } from '../people/shadows.js';
import { drawAir } from '../room/air.js';
import { drawBackdrop } from '../room/backdrop.js';
import { drawDarkness } from '../room/darkness.js';
import { settings } from '../settings.js';

const CORNER = 14; // how round the boxes with a small room in them are

/**
 * Right after the room picture. The game darkens, blurs and tints the room later, and with
 * it everything that is drawn here: that is how it looks right through a blindfold too.
 */
export function drawInRoom(backdrop) {
  const { scene, people } = backdrop;
  throughBlur(scene.bounds, () => {
    if (scene.lived) drawBackdrop(backdrop);
    if (!scene.inverted) {
      if (settings.shadows) drawShadows(people, scene);
      // A shiny floor mirrors in the shade too.
      if (settings.reflect && scene.floor) drawReflections(people, scene);
    }
    if (scene.lived) drawAir(scene, false);
  });
}

/** Whether we make the darkness behind a blindfold our own way. */
export const isBlindnessDrawn = (scene) => settings.light && !!scene?.lived && Player.IsBlind();

/** After the game has darkened the room, and before anybody is in it. */
export function drawBlindness(scene, people) {
  if (!isBlindnessDrawn(scene)) return;
  const self = people.find(({ C }) => C.IsPlayer());
  drawDarkness(scene, self && { ...seenAt(self), width: self.usual });
}

/** What is in the air in front of people, after the last of them. */
export function drawInFront(scene, width = Infinity) {
  if (!scene?.lived) return;
  const { ctx } = stage;
  const bounds = { ...scene.bounds, w: Math.min(scene.bounds.w, width) };
  ctx.save();
  ctx.beginPath();
  ctx.rect(bounds.x, bounds.y, bounds.w, bounds.h);
  ctx.clip();
  if (scene.blur > 0) ctx.filter = `blur(${scene.blur}px)`;
  throughBlur(bounds, () => drawAir({ ...scene, bounds }, true));
  ctx.restore();
}

/** Draws a small room inside a box with slightly round corners. */
export function inBox({ x, y, w, h }, draw) {
  const { ctx } = stage;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, CORNER);
  ctx.clip();
  try {
    draw();
  } finally {
    ctx.restore();
  }
}
