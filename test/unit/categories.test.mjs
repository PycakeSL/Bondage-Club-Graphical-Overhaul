import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  OTHERS,
  USUAL,
  isUsual,
  matcher,
  plain,
  readCategories,
  sortRooms,
} from '../../src/look/categories.js';

const room = (text, more = {}) => ({
  text,
  facts: { text, friends: false, games: false, maps: false, full: false, ...more },
});
/** The category in which a room is listed. */
const home = (text, more, categories = USUAL) =>
  sortRooms([room(text, more)], categories).find(({ rooms }) => rooms.length).name;

test('all the ways to write that entering is consent end up in one category', () => {
  for (const text of [
    'Entry = Consent',
    'entry=consent',
    'ENTRY==CONSENT',
    'Entry is consent',
    'Entry: Consent',
    'Dark Alley . Entry -> consent, no whining',
    'Entering means consent!',
    'Entering implies consent',
    'Enter = Consent',
    'You join = you consent . join=consent',
    'Joining is consent',
    'Consent on entry',
    'Consent by entering',
    'Consent = Entry',
    'Éntry = Cönsent',
    'ｅｎｔｒｙ ＝ ｃｏｎｓｅｎｔ',
    'The Old Mill . Enter at your own risk',
    'Harbour 9 . at own risk!',
  ])
    assert.equal(home(text), 'Entry Consent', text);
});

test('usual rooms find their category', () => {
  for (const [text, name] of [
    ['AFK Corner', 'AFK'],
    ['afk-room', 'AFK'],
    ['Idlers . idle allowed', 'AFK'],
    ['Kidnappers Alley', 'Kidnap'],
    ['Midnight Taxi . A kidnapping, two seats left', 'Kidnap'],
    ['Club Card Table 3', 'Games'],
    ['Friday Quiz', 'Games'],
    ['Space Station RP', 'Roleplay'],
    ['Newbies welcome', 'New players'],
    ['Cozy Café', 'Chill'],
    ['Lantern Garden . Evening walk', OTHERS],
    ['', OTHERS],
  ])
    assert.equal(home(text), name, text);
});

test('what a room does not want is not what it is about', () => {
  assert.equal(home('Lantern Garden . No AFK please, no kidnapping'), OTHERS);
  assert.equal(home('Quiet talk . not RP'), OTHERS);
  assert.equal(home('Kidnap night . no afk'), 'Kidnap');
  assert.equal(home('No idle hands . afk'), 'AFK', 'the second word counts');
});

test('a short word is not found inside another one', () => {
  assert.equal(home('Maple Street'), OTHERS);
  assert.equal(home('3000 rpm'), OTHERS);
  assert.equal(home('Runaway train'), OTHERS);
  assert.equal(home('Maps and mazes'), 'Maps');
});

test('what the game says about a room counts, too', () => {
  assert.equal(home('Lantern Garden', { games: true }), 'Games');
  assert.equal(home('Lantern Garden', { maps: true }), 'Maps');
  assert.equal(home('Lantern Garden', { full: true }), 'Full');
  assert.equal(home('AFK Corner', { full: true }), 'Full', 'full rooms are all in one place');
  assert.equal(home('AFK Corner', { full: true, friends: true }), 'Friends here');
});

test('every room is listed once, and counted wherever it fits', () => {
  const rooms = [
    room('AFK Corner'),
    room('Kidnap . afk allowed'),
    room('Kidnap Poker', { full: true }),
    room('Nothing special'),
  ];
  const groups = sortRooms(rooms, USUAL);
  assert.equal(
    groups.reduce((sum, group) => sum + group.rooms.length, 0),
    rooms.length,
  );
  const count = (name) => {
    const group = groups.find((one) => one.name === name);
    return [group.rooms.length, group.all.length];
  };
  assert.deepEqual(count('AFK'), [2, 2]);
  assert.deepEqual(count('Kidnap'), [0, 2]);
  assert.deepEqual(count('Games'), [0, 1]);
  assert.deepEqual(count('Full'), [1, 1]);
  assert.deepEqual(count(OTHERS), [1, 1]);
});

test('a category of the player comes before the usual ones', () => {
  const own = [{ name: 'Tea', words: 'tea, Kuchen ; 猫, чай' }, ...USUAL];
  assert.equal(home('Winter Tea Party . afk ok', {}, own), 'Tea');
  assert.equal(home('Kaffee und KUCHEN', {}, own), 'Tea');
  assert.equal(home('小猫咖啡', {}, own), 'Tea', 'words without spaces between them');
  assert.equal(home('Горячий Чай', {}, own), 'Tea');
  assert.equal(home('Steam room', {}, own), OTHERS);
});

test('odd words neither match everything nor break anything', () => {
  for (const words of ['', ' , ,', '???', '= , -', '(', '.*', '\\', 'is'])
    assert.equal(matcher({ words })(room('Entry consent (tea)').facts), false, words);
  assert.equal(matcher({ words: 'c++' })(room('We write C').facts), true);
  assert.equal(plain('  Don’t   PANIC!! '), ' dont panic ');
});

test('saved categories come back, and broken ones do not', () => {
  assert.deepEqual(readCategories(JSON.parse(JSON.stringify(USUAL))), USUAL);
  assert.ok(isUsual(readCategories(USUAL)));
  assert.equal(readCategories(undefined), null);
  assert.equal(readCategories({ name: 'x' }), null);
  assert.deepEqual(readCategories([]), [], 'somebody may want none at all');
  assert.deepEqual(
    readCategories([
      null,
      5,
      { name: 'No words' },
      { name: '  ', words: 'tea' },
      { name: 'Empty', words: ' ' },
      { name: 'Tea', words: ' tea ', kind: 'constructor', extra: 1 },
      { name: 'Tea', words: 'twice' },
      { name: 'x'.repeat(99), words: 'y'.repeat(999) },
    ]),
    [
      { name: 'Tea', words: 'tea' },
      { name: 'x'.repeat(40), words: 'y'.repeat(400) },
    ],
  );
});
