import { enterRoom, settle } from '../game.mjs';
import { openPage } from '../pages.mjs';

export const name = 'look: room picker';
export const look = true;

const USUAL = [
  ...['Friends here', 'AFK', 'Entry Consent', 'Kidnap', 'Games', 'Maps', 'Roleplay'],
  ...['New players', 'Chill', 'Full'],
];

/** Runs inside the game's page: what the picker shows, and what is sent to the server. */
function addReaders() {
  window.sent = [];
  const { ServerSend } = window;
  window.ServerSend = (what, data) => {
    sent.push(`${what} ${data?.Name ?? data?.Query ?? ''}`.trim());
    // The test stays where it is, whatever room is clicked.
    return what === 'ChatRoomJoin' ? undefined : ServerSend(what, data);
  };
  window.readPicker = () => {
    const at = (selector) => [...document.querySelectorAll(selector)];
    const names = (inside) =>
      [...inside.querySelectorAll('.chat-search-room-name')].map((one) => one.textContent);
    return {
      list: at('#bcgo-picker .bcgo-line').map((line) => [
        line.querySelector('.bcgo-word').textContent,
        Number(line.querySelector('.bcgo-number').textContent),
      ]),
      groups: at('#chat-search-room-grid section').map((group) => ({
        name: group.querySelector('.bcgo-fold').textContent,
        count: Number(group.querySelector('.bcgo-number').textContent),
        rooms: names(group),
        isShut: group.lastElementChild.hidden,
      })),
      sent: sent.splice(0),
    };
  };
}

async function start({ page, install }, more) {
  await install();
  await enterRoom(page, { people: 1 });
  if (more) await page.evaluate(more);
  await openPage(page, 'looking for a room');
  await page.evaluate(addReaders);
  const read = () => page.evaluate(() => readPicker());
  const line = (name) =>
    page.locator('#bcgo-picker .bcgo-line').filter({ has: page.getByText(name, { exact: true }) });
  return {
    read,
    line,
    pick: async (name) => {
      await line(name).locator('.bcgo-word').first().click();
      return read();
    },
    button: (name) => page.locator('#bcgo-picker').getByText(name, { exact: true }),
    names: async () => (await read()).groups.flatMap(({ rooms }) => rooms),
    saved: () => page.evaluate(() => JSON.parse(localStorage.getItem('BCGORooms') ?? 'null')),
  };
}

