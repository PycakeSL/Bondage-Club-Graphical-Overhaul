/**
 * The game's rooms whose floor mirrors people, judged by eye.
 * `shine` how clearly, from 0 to 1
 * `wet`   the picture ripples
 * `matte` where a carpet, a rug or a grating lies at the front edge: from and to, as parts of
 *         the picture's width
 */
export const FLOORS = {
  DystopianCity: { shine: 1, wet: true },
  RainyForestPathDay: { shine: 0.6, wet: true },
  RainyForstPathNight: { shine: 0.6, wet: true }, // the game spells it so
  RainyStreetDay: { shine: 1, wet: true },
  RainyStreetNight: { shine: 1, wet: true },

  AsylumEntrance: { shine: 0.6 },
  AsylumMeeting: { shine: 0.6 },
  BDSMRoomBlue: { shine: 0.4 },
  BDSMRoomPurple: { shine: 0.8 },
  Bedroom: { shine: 0.8 },
  Boudoir: { shine: 0.7, matte: [0.3, 0.5] },
  BoutiqueMain: { shine: 0.7 },
  CollegeCafeteria: { shine: 0.5 },
  EgyptianExhibit: { shine: 0.6 },
  Gymnasium: { shine: 0.8 },
  HotelBedroom3: { shine: 0.5 },
  HouseInterior1: { shine: 0.5 },
  Kitchen1: { shine: 0.7 },
  LatexRoom: { shine: 0.8 },
  MainHall: { shine: 0.7, matte: [0.385, 0.62] },
  MeetingRoom1: { shine: 0.7 },
  NightClub: { shine: 0.9 },
  Private: { shine: 0.8 },
  Restaurant1: { shine: 0.5 },
  SchoolHallway: { shine: 0.8 },
  SciFiCell: { shine: 0.8 },
  SciFiRed: { shine: 0.6, matte: [0.5, 0.75] },
  SlipperyClassroom: { shine: 1 },
  SpaceCaptainBedroom: { shine: 0.7 },
  ThroneRoom: { shine: 0.5, matte: [0.29, 0.51] },
  TiledBathroom: { shine: 0.5 },
};

/** The floor of a room picture, or null when it mirrors nobody. */
export function floorOf(url) {
  const name = /^Backgrounds\/(.+)\.jpg$/.exec(url)?.[1];
  return Object.hasOwn(FLOORS, name ?? '') ? FLOORS[name] : null;
}
