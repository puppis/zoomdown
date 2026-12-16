/**
 * The running app's socket (bin/app-socket.mjs says where it is), for programs of this user:
 *
 * - `zoomdown open` hands it a deck to show (`show`), so that no second copy of the app starts;
 * - `zoomdown mcp` borrows hidden windows to draw decks in (desktop/assistant.mjs), and, while an
 *   assistant works with its tools, says so (`hello` with `client: 'assistant'`), which the app
 *   shows in its windows for as long as that connection stays open.
 *
 * One JSON message to a line each way; a request carries an `id`, which its answer repeats. Only
 * this user may connect: the socket's folder and the socket itself are the user's alone, and on
 * Windows the pipe is in the user's name.
 */
import { createServer, connect } from 'node:net';
import { chmodSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { appSocket } from '../bin/app-socket.mjs';

/** A socket path left by an app that did not close: free when nothing answers on it. */
function stale(path) {
  return new Promise((done) => {
    const probe = connect(path);
    probe.once('connect', () => { probe.destroy(); done(false); });
    probe.once('error', () => done(true));
  });
}

/**
 * Listen. `version` is the app's; `show(request)` shows a deck and resolves with what to answer;
 * `windows` lends hidden windows (assistantWindows); `assistants(count)` hears how many assistants
 * are connected, each time the number changes. Resolves with `{ path, close() }`, or null when
 * another copy of the app answers on the socket already.
 */
export async function startAppSocket({ version, show, windows = null, assistants = () => {}, log = () => {}, path = appSocket() }) {
  const working = new Set();
  const server = createServer((socket) => {
    let buffer = '';
    const write = (message) => { if (!socket.destroyed) socket.write(`${JSON.stringify(message)}\n`); };
    const borrowed = windows?.connect(write) ?? null;
    const handle = async (message) => {
      if (message.op === 'hello') {
        if (message.client === 'assistant' && !working.has(socket)) {
          working.add(socket);
          assistants(working.size);
        }
        return { app: 'ZoomDown', version };
      }
      if (message.op === 'show') return show(message);
      if (!borrowed) throw new Error(`unknown request ${message.op}`);
      return borrowed.handle(message);
    };
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => {
      buffer += chunk;
      for (let end = buffer.indexOf('\n'); end >= 0; end = buffer.indexOf('\n')) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        let message;
        try { message = JSON.parse(line); } catch { continue; }
        void Promise.resolve().then(() => handle(message)).then(
          (result) => write({ id: message.id, result }),
          (error) => write({ id: message.id, error: { message: error instanceof Error ? error.message : String(error) } }),
        );
      }
    });
    const closed = () => {
      borrowed?.close();
      if (working.delete(socket)) assistants(working.size);
    };
    socket.on('close', closed);
    socket.on('error', closed);
  });

  if (process.platform !== 'win32') {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    if (existsSync(path)) {
      if (!(await stale(path))) {
        log('another copy of the app listens already');
        return null;
      }
      rmSync(path, { force: true });
    }
  }
  try {
    await new Promise((done, fail) => {
      server.once('error', fail);
      server.listen(path, () => { server.off('error', fail); done(); });
    });
  } catch (error) {
    log(`not listening: ${error.message}`);
    return null;
  }
  // Only this user may connect.
  if (process.platform !== 'win32') {
    try { chmodSync(path, 0o600); } catch { /* the folder is the user's own anyway */ }
  }
  log(`listening at ${path}`);
  return {
    path,
    close() {
      windows?.closeAll();
      server.close();
      if (process.platform !== 'win32') rmSync(path, { force: true });
    },
  };
}
