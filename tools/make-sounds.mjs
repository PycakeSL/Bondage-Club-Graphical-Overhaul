// Makes the short clips in src/sound/ from the full recordings. src/sound/README.md says
// where those are from, and what this changes. They are not in this repository.
//   node tools/make-sounds.mjs <folder with the recordings>
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

/** The file it is made from, which seconds of it, how loud its loudest part gets, and bits per second. */
const CLIPS = {
  'rain-light': { from: 10, seconds: 26, bits: 36_000 },
  'rain-heavy': { from: 10, seconds: 26, bits: 36_000 },
  'thunder-far': { from: 0, seconds: 14, bits: 28_000 },
  'thunder-roll': { from: 0, seconds: 14, bits: 28_000 },
};
const folder = process.argv[2];
if (!folder) throw new Error('Name the folder with the recordings.');

/** Runs in the browser: one channel, a part of the recording, packed as Opus. */
async function pack({ base64, from, seconds, bits }) {
  const RATE = 48_000;
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const full = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes.buffer);
  const start = Math.min(from, Math.max(0, full.duration - seconds)),
    length = Math.min(seconds, full.duration - start);
  const once = new OfflineAudioContext(1, Math.round(length * RATE), RATE);
  const player = Object.assign(once.createBufferSource(), { buffer: full });
  player.connect(once.destination);
  player.start(0, start);
  const samples = (await once.startRendering()).getChannelData(0);
  const packets = [];
  let head = null;
  const encoder = new AudioEncoder({
    output(chunk, meta) {
      if (meta?.decoderConfig?.description) head ??= new Uint8Array(meta.decoderConfig.description);
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      packets.push(data);
    },
    error: (error) => console.error(error),
  });
  encoder.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1, bitrate: bits });
  encoder.encode(
    new AudioData({
      format: 'f32',
      sampleRate: RATE,
      numberOfFrames: samples.length,
      numberOfChannels: 1,
      timestamp: 0,
      data: samples,
    }),
  );
  await encoder.flush();
  return {
    head: [...(head ?? [])],
    packets: packets.map((data) => [...data]),
    frames: samples.length,
    whole: full.duration,
    loudest: samples.reduce((most, v) => Math.max(most, Math.abs(v)), 0),
  };
}

/** The checksum of an Ogg page. */
function sumOf(page) {
  let sum = 0;
  for (const byte of page) {
    sum ^= byte << 24;
    for (let bit = 0; bit < 8; bit++) sum = sum & 0x80000000 ? (sum << 1) ^ 0x04c11db7 : sum << 1;
  }
  return sum >>> 0;
}

/** Puts Opus packets into an Ogg file (RFC 3533 and RFC 7845). */
function ogg({ head, packets, frames }) {
  const pages = [];
  const page = (list, position, kind) => {
    const sizes = list.flatMap(({ length }) => [
      ...Array(Math.floor(length / 255)).fill(255),
      length % 255,
    ]);
    const start = Buffer.alloc(27);
    start.write('OggS');
    start[5] = kind; // 2 is the first page, 4 the last
    start.writeBigInt64LE(BigInt(position), 6);
    start.writeUInt32LE(1, 14);
    start.writeUInt32LE(pages.length, 18);
    start[26] = sizes.length;
    const whole = Buffer.concat([start, Buffer.from(sizes), ...list]);
    whole.writeUInt32LE(sumOf(whole), 22);
    pages.push(whole);
  };
  const first = Buffer.from(head);
  const skip = first.readUInt16LE(10); // what the packer needs to get going
  page([first], 0, 2);
  const tags = Buffer.alloc(20);
  tags.write('OpusTags');
  tags.writeUInt32LE(4, 8);
  tags.write('BCG+', 12);
  page([tags], 0, 0);
  const FRAME = 960; // samples in a packet of 20 milliseconds
  for (let i = 0; i < packets.length; i += 50) {
    const last = i + 50 >= packets.length;
    const position = last ? Math.min(packets.length * FRAME, frames + skip) : (i + 50) * FRAME;
    page(
      packets.slice(i, i + 50).map((data) => Buffer.from(data)),
      position,
      last ? 4 : 0,
    );
  }
  return Buffer.concat(pages);
}

const browser = await chromium.launch();
const page = await browser.newPage();
page.on('console', (message) => console.log(message.text()));
// The packer is only there on pages that count as safe.
await page.route('https://localhost/', (route) =>
  route.fulfill({ body: '<!doctype html>', contentType: 'text/html' }),
);
await page.goto('https://localhost/');
for (const [name, clip] of Object.entries(CLIPS)) {
  const base64 = (await readFile(join(folder, `${name}.ogg`))).toString('base64');
  const packed = await page.evaluate(pack, { base64, ...clip });
  const file = ogg(packed);
  await writeFile(fileURLToPath(new URL(`../src/sound/${name}.opus`, import.meta.url)), file);
  console.log(
    `${name}: ${(packed.frames / 48_000).toFixed(1)} of ${packed.whole.toFixed(1)} seconds, ` +
      `${Math.round(file.length / 1024)} kB, loudest ${packed.loudest.toFixed(2)}`,
  );
}
await browser.close();
