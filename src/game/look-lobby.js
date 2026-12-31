// Which club to go to: three words, side by side in the evening.
import { drawIcon } from '../look/icons.js';
import { FACES, INK, MUTED, SIGNALS, SOFT, TEAL } from '../look/palette.js';
import { drawLabel, fitText } from '../look/parts.js';
import { drawFall, drawLight, warmth } from '../look/soft.js';
import { addSurface } from '../look/surfaces.js';
import { clickMoved, collect } from './collect.js';
import { placeWord } from './words.js';

const [LEFT, RIGHT] = [120, 1880];
const MIDDLE = 480;
const LARGE = 72;
/** In the main hall the same buttons have a hint, here the game gives them none. */
const WORDS = {
  'Icons/Character.png': ['Profile', 'Profile'],
  'Icons/Dress.png': ['Appearance', 'Wardrobe'],
};
const SIGNS = { Female: ['gender-female', SIGNALS.rose], Male: ['gender-male', TEAL] };

const lobby = { buttons: [], panel: [0, 0, 0, 0] };
const middleOf = ({ from: [, y, , h] }) => y + (h ?? 100) / 2;

/** The line and the signs that belong to a club are at the same height as its button. */
function readClubs(found) {
  const clubs = found.button.filter(({ label }) => label);
  const nearest = (one) =>
    clubs.toSorted(
      (a, b) => Math.abs(middleOf(a) - middleOf(one)) - Math.abs(middleOf(b) - middleOf(one)),
    )[0];
  return clubs.map((club) => ({
    ...club,
    about: found.text.find(
      ({ text, from: [, y] }) =>
        /[^-\s]/.test(text) && y > club.from[1] && y < club.from[1] + club.from[3],
    )?.text,
    signs: found.image
      .filter((image) => nearest(image) === club)
      .map(({ source }) => SIGNS[/(\w+)\.png$/.exec(source)?.[1]])
      .filter(Boolean),
  }));
}

/** All three names begin with the name of the game, which everybody here knows. */
const shortName = (name) => name.replace(/^Bondage Club (?=\S)/, '');
/** What is in brackets goes on a line of its own. */
const inLines = (about) => about.trim().split(/ *(?=[(（])/);

/** @param {number} faint how far the others step back while the mouse is on one of them */
function drawClub({ box, text, about, signs, off }, faint) {
  const [x, , w] = box;
  const centre = x + w / 2;
  const hover = !faint && !off && MouseIn(...box) && !CommonIsMobile;
  const warm = warmth(`club ${text}`, hover);
  const back = warmth(`club ${text} back`, faint);
  MainCanvas.save();
  MainCanvas.globalAlpha = 1 - 0.55 * back;
  const { wide } = fitText(MainCanvas, text, w - 60, LARGE, 300);
  const light = [centre - wide / 2 - 90, MIDDLE - 75, wide + 180, 150];
  drawLight(MainCanvas, ...light, undefined, warm);
  const list = off ? [['lock', MUTED]] : signs;
  list.forEach(([name, color], i) => {
    const at = centre + (i - (list.length - 1) / 2) * 44;
    drawIcon(MainCanvas, name, at, MIDDLE - 78, 40, color);
  });
  const large = { color: off ? FACES.off.ink : INK, limit: LARGE, weight: 300 };
  drawLabel(MainCanvas, text, centre, MIDDLE, w - 60, large);
  inLines(about ?? '').forEach((line, i) => {
    const small = { color: i || off ? MUTED : SOFT, limit: i ? 19 : 23, weight: 400 };
    drawLabel(MainCanvas, line, centre, MIDDLE + 66 + i * 32, w - 60, small);
  });
  MainCanvas.restore();
}

/** A text of the main hall, in the player's language. Nothing until it has been loaded. */
function fromHall(name) {
  const text = TextGetInScope('Screens/Room/MainHall/Text_MainHall.csv', name);
  return text.startsWith('MISSING') ? '' : text;
}
const isExit = ({ image }) => image === 'Icons/Exit.png';

export function drawLobby(draw) {
  const found = collect(draw, () => true);
  const clubs = readClubs(found);
  const isEnglish = TranslationLanguage === 'EN';
  // The evening is darkest where the words are.
  drawFall(MainCanvas, [0, 0, 2000, 440], 0, 440, 0.86, true);
  MainCanvas.fillStyle = 'rgba(9,11,20,0.86)';
  MainCanvas.fillRect(0, 440, 2000, 180);
  drawFall(MainCanvas, [0, 620, 2000, 380], 1000, 620, 0.86, true);
  drawFall(MainCanvas, [0, 0, 2000, 160], 160, 0, 0.7, true);
  addSurface(0, 0, 2000, 1000);

  const wide = (RIGHT - LEFT) / Math.max(1, clubs.length);
  const three = clubs.map((club, i) => ({
    ...club,
    text: shortName(club.label),
    box: [LEFT + i * wide, MIDDLE - 130, wide, 260],
  }));
  const isOn = (club) => !club.off && MouseIn(...club.box) && !CommonIsMobile;
  const chosen = three.find(isOn);
  for (const club of three) drawClub(club, !!chosen && chosen !== club);
  lobby.buttons = [...three];

  // The way back at the left, with the name of this page, and what is about you at the right.
  const small = found.button.filter(({ label }) => !label);
  const exit = small.find(isExit);
  if (exit) {
    const title = isEnglish ? 'Chat Rooms' : fromHall('ChatRooms');
    drawIcon(MainCanvas, 'arrow-left', 76, 67, 32, SOFT);
    const what = { text: title, size: 34, width: 700, weight: 300, key: 'club back' };
    const [, ...rest] = placeWord(112, 44, 46, what);
    lobby.buttons.push({ ...exit, box: [46, rest[0], rest[1] + 52, rest[2]] });
  }
  let right = 1940;
  for (const one of small.filter((button) => button !== exit)) {
    const [name, english] = WORDS[one.image] ?? [];
    const text = one.hint || (isEnglish && english) || (name && fromHall(name)) || '';
    const what = { text, image: one.image, size: 24, width: 420, color: SOFT, key: `club ${text}` };
    const width = fitText(MainCanvas, text, 380, 24).wide + 32;
    right -= width;
    lobby.buttons.push({ ...one, box: placeWord(right, 44, 46, what) });
    right -= 44;
  }
}

export const clickLobby = (click) => clickMoved(lobby.buttons, lobby.panel, click);
