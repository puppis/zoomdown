/**
 * The desktop app. Each deck it shows has a window of its own and a preview server of its own,
 * started in this process (so pairing, recordings, the editor sync and other browsers all reach
 * it), and the app adds what a desktop program is expected to have: menus, Open and Open Recent,
 * the system's permission prompts for the camera and the microphone, and a screen picker for
 * filming. Started with decks (from the command line, or from the system by double-click or
 * drop) it opens them; started bare it asks for one in the folder used last, and the first time
 * it offers to download the tour deck into a folder of the user's.
 *
 *   ZoomDown [slides.zd | paper.pdf | deck.ts]... [--local] [--port N] [--editor NAME] [--watch PATH] [--scene Name]
 *
 * The zoomdown command reaches the app that runs through its socket (app-socket.mjs): `zoomdown
 * open` asks it to show a deck, and `zoomdown jump` reaches a deck's server, as any editor may.
 * The installers register the app for `.zd` files, so the system opens a deck with it on a
 * double-click; a deck's `.md` (the extension before `.zd`) opens from the app or the command line.
 */
import { app, BrowserWindow, Menu, clipboard, dialog, nativeImage, net, shell, session, desktopCapturer, screen, systemPreferences, webContents } from 'electron';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { delimiter, dirname, join, resolve, basename } from 'node:path';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { startPreview, parseArgs, resolveDeckPath, deckKind } from '../bin/zoomdown.mjs';
import { lanAddresses } from '../bin/relay.mjs';
import { FOLDER as RECORDINGS } from '../bin/recordings.mjs';
import { listJobs, resumeRenders } from '../bin/render.mjs';
import { compareVersions, downloadTour, tourDeck, tourInfo, TOUR_FOLDER, TOUR_SITE } from './tour.mjs';
import { Updater, LATEST_RELEASE, probeInstall } from './update.mjs';
import { pickSource } from './picker.mjs';
import { SHELL_PATH_ARGS, SHELL_PATH_TIMEOUT, appContext, applySetup, keepSetUp, readRecord, setupDue, setupRows, shellPathOf, writeRecord } from './setup.mjs';
import { chosenEditor, editorChoices, pathFolders, runningEditors, runningPrograms } from './editor.mjs';
import { execFile, spawn } from 'node:child_process';
import { showSetup } from './setup-page.mjs';
import { isRemotePage, remotePage } from './remote.mjs';
import { assistantWindows } from './assistant.mjs';
import { startAppSocket } from './app-socket.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const packageRoot = resolve(here, '..');
/** Where the tour is downloaded from: the documentation site, unless ZOOMDOWN_TOUR_SITE names another (a local build of it, for tests). */
const TOUR_FROM = process.env.ZOOMDOWN_TOUR_SITE || TOUR_SITE;
const DOCS = 'https://puppis.github.io/zoomdown/';
const REPOSITORY = 'https://github.com/puppis/zoomdown';
const FLAGS = new Set(['--host', '--local', '--port', '--editor', '--watch', '--scene']);
const WITH_VALUE = new Set(['--port', '--editor', '--watch', '--scene']);
/**
 * The port the app prefers, so that a tablet trusted once finds the deck again at the same
 * address; when it is busy (a second deck open, another program) the next free port is taken.
 */
const DESKTOP_PORT = 8765;

/** The command's own flags among the arguments; Electron's and Chromium's are left out. */
function ownArguments(argv) {
  const kept = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('-')) {
      kept.push(arg);
    } else if (FLAGS.has(arg)) {
      kept.push(arg);
      if (WITH_VALUE.has(arg) && i + 1 < argv.length) kept.push(argv[++i]);
    }
  }
  return kept;
}

/**
 * The decks a start of the app names, and the options for them, from its own arguments; paths
 * relative to `cwd`, the folder it was started in. The app listens on the network, so that a
 * tablet can pair with it without a flag that a Finder-opened app cannot pass; --local keeps a
 * deck to this computer.
 */
function requestOf(args, cwd = process.cwd()) {
  const absolute = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    // A flag without its value would make the parser end this process.
    if (WITH_VALUE.has(arg) && i + 1 >= args.length) break;
    if (arg === '--watch') absolute.push(arg, resolve(cwd, args[++i]));
    else if (WITH_VALUE.has(arg)) absolute.push(arg, args[++i]);
    else if (arg.startsWith('-')) absolute.push(arg);
    else absolute.push(/^file:\/\//i.test(arg) ? arg : resolve(cwd, arg));
  }
  const parsed = parseArgs(absolute);
  return {
    decks: parsed.positional,
    editor: parsed.editor && parsed.editor !== process.env.ZOOMDOWN_EDITOR ? parsed.editor : null,
    options: { scene: parsed.scene, watch: parsed.watch, port: parsed.port, ...(parsed.local ? { local: true } : parsed.host ? { local: false } : {}) },
  };
}

/** The arguments after the program, and, run from a copy of ZoomDown, after this script (Electron's own switches may come before it). */
function startArguments() {
  if (app.isPackaged) return process.argv.slice(1);
  const self = fileURLToPath(import.meta.url);
  const index = process.argv.findIndex((arg, i) => i > 0 && !arg.startsWith('-') && resolve(arg) === self);
  return process.argv.slice(index >= 0 ? index + 1 : 2);
}

const argv = ownArguments(startArguments());
const started = requestOf(argv);
const smokeShot = process.env.ZOOMDOWN_SMOKE || null;
// On Linux the computer's sound comes with a screen share through PulseAudio (or PipeWire's
// PulseAudio service), which Chromium does behind a feature switch.
if (process.platform === 'linux') app.commandLine.appendSwitch('enable-features', 'PulseaudioLoopbackForScreenShare');
// The deck draws with WebGL. Where Chromium cannot use the graphics card (a blocked driver, a
// virtual machine, some Linux desktops), it no longer falls back to drawing WebGL in software unless
// told to, and the deck would not load at all; the software fallback is used only then.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');

/**
 * The decks shown, by deck and scene: each with its window (`win`), its preview server
 * (`preview`), the options it was served with, whether its page was loaded once (`shown`), and,
 * while it opens, the promise of its opening.
 */
const decks = new Map();
/** The deck window last in front, which the menus act on. */
let lastFocused = null;
/** The deck opened last, which the Dock reopens on macOS once every window is closed. */
let lastDeck = null;

