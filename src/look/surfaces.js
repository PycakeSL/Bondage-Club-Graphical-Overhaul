// What is dark on the game's picture in this frame. Text and icons that the game draws in
// black on top of it have to become light.

let surfaces = [];

export const clearSurfaces = () => {
  surfaces = [];
};

/** Something dark, or something light on top of it, was drawn here. */
export function addSurface(x, y, w, h, dark = true) {
  surfaces.push({ x, y, w, h, dark });
}

/** Whether the topmost thing at this place is dark, as far as we know. */
export function isOnDark(x, y) {
  for (let i = surfaces.length - 1; i >= 0; i--) {
    const s = surfaces[i];
    if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return s.dark;
  }
  return false;
}