async function lookAtList(tools) {
  const { page, check, pictures } = tools;
  const { read, pick, line, names, saved } = await start(tools);
  const all = await read();
  const listed = all.groups.flatMap(({ rooms }) => rooms);
  check(
    'every room is in the list once, under a category',
    listed.length === 40 && new Set(listed).size === 40,
    JSON.stringify(all.groups),
  );
  check(
    'the usual categories are there, with how many rooms are in them',
    all.list.map(([name]) => name).join() === ['All rooms', ...USUAL, 'Everything else'].join() &&
      all.list[0][1] === 40 &&
      all.groups.every(({ count, rooms }) => count === rooms.length),
    JSON.stringify(all.list),
  );
  const wrong = [];
  for (const [name, count] of all.list.slice(1)) {
    const { groups } = await pick(name);
    const shown = groups.flatMap(({ rooms }) => rooms).length;
    if (shown !== count || (count && groups[0].name !== name)) wrong.push([name, count, groups]);
  }
  check('a click on a category shows just its rooms', !wrong.length, JSON.stringify(wrong));
  await pick('All rooms');

  const rows = await page.evaluate(() => {
    const inside = (a, b) =>
      a.x >= b.x - 1 && a.right <= b.right + 1 && a.y >= b.y - 1 && a.bottom <= b.bottom + 1;
    return [...document.querySelectorAll('.chat-search-room')]
      .filter((row) => row.checkVisibility())
      .map((row) => {
        const box = row.getBoundingClientRect();
        const list = ['name', 'members', 'icons', 'page-button', 'creator', 'description']
          .map((part) => [
            part,
            row.querySelector(`.chat-search-room-${part}`)?.getBoundingClientRect(),
          ])
          .filter(([, at]) => at?.width);
        const over = list.flatMap(([a, p], i) =>
          list
            .slice(i + 1)
            .filter(
              ([, q]) =>
                p.x < q.right - 1 && q.x < p.right - 1 && p.y < q.bottom - 1 && q.y < p.bottom - 1,
            )
            .map(([b]) => `${a} over ${b}`),
        );
        const [, name] = list[0];
        return {
          name: row.querySelector('.chat-search-room-name').textContent,
          out: list.filter(([, at]) => !inside(at, box)).map(([part]) => part),
          over,
          size: [name.width, name.height].map(Math.round),
          top: Math.round(box.y),
        };
      });
  });
  check(
    'each room has a line of its own, and nothing in it lies over something else',
    rows.length > 30 &&
      new Set(rows.map(({ top }) => top)).size === rows.length &&
      rows.every(({ out, over, size: [w, h] }) => !out.length && !over.length && w > 60 && h > 14),
    JSON.stringify(rows.filter(({ out, over }) => out.length || over.length)),
  );

  // Folding a heading, which stays so the next time
  const heading = (name) =>
    page.locator('#chat-search-room-grid .bcgo-fold').getByText(name, { exact: true });
  const isShut = async (name) => (await read()).groups.find((group) => group.name === name).isShut;
  const folds = [await isShut('Full'), await isShut('Games')];
  await heading('Games').click();
  folds.push(await isShut('Games'));
  await openPage(page, 'main hall');
  await openPage(page, 'looking for a room');
  folds.push(await isShut('Games'));
  await heading('Games').click();
  folds.push(await isShut('Games'));
  check(
    'headings fold their rooms away, and remember it; full rooms are folded from the start',
    folds.join() === 'true,false,true,true,false' && (await saved()).shut.join() === 'Full',
    folds.join(),
  );

  // Clicks reach the room of that line, wherever the categories have put it.
  await page.evaluate(() => sent.splice(0));
  const reached = [];
  for (const name of ['Winter Tea Party', 'Music Lounge 15', 'Lantern Garden 27']) {
    await page.evaluate(() => (ChatSearchLastQueryJoin = ''));
    const row = page
      .locator('.chat-search-room')
      .filter({ has: page.getByText(name, { exact: true }) });
    await row.scrollIntoViewIfNeeded();
    await row.locator('.chat-search-room-name').click({ force: true });
    reached.push([name, (await read()).sent.join()]);
  }
  check(
    'a click on a room goes there',
    reached.every(([name, did]) => did === `ChatRoomJoin ${name}`),
    JSON.stringify(reached),
  );
  const more = page.locator('.chat-search-room').first();
  await more.scrollIntoViewIfNeeded();
  await more.hover();
  await more.locator('.chat-search-room-page-button').click();
  const about = await page.evaluate(() => [
    document.querySelector('.chat-search-room-page-title').textContent,
    document.querySelector('.chat-search-room-name').textContent,
  ]);
  check(
    'the sign at the end of a line tells more about that room',
    about[0] === about[1],
    about.join(),
  );
  await page.locator('#chat-search-room-page-exit').click();
  check('that page closes again', !(await page.locator('#chat-search-room-page').isVisible()));

  // The list stays where it is when the rooms are listed anew.
  await page.evaluate(() => (ChatSearchRoomGrid.scrollTop = 300));
  await page.evaluate(() => ChatSearchResultResponse(window.fakeRooms.slice(1)));
  const after = await page.evaluate(() => Math.round(ChatSearchRoomGrid.scrollTop));
  check('new rooms leave the list where it was', after === 300, String(after));
  await page.evaluate(() => ChatSearchResultResponse([]));
  const empty = await page.locator('#chat-search-room-grid').textContent();
  check(
    'it can be empty',
    empty === 'There is no room here now.' && !(await names()).length,
    empty,
  );
  check('an empty category can be opened, too', !(await pick('AFK')).groups.length);
  await pick('All rooms');

  // More rooms than there ever are, on a slow computer
  const took = await page.evaluate(() => {
    const many = Array.from({ length: 600 }, (_, i) => ({
      ...window.fakeRooms[i % 40],
      Name: `${window.fakeRooms[i % 40].Name} no ${i}`,
    }));
    const from = performance.now();
    ChatSearchResultResponse(many);
    document.body.getBoundingClientRect();
    return Math.round(performance.now() - from);
  });
  const many = (await read()).list[0][1];
  check('six hundred rooms are listed quickly', many === 600 && took < 1500, `${took} ms`);

  // Windows of other shapes
  const shapes = [];
  for (const [width, height] of [
    [1000, 900],
    [1900, 700],
    [900, 450],
  ]) {
    await page.setViewportSize({ width, height });
    await openPage(page, 'looking for a room');
    shapes.push(
      await page.evaluate(() => {
        const box = (selector) => document.querySelector(selector).getBoundingClientRect();
        const [canvas, header, grid, nav] = [
          ...['#MainCanvas', '#chat-search-room-header', '#chat-search-room-grid'],
          '#bcgo-picker nav',
        ].map(box);
        const cut = [...document.querySelectorAll('.chat-search-room-name')].filter(
          (one) =>
            one.checkVisibility() &&
            one.getBoundingClientRect().bottom >
              one.closest('.chat-search-room').getBoundingClientRect().bottom + 1,
        );
        return [
          header.bottom <= grid.y,
          nav.right <= grid.x + 1,
          grid.right <= canvas.right + 1,
          grid.bottom <= canvas.bottom + 1,
          nav.bottom <= canvas.bottom,
          header.y >= canvas.y - 1,
          !cut.length,
        ].join();
      }),
    );
  }
  await page.setViewportSize({ width: 1600, height: 800 });
  check(
    'it fits into windows of other shapes',
    shapes.every((shape) => !shape.includes('false')),
    JSON.stringify(shapes),
  );
  await openPage(page, 'looking for a room');
  await line('AFK').hover();
  await page.screenshot({ path: `${pictures}/picker.jpg`, quality: 85 });
}

