// Where the new look steps into the game's drawing. Most things stay where the game has them.
// Laid out anew are the chat room, the main hall, the way to a room, and changing a room. With
// the look switched off, nothing of this happens.
import { faceFor, isColourful, isDark, isLight, isPaper, readable } from '../look/colours.js';
import { iconFor, colorOf, drawIcon, inLight } from '../look/icons.js';
import { dressPage, tellPage } from '../look/page.js';
import { FACES, INK, LIGHT_VIOLET, PALE_VIOLET, SEAT } from '../look/palette.js';
import {
  drawBackNext,
  drawBar,
  drawButton,
  drawField,
  drawHint,
  drawSwatch,
  drawTick,
  drawTile,
  forgetSizes,
} from '../look/parts.js';
import { placeOf } from '../look/places.js';
import { drawName } from '../look/plates.js';
import { drawFall, drawLight, drawShade, warmth } from '../look/soft.js';
import { addSurface, clearSurfaces, isOnDark } from '../look/surfaces.js';
import { settings } from '../settings.js';
import { collect, keep } from './collect.js';
import { clickHall, drawHall } from './look-hall.js';
import { clickLobby, drawLobby } from './look-lobby.js';
import { dropPicker, listRooms, noteAnswer, placePicker } from './picker.js';
import { NIGHT, drawInNiche, drawPaper, niche } from './paper.js';
import {
  clickPager,
  collectSigns,
  drawView,
  dropPageButtons,
  forgetPages,
  goThroughEverybody,
  isListing,
  listPeople,
  noteMeter,
  noteName,
  noteSign,
  photoArea,
  placeChat,
  placeRoom,
  resetRoom,
} from './look-room.js';

const look = {
  on: false,
  /** The game is drawing a frame, not handling a click. */
  drawing: false,
  /** This page is white paper in the game. */
  paper: false,
};

const SHEET = /^Backgrounds\/(Sheet|SheetWhite)\.jpg$/;
/** The brick wall and the brown bar where people choose a club, a room, or a friend. */
const WALLS = /^Backgrounds\/(BrickWall|Introduction)\.jpg$/;
const AT_WALLS = ['ChatSelect', 'ChatSearch', 'FriendList'];
const LETTERS = ['Inter', 'Segoe UI', 'Arial'];

/** Our letters in place of the game's usual ones. Any other letters were somebody's choice. */
function changeLetters(on) {
  CommonFontStacks.Arial[0] = on ? LETTERS : ['Arial'];
  for (const known of [CommonGetFontName, CommonGetFont, DrawingGetTextSize]) known.clearCache();
  MainCanvas.font = CommonGetFont(36); // what the game writes with unless it says otherwise
  forgetSizes();
}

/** Switches the look on or off as a whole, whatever is on the screen. */
function change(on) {
  look.on = on;
  changeLetters(on);
  dressPage(on);
  resetRoom();
  if (!on) forgetPages();
  placeChat(on);
  document.getElementById('InputChat')?.dispatchEvent(new InputEvent('input'));
  ChatRoomSep.UpdateDisplayNames();
  if (!on) dropPicker();
  // Fields and lists get their letters when they are placed.
  if (CurrentCharacter) DialogResize(false);
  else CurrentScreenFunctions?.Resize?.(false);
  if (CurrentScreen === 'ChatSearch') ChatSearchSetPageRelative(0); // lists the rooms anew
}

/** How many are in the room, for whoever can see that. */
function howMany() {
  if (CurrentScreen !== 'ChatRoom' || !ChatRoomData || Player.GetBlindLevel() >= 3) return '';
  return `${ChatRoomCharacter.length} / ${ChatRoomData.Limit}`;
}

/** An admin is choosing a new place for somebody. */
const isMoving = () =>
  CurrentScreen === 'ChatRoom' && !CurrentCharacter && ChatRoomCharacterViewMoveTarget !== null;

const isUnder = (x, y, w, h) => MouseIn(x, y, w, h) && !CommonIsMobile;

