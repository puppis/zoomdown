/**
 * `zoomdown mcp`: ZoomDown's tools for AI assistants, through the Model Context Protocol. An
 * assistant (Claude Code, the Claude app, Codex, the ChatGPT app) starts this program and talks
 * to it over its standard input and output: it opens a deck, checks it, and gets pictures of its
 * stops, while it edits the source with its own file tools (or, without any, with the ones here,
 * kept to the deck's folder). See docs/design/ai-tools.md.
 *
 *   zoomdown mcp [--chrome PATH] [--root FOLDER]...   the server (started by the assistant)
 *   zoomdown mcp --config                              the lines that add it to each assistant
 */
import { connect as netConnect } from 'node:net';
import { createInterface } from 'node:readline';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHANGED, DeckSession, MAX_WIDTH, chooseBrowser, reloadedUnder, removeOldFolders, sheetGrid, stopLabel } from './renderer.mjs';
import { appSocket } from './app-socket.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const VERSION = JSON.parse(readFileSync(join(here, '..', 'package.json'), 'utf8')).version;

/** The protocol versions this server speaks, newest first. */
export const PROTOCOL_VERSIONS = ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

/** The version to answer a client with: its own when this server speaks it, else the newest. */
export function negotiate(requested) {
  return PROTOCOL_VERSIONS.includes(requested) ? requested : PROTOCOL_VERSIONS[0];
}

/** What the server tells an assistant when it connects; the design skill says the rest. */
const INSTRUCTIONS = `ZoomDown's tools show a deck of zooming slides as its audience will see it. Open the deck with open_deck, edit its source, then call check (errors and layout, as text) and changes (pictures of only the stops that look different since the last look). Use picture for one stop, at a slide or a source line, and region to read small text; use sheet to look over many slides in one picture. Pictures cost tokens: prefer text, sheets and crops. Several decks may be open at once: the other tools take the deck to work on as deck (its path), the deck used last by default; decks lists them, and the windows of the ZoomDown app the person sees. Assistants with file tools of their own edit with them; read_source, edit_source and write_source are for those without, and reach only the folders of the open decks.`;

// ---------------------------------------------------------------------------
// The protocol: JSON-RPC messages, one per line
// ---------------------------------------------------------------------------

/**
 * The server's end of the protocol. `tools` lists the tools and runs them; `send` writes one
 * message. Calls run one at a time, in the order they came, since they share one page.
 */
export class McpServer {
  constructor({ tools, send, name = 'zoomdown', version = VERSION, instructions = INSTRUCTIONS }) {
    this.tools = tools;
    this.send = send;
    this.info = { name, version };
    this.instructions = instructions;
    this.queue = Promise.resolve();
  }

  /** Handle one line of input; resolves once its answer, if any, is sent. */
  receive(line) {
    if (!line.trim()) return Promise.resolve();
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      this.send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
      return Promise.resolve();
    }
    if (Array.isArray(message)) return Promise.all(message.map((item) => this.handle(item)));
    return this.handle(message);
  }

  async handle(message) {
    const { id, method, params } = message ?? {};
    const answers = id !== undefined && id !== null;
    if (typeof method !== 'string') return;
    const reply = (result) => { if (answers) this.send({ jsonrpc: '2.0', id, result }); };
    const fail = (code, text) => { if (answers) this.send({ jsonrpc: '2.0', id, error: { code, message: text } }); };
    switch (method) {
      case 'initialize':
        reply({ protocolVersion: negotiate(params?.protocolVersion), capabilities: { tools: { listChanged: false } }, serverInfo: this.info, instructions: this.instructions });
        return;
      case 'ping':
        reply({});
        return;
      case 'tools/list':
        reply({ tools: this.tools.list });
        return;
      case 'tools/call': {
        const run = this.queue.then(() => this.call(params?.name, params?.arguments ?? {}));
        this.queue = run.catch(() => undefined);
        reply(await run);
        return;
      }
      default:
        // Notifications (initialized, cancelled) need no answer.
        if (method.startsWith('notifications/')) return;
        fail(-32601, `Method not found: ${method}`);
    }
  }

  /** A tool's result; a failure is a result the assistant reads, not a protocol error. */
  async call(name, args) {
    if (!this.tools.list.some((tool) => tool.name === name)) return { content: [{ type: 'text', text: `There is no tool ${name}.` }], isError: true };
    try {
      return await this.tools.call(name, args);
    } catch (error) {
      return { content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }], isError: true };
    }
  }
}

// ---------------------------------------------------------------------------
// The tools
// ---------------------------------------------------------------------------

const integer = (description, extra = {}) => ({ type: 'integer', description, ...extra });
const string = (description) => ({ type: 'string', description });
const slideList = { type: 'array', items: { type: 'string' }, description: 'Slide ids (with or without #); all slides when left out.' };
/** The deck a tool works on, among those open: every tool but open_deck and decks takes it. */
const deckArgument = string('The deck to work on, by the path open_deck took (absolute, or relative to the folder the assistant runs in), when several are open; the deck used last by default.');
const withDeck = (tool) => ({ ...tool, inputSchema: { ...tool.inputSchema, properties: { deck: deckArgument, ...tool.inputSchema.properties } } });
const portArgument = integer('One window of the ZoomDown app, by the port decks lists, when the deck is open in more than one place (the app, and a browser at another address).', { minimum: 1 });

