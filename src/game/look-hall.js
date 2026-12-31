// The main hall: a list of words at the right, and a few small ones at the bottom.
import { LEFT, planHall, sortHall } from '../look/hall-plan.js';
import { SOFT } from '../look/palette.js';
import { drawBar, drawLabel, drawNote } from '../look/parts.js';
import { drawFall, drawLine, drawShade } from '../look/soft.js';
import { addSurface } from '../look/surfaces.js';
import { clickMoved, collect } from './collect.js';
import { placeWord } from './words.js';

const FOOT = { x: 60, y: 928, high: 40, size: 22 };
const DARK = [1290, 1620];

const hall = { all: [], buttons: [], folders: [], open: 'Games', panel: [0, 0, 0, 0] };

/** All buttons, also those of other addons, the tip, and the lines at the bottom. */
const isWanted = (kind, { from: [, y] }) =>
  kind === 'button' || kind === 'note' || (kind !== 'image' && y > 880);

function drawList(sorted) {
  const { lines, line, side, bottom } = planHall(sorted, hall.open);
  drawFall(MainCanvas, [DARK[0], 0, 2000 - DARK[0], 1000], ...DARK, 0.9);
  addSurface(1480, 0, 520, 1000);
  if (line) drawLine(MainCanvas, LEFT, line, 300, 'rgba(238,241,251,0.3)');
  if (side) {
    MainCanvas.fillStyle = 'rgba(238,241,251,0.2)';
    MainCanvas.fillRect(side.x, side.from + 2, 1.5, side.to - side.from - 4);
  }
  hall.panel = [LEFT - 30, 20, 470, bottom];
  hall.folders = [];
  for (const {
    kind,
    x,
    y,
    high,
    text,
    icon,
    image,
    size,
    width,
    isOpen,
    off,
    hint,
    from,
  } of lines) {
    if (kind === 'folder') {
      const turn = isOpen ? 0 : -Math.PI / 2;
      const color = isOpen ? undefined : SOFT;
      const what = { text, icon: 'chevron-down', size, width, color, turn, key: `folder ${text}` };
      hall.folders.push({ text, box: placeWord(x, y, high, what) });
      continue;
    }
    const box = placeWord(x, y, high, { text, icon, image, size, width, off, key: `hall ${text}` });
    hall.buttons.push({ from, box });
    // The game names who made some of the places.
    if (hint?.startsWith(`${text} by `) && MouseIn(...box) && !CommonIsMobile)
      DrawHoverElements.push(() => DrawButtonHover(...box, hint));
  }
}

function drawFoot(foot, { text, bar, note }) {
  const { x, y, high, size } = FOOT;
  drawShade(MainCanvas, -260, 760, 1080, 500, 'rgba(9,11,20,0.78)', 240);
  addSurface(0, 820, 700, 180);
  if (note[0]) drawNote(MainCanvas, note[0].text, x, y - 16, 560, 26);
  const line = { color: SOFT, limit: size, align: 'left' };
  let at = x;
  if (text.length) at += drawLabel(MainCanvas, text[0].text, x, y + high / 2, 420, line) + 44;
  // A maid on her way has a bar next to her line.
  if (bar.length) drawBar(MainCanvas, at, y, 420, high, bar[0].value);
  for (const word of foot) {
    const box = placeWord(at, y, high, { ...word, size, width: 420, color: SOFT });
    hall.buttons.push({ from: word.from, box });
    at = box[0] + box[2] + 26;
  }
}

export function drawHall(draw) {
  const found = collect(draw, isWanted);
  const sorted = sortHall(found.button, TranslationLanguage === 'EN');
  hall.all = found.button;
  hall.buttons = [];
  drawList(sorted);
  drawFoot(sorted.foot, found);
}

export function clickHall(click) {
  const folder = hall.folders.find(({ box }) => MouseIn(...box));
  if (!folder) return clickMoved(hall.buttons, hall.panel, click, hall.all);
  hall.open = hall.open === folder.text ? null : folder.text;
}
