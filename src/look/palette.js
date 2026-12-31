// The colours of the new look.

export const INK = '#EEF1FB';
/** Words that are there to be read, not to be pressed. */
export const SOFT = '#B3BCD6';
export const MUTED = '#8E98B8';
export const VIOLET = '#8B5CF6';
export const LIGHT_VIOLET = '#A78BFA';
export const PALE_VIOLET = '#C9BBFF';
export const TEAL = '#5EEAD4';

/** Colours that say something, by name. */
export const SIGNALS = {
  success: '#5EEAD4',
  amber: '#FCD34D',
  danger: '#FCA5A5',
  rose: '#F9A8D4',
};

export const LINE = 'rgba(238,241,251,0.16)';
/** The soft darkness behind hints, and behind words that lie on a picture. */
export const HINT = 'rgba(9,11,20,0.94)';
export const SEAT = 'rgba(9,11,20,0.66)';

/**
 * How something to press looks. It has no box: its words have a colour, and there can be
 * soft light behind it.
 * @typedef {{ ink: string, icon?: string, light?: string }} Face
 */

const violet = (a) => `rgba(139,92,246,${a})`;

/** @type {Record<string, Face>} */
export const FACES = {
  rest: { ink: INK },
  chosen: { ink: PALE_VIOLET, icon: PALE_VIOLET, light: violet(0.5) },
  off: { ink: 'rgba(142,152,184,0.62)', icon: 'rgba(142,152,184,0.5)' },
  /** A place to press on something that is drawn there already. */
  clear: { ink: INK },
};

/** The soft light under the mouse. */
export const GLOW = violet(0.66);

/** The face of a button in a colour of its own, such as red for "not now". */
export const tinted = ({ r, g, b }) => ({ ink: INK, light: `rgba(${r},${g},${b},0.42)` });