export const TOOLS = [
  {
    name: 'open_deck',
    description: 'Open a deck (a .zd file, a PDF or a slide module) to check and picture it. Gives its slides with their stops and source lines, and its errors. Decks opened before stay open (up to six; the one used longest ago closes first): the other tools take the deck to work on as deck, the deck used last by default. Opening a deck that is open already only makes it the one in use.',
    inputSchema: { type: 'object', properties: { path: string('The deck file: an absolute path, or one relative to the folder the assistant runs in.') }, required: ['path'] },
  },
  {
    name: 'decks',
    description: 'The decks open for you (by the path the deck argument of the other tools takes, the one in use marked), and the windows of the ZoomDown app the person sees: each with its port, its deck and the stop it shows. Text only.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'close_deck',
    description: 'Close a deck open for you, when you are done with it. The person\'s windows stay as they are.',
    inputSchema: { type: 'object', properties: { deck: deckArgument } },
  },
/* The tools that work on one of the open decks. */
  ...[  {
    name: 'stops',
    description: 'List the stops of the open deck in the order they play: number, slide, view on a slide whose viewport moves, and source line.',
    inputSchema: { type: 'object', properties: { slide: string('Only the stops of this slide (id, with or without #).') } },
  },
  {
    name: 'check',
    description: 'Check the open deck as it is saved now: its markup errors with their lines, the lint, and the layout check (text leaving its slide, overlaps, unreadable tiles, alignment and spacing). Text only, no picture: run it after every edit.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'picture',
    description: 'A picture of the slide area at one stop, as the audience sees it. Name the stop by number, by slide (its last stop, or step), or by a source line (the stop that shows it). region crops a part, drawn at twice the pixels, to read small text.',
    inputSchema: {
      type: 'object',
      properties: {
        stop: integer('The stop number, from 1.', { minimum: 1 }),
        slide: string('A slide id (with or without #): its last stop, unless step says another.'),
        step: integer('With slide: the stop of that slide, from 1.', { minimum: 1 }),
        line: integer('A source line: the stop at which it shows.', { minimum: 1 }),
        file: string('With line: the source file, when it is not the deck file itself.'),
        width: integer(`The picture's width in pixels (256 to ${MAX_WIDTH}); 1024 by default.`, { minimum: 256, maximum: MAX_WIDTH }),
        region: { type: 'array', items: { type: 'number', minimum: 0, maximum: 1 }, minItems: 4, maxItems: 4, description: 'A part of the picture: [left, top, right, bottom], as fractions of its width and height (0 to 1).' },
      },
    },
  },
  {
    name: 'sheet',
    description: 'Many stops in one picture, each labeled with its number and slide: by default the last stop of each slide (the slide with all its clicks played), nine to a sheet. Cheaper than pictures one by one, to look over a deck or a part of it.',
    inputSchema: {
      type: 'object',
      properties: {
        slides: slideList,
        stops: { type: 'array', items: { type: 'integer', minimum: 1 }, description: 'These stops instead, by number.' },
        per_sheet: { type: 'integer', enum: [4, 9, 16], description: 'Pictures to a sheet: 4, 9 (the default) or 16.' },
        page: integer('Which sheet, from 1, when there are more.', { minimum: 1 }),
      },
    },
  },
  {
    name: 'changes',
    description: 'The stops that look different since the last look (when the deck was opened, or the last call of changes), each shown as it was beside how it is now; new and removed stops too. Run it after each edit to see what the edit changed, side effects included.',
    inputSchema: { type: 'object', properties: { slides: slideList } },
  },
  {
    name: 'locate',
    description: 'The stop that shows a source line (the forward search of the editors), and the stops of its slide.',
    inputSchema: { type: 'object', properties: { line: integer('The line, from 1.', { minimum: 1 }), file: string('The source file; the deck file by default.') }, required: ['line'] },
  },
  {
    name: 'current',
    description: 'Which stop the person is looking at in the deck\'s window of the ZoomDown app (or a browser at its address), so that "this slide" means something. Text only: picture shows the stop.',
    inputSchema: { type: 'object', properties: { port: portArgument } },
  },
  {
    name: 'show',
    description: 'Show a stop in the deck\'s window of the ZoomDown app, to point the person at what you mean or ask them to judge it. Name the stop as for picture. The window that shows the deck moves (no other opens); when there is none, the app opens the deck in a window of its own, and starts if it is not running.',
    inputSchema: {
      type: 'object',
      properties: {
        stop: integer('The stop number, from 1.', { minimum: 1 }),
        slide: string('A slide id: its last stop, unless step says another.'),
        step: integer('With slide: the stop of that slide, from 1.', { minimum: 1 }),
        line: integer('A source line: the stop at which it shows.', { minimum: 1 }),
        file: string('With line: the source file, when it is not the deck file itself.'),
        port: portArgument,
      },
    },
  },
  {
    name: 'read_source',
    description: 'For assistants without file tools of their own: read a text file of the deck (inside its folder), with line numbers.',
    inputSchema: { type: 'object', properties: { path: string('The file, relative to the deck\'s folder or absolute.'), offset: integer('The first line, from 1.', { minimum: 1 }), limit: integer('How many lines; 2000 by default.', { minimum: 1 }) }, required: ['path'] },
  },
  {
    name: 'edit_source',
    description: 'For assistants without file tools of their own: replace a piece of text in a file of the deck (inside its folder). old_text must appear exactly once, unless replace_all.',
    inputSchema: { type: 'object', properties: { path: string('The file, relative to the deck\'s folder or absolute.'), old_text: string('The exact text to replace.'), new_text: string('The text to put in its place.'), replace_all: { type: 'boolean', description: 'Replace every occurrence.' } }, required: ['path', 'old_text', 'new_text'] },
  },
  {
    name: 'write_source',
    description: 'For assistants without file tools of their own: write a whole text file inside the deck\'s folder (or a folder given to zoomdown mcp with --root), making it if needed.',
    inputSchema: { type: 'object', properties: { path: string('The file, relative to the deck\'s folder or absolute.'), text: string('Its whole content.') }, required: ['path', 'text'] },
  }
  ].map(withDeck),
];

