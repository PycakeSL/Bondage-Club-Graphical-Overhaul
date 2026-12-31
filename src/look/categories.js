// Rooms in categories, found by the words that people write in the name and the description of
// a room. The words below are only a start: players change them and add categories of their own.

/**
 * @typedef {{ name: string, words: string, kind?: 'friends' | 'games' | 'maps' | 'full' }} Category
 *   `words` have commas between them. `kind` is something the game itself says about a room.
 * @typedef {{ text: string, friends: boolean, games: boolean, maps: boolean, full: boolean }} Facts
 */

/** @type {readonly Category[]} */
export const USUAL = [
  { name: 'Friends here', kind: 'friends', words: '' },
  { name: 'AFK', words: 'afk, idle, brb, away from keyboard' },
  {
    name: 'Entry Consent',
    words:
      'entry = consent, entering = consent, enter = consent, join = consent, joining = consent, consent on entry, consent by entering, consent = entry, own risk',
  },
  { name: 'Kidnap', words: 'kidnap, abduct' },
  {
    name: 'Games',
    kind: 'games',
    words:
      'club card, cards, poker, larp, chess, quiz, bingo, board game, game night, truth or dare',
  },
  { name: 'Maps', kind: 'maps', words: 'map' },
  { name: 'Roleplay', words: 'rp, erp, roleplay, role play, story' },
  { name: 'New players', words: 'new player, newbie, newcomer, beginner, tutorial, questions' },
  { name: 'Chill', words: 'chill, hangout, hang out, relax, cafe, cozy, cosy, lounge' },
  { name: 'Full', kind: 'full', words: '' },
];
export const OTHERS = 'Everything else';

const KINDS = ['friends', 'games', 'maps', 'full'];
export const NAME_LENGTH = 40;
export const WORDS_LENGTH = 400;

const ACCENTS = /[\u0300-\u036f]/g;
/** Every letter of these is a word of its own, as there are no spaces between words. */
const WITHOUT_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
/** "Entry = Consent", "entry is consent" and "entry - consent" all say the same. */
const JOINTS = / (?:is|means|equals|implies)(?= )/g;

/** A text as words with one space around each, without capitals, accents and signs. */
export function plain(text) {
  const words = text
    .normalize('NFKD')
    .replace(ACCENTS, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(WITHOUT_SPACES, ' $& ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return ` ${words} `;
}
const joined = (text) => {
  const short = text.replace(JOINTS, '');
  return short.trim() ? short : text;
};

const DENIALS = / (?:no|not|non|without|anti)$/;

/**
 * Whether a word is in a text. It also finds longer words that begin with it, so that "kidnap"
 * finds "kidnappers". Very short ones have to be the whole word: "rp" is not in "rpm".
 */
function has(text, word) {
  const isShort = word.length <= 3;
  for (let at = text.indexOf(` ${word}`); at >= 0; at = text.indexOf(` ${word}`, at + 1)) {
    const after = text.slice(at + 1 + word.length);
    if (isShort && !/^s? /.test(after) && !/[^\p{ASCII}]/u.test(word)) continue;
    if (!DENIALS.test(text.slice(0, at))) return true; // "no AFK" is not a room for that
  }
  return false;
}

/** The words of a category, ready to be looked for. */
const wordsOf = (words) =>
  words
    .split(/[,;\n]/)
    .map((word) => joined(plain(word)).trim())
    .filter(Boolean);

/** @returns {(facts: Facts) => boolean} whether a room belongs to a category */
export function matcher({ kind, words }) {
  const wanted = wordsOf(words);
  return (facts) => {
    if (kind && facts[kind]) return true;
    if (!wanted.length) return false;
    const text = joined(plain(facts.text));
    return wanted.some((word) => has(text, word));
  };
}

/**
 * Puts each room into one category. Rooms with friends come first of all, full rooms go with
 * the other full ones, and every other room goes to the first category that fits.
 * @template {{ facts: Facts }} Room
 * @param {Room[]} rooms
 * @param {readonly Category[]} categories
 */
export function sortRooms(rooms, categories) {
  const groups = categories.map((category) => ({
    ...category,
    fits: matcher(category),
    /** Those that are listed here */
    rooms: [],
    /** All that would belong here, also those that are listed somewhere else */
    all: [],
  }));
  const others = { name: OTHERS, words: '', rooms: [], all: [] };
  const early = ['friends', 'full']
    .map((kind) => groups.find((group) => group.kind === kind))
    .filter(Boolean);
  for (const room of rooms) {
    const fitting = groups.filter(({ fits }) => fits(room.facts));
    for (const group of fitting) group.all.push(room);
    const home =
      early.find(({ kind }) => room.facts[kind]) ??
      fitting.find(({ kind }) => kind !== 'full') ??
      fitting[0] ??
      others;
    home.rooms.push(room);
    if (home === others) others.all.push(room);
  }
  return [...groups, others];
}

/** What was saved, as far as it can be used. Null when it is no list at all. */
export function readCategories(saved) {
  if (!Array.isArray(saved)) return null;
  const names = new Set();
  return saved.flatMap((one) => {
    if (typeof one?.name !== 'string' || typeof one.words !== 'string') return [];
    const name = one.name.trim().slice(0, NAME_LENGTH);
    const kind = KINDS.includes(one.kind) ? one.kind : undefined;
    const words = one.words.trim().slice(0, WORDS_LENGTH);
    if (!name || names.has(name) || (!kind && !words)) return [];
    names.add(name);
    return [kind ? { name, kind, words } : { name, words }];
  });
}

export const isUsual = (categories) => JSON.stringify(categories) === JSON.stringify(USUAL);