/** Things that must be done before the effects of this plugin see them. */
const FIRST = {
  DrawProcess(args, next) {
    // Kinky Dungeon is a game of its own, with its own way of drawing.
    const on = settings.look && CurrentScreen !== 'KinkyDungeon';
    if (on !== look.on) change(on);
    if (!on) return next(args);
    placeChat(true);
    tellPage({
      letters: CommonGetFontName(),
      people: howMany(),
      isWhispering: ChatRoomTargetMemberNumber >= 0,
    });
    clearSurfaces();
    Object.assign(look, { drawing: true, paper: false });
    try {
      return next(args);
    } finally {
      look.drawing = false;
    }
  },

  DrawRoomBackground(args, next) {
    if (!look.on) return next(args);
    if (AT_WALLS.includes(CurrentScreen) && WALLS.test(args[0]))
      return next([NIGHT, ...args.slice(1)]);
    const placed = placeRoom(args);
    return placed ? next(placed) : undefined;
  },

  ChatRoomUpdateDisplay(args, next) {
    return look.on ? listPeople(() => next(args)) : next(args);
  },
  ChatRoomCharacterViewIsActive(args, next) {
    return !isListing() && next(args);
  },
  ChatRoomMenuBuild(args, next) {
    const result = next(args);
    if (look.on) dropPageButtons();
    return result;
  },
  /** The name of the room in the chat, without the dashes between it and its signs. */
  'ChatRoomSep._GetDisplayName'(args, next) {
    const parts = next(args);
    return look.on ? parts.filter((part) => part !== ' - ') : parts;
  },
  ChatRoomClick(args, next) {
    return look.on && clickPager() ? undefined : next(args);
  },

  // Looking for a room
  ChatSearchResize(args, next) {
    const result = next(args);
    if (look.on) placePicker();
    return result;
  },
  ChatSearchGridUpdate(args, next) {
    return look.on ? listRooms((rooms) => next([rooms])) : next(args);
  },
  ChatSearchResultResponse(args, next) {
    noteAnswer();
    return next(args);
  },
  ChatSearchUnload(args, next) {
    dropPicker();
    return next(args);
  },
  /** Names of rooms have one size here. The game makes long ones smaller, one after another. */
  ElementFitText(args, next) {
    return look.on && args[0]?.matches('.chat-search-room-title') ? undefined : next(args);
  },

  /** The game's web pages: some have a smaller place now. */
  ElementPositionFixed(args, next) {
    const [part, , , , , ...rest] = args;
    const place = look.on && placeOf(part?.id ?? part);
    return next(place ? [part, ...place, ...rest] : args);
  },

  ChatRoomCharacterViewLoopCharacters(args, next) {
    return look.on && look.drawing ? drawView(() => next(args)) : next(args);
  },

  DrawCharacter(args, next) {
    const [, x, y, zoom, options, canvas] = args;
    const target = options?.destCanvas ?? canvas ?? MainCanvas;
    if (!look.on || !look.paper || target !== MainCanvas) return next(args);
    return drawInNiche(x, y, zoom, () => next(args));
  },
};

