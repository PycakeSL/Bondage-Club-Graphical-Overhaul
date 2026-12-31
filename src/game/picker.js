// Looking for a room: the categories at the left, and all rooms in them at the right, one in
// each line. The rows, the search field and the switches are the game's own. This only puts
// them in another order, and nothing here is sent anywhere.
import {
  NAME_LENGTH,
  USUAL,
  WORDS_LENGTH,
  isUsual,
  matcher,
  sortRooms,
} from '../look/categories.js';
import { roomList, saveRoomList } from '../settings.js';

const ID = 'bcgo-picker';
const CLUBS = { '': 'Classic', X: 'Expanded', M: "Men's Lounge" };
/** Shorter words for what the game has a whole sentence for. English only. */
const SHORT = {
  'full-rooms': 'Full rooms',
  'locked-rooms': 'Locked rooms',
  'search-description': 'Search descriptions',
};

const picker = {
  /** @type {HTMLElement | null} */
  root: null,
  /** Every room that the game lists now, with its row. */
  rooms: [],
  /** The name of the only category that is shown: null for all, '' for everything else. */
  chosen: null,
  /** The game's labels that have our words, or a hint from us */
  labels: [],
  /** What is being written: `{ old }`, with the category that it changes, or null for a new one */
  editing: null,
};

const categories = () => roomList.categories ?? USUAL;
function changeCategories(list) {
  roomList.categories = isUsual(list) ? null : list;
  saveRoomList();
}

/** @returns {HTMLElement} */
function make(tag, { data = {}, on = {}, ...props } = {}, ...inside) {
  const element = Object.assign(document.createElement(tag), props);
  Object.assign(element.dataset, data);
  for (const [name, act] of Object.entries(on)) element.addEventListener(name, act);
  element.append(...inside.filter((part) => part !== null));
  return element;
}
const word = (text, act, props = {}) =>
  make('button', {
    type: 'button',
    ...props,
    className: `bcgo-word ${props.className ?? ''}`,
    textContent: text,
    on: { click: act },
  });

/** What is known about a room: only what its row says. Blindfolded people get no more than that. */
function readRow(row, room) {
  const text = (part) => row.querySelector(`.chat-search-room-${part}`)?.textContent ?? '';
  const [name, about, host] = ['name', 'description', 'creator'].map(text);
  const { withFriends, full, game } = row.querySelector('.chat-search-room-join-button').dataset;
  const facts = {
    text: `${name} . ${about}`,
    friends: withFriends === 'true',
    games: game === 'true',
    maps: room.MapType === 'Always' || room.MapType === 'Hybrid',
    full: full === 'true',
  };
  return { row, facts, search: `${name}\n${about}\n${host}`.toLowerCase() };
}

/** Rooms that have what is written in the search field, before it is sent. */
function searched() {
  const field = document.getElementById('InputSearch');
  const wanted = field?.hidden ? '' : (field?.value.trim().toLowerCase() ?? '');
  const isGarbled = Player.ImmersionSettings?.ChatRoomMuffle && Player.GetBlindLevel() > 0;
  if (!wanted || isGarbled) return picker.rooms;
  return picker.rooms.filter(({ search }) => search.includes(wanted));
}

const number = (n) => make('span', { className: 'bcgo-number', textContent: n });

/** A name of a category in the column at the left. */
function drawLine({ name, all }, chosen, own = null) {
  const isChosen = picker.chosen === chosen;
  const pick = () => {
    picker.chosen = chosen;
    fillPicker();
    ChatSearchRoomGrid.scrollTop = 0;
  };
  const change = () => edit(own);
  return make(
    'div',
    { className: 'bcgo-line' },
    word(name, pick, { ariaPressed: String(isChosen), data: { key: `pick ${name}` } }),
    number(all.length),
    own && word('', change, { className: 'bcgo-pencil', ariaLabel: `Change ${name}` }),
  );
}