/** The key of a deck shown: its file (in any case on Windows) and its scene. */
function deckKey(target, scene) {
  return `${process.platform === 'win32' ? target.toLowerCase() : target}\n${scene ?? ''}`;
}

/** The deck of the window in front, else of the one in front last, else of any. */
function focusedDeck() {
  const front = BrowserWindow.getFocusedWindow();
  const open = [...decks.values()].filter((record) => record.win && !record.win.isDestroyed());
  return open.find((record) => record.win === front) ?? (lastFocused && open.includes(lastFocused) ? lastFocused : open[open.length - 1] ?? null);
}

/** The deck windows that show a page. */
function shownDecks() {
  return [...decks.values()].filter((record) => record.shown && record.win && !record.win.isDestroyed());
}

/**
 * Updates: once a deck is open, and every hour after, the app looks for a newer release and offers
 * it, never during a talk shown full screen or recorded (see update.mjs).
 * Only an installed app updates itself; run from a checkout, ZOOMDOWN_UPDATE_FEED (the address
 * of a release, as GitHub's API describes it) tries the check and its prompts.
 */
/**
 * Whether the app is free for an update: no dialog of the app's is open (one open keeps the app
 * from quitting, so installing waits for it), and, for a prompt, a deck is shown and none is
 * presented full screen (so an update is offered only once a deck is open, and never interrupts a talk).
 */
let openDialogs = 0;
const freeWaiters = new Set();
function isFree(purpose) {
  if (openDialogs > 0) return false;
  if (purpose === 'quit') return true;
  const shown = shownDecks();
  return shown.length > 0 && !shown.some((record) => record.win.isFullScreen());
}
function freeChanged() {
  for (const waiter of [...freeWaiters]) waiter();
}
function whenFree(purpose) {
  return new Promise((resolve) => {
    const waiter = () => {
      if (!isFree(purpose)) return;
      freeWaiters.delete(waiter);
      resolve();
    };
    freeWaiters.add(waiter);
    waiter();
  });
}
/** One of the app's dialogs, shown: counted while it is open, so that an update waits for it. */
async function modal(shown) {
  openDialogs += 1;
  try {
    return await shown;
  } finally {
    openDialogs -= 1;
    freeChanged();
  }
}

const PACKAGE = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8'));
const VERSION = PACKAGE.version;
/** The fingerprint of the files a build from a copy of ZoomDown was made from (npm run setup), or null. */
const BUILD = PACKAGE.zoomdownSource ?? null;
/** How often the running app looks for a newer release, after the look at startup. */
const UPDATE_INTERVAL = 60 * 60 * 1000;

/** Whether a deck's page is recording a talk: an update's prompt waits until it stops. A page that does not answer within two seconds is taken as not recording. */
async function deckRecording() {
  const asked = shownDecks().map(async (record) => {
    try {
      const answer = record.win.webContents.executeJavaScript('Boolean(window.zoomdown?.ui?.recording)', false);
      return Boolean(await Promise.race([answer, new Promise((resolve) => setTimeout(() => resolve(false), 2000))]));
    } catch {
      return false;
    }
  });
  return (await Promise.all(asked)).some(Boolean);
}

/** Resolves once the app is free for `purpose` (see isFree) and, for a prompt, no talk is being recorded. */
async function whenFreeForUpdate(purpose) {
  for (;;) {
    await whenFree(purpose);
    if (purpose !== 'prompt' || !(await deckRecording())) return;
    await new Promise((wait) => setTimeout(wait, 30_000));
  }
}
const updateFeed = process.env.ZOOMDOWN_UPDATE_FEED || (app.isPackaged ? LATEST_RELEASE : null);
let checkedForUpdates = false;
const updater = updateFeed && !smokeShot
  ? new Updater({
    version: VERSION,
    arch: process.arch,
    install: app.isPackaged ? probeInstall() : null,
    feed: updateFeed,
    folder: join(app.getPath('userData'), 'updates'),
    downloads: app.getPath('downloads'),
    store: join(app.getPath('userData'), 'update.json'),
    log: join(app.getPath('userData'), 'update.log'),
    fetch: (url, init) => net.fetch(url, init),
    dialog,
    shell,
    window: () => focusedDeck()?.win ?? null,
    deck: () => focusedDeck()?.deck ?? lastDeck,
    whenFree: whenFreeForUpdate,
    progress: (fraction) => focusedDeck()?.win?.setProgressBar(fraction),
    quit: () => app.quit(),
    relaunch: (options) => app.relaunch(options),
    onChange: () => buildMenu(),
  })
  : null;

/**
 * Rendering a talk as a video happens in a hidden window of its own: the render page draws the
 * deck off the clock and the deck's server composes the file with ffmpeg (bin/render.mjs). The
 * window stays until the job is over or fails; one talk is rendered at a time, the others wait.
 * A deck's server stays up for its renders when its window closes (see closeDeck).
 */
const renderWindows = new Map();
let renderQueue = Promise.resolve();
function openRenderPage(record, url, job) {
  record.renders += 1;
  const run = async () => {
    const preview = record.preview;
    if (!preview) return;
    // The page's address follows the server of this run, whatever port an earlier run had.
    const target = new URL(url);
    const origin = new URL(preview.url);
    target.protocol = origin.protocol;
    target.host = origin.host;
    const window = new BrowserWindow({ show: false, width: 1920, height: 1200, webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false } });
    renderWindows.set(job.output, window);
    try {
      await window.loadURL(target.href);
      await new Promise((resolve) => {
        const timer = setInterval(async () => {
          const mine = (await listJobs(job.folder)).find((candidate) => candidate.output === job.output);
          if (!mine || mine.status === 'done' || mine.status === 'failed') {
            clearInterval(timer);
            resolve();
          }
        }, 2000);
        window.on('closed', () => {
          clearInterval(timer);
          resolve();
        });
      });
    } finally {
      renderWindows.delete(job.output);
      if (!window.isDestroyed()) window.destroy();
    }
  };
  const queued = renderQueue.then(run, run).finally(() => {
    record.renders -= 1;
    if (record.closed && record.renders === 0) void stopServer(record);
  });
  renderQueue = queued.catch(() => undefined);
  return queued;
}

/** Take up the renders the deck's folder was left with by an earlier run. */
async function resumePendingRenders(record) {
  const folder = join(dirname(record.deck), RECORDINGS);
  try {
    for (const page of await resumeRenders(folder)) void openRenderPage(record, page.url, { folder, talk: page.talk, output: page.output });
  } catch (error) {
    console.error('Renders left over:', error);
  }
}


