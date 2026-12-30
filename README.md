# Bondage Club Graphics+

BCG+ for short: a plugin that makes Bondage Club look better.

![A rainy street without the plugin on the left, and with it on the right](example.jpg)

It has nine parts, each with its own switch:

- **Light:** characters take on the light and colour of the room picture.
- **Shadows:** on the floor, pointing away from the light.
- **Reflections:** wet streets and polished floors mirror the people on them. The room
  pictures end just below the feet, so there is only a little floor to see it on.
- **Shine:** latex reflects, leather gleams and metal mirrors the room. Clothes on top of
  something shiny hide it.
- **Small shadows between clothes:** under a chin, a skirt, a collar or a hand.
- **Movement:** people breathe and sway a little, and new clothes fade in. Two sliders set
  how deep and how often they breathe.
- **Atmosphere:** lamps glow, dust floats in rooms, rain and snow fall in the rainy and
  snowy pictures.
- **Soft background:** the wall behind people is slightly blurred, the floor stays sharp.
- **Sharper characters:** clearer lines, above all when many people are in a room.

Only you see it. It changes nothing for other players and sends nothing to the server.

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/) in your browser.
2. Open [the plugin](https://github.com/PycakeSL/Bondage-Club-Graphics-Plus/raw/main/dist/bondage-club-graphics-plus.user.js)
   and click **Install**.
3. Reload the game.

In Chrome and Edge, Tampermonkey may first ask you to allow user scripts in its
extension settings. It also looks for new versions by itself, unless you switch that off.

**Coming from BC Room Light?** That was the old name. Delete that script, because two at
once would light everything twice. Your settings stay.

**Settings:** in the game, Preferences, Extensions, BCG+. There is a switch for each part,
two sliders for breathing, and one strength for all, with a preview beside it.

**Remove:** delete the script in Tampermonkey and reload.

## What it leaves alone on purpose

- **Blindfolds, blurred sight and tints:** the picture is exactly the game's own, so the
  plugin never helps you see more.
- **Colour pickers, wardrobe and crafting:** true colours, because that is where you
  choose them. When you click someone, everything stays on.
- **People in cages and on other furniture:** they do not sway, because the furniture is
  part of their picture and would move with them.
- **Your own room pictures:** they are never blurred, in case there is writing on them,
  and get no reflections, dust, rain or snow. Light, shadows and lamp glow do work.
- **The map view:** its rooms are made of tiles, so there is no room picture to read.

If your computer is set to show less movement, breathing starts switched off.

## Good to know

- The light is guessed from a flat picture. The brightest part of the room counts as the
  lamp, so a big white wall can fool it.
- Which floors are wet or polished is a list made by eye, in `src/room/floors.js`.
- What is leather, latex or metal comes from the game's own tags, and from the names of
  things without a tag. Clothes from other addons may therefore not shine.
- Speed on a good graphics card with ten people: about 2 ms more per frame with everything on,
  and about 12 ms once when someone changes clothes.
- On a computer without a graphics card everything together is slow. Switch off "Sharper
  characters" first, it costs the most there.
- Tested in Chromium only, with no other addons loaded.

## How the code is organised

A userscript has to be one file, so the modules in `src/` are put together into the one in
`dist/`. Change `src/`, never `dist/`.

```
src/
  main.js        starts everything, if this page is the game
  settings.js    the switches and sliders, and where they are kept
  core/          sums and spare canvases; knows nothing of the rest
  room/          reads the light of a room picture; its floor, glow, blur and weather
  people/        lights somebody; shine, shadows, reflections, movement
  shaders/       the part that runs on the graphics card
  game/          the only place that steps into the game: hooks, this frame, settings page
dist/            the finished plugin
test/unit/       quick tests that need no game
test/game/       tests that play in the real game, one file for each topic in suites/
tools/           build, fetch the game, take pictures, measure speed
```

Imports go one way: `game` uses `people` and `room`, and those use `core`. Rooms and
people know nothing of each other. The checks enforce this, and `eslint.config.js` lists
everything the plugin uses of the game: when the game changes, look there first.

## Working on it

You need [Node](https://nodejs.org/) 22.18 or later and [pnpm](https://pnpm.io/).

```
pnpm install
pnpm build         puts the plugin together
pnpm check         layout, code rules, unit tests, and whether dist/ is up to date
```

The other tests run the real game offline, against a stand-in for its server. Nothing
contacts the real one.

```
pnpm game                       fetches a copy of the game's code, once
pnpm test:game                  everything
pnpm test:game shine movement   only these topics
pnpm look MainHall,Bar 3 shiny  pictures of rooms, without and with the plugin
pnpm speed                      what each part costs
```

The first run fetches the pictures it needs from the game's public repository, so it takes
longer. `SLOW=1` in front of the tests leaves the graphics card out. The copy of the game
and all pictures stay in `.game/`, which git ignores.

To release: raise the version in `package.json`, run `pnpm build`, and commit both.

## License

Copyright (C) 2026 PycakeSL. You may use, change and share this under the
[GNU General Public License, version 3](LICENSE). It comes without any warranty.

[Bondage Club](https://gitgud.io/BondageProjects/Bondage-College) and the art in the
picture above belong to their makers, and the license does not cover them. This is a fan
project and not part of the game.