/** A heading with the rooms that belong under it. */
function drawGroup({ name, rooms }) {
  const isAlone = picker.chosen !== null;
  const isShut = !isAlone && roomList.shut.includes(name);
  const fold = () => {
    const { shut } = roomList;
    roomList.shut = shut.includes(name) ? shut.filter((one) => one !== name) : [...shut, name];
    saveRoomList();
    fillPicker();
  };
  const heading = word(name, fold, {
    className: 'bcgo-fold',
    ariaExpanded: String(!isShut),
    disabled: isAlone,
    data: { key: `fold ${name}` },
  });
  return make(
    'section',
    { className: 'bcgo-rooms' },
    make('h3', {}, heading, number(rooms.length)),
    make('div', { hidden: isShut }, ...rooms.map(({ row }) => row)),
  );
}

/** Shows the categories and the rooms as they are now. */
function fillPicker() {
  const { root } = picker;
  if (!root || !ChatSearchRoomGrid) return;
  const key = document.activeElement?.dataset?.key;
  const list = categories();
  const rooms = searched();
  const groups = sortRooms(rooms, list);
  const others = groups.pop();
  if (picker.chosen && !list.some(({ name }) => name === picker.chosen)) picker.chosen = null;
  root.querySelector('nav').replaceChildren(
    drawLine({ name: 'All rooms', all: rooms }, null),
    ...groups.map((group, i) => drawLine(group, group.name, list[i])),
    drawLine(others, ''),
    word('New category', () => edit(null), { className: 'bcgo-new' }),
    ...(roomList.categories
      ? [word('The usual ones', () => bringBack(), { className: 'bcgo-usual' })]
      : []),
  );

  const only = picker.chosen === '' ? others : groups.find(({ name }) => name === picker.chosen);
  const shown = only ? [{ name: only.name, rooms: only.all }] : [...groups, others];
  const at = ChatSearchRoomGrid.scrollTop;
  const parts = shown.filter((group) => group.rooms.length).map(drawGroup);
  const hasWritten = rooms.length < picker.rooms.length;
  const none = hasWritten ? 'No room in this list has these words.' : 'There is no room here now.';
  ChatSearchRoomGrid.replaceChildren(
    ...(parts.length ? parts : [make('p', { className: 'bcgo-none', textContent: none })]),
  );
  ChatSearchRoomGrid.scrollTop = at;
  if (key)
    document.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}

function bringBack() {
  changeCategories([...USUAL]);
  picker.chosen = null;
  closeEditor();
}

/** Opens the line in which a category gets its name and its words. */
function edit(old) {
  picker.editing = { old };
  const { root } = picker;
  root.classList.add('bcgo-editing');
  const form = root.querySelector('form');
  form.hidden = false;
  form.elements.name.value = old?.name ?? '';
  form.elements.words.value = old?.words ?? '';
  form.elements.words.required = !old?.kind;
  form.querySelector('.bcgo-delete').hidden = !old;
  countFitting();
  form.elements.name.focus({ preventScroll: true });
}

function closeEditor() {
  picker.editing = null;
  picker.root.classList.remove('bcgo-editing');
  picker.root.querySelector('form').hidden = true;
  fillPicker();
}

function countFitting() {
  const form = picker.root.querySelector('form');
  const words = form.elements.words.value;
  const { kind } = picker.editing.old ?? {};
  const fits = matcher({ kind, words });
  const n = picker.rooms.filter(({ facts }) => fits(facts)).length;
  form.querySelector('output').textContent =
    words.trim() || kind ? `${n} ${n === 1 ? 'room fits' : 'rooms fit'}` : '';
}

function keepCategory(event) {
  event.preventDefault();
  const { old } = picker.editing;
  const { name, words } = event.target.elements;
  const written = { ...old, name: name.value.trim(), words: words.value.trim() };
  if (!written.name || !(written.words || written.kind)) return;
  // Two of the same name could not be told apart.
  const rest = categories().filter((one) => one === old || one.name !== written.name);
  changeCategories(old ? rest.map((one) => (one === old ? written : one)) : [written, ...rest]);
  if (!old || picker.chosen === old.name) picker.chosen = written.name;
  closeEditor();
}

function deleteCategory() {
  const { old } = picker.editing;
  changeCategories(categories().filter((one) => one !== old));
  if (picker.chosen === old.name) picker.chosen = null;
  closeEditor();
}

