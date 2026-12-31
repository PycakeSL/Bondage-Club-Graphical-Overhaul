import { PAGES } from '../pages.mjs';
import { checkPages } from './look-pages.mjs';

export const name = 'look: preferences';
export const look = true;

const names = Object.keys(PAGES).filter((name) => name.startsWith('preferences'));
const half = Math.ceil(names.length / 2);

export const parts = {
  'first half': (tools) => checkPages(tools, names.slice(0, half)),
  'second half': (tools) => checkPages(tools, names.slice(half)),
};
