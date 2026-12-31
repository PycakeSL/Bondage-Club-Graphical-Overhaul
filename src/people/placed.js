// Where the game puts each picture of somebody's clothes. Players can move, resize, turn and
// mirror what they wear. The graphics card does that in its own way, which differs from what
// DrawImageEx does with the same numbers, so we look at where the picture really went.
// Addons also give the picture of a character more room at the sides, and move everything
// to the middle of it. Then a hole is not where the numbers say, either.

/** How wide the game itself makes the picture of a character. */
export const USUAL_WIDTH = 500;

/**
 * Where a picture is worn, such as Cloth. The addresses are
 * Assets/Female3DCG/<group>/... or Assets/Female3DCG/Override/<body>/<group>/...
 * Addons may put the address of their own website in front.
 */
export const groupOf = (url) =>
  /(?:^|\/)Assets\/[^/]+\/(?:Override\/[^/]+\/)?([^/]+)\//.exec(url)?.[1] ?? '';

/**
 * Lets the game draw a picture, and says where on the character it went.
 * @param {() => unknown} draw
 * @returns {null | number[] | undefined} what `transform` needs to put a square of one by one
 *   there; null when the game drew nothing; undefined when the graphics card was not used
 */
export function watchPlace(draw) {
  const gl = GLDrawCanvas?.GL;
  if (!gl || gl.isContextLost()) {
    draw();
    return undefined;
  }
  let place = null;
  const { uniformMatrix4fv } = gl;
  gl.uniformMatrix4fv = function (where, turned, m) {
    // The card counts from the middle: -1 to 1, and upwards.
    const w = gl.canvas.width / 2,
      h = gl.canvas.height / 2;
    place = [m[0] * w, -m[1] * h, m[4] * w, -m[5] * h, (m[12] + 1) * w, (1 - m[13]) * h];
    return uniformMatrix4fv.apply(this, arguments);
  };
  try {
    draw();
  } finally {
    delete gl.uniformMatrix4fv;
  }
  return place;
}

/**
 * Lets the game cut a hole, and says where it went.
 * @param {() => unknown} cut
 * @returns {number[] | undefined} its left, top, width and height on the sheet of the graphics
 *   card; undefined when that was not used
 */
export function watchHole(cut) {
  const gl = GLDrawCanvas?.GL;
  if (!gl || gl.isContextLost()) {
    cut();
    return undefined;
  }
  let hole;
  const { scissor } = gl;
  gl.scissor = function (x, y, width, height) {
    hole = [x, gl.canvas.height - y - height, width, height]; // the card counts upwards
    return scissor.apply(this, arguments);
  };
  try {
    cut();
  } finally {
    delete gl.scissor;
  }
  return hole;
}

/**
 * The game's drawing functions, writing down what is drawn on the way.
 * @param {object[]} layers gets every picture, and every hole that is cut
 */
export function noting(layers, draw) {
  const image = (name) => (url, x, y, options) => {
    const place = watchPlace(() => draw[name](url, x, y, options));
    if (place !== null) layers.push({ url, x, y, options, place });
  };
  return {
    ...draw,
    drawImage: image('drawImage'),
    drawImageColorize: image('drawImageColorize'),
    clearRect: (...area) => {
      const hole = watchHole(() => draw.clearRect(...area));
      layers.push({ clear: hole ?? area });
    },
  };
}

/** What was drawn and where, to tell whether it is the same as the last time. */
export const listOf = (layers) =>
  layers.map((layer) => (layer.url ? `${layer.url} ${layer.place}` : layer.clear)).join();

/** Draws a picture of the clothes where the game has it, without its colour. */
export function drawPlaced(sheet, { image, x, y, options, place }, more) {
  const plain = { ...options, HexColor: undefined, ...more };
  if (!place) {
    DrawImageEx(image, sheet, x, y, plain);
    return;
  }
  const before = sheet.getTransform();
  sheet.transform(...place);
  sheet.scale(1 / image.width, 1 / image.height);
  sheet.translate(-x, -y); // the masks count from x and y
  DrawImageEx(image, sheet, x, y, { ...plain, Mirror: false, Invert: false, Rotation: 0 });
  sheet.setTransform(before);
}

/** The left, top, right and bottom of a placed picture. */
export function edgesOf({ image, x, y, options, place }) {
  if (!place) {
    if (options.Rotation) return [-Infinity, -Infinity, Infinity, Infinity];
    return [x, y, x + image.width, y + image.height];
  }
  const [a, b, c, d, e, f] = place;
  const across = [e, e + a, e + c, e + a + c],
    down = [f, f + b, f + d, f + b + d];
  return [Math.min(...across), Math.min(...down), Math.max(...across), Math.max(...down)];
}