async function changeCategories(tools) {
  const { page, check } = tools;
  const { read, pick, line, button, names, saved } = await start(tools);
  const field = (name) => page.locator(`#bcgo-picker input[name=${name}]`);
  const labels = async () => (await read()).list.map(([name]) => name);

  await button('New category').click();
  const typed = await page.evaluate(() => document.activeElement.name);
  await page.keyboard.type('Gardens <b>&');
  await field('words').click();
  await page.keyboard.type('lantern garden, stargazers');
  const fits = await page.locator('#bcgo-picker output').textContent();
  await page.keyboard.press('Enter');
  const made = await read();
  check(
    'a category of your own: it counts while you write, and is first in the list',
    typed === 'name' &&
      fits === '10 rooms fit' &&
      made.list[1].join() === 'Gardens <b>&,10' &&
      made.groups.length === 1 &&
      made.groups[0].rooms.every((name) => /^(Lantern Garden|Stargazers)/.test(name)),
    JSON.stringify([typed, fits, made.list]),
  );
  check('writing it down sends nothing to the server', !made.sent.length, made.sent.join());

  // It is still there after leaving, and in another room picker.
  await openPage(page, 'main hall');
  await openPage(page, 'looking for a room');
  const [, mine] = (await read()).list;
  check('your own category stays', mine.join() === 'Gardens <b>&,10', mine.join());

  const pencil = async (name) => {
    await line(name).hover();
    await line(name).locator('.bcgo-pencil').click();
  };
  await pencil('Gardens <b>&');
  await field('name').fill('Outside');
  await field('words').fill('lantern');
  await button('Save').click();
  const changed = (await read()).list[1].join();
  await pencil('AFK');
  await button('Delete').click();
  const left = await labels();
  check(
    'categories can be changed and deleted, also the usual ones',
    changed === 'Outside,5' && !left.includes('AFK') && left.length === USUAL.length + 2,
    JSON.stringify([changed, left]),
  );

  // Changing your mind, and mistakes
  await button('New category').click();
  await field('name').fill('Never');
  await page.keyboard.press('Escape');
  const escaped = [await page.locator('#bcgo-picker form').isVisible(), (await labels()).join()];
  await button('New category').click();
  await field('name').fill('No words');
  await page.keyboard.press('Enter');
  escaped.push((await labels()).join());
  await page.locator('#bcgo-picker .bcgo-close').click();
  check(
    'a category without words is not kept, and one can stop in the middle',
    escaped.join('|') === ['false', left.join(), left.join()].join('|') &&
      (await page.evaluate(() => CurrentScreen)) === 'ChatSearch',
    escaped.join('|'),
  );
  await button('New category').click();
  await field('name').fill('Outside');
  await field('words').fill('music');
  await page.keyboard.press('Enter');
  const twice = (await labels()).filter((name) => name === 'Outside').length;
  check('two categories never have the same name', twice === 1, String(twice));

  await button('The usual ones').click();
  const back = await labels();
  check(
    'the usual categories can be brought back',
    back.slice(1, -1).join() === USUAL.join() &&
      (await saved()).categories === null &&
      !(await button('The usual ones').count()),
    back.join(),
  );

  // Whatever is in the browser's memory, the picker opens.
  const broken = [];
  for (const text of ['{', '[]', '{"categories":[{"name":5},null,{"name":"Ok","words":"tea"}]}']) {
    await page.evaluate((text) => localStorage.setItem('BCGORooms', text), text);
    broken.push(await page.evaluate(() => typeof BCGO));
  }
  check(
    'broken memory is no problem',
    broken.every((one) => one === 'object'),
  );
  check('all rooms are still there', (await names()).length === 40);
  await pick('All rooms');
}