/**
 * The editor in which the player's E key and ⇧⌘ + click open a source line (editor.mjs): the one
 * named by --editor or ZOOMDOWN_EDITOR, else the one picked in File ▸ Open Source Lines In, else
 * (Automatic) the one open at that moment, else the first found, those with ZoomDown's keys
 * first. They are looked for once, at the start, with the PATH of a login shell, which an app
 * started from the desktop does not get. An editor's Preview (`zoomdown open`) names itself with
 * --editor each time it hands the app a deck; a pick in the menu takes over from it.
 */
let givenEditor = started.editor ?? (process.env.ZOOMDOWN_EDITOR || null);
const EDITOR_RECORD = () => join(app.getPath('userData'), 'editor.json');
const NO_EDITOR = 'Choose an editor under File ▸ Open Source Lines In.';
let editorList = null;
let editorSearch = null;

/** The PATH of a login shell (macOS and Linux), or the app's own when the shell does not answer. */
function shellPath() {
  const own = pathFolders(process.env);
  if (process.platform === 'win32') return Promise.resolve(own);
  return new Promise((done) => {
    execFile(process.env.SHELL || '/bin/sh', SHELL_PATH_ARGS, { timeout: SHELL_PATH_TIMEOUT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }, (error, stdout) => {
      const found = error ? [] : shellPathOf(stdout);
      done([...new Set([...found, ...own])]);
    });
  });
}

function findEditors() {
  editorSearch ??= shellPath().then((path) => {
    // The programs the app runs (ffmpeg for the videos, the editors) are found on the PATH of a
    // login shell, as from a terminal: an app started from the desktop gets a short one.
    if (process.platform !== 'win32') process.env.PATH = path.join(delimiter);
    try {
      editorList = editorChoices({ platform: process.platform, home: homedir(), env: process.env, path });
    } catch (error) {
      console.error('Editors:', error);
      editorList = [];
    }
    buildMenu();
  });
  return editorSearch;
}

function savedEditor() {
  return readRecord(EDITOR_RECORD())?.editor ?? null;
}

/** The editor in effect now: the user's pick, or the automatic choice among those running. */
function currentEditor() {
  if (!editorList) return null;
  const saved = savedEditor();
  return chosenEditor(editorList, saved, saved ? new Set() : runningEditors(runningPrograms()));
}

/** The editor spec the preview server opens source lines with, asked at each opening. */
function sourceEditor() {
  return givenEditor || (currentEditor()?.spec ?? null);
}

function editorMenu() {
  const given = givenEditor ? [{ label: `Named by --editor: ${givenEditor}`, type: 'radio', checked: true, click: () => undefined }] : [];
  if (!editorList) return [...given, { label: 'Looking for editors…', enabled: false }];
  const saved = savedEditor();
  const pick = (key) => {
    givenEditor = null;
    try {
      writeRecord(EDITOR_RECORD(), { editor: key });
    } catch (error) {
      console.error('Editor choice:', error);
    }
    buildMenu();
  };
  if (!editorList.length && !given.length) return [{ label: 'No editor found', enabled: false }];
  const known = editorList.some((choice) => choice.key === saved);
  const on = (checked) => !given.length && checked;
  // One group of radio items: a separator would start another, which Linux checks by itself.
  return [
    ...given,
    // The editor open when E is pressed, so that the one you write in answers.
    { label: 'Automatic (use the open editor)', type: 'radio', checked: on(!known && saved !== 'none'), click: () => pick(null) },
    ...editorList.map((choice) => ({ label: choice.name, type: 'radio', checked: on(saved === choice.key), click: () => pick(choice.key) })),
    { label: 'None', type: 'radio', checked: on(saved === 'none'), click: () => pick('none') },
  ];
}

/** The decks opened lately, and the folder of the last one, where the next Open dialog starts. */
const recentFile = () => join(app.getPath('userData'), 'recent.json');
function readStore() {
  try {
    const saved = JSON.parse(readFileSync(recentFile(), 'utf8'));
    // Earlier versions kept the list alone.
    const decks = Array.isArray(saved) ? saved : Array.isArray(saved?.decks) ? saved.decks : [];
    const folder = !Array.isArray(saved) && typeof saved?.folder === 'string' ? saved.folder : null;
    return {
      // Decks that are gone drop out; so does the tour inside the app, which earlier versions opened in place.
      decks: decks.filter((item) => typeof item === 'string' && existsSync(item) && !(app.isPackaged && item.startsWith(packageRoot))),
      folder: folder && existsSync(folder) ? folder : null,
    };
  } catch {
    return { decks: [], folder: null };
  }
}
function readRecent() {
  return readStore().decks;
}
function remember(deckPath) {
  const decks = [deckPath, ...readRecent().filter((item) => item !== deckPath)].slice(0, 10);
  try {
    mkdirSync(app.getPath('userData'), { recursive: true });
    writeFileSync(recentFile(), JSON.stringify({ decks, folder: dirname(deckPath) }));
  } catch {
    /* the list is a convenience */
  }
  app.addRecentDocument(deckPath);
  buildMenu();
}

/** The options a request gives that differ from those a deck is served with: only those it names. */
function changedOptions(served, given) {
  const changed = {};
  if (given.port !== null && given.port !== undefined && given.port !== served.port) changed.port = given.port;
  if (given.watch?.length && JSON.stringify([...given.watch].sort()) !== JSON.stringify([...served.watch].sort())) changed.watch = given.watch;
  if (given.local !== undefined && given.local !== served.local) changed.local = given.local;
  return changed;
}

/** Bring a window in front, the app too: an editor or a terminal stays in front unless the app takes it. */
function bringForward(window) {
  if (!window || window.isDestroyed()) return;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
  if (process.platform === 'darwin') app.focus({ steal: true });
}

/**
 * Show a deck: in a window of its own, with a server of its own, or in the window that shows it
 * already, brought forward (and served again when `given` names other options: another port,
 * other paths to watch, on or off the network). `given` holds the options of the command that
 * asked (scene, watch, port, local). Resolves with the deck's record and whether it was opened
 * now; throws, with a message for the person, when the file is no deck or its server cannot start.
 */
