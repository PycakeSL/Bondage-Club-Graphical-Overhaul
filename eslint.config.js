import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';

const readonly = (...names) => Object.fromEntries(names.map((name) => [name, 'readonly']));

const browser = readonly(
  'AudioContext',
  'CSS',
  'InputEvent',
  'Path2D',
  'atob',
  'clearTimeout',
  'console',
  'document',
  'localStorage',
  'matchMedia',
  'navigator',
  'performance',
  'setTimeout',
);
const node = readonly('Buffer', 'URL', 'console', 'process', 'setTimeout');

/** Everything of the game that the plugin uses. When the game changes, look here first. */
const game = readonly(
  // What is going on
  'BackgroundsList',
  'BackgroundsTagOutdoor',
  'ChatRoomCharacter',
  'ChatRoomCharacterViewCharacterCountTotal',
  'ChatRoomData',
  'ChatRoomMenuButtons',
  'ChatRoomTargetMemberNumber',
  'ChatSearchRoomGrid',
  'ChatSearchRoomHeader',
  'ChatSearchSearchMenu',
  'CommonIsMobile',
  'CurrentCharacter',
  'CurrentModule',
  'CurrentScreen',
  'CurrentScreenFunctions',
  'CurrentTime',
  'DialogMenuMode',
  'GLVersion',
  'InformationSheetReturnScreen',
  'InformationSheetSelection',
  'Player',
  'TimerRunInterval',
  // Questions
  'AssetGet',
  'CharacterGetCurrent',
  'CharacterGetDarkFactor',
  'CharacterNickname',
  'ChatRoomCharacterViewIsActive',
  'ChatRoomCharacterViewMoveTarget',
  'ChatRoomIsCustomized',
  'ChatRoomSep',
  'ChatRoomGetBackgroundURL',
  'ChatSearchGetRooms',
  'ChatSearchGetSpace',
  'ChatSearchGetSpaceName',
  'CommonGetFont',
  'CommonGetFontName',
  'CommonIsColor',
  'CommonPhotoMode',
  'DialogGetCharacterZone',
  'DrawGetCustomBackground',
  'DrawGetDarkFactor',
  'DrawingGetTextSize',
  'InventoryItemHasEffect',
  'MouseHovering',
  'MouseIn',
  'RectGetFrame',
  'TextGetInScope',
  'TranslationLanguage',
  // Drawing
  'CharacterAppearanceBuildCanvas',
  'CommonFontStacks',
  'DialogResize',
  'DrawButton',
  'DrawButtonHover',
  'DrawCharacter',
  'DrawGetImage',
  'DrawHoverElements',
  'DrawImageEx',
  'DrawImageResize',
  'DrawPreviewIcons',
  'DrawRoomBackground',
  'DrawText',
  'DrawingResizeMode',
  'ElementCreateRangeInput',
  'ElementPositionFixed',
  'ElementRemove',
  'ElementSetPosition',
  'ElementSetSize',
  'GLDrawCanvas',
  'MainCanvas',
  'RectFitIntoRect',
  'RectMakeRect',
  'TempCanvas',
  // The chat at the side
  'ChatRoomMapViewSetSplitPosition',
  'ChatSearchSetPageRelative',
  // Plugins
  'PreferenceRegisterExtensionSetting',
  'PreferenceSubscreenExtensionsExit',
  'bcModSdk',
);

/**
 * What the new look sets: where the chat begins, a fresh start, which people are in view, and
 * for the time of one click where the mouse is.
 */
const set = {
  ChatRoomCharacterDrawlist: 'writable',
  ChatRoomCharacterViewCharacterCount: 'writable',
  ChatRoomCharacterViewInitialize: 'writable',
  ChatRoomCharacterViewOffset: 'writable',
  ChatRoomMapViewSplitPosition: 'writable',
  MouseX: 'writable',
  MouseY: 'writable',
};

// Imports go one way: game -> look, people, room, sound -> core.
const never = (folders, message) => ({
  'no-restricted-imports': ['error', { patterns: [{ regex: `/(${folders})/`, message }] }],
});

export default defineConfig(
  globalIgnores(['dist', '.game']),
  js.configs.recommended,
  { rules: { eqeqeq: 'error', 'no-var': 'error', 'prefer-const': 'error' } },
  { files: ['src/**/*.js'], languageOptions: { globals: { ...browser, ...game, ...set } } },
  // These hooks carry the names of the game's functions, so they stand in front of them.
  { files: ['src/game/hooks.js'], rules: { 'no-redeclare': ['error', { builtinGlobals: false }] } },
  {
    files: ['src/core/**'],
    rules: never('game|look|people|room|sound', 'core knows nothing of the rest.'),
  },
  {
    files: ['src/room/**'],
    rules: never('game|look|people|sound', 'A room knows nothing of people.'),
  },
  {
    files: ['src/people/**'],
    rules: never('game|look|room|sound', 'People know nothing of rooms.'),
  },
  { files: ['src/sound/**'], rules: never('game|look|people|room', 'It only hears what to play.') },
  {
    files: ['src/look/**'],
    rules: never('game|people|room|sound', 'The look only draws what it is told.'),
  },
  { files: ['test/**/*.mjs', 'tools/**/*.mjs', '*.js'], languageOptions: { globals: node } },
  // Parts of these run inside the game's page, where everything of the game is at hand.
  {
    files: ['test/game/**/*.mjs', 'tools/{look,make-sounds,speed}.mjs'],
    rules: { 'no-undef': 'off' },
  },
);