/** Things that are drawn in place of what the game draws. */
const LAST = {
  DrawRoomBackground(args, next) {
    look.paper = look.on && look.drawing && SHEET.test(args[0]);
    return look.paper ? drawPaper() : next(args);
  },

  DrawButton(args, next) {
    if (!look.on) return next(args);
    const [x, y, w, h, label, color, image, hint, off, hintPlace] = args;
    if (keep('button', { from: [x, y, w, h], label, image, hint, off })) return undefined;
    const isHere = isUnder(x, y, w, h);
    const hover = isHere && !off;
    if (!label && w === h && w < 75 && (image === '' || image === 'Icons/Checked.png')) {
      drawTick(MainCanvas, x, y, w, h, { ticked: !!image, hover, off });
    } else if (!label && !image && isColourful(color)) {
      // The colour itself is what this button is about, as in a paint box.
      drawSwatch(MainCanvas, x, y, w, h, color, hover ? LIGHT_VIOLET : `${INK}99`, hover ? 4 : 1.5);
      addSurface(x, y, w, h, !isLight(color));
    } else {
      const face = off ? FACES.off : faceFor(color);
      drawButton(MainCanvas, x, y, w, h, { label, image, face, hover });
    }
    MainCanvas.font = CommonGetFont(36);
    if (hint && isHere && !CommonPhotoMode)
      DrawHoverElements.push(() =>
        DrawButtonHover(...(hintPlace ? RectGetFrame(hintPlace) : [x, y, w, h]), hint),
      );
  },

  DrawBackNextButton(args, next) {
    if (!look.on) return next(args);
    const [x, y, w, h, label, color, image, back, forth, off, arrow, hintPlace] = args;
    const side = Math.min(arrow ?? Infinity, w / 2);
    const hover = isUnder(x, y, w, h) && !off;
    const under = !hover
      ? null
      : MouseX > x + w - side
        ? 'next'
        : MouseX <= x + side
          ? 'back'
          : 'middle';
    const face = off ? FACES.off : faceFor(color);
    drawBackNext(MainCanvas, x, y, w, h, { label, image, face, side, under });
    MainCanvas.font = CommonGetFont(36);
    if (hover)
      DrawHoverElements.push(() => {
        const text = MouseX < x + side ? back?.() : MouseX >= x + w - side ? forth?.() : '';
        DrawButtonHover(...(hintPlace ? RectGetFrame(hintPlace) : [x, y, w, h]), text);
      });
  },

  DrawButtonHover(args, next) {
    if (!look.on) return next(args);
    const [x, y, w, h, text] = args;
    if (text) drawHint(MainCanvas, text, { x, y, w, h }, MouseX > 1000);
  },

  DrawText(args, next) {
    const [text, x, y] = args;
    if (keep('text', { text, from: [x, y] })) return undefined;
    return next(relit(args, 3, args[5]));
  },

  DrawTextFit(args, next) {
    return next(relit(args, 4));
  },

  DrawTextWrap(args, next) {
    if (!look.on) return next(args);
    const [text, x, y, w, h, color, back, ...rest] = args;
    if (keep('note', { text, from: [x, y] })) return undefined;
    if (back && isPaper(back)) {
      drawField(MainCanvas, x, y, w, h);
      return next([text, x, y, w, h, readable(color), undefined, ...rest]);
    }
    if (back || !isOnDark(x + w / 2, y + h / 2)) return next(args);
    return next([text, x, y, w, h, readable(color), undefined, ...rest]);
  },

  DrawRect(args, next) {
    const [x, y, w, h, color, canvas = MainCanvas] = args;
    if (!look.on || !look.drawing || canvas !== MainCanvas) return next(args);
    const isBox = w > 24 && h > 24 && w * h < 1_500_000;
    if (!isBox) return next(args);
    if (isPaper(color) || (CurrentCharacter && !isDark(color))) {
      const onDark = isOnDark(x + w / 2, y + h / 2);
      if (look.paper && onDark) return drawField(MainCanvas, x, y, w, h);
      // Next to somebody who was clicked, such a box is a tile with a picture and a name.
      const isTile = CurrentCharacter && onDark && w > 100 && h > w;
      if (isTile) return drawTile(MainCanvas, x, y, w, h, { label: ' ', face: faceFor(color) });
    }
    const result = next(args);
    addSurface(x, y, w, h, !isLight(color));
    return result;
  },

  DrawEmptyRect(args, next) {
    const [x, y, w, h, color, thickness, canvas = MainCanvas] = args;
    if (!look.on || canvas !== MainCanvas || !isOnDark(x + 2, y + 2)) return next(args);
    if (readable(color) === color) return next(args);
    // A black line between two parts of a page stays, as a thin one. A black frame goes.
    if (!w || !h) return next([x, y, w, h, `${INK}30`, thickness, canvas]);
  },

  DrawProgressBar(args, next) {
    if (!look.on) return next(args);
    const [x, y, w, h, value, color, rest] = args;
    if (keep('bar', { from: [x, y, w, h], value })) return undefined;
    drawBar(MainCanvas, x, y, w, h, Math.min(100, Math.max(0, value)), color, rest);
  },

  DrawPreviewBox(args, next) {
    if (!look.on) return next(args);
    const [x, y, path, label, options] = args;
    const { Background, Vibrating, Border, Hover, Disabled, Icons, Width, Height } = options ?? {};
    const w = Width || 225;
    const h = Height || 275;
    const hover = Hover && MouseHovering(x, y, w, h);
    const face = Disabled ? FACES.off : faceFor(Background || '#fff');
    drawTile(MainCanvas, x, y, w, h, { label, face, border: Border, hover }, () => {
      const size = Math.min(w, h - (label ? 44 : 0)) - 26;
      const shake = () => (Vibrating ? 1 + Math.floor(Math.random() * 3) : 0);
      const left = x + (w - size) / 2 + shake();
      const top = y + (h - (label ? 44 : 0) - size) / 2 + shake();
      if (path) DrawImageResize(path, left, top, size, size);
      DrawPreviewIcons(Icons ?? [], x + 12, y + 12);
    });
  },

  DrawAssetGroupZone(args, next) {
    const [C, zones, zoom, x, y, ratio, color, , fill, canvas = MainCanvas] = args;
    if (!look.on) return next(args);
    drawZones(canvas, {
      boxes: zones.map((zone) => DialogGetCharacterZone(C, zone, x, y, zoom, ratio)),
      isChosen: color === '#00FFFF',
      ring: ZONE_RINGS[color] ?? color,
      fill,
    });
  },

  /** The game's icons, wherever they are drawn by themselves on something dark. */
  DrawImageEx(args, next) {
    const [source, ctx, x, y, options] = args;
    if (keep('image', { source, from: [x, y] })) return true;
    if (
      !look.on ||
      ctx !== MainCanvas ||
      typeof source !== 'string' ||
      !source.startsWith('Icons/')
    )
      return next(args);
    if (noteSign(source)) return true;
    const picture = DrawGetImage(source);
    if (!picture?.width) return next(args);
    const zoom = options?.Zoom ?? 1;
    const w = (options?.Width ?? picture.width) * zoom;
    const h = (options?.Height ?? picture.height) * zoom;
    // Where somebody can be moved to in the room: these lie on people, so they bring their shade.
    if (isMoving() && w > 20) {
      drawShade(ctx, x - 12, y - 12, w + 24, h + 24, SEAT, 30);
      addSurface(x, y, w, h);
    }
    if (!isOnDark(x + w / 2, y + h / 2)) return next(args);
    const name = iconFor(source);
    if (!name) return next([inLight(picture), ctx, x, y, { ...options, Width: w, Height: h }]);
    drawIcon(ctx, name, x + w / 2, y + h / 2, Math.min(w, h) * 0.62, colorOf(name));
    return true;
  },

  DrawCharacterName(args, next) {
    const [C, x, y, zoom, options] = args;
    if (!look.on || (options?.canvas ?? MainCanvas) !== MainCanvas) return next(args);
    if (noteName(C)) return undefined;
    const place = { centre: x + 250 * zoom, zoom };
    const color = CommonIsColor(C.LabelColor) ? C.LabelColor : 'White';
    const below = niche.bottom ? niche.bottom - 58 : Math.min(950, y + 948 * zoom);
    const top = CurrentCharacter ? y + 6 : below;
    drawName(MainCanvas, { place, top, name: CharacterNickname(C), color, signs: [] });
  },

  DrawStatus(args, next) {
    return look.on ? collectSigns(() => next(args)) : next(args);
  },

  ChatRoomDrawCharacterStatusIcons(args, next) {
    return look.on ? collectSigns(() => next(args)) : next(args);
  },

  DrawArousalThermometer(args, next) {
    if (look.on) noteMeter(...args);
    return next(args);
  },

  ChatRoomCharacterViewLoopCharacters(args, next) {
    return look.on ? goThroughEverybody(args[0], look.drawing) : next(args);
  },

  ChatRoomPhoto(args, next) {
    const isWhole =
      CurrentScreen === 'ChatRoom' && !CurrentCharacter && args[4] === ChatRoomCharacter;
    if (!look.on || !isWhole || !ChatRoomCharacterViewIsActive()) return next(args);
    return next([...photoArea(), args[4]]);
  },

  /** Colours over the whole room reach as far as the room does. */
  ChatRoomDrawArousalOverlay(args, next) {
    if (!look.on || !ChatRoomCharacterViewIsActive()) return next(args);
    const before = ChatRoomMapViewSplitPosition;
    ChatRoomMapViewSplitPosition = 2000;
    try {
      return next(args);
    } finally {
      ChatRoomMapViewSplitPosition = before;
    }
  },
  ChatRoomDrawArousalScreenFilter: allOverTheRoom,
  ChatRoomVibrationScreenFilter: allOverTheRoom,

  DialogDraw(args, next) {
    if (look.on) darkenDialog();
    return next(args);
  },
};

