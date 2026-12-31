import { compareWide } from '../wide.mjs';

export const name = 'wide people';
export const atStart = true;
/** This compares the usual game with a wide one, so it starts with the usual one. */
export const usual = true;

export const run = (tools) =>
  compareWide(tools, [
    { name: 'standing', room: { people: 3, background: 'RainyStreetNight' } },
    { name: 'shiny', room: { people: 3, background: 'MainHall', shiny: true }, roughly: true },
    { name: 'lifted', room: { people: 1, background: 'MainHall' }, lifted: true },
    {
      name: 'upside down',
      room: { people: 2, background: 'Dungeon', poses: { 0: ['Suspension'], 1: ['Suspension'] } },
    },
  ]);
