# Bondage Club Graphical Overhaul

BCGO for short: a plugin that makes Bondage Club look better.

![A rainy street without the plugin on the left, and with it on the right](example.jpg)

It gives all screens a new look, and lights the rooms and everybody in them.

**The new look:** no boxes. Words with a small icon beside them, on a dark, calm page, and what
you point at lights up softly. The main hall is a short list, with the rest in folders. The list
of chat rooms sorts itself into categories, and you can add your own. In a chat room people have
the whole room to themselves, five at a time, and the chat lies next to them and covers nobody.
Names are above people's heads: click one to whisper. Profiles, preferences, the settings of a
room and all other pages follow. One switch turns the look off as a whole, and then the screens
are the game's own again.

**Categories of rooms** go by the words in the name and the description of a room, such as "afk"
or "kidnap". Click "New category" at the left of the list to make one, or the pencil beside a
category to change its words. They stay in this browser, and nobody else sees them.

The light has nine parts, each with its own switch:

- **Light:** characters take on the light and colour of the room picture.
- **Shadows:** on the floor, pointing away from the light.
- **Reflections:** wet streets and polished floors mirror the people on them. The room
  pictures end just below the feet, so there is only a little floor to see it on.
- **Shine:** latex reflects, leather gleams and metal mirrors the room. Clothes on top of
  something shiny hide it.
- **Small shadows between clothes:** under a chin, a skirt, a collar or a hand.
- **Movement:** people breathe and sway a little, and new clothes fade in. Two sliders set
  how deep and how often they breathe.
- **Atmosphere:** lamps glow, dust floats in rooms, sand blows over dry ground, and rain
  and snow fall where the room picture shows them.
- **Soft background:** the wall behind people is slightly blurred, the floor stays sharp.
- **Sharper characters:** clearer lines, above all when many people are in a room.

And you can hear the weather: rain with thunder now and then, and wind over sand and snow. A
slider sets how loud it is.

On somebody's profile they stand in the room, instead of on white paper.

