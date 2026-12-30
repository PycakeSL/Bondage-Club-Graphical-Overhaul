import { homepage, version } from '../package.json';
import { installHooks } from './game/hooks.js';
import { settingsPage } from './game/settings-page.js';
import { startPainter } from './people/painter.js';
import { surfaceOf } from './people/surface.js';
import { settings } from './settings.js';

function start() {
  startPainter();
  installHooks(
    bcModSdk.registerMod({
      name: 'BCG+',
      fullName: 'Bondage Club Graphics+',
      version,
      repository: homepage,
    }),
  );
  PreferenceRegisterExtensionSetting(settingsPage);
  // For the tests, and for looking at things in the browser's console.
  globalThis.BCGPlus = Object.freeze({ version, settings, surfaceOf });
}

// The addresses of the game also have pages without it.
if (typeof bcModSdk !== 'undefined' && typeof DrawRoomBackground === 'function') start();
