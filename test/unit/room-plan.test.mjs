import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AT_ONCE,
  PLATE_HEIGHT,
  WIDTH,
  moveRow,
  pageStart,
  pageWith,
  personAt,
  placeIn,
  plateTop,
  rowFor,
  turnPage,
} from '../../src/look/room-plan.js';

const placesFor = (count) => {
  const row = rowFor(count);
  return Array.from({ length: Math.min(count, AT_ONCE) }, (_, i) => placeIn(row, i));
};

test('people stand in one row beside the chat, on the floor, and next to each other', () => {
  for (let count = 1; count <= AT_ONCE; count++) {
    const places = placesFor(count);
    for (const { centre, zoom, floor } of places) {
      assert.ok(centre - 110 * zoom > 0 && centre + 110 * zoom < WIDTH, `${count} people`);
      assert.ok(floor === places[0].floor && floor > 850 && floor < 1000);
    }
    for (let i = 1; i < count; i++)
      assert.ok(places[i].centre - places[i - 1].centre >= 280, `${count} people`);
  }
});

test('with more people than fit, nobody becomes smaller', () => {
  for (const count of [6, 10, 20]) assert.deepEqual(rowFor(count), rowFor(AT_ONCE));
});

test('a name fits above every head, also when other addons draw signs there', () => {
  for (let count = 1; count <= AT_ONCE; count++)
    for (const place of placesFor(count)) {
      assert.ok(plateTop(place, true) >= 6);
      assert.ok(plateTop(place, false) + PLATE_HEIGHT < place.y + 120 * place.zoom);
    }
});

test('a click finds whoever is there, and nobody on the floor or beside them', () => {
  for (let count = 1; count <= AT_ONCE; count++) {
    const places = placesFor(count);
    places.forEach(({ centre, y, zoom }, i) =>
      assert.equal(personAt(places, centre, y + 230 * zoom), i, `${i} of ${count}`),
    );
    assert.equal(personAt(places, places[0].centre, 2), -1);
  }
  assert.equal(personAt(placesFor(1), 40, 500), -1);
});

test('people walk to a new place step by step, and arrive', () => {
  let row = rowFor(5);
  const goal = rowFor(2);
  row = moveRow(row, goal, 0.1);
  assert.ok(row.zoom > rowFor(5).zoom && row.zoom < goal.zoom);
  for (let i = 0; i < 200; i++) row = moveRow(row, goal, 0.1);
  assert.deepEqual(row, goal);
});

test('turning the pages brings everybody into view, both ways, and then starts again', () => {
  for (let total = AT_ONCE + 1; total <= 20; total++)
    for (const by of [1, -1]) {
      const seen = new Set();
      let start = 0;
      let turns = 0;
      do {
        assert.ok(start >= 0 && start + AT_ONCE <= total, `${start} of ${total}`);
        for (let i = 0; i < AT_ONCE; i++) seen.add(start + i);
        start = turnPage(start, total, by);
        turns++;
      } while (start !== 0 && turns < 50);
      assert.equal(seen.size, total);
      assert.equal(turns, Math.ceil(total / AT_ONCE), `${total} people, ${by}`);
    }
});

test('a page shows whoever it is for, and stays full when people leave', () => {
  for (let total = 1; total <= 20; total++)
    for (let who = 0; who < total; who++) {
      const start = pageWith(who, total);
      assert.ok(who >= start && who < start + AT_ONCE, `${who} of ${total}`);
    }
  assert.equal(pageStart(15, 12), 7);
  assert.equal(pageStart(5, 3), 0);
});
