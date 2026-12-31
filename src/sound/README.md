# The recordings

Rain and thunder are recordings from Freesound, taken from the assets of
[Aurora Viewer](https://github.com/Aurora-Viewer/Aurora-Viewer), whose makers cut, looped and
levelled them. The wind is made by the plugin itself, in `clips.js`.

| File                | Recording                                                                                               | Licence   |
| ------------------- | ------------------------------------------------------------------------------------------------------- | --------- |
| `rain-light.opus`   | ["Light Rain" by Jeffreys2](https://freesound.org/people/Jeffreys2/sounds/137022/)                      | CC0 1.0   |
| `rain-heavy.opus`   | ["Ambiance Heavy Rain Loop" by DWOBoyle](https://freesound.org/people/DWOBoyle/sounds/136971/)          | CC BY 4.0 |
| `thunder-far.opus`  | ["Three mighty thunders in row" by Nimlos](https://freesound.org/people/Nimlos/sounds/522025/), a part  | CC0 1.0   |
| `thunder-roll.opus` | the same recording, another part                                                                        | CC0 1.0   |

"Ambiance Heavy Rain Loop" is by DWOBoyle, licensed under
[Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).

**Changed here:** made mono, the rain cut to 26 seconds, and packed as Opus. While playing,
the plugin makes them equally loud, lets the end flow into the start, plays rain twice at once
from different places in the clip, and thunder a little faster or slower each time.

`node tools/make-sounds.mjs <folder with the recordings>` makes these files again.
