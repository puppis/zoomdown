/**
 * Where the running desktop app listens for the zoomdown command (desktop/app-socket.mjs): a
 * socket in a folder of the user's own, or on Windows a named pipe in the user's name. Both ends
 * compute it the same way, so that nothing has to be written down for them to meet.
 *
 * Through it, `zoomdown open` hands a deck to the app that runs (no second copy of the app starts),
 * and `zoomdown mcp` borrows hidden windows to draw decks in.
 */
import { connect } from 'node:net';
import { homedir, tmpdir, userInfo } from 'node:os';
import { posix } from 'node:path';

/** Unix sockets take paths of about 104 bytes at most. */
const SOCKET_PATH_MAX = 100;

export function appSocket({ platform = process.platform, env = process.env, home = homedir(), user = safeUser(), uid = process.getuid?.() ?? 0 } = {}) {
  if (platform === 'win32') return `\\\\.\\pipe\\zoomdown-app-${String(user).replace(/[^\w.-]/g, '_')}`;
  // A socket of macOS or Linux has a path of theirs, whatever system computes it (the tests).
  const folder = platform === 'darwin' ? posix.join(home, 'Library', 'Caches', 'ZoomDown') : env.XDG_RUNTIME_DIR || posix.join(home, '.cache', 'zoomdown');
  const path = posix.join(folder, 'app.sock');
  return Buffer.byteLength(path) <= SOCKET_PATH_MAX ? path : posix.join(tmpdir(), `zoomdown-app-${uid}.sock`);
}

function safeUser() {
  try {
    return userInfo().username;
  } catch {
    return 'user';
  }
}

/**
 * Send one request to the running app and resolve with its answer. Resolves null when no app
 * listens (nothing there, or nothing answers the connection within `connectTimeout`); rejects with
 * the app's error, or when the answer takes longer than `timeout`.
 */
export function askApp(request, { path = appSocket(), connectTimeout = 1500, timeout = 120_000 } = {}) {
  return new Promise((done, fail) => {
    const socket = connect(path);
    let connected = false;
    let buffer = '';
    let settled = false;
    const finish = (action) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      action();
    };
    let timer = setTimeout(() => finish(() => done(null)), connectTimeout);
    socket.once('connect', () => {
      connected = true;
      clearTimeout(timer);
      timer = setTimeout(() => finish(() => fail(new Error('The ZoomDown app did not answer in time.'))), timeout);
      socket.write(`${JSON.stringify({ ...request, id: 1 })}\n`);
    });
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => {
      buffer += chunk;
      const end = buffer.indexOf('\n');
      if (end < 0) return;
      let message;
      try {
        message = JSON.parse(buffer.slice(0, end));
      } catch {
        finish(() => fail(new Error('The ZoomDown app gave an answer that is not JSON.')));
        return;
      }
      if (message.id !== 1) return;
      if (message.error) {
        const error = new Error(message.error.message);
        error.fromApp = true;
        finish(() => fail(error));
      } else finish(() => done(message.result ?? {}));
    });
    socket.once('error', () => finish(() => (connected ? fail(new Error('The ZoomDown app closed the connection.')) : done(null))));
    socket.once('close', () => finish(() => (connected ? fail(new Error('The ZoomDown app closed the connection.')) : done(null))));
  });
}
