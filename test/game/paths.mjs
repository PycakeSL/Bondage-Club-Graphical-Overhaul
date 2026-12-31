import { fileURLToPath } from 'node:url';

const inProject = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

/** The plugin as people install it. */
export const PLUGIN = inProject('dist/bondage-club-graphical-overhaul.user.js');

/** Where `pnpm game` puts the copy of the game the tests play in. */
export const GAME = { game: inProject('.game/repo'), cache: inProject('.game/cache') };

/** Leaves the graphics card out, like a very weak computer. */
export const SLOW = !!process.env.SLOW;

/** Pictures of the last run, to judge by eye. */
export const PICTURES = inProject(SLOW ? '.game/pictures-slow' : '.game/pictures');
