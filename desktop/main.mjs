/**
 * The desktop app: the same player and preview server as `zoomdown serve`, in a window of its
 * own. It starts the server in this process (so pairing, recordings, the editor sync and the
 * command's flags all work as in the browser), opens the deck in a Chromium window, and adds
 * what a desktop program is expected to have: menus, Open and Open Recent, the system's
 * permission prompts for the camera and the microphone, and a screen picker for filming.
 * Started with a deck (from the command line, or from the system by double-click or drop) it
 * opens that deck; started bare it asks for one in the folder used last, and the first time it
 * offers to download the tour deck into a folder of the user's.
 *
 *   ZoomDown [slides.zd | paper.pdf | deck.ts] [--local] [--port N] [--editor NAME] [--watch PATH] [--scene Name]
 *
 * The installers register the app for `.zd` files, so the system opens a deck with it on a
 * double-click; a deck's `.md` (the extension before `.zd`) opens from the app or the command line.
 */
import { app, BrowserWindow, Menu, dialog, nativeImage, net, shell, session, desktopCapturer, screen, systemPreferences } from 'electron';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { delimiter, dirname, join, resolve, basename } from 'node:path';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { startPreview, parseArgs, resolveDeckPath, deckKind } from '../bin/zoomdown.mjs';
import { FOLDER as RECORDINGS } from '../bin/recordings.mjs';
import { listJobs, resumeRenders } from '../bin/render.mjs';
import { compareVersions, downloadTour, tourDeck, tourInfo, TOUR_FOLDER, TOUR_SITE } from './tour.mjs';
import { Updater, LATEST_RELEASE, probeInstall } from './update.mjs';
import { pickSource } from './picker.mjs';
import { appContext, applySetup, keepSetUp, readRecord, setupDue, setupRows, writeRecord } from './setup.mjs';
import { chosenEditor, editorChoices, pathFolders, runningEditors, runningPrograms } from './editor.mjs';
import { execFile } from 'node:child_process';
import { showSetup } from './setup-page.mjs';
import { isRemotePage, remotePage } from './remote.mjs';
import { startAssistantRelay } from './assistant.mjs';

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
 * address; when it is busy the next free port is taken. Away from the 8000 of a preview started
 * from a terminal, so the two never collide.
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

const argv = ownArguments(process.argv.slice(app.isPackaged ? 1 : 2));
// The app listens on the network, so a tablet can pair with it without a flag that a Finder-opened app cannot pass; --local keeps it to this computer.
const localOnly = argv.includes('--local');
const options = parseArgs(argv.filter((arg) => arg !== '--local'));
options.host = options.host || !localOnly;
const smokeShot = process.env.ZOOMDOWN_SMOKE || null;
// On Linux the computer's sound comes with a screen share through PulseAudio (or PipeWire's
// PulseAudio service), which Chromium does behind a feature switch.
if (process.platform === 'linux') app.commandLine.appendSwitch('enable-features', 'PulseaudioLoopbackForScreenShare');
// The deck draws with WebGL. Where Chromium cannot use the graphics card (a blocked driver, a
// virtual machine, some Linux desktops), it no longer falls back to drawing WebGL in software unless
// told to, and the deck would not load at all; the software fallback is used only then.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');

let win = null;
let preview = null;
let current = null;

/**
 * Updates: once a deck is open, and every hour after, the app looks for a newer release and offers
 * it, never during a talk shown full screen or recorded (see update.mjs).
 * Only an installed app updates itself; run from a checkout, ZOOMDOWN_UPDATE_FEED (the address
 * of a release, as GitHub's API describes it) tries the check and its prompts.
 */
/**
 * Whether the app is free for an update: no dialog of the app's is open (one open keeps the app
 * from quitting, so installing waits for it), and, for a prompt, a deck is shown in the window and
 * not presented full screen (so an update is offered only once a deck is open, and never interrupts a talk).
 */
