// The sound of the weather in the room: rain and thunder, and wind for sand and snow.
import { clamp } from '../core/maths.js';
import { settings } from '../settings.js';
import { loopOf, noise, onceOf } from './clips.js';
import rainHeavy from './rain-heavy.opus';
import rainLight from './rain-light.opus';
import thunderFar from './thunder-far.opus';
import thunderRoll from './thunder-roll.opus';

const OFTEN = 250; // milliseconds between two looks at what should be heard
/** How well ears that are covered still hear, and up to which tone. By the game's levels. */
const EARS = [
  [1, 20_000],
  [0.6, 1400],
  [0.35, 800],
  [0.15, 450],
  [0, 300],
];

let audio = null,
  all = null, // the volume of everything
  ears = null; // takes the high tones away
const playing = new Map(); // what has been started, by name

/** Plays a loop twice at once, from different places in it, so that it sounds wide. */
function playWide(loop, to) {
  for (const [side, from] of [
    [-0.7, 0],
    [0.7, 0.43],
  ]) {
    const player = Object.assign(audio.createBufferSource(), { buffer: loop, loop: true });
    const pan = audio.createStereoPanner();
    pan.pan.value = side;
    player.connect(pan).connect(to);
    player.start(0, from * loop.duration);
  }
}

async function startRain(packed, level, volume) {
  const even = audio.createGain();
  even.gain.value = level;
  even.connect(volume);
  playWide(await loopOf(audio, packed), even);
}

async function startThunder(volume) {
  const claps = await Promise.all([thunderFar, thunderRoll].map((clap) => onceOf(audio, clap)));
  let next = Date.now() + 8_000 + Math.random() * 25_000;
  return () => {
    if (Date.now() < next) return;
    next = Date.now() + 40_000 + Math.random() * 80_000;
    const player = audio.createBufferSource(),
      far = audio.createGain(),
      side = audio.createStereoPanner();
    player.buffer = claps[Math.floor(Math.random() * claps.length)];
    player.playbackRate.value = 0.85 + Math.random() * 0.25;
    far.gain.value = 0.25 + Math.random() * 0.3;
    side.pan.value = Math.random() - 0.5;
    player.connect(far).connect(side).connect(volume);
    player.start();
  };
}

/** Wind is noise that howls a little: one tone in it is stronger, and wanders. */
function startWind({ low, high, level, hiss }, volume) {
  const tone = Object.assign(audio.createBiquadFilter(), { type: 'bandpass' });
  const strong = audio.createGain();
  const loop = noise(audio);
  tone.Q.value = 0.9;
  tone.frequency.value = low;
  playWide(loop, tone);
  tone.connect(strong).connect(volume);
  if (hiss) {
    const thin = Object.assign(audio.createBiquadFilter(), { type: 'highpass' });
    const quiet = audio.createGain();
    thin.frequency.value = 3500;
    quiet.gain.value = hiss;
    playWide(loop, thin);
    thin.connect(quiet).connect(strong);
  }
  let next = 0;
  strong.gain.value = level * 0.5;
  return () => {
    if (Date.now() < next) return;
    next = Date.now() + 1500 + Math.random() * 3500;
    const gust = Math.random() ** 1.5;
    tone.frequency.setTargetAtTime(low + (high - low) * gust, audio.currentTime, 1.4);
    strong.gain.setTargetAtTime(level * (0.35 + 0.65 * gust), audio.currentTime, 1.2);
  };
}

/** What each kind of weather is made of. */
const KINDS = {
  rain: (volume) => startRain(rainLight, 0.8, volume),
  downpour: async (volume) => {
    await startRain(rainHeavy, 1, volume);
    return startThunder(volume);
  },
  sand: (volume) => startWind({ low: 260, high: 780, level: 2.6, hiss: 0.5 }, volume),
  snow: (volume) => startWind({ low: 180, high: 480, level: 1.9, hiss: 0 }, volume),
};

function start(kind) {
  const bed = { volume: audio.createGain(), change: null };
  bed.volume.gain.value = 0;
  bed.volume.connect(all);
  playing.set(kind, bed);
  new Promise((done) => done(KINDS[kind](bed.volume))).then(
    (change) => (bed.change = change),
    (error) => console.warn('BCGO: this browser cannot play the weather.', error),
  );
}

/** How loud it should be now, from 0 to 1. The game's own volume counts too. */
function volumeNow() {
  const game = clamp(Player.AudioSettings?.Volume ?? 0, 0, 1);
  // Ears hear small steps better when it is quiet.
  return document.hidden ? 0 : (settings.volume / 100) ** 1.5 * game;
}

let broken = false; // no loudspeakers, or a browser that cannot do this

function open() {
  // Browsers only allow sound after the first click or key.
  if (broken || navigator.userActivation?.hasBeenActive === false) return false;
  try {
    audio = new AudioContext();
  } catch (error) {
    broken = true;
    console.warn('BCGO: there is no sound here.', error);
    return false;
  }
  ears = Object.assign(audio.createBiquadFilter(), { type: 'lowpass' });
  all = audio.createGain();
  all.gain.value = 0;
  all.connect(ears).connect(audio.destination);
  return true;
}

let looked = 0,
  heard = null,
  quietSince = 0,
  watch = 0;

/**
 * Called in every frame, with what the room sounds like.
 * @param {'rain' | 'downpour' | 'sand' | 'snow' | null} kind
 */
export function hearWeather(kind) {
  const now = Date.now();
  if (kind === heard && now - looked < OFTEN) return;
  looked = now;
  heard = kind;
  const [hears, highest] = EARS[clamp(Player.GetDeafLevel?.() ?? 0, 0, EARS.length - 1)];
  const loud = kind ? volumeNow() * hears : 0;
  if (!audio && !(loud > 0 && open())) return;
  if (loud > 0) {
    quietSince = 0;
    if (audio.state === 'suspended') audio.resume();
    if (!playing.has(kind)) start(kind);
  } else if (audio.state === 'running') {
    quietSince ||= now;
    if (now - quietSince > 5000) audio.suspend(); // costs nothing while nothing is heard
  }
  for (const [name, bed] of playing) {
    bed.volume.gain.setTargetAtTime(name === kind ? 1 : 0, audio.currentTime, 0.7);
    if (name === kind) bed.change?.();
  }
  all.gain.setTargetAtTime(loud, audio.currentTime, loud > 0 ? 0.25 : 0.5);
  ears.frequency.setTargetAtTime(highest, audio.currentTime, 0.2);
  // When the game stops drawing, nobody tells us that the rain is over.
  clearTimeout(watch);
  watch = setTimeout(() => {
    heard = undefined;
    all.gain.setTargetAtTime(0, audio.currentTime, 0.5);
    watch = setTimeout(() => audio.suspend(), 4000);
  }, 1500);
}
