// What is going on in the frame the game is drawing now.
import { stage } from '../core/stage.js';
import { NO_AIR, airOf } from '../room/air.js';
import { floorOf } from '../room/floors.js';
import { STUDIO, lightOf } from '../room/light.js';
import { PARTS, settings } from '../settings.js';

const nobody = () => ({ where: '', rows: [] });

export const frame = {
  /** The game is drawing a frame, not handling a click. */
  running: false,
  /** What is behind the people being drawn now, or null when nothing may change. */
  scene: null,
  /** The room picture, until the game has drawn it. */
  backdrop: null,
  /** The character the game is drawing now. */
  person: null,
  /** Our own settings page is showing its example. */
  preview: false,
  /** The game is drawing somebody's profile. */
  portrait: false,
  /** What can be heard in the last room picture drawn. */
  weather: null,
  /** Who stood where in the last frame, for each room picture drawn. */
  standing: nobody(),
  /** The same, being collected in this frame. */
  arriving: nobody(),
};

/** The pages where clothes and colours are chosen. */
const DRESSING = ['Appearance', 'Crafting', 'Shop2', 'Wardrobe'];
const isDressing = () =>
  DRESSING.includes(CurrentScreen) || !!(CurrentCharacter && DialogMenuMode?.startsWith('color'));

const isAllowed = () =>
  PARTS.some(([name]) => settings[name]) &&
  CurrentScreen !== 'KinkyDungeon' && // a game of its own, with its own way of drawing
  (frame.preview || !settings.plainWardrobe || !isDressing());

/** Where there is no room, people stand in the even light of a photo studio. */
export const studio = () => ({
  light: STUDIO,
  lightX: null,
  floor: null,
  air: NO_AIR,
  bounds: { x: 0, y: 0, w: 2000, h: 1000 },
  inverted: false,
  lived: false,
  dark: 1,
  clear: 1,
  blur: 0,
});

/** Paper and plain colours. Everything else the game puts behind people is a room. */
const PAPER = /^Backgrounds\/(Sheet|SheetWhite|White|Black|grey)\.jpg$/;

export function startFrame() {
  const where = `${CurrentScreen}|${CurrentCharacter?.MemberNumber ?? ''}`;
  stage.ctx = MainCanvas;
  Object.assign(frame, {
    running: true,
    scene: isAllowed() ? studio() : null,
    backdrop: null,
    portrait: false,
    weather: null,
    standing: frame.arriving,
    arriving: { where, rows: [] },
  });
}

/**
 * The game is about to draw a room picture. Sets `frame.scene`.
 * @returns {object[]} the places of the people who stood in front of it in the last frame
 */
export function enterScene(url, bounds, options) {
  const paper = PAPER.test(url);
  if (url && !paper) frame.weather = airOf(url).sound;
  frame.scene = isAllowed() ? studio() : null;
  if (paper || !frame.scene) return [];

  const { standing, arriving, scene } = frame;
  const people =
    standing.where === arriving.where ? (standing.rows[arriving.rows.length]?.people ?? []) : [];
  const dark = url ? (options?.darken ?? 1) : 0;
  const image = dark > 0 ? DrawGetImage(url) : null;
  if (dark > 0 && !image?.width) return []; // still loading

  // What is in front of everybody comes after the game has darkened and tinted the room, so
  // it has to be fainter by itself. In pitch darkness the rain on your face is what is left.
  const seen = Player.IsBlind() ? Math.max(dark, 0.25) : 1;
  Object.assign(scene, {
    air: airOf(url),
    bounds,
    inverted: !!options?.inverted,
    // Only behind people: a card table or a menu is not a room.
    lived: people.length > 0 && !options?.inverted && CurrentModule !== 'MiniGame',
    dark,
    clear: (options?.tints ?? []).reduce((clear, { a }) => clear * (1 - a), seen),
    blur: options?.blur ?? 0,
  });
  if (!image) return people;

  const filter =
    (CurrentScreen === 'ChatRoom' || frame.portrait) && ChatRoomIsCustomized()
      ? ChatRoomData?.Custom?.ImageFilter
      : undefined;
  const whole = RectMakeRect(0, 0, image.width, image.height);
  const [from, to] = RectFitIntoRect(
    whole,
    bounds,
    options?.sizeMode ?? DrawingResizeMode.FillOriginalRatio,
  );
  /** Where on the screen a place in the picture is, given as a part of its width. */
  const across = (part) => to[0] + ((part * image.width - from[0]) / from[2]) * to[2];
  const floor = floorOf(url);
  scene.light = lightOf(url, image, filter);
  scene.lightX = across(scene.light.key.x);
  scene.floor = floor && { ...floor, matte: floor.matte?.map(across) };
  frame.backdrop = { url, image, filter, scene, from, to, people };
  return people;
}
