// The chat room in the new look: people have the whole room, and the chat lies next to it.
import * as plan from '../look/room-plan.js';
import { WIDTH } from '../look/room-plan.js';
import { PAGER, drawPager } from '../look/pager.js';
import { drawName } from '../look/plates.js';

/** What is being drawn now, and where everything was in the last frame. */
const view = {
  row: null,
  places: [],
  /** Who stands at each of those places, as numbers in the game's list. */
  indexes: [],
  /** The person whose turn it is: their place, name and signs. */
  now: null,
  plates: [],
  /** Where a thermometer can be clicked. */
  meters: [],
  /** Whether the room picture has been drawn in this frame. */
  hasRoom: false,
  drawing: false,
};
const EVERYWHERE = () => RectMakeRect(0, 0, 2000, 1000);

/** Starts all over, as when somebody enters a room. */
export function resetRoom() {
  view.row = null;
  view.places = [];
  view.plates = [];
  view.meters = [];
  ChatRoomCharacterViewInitialize = true;
}

/** Where everybody stands now. The game can let them slide to a new place slowly. */
function rowNow() {
  const goal = plan.rowFor(ChatRoomCharacterViewCharacterCount);
  if (!Player.GraphicsSettings?.SmoothZoom || ChatRoomCharacterViewInitialize || !view.row)
    view.row = goal;
  else view.row = plan.moveRow(view.row, goal, 1 - 0.9 ** (TimerRunInterval / 33));
  ChatRoomCharacterViewInitialize = false;
  return view.row;
}

/** The same people as the game would go through. Somebody who senses nothing is alone. */
function indexesNow() {
  const list = [...ChatRoomCharacterDrawlist.keys()];
  const isAlone = ChatRoomCharacterViewCharacterCountTotal === 1;
  return isAlone ? list.filter((i) => ChatRoomCharacterDrawlist[i].IsPlayer()) : list;
}

/** Which five people are in view: whoever comes first of them, and in which room that was. */
const page = { room: null, start: 0, total: 0, listing: false };
/** The game has pages of ten, and keys for them: 0 is its first page and 10 its second. */
const NEITHER = 5;

/** Whether the game is asking who is there. It must not cut its list to ten then. */
export const isListing = () => page.listing;

/** Lets the game find out who can be seen, then keeps only the page that is in view. */
export function listPeople(list) {
  if (!ChatRoomCharacterViewIsActive()) return list();
  const asked = { 0: -1, 10: 1 }[ChatRoomCharacterViewOffset] ?? 0;
  page.listing = true;
  try {
    list();
  } finally {
    page.listing = false;
  }
  const everybody = ChatRoomCharacterDrawlist;
  const total = ChatRoomCharacterViewCharacterCountTotal;
  const isNew = page.room !== ChatRoomData?.Name;
  page.total = total;
  if (isNew) {
    page.room = ChatRoomData?.Name;
    page.start = plan.pageWith(
      everybody.findIndex((C) => C.IsPlayer()),
      total,
    );
  } else if (asked && total > 10) page.start = plan.turnPage(page.start, total, asked);
  page.start = plan.pageStart(page.start, total);
  ChatRoomCharacterViewOffset = NEITHER;
  if (total <= plan.AT_ONCE) return;
  ChatRoomCharacterDrawlist = everybody.slice(page.start, page.start + plan.AT_ONCE);
  ChatRoomCharacterViewCharacterCount = plan.AT_ONCE;
}

/** The game's own pages, for when the look is switched off. */
export function forgetPages() {
  page.room = null;
  if (ChatRoomCharacterViewOffset === NEITHER) ChatRoomCharacterViewOffset = 0;
}

const hasPages = () => page.total > plan.AT_ONCE && ChatRoomCharacterViewIsActive();

/** @returns {boolean} whether this click was meant for the pager */
export function clickPager() {
  if (!hasPages() || !MouseIn(...PAGER.box)) return false;
  const by = MouseIn(...PAGER.back) ? -1 : MouseIn(...PAGER.next) ? 1 : 0;
  if (by) page.start = plan.turnPage(page.start, page.total, by);
  return true;
}

/** The game's button for its second page of ten is not needed next to our pager. */
export function dropPageButtons() {
  for (const name of ['NextCharacters', 'PreviousCharacters']) {
    const at = ChatRoomMenuButtons.indexOf(name);
    if (at >= 0) ChatRoomMenuButtons.splice(at, 1);
  }
}

let signs = { checked: 0, has: false };
/** Whether another addon draws something above people. */
function othersDrawSigns() {
  if (CurrentTime - signs.checked < 2000 && CurrentTime >= signs.checked) return signs.has;
  const patched = bcModSdk.getPatchingInfo();
  const has = ['ChatRoomCharacterViewDrawOverlay', 'ChatRoomDrawCharacterStatusIcons'].some(
    (name) => patched.get(name)?.hookedByMods.some((mod) => mod !== 'BCGO'),
  );
  signs = { checked: CurrentTime, has };
  return has;
}

