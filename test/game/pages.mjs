// Opens the game's pages one after the other, as a player would see them.
import { settle } from './game.mjs';

/** Clicks somebody in the room, then does more in the game's page. */
const person = (who, then) => async (page) => {
  await page.evaluate(() => CurrentScreen !== 'ChatRoom' && CommonSetScreen('Online', 'ChatRoom'));
  await page.evaluate((who) => {
    if (CurrentCharacter) DialogLeave();
    const C = ChatRoomCharacter[who];
    C.AllowItem = true;
    ChatRoomFocusCharacter(C);
  }, who);
  await settle(page);
  if (then) await page.evaluate(then);
};
const screen = (module, name) => (page) =>
  page.evaluate(([module, name]) => CommonSetScreen(module, name), [module, name]);
const preference = (name) => async (page) => {
  await page.evaluate(() => CommonSetScreen('Character', 'Preference'));
  await page.waitForFunction(() => PreferenceSubscreen?.name === 'Main');
  await page.evaluate((name) => name && PreferenceOpenSubscreen(name), name);
};
const profile = (who) => async (page) => {
  await page.evaluate(() => CurrentScreen !== 'ChatRoom' && CommonSetScreen('Online', 'ChatRoom'));
  await page.evaluate((who) => InformationSheetLoadCharacter(ChatRoomCharacter[who]), who);
};
/** Out of the chat room, and then to a page that belongs to no room. */
const outside = (module, name, then) => async (page) => {
  await page.evaluate(
    async ([module, name]) => {
      if (ChatRoomData) ChatRoomLeave();
      // The maid would tell about the new version, and the game would go back to the last room.
      CommonVersionUpdated = false;
      Player.LastChatRoom = null;
      MainHallFirstFrame = false;
      await CommonSetScreen(module, name);
    },
    [module, name],
  );
  if (then) await page.evaluate(then);
};
const TIED = () => {
  InventoryWear(Player, 'HempRope', 'ItemArms');
  InventoryWear(Player, 'HempRope', 'ItemFeet');
  Player.GameplaySettings.OfflineLockedRestrained = true;
  CharacterRefresh(Player, false, false);
};

/** Forty rooms of all kinds: with friends, blocked, full, locked, private, with a map. */
const ROOMS = [
  ...['Winter Tea Party', 'Quiet Library', 'Rope Workshop', 'Lantern Garden', 'Stargazers'],
  ...['The Very Long Corridor With The Long Name', 'Board Games Night', 'Music Lounge'],
];
const ABOUT = [
  'Tea, cake and card games',
  'Learning knots, beginners are welcome. Ask before you touch anything on the table, please',
  '',
  'Wordwithoutanyspacesinitwhichgoesonandonandonandonandonandonandonandonandonandonandon',
];
const rooms = Array.from({ length: 40 }, (_, i) => ({
  Name: `${ROOMS[i % ROOMS.length]}${i < ROOMS.length ? '' : ` ${i}`}`,
  Language: 'EN',
  Creator: ['Ada', 'Bea', 'Cleo with a rather long name'][i % 3],
  CreatorMemberNumber: 200 + i,
  MemberCount: i % 7 === 3 ? 10 : 1 + (i % 9),
  MemberLimit: 10,
  Description: ABOUT[i % ABOUT.length],
  BlockCategory: i % 6 === 4 ? ['Photos'] : [],
  Friends: i % 5 === 1 ? [{ MemberNumber: 101, MemberName: 'Bea', Type: 'Friend' }] : [],
  Visibility: i % 8 === 6 ? ['Admin'] : ['All'],
  Access: i % 8 === 5 ? ['Admin'] : ['All'],
  Space: 'X',
  Game: i % 9 === 2 ? 'LARP' : '',
  MapType: i % 4 === 3 ? 'Always' : 'Never',
  CanJoin: true,
}));
const search = (then) => async (page) => {
  await outside('Online', 'ChatSearch')(page);
  await page.evaluate((rooms) => {
    window.fakeRooms = rooms; // what the next search finds, too
    ChatSearchResultResponse(rooms);
  }, rooms);
  await page.waitForTimeout(200);
  if (then) await page.evaluate(then);
};
const press = (id) => `document.getElementById('${id}').click()`;
const settings = (label) => async (page) => {
  await screen('Online', 'ChatRoom')(page);
  await page.evaluate(() => {
    ChatSearchBackgroundTagList = BackgroundsTagList;
    ChatRoomOpenAdminScreen();
  });
  if (label)
    await page.evaluate(
      (label) =>
        [...document.querySelectorAll('#chat-admin-screen button')]
          .find(({ textContent }) => textContent.trim().startsWith(label))
          .click(),
      label,
    );
};
/** Something on the neck or the arms, and what can be done with it. */
const item = (who, group, name, mode) =>
  person(
    who,
    `(() => {
      const C = CurrentCharacter;
      InventoryWear(C, '${name}', '${group}');
      CharacterRefresh(C, false, false);
      DialogChangeFocusToGroup(C, '${group}');
      ${mode}
    })()`,
  );

