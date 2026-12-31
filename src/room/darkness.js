import { stage } from '../core/stage.js';

// Behind a blindfold: how dark it is, from the middle of the view to its edge.
const SHADE = [
  [0, 0],
  [0.35, 0.12],
  [0.7, 0.6],
  [1, 0.94],
];
const WIDE = 0.72; // from the middle to the edge, as a part of the room's width

/**
 * How dark the edge of the view is where somebody stands. Without it they would stand out
 * against the dark room behind them, and the blindfold would hide less than before.
 * @param {number} x their middle on the screen
 */
export function shadeAt({ bounds, dark }, x) {
  if (!(dark > 0)) return 0;
  const away = Math.min(Math.abs((x - bounds.x) / bounds.w - 0.5) / WIDE, 1);
  const next = Math.max(
    SHADE.findIndex(([at]) => at >= away),
    1,
  );
  const [[from, low], [to, high]] = SHADE.slice(next - 1, next + 1);
  // In steps, so that nobody is painted again for a difference that nobody sees.
  return Math.round((low + ((high - low) * (away - from)) / (to - from)) * 20) / 20;
}

/** Fills everything with a round, soft patch, `wide` and `high` from its middle to its edge. */
function patch(x, y, wide, high, stops) {
  const { ctx } = stage;
  ctx.translate(x, y);
  ctx.scale(wide, high);
  const round = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [at, colour] of stops) round.addColorStop(at, colour);
  ctx.fillStyle = round;
  ctx.fillRect(-9, -9, 18, 18);
}

/**
 * How it looks behind a blindfold. The game lays an even grey over the room; here the edges
 * sink into black as well. It only ever takes light away, so nobody sees more than the game
 * shows. In pitch darkness there is nothing but a faint glow around your own body.
 * @param {null | {x: number, y: number, half: number, width: number}} self your middle on the
 *   screen, half of how tall you are, and how wide your picture usually is
 */
export function drawDarkness({ bounds: { x, y, w, h }, dark }, self) {
  const { ctx } = stage;
  const now = CurrentTime / 1000;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (dark > 0) {
    // The cloth moves a little, and with it the place where light comes through.
    const middle = x + w * (0.5 + 0.03 * Math.sin(now * 0.37)),
      size = 1 + 0.04 * Math.sin(now * 0.53);
    patch(
      middle,
      y + h * 0.56,
      w * WIDE * size,
      h * 0.78 * size,
      SHADE.map(([at, dark]) => [at, `rgba(0,0,0,${dark})`]),
    );
  } else if (self) {
    const size = 1 + 0.05 * Math.sin(now * 0.6);
    const high = Math.max(self.half * 1.1, self.width * 0.6);
    patch(self.x, self.y, self.width * 0.8 * size, high * size, [
      [0, 'rgba(84,88,110,0.32)'],
      [0.45, 'rgba(84,88,110,0.15)'],
      [0.8, 'rgba(84,88,110,0.03)'],
      [1, 'rgba(84,88,110,0)'],
    ]);
  }
  ctx.restore();
}