let openDialogs = 0;
let deckShown = false;
const freeWaiters = new Set();
function isFree(purpose) {
  if (openDialogs > 0) return false;
  return purpose === 'quit' || Boolean(win && deckShown && !win.isFullScreen());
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

const VERSION = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')).version;
/** How often the running app looks for a newer release, after the look at startup. */
const UPDATE_INTERVAL = 60 * 60 * 1000;

/** Whether the deck's page is recording a talk: an update's prompt waits until it stops. A page that does not answer within two seconds is taken as not recording. */
async function deckRecording() {
  try {
    const asked = win?.webContents.executeJavaScript('Boolean(window.zoomdown?.ui?.recording)', false) ?? Promise.resolve(false);
    return Boolean(await Promise.race([asked, new Promise((resolve) => setTimeout(() => resolve(false), 2000))]));
  } catch {
    return false;
  }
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
    window: () => win,
    deck: () => current,
    whenFree: whenFreeForUpdate,
    progress: (fraction) => win?.setProgressBar(fraction),
    quit: () => app.quit(),
    relaunch: (options) => app.relaunch(options),
    onChange: () => buildMenu(),
  })
  : null;

/**
 * Rendering a talk as a video happens in a hidden window of its own: the render page draws the
 * deck off the clock and the server composes the file with ffmpeg (bin/render.mjs). The window
 * stays until the job is over or fails; one talk is rendered at a time, the others wait.
 */
