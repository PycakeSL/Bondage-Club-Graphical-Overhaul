import { enterRoom, settle } from '../game.mjs';

export const name = 'look: the room';
export const look = true;

/** Where the chat begins. */
const EDGE = 1400;
const SCALE = 0.8; // the window is 1600 wide, the game counts 2000

const PAGER = { y: 962, back: 603, next: 797 };

/** Tells who is drawn where, and whom a click has chosen. */
async function start({ page }) {
  const click = (x, y) => page.mouse.click(x * SCALE, y * SCALE);
  await page.evaluate(() => {
    /** Who was drawn where in the last frame, as the game was told. */
    window.drawn = [];
    const spy = bcModSdk.registerMod({ name: 'Spy', fullName: 'Spy', version: '1' });
    spy.hookFunction('DrawProcess', 50, (args, next) => {
      drawn.length = 0;
      return next(args);
    });
    spy.hookFunction('DrawCharacter', 50, (args, next) => {
      const [C, x, y, zoom] = args;
      drawn.push({ who: C.MemberNumber, x, y, zoom, centre: x + 250 * zoom });
      return next(args);
    });
  });
  const people = () => page.evaluate(() => (DrawProcess(CurrentTime), structuredClone(drawn)));
  const chosen = () =>
    page.evaluate(() => {
      const seen = [CurrentCharacter?.MemberNumber ?? null, ChatRoomTargetMemberNumber];
      if (CurrentCharacter) DialogLeave();
      ChatRoomSetTarget(-1);
      return seen;
    });

  const everybody = () => page.evaluate(() => ChatRoomCharacter.map((C) => C.MemberNumber));
  const who = async () => (await people()).map((one) => one.who).join();
  return { click, people, chosen, everybody, who };
}

async function switchOnAndOff({ page, check, install }) {
  // Not with five: once the browser has drawn a room picture large, it draws it slightly
  // sharper at half its size, also without any plugin.
  await enterRoom(page, { people: 3 });
  await page.evaluate(() => {
    /** The room, where everything of the page is, and how it looks. */
    window.readAll = () => ({
      frame: snap(false),
      font: MainCanvas.font,
      split: ChatRoomMapViewSplitPosition,
      page: [...document.querySelectorAll('#chat-room-wrapper, #chat-room-wrapper *')].map(
        (element) => {
          const { x, y, width, height } = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return [
            element.id || element.className,
            ...[x, y, width, height].map((n) => Math.round(n)),
            ...['color', 'background', 'fontFamily', 'fontSize', 'filter'].map((k) => style[k]),
          ].join(' ');
        },
      ),
    });
    window.bare = readAll();
  });
  await install();
  const switchLook = async (on) => {
    await page.evaluate((on) => {
      BCGO.settings.look = on;
      DrawProcess(CurrentTime);
    }, on);
    await page.waitForTimeout(400); // buttons take their time to change colour
    return page.evaluate(() => {
      const now = readAll();
      return {
        frame: differ(bare.frame, now.frame).count,
        page: now.page.filter((line) => !bare.page.includes(line)).slice(0, 40),
        font: now.font === bare.font,
        split: now.split,
      };
    });
  };
  const on = await switchLook(true);
  const off = await switchLook(false);
  check(
    'switched off, the room and the chat are exactly the game’s own again',
    on.frame > 500_000 &&
      on.page.length > 30 &&
      on.split === EDGE &&
      JSON.stringify(off) === '{"frame":0,"page":[],"font":true,"split":1000}',
    JSON.stringify([off, { ...on, page: on.page.length }]).slice(0, 1200),
  );
  await switchLook(true);
}

