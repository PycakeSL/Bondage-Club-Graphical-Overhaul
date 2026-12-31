// The page in the game: Preferences, Extensions, BCGO Settings.
import { CHOICES, LOOK, PARTS, SLIDERS, STRENGTHS, save, settings } from '../settings.js';
import { drawInFront, inBox } from './draw-room.js';
import { frame } from './frame.js';
import { fadeEdges } from './paper.js';

const EXIT = [1815, 75, 90, 90];
const PREVIEW = { x: 1190, y: 200, w: 540, h: 740 };
const SWITCHES = [LOOK, ...PARTS, ...CHOICES];
const checkbox = (i) => [150, 136 + i * 49, 42, 42];
const sliderY = (i) => 702 + i * 52;
const strengthButton = (i) => [600 + i * 170, 832, 150, 54];
const idOf = ({ name }) => `bcgo-${name}`;

function placeSliders() {
  SLIDERS.forEach((slider, i) => {
    ElementSetPosition(idOf(slider), 600, sliderY(i) - 12);
    ElementSetSize(idOf(slider), 360, 44);
  });
}

/** The player on a wet street, where every part has something to show. */
function drawPreview() {
  frame.preview = true;
  try {
    inBox(PREVIEW, () => {
      const { x, y, w, h } = PREVIEW;
      DrawRoomBackground('Backgrounds/RainyStreetNight.jpg', RectMakeRect(x, y, w, h));
      DrawCharacter(Player, x + 85, y + 5, 0.74, { drawName: false });
      drawInFront(frame.scene);
    });
  } finally {
    frame.preview = false;
    frame.scene = null;
  }
  if (settings.look) fadeEdges(PREVIEW);
}

export const settingsPage = {
  Identifier: 'BCGO',
  ButtonText: 'BCGO Settings',
  Image: 'Icons/Light.png',
  load() {
    for (const slider of SLIDERS) {
      const { name, low, high, step } = slider;
      const input = ElementCreateRangeInput(idOf(slider), settings[name], low, high, step);
      input.addEventListener('input', () => {
        settings[name] = Number(input.value);
        save();
      });
    }
    placeSliders();
  },
  resize: placeSliders,
  run() {
    const align = MainCanvas.textAlign;
    MainCanvas.textAlign = 'left';
    DrawText('- Bondage Club Graphical Overhaul -', 150, 105, 'Black', 'Gray');
    SWITCHES.forEach(([name, text], i) => {
      const [x, y, w, h] = checkbox(i);
      DrawText(text, x + 70, y + h / 2 + 1, 'Black', 'Gray');
      DrawButton(x, y, w, h, '', 'White', settings[name] ? 'Icons/Checked.png' : '');
    });
    SLIDERS.forEach(({ name, text, unit }, i) => {
      const idle = name !== 'volume' && !settings.motion;
      DrawText(text, 150, sliderY(i), idle ? 'Gray' : 'Black', 'Gray');
      DrawText(`${settings[name]}${unit}`, 985, sliderY(i), 'Black', 'Gray');
    });
    DrawText('Strength', 150, 860, 'Black', 'Gray');
    DrawText(
      'Only you see and hear this. Blindfolds hide as much as before.',
      150,
      928,
      'Black',
      'Gray',
    );
    MainCanvas.textAlign = 'center';
    STRENGTHS.forEach(([text], i) =>
      DrawButton(...strengthButton(i), text, i === settings.strength ? '#8FD0F0' : 'White'),
    );
    DrawButton(...EXIT, '', 'White', 'Icons/Exit.png');
    drawPreview();
    MainCanvas.textAlign = align;
  },
  click() {
    if (MouseIn(...EXIT)) {
      PreferenceSubscreenExtensionsExit();
      return;
    }
    SWITCHES.forEach(([name], i) => {
      if (MouseIn(...checkbox(i))) settings[name] = !settings[name];
    });
    STRENGTHS.forEach((_, i) => {
      if (MouseIn(...strengthButton(i))) settings.strength = i;
    });
    save();
  },
  exit() {
    save();
  },
  unload() {
    for (const slider of SLIDERS) ElementRemove(idOf(slider));
  },
};
