// Where the parts of the game's web pages go that have a new, smaller place. All others stay
// where the game puts them.

/** @type {Record<string, [x: number, y: number, w: number, h: number]>} by the part's id */
const PLACES = {
  // Looking for a room: one line to search with, and the rooms under it
  'chat-search-room-header': [0, 36, 2000, 62],
  'chat-search-search-menu': [460, 36, 1500, 122],
  'chat-search-room-grid': [420, 150, 1552, 822],
  'chat-search-room-page': [610, 290, 780, 420],
  'chat-search-filter-help-screen': [510, 220, 980, 560],
  'chat-search-filter-unhide-confirm': [560, 300, 880, 400],
  'information-sheet-screen': [0, 0, 2000, 1000],
  // Changing a room
  'chat-admin-screen': [390, 165, 1220, 670],
  'chatroom-admin-subscreen': [400, 180, 1200, 640],
  'chat-block-item-screen': [560, 270, 880, 460],
  // Choosing a title
  'title-subscreen': [400, 130, 1200, 740],
};

export const placeOf = (id) => PLACES[id];
