// What the player switched on. Kept in this browser only: nothing is sent to the
// game's server.

import { clamp } from './core/maths.js';
import { readCategories } from './look/categories.js';

const STORE = 'BCGO';
const ROOMS_STORE = 'BCGORooms';
/** Where they were while the plugin was called Bondage Club Graphics+, and BC Room Light. */
const OLD_STORES = ['BCGPlus', 'BCRoomLight'];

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
  ['air', 'Lamp glow, dust, sand, rain and snow'],
  ['soft', 'Slightly blurred background'],
  ['sharp', 'Sharper characters'],
];

/** The new look of the game's screens. It is a part of its own: it works without the rest. */
export const LOOK = ['look', 'New look for all screens, with the chat at the side'];

/** Switches that are off until somebody wants them. */
export const CHOICES = [['plainWardrobe', 'No effects where clothes and colours are chosen']];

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
  {
    name: 'volume',
    text: 'Sound of rain and wind',
    low: 0,
    high: 100,
    step: 5,
    usual: 40,
    unit: '%',
  },
];

export const settings = { strength: 1 };
for (const { name, usual } of SLIDERS) settings[name] = usual;
for (const [name] of [...PARTS, LOOK]) settings[name] = true;
for (const [name] of CHOICES) settings[name] = false;
// Somebody who told their computer to avoid movement gets none until they ask for it.
settings.motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
try {
  const saved = JSON.parse(
    [STORE, ...OLD_STORES].map((name) => localStorage.getItem(name)).find(Boolean) ?? '{}',
  );
  for (const [name] of [...PARTS, LOOK, ...CHOICES])
    if (typeof saved[name] === 'boolean') settings[name] = saved[name];
  for (const { name, low, high } of SLIDERS)
    if (Number.isFinite(saved[name])) settings[name] = clamp(saved[name], low, high);
  if (STRENGTHS[saved.strength]) settings.strength = saved.strength;
} catch {
  /* unreadable settings: keep the defaults */
}
export const save = () => localStorage.setItem(STORE, JSON.stringify(settings));

/**
 * How rooms are listed: the player's own categories, or null as long as they are the usual ones,
 * and the names of those that are folded.
 */
export const roomList = { categories: null, shut: ['Full'] };
try {
  const saved = JSON.parse(localStorage.getItem(ROOMS_STORE) ?? '{}');
  roomList.categories = readCategories(saved.categories);
  if (Array.isArray(saved.shut))
    roomList.shut = saved.shut.filter((name) => typeof name === 'string').slice(0, 200);
} catch {
  /* unreadable: the usual categories */
}
export const saveRoomList = () => localStorage.setItem(ROOMS_STORE, JSON.stringify(roomList));

/** The chosen strength as a number; 1 is normal. */
export const strength = () => STRENGTHS[settings.strength][1];