/** The game leaves black bars above and below a few people. In the wide room there are none. */
function allOverTheRoom(args, next) {
  const isWide = look.on && ChatRoomCharacterViewIsActive();
  return next(isWide ? [0, 1000, ...args.slice(2)] : args);
}

/** The arguments of a text, with a colour that can be read where it is drawn. */
function relit(args, at, canvas = MainCanvas) {
  if (!look.on || !look.drawing || canvas !== MainCanvas || !isOnDark(args[1], args[2]))
    return args;
  const color = readable(args[at]);
  const lit = [...args];
  lit[at] = color;
  // A light edge around the letters would only blur them here.
  const back = args[at + 1];
  if (back && (color !== args[at] || readable(back) === back)) lit[at + 1] = undefined;
  return lit;
}

/** Behind the texts and buttons next to somebody who was clicked: the room gets dark there. */
function darkenDialog() {
  const C = CharacterGetCurrent();
  if (CommonPhotoMode) return;
  const isTalk = DialogMenuMode === 'dialog';
  if (!isTalk && !(C?.FocusGroup && C.AllowItem)) return;
  const [from, to] = isTalk ? [980, 1230] : [900, 1080];
  drawFall(MainCanvas, [from, 0, 2000 - from, 1000], from, to, 0.88);
  const dark = (from + to) / 2;
  addSurface(dark, 0, 2000 - dark, 1000);
}

