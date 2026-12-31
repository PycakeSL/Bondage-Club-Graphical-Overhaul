import { chance, clamp, part } from '../core/maths.js';
import { stage } from '../core/stage.js';
import { settings, strength } from '../settings.js';
import { soundOf, weatherOf } from './weather.js';

/** A soft dot, given its colour as red, green and blue. */
function dot(colour) {
  const ctx = Object.assign(document.createElement('canvas'), { width: 32, height: 32 }).getContext(
    '2d',
  );
  const round = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  round.addColorStop(0, `rgba(${colour},1)`);
  round.addColorStop(0.4, `rgba(${colour},0.7)`);
  round.addColorStop(1, `rgba(${colour},0)`);
  ctx.fillStyle = round;
  ctx.fillRect(0, 0, 32, 32);
  return ctx.canvas;
}
const flake = dot('255,255,255'),
  mote = dot('255,236,205'),
  grain = dot('240,206,156');

/**
 * Dust, sand, rain or snow. `near` is the layer in front of the people: fewer and fainter,
 * and fainter still behind a blindfold.
 */
export function drawAir({ bounds: { x, y, w, h }, light, lightX, air, clear }, near) {
  if (!settings.air || !air.kind) return;
  const now = CurrentTime / 1000,
    size = Math.min(w, h * 2) / 1000,
    salt = near ? 7 : 1;
  const power = strength() * (near ? clear : 1);
  stage.ctx.save();
  stage.ctx.beginPath();
  stage.ctx.rect(x, y, w, h);
  stage.ctx.clip();
  if (air.kind === 'rain') {
    stage.ctx.beginPath();
    for (let i = 0; i < (near ? 26 : 80); i++) {
      const speed = (near ? 2.3 : 1.7) + chance(i, salt) * 0.5;
      const turn = now * speed + chance(i, salt + 1);
      const length = (near ? 46 : 26) * size;
      const px = x + chance(i + Math.floor(turn) * 13, salt + 2) * w * 1.1 - part(turn) * 34 * size,
        py = y - length + part(turn) * (h + length);
      stage.ctx.moveTo(px, py);
      stage.ctx.lineTo(px - length * 0.09, py + length);
    }
    stage.ctx.strokeStyle = '#D4E0F0';
    stage.ctx.lineWidth = (near ? 1.8 : 1.2) * size;
    stage.ctx.globalAlpha = clamp((near ? 0.2 : 0.3) * power, 0, 1);
    stage.ctx.stroke();
  } else if (air.kind === 'snow') {
    for (let i = 0; i < (near ? 16 : 70); i++) {
      const turn = now * ((near ? 0.13 : 0.075) + chance(i, salt) * 0.05) + chance(i, salt + 1);
      const wide = ((near ? 8 : 4) + chance(i, salt + 3) * (near ? 7 : 5)) * size;
      const px = x + part(chance(i, salt + 2) + 0.02 * Math.sin(now * 0.9 + i)) * w;
      stage.ctx.globalAlpha = clamp((near ? 0.45 : 0.75) * power, 0, 1);
      stage.ctx.drawImage(flake, px - wide / 2, y - wide + part(turn) * (h + 2 * wide), wide, wide);
    }
  } else if (air.kind === 'sand') {
    // Thin veils low over the ground, and fine grains that the wind drives along.
    for (let i = 0; i < (near ? 4 : 9); i++) {
      const turn = part(now * (0.03 + chance(i, salt) * 0.03) + chance(i, salt + 1));
      const wide = (500 + chance(i, salt + 2) * 500) * size,
        high = wide * (0.12 + chance(i, salt + 3) * 0.1);
      stage.ctx.globalAlpha = clamp((near ? 0.1 : 0.26) * Math.sin(turn * Math.PI) * power, 0, 1);
      stage.ctx.drawImage(
        grain,
        x - wide + turn * (w + wide),
        y + h * (0.66 + 0.33 * chance(i, salt + 4)) - high / 2,
        wide,
        high,
      );
    }
    for (let i = 0; i < (near ? 90 : 300); i++) {
      const speed = (near ? 0.3 : 0.17) + chance(i, salt) * 0.2;
      const turn = now * speed + chance(i, salt + 1);
      const long = (near ? 7 : 5) * (0.6 + 0.8 * chance(i, salt + 3)) * size;
      // Most of it stays low.
      const height = 0.25 + 0.75 * chance(i + Math.floor(turn) * 13, salt + 2) ** 0.55;
      stage.ctx.globalAlpha = clamp(
        (near ? 0.55 : 0.75) * (0.5 + 0.5 * chance(i, salt + 5)) * power,
        0,
        1,
      );
      stage.ctx.drawImage(
        grain,
        x - long + part(turn) * (w + long),
        y + (height + 0.012 * Math.sin(now * 1.7 + i)) * h,
        long,
        (near ? 2.2 : 1.8) * size,
      );
    }
  } else {
    // Dust shows best where the light catches it.
    stage.ctx.globalCompositeOperation = 'lighter';
    const lampX = lightX ?? x + w / 2,
      lightY = y + light.key.y * h,
      bright = 0.6 + 0.4 * light.key.strength;
    for (let i = 0; i < (near ? 22 : 70); i++) {
      const px =
        x +
        part(
          chance(i, salt) +
            now * 0.006 * (chance(i, salt + 1) - 0.3) +
            0.014 * Math.sin(now * 0.31 + i),
        ) *
          w;
      const py =
        y +
        part(
          chance(i, salt + 2) -
            now * 0.007 * chance(i, salt + 3) +
            0.012 * Math.sin(now * 0.23 + i * 2),
        ) *
          h;
      const lit = Math.exp(-(((px - lampX) / (w * 0.55)) ** 2 + ((py - lightY) / (h * 0.6)) ** 2));
      const wide = ((near ? 7 : 4) + chance(i, salt + 4) * 5) * size;
      stage.ctx.globalAlpha = clamp(
        (near ? 0.5 : 0.8) *
          (0.35 + 0.65 * lit) *
          (0.6 + 0.4 * Math.sin(now * 0.7 + i * 1.9)) *
          bright *
          power,
        0,
        1,
      );
      stage.ctx.drawImage(mote, px - wide / 2, py - wide / 2, wide, wide);
    }
  }
  stage.ctx.restore();
}

export const NO_AIR = { known: false, outdoors: false, kind: null, sound: null };

/** What is in the air of a room picture, and whether it is one of the game's own. */
export function airOf(url) {
  const name = /^Backgrounds\/(.+)\.jpg$/.exec(url)?.[1];
  const room = name && BackgroundsList.find((entry) => entry.Name === name);
  // Somebody's own room picture may carry writing, so it is never blurred.
  if (!room) return NO_AIR;
  const outdoors = room.Tag.includes(BackgroundsTagOutdoor);
  const kind = weatherOf(name, room.Tag);
  return { known: true, outdoors, kind, sound: soundOf(name, kind) };
}
