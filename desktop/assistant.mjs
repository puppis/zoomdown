/**
 * The app lends hidden windows to `zoomdown mcp`, the tools of AI assistants (bin/mcp.mjs), so
 * that they draw decks with the app's own engine and need no Chrome while the app runs. The tools
 * reach the app through its socket (desktop/app-socket.mjs) and send, one JSON message to a line,
 * the same DevTools commands they send Chrome; each window's debugger runs them, and its events
 * come back the same way. The windows load only pages of this computer, keep their storage in
 * memory apart from the decks presented, and close with the connection.
 */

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

/** How long a DevTools screenshot of a hidden window may take before the window's own capture stands in. */
export const SCREENSHOT_WAIT = 4000;

/**
 * The size of a picture as the DevTools protocol makes it: the clip (or the whole emulated
 * screen) at its scale, times the emulated device scale factor.
 */
export function pictureSize(params = {}, metrics = {}) {
  const clip = params.clip ?? { x: 0, y: 0, width: metrics.width ?? 1600, height: metrics.height ?? 900, scale: 1 };
  const factor = (clip.scale ?? 1) * (metrics.deviceScaleFactor || 1);
  return { clip, width: Math.max(1, Math.round(clip.width * factor)), height: Math.max(1, Math.round(clip.height * factor)) };
}

/**
 * The hidden windows. `BrowserWindow` and `session` are Electron's. Each connection of the socket
 * gets its own (`connect(write)`, with `write` sending a message back), which close with it;
 * `closeAll()` closes every one.
 */
export function assistantWindows({ BrowserWindow, session }) {
  const windows = new Set();
  session.fromPartition(PARTITION).setPermissionRequestHandler((_contents, _permission, callback) => callback(false));

  /** The screen each window emulates, as the last Emulation.setDeviceMetricsOverride set it. */
  const metrics = new WeakMap();
  /** Whether DevTools screenshots of hidden windows never answer here (Linux): the window's own capture serves them all, then. */
  let ownCapture = false;

  /** A picture of a hidden window, as Page.captureScreenshot answers it, from Electron's capture of the window. */
  async function capture(window, params) {
    const { clip, width, height } = pictureSize(params, metrics.get(window));
    const [shownWidth, shownHeight] = window.getContentSize();
    const right = Math.ceil(clip.x + clip.width);
    const bottom = Math.ceil(clip.y + clip.height);
    if (right > shownWidth || bottom > shownHeight) {
      window.setContentSize(Math.max(right, shownWidth), Math.max(bottom, shownHeight));
      await new Promise((done) => setTimeout(done, 300));
    }
    const image = await window.webContents.capturePage({ x: Math.floor(clip.x), y: Math.floor(clip.y), width: Math.ceil(clip.width), height: Math.ceil(clip.height) });
    const size = image.getSize();
    const sized = size.width === width && size.height === height ? image : image.resize({ width, height, quality: 'best' });
    return { data: sized.toPNG().toString('base64') };
  }

  /** A screenshot: the DevTools protocol's, unless it does not answer (then the window's own capture, from then on). */
  async function screenshot(window, params) {
    if (!ownCapture) {
      const answer = await Promise.race([
        window.webContents.debugger.sendCommand('Page.captureScreenshot', params ?? {}),
        new Promise((done) => setTimeout(() => done(null), SCREENSHOT_WAIT)),
      ]);
      if (answer) return answer;
      ownCapture = true;
    }
    return capture(window, params ?? {});
  }

  function connect(write) {
    const own = new Map();
    let next = 0;
    async function handle({ op, tab, method, params }) {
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
      if (op !== 'close' && op !== 'send') throw new Error(`unknown request ${op}`);
      const window = own.get(tab);
      if (!window || window.isDestroyed()) throw new Error(`no window ${tab}`);
      if (op === 'close') {
        own.delete(tab);
        window.destroy();
        return {};
      }
      // A hidden window draws without being in front, and must not be brought there.
      if (method === 'Page.bringToFront') return {};
      if (!allowedCommand(method, params)) throw new Error(`${method} is not allowed here`);
      if (method === 'Emulation.setDeviceMetricsOverride') metrics.set(window, params ?? {});
      if (method === 'Page.captureScreenshot') return screenshot(window, params);
      return window.webContents.debugger.sendCommand(method, params ?? {});
    }
    function close() {
      for (const window of own.values()) if (!window.isDestroyed()) window.destroy();
      own.clear();
    }
    return { handle, close };
  }

  function closeAll() {
    for (const window of windows) if (!window.isDestroyed()) window.destroy();
    windows.clear();
  }

  return { connect, closeAll };
}