/** The game's colours for a part of somebody: free, with something on it, and blocked. */
const ZONE_RINGS = { '#80808040': `${INK}80`, '#D5A30080': '#FCD34DD0', '#88000580': '#FCA5A5D0' };
/**
 * The parts of somebody that can be clicked. A small ring shows each one, and soft light which
 * one the mouse is on or was chosen. Some have a colour: then the ring is full of it.
 */
function drawZones(ctx, { boxes, isChosen, ring, fill }) {
  const [[x0, y0, w0]] = boxes;
  const isHere = !CommonIsMobile && boxes.some((box) => MouseIn(...box));
  const warm = warmth(`zone ${Math.round(x0)},${Math.round(y0)},${Math.round(w0)}`, isHere);
  ctx.save();
  for (const [x, y, w, h] of boxes) {
    const around = [x - w * 0.2, y - h * 0.2, w * 1.4, h * 1.4];
    if (isChosen) drawLight(ctx, ...around, 'rgba(139,92,246,0.85)');
    drawLight(ctx, ...around, undefined, warm);
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, fill ? 9 : 5, 0, 2 * Math.PI);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(9,11,20,0.5)';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isChosen || warm > 0.45 ? PALE_VIOLET : ring;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Screens that are laid out anew. These come before the hooks of other addons, so that what
 * those draw there finds its place, too.
 */
const LAID_OUT = {
  MainHallDraw: drawHall,
  MainHallClick: clickHall,
  ChatSelectRun: drawLobby,
  ChatSelectClick: clickLobby,
  // The way back from the hidden rooms is next to the other buttons.
  ChatSearchRun(draw) {
    MainCanvas.fillStyle = 'rgba(9,11,20,0.86)';
    MainCanvas.fillRect(0, 0, 2000, 1000);
    return collect(draw, (kind) => kind === 'button');
  },
  ChatSearchClick: () => {},
};

export function installLook(mod) {
  for (const name in LAID_OUT)
    mod.hookFunction(name, 100, (args, next) =>
      look.on ? LAID_OUT[name](() => next(args)) : next(args),
    );
  for (const name in FIRST) mod.hookFunction(name, 1, FIRST[name]);
  for (const name in LAST) mod.hookFunction(name, -1, LAST[name]);
}
