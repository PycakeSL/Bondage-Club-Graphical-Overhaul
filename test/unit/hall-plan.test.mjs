import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEFT, WIDE, planHall, sortHall } from '../../src/look/hall-plan.js';

const button = (picture, hint) => ({ image: `Icons/${picture}.png`, hint, label: '' });
/** Some of the buttons of the main hall, in the order in which the game draws them. */
const HALL = [
  button('Character', 'Your Profile'),
  button('Dress', 'Change Appearance'),
  button('Exit', 'Leave the Club'),
  button('Chat', 'Chat Rooms'),
  button('Poker', 'Bondage Poker'),
  button('Explore', 'Explore the Club'),
  button('Cage', 'Timer Cell and Prison'),
  button('ServiceBell', 'Ring for a maid'),
];
const texts = (words) => words.map(({ text }) => text);

test('the words that most people come for are first, the others are in folders', () => {
  const { first, foot, folders } = sortHall(HALL, true);
  assert.deepEqual(texts(first), ['Profile', 'Wardrobe', 'Chat Rooms', 'Exit']);
  assert.deepEqual(texts(foot), ['Call a maid']);
  assert.deepEqual(
    folders.map(({ name, words }) => [name, ...texts(words)]),
    [
      ['Games', 'Bondage Poker'],
      ['Adventures', 'Explore the Club'],
      ['Locked up', 'Prison'],
    ],
  );
});

test('other languages keep the words of the game', () => {
  const german = [button('Character', 'Dein Profil'), button('Dress', 'Aussehen ändern')];
  assert.deepEqual(texts(sortHall(german, false).first), ['Dein Profil', 'Aussehen ändern']);
});

test('no button is lost, also not those of other addons', () => {
  const added = [
    { image: 'https://example.com/x.png', hint: 'From an addon', label: '' },
    { image: '', hint: undefined, label: 'With words on it' },
    button('Chat', 'A second one with the same picture'),
  ];
  const { first, foot, folders } = sortHall([...HALL, ...added], true);
  const all = [...first, ...foot, ...folders.flatMap(({ words }) => words)];
  assert.equal(all.length, HALL.length + added.length);
  assert.deepEqual(
    texts(folders.at(-1).words),
    added.map(({ hint, label }) => hint ?? label),
  );
  assert.equal(folders.at(-1).name, 'Addons');
});

test('one line is under the other, and all fit on the screen', () => {
  const many = Array.from({ length: 24 }, (_, i) => ({ image: '', hint: `Addon ${i}` }));
  const hall = sortHall([...HALL, ...many], true);
  for (const open of [null, 'Games', 'Addons', 'gone by now']) {
    const { lines, bottom } = planHall(hall, open);
    assert.ok(bottom <= 1000, `${open}: ${bottom}`);
    lines.forEach(({ x, y, high, size, width }, i) => {
      const before = lines[i - 1];
      assert.ok(!before || y >= before.y + before.high - 0.01, `${open}, line ${i}`);
      assert.ok(size < high && x >= LEFT && x + width <= LEFT + WIDE);
    });
  }
  const words = ({ lines }) => lines.filter(({ kind }) => kind === 'child').length;
  assert.equal(words(planHall(hall, null)), 0);
  assert.equal(words(planHall(hall, 'Addons')), 24);
});
