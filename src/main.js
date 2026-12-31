import { homepage, version } from '../package.json';
import { installHooks } from './game/hooks.js';
import { installLook } from './game/look.js';
import { silenceOldCopy } from './game/old-copy.js';
import { settingsPage } from './game/settings-page.js';
import { startPainter } from './people/painter.js';
import { surfaceOf } from './people/surface.js';
import { settings } from './settings.js';

function start() {
  startPainter();
  const mod = bcModSdk.registerMod({
    name: 'BCGO',
    fullName: 'Bondage Club Graphical Overhaul',
    version,
    repository: homepage,
  });
  installHooks(mod);
  installLook(mod);
  silenceOldCopy(mod);
  PreferenceRegisterExtensionSetting(settingsPage);
  // For the tests, and for looking at things in the browser's console.
  globalThis.BCGO = Object.freeze({ version, settings, surfaceOf });
}

// The addresses of the game also have pages without it. And somebody can have this plugin
// twice, once under its old name: then only the first copy starts.
const isGame = typeof bcModSdk !== 'undefined' && typeof DrawRoomBackground === 'function';
if (isGame && !globalThis.BCGO) start();