async function openDeck(deckPath, given = {}) {
  // Linux file managers hand the desktop entry's %U a file:// URL rather than a path.
  if (/^file:\/\//i.test(deckPath)) deckPath = fileURLToPath(deckPath);
  // A deck.json from before throws here, saying where its settings go now.
  const target = resolveDeckPath(deckPath);
  if (!existsSync(target) || !deckKind(target)) {
    throw new Error(`ZoomDown can’t open ${deckPath} as a deck.\nChoose a .zd or .md file, a PDF, a slide module, a Slajdomat index.html file or a website folder exported by ZoomDown.`);
  }
  const scene = given.scene ?? null;
  const key = deckKey(target, scene);
  let record = decks.get(key);
  if (record) {
    // A deck asked for twice at once (a start with the deck, and the command that started it) opens once.
    if (record.opening) await record.opening.catch(() => undefined);
    if (decks.get(key) === record && record.win && !record.win.isDestroyed()) {
      const changed = changedOptions(record.options, given);
      if (Object.keys(changed).length) {
        record.options = { ...record.options, ...changed };
        await serveDeck(record);
      }
      remember(target);
      return { record, opened: false };
    }
  }
  record = { key, deck: target, scene, options: { port: given.port ?? null, watch: given.watch ?? [], local: given.local ?? started.options.local ?? false }, win: null, preview: null, shown: false, renders: 0, closed: false, opening: null };
  decks.set(key, record);
  record.opening = (async () => {
    createWindow(record);
    await serveDeck(record);
  })();
  try {
    await record.opening;
  } catch (error) {
    if (decks.get(key) === record) decks.delete(key);
    record.closed = true;
    if (record.win && !record.win.isDestroyed()) record.win.destroy();
    await stopServer(record);
    throw error;
  } finally {
    record.opening = null;
  }
  remember(target);
  if (!setupOffered) {
    setupOffered = true;
    void offerSetup({ automatic: true });
  }
  if (updater && !checkedForUpdates) {
    checkedForUpdates = true;
    setTimeout(() => void updater.check(), 4000);
    // An app left open for hours or days learns of the releases made meanwhile.
    setInterval(() => void updater.check(), UPDATE_INTERVAL);
  }
  return { record, opened: true };
}

/** Open a deck the person chose (a menu, a double-click, a drop, a start of the app): a problem is shown in a dialog. */
async function openChosen(deckPath, given = {}) {
  try {
    const { record } = await openDeck(deckPath, given);
    bringForward(record.win);
    return record;
  } catch (error) {
    dialog.showErrorBox('ZoomDown', error.message);
    return null;
  }
}

/** Start the deck's server (again, when it runs already) and load its page in the deck's window. */
async function serveDeck(record) {
  await stopServer(record);
  const { port, watch, local } = record.options;
  try {
    record.preview = await startPreview({
      ...parseArgs([]),
      positional: [record.deck],
      scene: record.scene,
      watch,
      host: !local,
      open: false,
      // The app's own port when free, the next free one otherwise; --port insists on one.
      port: port ?? DESKTOP_PORT,
      strictPort: port !== null,
      cacheDir: join(app.getPath('userData'), 'vite-cache'),
      editor: sourceEditor,
      noEditor: NO_EDITOR,
      openRenderPage: (url, job) => openRenderPage(record, url, job),
    });
  } catch (error) {
    throw new Error(`Couldn’t start the deck preview.\n${error.message}`);
  }
  console.log(`ZoomDown preview at ${record.preview.url}`);
  lastDeck = record.deck;
  buildMenu();
  if (!record.win || record.win.isDestroyed()) return;
  await record.win.loadURL(record.preview.url);
  record.shown = true;
  freeChanged();
  void resumePendingRenders(record);
}

/** Stop a deck's server, unless a talk of it is being rendered: then once the render is over. */
async function stopServer(record) {
  const preview = record.preview;
  if (!preview || (record.closed && record.renders > 0)) return;
  record.preview = null;
  await preview.server.close().catch(() => undefined);
}

/** A deck's window closed: its server stops (after its renders), and the deck is no longer shown. */
function closeDeck(record) {
  record.closed = true;
  record.shown = false;
  if (decks.get(record.key) === record) decks.delete(record.key);
  if (lastFocused === record) lastFocused = null;
  void stopServer(record);
  freeChanged();
  buildMenu();
}

/** The addresses at which other devices reach a deck: its page's, by each of the computer's network addresses. */
function networkAddresses(record) {
  if (!record.preview || record.options.local) return [];
  const page = new URL(record.preview.url);
  return lanAddresses().map((address) => {
    const there = new URL(page.href);
    there.hostname = address;
    return there.href;
  });
}

/**
 * The zoomdown command's request to show a deck (`zoomdown open`, through the socket): the deck
 * shown, and what to answer: its address, its addresses on the network, its port, and whether
 * a window opened for it.
 */
async function showRequest(message) {
  if (typeof message.deck !== 'string' || !message.deck) throw new Error('show needs the path of a deck');
  if (typeof message.editor === 'string' && message.editor && message.editor !== process.env.ZOOMDOWN_EDITOR) {
    givenEditor = message.editor;
    buildMenu();
  }
  const given = {
    scene: typeof message.scene === 'string' ? message.scene : null,
    watch: Array.isArray(message.watch) ? message.watch.filter((path) => typeof path === 'string') : [],
    port: Number.isInteger(message.port) ? message.port : null,
    ...(typeof message.local === 'boolean' ? { local: message.local } : {}),
  };
  const { record, opened } = await openDeck(message.deck, given);
  bringForward(record.win);
  return { url: record.preview?.url ?? null, network: networkAddresses(record), port: record.preview?.port ?? null, opened };
}

let remoteWindow = null;
/** The hidden windows lent to AI assistants (desktop/assistant.mjs). */
let assistant = null;
/** The app's socket (desktop/app-socket.mjs), once it listens. */
let socket = null;
/** How many AI assistants work with the app through ZoomDown's tools now (zoomdown mcp). */
let assistantsWorking = 0;

/** What the mark of an assistant at work says, in each deck window; null when none works. */
function assistantNote() {
  if (!assistantsWorking) return null;
  const who = assistantsWorking === 1 ? 'An AI assistant is' : `${assistantsWorking} AI assistants are`;
  return `${who} working with ZoomDown through its tools: it may open decks, look at them and move this window. The gears go when it stops.`;
}

/** Show or take away the mark of an assistant at work in a deck window (ui.ts setAssistant), before or after its player starts. */
function markAssistant(window) {
  if (!window || window.isDestroyed()) return;
  const note = JSON.stringify(assistantNote());
  void window.webContents.executeJavaScript(`window.__zoomdownAssistant = ${note}; window.zoomdown?.ui?.setAssistant?.(${note}); true`, false).catch(() => undefined);
}

/** The number of assistants at work changed: every deck window says so. */
function assistantsChanged(count) {
  assistantsWorking = count;
  for (const record of decks.values()) markAssistant(record.win);
  buildMenu();
}

/**
 * A window with the page that shows what each button of a presenter remote sends and what the
 * deck does with it. It shares the storage of the deck in front, hence its keys, when it comes
 * from that deck's server; without a deck it shows what the remote sends only.
 */
function openRemoteTest() {
  if (remoteWindow && !remoteWindow.isDestroyed()) {
    remoteWindow.show();
    remoteWindow.focus();
    return;
  }
  remoteWindow = new BrowserWindow({ width: 900, height: 720, title: 'Test a Presenter Remote', backgroundColor: '#ffffff', webPreferences: { contextIsolation: true, sandbox: true } });
  remoteWindow.on('closed', () => {
    remoteWindow = null;
  });
  remoteWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  const page = remotePage(focusedDeck()?.preview?.url, packageRoot);
  void ('url' in page ? remoteWindow.loadURL(page.url) : remoteWindow.loadFile(page.file));
}

/** The name the deck gives the camera's floating window when it opens it. */
const CAMERA_WINDOW = 'zoomdown-camera';

/**
 * The camera's floating window, which the deck opens while it is left with the camera on, at the
 * usual corner of its screen: no frame, see-through around the picture's rounded corners and
 * while the picture steps aside under the pointer, never taking the focus from the application
 * the presenter went to.
 */
const CAMERA_WINDOW_OPTIONS = {
  show: false,
  frame: false,
  transparent: true,
  focusable: false,
  // On macOS a panel floats above full-screen applications too, and stays on every workspace.
  ...(process.platform === 'darwin' ? { type: 'panel' } : {}),
  alwaysOnTop: true,
  resizable: false,
  minimizable: false,
  maximizable: false,
  fullscreenable: false,
  skipTaskbar: true,
  hasShadow: false,
  backgroundColor: '#00000000',
  title: 'Camera',
};

/**
 * Keep the camera's window above every application and on every workspace, where screen captures
 * see it (a talk recorded by another program shows the camera; ZoomDown's own recordings draw it
 * over the window's image from the camera's lane). Clicks pass through it to what is underneath,
 * while the pointer's moves still reach its page (macOS, Windows), which hides the picture while
 * the pointer is over it.
 */
function cameraWindow(child) {
  child.setAlwaysOnTop(true, 'floating');
  if (process.platform !== 'win32') child.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  if (process.platform !== 'linux') child.setIgnoreMouseEvents(true, { forward: true });
  child.showInactive();
}

/**
 * The setup of the zoomdown command, the text editors and the AI assistants (setup.mjs), which a
 * full copy of ZoomDown makes with npm run setup. The app offers it by itself once a deck is shown
 * the first time, and again after each update, with what it set up ticked; the menu offers it at
 * any time. An offer of its own waits until the app is free, as an update's does, and an update's
 * offer waits for it.
 */
let setupOffered = false;
const SETUP_RECORD = () => join(app.getPath('userData'), 'setup.json');

function setupContext() {
  // Node's home folder, as the editors' and the skill's setups use ($HOME on macOS and Linux, the profile folder on Windows).
  return appContext({ version: VERSION, build: BUILD, appPath: app.getAppPath(), install: app.isPackaged ? probeInstall() : null, home: homedir() });
}

async function offerSetup({ automatic }) {
  const record = readRecord(SETUP_RECORD());
  if (automatic && !setupDue(record, VERSION)) return;
  if (automatic) await whenFreeForUpdate('prompt');
  const context = setupContext();
  let rows;
  try {
    rows = await setupRows(context, record?.chosen ?? null);
  } catch (error) {
    console.error('Setup:', error);
    if (!automatic) dialog.showErrorBox('ZoomDown', `Couldn’t check which tools are installed.\n${error.message}`);
    return;
  }
  const intro = !automatic
    ? 'Select the tools you want to keep or add. Clear a checkbox to remove a setup. Then click Set Up.'
    : !record
      ? 'Choose the tools you want to use. You can add the zoomdown command, editor shortcuts for previewing and building decks, and a slide design skill for AI assistants. You can change these choices after each update.'
      : `Your current tools are selected. Check any you want to add and clear any you want to remove. Click Set Up to update the selected tools for ZoomDown ${VERSION}.`;
  openDialogs += 1;
  let chosen = null;
  try {
    ({ chosen } = await showSetup({
      parent: focusedDeck()?.win ?? undefined,
      rows,
      intro,
      heading: automatic && record ? `ZoomDown ${VERSION}: your setup` : 'Set up ZoomDown',
      apply: (ids) => applySetup(context, rows, ids),
      reveal: (zip) => shell.showItemInFolder(zip),
    }));
  } finally {
    openDialogs -= 1;
    freeChanged();
  }
  // An editor given ZoomDown's keys now comes first among the editors for source lines.
  editorSearch = null;
  void findEditors();
  // Put off (Not Now) or done, the question waits for the next version; what was chosen is offered then.
  writeRecord(SETUP_RECORD(), { version: VERSION, chosen: chosen ?? record?.chosen ?? rows.filter((row) => row.on).map((row) => row.id), answered: Boolean(chosen) || Boolean(record?.answered) });
}

/** The window of a deck (its page loads once its server runs, in serveDeck). */
function createWindow(record) {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 640,
    minHeight: 400,
    title: 'ZoomDown',
    backgroundColor: '#ffffff',
    // Linux takes a window's icon from the window (an AppImage has no installed launcher to take it from),
    // at 256 pixels: the 1024-pixel file would put 4 MB on the window for a picture a few dozen pixels wide.
    ...(process.platform === 'linux' ? { icon: nativeImage.createFromPath(join(here, 'resources', 'icon.png')).resize({ width: 256, height: 256, quality: 'best' }) } : {}),
    // A file dropped on the window navigates to it, which will-navigate below turns into opening it
    // as a deck: Electron ignores drops unless navigateOnDragDrop is on.
    webPreferences: { contextIsolation: true, sandbox: true, navigateOnDragDrop: true },
  });
  record.win = win;
  // A second deck opens a little below and to the right of the first, as document windows do.
  const others = [...decks.values()].filter((other) => other !== record && other.win && !other.win.isDestroyed());
  if (others.length) {
    const [x, y] = others[others.length - 1].win.getPosition();
    win.setPosition(x + 28, y + 28);
  }
  win.on('focus', () => {
    lastFocused = record;
    buildMenu();
  });
  win.on('closed', () => {
    closeDeck(record);
    // Outside macOS the app ends with its last window: the assistants' hidden windows must not keep it running.
    if (process.platform !== 'darwin' && !decks.size) assistant?.closeAll();
  });
  win.on('leave-full-screen', freeChanged);
  // Links to other pages open in the browser, not in the deck's window. The one window the deck
  // opens itself is the camera's floating window (see cameraWindow).
  win.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (frameName === CAMERA_WINDOW && url === 'about:blank') return { action: 'allow', overrideBrowserWindowOptions: CAMERA_WINDOW_OPTIONS };
    // The settings' link to the remote's test opens it in the app, where it reads the keys saved by the deck.
    if (isRemotePage(url, win.webContents.getURL())) {
      openRemoteTest();
      return { action: 'deny' };
    }
    // A file dropped on a web page opens as a new tab: here it opens as a deck.
    if (/^file:/i.test(url)) void openChosen(url);
    else if (/^(https?|mailto):/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // A file dropped on the window would replace the deck with the file itself: it opens as a deck
  // instead (or the app says why it cannot). A page of another site (a link dropped on the window,
  // a link that leaves the deck) opens in the browser, a mail link in the mail program; the deck's
  // own pages, on the preview server, load here.
  win.webContents.on('will-navigate', (event, url) => {
    if (/^file:/i.test(url)) {
      event.preventDefault();
      void openChosen(url);
      return;
    }
    let own = false;
    try {
      own = new URL(url).origin === new URL(win.webContents.getURL()).origin;
    } catch {
      /* no page yet, or an address that is no URL */
    }
    if (own) return;
    event.preventDefault();
    if (/^(https?|mailto):/i.test(url)) void shell.openExternal(url);
  });
  win.webContents.on('did-create-window', (child, { frameName }) => {
    if (frameName === CAMERA_WINDOW) cameraWindow(child);
  });
  // Each page of the deck (a reload after a save, too) shows whether an assistant is at work.
  win.webContents.on('did-finish-load', () => markAssistant(win));
  // ZOOMDOWN_SMOKE=<file.png>: wait for the deck to be ready, capture the window to the file and quit.
  if (smokeShot && !smokeStarted) {
    smokeStarted = true;
    win.webContents.once('did-finish-load', async () => {
      const started = Date.now();
      try {
        for (;;) {
          const ready = await win.webContents.executeJavaScript('document.querySelector(".counter")?.textContent || ""');
          if (ready) break;
          if (Date.now() - started > 90_000) throw new Error('the deck did not become ready in 90 s');
          await new Promise((wait) => setTimeout(wait, 500));
        }
        await new Promise((wait) => setTimeout(wait, 1500));
        const image = await win.webContents.capturePage();
        writeFileSync(smokeShot, image.toPNG());
        console.log(`Smoke test: ready after ${((Date.now() - started) / 1000).toFixed(1)} s, wrote ${smokeShot}`);
      } catch (error) {
        console.error('Smoke test failed:', error);
        try {
          const state = await win.webContents.executeJavaScript('({ title: document.title, error: document.querySelector(".zd-stage .error")?.textContent ?? null, text: document.body.innerText.slice(0, 400) })');
          console.error('Page state:', JSON.stringify(state));
          const image = await win.webContents.capturePage();
          writeFileSync(smokeShot, image.toPNG());
        } catch {
          /* nothing more to report */
        }
        process.exitCode = 1;
      }
      app.quit();
    });
  }
  // The page's warnings and errors reach the terminal the app was started from, for a report.
  win.webContents.on('console-message', (event) => {
    if (event.level === 'error' || event.level === 'warning') console.error(`[page] ${event.message}`);
  });
  return win;
}
let smokeStarted = false;

