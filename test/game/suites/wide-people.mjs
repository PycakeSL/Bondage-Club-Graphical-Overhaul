import { compareWide } from '../wide.mjs';

export const name = 'wide people';
export const atStart = true;
/** This compares the usual game with a wide one, so it starts with the usual one. */
export const usual = true;
export const games = 2;

const compare = (scenes) => (tools) => compareWide(tools, scenes);

export const parts = {
  standing: compare([
    { name: 'standing', room: { people: 3, background: 'RainyStreetNight' } },
    { name: 'shiny', room: { people: 3, background: 'MainHall', shiny: true }, roughly: true },
  ]),
  'in other places': compare([
    { name: 'lifted', room: { people: 1, background: 'MainHall' }, lifted: true },
    {
      name: 'upside down',
      room: { people: 2, background: 'Dungeon', poses: { 0: ['Suspension'], 1: ['Suspension'] } },
    },
  ]),
};
