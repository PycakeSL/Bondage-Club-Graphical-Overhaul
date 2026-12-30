// What is going on in the frame the game is drawing now.
import { airOf } from '../room/air.js';
import { floorOf } from '../room/floors.js';
import { lightOf } from '../room/light.js';
import { PARTS, settings } from '../settings.js';

const nobody = () => ({ where: '', rows: [] });

export const frame = {
  /** The game is drawing a frame, not handling a click. */
  running: false,
  /** The room behind what is being drawn now, or null when nothing may change. */
  scene: null,
  /** The room picture, until the game has drawn it. */
  backdrop: null,
  /** The character the game is drawing now. */
  person: null,
  /** Our own settings page is showing its example. */
  preview: false,
  /** Who stood where in the last frame, for each room picture drawn. */
  standing: nobody(),
  /** The same, being collected in this frame. */
  arriving: nobody(),
};

/** A frame starts without a room, so screens that draw none stay untouched. */
export function startFrame() {
  const where = `${CurrentScreen}|${CurrentCharacter?.MemberNumber ?? ''}`;
  Object.assign(frame, {
    running: true,
    scene: null,
    backdrop: null,
    standing: frame.arriving,
    arriving: { where, rows: [] },
  });
}

function sceneAllowed(options) {
  // Never make a blindfold, blurred sight or a tint easier to see through.
  if (
    Player.IsBlind() ||
    CharacterGetDarkFactor(Player) < 1 ||
    options?.blur > 0 ||
    options?.tints?.length
  )
    return false;
  if (frame.preview) return true;
  // While you pick a colour for someone, it has to be the true one.
  if (CurrentCharacter && DialogMenuMode?.startsWith('color')) return false;
  return !DrawSkipVFX.evaluate(CurrentModule, CurrentScreen);
}

/**
 * The game is about to draw a room picture. Sets `frame.scene` when we may work on it.
 * @returns {object[]} the places of the people who stood in front of it in the last frame
 */
export function enterScene(url, bounds, options) {
  frame.scene = null;
  if (!url || !PARTS.some(([name]) => settings[name]) || !sceneAllowed(options)) return [];
  const image = DrawGetImage(url);
  const filter =
    CurrentScreen === 'ChatRoom' && ChatRoomIsCustomized()
      ? ChatRoomData?.Custom?.ImageFilter
      : undefined;
  const light = image && lightOf(url, image, filter);
  if (!light) return [];
  const whole = RectMakeRect(0, 0, image.width, image.height);
  const [from, to] = RectFitIntoRect(
    whole,
    bounds,
    options?.sizeMode ?? DrawingResizeMode.FillOriginalRatio,
  );
  /** Where on the screen a place in the picture is, given as a part of its width. */
  const across = (part) => to[0] + ((part * image.width - from[0]) / from[2]) * to[2];
  const floor = floorOf(url);

  const { standing, arriving } = frame;
  const people =
    standing.where === arriving.where ? (standing.rows[arriving.rows.length]?.people ?? []) : [];
  const inverted = !!options?.inverted;
  // Only behind people: a card table or a menu is not a room.
  const lived = people.length > 0 && !inverted && CurrentModule !== 'MiniGame';
  frame.scene = {
    light,
    lightX: across(light.key.x),
    floor: floor && { ...floor, matte: floor.matte?.map(across) },
    air: airOf(url),
    bounds,
    inverted,
    lived,
  };
  if (lived) frame.backdrop = { url, image, scene: frame.scene, from, to };
  return people;
}
