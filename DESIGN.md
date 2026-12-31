# How every screen must look

The new look was chosen by the maintainer on 31 December 2026. Everything the plugin puts on a
screen follows it: the screens it changes now, those the game adds later, fixes, and the
plugin's own pages. If something cannot follow it, ask before building it. If the maintainer
decides something new, change this file in the same step.

## The idea

**Words, not boxes.** A screen reads like a list of files: plain words, each with a tiny icon
beside it, on a dark and calm page. What the mouse is on lights up softly. People and rooms are
the picture; everything else stays small and out of their way.

## Never

- **No boxes.** No frames, cards, plates, panels or filled buttons, and above all no box inside
  a box. If something needs to be set apart, use space, a heading or a thin line.
- **No box around an X, a back arrow or any other sign.**
- **No white or brown pages.** Backgrounds are dark and cool.
- **Nothing on top of people** that the game does not put there itself.
- **No big buttons, and no whole screen for a few choices.**
- **No hard edges.** Where a picture or a dark patch ends, it fades out.

## The colours

They are in `src/look/palette.js`, and stylesheets use them as `var(--bcgo-ink)` and so on. Use
these names and add no others. A test compares this table with the code.

| Name         | Colour    | For                                                   |
| ------------ | --------- | ----------------------------------------------------- |
| INK          | `#EEF1FB` | words and icons to press, names, what matters most    |
| SOFT         | `#B3BCD6` | words to read, second in line                         |
| MUTED        | `#8E98B8` | hints, numbers, small arrows, labels                  |
| VIOLET       | `#8B5CF6` | the soft light, always see-through                    |
| LIGHT_VIOLET | `#A78BFA` | thin lines that matter, such as the one to write on   |
| PALE_VIOLET  | `#C9BBFF` | what is chosen or under the mouse, headings of groups |
| TEAL         | `#5EEAD4` | yes, on, friends, the full end of a bar               |
| amber        | `#FCD34D` | take care                                             |
| danger       | `#FCA5A5` | no, blocked, cannot be undone                         |
| rose         | `#F9A8D4` | affection                                             |

The night behind everything is `rgb(9 11 20)`, more or less see-through. Thin lines are INK at
about 15 %. Colours that people chose themselves, for their name or their clothes, stay theirs;
they are only made lighter where they could not be read.

## Words

- The letters are the ones the player chose in the game's settings.
- Sizes, in pixels of the game's picture (2000 × 1000): most words 24 to 26, second in line 21 or
  22, never below 17. A page's title is 34 to 44 and light. Only the name on a profile is
  larger, at 96 and very light.
- Large means light, not bold. Bold is for names.
- Our own words are short: "Shop", not "Go to the club shop". Other languages keep the game's own
  words, which can be long: they get cut off with three dots, and then have a hint.
- Every word can be read: a contrast of at least 3 with whatever is behind it.

## Icons

- From Tabler Icons, in `src/look/icons/`. Which one stands for which picture of the game is in
  `src/look/icon-names.js`.
- Beside a word they are small and quiet, to its **right** in lists of ours. In the rows of the
  game's preferences they stay at the left.
- Alone they are INK, without anything around them, and have a hint that says what they do.
- The game's pictures of items are dark, so each lies on a soft light patch that fades out at its
  edges. The colour of that patch says whether the item is allowed, limited or blocked.

## How things behave

| What                  | How it looks                                                          |
| --------------------- | --------------------------------------------------------------------- |
| At rest               | only the word or the icon                                             |
| Under the mouse       | soft violet light behind it, and the word turns pale violet           |
| Chosen, or open       | pale violet, with some of that light left                             |
| Not possible now      | faint, no light                                                       |
| Reached with the keys | a thin violet line around it, the only frame there is                 |
| A row in a list       | the light runs along the row and fades out to the right               |
| A field to write in   | one thin line under it                                                |
| A drop-down           | the word, a tiny arrow, one thin line under it                        |
| A switch              | a word with a small ring, which has a teal tick when it is on         |
| A value from 0 to 100 | a thin bar from violet to teal under its word                         |
| A group               | a heading in pale violet or light letters, with a thin line, foldable |
| A menu or a hint      | words on soft darkness that fades out at its edges                    |
| Back and close        | a bare arrow, X or door, where people look for it                     |

Light comes and goes within about a sixth of a second. Nothing else on a screen moves.

## How a page is laid out

- What most people come for is there at once. The rest is in folders below it, set apart.
- Things that belong together are in one place, not in several corners.
- A page about a person shows them large at the left, fading into the page, and the words at the
  right. Behind it is the room they are in, blurred and very dark.
- A page without a person or a room has the city at night behind it, very dark.
- In a chat room people have the whole room, five at a time, the chat is at the right, and the
  buttons are in one row above the chat.
- A small question gets a small place in the middle, not a page.

## What to build with

Use these before you make something new:

| On the game's canvas                                       | For                                       |
| ---------------------------------------------------------- | ----------------------------------------- |
| `drawWord`, `drawLabel` in `src/look/parts.js`             | a word with its icon, and plain text      |
| `drawButton`, `drawTick`, `drawBar`, `drawHint` there      | buttons, switches, bars, hints            |
| `drawLight`, `drawShade`, `drawLine` in `src/look/soft.js` | light, soft darkness, thin lines          |
| `placeWord` in `src/game/words.js`                         | a word at a new place that can be pressed |

| In web pages                                | For                                        |
| ------------------------------------------- | ------------------------------------------ |
| `--bcgo-glow`, `--bcgo-glow-row`            | the light behind a word, and along a row   |
| `--bcgo-under`                              | the thin line under a field or a drop-down |
| `--bcgo-u`                                  | one pixel of the game's picture            |
| `.bcgo-word` in `src/look/css/controls.css` | words of our own that can be pressed       |

## Before a screen is done

1. Look at its picture. Can you point at a box? Then it is not done.
2. Move the mouse over everything that can be pressed: does all of it light up?
3. Try long names, another language, a narrow window and a blindfold.
4. Switch the look off: the screen is the game's own again.
5. Add the screen to `test/game/pages.mjs`, so that the tests check its words and buttons, too.
