// Where the plugin steps into the game's drawing. Each function takes the arguments of the
// game's function of that name, and `next`, which runs the game's own code.
import { stage } from '../core/stage.js';
import { pictureOf, picturesOf } from '../people/lit.js';
import { drawSomebody } from '../people/movement.js';
import { USUAL_WIDTH } from '../people/placed.js';
import { noteLayers, rebuild } from '../people/rebuild.js';
import { shadeAt } from '../room/darkness.js';
import { settings } from '../settings.js';
import { hearWeather } from '../sound/weather.js';
import { drawBlindness, drawInFront, drawInRoom, isBlindnessDrawn } from './draw-room.js';
import { enterScene, frame, startFrame } from './frame.js';
import { drawPortrait } from './portrait.js';

function DrawProcess(args, next) {
  startFrame();
  try {
    return next(args);
  } finally {
    frame.running = false;
    hearWeather(frame.weather);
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
  if (scene) drawBlindness(scene, people);
  return result;
}

function InformationSheetRun(args, next) {
  frame.portrait = !!frame.scene;
  try {
    return next(args);
  } finally {
    frame.portrait = false;
  }
}

function DrawCharacter(args, next) {
  const before = frame.person;
  const canvas = args[4]?.destCanvas;
  const draw = () => {
    frame.person = frame.running && frame.scene ? args[0] : null;
    return next(args);
  };
  try {
    if (frame.portrait && canvas) return drawPortrait(canvas, draw);
    return draw();
  } finally {
    frame.person = before;
  }
}

/** Every picture passes here. Two kinds are ours: the room, and somebody's finished picture. */
function DrawImageEx(args, next) {
  const [source, ctx, , , options] = args;
  const { backdrop, person } = frame;
  if (backdrop && ctx === stage.ctx && source === backdrop.url) {
    frame.backdrop = null;
    const result = next(args);
    drawInRoom(backdrop);
    return result;
  }
  // Somebody else is on the game's spare canvas when your own eyes are covered.
  const isPerson =
    person?.Canvas &&
    options?.SourcePos &&
    [person.Canvas, person.CanvasBlink, TempCanvas.canvas].includes(source);
  return isPerson ? drawPerson(person, args, next) : next(args);
}

const isBlinking = (C) => Math.round(CurrentTime / 400) % C.BlinkFactor === 0 && !CommonPhotoMode;

/**
 * The colours that the game has laid over somebody because your eyes are covered, and the
 * dark edge that we lay over the room.
 */
function veilsNow({ x, width }, scene) {
  const veils = Player.GetTints().map(({ r, g, b, a }) => `rgba(${r},${g},${b},${a})`);
  if (Player.IsBlind())
    veils.unshift(`rgba(0,0,0,${1 - Math.min(CharacterGetDarkFactor(Player) * 2, 1)})`);
  const shade = isBlindnessDrawn(scene) ? shadeAt(scene, x + width / 2) : 0;
  if (shade > 0) veils.push(`rgba(0,0,0,${shade})`);
  return veils;
}

function drawPerson(C, args, next) {
  const [source, ctx, x, y, { Width, Height, SourcePos, Invert }] = args;
  const { scene, arriving } = frame;
  const place = {
    C,
    x,
    y,
    width: Width,
    height: Height,
    /** How wide they are without the room that addons add at the sides. */
    usual: (USUAL_WIDTH * Width) / source.width,
    from: SourcePos[1],
    rows: SourcePos[3],
    flipped: !!Invert,
  };
  const veiled = source === TempCanvas.canvas;
  const smoothing = ctx.imageSmoothingQuality;
  if (settings.sharp) ctx.imageSmoothingQuality = 'high';
  try {
    // Small pictures in a list are drawn only now and then, so they cannot move.
    if (ctx !== stage.ctx) return next(veiled ? args : [pictureOf(place, scene), ...args.slice(1)]);
    arriving.rows.at(-1)?.people.push(place);
    const closed = veiled ? isBlinking(C) : source === C.CanvasBlink;
    const pictures = picturesOf(place, scene, source, closed, veiled ? veilsNow(place, scene) : []);
    if (!settings.motion && pictures.length === 1)
      return next([pictures[0].canvas, ...args.slice(1)]);
    drawSomebody(C, pictures, place);
    return true;
  } finally {
    ctx.imageSmoothingQuality = smoothing;
  }
}

function ChatRoomCharacterViewLoopCharacters(args, next) {
  const before = frame.arriving.rows.length;
  const result = next(args);
  // The game also goes through everybody when somebody clicks.
  if (frame.running) for (const { scene } of frame.arriving.rows.slice(before)) drawInFront(scene);
  return result;
}

function DialogDraw(args, next) {
  const result = next(args);
  for (const { scene } of frame.arriving.rows) drawInFront(scene, 1000); // the right half holds the buttons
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
  InformationSheetRun,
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