const countPeople = (counts) => async (tools) => {
  const { page, check, install } = tools;
  await install();
  const { click, people, chosen, everybody } = await start(tools);
  for (const count of counts) {
    await enterRoom(page, { people: count });
    const shown = Math.min(5, count);
    const pages = Math.ceil(count / 5);
    const seen = new Set();
    const wrong = [];
    const badPlaces = [];
    for (let turn = 0; turn < pages; turn++) {
      const places = await people();
      const chat = await page.locator('#chat-room-div').boundingBox();
      const isGood =
        places.length === shown &&
        chat.x >= EDGE * SCALE - 1 &&
        places.every(({ centre, zoom, y }, i) => {
          const apart = places.filter((_, j) => j !== i).map((p) => Math.abs(p.centre - centre));
          const fits = centre - 110 * zoom > 0 && centre + 110 * zoom < EDGE;
          return fits && y + 960 * zoom < 960 && Math.min(...apart, 999) >= 280;
        });
      if (!isGood) badPlaces.push({ turn, places, chat });
      for (const { who, centre, y, zoom } of places) {
        seen.add(who);
        await click(centre, y + 230 * zoom); // their face
        const face = await chosen();
        await click(centre, y + 940 * zoom); // between their shoes, where the name used to be
        const shoes = await chosen();
        await click(centre, y + 12); // their name
        const name = await chosen();
        const whisper = who === 100 ? -1 : who;
        if (`${face}|${shoes}|${name}` !== `${who},-1|${who},-1|,${whisper}`)
          wrong.push({ who, face, shoes, name });
      }
      await click(PAGER.next, PAGER.y);
    }
    check(
      `${count} in the room: up to five at a time, side by side, and the chat covers nobody`,
      !badPlaces.length,
      JSON.stringify(badPlaces),
    );
    check(
      `${count} in the room: clicks reach whoever is there`,
      !wrong.length,
      JSON.stringify(wrong),
    );
    check(
      `${count} in the room: everybody can be brought into view, in the game's order`,
      seen.size === count && String([...seen]) === String((await everybody()).slice(0, count)),
      JSON.stringify([...seen]),
    );
  }
};

