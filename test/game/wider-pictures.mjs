/**
 * Some addons give the picture of every character room on both sides: 1000 pixels instead of
 * 500, with the character in the middle. What they change in the game, file by file.
 */
const WIDER = {
  GLDraw: [
    [/GLDrawCanvas\.width = 1000;/, 'GLDrawCanvas.width = 2000;'],
    [/(GLDrawClearRect\([\w.]+, 0, 0, )1000,/g, '$12000,'],
    [/blinkOffset = 500;/, 'blinkOffset = 1000;'],
    [/(src, gl, x, y, opts|- y - h, w, h), (0|blinkOffset)\)/g, '$1, $2 + 250)'],
    [/(gl, Img, x, y), (0|blinkOffset),/g, '$1, $2 + 250,'],
  ],
  CommonDraw: [
    [/\.width = 500;/g, '.width = 1000;'],
    [/clearRect\(0, 0, 500,/g, 'clearRect(0, 0, 1000,'],
  ],
  Drawing: [
    [/TempCanvas\.canvas\.width = CanvasDrawWidth;/, 'TempCanvas.canvas.width = 1000;'],
    [/Width: 500 \* HeightRatio/, 'Width: 1000 * HeightRatio'],
    [/(DrawImageEx\(Canvas, destCanvas, X \+ )XOffset \*/, '$1(XOffset - 250 * HeightRatio) *'],
    [/(DrawCanvasSegment\(C\.Canvas, Left)/, '$1 + 250'],
  ],
};

/** The game's file as it is with such an addon. */
export function widen(path, body) {
  const [, file] = /^Scripts\/(\w+)\.js$/.exec(path) ?? [];
  if (!WIDER[file]) return body;
  let code = body.toString();
  for (const [from, to] of WIDER[file]) {
    const changed = code.replace(from, to);
    if (changed === code) throw new Error(`The game's ${file}.js is no longer like ${from}`);
    code = changed;
  }
  return Buffer.from(code);
}
