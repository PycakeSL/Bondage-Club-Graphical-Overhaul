// Turns the packed recordings into sounds that can play for ever.

/** @param {string} packed the file as base64 */
const unpack = (audio, packed) =>
  audio.decodeAudioData(Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)).buffer);

/** Makes a sound as loud as every other one, and lets its end flow into its start. */
function endless(audio, sound, overlap = 2) {
  const samples = sound.getChannelData(0);
  const both = Math.round(overlap * sound.sampleRate),
    length = samples.length - both;
  const loop = audio.createBuffer(1, length, sound.sampleRate);
  const out = loop.getChannelData(0);
  let power = 0;
  for (let i = 0; i < length; i++) {
    const t = Math.min(1, i / both);
    out[i] = samples[i] * Math.sqrt(t) + (t < 1 ? samples[length + i] * Math.sqrt(1 - t) : 0);
    power += out[i] ** 2;
  }
  const even = 0.1 / Math.sqrt(power / length + 1e-9);
  for (let i = 0; i < length; i++) out[i] *= even;
  return loop;
}

/** A recording of something steady, such as rain. */
export const loopOf = async (audio, packed) => endless(audio, await unpack(audio, packed));

/** A recording that plays once, such as thunder. */
export const onceOf = unpack;

/** Noise that is stronger in the low tones, as wind and surf are. Made here, not recorded. */
export function noise(audio, seconds = 9) {
  const sound = audio.createBuffer(1, seconds * audio.sampleRate, audio.sampleRate);
  const out = sound.getChannelData(0);
  let slow = 0,
    middle = 0;
  for (let i = 0; i < out.length; i++) {
    const white = Math.random() * 2 - 1;
    slow += (white - slow) * 0.01;
    middle += (white - middle) * 0.12;
    out[i] = slow * 3 + middle + white * 0.12;
  }
  return endless(audio, sound);
}
