// What the player switched on. Kept in this browser only: nothing is sent to the
// game's server.

const STORE = 'BCGPlus';
/** Where they were while the plugin was called BC Room Light. */
const OLD_STORE = 'BCRoomLight';

/** The names on the buttons, and how strong each one is. */
export const STRENGTHS = [
  ['Soft', 0.55],
  ['Normal', 1],
  ['Strong', 1.35],
];

/** Every part of the plugin, in the order of the settings page. */
export const PARTS = [
  ['light', 'Light characters like the room they are in'],
  ['shadows', 'Shadows on the floor'],
  ['shine', 'Shine on leather, latex and metal'],
  ['motion', 'Breathing, swaying and soft changes'],
  ['air', 'Lamp glow, dust, rain and snow'],
  ['soft', 'Slightly blurred background'],
  ['sharp', 'Sharper characters'],
];

export const settings = { strength: 1 };
for (const [name] of PARTS) settings[name] = true;
// Somebody who told their computer to avoid movement gets none until they ask for it.
settings.motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
try {
  const saved = JSON.parse(localStorage.getItem(STORE) ?? localStorage.getItem(OLD_STORE) ?? '{}');
  for (const [name] of PARTS) if (typeof saved[name] === 'boolean') settings[name] = saved[name];
  if (STRENGTHS[saved.strength]) settings.strength = saved.strength;
} catch {
  /* unreadable settings: keep the defaults */
}
export const save = () => localStorage.setItem(STORE, JSON.stringify(settings));

/** The chosen strength as a number; 1 is normal. */
export const strength = () => STRENGTHS[settings.strength][1];
