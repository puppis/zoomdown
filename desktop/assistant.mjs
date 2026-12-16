/**
 * The app lends hidden windows to `zoomdown mcp`, the tools of AI assistants (bin/mcp.mjs), so
 * that they draw decks with the app's own engine and need no Chrome while the app runs. The tools
 * connect to a socket of the user's own (bin/assistant-socket.mjs) and send, one JSON message to
 * a line, the same DevTools commands they send Chrome; each window's debugger runs them, and its
 * events come back the same way. The windows load only pages of this computer, keep their storage
 * in memory apart from the decks presented, and close with the connection.
 */
import { createServer, connect } from 'node:net';
import { chmodSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { assistantSocket } from '../bin/assistant-socket.mjs';

/** The windows' session: in memory, so that they share no settings or positions with the decks presented. */
export const PARTITION = 'zoomdown-assistant';

/** Whether a hidden window may load `url`: a blank page, or a page of this computer's servers. */
export function allowedUrl(url) {
  return url === 'about:blank' || /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(?:\/|$)/i.test(String(url));
}

/**
 * Whether a DevTools command may go to a hidden window. Commands about the browser and its
 * targets are not the window's to run; a navigation must stay on this computer.
 */
export function allowedCommand(method, params = {}) {
  if (/^(Browser|Target|SystemInfo|Storage|Tethering)\./.test(method)) return false;
  if (method === 'Page.navigate') return allowedUrl(params.url);
  return true;
}

/** A socket path left by an app that did not close: free when nothing answers on it. */
function stale(path) {
  return new Promise((done) => {
    const probe = connect(path);
    probe.once('connect', () => { probe.destroy(); done(false); });
    probe.once('error', () => done(true));
  });
}

/**
 * Listen for the tools. `BrowserWindow` and `session` are Electron's; `version` is the app's.
 * Resolves with `{ path, closeWindows(), close() }`, or null when another copy of the app answers
 * on the socket already.
 */
export async function startAssistantRelay({ BrowserWindow, session, version, log = () => {}, path = assistantSocket() }) {
  const windows = new Set();
  session.fromPartition(PARTITION).setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  const server = createServer((socket) => serve(socket));

  function serve(socket) {
    const own = new Map();
    let next = 0;
    let buffer = '';
    const write = (message) => { if (!socket.destroyed) socket.write(`${JSON.stringify(message)}\n`); };
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => {
      buffer += chunk;
      for (let end = buffer.indexOf('\n'); end >= 0; end = buffer.indexOf('\n')) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        let message;
        try { message = JSON.parse(line); } catch { continue; }
        void handle(message).then(
          (result) => write({ id: message.id, result }),
          (error) => write({ id: message.id, error: { message: error instanceof Error ? error.message : String(error) } }),
        );
      }
    });
    const closeAll = () => {
      for (const window of own.values()) if (!window.isDestroyed()) window.destroy();
      own.clear();
    };
    socket.on('close', closeAll);
    socket.on('error', closeAll);

    async function handle({ op, tab, method, params }) {
      if (op === 'hello') return { app: 'ZoomDown', version };
      if (op === 'open') {
        const window = new BrowserWindow({ show: false, width: 1600, height: 900, title: 'ZoomDown (assistant)', webPreferences: { partition: PARTITION, backgroundThrottling: false, contextIsolation: true, sandbox: true } });
        windows.add(window);
        window.on('closed', () => windows.delete(window));
        window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
        window.webContents.on('will-navigate', (event, url) => { if (!allowedUrl(url)) event.preventDefault(); });
        // The debugger answers only once the window holds a page.
        await window.loadURL('about:blank');
        const debug = window.webContents.debugger;
        debug.attach('1.3');
        next += 1;
        const id = next;
        own.set(id, window);
        debug.on('message', (_event, eventMethod, eventParams) => write({ event: { tab: id, method: eventMethod, params: eventParams } }));
        return { tab: id };
      }
      const window = own.get(tab);
      if (!window || window.isDestroyed()) throw new Error(`no window ${tab}`);
      if (op === 'close') {
        own.delete(tab);
        window.destroy();
        return {};
      }
      if (op !== 'send') throw new Error(`unknown request ${op}`);
      // A hidden window draws without being in front, and must not be brought there.
      if (method === 'Page.bringToFront') return {};
      if (!allowedCommand(method, params)) throw new Error(`${method} is not allowed here`);
      return window.webContents.debugger.sendCommand(method, params ?? {});
    }
  }

  if (process.platform !== 'win32') {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    if (existsSync(path)) {
      if (!(await stale(path))) {
        log('another copy of the app lends windows to assistants already');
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
    log(`no windows for assistants: ${error.message}`);
    return null;
  }
  // Only this user may connect.
  if (process.platform !== 'win32') {
    try { chmodSync(path, 0o600); } catch { /* the folder is the user's own anyway */ }
  }
  log(`windows for assistants at ${path}`);
  const closeWindows = () => {
    for (const window of windows) if (!window.isDestroyed()) window.destroy();
    windows.clear();
  };
  return {
    path,
    closeWindows,
    close() {
      closeWindows();
      server.close();
      if (process.platform !== 'win32') rmSync(path, { force: true });
    },
  };
}
