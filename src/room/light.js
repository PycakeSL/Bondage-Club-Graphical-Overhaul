import { analyse } from './analyse.js';

/** Even light from above, for people who are in no room, and for rooms we cannot read. */
export const STUDIO = {
  id: 'studio',
  level: 0.2,
  top: [1, 1, 1],
  bottom: [1, 1, 1],
  key: { x: 0.35, y: 0.2, colour: [1, 1, 1], strength: 0.4 },
};
const rooms = new Map();
/** A tiny copy is enough to tell where the light comes from. */
const PROBE = { width: 48, height: 24 };
const probe = Object.assign(document.createElement('canvas'), PROBE).getContext('2d', {
  willReadFrequently: true,
});

/** The light of a room picture, or null while the picture is still loading. */
export function lightOf(url, image, filter) {
  const id = `${url}|${filter ?? ''}`;
  const known = rooms.get(id);
  if (known) return known;
  if (!image?.width) return null;
  let light;
  try {
    const { width, height } = probe.canvas;
    probe.clearRect(0, 0, width, height);
    probe.drawImage(image, 0, 0, width, height);
    if (filter) {
      probe.fillStyle = filter;
      probe.fillRect(0, 0, width, height);
    }
    light = { ...analyse(probe.getImageData(0, 0, width, height).data, width, height), id };
  } catch {
    // A picture from another website: the browser does not let us read it. Its
    // canvas is spoiled for reading from now on, so it needs a fresh one.
    probe.canvas.width = PROBE.width;
    light = STUDIO;
  }
  if (rooms.size > 60) rooms.clear();
  rooms.set(id, light);
  return light;
}