const renderWindows = new Map();
let renderQueue = Promise.resolve();
function openRenderPage(url, job) {
  const run = async () => {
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
  const queued = renderQueue.then(run, run);
  renderQueue = queued.catch(() => undefined);
  return queued;
}

/** Take up the renders the deck's folder was left with by an earlier run. */
async function resumePendingRenders(deckPath) {
  const folder = join(dirname(deckPath), RECORDINGS);
  try {
    for (const page of await resumeRenders(folder)) void openRenderPage(page.url, { folder, talk: page.talk, output: page.output });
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
let givenEditor = options.editor;
const EDITOR_RECORD = () => join(app.getPath('userData'), 'editor.json');
const NO_EDITOR = 'Choose an editor under File ▸ Open Source Lines In.';
let editorList = null;
let editorSearch = null;

/** The PATH of a login shell (macOS and Linux), or the app's own when the shell does not answer. */
function shellPath() {
  const own = pathFolders(process.env);
  if (process.platform === 'win32') return Promise.resolve(own);
  return new Promise((done) => {
    execFile(process.env.SHELL || '/bin/sh', ['-lc', 'printf %s "$PATH"'], { timeout: 4000, encoding: 'utf8' }, (error, stdout) => {
      const found = !error && stdout.trim() ? stdout.trim().split(':').filter(Boolean) : [];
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

/** Serve `deckPath` (replacing the deck served so far) and show it in the window. */
async function openDeck(deckPath) {
  // Linux file managers hand the desktop entry's %U a file:// URL rather than a path.
  if (/^file:\/\//i.test(deckPath)) deckPath = fileURLToPath(deckPath);
  let target;
  try {
    target = resolveDeckPath(deckPath);
  } catch (error) {
    // A deck.json from before: say where its settings go now.
    dialog.showErrorBox('ZoomDown', error.message);
    return;
  }
  if (!existsSync(target) || !deckKind(target)) {
    dialog.showErrorBox('ZoomDown', `ZoomDown can’t open ${deckPath} as a deck.\nChoose a .zd or .md file, a PDF, a slide module, a Slajdomat index.html file or a website folder exported by ZoomDown.`);
    return;
  }
  const previous = preview;
  preview = null;
  if (previous) await previous.server.close().catch(() => undefined);
  try {
    preview = await startPreview({
      ...options,
      positional: [target],
      open: false,
      // The app's own port when free, the next free one otherwise; --port insists on one.
      port: options.port ?? DESKTOP_PORT,
      strictPort: options.port !== null,
      cacheDir: join(app.getPath('userData'), 'vite-cache'),
      editor: sourceEditor,
      noEditor: NO_EDITOR,
      openRenderPage,
    });
  } catch (error) {
    dialog.showErrorBox('ZoomDown', `Couldn’t start the deck preview.\n${error.message}`);
    return;
  }
  current = target;
  console.log(`ZoomDown preview at ${preview.url}`);
  remember(target);
  if (!win) createWindow();
  await win.loadURL(preview.url);
  deckShown = true;
  freeChanged();
  void resumePendingRenders(target);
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
}

let remoteWindow = null;
/** The windows lent to AI assistants (desktop/assistant.mjs), once it listens. */
let assistant = null;

/**
 * A window with the page that shows what each button of a presenter remote sends and what the
 * deck does with it. It shares the deck's storage, hence its keys, when it comes from the
 * deck's server; without a deck it shows what the remote sends only.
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
  const page = remotePage(preview?.url, packageRoot);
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
  return appContext({ version: VERSION, appPath: app.getAppPath(), install: app.isPackaged ? probeInstall() : null, home: homedir() });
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
      parent: win,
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

function createWindow() {
  win = new BrowserWindow({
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
  win.on('closed', () => {
    win = null;
    deckShown = false;
    // Outside macOS the app ends with its window: the assistants' hidden windows must not keep it running.
    if (process.platform !== 'darwin') assistant?.closeWindows();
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
    // A file dropped on a web page opens as a new tab: here it opens as the deck.
    if (/^file:/i.test(url)) void openDeck(url);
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
      void openDeck(url);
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
  // ZOOMDOWN_SMOKE=<file.png>: wait for the deck to be ready, capture the window to the file and quit.
  if (smokeShot) {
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
}

/** Ask for a deck, starting in `folder` (the last one used, by default); whether one was opened. */
async function chooseDeck(folder = readStore().folder) {
  const result = await modal(dialog.showOpenDialog(win ?? undefined, {
    title: 'Open a deck',
    ...(folder ? { defaultPath: folder } : {}),
    properties: ['openFile'],
    filters: [
      { name: 'Decks', extensions: ['zd', 'md', 'markdown', 'pdf', 'ts', 'js', 'mjs', 'tsx', 'html'] },
      { name: 'All files', extensions: ['*'] },
    ],
  }));
  if (result.canceled || !result.filePaths[0]) return false;
  await openDeck(result.filePaths[0]);
  return Boolean(current);
}

/**
 * Download the tour deck, with its examples, from the documentation site into a folder the user
 * chooses, and open it; whether one was opened. The app does not carry the tour: it always gets
 * the one the site shows. A copy already there is opened as it is, or its deck files downloaded
 * afresh (talks recorded in it stay). A tour written for a newer ZoomDown than this app is
 * downloaded only when the user says so, after the offer of an update.
 */
async function offerTour() {
  const chosen = await modal(dialog.showOpenDialog(win ?? undefined, {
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
    const { response } = await modal(dialog.showMessageBox(win ?? undefined, {
      type: 'question',
      message: 'This folder already contains a copy of the tour',
      detail: `${target}\n\nOpen your copy or download the tour again. Downloading again overwrites the tour files, including your edits. Your recordings are safe either way.`,
      buttons: ['Open Existing Tour', 'Download Again', 'Cancel'],
      defaultId: 0,
      cancelId: 2,
    }));
    if (response === 2) return false;
    if (response === 0) {
      await openDeck(tourDeck(target));
      return Boolean(current);
    }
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
    const { response } = await modal(dialog.showMessageBox(win ?? undefined, {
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
  win?.setProgressBar(2);
  try {
    deck = await downloadTour(parent, { replace, info, scratch: join(app.getPath('temp'), 'zoomdown-tour'), site: TOUR_FROM, fetch });
  } catch (error) {
    failed(error);
    return false;
  } finally {
    win?.setProgressBar(-1);
  }
  await openDeck(deck);
  return Boolean(current);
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
    if (!opened && !win) return start();
    return;
  }
  const opened = await chooseDeck(store.folder);
  if (!opened && !win) app.quit();
}

function buildMenu() {
  const recent = readRecent();
  const isMac = process.platform === 'darwin';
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
            ? recent.map((item) => ({ label: `${basename(dirname(item))}/${basename(item)}`, toolTip: item, click: () => void openDeck(item) }))
            : [{ label: 'No recent decks', enabled: false }],
        },
        { type: 'separator' },
        { label: 'Download the Tour Deck…', click: () => void offerTour() },
        { type: 'separator' },
        { label: 'Reload Deck', accelerator: 'CmdOrCtrl+Shift+R', click: () => win?.webContents.reload() },
        { label: 'Reveal Deck Folder', enabled: Boolean(current), click: () => { if (current) shell.showItemInFolder(current); } },
        { label: 'Open Source Lines In', submenu: editorMenu() },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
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
        { label: `Preview: ${preview ? preview.url : 'not running'}`, enabled: false },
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
        const choice = await pickSource({ parent: win, sources, sound: request.audioRequested ? true : null, preselect: screens(sources)?.id });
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

// A second start hands its own arguments over as they were: the command line Electron passes
// along puts the switches first, which would split --editor from its value.
const lock = app.requestSingleInstanceLock({ args: argv, cwd: process.cwd() });
if (!lock) {
  app.quit();
} else {
  // Another start of the app (a deck opened from a terminal or by an editor's Preview, through
  // `zoomdown open`) hands its deck and --editor over to this one, and quits.
  app.on('second-instance', (_event, commandLine, workingDirectory, additionalData) => {
    const handed = additionalData && typeof additionalData === 'object' && Array.isArray(additionalData.args) ? additionalData : null;
    const own = (handed ? handed.args.filter((arg) => typeof arg === 'string') : ownArguments(commandLine.slice(1))).filter((arg) => arg !== '--local');
    if (handed && typeof handed.cwd === 'string') workingDirectory = handed.cwd;
    // A flag without its value would make the parser end this process.
    if (WITH_VALUE.has(own[own.length - 1])) own.pop();
    let given;
    try {
      given = parseArgs(own);
    } catch (error) {
      console.error('Arguments:', error);
      return;
    }
    const deck = given.positional[given.positional.length - 1];
    if (given.editor && given.editor !== process.env.ZOOMDOWN_EDITOR) {
      givenEditor = given.editor;
      buildMenu();
    }
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
    // The editor stays in front unless the app takes it.
    if (process.platform === 'darwin') app.focus({ steal: true });
    if (deck) void openDeck(/^file:\/\//i.test(deck) ? deck : resolve(workingDirectory || process.cwd(), deck));
  });
  let pendingFile = null;
  app.on('open-file', (event, path) => {
    event.preventDefault();
    if (app.isReady()) void openDeck(path);
    else pendingFile = path;
  });
  app.whenReady().then(async () => {
    try {
      keepSetUp(setupContext());
    } catch (error) {
      console.error('Setup:', error);
    }
    allowMedia();
    buildMenu();
    void findEditors();
    // The tools of AI assistants (zoomdown mcp) draw decks in hidden windows of this app.
    void startAssistantRelay({ BrowserWindow, session, version: VERSION, log: (text) => console.log(`[assistant] ${text}`) }).then((relay) => { assistant = relay; });
    const deck = pendingFile ?? options.positional[0];
    if (deck) await openDeck(deck);
    if (!current) await start();
    app.on('activate', () => {
      if (win) return;
      if (current) void openDeck(current);
      else void start();
    });
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('before-quit', () => {
    updater?.abort();
    assistant?.close();
    // A render under way is left for the next run, which takes it up again.
    for (const window of renderWindows.values()) if (!window.isDestroyed()) window.destroy();
    if (preview) void preview.server.close().catch(() => undefined);
  });
}