Only you see and hear it. It changes nothing for other players and sends nothing to the server.

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/) in your browser.
2. Open [the plugin](https://github.com/PycakeSL/Bondage-Club-Graphical-Overhaul/raw/main/dist/bondage-club-graphical-overhaul.user.js)
   and click **Install**.
3. Reload the game.

In Chrome and Edge, Tampermonkey may first ask you to allow user scripts in its
extension settings. It also looks for new versions by itself, unless you switch that off.

**Coming from Bondage Club Graphics+ (BCG+) or BC Room Light?** Those were the old names. An
installed BCG+ goes on getting every new version by itself, only its name in Tampermonkey stays
the old one. To have the new name there too, install the plugin from the link above, delete the
old script, and reload. Your settings stay.

**Settings:** in the game, Preferences, Extensions, BCGO Settings. There is a switch for the look
and for each part, sliders for breathing and for the sound, and one strength for all, with a preview beside it.

**Want true colours while you dress?** The effects stay on in the wardrobe, too. Tick "No effects
where clothes and colours are chosen" to switch them off in the wardrobe, when crafting, in the
shop and in colour pickers.

**What is new:** see [the list of versions](CHANGELOG.md).

**Remove:** delete the script in Tampermonkey and reload.

## What it leaves alone on purpose

- **Blindfolds, blurred sight and tints:** the effects stay on behind them, but they hide at
  least as much as without the plugin. The edges of what you see through a blindfold are
  darker, and in total darkness there is only a faint glow around yourself and a trace of the
  weather. Ears that are covered hear less of it.
- **Furniture:** people breathe in cages, crates and on crosses, and the furniture itself
  stands still. They do not sway there.
- **Your own room pictures:** they are never blurred, in case there is writing on them,
  and get no reflections or weather. Light, shadows and lamp glow do work.
- **The map view:** there is no room picture to read, so people get even light there, without
  shadows or weather. The chat stays where the game has it on a map. Without the new look, the
  same goes for people on white pages.
- **Kinky Dungeon** keeps its own look.

If your computer is set to show less movement, breathing starts switched off.

## Good to know

- The light is guessed from a flat picture. The brightest part of the room counts as the
  lamp, so a big white wall can fool it.
- Which room belongs in which category is a guess from words, too. The words to start with are
  in `src/look/categories.js`.
- Which floors are wet or polished is a list made by eye, in `src/room/floors.js`, and so is
  the weather, in `src/room/weather.js`.
- What is leather, latex or metal comes from the game's own tags, and from the names of
  things without a tag. Clothes from other addons may therefore not shine.
- Speed on a good graphics card with ten people: about 3 ms more per frame with everything on,
  and about 15 ms once when someone changes clothes.
- On a computer without a graphics card everything together is slow. Switch off "Sharper
  characters" first, it costs the most there.
- Tested in Chromium only, with no other addons loaded. Of Echo's clothing mod the tests
  imitate one thing: that it makes the pictures of characters twice as wide.

## How the code is organised

A userscript has to be one file, so the modules in `src/` are put together into the one in
`dist/`. Change `src/`, never `dist/`.

```
src/
  main.js        starts everything, if this page is the game
  settings.js    the switches and sliders, and where they are kept
  core/          sums and spare canvases; knows nothing of the rest
  room/          reads the light of a room picture; its floor, glow, blur, weather, darkness
  people/        lights somebody; shine, shadows, reflections, movement, furniture
  sound/         the sound of the weather, and where the recordings are from
  look/          the new look: colours, words, icons, stylesheets, room categories, layouts
  shaders/       the part that runs on the graphics card
  game/          the only place that steps into the game: hooks, this frame, pages, settings
dist/            the finished plugin
test/unit/       quick tests that need no game
test/game/       tests that play in the real game, one file for each topic in suites/
tools/           build, fetch the game, take pictures, measure speed
```

Imports go one way: `game` uses `people`, `room`, `sound` and `look`, and those use `core`. They
know nothing of each other. The checks enforce this, and `eslint.config.js` lists
everything the plugin uses of the game: when the game changes, look there first.

## Working on it

You need [Node](https://nodejs.org/) 22.18 or later and [pnpm](https://pnpm.io/).

```
pnpm install
pnpm build         puts the plugin together
pnpm check         layout, code rules, unit tests, whether dist/ is up to date, and secrets
```

The repository is public, so a check stops commits with passwords, tokens, e-mail addresses
or folders of your computer in them. Switch it on once in your copy:

```
git config core.hooksPath tools/hooks
```

Your own private words, such as your name, go in a file called `.private-words`, one on each
line. Git ignores that file.

[DESIGN.md](DESIGN.md) says how every screen has to look, with the colours and the parts to build
with. [CLAUDE.md](CLAUDE.md) holds the rules for working on this with Claude.

The other tests run the real game offline, against a stand-in for its server. Nothing
contacts the real one.

```
pnpm game                       fetches a copy of the game's code, once
pnpm test:game                  everything
pnpm test:game shine movement   only these topics
pnpm test:game "sounds, rooms"  only this part of a topic
pnpm look MainHall,Bar 3 shiny  pictures of rooms, without and with the plugin
pnpm speed                      what each part costs
```

The first run fetches the pictures it needs from the game's public repository, so it takes
longer. `SLOW=1` in front of the tests leaves the graphics card out, and `WIDE=1` plays
everything with the wide pictures of characters that some addons make. Do not run two ways
at once: that is too much for one computer, and pictures then arrive too late. The copy of
the game and all pictures stay in `.game/`, which git ignores.

Five games run side by side; `AT_ONCE=3` makes it three. A topic that takes long is split into
parts, each in a game of its own, so a part must not count on what another one left behind.

To release: raise the version in `package.json`, describe it in `CHANGELOG.md`, run
`pnpm build`, and commit all of it.

## License

Copyright (C) 2026 PycakeSL. You may use, change and share this under the
[GNU General Public License, version 3](LICENSE). It comes without any warranty.

**For the makers of Bondage Club:** you may also build the plugin into the game, as a whole or in
parts, without the conditions of that license, as long as the game names the plugin and its
maker. See [PERMISSION.md](PERMISSION.md). Whoever sends a change to this repository agrees to
both.

The icons are from [Tabler Icons](https://tabler.io/icons), under the
[MIT license](src/look/icons/LICENSE).

The recordings of rain and thunder have their own free licenses. Who made them is in
[src/sound/README.md](src/sound/README.md); the heavy rain is by DWOBoyle, under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

[Bondage Club](https://gitgud.io/BondageProjects/Bondage-College) and the art in the
picture above belong to their makers, and the license does not cover them. This is a fan
project and not part of the game.
