import { compareWide } from '../wide.mjs';

export const name = 'wide covered';
export const atStart = true;
/** This compares the usual game with a wide one, so it starts with the usual one. */
export const usual = true;
export const games = 2;

const compare = (scenes) => (tools) => compareWide(tools, scenes);

export const parts = {
  'in a crate': compare([
    { name: 'crate', room: { people: 1, background: 'BeachSunset' }, crate: true },
    {
      name: 'shiny in a crate',
      room: { people: 1, background: 'BeachSunset', shiny: true },
      crate: true,
      roughly: true,
    },
  ]),
  blindfolded: compare([
    { name: 'dark', room: { people: 1, background: 'MainHall' }, blindfold: 'PaddedBlindfold' },
  ]),
};
