import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';

const readonly = (...names) => Object.fromEntries(names.map((name) => [name, 'readonly']));

const browser = readonly(
  'AudioContext',
  'atob',
  'clearTimeout',
  'console',
  'document',
  'localStorage',
  'matchMedia',
  'navigator',
  'setTimeout',
);
const node = readonly('Buffer', 'URL', 'console', 'process', 'setTimeout');

/** Everything of the game that the plugin uses. When the game changes, look here first. */
const game = readonly(
  // What is going on
  'BackgroundsList',
  'BackgroundsTagOutdoor',
  'ChatRoomData',
  'CurrentCharacter',
  'CurrentModule',
  'CurrentScreen',
  'CurrentTime',
  'DialogMenuMode',
  'GLVersion',
  'InformationSheetReturnScreen',
  'InformationSheetSelection',
  'Player',
  // Questions
  'AssetGet',
  'CharacterGetDarkFactor',
  'ChatRoomIsCustomized',
  'ChatRoomGetBackgroundURL',
  'CommonPhotoMode',
  'DrawGetCustomBackground',
  'DrawGetDarkFactor',
  'InventoryItemHasEffect',
  'MouseIn',
  // Drawing
  'CharacterAppearanceBuildCanvas',
  'DrawButton',
  'DrawCharacter',
  'DrawGetImage',
  'DrawImageEx',
  'DrawRoomBackground',
  'DrawText',
  'DrawingResizeMode',
  'ElementCreateRangeInput',
  'ElementRemove',
  'ElementSetPosition',
  'ElementSetSize',
  'GLDrawCanvas',
  'MainCanvas',
  'RectFitIntoRect',
  'RectMakeRect',
  'TempCanvas',
  // Plugins
  'PreferenceRegisterExtensionSetting',
  'PreferenceSubscreenExtensionsExit',
  'bcModSdk',
);

// Imports go one way: game -> people, room, sound -> core.
const never = (folders, message) => ({
  'no-restricted-imports': ['error', { patterns: [{ regex: `/(${folders})/`, message }] }],
});

export default defineConfig(
  globalIgnores(['dist', '.game']),
  js.configs.recommended,
  { rules: { eqeqeq: 'error', 'no-var': 'error', 'prefer-const': 'error' } },
  { files: ['src/**/*.js'], languageOptions: { globals: { ...browser, ...game } } },
  // These hooks carry the names of the game's functions, so they stand in front of them.
  { files: ['src/game/hooks.js'], rules: { 'no-redeclare': ['error', { builtinGlobals: false }] } },
  {
    files: ['src/core/**'],
    rules: never('game|people|room|sound', 'core knows nothing of the rest.'),
  },
  { files: ['src/room/**'], rules: never('game|people|sound', 'A room knows nothing of people.') },
  { files: ['src/people/**'], rules: never('game|room|sound', 'People know nothing of rooms.') },
  { files: ['src/sound/**'], rules: never('game|people|room', 'It only hears what to play.') },
  { files: ['test/**/*.mjs', 'tools/**/*.mjs', '*.js'], languageOptions: { globals: node } },
  // Parts of these run inside the game's page, where everything of the game is at hand.
  {
    files: ['test/game/**/*.mjs', 'tools/{look,make-sounds,speed}.mjs'],
    rules: { 'no-undef': 'off' },
  },
);
