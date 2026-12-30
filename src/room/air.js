import { chance, clamp, part } from '../core/maths.js';
import { settings, strength } from '../settings.js';

const flake = (function () {
  const ctx = Object.assign(document.createElement('canvas'), { width: 32, height: 32 }).getContext(
    '2d',
  );
  const round = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  round.addColorStop(0, 'rgba(255,255,255,1)');
  round.addColorStop(0.4, 'rgba(255,255,255,0.7)');
  round.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = round;
  ctx.fillRect(0, 0, 32, 32);
  return ctx.canvas;
})();

/** Dust, rain or snow. `near` is the layer in front of the people: fewer and fainter. */
export function drawAir({ bounds: { x, y, w, h }, light, lightX, air }, near) {
  if (!settings.air || !air.kind) return;
  const now = CurrentTime / 1000,
    size = Math.min(w, h * 2) / 1000,
    salt = near ? 7 : 1;
  const power = strength();
  MainCanvas.save();
  MainCanvas.beginPath();
  MainCanvas.rect(x, y, w, h);
  MainCanvas.clip();
  if (air.kind === 'rain') {
    MainCanvas.beginPath();
    for (let i = 0; i < (near ? 26 : 80); i++) {
      const speed = (near ? 2.3 : 1.7) + chance(i, salt) * 0.5;
      const turn = now * speed + chance(i, salt + 1);
      const length = (near ? 46 : 26) * size;
      const px = x + chance(i + Math.floor(turn) * 13, salt + 2) * w * 1.1 - part(turn) * 34 * size,
        py = y - length + part(turn) * (h + length);
      MainCanvas.moveTo(px, py);
      MainCanvas.lineTo(px - length * 0.09, py + length);
    }
    MainCanvas.strokeStyle = '#D4E0F0';
    MainCanvas.lineWidth = (near ? 1.8 : 1.2) * size;
    MainCanvas.globalAlpha = clamp((near ? 0.2 : 0.3) * power, 0, 1);
    MainCanvas.stroke();
  } else if (air.kind === 'snow') {
    for (let i = 0; i < (near ? 16 : 70); i++) {
      const turn = now * ((near ? 0.13 : 0.075) + chance(i, salt) * 0.05) + chance(i, salt + 1);
      const wide = ((near ? 8 : 4) + chance(i, salt + 3) * (near ? 7 : 5)) * size;
      const px = x + part(chance(i, salt + 2) + 0.02 * Math.sin(now * 0.9 + i)) * w;
      MainCanvas.globalAlpha = clamp((near ? 0.45 : 0.75) * power, 0, 1);
      MainCanvas.drawImage(
        flake,
        px - wide / 2,
        y - wide + part(turn) * (h + 2 * wide),
        wide,
        wide,
      );
    }
  } else {
    // Dust shows only where the light catches it.
    MainCanvas.globalCompositeOperation = 'lighter';
    const lightY = y + light.key.y * h;
    for (let i = 0; i < (near ? 14 : 34); i++) {
      const px =
        x +
        part(
          chance(i, salt) +
            now * 0.004 * (chance(i, salt + 1) - 0.3) +
            0.012 * Math.sin(now * 0.31 + i),
        ) *
          w;
      const py =
        y +
        part(
          chance(i, salt + 2) -
            now * 0.005 * chance(i, salt + 3) +
            0.01 * Math.sin(now * 0.23 + i * 2),
        ) *
          h;
      const reach = Math.exp(
        -(((px - lightX) / (w * 0.55)) ** 2 + ((py - lightY) / (h * 0.6)) ** 2),
      );
      const wide = ((near ? 5 : 3) + chance(i, salt + 4) * 3) * size;
      MainCanvas.globalAlpha = clamp(
        (near ? 0.3 : 0.5) *
          reach *
          (0.55 + 0.45 * Math.sin(now * 0.7 + i * 1.9)) *
          light.key.strength *
          power,
        0,
        1,
      );
      MainCanvas.drawImage(flake, px - wide / 2, py - wide / 2, wide, wide);
    }
  }
  MainCanvas.restore();
}

/** What is in the air of a room picture. The game's own pictures say it in their names. */
export function airOf(url) {
  const name = /^Backgrounds\/(.+)\.jpg$/.exec(url)?.[1];
  const room = name && BackgroundsList.find((entry) => entry.Name === name);
  const outdoors = !!room?.Tag.includes(BackgroundsTagOutdoor);
  const kind = !room
    ? null
    : /^Rain/.test(name)
      ? 'rain'
      : /^Snow|Winter/.test(name)
        ? 'snow'
        : room.Tag.includes(BackgroundsTagIndoor)
          ? 'dust'
          : null;
  // Somebody's own room picture may carry writing, so it is never blurred.
  return { known: !!room, outdoors, kind };
}