async function searchAndHide(tools) {
  const { page, check, pictures } = tools;
  const { read, names } = await start(tools);
  const searchButton = page.locator('#chat-search-room-search-button');
  const isWaiting = () => page.evaluate(() => ChatSearchRoomHeader.hasAttribute('data-bcgo-wait'));

  await page.locator('#InputSearch').click();
  await page.keyboard.type('garden');
  const narrowed = await names();
  const quiet = (await read()).sent;
  await searchButton.click();
  await page.waitForTimeout(150);
  const asked = (await read()).sent;
  check(
    'typing narrows the list at once, and only the search button asks the server',
    narrowed.length === 5 && !quiet.length && asked.join() === 'ChatRoomSearch GARDEN',
    JSON.stringify([narrowed, quiet, asked]),
  );
  await page.locator('#InputSearch').fill('no such words');
  const none = await page.locator('#chat-search-room-grid').textContent();
  await page.locator('#InputSearch').fill('');
  check(
    'it says when no room has these words',
    none === 'No room in this list has these words.' && (await names()).length === 40,
    none,
  );

  const full = await page.evaluate(() => Player.ChatSearchSettings.FullRooms);
  const waits = [await isWaiting()];
  await page.locator('#chat-search-search-menu-full-rooms-input').click();
  waits.push(await isWaiting());
  const turned = (await page.evaluate(() => Player.ChatSearchSettings.FullRooms)) !== full;
  await page.screenshot({ path: `${pictures}/picker-wait.jpg`, quality: 85 });
  await searchButton.click();
  await page.waitForTimeout(150);
  waits.push(await isWaiting());
  check(
    'after a change of the search, the search button lights up until it is pressed',
    waits.join() === 'false,true,false' && turned,
    waits.join(),
  );
  const open = page.locator('#chat-search-room-open-search-menu');
  const extra = page.locator('#chat-search-search-menu-search-description');
  const seen = [await extra.isVisible()];
  await open.click();
  seen.push(await extra.isVisible());
  await page.screenshot({ path: `${pictures}/picker-more.jpg`, quality: 85 });
  await open.click();
  seen.push(await extra.isVisible());
  check('more about the search is one click away', seen.join() === 'false,true,false', seen.join());

  await openPage(page, 'hiding rooms');
  const modes = await page.evaluate(async () => {
    const wait = () => new Promise((then) => setTimeout(then, 60));
    const seen = () => ({
      menu: document.getElementById('chat-search-search-menu').checkVisibility(),
      help: document.getElementById('chat-search-room-help-button').checkVisibility(),
      rooms: document.querySelectorAll('.chat-search-room').length,
      marked: document.querySelectorAll('.chat-search-room [data-temporary-hidden=true]').length,
      active: ChatSearchShowHiddenRoomsActive,
    });
    const all = [seen()];
    document.querySelector('.chat-search-room-join-button').click();
    await wait();
    all.push(seen());
    document.getElementById('chat-search-room-show-hidden-rooms-button').click();
    await wait();
    DrawProcess(CurrentTime);
    all.push(seen());
    document.getElementById('chat-search-room-show-hidden-rooms-button').click();
    await wait();
    document.getElementById('chat-search-hide-rooms').click();
    await wait();
    all.push(seen());
    return all;
  });
  check(
    'rooms can be hidden, found again, and the search comes back',
    modes[0].help &&
      !modes[0].menu &&
      modes[0].rooms === 40 &&
      !modes[0].marked &&
      modes[1].marked === 1 &&
      modes[2].active &&
      modes[2].rooms === 1 &&
      !modes[3].active &&
      modes[3].rooms === 39 &&
      modes[3].menu &&
      !modes[3].help,
    JSON.stringify(modes),
  );
}

