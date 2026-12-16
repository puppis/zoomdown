/**
 * A deck drawn for an AI assistant (bin/mcp.mjs): a preview server of its own, not listed among
 * the previews, and the deck's page in Chrome, Chromium or Edge without a window. The browser is
 * found and driven as the design skill's check_deck.mjs does, over a pipe, so that it quits with
 * the program that started it. The page stays loaded between calls; after a save it reloads as a
 * preview does, and a call made after the save waits for that reload.
 */
import { execFile, spawn } from 'node:child_process';
import { connect as netConnect } from 'node:net';
import { appSocket } from './app-socket.mjs';
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** The design skill's checks, which the tools run as the skill does. */
export const SKILL_SCRIPTS = join(packageRoot, 'editing', 'skills', 'zoomdown-slide-design', 'scripts');
/** The width the page is drawn at; pictures are scaled from it. */
export const BASE_WIDTH = 1600;
/** The width of the pictures compared by `changes`, and of their old copies. */
const LOOK_WIDTH = 800;
/** The widest picture an assistant is sent: Claude scales larger ones down. */
export const MAX_WIDTH = 1568;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// ---------------------------------------------------------------------------
// The browser
// ---------------------------------------------------------------------------

/** An executable of that name on the PATH, or null. */
function onPath(name, env = process.env, platform = process.platform) {
  const extensions = platform === 'win32' ? (env.PATHEXT ?? '.EXE;.CMD;.BAT').split(';') : [''];
  for (const folder of (env.PATH ?? '').split(delimiter)) {
    for (const extension of extensions) {
      const candidate = join(folder, name + extension);
      try { if (statSync(candidate).isFile()) return candidate; } catch { /* not there */ }
    }
  }
  return null;
}

/** The browsers Playwright and Puppeteer download, newest first. */
function downloadedBrowsers(env, home) {
  const roots = [
    env.PLAYWRIGHT_BROWSERS_PATH,
    join(home, '.cache', 'ms-playwright'),
    join(home, 'Library', 'Caches', 'ms-playwright'),
    env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'ms-playwright'),
    join(home, '.cache', 'puppeteer', 'chrome'),
    join(home, '.cache', 'puppeteer', 'chrome-headless-shell'),
  ].filter(Boolean);
  const inside = [
    'chrome-linux/chrome', 'chrome-linux64/chrome', 'chrome-linux/headless_shell', 'chrome-headless-shell-linux64/chrome-headless-shell',
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'chrome-win/chrome.exe', 'chrome-win64/chrome.exe',
  ];
  const found = [];
  for (const root of roots) {
    let entries = [];
    try { entries = readdirSync(root).sort().reverse(); } catch { continue; }
    for (const entry of entries) for (const tail of inside) found.push(join(root, entry, tail));
  }
  return found;
}

/**
 * The browser to draw decks with: `given` (or the CHROME variable), else Chrome, Chromium or Edge
 * in their usual places, on the PATH, or as Playwright or Puppeteer downloaded them. Null when
 * there is none.
 */