/** Ask for a deck, starting in `folder` (the last one used, by default); whether one was opened. */
async function chooseDeck(folder = readStore().folder) {
  const result = await modal(dialog.showOpenDialog(focusedDeck()?.win ?? undefined, {
    title: 'Open a deck',
    ...(folder ? { defaultPath: folder } : {}),
    properties: ['openFile'],
    filters: [
      { name: 'Decks', extensions: ['zd', 'md', 'markdown', 'pdf', 'ts', 'js', 'mjs', 'tsx', 'html'] },
      { name: 'All files', extensions: ['*'] },
    ],
  }));
  if (result.canceled || !result.filePaths[0]) return false;
  return Boolean(await openChosen(result.filePaths[0]));
}

/**
 * Download the tour deck, with its examples, from the documentation site into a folder the user
 * chooses, and open it; whether one was opened. The app does not carry the tour: it always gets
 * the one the site shows. A copy already there is opened as it is, or its deck files downloaded
 * afresh (talks recorded in it stay). A tour written for a newer ZoomDown than this app is
 * downloaded only when the user says so, after the offer of an update.
 */
async function offerTour() {
  const parentWindow = focusedDeck()?.win ?? undefined;
  const chosen = await modal(dialog.showOpenDialog(parentWindow, {
    title: 'Choose a folder for the tour deck',
    message: `ZoomDown will download the tour and examples into a new “${TOUR_FOLDER}” folder here. You can edit the slides and record talks in that folder.`,
    defaultPath: app.getPath('documents'),
    properties: ['openDirectory', 'createDirectory'],
    buttonLabel: 'Download Here',
  }));
  if (chosen.canceled || !chosen.filePaths[0]) return false;
  const parent = chosen.filePaths[0];
  const target = join(parent, TOUR_FOLDER);
  let replace = false;
  if (existsSync(target)) {
    const { response } = await modal(dialog.showMessageBox(parentWindow, {
      type: 'question',
      message: 'This folder already contains a copy of the tour',
      detail: `${target}\n\nOpen your copy or download the tour again. Downloading again overwrites the tour files, including your edits. Your recordings are safe either way.`,
      buttons: ['Open Existing Tour', 'Download Again', 'Cancel'],
      defaultId: 0,
      cancelId: 2,
    }));
    if (response === 2) return false;
    if (response === 0) return Boolean(await openChosen(tourDeck(target)));
    replace = true;
  }
  const fetch = (url, init) => net.fetch(url, init);
  const failed = (error) => dialog.showErrorBox('ZoomDown', `Couldn’t download the tour.\n${error.message}\n\nCheck your internet connection and try again.`);
  let info;
  try {
    info = await tourInfo({ site: TOUR_FROM, fetch });
  } catch (error) {
    failed(error);
    return false;
  }
  if (compareVersions(info.version, VERSION) > 0) {
    const update = Boolean(updater?.enabled);
    const { response } = await modal(dialog.showMessageBox(parentWindow, {
      type: 'warning',
      message: 'This tour uses a newer version of ZoomDown',
      detail: `The tour uses ZoomDown ${info.version}. You have ${VERSION}, so some slides may look incomplete. Update ZoomDown first or download the tour anyway.`,
      buttons: update ? ['Check for Updates', 'Download Anyway', 'Cancel'] : ['Download Anyway', 'Cancel'],
      defaultId: 0,
      cancelId: update ? 2 : 1,
    }));
    if (update && response === 0) {
      void updater.check({ manual: true });
      return false;
    }
    if (response === (update ? 2 : 1)) return false;
  }
  let deck;
  parentWindow?.setProgressBar(2);
  try {
    deck = await downloadTour(parent, { replace, info, scratch: join(app.getPath('temp'), 'zoomdown-tour'), site: TOUR_FROM, fetch });
  } catch (error) {
    failed(error);
    return false;
  } finally {
    if (parentWindow && !parentWindow.isDestroyed()) parentWindow.setProgressBar(-1);
  }
  return Boolean(await openChosen(deck));
}

