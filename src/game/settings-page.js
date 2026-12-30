// The page in the game: Preferences, Extensions, BCG+.
import { drawAir } from '../room/air.js';
import { PARTS, SLIDERS, STRENGTHS, save, settings } from '../settings.js';
import { frame } from './frame.js';

const EXIT = [1815, 75, 90, 90];
const checkbox = (i) => [150, 155 + i * 58, 48, 48];
const sliderY = (i) => 708 + i * 58;
const strengthButton = (i) => [600 + i * 170, 814, 150, 56];
const idOf = ({ name }) => `bcg-plus-${name}`;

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
    DrawRoomBackground('Backgrounds/RainyStreetNight.jpg', RectMakeRect(1190, 200, 540, 740));
    DrawCharacter(Player, 1275, 205, 0.74, { drawName: false });
    if (frame.scene?.lived) drawAir(frame.scene, true);
  } finally {
    frame.preview = false;
    frame.scene = null;
  }
}

export const settingsPage = {
  Identifier: 'BCGPlus',
  ButtonText: 'BCG+',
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
    DrawText('- Bondage Club Graphics+ -', 150, 115, 'Black', 'Gray');
    PARTS.forEach(([name, text], i) => {
      const [x, y, w, h] = checkbox(i);
      DrawText(text, x + 75, y + h / 2 + 1, 'Black', 'Gray');
      DrawButton(x, y, w, h, '', 'White', settings[name] ? 'Icons/Checked.png' : '');
    });
    SLIDERS.forEach(({ name, text, unit }, i) => {
      DrawText(text, 150, sliderY(i), settings.motion ? 'Black' : 'Gray', 'Gray');
      DrawText(`${settings[name]}${unit}`, 985, sliderY(i), 'Black', 'Gray');
    });
    DrawText('Strength', 150, 842, 'Black', 'Gray');
    DrawText('Only you see this. Blindfolds stay as dark as they were.', 150, 915, 'Black', 'Gray');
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
    PARTS.forEach(([name], i) => {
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