async function turnPages(tools) {
  const { page, check, install } = tools;
  await install();
  const { click, people, who } = await start(tools);
  await enterRoom(page, { people: 10 });
  const FIRST = '100,101,102,103,104';
  const LAST = '105,106,107,108,109';
  const turns = [await who()];
  await click(PAGER.back, PAGER.y);
  turns.push(await who());
  await click(PAGER.back, PAGER.y);
  turns.push(await who());
  check(
    'the arrows go both ways, round and round',
    turns.join('|') === [FIRST, LAST, FIRST].join('|'),
    turns.join('|'),
  );
  await click(PAGER.next, PAGER.y);
  const stays = [await who()];
  await page.evaluate(() => {
    ChatRoomFocusCharacter(ChatRoomCharacter[7]);
    DrawProcess(CurrentTime);
    DialogLeave();
    ChatRoomMessage({ Sender: 101, Type: 'Chat', Content: 'Hello' });
  });
  stays.push(await who());
  const elsewhere = await page.evaluate(async () => {
    // To their profile and back
    InformationSheetLoadCharacter(ChatRoomCharacter[8]);
    await ScreenIsLoadingPromise;
    await new Promise((done) => setTimeout(done, 100));
    CommonSetScreen('Online', 'ChatRoom');
    await ScreenIsLoadingPromise;
    return CurrentScreen;
  });
  stays.push(await who());
  check(
    'the page stays when somebody is clicked, and after looking at a profile',
    elsewhere === 'ChatRoom' && stays.every((one) => one === LAST),
    stays.join('|'),
  );
  // An admin moves somebody from the first page to a place on the second one.
  await page.evaluate(() => {
    ChatRoomCharacterViewMoveTarget = 101;
    window.sent = [];
    const { ServerSend } = window;
    window.ServerSend = (what, data) => {
      if (what !== 'ChatRoomAdmin') return ServerSend(what, data);
      sent.push(`${data.Action} ${data.TargetMemberNumber} ${data.DestinationMemberNumber}`);
    };
  });
  const third = (await people())[2];
  const lit = await page.evaluate(async ({ x, y, zoom }) => {
    // The signs lie on people, whose clothes can have any colour, so they have to be light.
    const box = [x + 200 * zoom, y + 750 * zoom, 90 * zoom, 90 * zoom].map(Math.round);
    const look = (target) => {
      ChatRoomCharacterViewMoveTarget = target;
      DrawProcess(CurrentTime);
      return MainCanvas.getImageData(...box).data;
    };
    look(101);
    while (!DrawGetImage('Icons/Swap.png')?.width)
      await new Promise((done) => setTimeout(done, 20));
    const [without, withSign] = [look(null), look(101)];
    let count = 0;
    for (let i = 0; i < without.length; i += 4) if (withSign[i] - without[i] > 60) count++;
    return count / (without.length / 4);
  }, third);
  check('the signs for moving somebody are light', lit > 0.05, lit.toFixed(3));
  await click(third.x + 245 * third.zoom, third.y + 795 * third.zoom);
  const swapped = await page.evaluate(() => [sent.join(), ChatRoomCharacterViewMoveTarget]);
  check(
    'somebody can be moved to a place on another page',
    swapped[0] === 'Swap 101 107' && swapped[1] === null,
    JSON.stringify(swapped),
  );
  const buttons = await page.evaluate(() => {
    DrawProcess(CurrentTime);
    return ChatRoomMenuButtons.filter((name) => /Characters$/.test(name));
  });
  const [listed, offset, back] = await page.evaluate(() => {
    // With the look off the game shows its own ten again, and its own keys and buttons work.
    BCGO.settings.look = false;
    DrawProcess(CurrentTime);
    DrawProcess(CurrentTime);
    const own = [ChatRoomCharacterDrawlist.length, ChatRoomCharacterViewOffset];
    BCGO.settings.look = true;
    DrawProcess(CurrentTime);
    DrawProcess(CurrentTime);
    return [...own, ChatRoomCharacterDrawlist.length];
  });
  check(
    'switched off, the game lists everybody again',
    listed === 10 && offset === 0 && back === 5 && !buttons.length,
    JSON.stringify([listed, offset, back, buttons]),
  );
  const dots = await page.evaluate(() => {
    const written = () => {
      const texts = [];
      const { fillText } = MainCanvas;
      MainCanvas.fillText = function (text, ...rest) {
        texts.push(text);
        return fillText.call(this, text, ...rest);
      };
      DrawProcess(CurrentTime);
      delete MainCanvas.fillText;
      return texts.filter((text) => / \/ \d+$/.test(text)).join();
    };
    const seen = [written()];
    InventoryWear(Player, 'PaddedBlindfold', 'ItemHead');
    CharacterRefresh(Player, false, false);
    seen.push(Player.GetBlindLevel() >= 3 ? written() : 'still sees');
    InventoryRemove(Player, 'ItemHead');
    CharacterRefresh(Player, false, false);
    return seen;
  });
  check(
    'whoever sees nothing is not told how many are there',
    dots[0].endsWith('/ 10') && dots[1] === '',
    JSON.stringify(dots),
  );
  // The game has keys for its two pages, from eleven people on.
  await enterRoom(page, { people: 13 });
  const keyed = [await who()];
  for (const key of ['Alt+Digit2', 'Alt+Digit2', 'Alt+Digit1', 'Alt+Digit1']) {
    await page.keyboard.press(key);
    keyed.push(await who());
  }
  check(
    'the keys of the game turn the pages, too',
    keyed.join('|') === [FIRST, LAST, '108,109,110,111,112', LAST, FIRST].join('|'),
    keyed.join('|'),
  );
}