/** The line for a new category, or for one that is changed. */
function makeEditor() {
  const field = (name, label, maxLength, placeholder) =>
    make(
      'label',
      { className: `bcgo-${name}` },
      `${label} `,
      make('input', { name, maxLength, placeholder, autocomplete: 'off', required: true }),
    );
  return make(
    'form',
    { hidden: true, on: { submit: keepCategory, input: countFitting } },
    field('name', 'Name', NAME_LENGTH, 'Tea parties'),
    field('words', 'Words', WORDS_LENGTH, 'tea, cake, cookies'),
    make('output'),
    make('button', { type: 'submit', className: 'bcgo-word bcgo-save', textContent: 'Save' }),
    word('Delete', deleteCategory, { className: 'bcgo-delete' }),
    word('', closeEditor, { className: 'bcgo-close', ariaLabel: 'Close' }),
  );
}

/** The game must not take what is typed here for its own keys. */
function guardKeys(event) {
  event.stopPropagation();
  if (event.key === 'Escape' && picker.editing) closeEditor();
}

/** Something about the search was changed, which counts from the next search on. */
const waitForSearch = () => (ChatSearchRoomHeader.dataset.bcgoWait = '');

function makePicker() {
  const space = ChatSearchGetSpace();
  const isEnglish = TranslationLanguage === 'EN';
  picker.root = make(
    'div',
    { id: ID, on: { keydown: guardKeys } },
    make('h2', { textContent: (isEnglish && CLUBS[space]) || ChatSearchGetSpaceName(space) }),
    make('nav', { ariaLabel: 'Categories' }),
    makeEditor(),
  );
  ChatSearchRoomGrid.before(picker.root);
  document.getElementById('InputSearch')?.addEventListener('input', fillPicker);
  ChatSearchSearchMenu.addEventListener('change', waitForSearch);
  ChatSearchSearchMenu.addEventListener('click', noteChoice);
  for (const [part, text] of Object.entries(SHORT)) {
    const label = document.querySelector(`#chat-search-search-menu-${part} label`);
    if (!label) continue;
    if (isEnglish) label.dataset.bcgoWord = text;
    else label.title = label.textContent.trim(); // may be cut off
    picker.labels.push(label);
  }
}
const noteChoice = ({ target }) => target.closest('[role="radio"]') && waitForSearch();

/** Puts our parts of the screen where they belong, also after the window changed its size. */
export function placePicker() {
  if (!ChatSearchRoomGrid || !ChatSearchRoomHeader || !ChatSearchSearchMenu) return;
  if (!picker.root?.isConnected) makePicker();
  ElementPositionFixed(picker.root, 0, 0, 2000, 1000);
}

/** Leaves nothing behind: the screen is closed, or the new look was switched off. */
export function dropPicker() {
  picker.root?.remove();
  Object.assign(picker, { root: null, rooms: [], editing: null });
  document.getElementById('InputSearch')?.removeEventListener('input', fillPicker);
  ChatSearchSearchMenu?.removeEventListener('change', waitForSearch);
  ChatSearchSearchMenu?.removeEventListener('click', noteChoice);
  if (ChatSearchRoomHeader) delete ChatSearchRoomHeader.dataset.bcgoWait;
  for (const label of picker.labels.splice(0)) {
    delete label.dataset.bcgoWord;
    label.removeAttribute('title');
  }
}

/** Has the game make the rows for all rooms at once, and puts them in their categories. */
export function listRooms(makeRows) {
  const rooms = ChatSearchGetRooms();
  const at = ChatSearchRoomGrid?.scrollTop ?? 0;
  makeRows(rooms);
  if (!ChatSearchRoomGrid || !picker.root) return;
  const rows = ChatSearchRoomGrid.querySelectorAll('.chat-search-room');
  picker.rooms = [...rows].map((row, i) => readRow(row, rooms[i]));
  fillPicker();
  ChatSearchRoomGrid.scrollTop = at;
}

/** The rooms that the server found are here. */
export function noteAnswer() {
  if (ChatSearchRoomHeader) delete ChatSearchRoomHeader.dataset.bcgoWait;
}
