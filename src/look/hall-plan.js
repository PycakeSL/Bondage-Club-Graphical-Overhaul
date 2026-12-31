// The main hall as a list of words. The nine that most people come for are always there, all
// others lie in folders, of which one is open at a time.

export const LEFT = 1560;
const TOP = 40;
/** How far a name may reach: to the edge of the picture, with some room left. */
export const WIDE = 400;

/** The game's picture for each button, our shorter name for it, and our icon. */
const FIRST = [
  ['Character', 'Profile', 'user'],
  ['Dress', 'Wardrobe', 'shirt'],
  ['Chat', 'Chat Rooms', 'message-dots'],
  ['Shop', 'Shop', 'shopping-bag'],
  ['Private', 'Private Room', 'bed'],
  ['Introduction', 'Introduction', 'info-circle'],
  ['Maid', 'Maid Quarters', 'brush'],
  ['Management', 'Club Management', 'crown'],
  ['Exit', 'Exit', 'door-exit'],
];
const FOLDERS = {
  Games: [
    ['ClubCard', 'Club Card Lounge', 'cards'],
    ['Poker', 'Bondage Poker', 'cards'],
    ['Battle', 'LARP Battles', 'swords'],
    ['Platform', 'Bondage Brawl', 'run'],
    ['Random', 'Gambling', 'dice-5'],
    ['Arcade', 'Arcade', 'device-gamepad-2'],
  ],
  Adventures: [
    ['Explore', null, 'search'], // has two names: before and after somebody was found
    ['Question', 'Look for Trouble', 'help-circle'],
    ['Kidnap', 'Kidnappers League', 'hand-stop'],
    ['Infiltration', 'Infiltration', 'spy'],
    ['MagicSchool', 'Magic School', 'wand'],
    ['MovieStudio', 'Movie Studio', 'movie'],
    ['College', 'Visit the College', 'school'],
  ],
  Places: [
    ['Crafting', 'Item Crafting', 'hammer'],
    ['Dojo', 'Shibari Dojo', 'torii'],
    ['Gavel', 'Slave Market', 'gavel'],
    ['Horse', 'Stable', 'horse'],
    ['Refreshsments', 'Cafe', 'coffee'],
    ['Diaper', 'The Nursery', 'home-heart'],
    ['Camera', 'Photographic', 'camera'],
    ['Magic', "Houdini's Theater", 'masks-theater'],
  ],
  'Locked up': [
    ['Cell', 'Timer Cell', 'hourglass'],
    ['Cage', 'Prison', 'prison'],
    ['Asylum', 'Asylum', 'building-hospital'],
  ],
};
const FOOT = [
  ['Changelog', 'What is new', 'news'],
  ['ServiceBell', 'Call a maid', 'bell-ringing'],
];
/** Whatever other addons add to the main hall. */
const OTHERS = 'Addons';

/**
 * Sorts the buttons that the game has drawn into the list.
 * @template {{ image?: string, hint?: string, label?: string }} Button
 * @param {Button[]} buttons
 * @param {boolean} isEnglish our shorter names are English only; other languages keep the game's
 */
export function sortHall(buttons, isEnglish) {
  const left = [...buttons];
  const take = (entries) =>
    entries.flatMap(([picture, name, icon]) => {
      const at = left.findIndex(({ image }) => image === `Icons/${picture}.png`);
      if (at < 0) return [];
      const [button] = left.splice(at, 1);
      return [{ ...button, icon, text: (isEnglish && name) || button.hint || button.label || '' }];
    });
  const first = take(FIRST);
  const foot = take(FOOT);
  const folders = Object.entries(FOLDERS).map(([name, entries]) => ({
    name,
    words: take(entries),
  }));
  const others = left.map((one) => ({ ...one, text: one.hint || one.label || '' }));
  folders.push({ name: OTHERS, words: others });
  return { first, foot, folders: folders.filter(({ words }) => words.length) };
}

const ROW = { word: 41, folder: 40, child: 35 };
const SIZE = { word: 25, folder: 24, child: 22 };
const INDENT = 34;
/** The list ends here, however much other addons add to a folder. */
const BOTTOM = 985;

/**
 * Where every line of the list goes, from top to bottom.
 * @param {ReturnType<typeof sortHall>} hall
 * @param {string | null} open the name of the folder that is open
 */
export function planHall({ first, folders }, open) {
  const lines = [];
  const others = TOP + first.length * ROW.word + 35 + folders.length * ROW.folder;
  const inside = folders.find(({ name }) => name === open)?.words.length ?? 0;
  const child = Math.min(ROW.child, (BOTTOM - others) / Math.max(1, inside));
  let y = TOP;
  const add = (kind, what) => {
    const x = LEFT + (kind === 'child' ? INDENT : 0);
    const high = kind === 'child' ? child : ROW[kind];
    const size = Math.min(SIZE[kind], high * 0.72);
    lines.push({ kind, x, y, high, size, width: WIDE - (x - LEFT), ...what });
    y += high;
  };
  for (const word of first) add('word', word);
  const line = y + 14;
  if (first.length && folders.length) y += 27;
  /** The thin line beside the open folder. */
  let side = null;
  for (const { name, words } of folders) {
    add('folder', { text: name, isOpen: name === open });
    if (name !== open) continue;
    side = { x: LEFT + 9, from: y, to: y + words.length * child };
    for (const word of words) add('child', word);
    y += 8;
  }
  return { lines, line: folders.length ? line : null, side, bottom: y };
}