/** Whether `path` lies inside one of `roots`, following links (for a new file, those of its closest existing folder). */
export function insideRoots(path, roots) {
  const real = (target) => {
    let current = target;
    const rest = [];
    for (;;) {
      try {
        return join(realpathSync(current), ...rest.reverse());
      } catch {
        const parent = dirname(current);
        if (parent === current) return target;
        rest.push(basename(current));
        current = parent;
      }
    }
  };
  const file = real(resolve(path));
  return roots.some((root) => {
    const folder = real(resolve(root));
    return file === folder || file.startsWith(folder.endsWith(sep) ? folder : folder + sep);
  });
}

/** `text` with its lines numbered from `offset`, as tools that read files show them. */
export function numbered(text, offset = 1, limit = 2000) {
  const lines = text.split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  const shown = lines.slice(offset - 1, offset - 1 + limit);
  const width = String(offset + shown.length - 1).length;
  const body = shown.map((line, index) => `${String(offset + index).padStart(width)}\t${line}`).join('\n');
  const more = offset - 1 + shown.length < lines.length ? `\n(lines ${offset} to ${offset + shown.length - 1} of ${lines.length}: read on with offset ${offset + shown.length})` : '';
  return body + more;
}

/** Replace `oldText` by `newText` in `text`: the new text and the line of the first change. Throws when it is missing, or there more than once without `all`. */
export function replaceText(text, oldText, newText, all = false) {
  if (!oldText) throw new Error('old_text is empty: give the text to replace, or write the whole file with write_source.');
  // A file with Windows line ends matches text written with plain ones.
  const crlf = text.includes('\r\n') && !oldText.includes('\r\n');
  const from = crlf ? oldText.replace(/\n/g, '\r\n') : oldText;
  const to = crlf ? newText.replace(/\n/g, '\r\n') : newText;
  const first = text.indexOf(from);
  if (first < 0) throw new Error('old_text is not in the file: read it again and copy the text exactly, spaces and line breaks included.');
  const count = text.split(from).length - 1;
  if (count > 1 && !all) throw new Error(`old_text is in the file ${count} times: give more of the text around it, or set replace_all.`);
  const result = all ? text.split(from).join(to) : text.slice(0, first) + to + text.slice(first + from.length);
  return { text: result, line: text.slice(0, first).split('\n').length, count: all ? count : 1 };
}

const textResult = (text, extra = []) => ({ content: [{ type: 'text', text }, ...extra] });
const image = (data) => ({ type: 'image', data, mimeType: 'image/png' });
const withHash = (id) => id.replace(/^#/, '');
const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1);

/** How many decks stay open at once; opening one more closes the one used longest ago. */
export const MAX_DECKS = 6;

/** How long after the last call the app stops showing that an assistant works with it. */
export const IDLE_AFTER = 10 * 60 * 1000;

/**
 * The tools, on the decks open for the assistant (`sessions`, by path, the one used longest ago
 * first), one of them in use (`session`). They all draw in one browser: the app's hidden windows,
 * or one Chrome without a window. `roots` are more folders write_source may write into.
 */
export class ZoomdownTools {
  constructor({ chrome = null, roots = [], log = () => {}, cwd = process.cwd(), openSession = null, maxDecks = MAX_DECKS, presence = true, socket = null } = {}) {
    this.chrome = chrome;
    /** Whether the tools tell the running app that an assistant works with them, which it shows; and the app's socket. */
    this.announce = presence;
    this.socketPath = socket;
    this.presence = null;
    this.idle = null;
    this.roots = roots;
    this.log = log;
    this.cwd = cwd;
    this.sessions = new Map();
    this.session = null;
    this.maxDecks = maxDecks;
    this.browser = null;
    this.list = TOOLS;
    this.pictures = null;
    this.counter = 0;
    this.openSession = openSession ?? (async (deckPath) => {
      const { startPreview, parseArgs } = await import('./zoomdown.mjs');
      const session = new DeckSession(deckPath, { chrome: this.chrome, log: this.log, startPreview, parseArgs, browser: (deck) => this.sharedBrowser(deck) });
      try {
        await session.open();
      } catch (error) {
        await session.close();
        throw error;
      }
      return session;
    });
  }

  /** The browser every deck draws in, chosen when the first deck opens, and again once it closed. */
  async sharedBrowser(deckPath) {
    if (this.browser && !this.browser.closed) return this.browser;
    this.browser = null;
    this.browser = await chooseBrowser({ chrome: this.chrome, log: this.log, deckPath, launch: (deck) => this.launchApp(deck) });
    return this.browser;
  }