export const PREFERENCES = [
  ...['General', 'Difficulty', 'Restriction', 'Chat', 'CensoredWords', 'Audio', 'Arousal'],
  ...['Security', 'Online', 'Visibility', 'Immersion', 'Graphics', 'Notifications', 'Gender'],
  ...['Scripts', 'Keybindings', 'Extensions'],
];

export const PAGES = {
  'chat room': async (page) => {
    await page.evaluate(
      () => CurrentScreen !== 'ChatRoom' && CommonSetScreen('Online', 'ChatRoom'),
    );
    await page.evaluate(() => {
      const say = (Sender, Content, Type, more) =>
        ChatRoomMessage({ Sender, Content, Type, ...more });
      say(101, 'Welcome in!', 'Chat');
      say(100, 'What a warm room.', 'Chat');
      say(101, 'pours two cups of tea.', 'Emote');
      say(101, 'There is cake in the kitchen.', 'Whisper');
      say(101, 'ServerEnter', 'Action', {
        Dictionary: [{ Tag: 'SourceCharacter', Text: 'Bea', MemberNumber: 101 }],
      });
      ChatRoomSendLocal('A note from the game');
      for (const dark of ['#000000', '#1A1A60', '#600000']) {
        ChatRoomCharacter[1].LabelColor = dark; // names in colours made for white paper
        say(101, `A name in ${dark}`, 'Chat');
      }
    });
  },
  'somebody else': person(1),
  yourself: person(0),
  items: item(1, 'ItemNeck', 'LeatherCollar', "DialogChangeMode('items');"),
  activities: item(1, 'ItemArms', 'LeatherCuffs', "DialogChangeMode('activities');"),
  'choices of an item': item(
    1,
    'ItemArms',
    'LeatherCuffs',
    "DialogExtendItem(InventoryGet(C, 'ItemArms'));",
  ),
  layers: item(1, 'ItemNeck', 'LeatherCollar', "DialogChangeMode('layering');"),
  struggling: item(0, 'ItemArms', 'LeatherCuffs', "DialogChangeMode('struggle');"),
  profile: profile(1),
  'your profile': profile(0),
  'your profile, full of things': async (page) => {
    await page.evaluate(() => {
      const all = (names, value) => names.split(' ').map((Type, i) => ({ Type, ...value(i) }));
      Object.assign(Player, {
        Nickname: 'Wilhelmina Alexandra',
        Title: 'Mistress',
        Skill: all(
          'Bondage SelfBondage LockPicking Evasion Willpower Infiltration Dressage',
          (i) => ({ Level: [10, 0, 3, 7, 1, 9, 5][i], Progress: i * 150 }),
        ),
        Reputation: all(
          'Dominant Kidnap ABDL Gaming Maid LARP Asylum Gambling HouseMaiestas HouseVincula HouseAmplector HouseCorporis',
          (i) => ({ Value: [100, 40, -30, 55, 100, 12, -80, 33, 20, 10, 5, 70][i] }),
        ),
        Ownership: { Name: 'Bea with a long name', MemberNumber: 101, Stage: 1, Start: 1.6e12 },
        Lovership: Array.from({ length: 5 }, (_, i) => ({
          Name: `Somebody with a name ${i}`,
          MemberNumber: 300 + i,
          Stage: i % 3,
          Start: 1.6e12 + i * 1e10,
        })),
      });
    });
    await profile(0)(page);
  },
  title: screen('Character', 'Title'),
  friends: screen('Character', 'FriendList'),
  wardrobe: async (page) => {
    await screen('Online', 'ChatRoom')(page);
    await page.evaluate(() => ChatRoomOpenWardrobeScreen());
  },
  'room settings': settings(),
  'customizing a room': settings('Customization'),
  'blocking things in a room': settings('Block Categories'),
  crafting: screen('Room', 'Crafting'),
  shop: screen('Room', 'Shop2'),
  'main hall': outside('Room', 'MainHall'),
  'which club': outside('Online', 'ChatSelect'),
  'looking for a room': search(),
  'more about a room': search(() => ChatSearchShowRoomPage(ChatSearchResult[1])),
  'hiding rooms': search(press('chat-search-hide-rooms')),
  'help with hiding rooms': search(
    `${press('chat-search-hide-rooms')}; ${press('chat-search-room-help-button')}`,
  ),
  'main hall, tied up': outside('Room', 'MainHall', TIED),
  preferences: preference(),
  ...Object.fromEntries(PREFERENCES.map((name) => [`preferences: ${name}`, preference(name)])),
};

export async function openPage(page, name) {
  await page.evaluate(async () => {
    // Nobody should greet newcomers in the main hall.
    LogAdd('IntroductionDone', 'MainHall', undefined, false);
    await ScreenIsLoadingPromise;
    if (DialogMenuMode === 'layering') Layering.Exit();
    if (CurrentCharacter) DialogLeave();
    document.querySelectorAll('.toast').forEach((toast) => toast.remove());
  });
  await PAGES[name](page);
  await page.waitForTimeout(350);
  await settle(page);
}