/**
 * Started without a deck: ask for one, in the folder used last. The first time, with no deck
 * ever opened, offer the tour as a starting point instead. Giving up with no window open ends the app.
 */
async function start() {
  const store = readStore();
  if (!store.decks.length && !store.folder) {
    const { response } = await modal(dialog.showMessageBox({
      type: 'none',
      message: 'Welcome to ZoomDown',
      detail: 'Open a .zd file, PDF or slide module. To try the examples, download an editable copy of the tour.',
      buttons: ['Open a Deck…', 'Download the Tour…', 'Quit'],
      defaultId: 1,
      cancelId: 2,
    }));
    if (response === 2) return app.quit();
    const opened = response === 0 ? await chooseDeck(app.getPath('documents')) : await offerTour();
    if (!opened && !decks.size) return start();
    return;
  }
  const opened = await chooseDeck(store.folder);
  if (!opened && !decks.size) app.quit();
}

/**
 * The Help menu's entries for the deck in front: its address, to copy (for another browser, or
 * for a script) or to open in the browser, and its addresses on the network, for another device.
 */
function addressItems(record) {
  if (!record?.preview) return [{ label: 'No deck open', enabled: false }];
  const url = record.preview.url;
  const network = networkAddresses(record).slice(0, 2);
  return [
    { label: `Copy Deck Address (${new URL(url).host})`, click: () => clipboard.writeText(url) },
    { label: 'Open Deck in Browser', click: () => void shell.openExternal(url) },
    ...network.map((address) => ({ label: `Copy Network Address (${new URL(address).host})`, click: () => clipboard.writeText(address) })),
  ];
}