  /**
   * Tell the running app that an assistant works with it, which the app shows in its windows (two
   * gears turning), and keep telling it until the tools have been idle for a while, their last deck
   * closes, or they end. A connection to the app's socket stands for it; without an app, nothing.
   */
  async present() {
    if (!this.announce) return;
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.absent(), IDLE_AFTER);
    this.idle.unref?.();
    if (this.presence && !this.presence.destroyed) return;
    this.presence = null;
    const socket = await new Promise((done) => {
      const attempt = netConnect(this.socketPath ?? appSocket());
      const timer = setTimeout(() => { attempt.destroy(); done(null); }, 1000);
      attempt.once('connect', () => { clearTimeout(timer); done(attempt); });
      attempt.once('error', () => { clearTimeout(timer); done(null); });
    });
    if (!socket) return;
    socket.on('error', () => undefined);
    socket.on('close', () => { if (this.presence === socket) this.presence = null; });
    // The app's answers are not needed; reading them keeps the connection flowing.
    socket.resume();
    socket.unref();
    socket.write(`${JSON.stringify({ id: 1, op: 'hello', client: 'assistant' })}\n`);
    this.presence = socket;
  }

  /** Stop telling the app that an assistant works with it. */
  absent() {
    clearTimeout(this.idle);
    this.idle = null;
    this.presence?.destroy();
    this.presence = null;
  }

  async close() {
    this.absent();
    for (const session of this.sessions.values()) await session.close();
    this.sessions.clear();
    this.session = null;
    await this.browser?.close().catch(() => undefined);
    this.browser = null;
    if (this.pictures) rmSync(this.pictures, { recursive: true, force: true });
  }

  /** The path of a deck as the tools key it. */
  deckKey(path) {
    return resolve(this.cwd, path);
  }

  /** Make the deck named by a tool's deck argument the one in use, the latest used. */
  useDeck(deck) {
    const key = this.deckKey(deck);
    const session = this.sessions.get(key);
    if (!session) {
      const open = [...this.sessions.keys()];
      throw new Error(`${key} is not open: open it with open_deck first.${open.length ? ` Open now: ${open.join(', ')}.` : ''}`);
    }
    this.sessions.delete(key);
    this.sessions.set(key, session);
    this.session = session;
    return session;
  }

  /** Forget a deck's session, closed; the deck used last before it is in use then. */
  async forget(key) {
    const session = this.sessions.get(key);
    if (!session) return;
    this.sessions.delete(key);
    await session.close();
    if (this.session === session) this.session = [...this.sessions.values()].pop() ?? null;
  }

  /** Start the installed ZoomDown app with a deck, when there is neither a running app nor Chrome: whether it started. */
  async launchApp(deckPath) {
    const { findApp, launchApp } = await import('./desktop-app.mjs');
    const app = findApp();
    if (!app) return false;
    this.log(`starting the ZoomDown app at ${app.path}`);
    await launchApp(app, [deckPath]);
    return true;
  }

  /** Keep a copy of a picture in a temporary folder, for assistants that read pictures from files: its path. */
  keep(data, name) {
    this.pictures ??= mkdtempSync(join(tmpdir(), 'zoomdown-pictures-'));
    this.counter += 1;
    const file = join(this.pictures, `${String(this.counter).padStart(3, '0')}-${name}.png`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    return file;
  }

  needDeck() {
    if (!this.session) throw new Error('No deck is open: call open_deck first.');
    return this.session;
  }

  /** The folders the source tools may touch: the open decks' (the one in use first), and those given with --root. */
  writable() {
    const decks = [this.session, ...this.sessions.values()].filter(Boolean).map((session) => dirname(session.deckPath));
    return [...new Set([...decks, ...this.roots])];
  }

  sourcePath(path) {
    const roots = this.writable();
    if (!roots.length) throw new Error('No deck is open: call open_deck first (the source tools reach only its folder).');
    const file = isAbsolute(path) ? path : resolve(roots[0], path);
    if (!insideRoots(file, roots)) throw new Error(`${file} is outside the deck's folder (${roots.join(', ')}): the source tools reach only that.`);
    return file;
  }

  async call(name, args) {
    await this.present();
    if (args?.deck !== undefined && !['open_deck', 'decks', 'close_deck'].includes(name)) this.useDeck(args.deck);
    // The app that drew the deck has quit: draw it again, with whatever is there now.
    let notice = null;
    if (this.session?.browser?.closed && !['open_deck', 'decks', 'close_deck'].includes(name)) {
      const deckPath = this.session.deckPath;
      const key = this.deckKey(deckPath);
      const was = this.session.browser.kind === 'app' ? 'The ZoomDown app' : 'The browser';
      this.log('the browser closed; opening the deck again');
      await this.session.close();
      this.session = await this.openSession(deckPath);
      this.sessions.delete(key);
      this.sessions.set(key, this.session);
      const info = await this.session.deck().catch(() => null);
      if (info) for (const [key, data] of await this.session.look(info.stops, Date.now() + 20_000)) this.session.looked.set(key, data);
      notice = `${was} that drew the deck closed: it is drawn by ${this.session.browser.kind === 'app' ? 'the ZoomDown app' : 'Chrome'} now, and changes compares with how it looks now.`;
    }
    const result = await this.attempt(name, args);
    if (notice) result.content.unshift({ type: 'text', text: notice });
    return result;
  }

  async attempt(name, args) {
    try {
      return await this.run(name, args);
    } catch (error) {
      // A save landed while the tool was reading the page: once the page shows it, try again.
      if (!reloadedUnder(error) || !this.session) throw error;
      this.log(`${name}: the page reloaded under it; trying again`);
      await this.session.fresh();
      return this.run(name, args);
    }
  }

  async run(name, args) {
    switch (name) {
      case 'open_deck': return this.openDeck(args);
      case 'decks': return this.decks();
      case 'close_deck': return this.closeDeck(args);
      case 'stops': return this.stops(args);
      case 'check': return this.check();
      case 'picture': return this.picture(args);
      case 'sheet': return this.sheetOf(args);
      case 'changes': return this.changes(args);
      case 'locate': return this.locate(args);
      case 'current': return this.current();
      case 'show': return this.show(args);
      case 'read_source': return this.readSource(args);
      case 'edit_source': return this.editSource(args);
      case 'write_source': return this.writeSource(args);
      default: throw new Error(`There is no tool ${name}.`);
    }
  }

  /** The deck's stops, or a result that gives its error (which the assistant fixes, then checks again). */
  async deckOrError() {
    const session = this.needDeck();
    try {
      return { info: await session.deck() };
    } catch (error) {
      if (!error.deckError) throw error;
      return { error: textResult(`The deck does not load: ${error.message}\nFix the source, save it, and call the tool again.`) };
    }
  }

  async openDeck({ path }) {
    if (typeof path !== 'string' || !path) throw new Error('open_deck needs the path of a deck.');
    const deckPath = this.deckKey(path);
    if (!existsSync(deckPath)) throw new Error(`There is no file ${deckPath}.`);
    const known = this.sessions.get(deckPath);
    if (known && !known.browser?.closed) {
      this.useDeck(deckPath);
      const { info, error } = await this.deckOrError();
      if (error) return textResult(`${deckPath} is open already, and in use now; it does not load:\n${error.content[0].text}`);
      return textResult(`${deckPath} is open already, and in use now: ${info.stops.length} stops on ${info.slides.length} slides. Decks open: ${this.sessions.size}.`);
    }
    if (known) await this.forget(deckPath);
    // One more than the tools keep: the deck used longest ago goes.
    while (this.sessions.size >= this.maxDecks) await this.forget(this.sessions.keys().next().value);
    const session = await this.openSession(deckPath);
    this.sessions.set(deckPath, session);
    this.session = session;
    const { info, error } = await this.deckOrError();
    if (error) return textResult(`Opened ${deckPath}, which does not load yet:\n${error.content[0].text}`);
    // The first look, for changes, when it is quick.
    const looked = await this.session.look(info.stops, Date.now() + 25_000);
    for (const [key, data] of looked) this.session.looked.set(key, data);
    const browser = this.session.browser;
    const drawer = browser?.kind === 'app' ? (browser.started ? 'Drawn by the ZoomDown app, started for it.' : 'Drawn by the ZoomDown app.') : 'Drawn by Chrome without a window.';
    const others = this.sessions.size > 1 ? ` ${this.sessions.size} decks are open: this one is in use until a tool names another with deck.` : '';
    const lines = [`Opened ${info.title || basename(deckPath)} (${deckPath}): ${info.stops.length} stops on ${info.slides.length} slides, ${info.width} × ${info.height}. ${drawer}${others}`, 'Slides, with their stops and the line that defines them:'];
    for (const slide of info.slides) {
      const stops = slide.first === null ? 'no stop' : slide.first === slide.last ? `stop ${slide.first}` : `stops ${slide.first}–${slide.last}`;
      const named = slide.name && slide.name !== slide.id ? `  "${slide.name}"` : '';
      lines.push(`${'  '.repeat(slide.depth)}#${slide.id}${named}  ${stops}${slide.source ? `  line ${slide.source.line}${slide.source.file !== deckPath.replace(/\\/g, '/') ? ` of ${slide.source.file}` : ''}` : ''}`);
    }
    const errors = this.session.pageErrors();
    if (errors.length) lines.push('', 'The page reported errors:', ...errors.map((text) => `- ${text}`));
    lines.push('', looked.size === info.stops.length ? 'The first look is taken: after an edit, changes shows what the edit changed.' : `The first look covers ${looked.size} of ${info.stops.length} stops; changes looks at the rest the first time.`);
    return textResult(lines.join('\n'));
  }

  /** The decks open for the assistant, and the windows the person sees. */
  async decks() {
    const lines = [];
    if (!this.sessions.size) lines.push('No deck is open for you: open_deck opens one.');
    else {
      lines.push('Open for you (deck takes the path; the one in use is the default):');
      for (const [key, session] of [...this.sessions.entries()].reverse()) {
        const info = session.info;
        lines.push(`- ${key}${session === this.session ? ' (in use)' : ''}${info ? `: ${info.stops.length} stops on ${info.slides.length} slides` : ''}`);
      }
    }
    const { previews } = await import('./sync.mjs');
    const windows = previews();
    if (!windows.length) lines.push('', 'The person sees no deck: show opens one in the ZoomDown app.');
    else {
      lines.push('', 'What the person sees (each deck has a window of the ZoomDown app, or a page of another preview, at its port):');
      for (const entry of windows) {
        const state = await this.previewState(entry);
        const at = state?.position ? `, at stop ${state.position.stop} of ${state.position.total}` : '';
        lines.push(`- port ${entry.port}: ${entry.deck ?? entry.roots.join(', ')}${at}`);
      }
    }
    return textResult(lines.join('\n'));
  }

  async closeDeck({ deck } = {}) {
    const key = deck !== undefined ? this.deckKey(deck) : this.session ? this.deckKey(this.session.deckPath) : null;
    if (!key || !this.sessions.has(key)) throw new Error(`${key ?? 'No deck'} is not open.`);
    await this.forget(key);
    // With no deck left, the assistant is done with the app for now.
    if (!this.sessions.size) this.absent();
    return textResult(`Closed ${key}.${this.session ? ` In use now: ${this.session.deckPath}.` : ' No deck is open.'}`);
  }

  async stops({ slide } = {}) {
    const { info, error } = await this.deckOrError();
    if (error) return error;
    const wanted = slide ? withHash(slide) : null;
    const stops = wanted ? info.stops.filter((stop) => stop.slide === wanted) : info.stops;
    if (wanted && !stops.length) throw new Error(`No stop on #${wanted}: the slides are ${info.slides.map((item) => `#${item.id}`).join(', ')}.`);
    const deck = this.session.deckPath.replace(/\\/g, '/');
    return textResult(stops.map((stop) => `${stopLabel(stop)}  ${stop.kind}${stop.source ? `  line ${stop.source.line}${stop.source.file !== deck ? ` of ${stop.source.file}` : ''}` : ''}`).join('\n'));
  }

  async check() {
    const session = this.needDeck();
    const state = await session.fresh();
    const parts = [];
    if (state.startsWith('error:')) parts.push(`The deck does not load:\n${state.slice(6)}`);
    const errors = session.pageErrors();
    if (errors.length) parts.push(`The page reported errors:\n${errors.map((text) => `- ${text}`).join('\n')}`);
    const lint = await session.lint();
    if (lint !== null) parts.push(`Lint (lint_zd.py):\n${lint || 'nothing to report'}`);
    if (state === 'ready') parts.push(`Layout check:\n${await session.layoutCheck()}`);
    return textResult(parts.join('\n\n'));
  }

  /** The stop a picture names: by number, by slide (and step), or by a source line. */
  async chooseStop(info, { stop, slide, step, line, file }) {
    if (stop !== undefined) {
      const found = info.stops[stop - 1];
      if (!found) throw new Error(`There is no stop ${stop}: the deck has ${info.stops.length}.`);
      return found;
    }
    if (slide !== undefined) {
      const own = info.stops.filter((item) => item.slide === withHash(slide));
      if (!own.length) throw new Error(`No stop on #${withHash(slide)}: the slides are ${info.slides.map((item) => `#${item.id}`).join(', ')}.`);
      if (step !== undefined && !own[step - 1]) throw new Error(`#${withHash(slide)} has ${own.length} stops.`);
      return step !== undefined ? own[step - 1] : own[own.length - 1];
    }
    if (line !== undefined) {
      const found = await this.session.locate(file ?? this.session.deckPath, line);
      if (!found) throw new Error(`No stop shows line ${line}${file ? ` of ${file}` : ''}.`);
      return found;
    }
    throw new Error('Name the stop: stop, slide or line.');
  }

  describe(info, stop) {
    const own = info.stops.filter((item) => item.slide === stop.slide);
    return `Stop ${stop.number} of ${info.stops.length}: #${stop.slide}${stop.view > 1 ? `, view ${stop.view}` : ''}, step ${stop.nth} of ${own.length} on the slide${stop.source ? `, line ${stop.source.line}` : ''}.`;
  }

  async picture(args = {}) {
    const { info, error } = await this.deckOrError();
    if (error) return error;
    const stop = await this.chooseStop(info, args);
    await this.session.goTo(stop.number);
    const data = await this.session.capture({ width: args.width ?? 1024, region: args.region ?? null });
    const file = this.keep(data, `stop-${stop.number}`);
    return textResult(`${this.describe(info, stop)}${args.region ? ` The part ${args.region.join(', ')}.` : ''}\nAlso saved as ${file}`, [image(data)]);
  }

  async sheetOf({ slides, stops, per_sheet: per = 9, page = 1 } = {}) {
    const { info, error } = await this.deckOrError();
    if (error) return error;
    let chosen;
    if (stops?.length) {
      chosen = stops.map((number) => info.stops[number - 1] ?? (() => { throw new Error(`There is no stop ${number}: the deck has ${info.stops.length}.`); })());
    } else {
      const wanted = slides?.length ? new Set(slides.map(withHash)) : null;
      const last = new Map();
      for (const stop of info.stops) if (!wanted || wanted.has(stop.slide)) last.set(stop.slide, stop);
      if (wanted) for (const id of wanted) if (!last.has(id)) throw new Error(`No stop on #${id}.`);
      chosen = [...last.values()].sort((a, b) => info.stops.findIndex((s) => s.slide === a.slide) - info.stops.findIndex((s) => s.slide === b.slide));
    }
    const sheets = Math.max(1, Math.ceil(chosen.length / per));
    if (page > sheets) throw new Error(`There ${sheets === 1 ? 'is 1 sheet' : `are ${sheets} sheets`} of ${per}.`);
    const cells = [];
    for (const stop of chosen.slice((page - 1) * per, page * per)) {
      await this.session.goTo(stop.number);
      cells.push({ label: stopLabel(stop), data: await this.session.capture({ width: 800 }) });
    }
    const data = await this.session.sheet(cells, { per });
    const file = this.keep(data, `sheet-${page}`);
    const { columns } = sheetGrid(cells.length, per);
    return textResult(`Sheet ${page} of ${sheets}, ${columns} across, ${stops?.length ? 'these stops' : 'the last stop of each slide'}: ${cells.map((cell) => cell.label).join(', ')}.\nAlso saved as ${file}`, [image(data)]);
  }

  async changes({ slides } = {}) {
    const session = this.needDeck();
    const { info, error } = await this.deckOrError();
    if (error) return error;
    const wanted = slides?.length ? new Set(slides.map(withHash)) : null;
    const stops = info.stops.filter((stop) => !wanted || wanted.has(stop.slide));
    const first = session.looked.size === 0;
    const now = await session.look(stops, Date.now() + 40_000);
    const changed = [];
    const added = [];
    let same = 0;
    for (const stop of stops) {
      const key = `${stop.slide}#${stop.nth}`;
      const after = now.get(key);
      if (!after) continue;
      const before = session.looked.get(key);
      if (!before) added.push({ stop, after });
      else if (before === after || await session.difference(before, after) <= CHANGED) same += 1;
      else changed.push({ stop, before, after });
      session.looked.set(key, after);
    }
    // Stops that were looked at before and are gone: their slide lost clicks, or the slide is gone.
    const present = new Set(stops.map((stop) => `${stop.slide}#${stop.nth}`));
    const removed = [...session.looked.keys()].filter((key) => (!wanted || wanted.has(key.replace(/#\d+$/, ''))) && !present.has(key));
    for (const key of removed) session.looked.delete(key);
    const left = stops.length - now.size;
    const lines = [];
    const pictures = [];
    if (first) {
      lines.push(`First look at ${now.size} stops: after your next edit, changes shows what it changed.`);
    } else {
      lines.push(changed.length || added.length || removed.length ? `Since the last look: ${changed.length} stop(s) changed, ${added.length} new, ${removed.length} gone; ${same} the same.` : `Nothing looks different at the ${same} stops looked at.`);
      for (const { stop } of changed) lines.push(`changed: ${this.describe(info, stop)}`);
      for (const { stop } of added) lines.push(`new: ${this.describe(info, stop)}`);
      for (const key of removed) lines.push(`gone: step ${key.replace(/^.*#/, '')} of #${key.replace(/#\d+$/, '')}`);
      if (changed.length && changed.length <= 4) {
        for (const { stop, before, after } of changed) {
          const data = await session.sheet([{ label: `before: ${stopLabel(stop)}`, data: before }, { label: `now: ${stopLabel(stop)}`, data: after }], { per: 2 });
          pictures.push(image(data));
          lines.push(`Before and now, ${stopLabel(stop)}: ${this.keep(data, `change-${stop.number}`)}`);
        }
      } else if (changed.length) {
        const shown = changed.slice(0, 9);
        const data = await session.sheet(shown.map(({ stop, after }) => ({ label: stopLabel(stop), data: after })), { per: 9 });
        pictures.push(image(data));
        lines.push(`How ${shown.length === changed.length ? 'they look' : `the first ${shown.length} look`} now (use picture for one, before and after are kept for four or fewer): ${this.keep(data, 'changes')}`);
      }
      if (added.length && pictures.length < 4) {
        const shown = added.slice(0, 9);
        const data = await session.sheet(shown.map(({ stop, after }) => ({ label: stopLabel(stop), data: after })), { per: 9 });
        pictures.push(image(data));
        lines.push(`The new stops${shown.length < added.length ? ` (the first ${shown.length})` : ''}: ${this.keep(data, 'new')}`);
      }
    }
    if (left) lines.push(`Time ran out with ${left} stop(s) not looked at: call changes again to go on.`);
    return textResult(lines.join('\n'), pictures);
  }

  async locate({ line, file }) {
    const { info, error } = await this.deckOrError();
    if (error) return error;
    const stop = await this.session.locate(file ?? this.session.deckPath, line);
    if (!stop) return textResult(`No stop shows line ${line}${file ? ` of ${file}` : ''}: it may come before the first slide, or the file is not part of the deck.`);
    const own = info.stops.filter((item) => item.slide === stop.slide);
    return textResult(`Line ${line} shows at stop ${stop.number} (#${stop.slide}, step ${stop.nth} of ${own.length}; the slide's stops are ${own[0].number}–${own[own.length - 1].number}).`);
  }

  /** The person's windows of the deck in use (the app's, or another preview's), newest first. */
  async ownPreviews() {
    const { previews } = await import('./sync.mjs');
    const fold = (path) => {
      let real = path;
      try { real = realpathSync(path); } catch { /* gone */ }
      real = real.replace(/\\/g, '/');
      return process.platform === 'win32' ? real.toLowerCase() : real;
    };
    const deck = fold(this.session.deckPath);
    return previews().filter((entry) => typeof entry.deck === 'string' && fold(entry.deck) === deck);
  }

  /** The previews of `entries` at `port`, when a tool names one; throws when none of the deck's is there. */
  onPort(entries, port) {
    if (port === undefined || port === null) return entries;
    const chosen = entries.filter((entry) => entry.port === port);
    if (!chosen.length) throw new Error(`No window of this deck is at port ${port}${entries.length ? `: it is at ${entries.map((entry) => entry.port).join(', ')}` : ''}. decks lists the windows.`);
    return chosen;
  }

  /** What a preview says of itself: the stop its page shows, if it told. */
  async previewState(entry) {
    try {
      const response = await fetch(`http://127.0.0.1:${entry.port}/__zoomdown/sync`, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
      return response.ok ? await response.json() : null;
    } catch {
      return null;
    }
  }

  async current({ port } = {}) {
    const { info, error } = await this.deckOrError();
    if (error) return error;
    const entries = this.onPort(await this.ownPreviews(), port);
    let best = null;
    for (const entry of entries) {
      const state = await this.previewState(entry);
      if (state?.position && (!best || state.position.at > best.at)) best = state.position;
    }
    if (!best) return textResult(entries.length ? 'The deck\'s window has not said which stop it shows (it may still be loading).' : 'No window shows this deck: the person is not looking at it. show opens it in the ZoomDown app.');
    const stop = info.stops[best.stop - 1];
    const differs = best.total !== info.stops.length ? ` Their window has ${best.total} stops and the deck as saved has ${info.stops.length}: it may not show the last save yet.` : '';
    return textResult(`The person is looking at ${stop ? lower(this.describe(info, stop)) : `stop ${best.stop} of ${best.total}.`}${differs}`);
  }

  async show(args = {}) {
    const { info, error } = await this.deckOrError();
    if (error) return error;
    const stop = await this.chooseStop(info, args);
    let entries = this.onPort(await this.ownPreviews(), args.port);
    let opened = false;
    if (!entries.length) {
      // The app shows the deck in a window of its own: the app that runs, or the app started for it.
      const { showInApp } = await import('./desktop-app.mjs');
      let answer;
      try {
        answer = await showInApp({ deck: this.session.deckPath });
      } catch (problem) {
        return textResult(`No window shows this deck, and the ZoomDown app could not show it: ${problem.message} Ask the person to open it (zoomdown open ${this.session.deckPath}), then show ${stop.number} again.`);
      }
      const entry = { port: answer.port };
      // The page has to load before it can move: it says which stop it shows once it has.
      const until = Date.now() + 60_000;
      while (Date.now() < until && !(await this.previewState(entry))?.position) await new Promise((done) => setTimeout(done, 500));
      entries = [entry];
      opened = true;
    }
    let shown = 0;
    for (const entry of entries) {
      try {
        const response = await fetch(`http://127.0.0.1:${entry.port}/__zoomdown/sync/jump`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stop: stop.number }), signal: AbortSignal.timeout(3000) });
        if (response.ok) shown += 1;
      } catch { /* that preview is gone */ }
    }
    if (!shown) return textResult('The deck\'s window did not answer: it may have closed.');
    // The page says which stop it shows a moment after it moved: current agrees once it has.
    const until = Date.now() + 3000;
    while (Date.now() < until && !(await Promise.all(entries.map((entry) => this.previewState(entry)))).some((state) => state?.position?.stop === stop.number)) await new Promise((done) => setTimeout(done, 150));
    return textResult(`${opened ? 'The ZoomDown app opened the deck in a window of its own. ' : ''}The deck's window now shows ${lower(this.describe(info, stop))}`);
  }

  async readSource({ path, offset = 1, limit = 2000 }) {
    const file = this.sourcePath(path);
    if (!existsSync(file)) throw new Error(`There is no file ${file}.`);
    if (statSync(file).size > 4 * 1024 * 1024) throw new Error(`${file} is over 4 MB: not a source file.`);
    const text = readFileSync(file, 'utf8');
    if (text.includes('\0')) throw new Error(`${file} is not a text file.`);
    return textResult(numbered(text, offset, limit) || '(an empty file)');
  }

  async editSource({ path, old_text: oldText, new_text: newText, replace_all: all = false }) {
    const file = this.sourcePath(path);
    if (!existsSync(file)) throw new Error(`There is no file ${file}: write_source makes one.`);
    const result = replaceText(readFileSync(file, 'utf8'), oldText, newText, all);
    writeFileSync(file, result.text);
    return textResult(`Edited ${file}: ${result.count === 1 ? 'one replacement' : `${result.count} replacements`}, the first at line ${result.line}. Call check, then changes, to see the result.`);
  }

  async writeSource({ path, text }) {
    if (typeof text !== 'string') throw new Error('write_source needs the text of the file.');
    const file = this.sourcePath(path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    return textResult(`Wrote ${file} (${text.split('\n').length} lines).`);
  }
}

// ---------------------------------------------------------------------------
// The command
// ---------------------------------------------------------------------------

/** The lines that add this server to each assistant, with this computer's paths. */
export function configText({ node = process.execPath, script = join(here, 'zoomdown.mjs'), electron = Boolean(process.versions.electron) } = {}) {
  const env = electron ? { ELECTRON_RUN_AS_NODE: '1' } : null;
  const quote = (text) => (/^[\w./:-]+$/.test(text) ? text : `"${text.replace(/(["\\$`])/g, '\\$1')}"`);
  const toml = (text) => JSON.stringify(text);
  return [
    'ZoomDown\'s tools for AI assistants. Add them to each assistant you use, then restart it.',
    '',
    'Claude Code (in a terminal):',
    `  claude mcp add --scope user zoomdown${env ? ' --env ELECTRON_RUN_AS_NODE=1' : ''} -- ${quote(node)} ${quote(script)} mcp`,
    '',
    'Codex and the ChatGPT app share ~/.codex/config.toml; add:',
    '  [mcp_servers.zoomdown]',
    `  command = ${toml(node)}`,
    `  args = [${toml(script)}, "mcp"]`,
    ...(env ? ['  env = { ELECTRON_RUN_AS_NODE = "1" }'] : []),
    '  tool_timeout_sec = 120',
    '',
    'The Claude app (Settings > Developer > Edit Config, claude_desktop_config.json), inside "mcpServers":',
    `  "zoomdown": ${JSON.stringify({ command: node, args: [script, 'mcp'], ...(env ? { env } : {}) })}`,
    '',
    'The tools need Chrome, Chromium or Edge to draw the slides. Name one with --chrome PATH after mcp when it is elsewhere.',
  ].join('\n');
}

const USAGE = `usage: zoomdown mcp [--chrome PATH] [--root FOLDER]...
       zoomdown mcp --config

Runs ZoomDown's tools for AI assistants over the Model Context Protocol, on standard input and
output: an assistant starts it. --config prints the lines that add it to Claude Code, Codex, the
ChatGPT app and the Claude app.`;

export async function main(argv) {
  const options = { chrome: null, roots: [], config: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--chrome') options.chrome = argv[++i];
    else if (arg === '--root') options.roots.push(resolve(argv[++i]));
    else if (arg === '--config') options.config = true;
    else if (arg === '-h' || arg === '--help') { console.log(USAGE); return; }
    else { console.error(`zoomdown mcp: unknown option ${arg}\n${USAGE}`); process.exit(2); }
  }
  if (options.config) {
    console.log(configText());
    return;
  }
  // Standard output carries the protocol: whatever else would print there goes to standard error.
  const write = process.stdout.write.bind(process.stdout);
  process.stdout.write = (chunk, ...rest) => process.stderr.write(chunk, ...rest);
  for (const level of ['log', 'info', 'warn', 'debug']) console[level] = (...args) => console.error(...args);
  const log = (text) => console.error(`[zoomdown mcp] ${text}`);
  removeOldFolders();
  const tools = new ZoomdownTools({ chrome: options.chrome, roots: options.roots, log });
  const server = new McpServer({ tools, send: (message) => write(`${JSON.stringify(message)}\n`) });
  let closing = false;
  const finish = async () => {
    if (closing) return;
    closing = true;
    await tools.close().catch(() => undefined);
    process.exit(0);
  };
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  input.on('line', (line) => { void server.receive(line); });
  input.on('close', () => { void server.queue.then(finish); });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { void finish(); });
  log(`ready (version ${VERSION})`);
}
