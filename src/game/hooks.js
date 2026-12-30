// Where the plugin steps into the game's drawing. Each function takes the arguments of the
// game's function of that name, and `next`, which runs the game's own code.
import { litCanvas } from '../people/lit.js';
import { drawMoving } from '../people/movement.js';
import { noteLayers, rebuild } from '../people/rebuild.js';
import { recordOf } from '../people/record.js';
import { drawShadows } from '../people/shadows.js';
import { drawAir } from '../room/air.js';
import { drawBackdrop } from '../room/backdrop.js';
import { settings } from '../settings.js';
import { enterScene, frame, startFrame } from './frame.js';

function DrawProcess(args, next) {
  startFrame();
  try {
    return next(args);
  } finally {
    frame.running = false;
  }
}

function DrawRoomBackground(args, next) {
  const people = enterScene(...args);
  const { scene } = frame;
  frame.arriving.rows.push({ people: [], scene });
  let result;
  try {
    result = next(args);
  } finally {
    frame.backdrop = null;
  }
  if (!scene) return result;
  if (settings.shadows && !scene.inverted) drawShadows(people, scene);
  if (scene.lived) drawAir(scene, false);
  return result;
}

function DrawCharacter(args, next) {
  const before = frame.person;
  frame.person = frame.scene ? args[0] : null;
  try {
    return next(args);
  } finally {
    frame.person = before;
  }
}

/** Every picture passes here. Two kinds are ours: the room, and somebody's finished picture. */
function DrawImageEx(args, next) {
  const [source, canvas] = args;
  if (canvas !== MainCanvas) return next(args);
  const { backdrop, person } = frame;
  if (backdrop && source === backdrop.url) {
    frame.backdrop = null;
    const result = next(args);
    drawBackdrop(backdrop);
    return result;
  }
  if (person && (source === person.Canvas || source === person.CanvasBlink))
    return drawPerson(person, args, next);
  return next(args);
}

function drawPerson(C, args, next) {
  const [source, , x, y, options] = args;
  const { scene, arriving } = frame;
  const place = {
    C,
    x,
    y,
    width: options.Width,
    height: options.Height,
    from: options.SourcePos[1],
    rows: options.SourcePos[3],
    flipped: !!options.Invert,
  };
  arriving.rows.at(-1)?.people.push(place);

  let canvas = source;
  if (settings.light || settings.shine || settings.sharp) {
    const where = { light: scene.lightX, person: x + options.Width / 2, width: scene.bounds.w };
    canvas =
      litCanvas(C, source, scene.light, where, options.Width / source.width, place.flipped) ??
      source;
  }
  const smoothing = MainCanvas.imageSmoothingQuality;
  if (settings.sharp) MainCanvas.imageSmoothingQuality = 'high';
  try {
    if (settings.motion) {
      recordOf(C).shown = { canvas, place, time: CurrentTime };
      if (drawMoving(C, canvas, place)) return true;
    }
    return next([canvas, ...args.slice(1)]);
  } finally {
    MainCanvas.imageSmoothingQuality = smoothing;
  }
}

/** What is in the air in front of people comes after the last of them. */
function drawNearAir(rows, width = Infinity) {
  if (!frame.running) return;
  for (const { scene } of rows) {
    if (scene?.lived)
      drawAir({ ...scene, bounds: { ...scene.bounds, w: Math.min(scene.bounds.w, width) } }, true);
  }
}

function ChatRoomCharacterViewLoopCharacters(args, next) {
  const before = frame.arriving.rows.length;
  const result = next(args);
  drawNearAir(frame.arriving.rows.slice(before));
  return result;
}

function DialogDraw(args, next) {
  const result = next(args);
  drawNearAir(frame.arriving.rows, 1000); // the right half holds the buttons
  return result;
}

function CommonDrawAppearanceBuild([C, draw], next) {
  return next([C, noteLayers(C, draw)]);
}

function CharacterAppearanceBuildCanvas(args, next) {
  return rebuild(args[0], () => next(args));
}

const HOOKS = {
  DrawProcess,
  DrawRoomBackground,
  DrawCharacter,
  DrawImageEx,
  ChatRoomCharacterViewLoopCharacters,
  DialogDraw,
  CommonDrawAppearanceBuild,
  CharacterAppearanceBuildCanvas,
};

export function installHooks(mod) {
  for (const name in HOOKS) mod.hookFunction(name, 0, HOOKS[name]);
}
