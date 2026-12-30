// What the player switched on. Kept in this browser only: nothing is sent to the
// game's server.

import { clamp } from './core/maths.js';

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
  ['reflect', 'Reflections in wet and polished floors'],
  ['shine', 'Shine on leather, latex and metal'],
  ['depth', 'Small shadows between clothes'],
  ['motion', 'Breathing, swaying and soft changes'],
  ['air', 'Lamp glow, dust, rain and snow'],
  ['soft', 'Slightly blurred background'],
  ['sharp', 'Sharper characters'],
];

/** Sliders on the settings page: what they set, from where to where, and what is usual. */
export const SLIDERS = [
  {
    name: 'breath',
    text: 'How deep people breathe',
    low: 0,
    high: 150,
    step: 5,
    usual: 60,
    unit: '%',
  },
  { name: 'pace', text: 'Breaths per minute', low: 3, high: 20, step: 1, usual: 9, unit: '' },
];

export const settings = { strength: 1 };
for (const { name, usual } of SLIDERS) settings[name] = usual;
for (const [name] of PARTS) settings[name] = true;
// Somebody who told their computer to avoid movement gets none until they ask for it.
settings.motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
try {
  const saved = JSON.parse(localStorage.getItem(STORE) ?? localStorage.getItem(OLD_STORE) ?? '{}');
  for (const [name] of PARTS) if (typeof saved[name] === 'boolean') settings[name] = saved[name];
  for (const { name, low, high } of SLIDERS)
    if (Number.isFinite(saved[name])) settings[name] = clamp(saved[name], low, high);
  if (STRENGTHS[saved.strength]) settings.strength = saved.strength;
} catch {
  /* unreadable settings: keep the defaults */
}
export const save = () => localStorage.setItem(STORE, JSON.stringify(settings));

/** The chosen strength as a number; 1 is normal. */
export const strength = () => STRENGTHS[settings.strength][1];
