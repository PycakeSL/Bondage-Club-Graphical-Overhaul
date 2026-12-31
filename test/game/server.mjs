// Serves a local clone of the game, offline from its real servers. Files the
// sparse clone lacks (mostly pictures) are fetched from the clone's git remote
// the first time they are asked for, and kept in a cache folder.
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';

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

// Stands in for socket.io, so the game never opens a connection.
const FAKE_SOCKET = `window.io = () => {
	const handlers = {};
	const socket = { connected: true, sent: [], handlers, io: { on() {} },
		on(name, fn) { (handlers[name] ??= []).push(fn); return socket; }, once() { return socket; }, off() { return socket; },
		emit(name, data) { socket.sent.push([name, data]); return socket; }, disconnect() {}, connect() {} };
	return (window.fakeSocket = socket);
};`;

/** The header with which every window of the game says which one it is. */
export const WINDOW = 'x-window';
const answering = new Set();

/** What a window has asked for and not got yet. */
export const openRequests = (window) =>
  [...answering].filter((open) => open.window === window).map(({ path }) => path);

export async function startServer({ game, cache, port = 0 }) {
  const running = new Map();
  let active = 0;
  const queue = [];
  const missing = new Set(); // what the game does not have either; asking again only costs time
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
    if (missing.has(path)) return null;
    const start = Date.now();
    const body = await fromGit(path);
    if (process.env.TRACE)
      console.log(
        `      ${Date.now() - start} ms from git, ${body ? 'found' : 'missing'}: ${path}`,
      );
    if (!body) missing.add(path);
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
    if (!running.has(path))
      running.set(
        path,
        load(path).finally(() => running.delete(path)),
      );
    const open = { window: request.headers[WINDOW], path };
    answering.add(open);
    const body = await running.get(path);
    answering.delete(open);
    if (!body) return response.writeHead(404).end();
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