function buildMenu() {
  const recent = readRecent();
  const isMac = process.platform === 'darwin';
  const front = focusedDeck();
  const updates = [
    ...(updater ? [{ label: updater.label, enabled: updater.enabled, click: () => void updater.check({ manual: true }) }] : []),
    { label: 'Set Up the Command, Editors and AI Assistants…', click: () => void offerSetup({ automatic: false }) },
  ];
  const template = [
    ...(isMac
      ? [{
        label: app.name,
        submenu: [
          { role: 'about' },
          ...updates,
          { type: 'separator' },
          { role: 'services' },
          { type: 'separator' },
          { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' },
          { type: 'separator' },
          { role: 'quit' },
        ],
      }]
      : []),
    {
      label: 'File',
      submenu: [
        { label: 'Open Deck…', accelerator: 'CmdOrCtrl+O', click: () => void chooseDeck() },
        {
          label: 'Open Recent',
          submenu: recent.length
            ? recent.map((item) => ({ label: `${basename(dirname(item))}/${basename(item)}`, toolTip: item, click: () => void openChosen(item) }))
            : [{ label: 'No recent decks', enabled: false }],
        },
        { type: 'separator' },
        { label: 'Download the Tour Deck…', click: () => void offerTour() },
        { type: 'separator' },
        { label: 'Reload Deck', accelerator: 'CmdOrCtrl+Shift+R', enabled: Boolean(front), click: () => focusedDeck()?.win?.webContents.reload() },
        { label: 'Reveal Deck Folder', enabled: Boolean(front), click: () => { const deck = focusedDeck()?.deck; if (deck) shell.showItemInFolder(deck); } },
        { label: 'Open Source Lines In', submenu: editorMenu() },
        { type: 'separator' },
        { role: 'close' },
        ...(isMac ? [] : [{ role: 'quit' }]),
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'togglefullscreen' },
        { type: 'separator' },
        { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'toggleDevTools' },
      ],
    },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        { label: 'Documentation', click: () => shell.openExternal(DOCS) },
        { label: 'Source on GitHub', click: () => shell.openExternal(REPOSITORY) },
        { label: 'Report an Issue', click: () => shell.openExternal(`${REPOSITORY}/issues`) },
        { type: 'separator' },
        { label: 'Test a Presenter Remote…', click: () => openRemoteTest() },
        ...(isMac ? [] : updates),
        { type: 'separator' },
        ...addressItems(front),
        // What the ZoomDown menu of macOS has besides: the version and the license.
        ...(isMac ? [] : [{ type: 'separator' }, { role: 'about', label: 'About ZoomDown' }]),
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/** The camera, the microphone and the screen: granted to the deck's page, through the system's prompts where there are any. */
function allowMedia() {
  const defaultSession = session.defaultSession;
  defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    if (permission === 'media') {
      const wanted = details.mediaTypes ?? ['audio', 'video'];
      void (async () => {
        let granted = true;
        if (process.platform === 'darwin') {
          if (wanted.includes('audio')) granted = (await systemPreferences.askForMediaAccess('microphone')) && granted;
          if (wanted.includes('video')) granted = (await systemPreferences.askForMediaAccess('camera')) && granted;
        }
        callback(granted);
      })();
      return;
    }
    // The screens' places (the Window Management API) let a recording note where the camera's floating window is.
    callback(['display-capture', 'fullscreen', 'clipboard-read', 'clipboard-sanitized-write', 'window-management'].includes(permission));
  });
  // Filming the screen. On macOS and Windows the app's own dialog (picker.mjs) offers the entire
  // screens and the windows, and the computer's sound: the system's own picker (macOS 15) would
  // give the screen without its sound, which the app can ask for only here. On Linux the system's
  // own dialog (PipeWire's) comes with listing the sources, so the app films the screen its window
  // is on, whole, which is what a talk that leaves the deck needs.
  defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    try {
      // The deck's window that asks: the screen it is on is the one to film.
      let win = null;
      try {
        const contents = request.frame ? webContents.fromFrame(request.frame) : null;
        win = contents ? BrowserWindow.fromWebContents(contents) : null;
      } catch {
        /* the frame is gone */
      }
      win ??= focusedDeck()?.win ?? null;
      const display = win ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay();
      const screens = (sources) => sources.find((candidate) => candidate.display_id === String(display.id)) ?? sources.find((candidate) => candidate.id.startsWith('screen:')) ?? null;
      let source;
      let sound = request.audioRequested;
      if (process.platform === 'linux') {
        source = screens(await desktopCapturer.getSources({ types: ['screen'] }));
        if (!source) throw new Error('No screen to capture');
      } else {
        // The app's own windows (the deck, the camera's window, this dialog) are left out: filming them shows nothing new.
        const own = new Set(BrowserWindow.getAllWindows().map((window) => window.getMediaSourceId()));
        const sources = (await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 200 } }))
          .filter((candidate) => !own.has(candidate.id))
          .sort((a, b) => Number(b.id.startsWith('screen:')) - Number(a.id.startsWith('screen:')));
        const choice = await pickSource({ parent: win ?? undefined, sources, sound: request.audioRequested ? true : null, preselect: screens(sources)?.id });
        if (!choice) {
          callback({});
          return;
        }
        source = choice.source;
        sound = request.audioRequested && choice.sound;
      }
      // The computer's sound comes with the screen as a loopback of the output, where the platform allows it (Windows; macOS 13 and later).
      try {
        callback({ video: source, ...(sound ? { audio: 'loopback' } : {}) });
      } catch {
        callback({ video: source });
      }
    } catch (error) {
      console.error('Screen capture:', error);
      callback({});
    }
  });
}

