import { giveBack, takeCanvas } from '../core/canvases.js';
import { clamp } from '../core/maths.js';

const SIZE = 0.5; // shadows are soft, so half the size is plenty
const SOFTER = 0.16; // and shrinking them once more is what makes them soft

/** Paint and faces: drawn on somebody, so nothing lies between it and the skin. */
const PAINTED =
  /^(Blush|BodyMarkings|FaceMarkings|EyeShadow|Eyes2?|Eyebrows|Mouth|Nipples|Pussy|Fluids|FacialHair|Decals)$/;
/** Pieces of one body: a shadow between them would look like a seam. */
const BODY = /^(Arms(Left|Right)|Body(Upper|Lower|Style)|HairBack|TailStraps|Wings|Emoticon)$/;
/** Forearms and hands. The game draws them before the clothes, which have a hole for them. */
const HANDS = /^(Hands(Left|Right)|Gloves)$/;
/** Clothes that go behind hands folded in front of them. */
const BEHIND_HANDS = /^(Cloth(Lower|Outer|Accessory)?|Suit(Lower)?|Corset|Bra|Panties|Necklace)$/;
const TIGHT = /^(Suit|SuitLower|Bra|Panties|Socks(Left|Right)?|Garters|Corset|Shoes)$/;

/**
 * How a piece throws a shadow on what is under it: how far down, and how dark.
 * @param {string} group the game's name for the place it is worn, such as Cloth
 * @returns {null | {far: number, dark: number}} null when it lies flat on what is below
 */
export function castOf(group) {
  if (PAINTED.test(group)) return null;
  if (BODY.test(group)) return { far: 0, dark: 0 };
  if (TIGHT.test(group)) return { far: 5, dark: 0.55 };
  if (group === 'Head') return { far: 15, dark: 1 }; // the chin, on the neck
  return { far: 12, dark: 1 };
}

/** Puts the pictures of one piece together that the game draws right after each other. */
function piecesOf(layers) {
  const pieces = [];
  for (const layer of layers) {
    const last = pieces.at(-1);
    if (layer.clear) pieces.push({ clear: layer.clear });
    else if (last?.group === layer.group && last.name === layer.name) last.layers.push(layer);
    else pieces.push({ group: layer.group, name: layer.name, layers: [layer] });
  }
  return pieces;
}

/** The part of a sheet that pictures cover, as x, y, width and height, with room for the shadow. */
function areaOf(pictures, w, h) {
  let [left, top, right, bottom] = [w, h, 0, 0];
  for (const { image, x, y, options } of pictures) {
    if (options.Rotation) return [0, 0, w, h];
    left = Math.min(left, x * SIZE);
    top = Math.min(top, y * SIZE);
    right = Math.max(right, (x + (options.Width ?? image.width)) * SIZE);
    bottom = Math.max(bottom, (y + (options.Height ?? image.height)) * SIZE);
  }
  const room = 2 / SOFTER;
  const x = clamp(left - room, 0, w),
    y = clamp(top - room, 0, h);
  return [x, y, clamp(right + room, x, w) - x, clamp(bottom + room, y, h) - y];
}

/** Draws the pictures of a piece onto a sheet of the given size, or takes their shape out of it. */
function stamp(sheet, size, pictures, BlendingMode = 'source-over') {
  sheet.setTransform(size, 0, 0, size, 0, 0);
  for (const { image, x, y, options } of pictures) {
    if (options.BlendingMode && options.BlendingMode !== 'source-over') continue; // only tints what is below
    DrawImageEx(image, sheet, x, y, { ...options, HexColor: undefined, BlendingMode });
  }
  sheet.setTransform(1, 0, 0, 1, 0, 0);
}

/**
 * Where clothes throw shadows on what is under them, as a black picture. Made the way the
 * game stacks the clothes: every piece leaves a shadow, and hides the shadows under itself.
 * @param {boolean} flipped somebody hangs upside down, so down is up in their picture
 */
export function drawDepth(layers, width, height, flipped) {
  const w = Math.ceil(width * SIZE),
    h = Math.ceil(height * SIZE);
  const sheet = (part = 1) => takeCanvas(Math.ceil(w * part), Math.ceil(h * part)).getContext('2d');
  const shade = sheet(),
    hands = sheet(),
    soft = sheet(SOFTER);
  soft.imageSmoothingQuality = 'medium';
  let holding = false; // hands that still have to come in front

  /** Lays the shadow on the soft sheet over what is there. Only `area` holds any. */
  const laySoft = ([x, y, wide, high], { far, dark }) => {
    const small = [x, y, wide, high].map((v) => v * SOFTER);
    shade.globalAlpha = dark;
    shade.drawImage(soft.canvas, ...small, x, y + (flipped ? -far : far) * SIZE, wide, high);
    shade.globalAlpha = 1;
  };
  const clearSoft = () => soft.clearRect(0, 0, soft.canvas.width, soft.canvas.height);
  const layHands = () => {
    if (!holding) return;
    holding = false;
    clearSoft();
    soft.drawImage(hands.canvas, 0, 0, w * SOFTER, h * SOFTER);
    laySoft([0, 0, w, h], castOf('HandsLeft'));
    shade.globalCompositeOperation = 'destination-out';
    shade.drawImage(hands.canvas, 0, 0);
    shade.globalCompositeOperation = 'source-over';
  };

  for (const { clear, group, layers: pictures } of piecesOf(layers)) {
    if (clear) {
      for (const each of [shade, hands]) each.clearRect(...clear.map((v) => v * SIZE));
      continue;
    }
    const cast = castOf(group);
    if (!cast) continue;
    if (HANDS.test(group)) {
      stamp(hands, SIZE, pictures);
      holding = true;
      continue;
    }
    if (!BEHIND_HANDS.test(group)) layHands();
    if (cast.dark) {
      clearSoft();
      stamp(soft, SIZE * SOFTER, pictures);
      laySoft(areaOf(pictures, w, h), cast);
    }
    stamp(shade, SIZE, pictures, 'destination-out');
    if (holding) stamp(hands, SIZE, pictures, 'destination-out');
  }
  layHands();
  giveBack(hands.canvas);
  giveBack(soft.canvas);
  return shade;
}
