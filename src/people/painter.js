import { clamp, smooth } from '../core/maths.js';
import FRAGMENT from '../shaders/person.frag';
import VERTEX from '../shaders/person.vert';

// One WebGL canvas for everybody: it paints a character, and the result is copied out.
const canvas = document.createElement('canvas');
let gl = null,
  where = null,
  pictures = null;

/** Starts the graphics card part. Without it nobody is lit, and the rest still works. */
function start() {
  gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('BCG+: the lighting could not start.', gl.getProgramInfoLog(program));
    gl = null;
    return;
  }
  gl.useProgram(program);
  where = Object.fromEntries(
    [
      'px',
      'top',
      'bottom',
      'key',
      'toLight',
      'level',
      'power',
      'amount',
      'flip',
      'shine',
      'depth',
      'crisp',
      'blurred',
      'tex',
      'surface',
    ].map((n) => [n, gl.getUniformLocation(program, n)]),
  );
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  pictures = ['tex', 'surface'].map((name, unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.uniform1i(where[name], unit);
    return gl.TEXTURE0 + unit;
  });
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
}
export function startPainter() {
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    gl = null;
  });
  canvas.addEventListener('webglcontextrestored', start);
  start();
}

/**
 * Draws `source` into `target`: lit by `light`, with the `surface` of their clothes.
 * @param {{amount: number, shine: number, depth: number, crisp: number, zoom: number, flipped: boolean, inside: boolean}} how
 *   `inside` means in a box, where less light comes in, and from no clear side
 * @returns {boolean} whether it worked
 */
export function paint(
  source,
  target,
  surface,
  light,
  toLight,
  { amount, shine, depth, crisp, zoom, flipped, inside },
) {
  if (!gl || gl.isContextLost()) return false;
  const { width, height } = source;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  gl.viewport(0, 0, width, height);
  for (const [unit, picture] of [
    [pictures[0], source],
    [pictures[1], surface],
  ]) {
    if (!picture) continue;
    gl.activeTexture(unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  gl.uniform2f(where.px, 1 / width, 1 / height);
  gl.uniform3fv(where.top, light.top);
  gl.uniform3fv(where.bottom, light.bottom);
  gl.uniform3fv(where.key, light.key.colour);
  gl.uniform2fv(where.toLight, toLight);
  const level = 0.3 + 0.76 * smooth(0, 0.62, Math.sqrt(light.level));
  gl.uniform1f(where.level, level * (inside ? 0.8 : 1));
  gl.uniform1f(where.power, light.key.strength * (inside ? 0.6 : 1));
  gl.uniform1f(where.amount, amount);
  gl.uniform1f(where.flip, flipped ? 1 : 0);
  gl.uniform1f(where.shine, surface ? shine : 0);
  gl.uniform1f(where.depth, surface ? depth : 0);
  gl.uniform1f(where.crisp, crisp);
  // The smaller somebody is shown, the coarser the detail that has to stand out.
  gl.uniform1f(where.blurred, 1.2 + Math.log2(1 / clamp(zoom, 0.25, 1)));
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  target.width = width;
  target.height = height;
  target.getContext('2d').drawImage(canvas, 0, 0);
  return true;
}
