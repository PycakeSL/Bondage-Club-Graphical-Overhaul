// Everything of the game that is a part of the web page: the chat, menus, fields and lists.
import { ICON_OF, OWN_LINES, tintOf } from './icon-names.js';
import { iconAddress } from './icons.js';
import chat from './css/chat.css';
import controls from './css/controls.css';
import dialogs from './css/dialogs.css';
import pages from './css/pages.css';
import profile from './css/profile.css';
import roomSettings from './css/room-settings.css';
import search from './css/search.css';
import * as palette from './palette.js';

const sheets = [controls, chat, dialogs, pages, profile, search, roomSettings];
const CLASS = 'bcgo-look';
const ID = 'bcgo-look-sheet';

const colours = {
  ink: palette.INK,
  muted: palette.MUTED,
  violet: palette.VIOLET,
  light: palette.LIGHT_VIOLET,
  pale: palette.PALE_VIOLET,
  teal: palette.TEAL,
  line: palette.LINE,
  soft: palette.SOFT,
  seat: palette.SEAT,
  hint: palette.HINT,
  ...palette.SIGNALS,
};
/** Icons that the stylesheet itself needs. */
const ICONS = {
  'arrow-back-up': palette.PALE_VIOLET,
  adjustments: palette.SOFT,
  'arrow-left': palette.SOFT,
  'chevron-down': palette.MUTED,
  'chevron-left': palette.MUTED,
  'chevron-right': palette.MUTED,
  ear: palette.PALE_VIOLET,
  pencil: palette.MUTED,
  plus: palette.SOFT,
  send: palette.PALE_VIOLET,
  user: palette.TEAL,
  x: palette.PALE_VIOLET,
};

/** The game's pictures by address, each replaced by ours or turned from black to light. */
function iconRules() {
  const rules = [...ICON_OF].map(([address, name]) => {
    const image = iconAddress(name, palette.SIGNALS[tintOf(name)] ?? palette.INK, 6);
    return `img[src$="${address}"] { content: ${image}; filter: none !important; }`;
  });
  const own = OWN_LINES.map((name) => `img[src$="Icons/${name}.png"]`).join(', ');
  return `${rules.join('\n')}\n:is(${own}) { filter: invert(1) hue-rotate(180deg); }`;
}

let style = null;
function makeSheet() {
  const names = [
    '--bcgo-u: min(0.1dvh, 0.05dvw);', // one pixel of the game's picture
    ...Object.entries(colours).map(([name, color]) => `--bcgo-${name}: ${color};`),
    `--bcgo-tick: ${iconAddress('check', palette.TEAL)};`,
    ...Object.entries(ICONS).map(([name, color]) => `--bcgo-${name}: ${iconAddress(name, color)};`),
  ];
  style = document.createElement('style');
  style.id = ID;
  style.textContent = `:root.${CLASS} {\n${names.join('\n')}\n${iconRules()}\n${sheets.join('\n')}\n}`;
}

/** What the stylesheet cannot know: letters, who is here, and what the input box is for. */
export function tellPage({ letters, people, isWhispering }) {
  const { classList, dataset, style: ownStyle } = document.documentElement;
  if (!classList.contains(CLASS)) return;
  for (const [name, value] of [
    ['--bcgo-letters', letters],
    ['--bcgo-people', `"${people}"`],
  ])
    if (ownStyle.getPropertyValue(name) !== value) ownStyle.setProperty(name, value);
  if (isWhispering !== 'bcgoWhisper' in dataset) {
    if (isWhispering) dataset.bcgoWhisper = '';
    else delete dataset.bcgoWhisper;
  }
}

export function dressPage(on) {
  if (on && !style) makeSheet();
  if (on) document.head.append(style);
  else style?.remove();
  const root = document.documentElement;
  root.classList.toggle(CLASS, on);
  if (on) return;
  for (const name of ['--bcgo-letters', '--bcgo-people']) root.style.removeProperty(name);
  delete root.dataset.bcgoWhisper;
}
