// Animated clothes rebuild a character several times a second. Fresh canvases each
// time would fill the memory faster than the browser clears it, so they are reused.
const spare = [];
export function takeCanvas(width, height) {
  const canvas = spare.pop() ?? document.createElement('canvas');
  canvas.width = width; // also wipes it
  canvas.height = height;
  return canvas;
}
export function giveBack(canvas) {
  if (canvas && spare.length < 30 && !spare.includes(canvas)) spare.push(canvas);
}