/**
 * The app's program with one of the zoomdown command's words first, as `zoomdown open slides.zd`
 * reaches it where the Linux package puts the program itself on the PATH as zoomdown: it runs the
 * command, as its launcher (desktop/bin/zoomdown.sh) does, without a window, and ends with it. A
 * file of that name in the folder is a deck, as before.
 */
const COMMAND_WORDS = new Set(['open', 'serve', 'jump', 'check', 'build', 'mcp', 'migrate', 'editors', 'help', '--help', '-h']);
const commandWord = startArguments()[0];
const asCommand = Boolean(commandWord && COMMAND_WORDS.has(commandWord) && !existsSync(resolve(commandWord)));
if (asCommand) {
  if (process.platform === 'darwin') app.dock?.hide();
  const command = spawn(process.execPath, [join(packageRoot, 'bin', 'zoomdown.mjs'), ...startArguments()], { stdio: 'inherit', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } });
  command.on('exit', (code) => app.exit(code ?? 1));
  command.on('error', (error) => {
    console.error(error.message);
    app.exit(1);
  });
}

// A second start hands its own arguments over as they were: the command line Electron passes
// along puts the switches first, which would split --editor from its value.
const lock = !asCommand && app.requestSingleInstanceLock({ args: argv, cwd: process.cwd() });
if (asCommand) {
  // The command runs, and the program ends with it.
} else if (!lock) {
  app.quit();
} else {
  // Another start of the app (a double-click on a deck, or the zoomdown command when the app did
  // not answer on its socket) hands its decks and options over to this one, and quits.
  app.on('second-instance', (_event, commandLine, workingDirectory, additionalData) => {
    const handed = additionalData && typeof additionalData === 'object' && Array.isArray(additionalData.args) ? additionalData : null;
    const args = handed ? handed.args.filter((arg) => typeof arg === 'string') : ownArguments(commandLine.slice(1));
    const cwd = handed && typeof handed.cwd === 'string' ? handed.cwd : workingDirectory || process.cwd();
    let request;
    try {
      request = requestOf(args, cwd);
    } catch (error) {
      console.error('Arguments:', error.message);
      return;
    }
    if (request.editor) {
      givenEditor = request.editor;
      buildMenu();
    }
    if (!request.decks.length) {
      if (decks.size) bringForward(focusedDeck()?.win);
      else void start();
      return;
    }
    for (const deck of request.decks) void openChosen(deck, request.options);
  });
  const pendingFiles = [];
  app.on('open-file', (event, path) => {
    event.preventDefault();
    if (app.isReady()) void openChosen(path);
    else pendingFiles.push(path);
  });
  app.whenReady().then(async () => {
    try {
      keepSetUp(setupContext());
    } catch (error) {
      console.error('Setup:', error);
    }
    // Outside macOS, About sits in the Help menu: the version and the license, with the website.
    if (process.platform !== 'darwin') {
      app.setAboutPanelOptions({ applicationName: 'ZoomDown', applicationVersion: VERSION, copyright: 'MIT License', website: DOCS, iconPath: join(here, 'resources', 'icon.png') });
    }
    allowMedia();
    buildMenu();
    void findEditors();
    // The zoomdown command shows decks here through the app's socket, and the tools of AI
    // assistants (zoomdown mcp) borrow hidden windows through it to draw decks in.
    assistant = assistantWindows({ BrowserWindow, session });
    socket = await startAppSocket({ version: VERSION, show: showRequest, windows: assistant, assistants: assistantsChanged, log: (text) => console.log(`[socket] ${text}`) });
    for (const deck of pendingFiles.splice(0)) await openChosen(deck);
    for (const deck of started.decks) await openChosen(deck, started.options);
    if (!decks.size) await start();
    app.on('activate', () => {
      if (decks.size) return;
      if (lastDeck) void openChosen(lastDeck);
      else void start();
    });
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('before-quit', () => {
    updater?.abort();
    socket?.close();
    assistant?.closeAll();
    // A render under way is left for the next run, which takes it up again.
    for (const window of renderWindows.values()) if (!window.isDestroyed()) window.destroy();
    for (const record of decks.values()) void record.preview?.server.close().catch(() => undefined);
  });
}