function drawEverybody(callback) {
  const row = rowNow();
  Object.assign(view, { indexes: indexesNow(), plates: [], meters: [] });
  view.places = view.indexes.map((index) =>
    plan.placeIn(row, ChatRoomCharacterViewCharacterCount === 1 ? 0 : index),
  );
  const hasSigns = othersDrawSigns();
  view.places.every((place, i) => {
    const C = ChatRoomCharacterDrawlist[view.indexes[i]];
    view.now = { C, place, top: plan.plateTop(place, hasSigns), signs: [] };
    const result = callback(view.indexes[i], place.x, place.y, 500 * place.zoom, place.zoom);
    view.plates.push(view.now);
    return !result;
  });
  view.now = null;
}

/** Calls back for the person under the mouse only, as if the mouse were in the game's place. */
function findClicked(callback) {
  const tell = (i, y) => {
    const { x, zoom } = view.places[i];
    callback(view.indexes[i], x, y, 500 * zoom, zoom);
  };
  const plate = view.plates.findLastIndex(({ box }) => box && MouseIn(box.x, box.y, box.w, box.h));
  if (plate >= 0) {
    // In the game a click below somebody's shoes, where their name is, whispers to them.
    const { x, zoom } = view.places[plate];
    const left = Math.min(Math.max(x, MouseX - 499 * zoom), MouseX);
    callback(view.indexes[plate], left, MouseY - 950 * zoom, 500 * zoom, zoom);
    return;
  }
  const meter = view.meters.findLast(({ x, y, w, h }) => MouseIn(x, y, w, h));
  if (!meter && MouseX >= WIDTH) return; // the edge of the chat
  const i = meter ? meter.i : plan.personAt(view.places, MouseX, MouseY);
  if (i < 0) return;
  // Their shoes are not their name any more.
  const { y, zoom } = view.places[i];
  tell(i, Math.max(y, MouseY - 899 * zoom));
}

export function goThroughEverybody(callback, isDrawing) {
  if (isDrawing) drawEverybody(callback);
  else findClicked(callback);
}

/** Lets the game draw the room and everybody in it, then their names on top of all. */
export function drawView(draw) {
  Object.assign(view, { drawing: true, hasRoom: false });
  let result;
  try {
    result = draw();
  } finally {
    Object.assign(view, { drawing: false, now: null });
  }
  for (const plate of view.plates) plate.box = drawName(MainCanvas, plate);
  if (hasPages() && !CommonPhotoMode) {
    // Whoever sees nothing is not told how many there are.
    const { start, total } = page;
    const label =
      Player.GetBlindLevel() < 3 ? `${start + 1} – ${start + plan.AT_ONCE} / ${total}` : '';
    const under = CommonIsMobile ? null : ['back', 'next'].find((side) => MouseIn(...PAGER[side]));
    drawPager(MainCanvas, label, under);
  }
  return result;
}

/**
 * The game draws the room once behind every five people. Here it is one large room.
 * @returns {unknown[] | null} what to draw it with, or null when it is there already
 */
export function placeRoom(args) {
  if (!view.drawing) return args;
  if (view.hasRoom) return null;
  view.hasRoom = true;
  return [args[0], EVERYWHERE(), ...args.slice(2)];
}

/** Remembers the name for the plate. */
export function noteName(C) {
  if (view.now?.C !== C) return false;
  view.now.name = CharacterNickname(C);
  view.now.color = CommonIsColor(C.LabelColor) ? C.LabelColor : 'White';
  return true;
}

const SIGNS = /^Icons\/(?!Rectangle\/)[\w/]+\.png$/;
/** Whether the signs that the game draws now go to the plate instead. */
let collecting = false;
export function collectSigns(draw) {
  if (!view.now) return draw();
  collecting = true;
  try {
    return draw();
  } finally {
    collecting = false;
  }
}

/** @returns {boolean} whether this picture is a sign that the plate shows */
export function noteSign(source) {
  if (!view.now || !SIGNS.test(source)) return false;
  if (source === 'Icons/Whisper.png') view.now.whisper = true;
  else if (!collecting) return false;
  else if (source.startsWith('Icons/Status/')) view.now.status = source;
  else if (!view.now.signs.includes(source)) view.now.signs.push(source);
  return true;
}

export function noteMeter(X, Y, Zoom) {
  if (!view.now) return;
  view.meters.push({ i: view.plates.length, x: X, y: Y, w: 100 * Zoom, h: 500 * Zoom });
}

/** The part of the picture in which everybody is, for a photo. */
export function photoArea() {
  const { left, step } = plan.rowFor(ChatRoomCharacterViewCharacterCount);
  if (ChatRoomCharacterViewCharacterCount > 2) return [0, 0, WIDTH, 1000];
  const wide = 500 + step * (Math.max(1, ChatRoomCharacterViewCharacterCount) - 1);
  return [left - 250, 0, wide, 1000];
}

/** Gives the chat its place at the side. The game's own handle for the map does the rest. */
let isAtSide = false;
export function placeChat(on) {
  const atSide = on && CurrentScreen === 'ChatRoom' && ChatRoomCharacterViewIsActive();
  if (atSide && ChatRoomMapViewSplitPosition !== WIDTH) ChatRoomMapViewSetSplitPosition(WIDTH);
  if (!atSide && isAtSide && CurrentScreen === 'ChatRoom') {
    if (ChatRoomMapViewSplitPosition === WIDTH) ChatRoomMapViewSetSplitPosition(1000);
  }
  if (CurrentScreen === 'ChatRoom') isAtSide = atSide;
}
