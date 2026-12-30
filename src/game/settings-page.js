// The page in the game: Preferences, Extensions, BCG+.
import { drawAir } from '../room/air.js';
import { PARTS, STRENGTHS, save, settings } from '../settings.js';
import { frame } from './frame.js';

const EXIT = [1815, 75, 90, 90];
const checkbox = (i) => [150, 175 + i * 76, 64, 64];
const strengthButton = (i) => [350 + i * 220, 733, 200, 70];

/** The player in the main hall, with the settings as they are now. */
function drawPreview() {
  frame.preview = true;
  try {
    DrawRoomBackground('Backgrounds/MainHall.jpg', RectMakeRect(1190, 200, 540, 740));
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
  load() {},
  run() {
    const align = MainCanvas.textAlign;
    MainCanvas.textAlign = 'left';
    DrawText('- Bondage Club Graphics+ -', 150, 125, 'Black', 'Gray');
    PARTS.forEach(([name, text], i) => DrawCheckbox(...checkbox(i), text, settings[name]));
    DrawText('Strength', 150, 768, 'Black', 'Gray');
    DrawText('Only you see this. Blindfolds stay as dark as they were.', 150, 868, 'Black', 'Gray');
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
};
