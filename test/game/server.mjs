// Serves a local clone of the game, offline from its real servers. Files the
// sparse clone lacks (mostly pictures) are fetched from the clone's git remote
// the first time they are asked for, and kept in a cache folder.
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { widen } from './wider-pictures.mjs';

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.csv': 'text/plain',
  '.txt': 'text/plain',
  '.json': 'application/json',
  '.mp3': 'audio/mpeg',
};

// Stands in for socket.io, so the game never opens a connection. A search for rooms gets an
// answer, or the game would say after a while that the server does not answer.
const FAKE_SOCKET = `window.io = () => {
	const handlers = {};
	let onFound = null;
	const socket = { connected: true, sent: [], handlers, io: { on() {} },
		on(name, fn) { (handlers[name] ??= []).push(fn); return socket; },
		once(name, fn) { if (name === 'ChatRoomSearchResult') onFound = fn; return socket; }, off() { return socket; },
		emit(name, data) {
			socket.sent.push([name, data]);
			if (name === 'ChatRoomSearch') setTimeout(() => { onFound?.(window.fakeRooms ?? []); onFound = null; });
			return socket;
		}, disconnect() {}, connect() {} };
	return (window.fakeSocket = socket);
};`;

/** The header with which every window of the game says which one it is. */
export const WINDOW = 'x-window';
/** At the end of its name: pictures of characters are wider in it, as with some addons. */
export const WIDE = ' (wide)';
const answering = new Set();

/** What a window has asked for and not got yet. */
export const openRequests = (window) =>
  [...answering].filter((open) => open.window === window).map(({ path }) => path);

export async function startServer({ game, cache, port = 0 }) {
  const files = new Map(); // what a game has asked for before, also when there is no such file
  let active = 0;
  const queue = [];
  const fetched = [];

  const fromGit = (path) =>
    new Promise((resolve) => {
      const run = () => {
        active++;
        execFile(
          'git',
          ['-C', game, 'cat-file', 'blob', `HEAD:BondageClub/${path}`],
          { encoding: 'buffer', maxBuffer: 64 << 20, timeout: 12_000 },
          (error, out) => {
            active--;
            queue.shift()?.();
            resolve(error ? null : out);
          },
        );
      };
      if (active < 8) run();
      else queue.push(run);
    });

  async function load(path) {
    for (const root of [join(game, 'BondageClub'), cache]) {
      try {
        return await readFile(join(root, path));
      } catch {
        /* try the next place */
      }
    }
    const start = Date.now();
    const body = await fromGit(path);
    if (process.env.TRACE)
      console.log(
        `      ${Date.now() - start} ms from git, ${body ? 'found' : 'missing'}: ${path}`,
      );
    if (body) {
      fetched.push(path);
      await mkdir(dirname(join(cache, path)), { recursive: true });
      await writeFile(join(cache, path), body);
    }
    return body;
  }

  const server = createServer(async (request, response) => {
    let path =
      decodeURIComponent(new URL(request.url, 'http://x').pathname).slice(1) || 'index.html';
    path = normalize(path).replaceAll('\\', '/');
    if (path.startsWith('..')) return response.writeHead(403).end();
    if (path.endsWith('socket.io.min.js'))
      return response.writeHead(200, { 'content-type': 'text/javascript' }).end(FAKE_SOCKET);
    if (!files.has(path)) files.set(path, load(path));
    const open = { window: request.headers[WINDOW], path };
    answering.add(open);
    let body = await files.get(path);
    answering.delete(open);
    if (!body) return response.writeHead(404).end();
    if (open.window?.endsWith(WIDE)) body = widen(path, body);
    response
      .writeHead(200, {
        'content-type': TYPES[extname(path)] ?? 'application/octet-stream',
        'access-control-allow-origin': '*',
        'access-control-allow-headers': WINDOW,
      })
      .end(body);
  });
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}/`,
    fetched,
    close: () => server.close(),
  };
}