/** Blindfolded people can have names garbled. The categories must not tell what they say. */
async function lookBlind(tools) {
  const { page, check } = tools;
  const { read, names } = await start(tools);
  const clear = await read();
  await page.evaluate(() => {
    Player.ImmersionSettings.ChatRoomMuffle = true;
    InventoryWear(Player, 'PaddedBlindfold', 'ItemHead');
    CharacterRefresh(Player, false, false);
  });
  await settle(page);
  await openPage(page, 'looking for a room');
  const garbled = await read();
  const count = ({ list }, name) => list.find(([one]) => one === name)[1];
  await page.locator('#InputSearch').fill('garden');
  const typed = (await names()).length;
  const written = await page.evaluate(
    () => document.getElementById('chat-search-room-grid').innerHTML,
  );
  check(
    'garbled names stay garbled: no category, and no typing, tells what they say',
    count(clear, 'New players') > 0 &&
      count(garbled, 'New players') === 0 &&
      typed === 40 &&
      !/garden|library|tea party/i.test(written),
    JSON.stringify([clear.list, garbled.list, typed]),
  );
}

async function switchOff(tools) {
  const { page, check } = tools;
  await start(tools);
  const read = () =>
    page.evaluate(() => {
      const plain = (element) =>
        element.outerHTML.replace(/\b(id|for|aria-[a-z]+)="[^"]*"/g, '').replace(/\s+/g, ' ');
      return ['header', 'grid']
        .map((part) => plain(document.getElementById(`chat-search-room-${part}`)))
        .concat(plain(ChatSearchSearchMenu));
    });
  const switchLook = async (on) => {
    await page.evaluate((on) => {
      BCGO.settings.look = on;
      DrawProcess(CurrentTime);
    }, on);
    await page.waitForTimeout(150);
  };
  await switchLook(false);
  await openPage(page, 'looking for a room'); // as if the look had never been on
  const own = await read();
  await switchLook(true);
  const ours = await read();
  await switchLook(false);
  const back = await read();
  const left = await page.evaluate(
    () =>
      document.querySelectorAll('[class*=bcgo], [id*=bcgo], [data-bcgo-word], [data-bcgo-wait]')
        .length,
  );
  const rows = await page.locator('.chat-search-room').count();
  check(
    'switched off, the page is exactly the game’s own again, with its pages of rooms',
    JSON.stringify(back) === JSON.stringify(own) && ours[1] !== own[1] && !left && rows === 24,
    `${left} left, ${rows} rows, ${own.map((text, i) => text === back[i])}`,
  );
  await page.locator('#chat-search-room-next-page').click();
  check('and those pages can be turned', (await page.locator('.chat-search-room').count()) === 16);

  // In another language, the game's own words stay.
  await page.evaluate(() => (TranslationLanguage = 'DE'));
  await switchLook(true);
  await openPage(page, 'main hall');
  await openPage(page, 'looking for a room');
  const words = await page.locator('[data-bcgo-word]').count();
  check('in another language, the game keeps its own words', words === 0, String(words));
  // Those can be long. Nothing may get under something else.
  const crowded = await page.evaluate(() => {
    const labels = [...ChatSearchSearchMenu.querySelectorAll('label')];
    for (const label of labels) label.textContent = 'Vollständig belegte Räume anzeigen:';
    const button = document.getElementById('chat-search-room-open-search-menu');
    const { x, y, width, height } = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  });
  check('long words of another language cover no button', crowded);
}

export const parts = {
  'the list': lookAtList,
  'own categories': changeCategories,
  'search and hide': searchAndHide,
  blindfolded: lookBlind,
  'switched off': switchOff,
};
