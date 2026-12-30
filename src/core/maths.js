export const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
export const smooth = (low, high, v) => {
  const t = clamp((v - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
};
export const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
/** Screen brightness (0 to 255) as an amount of light. */
export const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);

/** What is behind the comma. */
export const part = (v) => v - Math.floor(v);
/** A number from 0 to 1 that looks random, but is always the same for the same `i`. */
export const chance = (i, salt) => part(Math.sin(i * 127.1 + salt * 311.7) * 43758.5453);
