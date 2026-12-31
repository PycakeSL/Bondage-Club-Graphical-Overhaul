/**
 * Runs inside the game's page and gives the tests their eyes there.
 * Two frames in one go: shadows use the places of the frame before.
 */
export function addHelpers() {
  const apart = ['look', 'plainWardrobe']; // these are not parts of the picture's light
  /** `on` is true for everything, false for nothing, or the names of the parts to switch on. */
  window.snap = (on) => {
    for (const C of Character) C.BlinkFactor = 1e12; // nobody blinks between two pictures
    if (window.BCGO)
      for (const name in BCGO.settings)
        if (typeof BCGO.settings[name] === 'boolean' && !apart.includes(name))
          BCGO.settings[name] = on === true || (on && on.includes(name));
    DrawProcess(CurrentTime);
    DrawProcess(CurrentTime);
    return MainCanvas.getImageData(0, 0, 2000, 1000);
  };
  /** The part of a character's picture that the game itself uses, also when it is wider. */
  window.partOf = (canvas, x, y, w, h) =>
    canvas.getContext('2d').getImageData(x + (Player.Canvas.width - 500) / 2, y, w, h).data;
  /** How many pixels differ, and between which columns and rows. */
  window.differ = (a, b, limit = 2) => {
    let count = 0,
      x0 = 2000,
      x1 = -1,
      y0 = 1000,
      y1 = -1;
    for (let i = 0; i < a.data.length; i += 4) {
      if (
        Math.abs(a.data[i] - b.data[i]) +
          Math.abs(a.data[i + 1] - b.data[i + 1]) +
          Math.abs(a.data[i + 2] - b.data[i + 2]) <=
        limit
      )
        continue;
      const x = (i / 4) % 2000,
        y = Math.floor(i / 8000);
      count++;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    return { count, x0, x1, y0, y1 };
  };
  window.picture = (...frames) => {
    const sheet = Object.assign(document.createElement('canvas'), {
      width: 1000 * frames.length,
      height: 1000,
    });
    frames.forEach((frame, i) => {
      const part = Object.assign(document.createElement('canvas'), { width: 1000, height: 1000 });
      part.getContext('2d').putImageData(frame, 0, 0);
      sheet.getContext('2d').drawImage(part, i * 1000, 0);
    });
    return sheet.toDataURL('image/jpeg', 0.9);
  };
}