async function lookAtChat(tools) {
  const { page, check } = tools;
  await switchOnAndOff(tools);
  const { click, chosen } = await start(tools);
  await enterRoom(page, { people: 10 });

  // The narrow strip next to the chat belongs to nobody.
  await click(1406, 400);
  check('a click between the people and the chat does nothing', String(await chosen()) === ',-1');

  const photo = await page.evaluate(() => {
    const areas = [];
    const read = MainCanvas.getImageData;
    MainCanvas.getImageData = function (...area) {
      if (CommonPhotoMode) areas.push(area);
      return read.apply(this, area);
    };
    const { open } = window;
    window.open = () => ({ document: { body: document.createElement('div'), close() {} } });
    ChatRoomPhotoFullRoom();
    window.open = open;
    delete MainCanvas.getImageData;
    return areas.at(-1);
  });
  check(
    'a photo of the room has everybody on it who is in view',
    String(photo) === '0,0,1400,1000',
    String(photo),
  );

  // Somebody leaves while the game lets people slide to their new places.
  const slide = await page.evaluate(async () => {
    Player.GraphicsSettings.SmoothZoom = true;
    const goThrough = () => {
      TimerRunInterval = 33;
      DrawProcess(CurrentTime);
      return drawn.find(({ who }) => who === 101);
    };
    for (let i = 0; i < 90; i++) goThrough();
    const before = { ...goThrough() };
    for (const who of [102, 103, 105, 106, 107, 108, 109])
      ChatRoomSyncMemberLeave({ SourceMemberNumber: who });
    const first = { ...goThrough() };
    let last;
    for (let i = 0; i < 150; i++) last = goThrough();
    Player.GraphicsSettings.SmoothZoom = false;
    return { before, first, last: { ...last }, count: drawn.length };
  });
  check(
    'people walk to their new places when somebody leaves',
    slide.count === 3 &&
      slide.first.zoom > slide.before.zoom &&
      slide.first.zoom < slide.before.zoom + 0.1 &&
      Math.abs(slide.last.zoom - 0.94) < 0.001,
    JSON.stringify(slide),
  );

  // Text that is longer than the panel, a new message while reading, and a map.
  await enterRoom(page, { people: 2 });
  const chat = await page.evaluate(async () => {
    // With a full chat, the game itself is not quite at the end after entering another room.
    ElementScrollToEnd('TextAreaChatLog');
    for (let i = 0; i < 60; i++)
      ChatRoomMessage({ Sender: 101, Type: 'Chat', Content: `Line ${i} ${'word '.repeat(i % 9)}` });
    ChatRoomMessage({ Sender: 101, Type: 'Chat', Content: 'x'.repeat(300) });
    await new Promise((done) => setTimeout(done, 300));
    const log = document.getElementById('TextAreaChatLog');
    const input = document.getElementById('InputChat').getBoundingClientRect();
    return {
      sideways: log.scrollWidth - log.clientWidth,
      below: log.scrollHeight - log.clientHeight - log.scrollTop,
      gap: input.top - log.getBoundingClientRect().bottom,
      ends: innerHeight - input.bottom,
    };
  });
  check(
    'long messages fit into the chat, and the newest is in view',
    chat.sideways <= 0 && Math.abs(chat.below) < 4 && chat.gap >= 0 && chat.ends > 0,
    JSON.stringify(chat),
  );
  const whisper = await page.evaluate(async () => {
    const color = () => getComputedStyle(document.getElementById('InputChat')).backgroundColor;
    const frameColor = () => document.documentElement.hasAttribute('data-bcgo-whisper');
    const before = [color(), frameColor()];
    ChatRoomSetTarget(101);
    DrawProcess(CurrentTime);
    await new Promise((done) => setTimeout(done, 400));
    const during = [color(), frameColor()];
    ChatRoomSetTarget(-1);
    DrawProcess(CurrentTime);
    return { before, during, after: frameColor() };
  });
  check(
    'the chat shows that the next message is a whisper',
    !whisper.before[1] && whisper.during[1] && !whisper.after,
    JSON.stringify(whisper),
  );
  const splits = await page.evaluate(() => {
    const seen = [];
    for (const view of [ChatRoomMapViewName, ChatRoomCharacterViewName]) {
      ChatRoomActivateView(view);
      DrawProcess(CurrentTime);
      DrawProcess(CurrentTime);
      seen.push(ChatRoomMapViewSplitPosition);
    }
    return seen;
  });
  check(
    'on a map the chat is where the game has it',
    String(splits) === '1000,1400',
    String(splits),
  );
  await settle(page);
}

export const parts = {
  'few people': countPeople([1, 2, 5, 6]),
  'many people': countPeople([13, 10]),
  pages: turnPages,
  'the chat': lookAtChat,
};
