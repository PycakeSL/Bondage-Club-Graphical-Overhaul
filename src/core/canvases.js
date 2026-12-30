// Animated clothes rebuild a character several times a second. Using the same canvases
// again saves the browser from making and cleaning up large new ones all the time.
const spare = [];

/** An empty canvas. One that already has the right size is by far the cheapest. */
export function takeCanvas(width, height) {
  const fits = spare.findIndex((canvas) => canvas.width === width && canvas.height === height);
  const canvas = fits < 0 ? spare.shift() : spare.splice(fits, 1)[0];
  // Setting the size empties it, also when it stays the same.
  return Object.assign(canvas ?? document.createElement('canvas'), { width, height });
}

export function giveBack(canvas) {
  if (canvas && spare.length < 30 && !spare.includes(canvas)) spare.push(canvas);
}