export function findChrome({ given = null, env = process.env, home = homedir(), platform = process.platform, exists = existsSync } = {}) {
  const named = given ?? env.CHROME ?? null;
  if (named) return exists(named) ? named : null;
  const places = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    join(home, 'Applications', 'Google Chrome.app', 'Contents', 'MacOS', 'Google Chrome'),
    env.PROGRAMFILES && join(env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    env['PROGRAMFILES(X86)'] && join(env['PROGRAMFILES(X86)'], 'Google', 'Chrome', 'Application', 'chrome.exe'),
    env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    env['PROGRAMFILES(X86)'] && join(env['PROGRAMFILES(X86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  ].filter(Boolean);
  for (const place of places) if (exists(place)) return place;
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome', 'microsoft-edge', 'msedge', 'headless_shell', 'chrome-headless-shell']) {
    const found = onPath(name, env, platform);
    if (found) return found;
  }
  for (const place of downloadedBrowsers(env, home)) if (exists(place)) return place;
  return null;
}

/** A minimal DevTools protocol client over the browser's pipe, where each message ends with a NUL. */
export function connect(output, input) {
  let next = 0;
  let closed = false;
  const pending = new Map();
  const listeners = [];
  const receive = (message) => {
    if (message.id && pending.has(message.id)) {
      const { done, reject, method } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(`${method}: ${message.error.message}`));
      else done(message.result);
    } else if (message.method) for (const listener of listeners) listener(message);
  };
  let parts = [];
  input.setEncoding('utf8');
  input.on('data', (chunk) => {
    let start = 0;
    for (let end = chunk.indexOf('\0'); end >= 0; end = chunk.indexOf('\0', start)) {
      parts.push(chunk.slice(start, end));
      receive(JSON.parse(parts.join('')));
      parts = [];
      start = end + 1;
    }
    if (start < chunk.length) parts.push(chunk.slice(start));
  });
  const shut = () => {
    closed = true;
    for (const { reject, method } of pending.values()) reject(new Error(`${method}: the browser closed`));
    pending.clear();
  };
  input.on('close', shut);
  input.on('error', shut);
  output.on('error', shut);
  const send = (method, params = {}, sessionId = undefined) => new Promise((done, reject) => {
    if (closed) { reject(new Error(`${method}: the browser closed`)); return; }
    next += 1;
    pending.set(next, { done, reject, method });
    output.write(`${JSON.stringify({ id: next, method, params, sessionId })}\0`);
  });
  return { send, listeners, close: () => output.end(), get closed() { return closed; } };
}

/** The player without its header, footer and outline: the slide area fills the window, as in full screen. */
const BARE_PLAYER = `(() => {
  const add = () => {
    const style = document.createElement('style');
    style.textContent = '.zd-app > aside, .zd-app header, .zd-app footer { display: none !important; }';
    document.head.append(style);
  };
  if (document.head) add(); else document.addEventListener('DOMContentLoaded', add);
})()`;

/** The page's state: 'ready', 'error:<message>' or 'wait'. */
const PAGE_STATE = `(() => {
  const error = document.querySelector('p.error[role=alert]');
  if (error && !error.hidden && error.textContent.trim()) return 'error:' + error.textContent.trim();
  const crash = [...document.body?.children ?? []].find((node) => node.tagName === 'PRE');
  if (crash && crash.textContent.trim()) return 'error:' + crash.textContent.trim();
  const z = window.zoomdown;
  return z && z.presenter && z.navigation && z.player && z.navigation.clips.length ? 'ready' : 'wait';
})()`;

/**
 * A page of a browser: commands for it, its errors, and when it last started to load. `send`
 * runs a DevTools command; `subscribe` calls back with each of the page's events.
 */
class Tab {
  constructor(send, subscribe, handle) {
    this.sendCommand = send;
    this.handle = handle;
    this.errors = [];
    this.navigatedAt = 0;
    subscribe((method, params) => {
      if (method === 'Page.frameNavigated' && !params.frame.parentId) {
        this.navigatedAt = Date.now();
        this.errors = [];
      } else if (method === 'Runtime.exceptionThrown') {
        const details = params.exceptionDetails;
        this.errors.push(details.exception?.description ?? details.text);
      } else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
        this.errors.push(params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '));
      }
    });
  }

  send(method, params = {}) {
    return this.sendCommand(method, params);
  }

  async evaluate(expression) {
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }
}

/**
 * Remove what runs that stopped abruptly left in the temporary folder over a day ago: browser
 * profiles and pictures (`prefixes` of their names).
 */
export function removeOldFolders(prefixes = ['zoomdown-mcp-', 'zoomdown-pictures-'], folder = tmpdir(), now = Date.now()) {
  let entries = [];
  try { entries = readdirSync(folder); } catch { return; }
  for (const entry of entries) {
    if (!prefixes.some((prefix) => entry.startsWith(prefix))) continue;
    const path = join(folder, entry);
    try { if (statSync(path).mtimeMs < now - 24 * 3600 * 1000) rmSync(path, { recursive: true, force: true }); } catch { /* in use or gone */ }
  }
}

/** Chrome, Chromium or Edge without a window, with a profile of its own that goes when it quits. */
export class Browser {
  constructor({ chrome = null, log = () => {} } = {}) {
    this.chrome = chrome;
    this.log = log;
    this.process = null;
    this.client = null;
    this.profile = null;
  }

  async start() {
    const path = findChrome({ given: this.chrome });
    if (!path) throw new Error(this.chrome ? `No browser at ${this.chrome}.` : 'No Chrome, Chromium or Edge found: install one, or name it with zoomdown mcp --chrome PATH (or the CHROME variable).');
    this.profile = mkdtempSync(join(tmpdir(), 'zoomdown-mcp-'));
    const flags = [
      '--headless=new', '--remote-debugging-pipe', `--user-data-dir=${this.profile}`, '--no-first-run', '--no-default-browser-check',
      '--hide-scrollbars', '--mute-audio', `--window-size=${BASE_WIDTH},${Math.round(BASE_WIDTH * 9 / 16)}`,
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    ];
    // Containers: no sandbox for root, a small /dev/shm, and no GPU for WebGL.
    if (process.platform === 'linux') flags.push('--disable-dev-shm-usage', '--enable-unsafe-swiftshader');
    if (process.getuid?.() === 0) flags.push('--no-sandbox');
    const child = spawn(path, [...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
    this.process = child;
    let errors = '';
    child.stderr.on('data', (chunk) => { errors = (errors + chunk).slice(-4000); });
    this.client = connect(child.stdio[3], child.stdio[4]);
    const started = await Promise.race([
      this.client.send('Browser.getVersion').then(() => true, () => false),
      sleep(30_000).then(() => false),
    ]);
    if (!started) {
      await this.close();
      throw new Error(`The browser (${path}) did not start:\n${errors.slice(-1500)}`);
    }
    this.log(`browser: ${path}`);
  }

  /** Chrome draws the deck. */
  get kind() {
    return 'chrome';
  }

  get closed() {
    return !this.client || this.client.closed;
  }

  /** A new page, at `url`. */
  async tab(url = 'about:blank') {
    const { targetId } = await this.client.send('Target.createTarget', { url });
    const { sessionId } = await this.client.send('Target.attachToTarget', { targetId, flatten: true });
    const client = this.client;
    return new Tab((method, params) => client.send(method, params, sessionId), (listener) => {
      client.listeners.push((message) => { if (message.sessionId === sessionId) listener(message.method, message.params); });
    }, targetId);
  }

  async closeTab(tab) {
    try { await this.client.send('Target.closeTarget', { targetId: tab.handle }); } catch { /* gone */ }
  }

  async close() {
    const child = this.process;
    if (child && child.exitCode === null) {
      const quit = new Promise((done) => child.once('exit', done));
      try { await this.client?.send('Browser.close'); } catch { /* already closing */ }
      this.client?.close();
      await Promise.race([quit, sleep(5000)]);
      if (child.exitCode === null) child.kill();
    }
    this.process = null;
    if (this.profile) {
      try { rmSync(this.profile, { recursive: true, force: true }); } catch { /* still held */ }
      this.profile = null;
    }
  }
}

/**
 * The ZoomDown app's hidden windows, as a browser (desktop/assistant.mjs): the same commands go
 * over the app's socket, one JSON message to a line.
 */
export class AppBrowser {
  constructor({ path = appSocket(), log = () => {} } = {}) {
    this.path = path;
    this.log = log;
    this.socket = null;
    this.next = 0;
    this.pending = new Map();
    this.listeners = new Map();
    this.ended = false;
  }

  get kind() {
    return 'app';
  }

  get closed() {
    return this.ended;
  }

  /** Connect to the running app; throws when no app answers within `timeout` milliseconds. */
  async start(timeout = 1500) {
    const socket = await new Promise((done, fail) => {
      const attempt = netConnect(this.path);
      const timer = setTimeout(() => { attempt.destroy(); fail(new Error('the app did not answer')); }, timeout);
      attempt.once('connect', () => { clearTimeout(timer); done(attempt); });
      attempt.once('error', (error) => { clearTimeout(timer); fail(error); });
    });
    this.socket = socket;
    let buffer = '';
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => {
      buffer += chunk;
      for (let end = buffer.indexOf('\n'); end >= 0; end = buffer.indexOf('\n')) {
        const message = JSON.parse(buffer.slice(0, end));
        buffer = buffer.slice(end + 1);
        if (message.event) {
          this.listeners.get(message.event.tab)?.(message.event.method, message.event.params);
        } else if (this.pending.has(message.id)) {
          const { done, fail, what } = this.pending.get(message.id);
          this.pending.delete(message.id);
          if (message.error) fail(new Error(`${what}: ${message.error.message}`));
          else done(message.result);
        }
      }
    });
    const end = () => {
      this.ended = true;
      for (const { fail, what } of this.pending.values()) fail(new Error(`${what}: the ZoomDown app closed`));
      this.pending.clear();
    };
    socket.on('close', end);
    socket.on('error', end);
    const hello = await this.request({ op: 'hello' });
    this.log(`drawn by the ZoomDown app ${hello.version}`);
    return this;
  }

  request(message) {
    return new Promise((done, fail) => {
      const what = message.method ?? message.op;
      if (this.ended || !this.socket) { fail(new Error(`${what}: the ZoomDown app closed`)); return; }
      this.next += 1;
      this.pending.set(this.next, { done, fail, what });
      this.socket.write(`${JSON.stringify({ ...message, id: this.next })}\n`);
    });
  }

  async tab(url = 'about:blank') {
    const { tab } = await this.request({ op: 'open' });
    const page = new Tab((method, params) => this.request({ op: 'send', tab, method, params }), (listener) => { this.listeners.set(tab, listener); }, tab);
    if (url !== 'about:blank') await page.send('Page.navigate', { url });
    return page;
  }

  async closeTab(tab) {
    this.listeners.delete(tab.handle);
    try { await this.request({ op: 'close', tab: tab.handle }); } catch { /* gone */ }
  }

  async close() {
    this.socket?.end();
    this.ended = true;
  }
}

/**
 * The browser to draw a deck in: the ZoomDown app when it runs (no Chrome needed), else Chrome,
 * Chromium or Edge, else the app, started for it when it is installed. `chrome` names a browser
 * and skips the app; `launch` starts the installed app with a deck.
 */
export async function chooseBrowser({ chrome = null, log = () => {}, deckPath = null, launch = null, wait = 40_000 } = {}) {
  if (!chrome) {
    try {
      return await new AppBrowser({ log }).start();
    } catch { /* no app running */ }
  }
  if (chrome || findChrome()) {
    const browser = new Browser({ chrome, log });
    await browser.start();
    return browser;
  }
  if (launch && await launch(deckPath)) {
    const until = Date.now() + wait;
    while (Date.now() < until) {
      try {
        const browser = await new AppBrowser({ log }).start();
        browser.started = true;
        return browser;
      } catch { await sleep(500); }
    }
    throw new Error('The ZoomDown app started but lent no window in time: try again, or install Chrome.');
  }
  throw new Error('Nothing to draw the deck with: open the ZoomDown app, or install Chrome, Chromium or Edge (or name one with zoomdown mcp --chrome PATH).');
}

// ---------------------------------------------------------------------------
// A deck shown to an assistant
// ---------------------------------------------------------------------------

/** The stops of a deck, as the tools name them: number (from 1), slide id, kind, view and source line. */
const STOPS = `(async () => {
  const z = window.zoomdown;
  const nav = z.navigation;
  const root = (await (await fetch('/__zoomdown/sync', { cache: 'no-store' })).json()).root;
  const { documentPath, sourceOfClip } = await import('/src/player/sync.ts');
  const slides = new Map(nav.slides.map((slide) => [slide.id, slide]));
  // A slide of the markup by its id; another (a page of a PDF, a slide of a module) by its number.
  const name = (slide) => !slide ? '' : slide.key.startsWith('markup:') ? slide.key.slice(7) : 'slide-' + slide.id;
  const where = (location) => location ? { file: documentPath(location.file, root) ?? location.file, line: location.line } : null;
  const seen = new Map();
  const stops = nav.clips.map((clip, index) => {
    const slide = slides.get(clip.slide);
    const id = name(slide);
    const nth = (seen.get(clip.slide) ?? 0) + 1;
    seen.set(clip.slide, nth);
    return { number: index + 1, slide: id, nth, kind: clip.kind, view: (clip.view ?? 0) + 1, source: where(sourceOfClip(nav, index)) };
  });
  const depth = (slide) => { let d = 0; for (let s = slide; s && s.parent !== null; s = slides.get(s.parent)) d += 1; return d; };
  const list = nav.slides.filter((slide) => !slide.placeholder).map((slide) => {
    const own = stops.filter((stop) => stop.slide === name(slide));
    return { id: name(slide), name: slide.name, depth: depth(slide), first: own[0]?.number ?? null, last: own[own.length - 1]?.number ?? null, source: where(slide.source) };
  });
  const r = z.presenter.root;
  return { title: document.title, stops, slides: list, width: r.width, height: r.height, root };
})()`;

/** Compare two pictures in the page: the share of pixels that differ by more than a hint of antialiasing. */
const COMPARE = (a, b) => `(async () => {
  const load = (data) => new Promise((done, fail) => { const image = new Image(); image.onload = () => done(image); image.onerror = fail; image.src = 'data:image/png;base64,' + data; });
  const [one, two] = await Promise.all([load(${JSON.stringify(a)}), load(${JSON.stringify(b)})]);
  if (one.width !== two.width || one.height !== two.height) return 1;
  const pixels = (image) => { const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height; const context = canvas.getContext('2d'); context.drawImage(image, 0, 0); return context.getImageData(0, 0, image.width, image.height).data; };
  const p = pixels(one), q = pixels(two);
  let differ = 0;
  for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) > 40 || Math.abs(p[i + 1] - q[i + 1]) > 40 || Math.abs(p[i + 2] - q[i + 2]) > 40) differ += 1;
  return differ / (p.length / 4);
})()`;

/** The share of a picture's pixels that may differ before a stop counts as changed (antialiasing, a cursor). */
export const CHANGED = 0.0004;

/** The files beside a deck whose saving can change it. */
const SOURCE_FILE = /\.(zd|md|markdown|ya?ml|json|[cm]?[jt]sx?|css|svg|tex|bib)$/i;

/** Whether an error comes from the page reloading under a command, which a second try gets past. */
export function reloadedUnder(error) {
  return /Not attached to an active page|Execution context was destroyed|Cannot find context|Inspected target navigated|Target closed|Session with given id not found/i.test(error?.message ?? '');
}

/** A label for a stop: `12 #intro (view 2)`. */
export function stopLabel(stop) {
  return `${stop.number} #${stop.slide}${stop.view > 1 ? ` (view ${stop.view})` : ''}`;
}

/** The columns and rows of a sheet of `count` pictures, at most `per` to a sheet. */
export function sheetGrid(count, per) {
  const columns = Math.ceil(Math.sqrt(Math.min(count, per)));
  return { columns, rows: Math.ceil(Math.min(count, per) / columns) };
}

/** A page of pictures side by side, each with its label, drawn as one picture. */
function sheetHtml(cells, { columns, rows, width, height }) {
  const escape = (text) => text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  // Each label in a band under its picture, so that it hides nothing of the slide.
  return `<!doctype html><html><body style="margin:0;background:#777;display:grid;grid-template-columns:repeat(${columns},1fr);grid-template-rows:repeat(${rows},1fr);gap:3px;width:${width}px;height:${height}px;box-sizing:border-box;padding:3px">${cells.map((cell) => `<div style="display:flex;flex-direction:column;min-height:0;background:#fff"><img src="data:image/png;base64,${cell.data}" style="flex:1;min-height:0;width:100%;object-fit:contain;display:block"><div style="flex:none;font:bold 15px/22px sans-serif;color:#fff;background:#333;padding:0 6px;white-space:nowrap;overflow:hidden">${escape(cell.label)}</div></div>`).join('')}</body></html>`;
}

/**
 * One deck, served and drawn for an assistant. `open` starts the server and the browser; the
 * other methods wait for the page to show the deck as saved, then read or picture it.
 */
export class DeckSession {
  /**
   * `browser`, when given, lends the browser to draw in (a function of the deck's path that
   * resolves with it), shared with other decks: the session then opens and closes only its own
   * tabs. Without it, the session chooses a browser of its own and closes it with itself.
   */
  constructor(deckPath, { chrome = null, log = () => {}, startPreview, parseArgs, launch = null, browser = null } = {}) {
    this.deckPath = deckPath;
    this.chrome = chrome;
    this.launch = launch;
    this.lend = browser;
    this.log = log;
    this.startPreview = startPreview;
    this.parseArgs = parseArgs;
    this.preview = null;
    this.browser = null;
    this.page = null;
    /** When a save last made the server reload the pages. */
    this.changedAt = 0;
    /** The page load the state below was read for. */
    this.readFor = -1;
    this.state = 'wait';
    this.info = null;
    /** The last look of each stop, by slide and order on it: its picture's data, for `changes`. */
    this.looked = new Map();
  }

  async open() {
    const options = { ...this.parseArgs([]), positional: [this.deckPath], port: 0, strictPort: false, editor: null, noEditor: 'There is no editor here: this deck is open for an assistant.', register: false, onReload: () => { this.changedAt = Date.now(); } };
    // Vite ends the program when its input ends or on SIGTERM; here the program closes the browser
    // and the server itself first (bin/mcp.mjs), so Vite's own handlers are taken off again.
    const before = { end: new Set(process.stdin.listeners('end')), term: new Set(process.listeners('SIGTERM')) };
    this.preview = await this.startPreview(options);
    for (const listener of process.stdin.listeners('end')) if (!before.end.has(listener)) process.stdin.off('end', listener);
    for (const listener of process.listeners('SIGTERM')) if (!before.term.has(listener)) process.off('SIGTERM', listener);
    if (this.preview.kind === 'page') throw new Error(`${this.deckPath} is a web page that ZoomDown exported: open the deck it was made from instead.`);
    this.browser = this.lend ? await this.lend(this.deckPath) : await chooseBrowser({ chrome: this.chrome, log: this.log, deckPath: this.deckPath, launch: this.launch });
    this.page = await this.browser.tab();
    await this.page.send('Runtime.enable');
    await this.page.send('Page.enable');
    await this.page.send('Page.addScriptToEvaluateOnNewDocument', { source: BARE_PLAYER });
    await this.page.send('Emulation.setDeviceMetricsOverride', { width: BASE_WIDTH, height: Math.round(BASE_WIDTH * 9 / 16), deviceScaleFactor: 1, mobile: false });
    await this.page.send('Page.navigate', { url: this.preview.url });
    await this.fresh();
  }

  async close() {
    if (this.lend) {
      // A browser shared with other decks stays: only this deck's tabs close.
      for (const tab of [this.page, this._comparer]) if (tab && this.browser && !this.browser.closed) await this.browser.closeTab(tab).catch(() => undefined);
    } else {
      await this.browser?.close().catch(() => undefined);
    }
    await this.preview?.server.close().catch(() => undefined);
    this.browser = null;
    this.preview = null;
    this.page = null;
    this._comparer = null;
  }

  /**
   * Wait until the page shows the deck as last saved: a save sends the page a reload, which this
   * waits for (or makes, when the page missed it), then for the deck to be ready or to show its
   * error. Resolves with the state: 'ready' or 'error:<message>'.
   */
  async fresh(timeout = 45_000) {
    const deadline = Date.now() + timeout;
    // A browser shared by several decks draws only the tab in front (the app's hidden windows draw each).
    if (this.lend) await this.page.send('Page.bringToFront').catch(() => undefined);
    for (;;) {
      if (Date.now() > deadline) throw new Error('The deck did not load in time: check its errors, or open it again.');
      const page = this.page;
      // A file saved after the page loaded makes it stale even before the server notices the save.
      const saved = this.newestSave();
      if (saved > page.navigatedAt && saved > this.changedAt) this.changedAt = saved;
      // A burst of saves (an editor writes, then renames) settles first.
      if (this.changedAt && Date.now() - this.changedAt < 250) { await sleep(60); continue; }
      if (this.changedAt > page.navigatedAt) {
        const waitUntil = this.changedAt + 4000;
        while (this.changedAt > page.navigatedAt && Date.now() < waitUntil) await sleep(50);
        if (this.changedAt > page.navigatedAt) await page.send('Page.reload', { ignoreCache: true }).catch(() => undefined);
        continue;
      }
      if (this.readFor === page.navigatedAt) return this.state;
      const loading = page.navigatedAt;
      let state = 'wait';
      while (state === 'wait' && Date.now() < deadline && page.navigatedAt === loading && !(this.changedAt > loading)) {
        await sleep(150);
        try { state = await page.evaluate(PAGE_STATE); } catch { state = 'wait'; }
      }
      if (page.navigatedAt !== loading || this.changedAt > loading || state === 'wait') continue;
      if (state === 'ready') {
        await page.evaluate('document.fonts.ready.then(() => true)');
        const info = await page.evaluate(STOPS);
        const height = Math.round(BASE_WIDTH * info.height / info.width);
        if (height !== this.height) {
          this.height = height;
          await page.send('Emulation.setDeviceMetricsOverride', { width: BASE_WIDTH, height, deviceScaleFactor: 1, mobile: false });
          await sleep(200);
        }
        this.info = info;
      }
      this.state = state;
      this.readFor = loading;
      return state;
    }
  }

  /** The deck's stops and slides, once it shows; throws with the deck's error when it has one. */
  async deck() {
    const state = await this.fresh();
    if (state.startsWith('error:')) {
      const error = new Error(state.slice(6));
      error.deckError = true;
      throw error;
    }
    return this.info;
  }

  /**
   * When the deck's sources were last saved: the deck file and the source files beside it (the
   * server's own notice of a save comes a moment later, and covers the files elsewhere).
   */
  newestSave() {
    const folder = dirname(this.deckPath);
    let newest = 0;
    // A time ahead of the clock (a file unpacked from elsewhere) would keep the page stale for ever.
    const now = Date.now() + 1000;
    const consider = (file) => {
      try {
        const time = statSync(file).mtimeMs;
        if (time < now) newest = Math.max(newest, time);
      } catch { /* gone */ }
    };
    consider(this.deckPath);
    let entries = [];
    try { entries = readdirSync(folder); } catch { /* gone */ }
    for (const entry of entries) if (SOURCE_FILE.test(entry)) consider(join(folder, entry));
    return Math.floor(newest);
  }

  /** The page's errors since it last loaded (exceptions and console errors), without their stacks. */
  pageErrors() {
    if (!this.page) return [];
    const loadError = this.state.startsWith('error:') ? this.state.slice(6) : null;
    const messages = this.page.errors.map((text) => text.split('\n').filter((line) => !/^\s+at\s/.test(line)).join('\n').trim());
    return [...new Set(messages)].filter((text) => text && !(loadError && text.includes(loadError)));
  }

  /** Go to a stop (from 1) and wait until it is drawn. */
  async goTo(number) {
    await this.page.evaluate(`window.zoomdown.player.goTo(${number - 1}, false).then(() => document.fonts.ready).then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))`);
    await sleep(60);
  }

  /** A picture of the slide area at the stop shown, `width` pixels wide; `region` [left, top, right, bottom] in fractions of it. */
  async capture({ width = 1024, region = null } = {}) {
    const height = this.height ?? Math.round(BASE_WIDTH * 9 / 16);
    if (!region) {
      const scale = Math.min(MAX_WIDTH, width) / BASE_WIDTH;
      const { data } = await this.page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: BASE_WIDTH, height, scale } });
      return data;
    }
    // A part, drawn at twice the pixels so that small text reads.
    const [left, top, right, bottom] = region.map((value) => Math.min(1, Math.max(0, value)));
    if (!(right > left && bottom > top)) throw new Error('region needs left < right and top < bottom, as fractions of the picture (0 to 1)');
    const clip = { x: left * BASE_WIDTH, y: top * height, width: (right - left) * BASE_WIDTH, height: (bottom - top) * height };
    await this.page.send('Emulation.setDeviceMetricsOverride', { width: BASE_WIDTH, height, deviceScaleFactor: 2, mobile: false });
    try {
      await this.page.evaluate('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))');
      await sleep(250);
      const scale = Math.min(1, Math.min(MAX_WIDTH, width) / (clip.width * 2));
      const { data } = await this.page.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale } });
      return data;
    } finally {
      await this.page.send('Emulation.setDeviceMetricsOverride', { width: BASE_WIDTH, height, deviceScaleFactor: 1, mobile: false });
      await this.page.evaluate('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))').catch(() => undefined);
    }
  }

  /** Pictures drawn side by side on one sheet, at `width` pixels. */
  async sheet(cells, { per = cells.length, width = MAX_WIDTH } = {}) {
    const { columns, rows } = sheetGrid(cells.length, per);
    const ratio = (this.height ?? 900) / BASE_WIDTH;
    // Room for each picture at its own proportions, and for its label's band (22 pixels).
    const height = Math.round(width * ratio * (rows / columns) + rows * 22);
    const tab = await this.browser.tab();
    try {
      await tab.send('Page.enable');
      await tab.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      const { frameTree } = await tab.send('Page.getFrameTree');
      await tab.send('Page.setDocumentContent', { frameId: frameTree.frame.id, html: sheetHtml(cells, { columns, rows, width, height }) });
      await tab.evaluate('Promise.all([...document.images].map((image) => image.decode())).then(() => true)');
      const { data } = await tab.send('Page.captureScreenshot', { format: 'png' });
      return data;
    } finally {
      await this.browser.closeTab(tab);
      // The deck's page draws only while it is in front.
      await this.page.send('Page.bringToFront').catch(() => undefined);
    }
  }

  /** The share of pixels that differ between two pictures of the same size, measured in a page of its own. */
  async difference(a, b) {
    const tab = this._comparer ?? (this._comparer = await this.browser.tab());
    try {
      return await tab.evaluate(COMPARE(a, b));
    } finally {
      await this.page.send('Page.bringToFront').catch(() => undefined);
    }
  }

  /**
   * Picture each stop of `stops` small, for `changes`, until `deadline`: their pictures by key
   * (slide id and order on it). The ones left when time runs out are missing from the map.
   */
  async look(stops, deadline) {
    const pictures = new Map();
    for (const stop of stops) {
      if (Date.now() > deadline) break;
      await this.goTo(stop.number);
      pictures.set(`${stop.slide}#${stop.nth}`, await this.capture({ width: LOOK_WIDTH }));
    }
    return pictures;
  }

  /** Run the design skill's lint on the deck's file: its report, or null when Python is missing. */
  lint() {
    const script = join(SKILL_SCRIPTS, 'lint_zd.py');
    if (!/\.(zd|md|markdown)$/i.test(this.deckPath) || !existsSync(script)) return Promise.resolve(null);
    const python = process.platform === 'win32' ? 'python' : 'python3';
    return new Promise((done) => {
      execFile(python, [script, this.deckPath], { timeout: 20_000, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
        if (error && error.code === 'ENOENT') done(null);
        else done(`${stdout}${stderr}`.trim());
      });
    });
  }

  /** The design skill's layout check, read twice a moment apart until it settles. */
  async layoutCheck() {
    const script = readFileSync(join(SKILL_SCRIPTS, 'layout_check.js'), 'utf8');
    let report = '';
    for (let i = 0; i < 8; i += 1) {
      const current = await this.page.evaluate(script);
      if (current === report) break;
      report = current;
      await sleep(400);
    }
    return report;
  }

  /** The stop that shows a line of a file: the forward search the editors use. */
  async locate(file, line) {
    const info = await this.deck();
    // The server names files as they were given, links included; a real path is tried too.
    const given = resolve(dirname(this.deckPath), file);
    const paths = [...new Set([given, realpathOr(given)].map(slashes))];
    const index = await this.page.evaluate(`(async () => {
      const { clipForLine } = await import('/src/player/sync.ts');
      for (const path of ${JSON.stringify(paths)}) {
        const index = clipForLine(window.zoomdown.navigation, path, ${Number(line)}, ${JSON.stringify(info.root)});
        if (index !== null) return index;
      }
      return null;
    })()`);
    return index === null ? null : info.stops[index];
  }
}

function slashes(path) {
  return path.replace(/\\/g, '/');
}

function realpathOr(path) {
  try { return realpathSync(path); } catch { return path; }
}
