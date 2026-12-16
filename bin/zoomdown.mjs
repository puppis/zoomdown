#!/usr/bin/env node
/**
 * zoomdown command line: preview a deck while editing, or build a
 * static HTML bundle (optionally a single self-contained file).
 *
 *   zoomdown open <deck> [--editor NAME] [--browser]   the deck in the ZoomDown app, or as serve shows it without the app
 *   zoomdown serve <deck> [--port N] [--host] [--no-open] [--editor NAME] [--watch PATH]...   (port 8000 or the next free one)
 *   zoomdown build <deck> -o <folder> [--one-file] [--show-outline] [--without-notes] [--without-talks] [--with-source] [--all-files]
 *   zoomdown jump <file> <line>        show, in the running preview, the stop of a source line
 *   zoomdown mcp [--chrome PATH] [--root FOLDER]... [--config]   tools for AI assistants (bin/mcp.mjs)
 *   zoomdown migrate <file>... [--from VERSION] [--no-check]   rewrite decks in the current dialect
 *
 * `<deck>` is a Markdown file (its settings in its front matter), a PDF, or a JS/TS module
 * exporting a deck definition (optionally `--scene Name` for a named export).
 */
import { promises as fs } from 'node:fs';
import { accessSync, closeSync, constants as fsConstants, existsSync, openSync, readFileSync, readSync, realpathSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve, relative, basename, extname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { exec } from 'node:child_process';
import { homedir, tmpdir } from 'node:os';
import { allowedHosts, lanAddresses, padRelay } from './relay.mjs';
import { localActions } from './guard.mjs';
import { EDITOR_PRESETS, editorSync, fsAddress, previews, previewsFor, requestJump, slashes } from './sync.mjs';
import { findApp, launchApp } from './desktop-app.mjs';
import { chosenEditor, editorChoices, pathFolders, runningEditors, runningPrograms } from './editor-finder.mjs';
import { FOLDER as RECORDINGS, isRecordingFile, recordingStore, writeIndex } from './recordings.mjs';
import { boardStore, isBoardFile } from './whiteboard.mjs';
import { renderStore } from './render.mjs';
import { exportStore, exportWriting } from './export.mjs';
import { extractBundle, isJournal } from './bundle.mjs';
import { resolveFromPackage } from './resolve.mjs';
import { resolveSettings } from '../src/markup/frontmatter.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const packageRoot = resolve(here, '..');
const require = createRequire(import.meta.url);
/** `zoomdown` and `manim-web` resolve against this package from a deck anywhere on disk. */
const resolveDeps = resolveFromPackage(packageRoot);

function usage(message) {
  if (message) console.error(`error: ${message}\n`);
  console.error(`usage:
  zoomdown open <deck> [--editor NAME] [--browser]
      Shows the deck in the ZoomDown app when it is installed, else as zoomdown serve does.
      --browser uses the browser even with the app. Editors' Preview shortcuts run this.
  zoomdown serve <deck> [--port N] [--host] [--no-open] [--editor NAME] [--scene Name] [--watch PATH]...
      --host lets tablets pair and other devices on your network view the deck.
             Only this computer can save, delete or open files through the preview.
      --editor opens the source for the current step. Give an editor name (emacs, sublime,
               code, vim or jetbrains) or a command with {file} and {line}.
  zoomdown build <deck> -o <folder> [--one-file] [--show-outline] [--without-notes] [--without-talks] [--with-source] [--all-files] [--scene Name]
      --without-notes omits presenter notes (::: notes) from the export.
      --without-talks omits recordings from a folder export. Single files always omit them.
      --with-source includes readable markup and comments. By default, ZoomDown exports
                    the parsed deck.
      --all-files includes even unused files in the deck folder. To include the markup,
                  also use --with-source.
  zoomdown jump <file> <line>          show the step for this line in the running preview
  zoomdown mcp [--chrome PATH] [--root FOLDER]... [--config]
      Tools for AI assistants, which start it: they open, check and picture a deck.
      --config prints the lines that add it to Claude Code, Codex, ChatGPT and the Claude app.
  zoomdown migrate <file>... [--from VERSION] [--no-check]
      Update decks, included files, components and inherited YAML settings to the current syntax.
      By default, ZoomDown compares each deck before and after the update. It writes the files
      only if every deck still parses to the same result.
      --from specifies the original release. This also converts syntax whose meaning changed,
             such as coordinates in 0.9.0. Use this option only once per deck.`);
  process.exit(message ? 2 : 0);
}

export function parseArgs(argv) {
  const options = { watch: [], open: true, oneFile: false, showOutline: false, withoutNotes: false, withoutTalks: false, withSource: false, allFiles: false, check: true, port: null, host: false, output: null, scene: null, editor: process.env.ZOOMDOWN_EDITOR || null, positional: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--port') options.port = Number(argv[++i]);
    else if (arg === '--no-open') options.open = false;
    else if (arg === '--browser') options.browser = true;
    else if (arg === '--host') options.host = true;
    else if (arg === '--editor') options.editor = argv[++i] ?? usage('--editor needs an editor name or command');
    else if (arg === '--watch') options.watch.push(resolve(argv[++i]));
    else if (arg === '-o' || arg === '--output') options.output = resolve(argv[++i]);
    else if (arg === '--one-file') options.oneFile = true;
    else if (arg === '--show-outline') options.showOutline = true;
    else if (arg === '--without-notes') options.withoutNotes = true;
    else if (arg === '--without-talks') options.withoutTalks = true;
    else if (arg === '--with-source') options.withSource = true;
    else if (arg === '--all-files') options.allFiles = true;
    else if (arg === '--no-check') options.check = false;
    else if (arg === '--from') options.from = /^v?\d+(\.\d+)*$/.test(argv[i + 1] ?? '') ? argv[++i].replace(/^v/, '') : usage('--from needs the release the decks were written for, such as 0.8.22');
    else if (arg === '--scene') options.scene = argv[++i];
    else if (arg === '-h' || arg === '--help') usage();
    else if (arg.startsWith('-')) usage(`unknown option ${arg}`);
    else options.positional.push(arg);
  }
  return options;
}

const optionalStubs = Object.fromEntries(
  ['pptxgenjs', '@myriaddreamin/typst.ts', '@myriaddreamin/typst-ts-web-compiler', '@myriaddreamin/typst-ts-renderer'].map(
    (name) => [name, resolve(packageRoot, 'src/stubs/empty.ts')],
  ),
);

/** Replace the engine's lazily loaded chunks for unused features (video/PDF export, loaders, passes, Typst) with the empty stub. */
const UNUSED_ENGINE_CHUNKS = /(?:^|[\\/])(?:(?:mp4|webm)-muxer|jspdf\.es\.min|lottie|html2canvas|GLTFLoader|OBJLoader|MTLLoader|BokehPass|UnrealBloomPass|FontLoader|TextGeometry|wasm-pack-shim)-[\w-]+\.js$/;
const dropEngineMuxers = {
  name: 'zoomdown-drop-unused-engine-chunks',
  enforce: 'pre',
  resolveId(id, importer) {
    if (UNUSED_ENGINE_CHUNKS.test(id) && importer && /manim-web/.test(importer)) return optionalStubs.pptxgenjs;
    return null;
  },
};

/**
 * The manifest of a Slajdomat presentation at `path`: the presentation's folder, its viewer page
 * (`index.html`) or its `manifest.json`; null for anything else.
 */
export function slajdomatManifestPath(path) {
  let candidate = null;
  try {
    if (statSync(path).isDirectory()) candidate = join(path, 'manifest.json');
    else if (basename(path).toLowerCase() === 'manifest.json') candidate = path;
    else if (/\.html?$/i.test(path)) candidate = join(dirname(path), 'manifest.json');
  } catch {
    return null;
  }
  if (!candidate || !existsSync(candidate)) return null;
  try {
    const tree = JSON.parse(readFileSync(candidate, 'utf8'))?.tree;
    return tree && tree.type === 'child' && typeof tree.id === 'string' ? candidate : null;
  } catch {
    return null;
  }
}

/** What an exported folder shows when it is opened from the disk, where browsers will not run it. */
const FROM_DISK = '<div style="max-width:36em;margin:12vh auto;padding:0 24px;font:17px/1.55 system-ui,sans-serif;color:#222">'
  + '<h1 style="font-size:22px;margin:0 0 12px">This presentation needs a web server</h1>'
  + '<p>It was exported as a folder for a website, and a browser cannot play such a folder from the disk.</p>'
  + '<p>Open the folder with ZoomDown instead (the desktop app, File, Open Deck, or <code>zoomdown serve</code> and the folder), or put it on a website.</p>'
  + '<p>For a presentation that opens with a double-click, export it again as <strong>One HTML file</strong>.</p></div>';

/** The mark every page `zoomdown build` writes carries in its head. */
export const EXPORT_MARK = '<meta name="generator" content="ZoomDown">';

/**
 * The page a path names when it is a web page exported by ZoomDown (its folder, or its
 * index.html), which is shown as it is rather than read as a deck; null otherwise.
 */
export function exportedPage(path) {
  let page = null;
  try {
    if (statSync(path).isDirectory()) page = join(path, 'index.html');
    else if (/\.html?$/i.test(path)) page = path;
  } catch {
    return null;
  }
  if (!page || !existsSync(page)) return null;
  try {
    const handle = openSync(page, 'r');
    const head = Buffer.alloc(4096);
    const read = readSync(handle, head, 0, head.length, 0);
    closeSync(handle);
    return head.subarray(0, read).toString('utf8').includes(EXPORT_MARK) ? page : null;
  } catch {
    return null;
  }
}

/**
 * The deck to use for a path: the file itself. A deck's settings are the front matter of its
 * Markdown, so a Markdown file is always the whole deck, whichever way it is opened. A JSON
 * file is no deck: its settings belong at the top of the Markdown. A Slajdomat presentation,
 * by its folder, its `index.html` or its `manifest.json`, is its manifest.
 */
export function resolveDeckPath(path) {
  const deckPath = resolve(path);
  const page = exportedPage(deckPath);
  if (page) return page;
  const slajdomat = slajdomatManifestPath(deckPath);
  if (slajdomat) return slajdomat;
  if (extname(deckPath).toLowerCase() === '.json') {
    throw new Error(`${path}: a deck is its Markdown file now; move the settings of this JSON file into the front matter at the top of the Markdown (between --- lines) and open the Markdown`);
  }
  return deckPath;
}

/** How front matter reaches files on disk: their text, and paths resolved against a file. */
const DISK = {
  read: (location) => fs.readFile(location, 'utf8'),
  join: (location, path) => resolve(dirname(location), path),
};

/**
 * The settings of a Markdown deck on disk: its front matter over the files it extends, paths
 * absolute; the Markdown with its front matter left blank; the files extended.
 */
export async function deckSettings(deckPath) {
  return resolveSettings(await fs.readFile(deckPath, 'utf8'), deckPath, DISK);
}

/**
 * The Markdown without its `::: notes` blocks (the presenter's notes, for the slide or a step),
 * each left as blank lines so the other lines keep their numbers; fenced code is left alone.
 * Exports made with --without-notes carry no notes at all, so a deck handed out keeps them private.
 */
export function stripNotes(text) {
  const lines = text.split(/\r?\n/);
  let fence = null;
  for (let index = 0; index < lines.length; index += 1) {
    const code = /^\s*(`{3,}|~{3,})/.exec(lines[index]);
    if (code) {
      if (fence === null) fence = code[1];
      else if (code[1][0] === fence[0] && code[1].length >= fence.length) fence = null;
      continue;
    }
    if (fence !== null || !/^\s*:::\s*notes(?:\s+\{.*\})?\s*$/.test(lines[index])) continue;
    let depth = 1;
    let end = index + 1;
    for (; end < lines.length; end += 1) {
      const inner = /^\s*:::\s*(.*?)\s*$/.exec(lines[end]);
      if (!inner) continue;
      depth += inner[1] ? 1 : -1;
      if (depth === 0) break;
    }
    for (let blank = index; blank <= Math.min(end, lines.length - 1); blank += 1) lines[blank] = '';
    index = end;
  }
  return lines.join('\n');
}

/** The kinds of library folders a deck has, with the configuration key and the standard folder name of each. */
export const LIBRARY_KINDS = [
  { key: 'paths', folder: null, modules: false },
  { key: 'artworks', folder: 'artworks', modules: true },
  { key: 'fonts', folder: 'fonts', modules: false },
  { key: 'effects', folder: 'effects', modules: true },
  { key: 'charts', folder: 'charts', modules: true },
  { key: 'languages', folder: 'languages', modules: false },
  { key: 'codeThemes', folder: 'code-themes', modules: false },
  { key: 'themes', folder: 'themes', modules: false },
  { key: 'slides', folder: 'slides', modules: true },
  { key: 'directives', folder: 'directives', modules: true },
  { key: 'components', folder: 'components', modules: false },
  { key: 'transitions', folder: 'transitions', modules: true },
];

/**
 * The folders a deck names besides its own: the `paths` searched for imports, images, videos
 * and pages, and the library folders (artworks, fonts, effects, charts, languages, code themes,
 * themes, slide classes) its front matter names, or the files it extends do, or standing next to
 * the Markdown under their standard names; existing ones only. `extended` lists the folders of
 * the files it extends, which are served and watched as well.
 */
export async function deckFolders(deckPath) {
  const markupDir = dirname(deckPath);
  const { settings, extended } = await deckSettings(deckPath);
  const result = { all: [], extended: [...new Set(extended.map((file) => dirname(file)))] };
  for (const { key, folder } of LIBRARY_KINDS) {
    const folders = (settings[key] ?? []).filter((candidate) => existsSync(candidate));
    const standard = folder ? join(markupDir, folder) : null;
    if (standard && existsSync(standard) && !folders.includes(standard)) folders.push(standard);
    result[key] = folders;
    result.all.push(...folders);
  }
  return result;
}

/**
 * What a preview reloads for (watch what you load): the files the deck's pages opened, or tried to
 * (a component looked for in several folders), since the last reload; the deck's Markdown and the
 * files it extends, read before any page opens; anything in its library folders (artworks, fonts,
 * effects, directives, …), where a new file may be the one a page looked for; and the paths given
 * with --watch. A file beside the deck that no page opened (another deck beside a shared settings
 * file, a README, a stray file) changes nothing. `reset` starts the list again after a reload,
 * the deck's settings read anew.
 */
export class ReloadWatch {
  constructor({ deckPath, extra = [] }) {
    this.deckPath = deckPath;
    this.extra = extra;
    this.libraries = [];
    this.base = new Set([deckPath]);
    this.opened = new Set();
    this.reading = 0;
  }

  /** Read the deck's settings: the files it extends and its library folders. */
  async load() {
    const reading = ++this.reading;
    try {
      const folders = await deckFolders(this.deckPath);
      const { extended } = await deckSettings(this.deckPath);
      // A save may come as several changes; what the last one reads counts.
      if (reading !== this.reading) return this;
      this.base = new Set([this.deckPath, ...extended]);
      this.libraries = LIBRARY_KINDS.filter(({ key }) => key !== 'paths').flatMap(({ key }) => folders[key] ?? []);
    } catch {
      // Settings saved half-written may not parse: keep watching what was there, so that the next
      // save of the deck, or of a file it extends, reloads.
    }
    return this;
  }

  /** Note a request of a page: a file served by its path (`/@fs/…`), query and fragment aside; returns the file, or null. */
  open(url) {
    const match = /^\/@fs(\/[^?#]*)/.exec(url ?? '');
    if (!match) return null;
    let file;
    try {
      file = decodeURIComponent(match[1]);
    } catch {
      return null;
    }
    if (sep !== '/') file = file.replace(/^\/(?=[A-Za-z]:)/, '').split('/').join(sep);
    this.opened.add(file);
    return file;
  }

  /** Whether a change to `file` concerns the deck. */
  concerns(file) {
    const under = (folder) => file === folder || file.startsWith(folder + sep);
    return this.base.has(file) || this.opened.has(file) || this.libraries.some(under) || this.extra.some(under);
  }

  /**
   * Start the list again, as a reload is sent: the pages will open what they need anew. It is
   * emptied at once, so that nothing a page opens while the settings are read anew is lost.
   */
  reset() {
    this.opened = new Set();
    return this.load();
  }
}

/**
 * Whether a preview ignores a change to `file`, for all that it lies in a watched folder: the
 * packages, Git's files, and exports, which go into a `build` or `dist` folder, inside one of
 * `roots`. What those folders hold is told by the path below the root, so a deck kept under a
 * folder of such a name reloads like any other.
 */
export function ignoredByPreview(file, roots) {
  const root = roots.find((candidate) => file.startsWith(candidate + sep));
  if (!root) return /[\\/](node_modules|\.git)[\\/]/.test(file);
  return /(^|[\\/])(node_modules|\.git|build|dist)([\\/]|$)/.test(relative(root, file));
}

/**
 * The extensions of markup files: `.zd`, the ZoomDown extension, and the Markdown ones that decks
 * had before it, still read the same way.
 */
export const MARKUP_EXTENSIONS = ['.zd', '.md', '.markdown'];

/**
 * The kind of deck a file holds, by its extension (a `manifest.json`, as `resolveDeckPath`
 * returns it, is a Slajdomat presentation); null for a file the command cannot serve.
 */
export function deckKind(deckPath) {
  if (basename(deckPath).toLowerCase() === 'manifest.json') return 'slajdomat';
  if (exportedPage(deckPath)) return 'page';
  const ext = extname(deckPath).toLowerCase();
  if (MARKUP_EXTENSIONS.includes(ext)) return 'markdown';
  if (ext === '.pdf') return 'pdf';
  if (['.ts', '.js', '.mjs', '.tsx'].includes(ext)) return 'module';
  return null;
}

function openBrowser(url) {
  const command = process.platform === 'darwin' ? `open "${url}"` : process.platform === 'win32' ? `start "" "${url}"` : `xdg-open "${url}"`;
  exec(command, (error) => {
    if (error) console.log(`Open ${url} in your browser.`);
  });
}

/** Whether `path`, or the nearest folder above it that exists, may be written. */
function writable(path) {
  let folder = path;
  while (!existsSync(folder) && dirname(folder) !== folder) folder = dirname(folder);
  try {
    accessSync(folder, fsConstants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Where Vite keeps its dependency cache: the package's own `node_modules/.vite` in a copy that
 * may be written (a checkout, an npm install), else the user's cache folder. The command of an
 * installed app runs from files that belong to root (the Linux package) or cannot be written at
 * all (an AppImage), and the preview would stay blank.
 */
export function viteCacheDir(root = packageRoot, platform = process.platform, env = process.env, home = homedir()) {
  if (writable(join(root, 'node_modules', '.vite'))) return null;
  const base =
    platform === 'win32' ? env.LOCALAPPDATA || tmpdir()
    : platform === 'darwin' ? join(home, 'Library', 'Caches')
    : env.XDG_CACHE_HOME || join(home, '.cache');
  return join(base, 'zoomdown', 'vite');
}

/**
 * Start the preview server for a deck and resolve with it, its URL and the deck it serves;
 * errors are thrown, not printed. `options` are those of `parseArgs`, plus `cacheDir` for
 * Vite's dependency cache when the package folder is not writable (an installed app),
 * `register: false` to leave the preview out of the list `zoomdown jump` reads, and `onReload`,
 * called with the file whose change reloads the pages.
 */
export async function startPreview(options) {
  if (!options.positional[0]) throw new Error('serve needs a deck path');
  const deckPath = resolveDeckPath(options.positional[0]);
  if (!existsSync(deckPath)) throw new Error(`deck not found: ${deckPath}`);
  const kind = deckKind(deckPath);
  if (!kind) throw new Error(`unsupported deck file ${deckPath}`);
  const deckDir = dirname(deckPath);
  // The deck's search and artwork folders are served and watched like its own folder.
  const folders = kind === 'markdown' ? await deckFolders(deckPath) : { all: [], extended: [] };
  const watchRoots = [...new Set([deckDir, ...options.watch, ...folders.all, ...folders.extended])];
  // Reloads follow what the deck loads, not the folders that hold it (watch what you load).
  const loaded = kind === 'markdown' ? await new ReloadWatch({ deckPath, extra: options.watch }).load() : null;
  const reloadPlugin = {
    name: 'zoomdown-reload',
    configureServer(server) {
      // The deck's own folder, its library folders and --watch are watched whole; a file a page
      // opens elsewhere (an extended settings file, an image in a search folder) once it is opened.
      const watched = [deckDir, ...options.watch, ...folders.all];
      for (const root of watched) server.watcher.add(root);
      if (loaded) {
        for (const file of loaded.base) server.watcher.add(file);
        server.middlewares.use((request, _response, next) => {
          const file = loaded.open(request.url);
          if (file && !watched.some((root) => file.startsWith(root + sep))) server.watcher.add(file);
          next();
        });
      }
      const onChange = (file) => {
        const inside = loaded ? loaded.concerns(file) : watchRoots.some((root) => file === root || file.startsWith(root + sep));
        // Recordings and the whiteboard are written by the player itself; a reload would interrupt the
        // talk being saved, as it would an export the player is writing into a folder that may lie
        // inside the deck's. The deck, and the files it extends, reload wherever they are kept.
        const own = file === deckPath || (loaded?.base.has(file) ?? false);
        if (!inside || (!own && (ignoredByPreview(file, watched) || isRecordingFile(file) || isBoardFile(file))) || exportWriting()) return;
        console.log(`[${new Date().toLocaleTimeString()}] ${relative(deckDir, file) || file} changed; reloading`);
        void loaded?.reset();
        server.ws.send({ type: 'full-reload' });
        options.onReload?.(file);
      };
      server.watcher.on('change', onChange);
      server.watcher.on('add', onChange);
      server.watcher.on('unlink', onChange);
    },
  };
  const { createServer } = await import('vite');
  const cacheDir = options.cacheDir ?? viteCacheDir();
  const server = await createServer({
    configFile: false,
    root: packageRoot,
    ...(cacheDir ? { cacheDir } : {}),
    resolve: { alias: optionalStubs },
    optimizeDeps: { entries: ['index.html'] },
    plugins: [localActions(), resolveDeps, dropEngineMuxers, reloadPlugin, padRelay(), editorSync({ editor: options.editor, roots: watchRoots, deck: deckPath, noEditor: options.noEditor ?? null, register: options.register ?? true }), recordingStore({ roots: watchRoots }), boardStore({ roots: watchRoots }), renderStore({ roots: watchRoots, openPage: options.openRenderPage ?? null }), exportStore({ roots: watchRoots, build: buildDeck })],
    // Bind the IPv4 loopback explicitly: "localhost" may resolve to ::1 only, which would leave
    // the printed 127.0.0.1 address refusing connections. Without --port, a busy 8000 falls
    // through to the next free port instead of failing, so a second preview can always start.
    server: {
      host: options.host ? '0.0.0.0' : '127.0.0.1',
      // A tablet reaches the server by the computer's name as well as by its address.
      allowedHosts: allowedHosts(),
      port: options.port ?? 8000,
      strictPort: options.strictPort ?? (options.port !== null && options.port !== 0),
      // A Slajdomat presentation's web pages often sit in a folder beside it (../Animations).
      fs: { allow: [packageRoot, ...watchRoots, ...(kind === 'slajdomat' ? [dirname(deckDir)] : [])] },
    },
    logLevel: 'warn',
  });
  await server.listen();
  const address = server.httpServer?.address();
  const port = address && typeof address === 'object' ? address.port : options.port ?? 8000;
  // /@fs/D:/… on Windows: the path begins with its drive, not with a slash.
  const deckParam = fsAddress(deckPath);
  const query = new URLSearchParams({ deck: deckParam });
  if (options.scene) query.set('scene', options.scene);
  // An exported page is shown as it is, its own player and files; a deck opens in this checkout's player.
  const url = kind === 'page' ? `http://127.0.0.1:${port}${encodeURI(deckParam)}` : `http://127.0.0.1:${port}/?${query.toString()}`;
  return { server, url, port, deckPath, kind, watchRoots };
}

/**
 * Without --editor or ZOOMDOWN_EDITOR, source lines open in an editor found as the desktop app
 * finds it (editor-finder.mjs): at each opening, the one open at that moment, else the first
 * found, those that ZoomDown's setup gave its keys first. Null when no editor is found.
 */
export async function automaticEditor({ platform = process.platform, home = homedir(), env = process.env } = {}) {
  let list = null;
  try {
    list = (await import('../editing/editors.mjs')).editors({ env, home, platform });
  } catch {
    /* the npm package has no editor setups: the built-in list of editors */
  }
  const choices = editorChoices({ platform, home, env, path: pathFolders(env, platform), list });
  if (!choices.length) return null;
  const pick = () => chosenEditor(choices, null, runningEditors(runningPrograms(platform)))?.spec ?? null;
  return Object.assign(pick, { choices });
}

async function serve(options) {
  if (!options.editor) {
    const automatic = await automaticEditor();
    if (automatic) options.editor = automatic;
  }
  let preview;
  try {
    preview = await startPreview(options);
  } catch (error) {
    usage(error.message);
  }
  const { server, url, port, kind, watchRoots } = preview;
  console.log(`ZoomDown preview (${kind}) at ${url}`);
  if (options.host) {
    const lan = lanAddresses();
    if (lan.length) console.log(`On the network: ${lan.map((address) => `http://${address}:${port}/`).join(', ')} (pair a tablet from the player's settings)`);
    else console.log('No network address found; a tablet cannot reach this preview');
  }
  if (options.port !== null && options.port !== 0 && port !== options.port) console.log(`(port ${options.port} was busy)`);
  const editor = typeof options.editor === 'function' ? options.editor() : options.editor;
  const keys = 'E, or Shift+Cmd+click (Shift+Ctrl+click on Windows and Linux) unless the player\'s Pointer settings say otherwise,';
  if (options.editor?.choices) console.log(`Inverse search: ${keys} opens the source in the editor that is open, else in ${options.editor.choices[0].name} (found: ${options.editor.choices.map((choice) => choice.name).join(', ')}; --editor NAME picks one)`);
  else if (editor) console.log(`Inverse search: ${keys} opens the source with "${editor}"`);
  else console.log('Inverse search is off: no editor found (pass --editor emacs|sublime|code|vim|zed|jetbrains or a command with {file} and {line})');
  console.log(`Forward search: zoomdown jump <file> <line> moves this preview to the stop of a line`);
  const extra = options.watch.length ? `, and ${options.watch.map((path) => relative(process.cwd(), path) || '.').join(', ')}` : '';
  console.log(kind === 'markdown'
    ? `Reloading when the deck, the files it extends or anything it loads changes${extra} — press Ctrl+C to stop`
    : `Watching ${watchRoots.map((root) => relative(process.cwd(), root) || '.').join(', ')} — press Ctrl+C to stop`);
  const stop = (reason) => {
    if (reason) console.log(reason);
    server.close().finally(() => process.exit(0));
  };
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop());
  // Editors stop a preview by ending the process that started it; when only that parent dies
  // (a shell wrapper, a build panel), the server would linger and keep the port. Follow it out.
  const parent = process.ppid;
  if (parent > 1) {
    setInterval(() => {
      if (process.ppid !== parent) stop('The process that started the preview has exited; stopping the server');
    }, 1000).unref();
  }
  if (options.open) openBrowser(url);
}

/**
 * The files of a deck folder that may travel with an export, by their paths inside the folder. Links
 * are followed, to folders too (a deck may link a folder it shares, such as a course's animations);
 * a folder reached twice is walked once, and a dangling link is left behind.
 */
export async function collectAssets(deckDir) {
  const files = [];
  const walked = new Set();
  async function walk(dir) {
    const real = await fs.realpath(dir);
    if (walked.has(real)) return;
    walked.add(real);
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', 'build', 'dist'].includes(entry.name) || entry.name.startsWith('.')) continue;
      const path = join(dir, entry.name);
      const target = entry.isSymbolicLink() ? await fs.stat(path).catch(() => null) : entry;
      if (target?.isDirectory()) await walk(path);
      else if (target?.isFile()) files.push(path);
    }
  }
  await walk(deckDir);
  return files;
}

/**
 * The files a web page of the deck loads by a relative path: those its `src` and `href` attributes
 * name, and the `./…` or `../…` paths written in its scripts (a page may try several places for its
 * library). An iframe page needs them in an export, although the export otherwise leaves the deck's
 * own scripts and `dist` folders behind. Only existing files inside `root` count.
 */
export async function pageReferences(page, root) {
  const html = await fs.readFile(page, 'utf8');
  const found = new Set();
  const patterns = [/\b(?:src|href)\s*=\s*["']([^"'#?]+)/gi, /["'`](\.{1,2}\/[^"'`#?\s]+)/g];
  for (const pattern of patterns) {
    for (const [, ref] of html.matchAll(pattern)) {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(ref)) continue;
      let path;
      try { path = decodeURI(ref); } catch { path = ref; }
      const file = resolve(dirname(page), path);
      const inside = relative(root, file);
      if (!inside || inside.startsWith('..')) continue;
      if ((await fs.stat(file).catch(() => null))?.isFile()) found.add(file);
    }
  }
  return [...found];
}

const MIME = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.apng': 'image/apng', '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.ogv': 'video/ogg', '.mov': 'video/quicktime', '.html': 'text/html', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.json': 'application/json', '.pdf': 'application/pdf', '.csv': 'text/csv', '.tsv': 'text/tab-separated-values', '.txt': 'text/plain' };

/** The files whose text may name other files of the deck: pages, style sheets, drawings, data. */
const TEXT_FILES = new Set(['.html', '.htm', '.css', '.svg', '.json', '.csv', '.tsv', '.txt']);
/** The files whose scripts may build a file's path, of which they write the folder only. */
const SCRIPTED_FILES = new Set(['.html', '.htm']);

/**
 * The names a deck uses for its files, read from the parsed deck, its settings and the text of its
 * code and pages; a file the deck uses is named by its path, or by its name alone for what is found
 * by name (`[[icon: server]]` is `artworks/server.svg`, the font Inter is `fonts/Inter-Bold.woff2`).
 * In code, a folder written in a path counts for every file in it, since code may build the rest.
 * Letters are compared without case. More files may be taken than are used, never fewer named ones.
 */
export class FileNames {
  constructor() {
    this.names = new Set();
    this.folders = new Set();
  }

  /** A text that may name files: every word of it, and with `scripted`, the folders of its paths. */
  addText(text, scripted = false) {
    this._add(text, false);
    for (const word of text.split(/[\s"'`(),;=<>{}[\]|+*!?#&\\$:]+/)) this._add(word, scripted);
  }

  /** Every text a value holds (an object's keys and values, at any depth). */
  addValue(value) {
    const seen = new Set();
    const visit = (item) => {
      if (typeof item === 'string') this.addText(item);
      else if (item && typeof item === 'object' && !seen.has(item)) {
        seen.add(item);
        for (const [key, inner] of Object.entries(item)) {
          this.addText(key);
          visit(inner);
        }
      }
    };
    visit(value);
  }

  _add(word, folders) {
    let name = word.trim().replace(/^(?:\.{1,2}\/)+/, '').replace(/^\/+/, '');
    if (!name) return;
    try { name = decodeURI(name); } catch { /* as written */ }
    name = name.toLowerCase();
    this.names.add(name);
    const slash = name.lastIndexOf('/');
    if (slash <= 0) return;
    this.names.add(name.slice(slash + 1));
    if (folders) this.folders.add(name.slice(0, slash + 1));
  }

  /** Whether the deck names a file: `key`, its path from the deck's folder, `inside`, its path in its own folder. */
  mentions({ key, inside }) {
    const path = key.toLowerCase();
    const own = inside.toLowerCase();
    const file = own.slice(own.lastIndexOf('/') + 1);
    const stem = file.replace(/\.[^.]+$/, '');
    const family = stem.replace(/-(?:bolditalic|bold|italic)$/, '');
    if ([path, own, file, stem, family].some((name) => this.names.has(name))) return true;
    for (const folder of this.folders) if (path.startsWith(folder) || own.startsWith(folder)) return true;
    return false;
  }
}

/** A file of the disk by its URL, as `fetch` would answer it; the deck's markup is read so when an export parses it. */
async function readDisk(url) {
  try {
    return new Response(await fs.readFile(fileURLToPath(url)));
  } catch {
    return new Response(null, { status: 404 });
  }
}

/**
 * Parse a markup deck for an export, with the player's own code run outside a browser: its
 * settings, themes applied, and the parsed deck as data (`compileMarkupDeck` in src/markup/deck.ts).
 * Its errors are those the player would show, with the line and the file.
 */
async function compileMarkup(deckPath, options) {
  const { createServer } = await import('vite');
  const server = await createServer({
    configFile: false,
    root: packageRoot,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    resolve: { alias: optionalStubs },
  });
  try {
    const { compileMarkupDeck } = await server.ssrLoadModule(resolve(packageRoot, 'src/markup/deck.ts'));
    return await compileMarkupDeck({ ...options, basePath: pathToFileURL(deckPath).href }, readDisk);
  } catch (error) {
    throw new Error(`${basename(deckPath)}: ${error.message}`, { cause: error });
  } finally {
    await server.close();
  }
}

/** `zoomdown build`: the arguments checked as the command line reports them, then the build. */
async function build(options) {
  const deckPath = resolveDeckPath(options.positional[0] ?? usage('build needs a deck path'));
  if (!existsSync(deckPath)) usage(`deck not found: ${deckPath}`);
  if (!options.output) usage('build needs -o <folder>');
  if (!deckKind(deckPath)) usage(`unsupported deck file ${deckPath}`);
  const { target, leftOut } = await buildDeck({ ...options, positional: [deckPath] });
  console.log(`Wrote ${target}`);
  if (leftOut?.length) {
    const shown = leftOut.slice(0, 5).join(', ') + (leftOut.length > 5 ? ', …' : '');
    console.log(`Left out ${leftOut.length} file${leftOut.length === 1 ? '' : 's'} the deck does not name (${shown}); --all-files carries them`);
  }
}

/**
 * Build a deck into a static folder (`index.html` with its files) or, with `oneFile`, into one
 * self-contained `offline.html` in `output`. `options` are those of `parseArgs`: the deck is
 * `positional[0]`; `showOutline`, `withoutNotes` and `scene` as on the command line. Errors are
 * thrown, not printed, so that the player's export (bin/export.mjs) reports them; resolves with
 * the page written.
 */
export async function buildDeck(options) {
  if (!options.positional?.[0]) throw new Error('build needs a deck path');
  const deckPath = resolveDeckPath(options.positional[0]);
  if (!existsSync(deckPath)) throw new Error(`deck not found: ${deckPath}`);
  if (!options.output) throw new Error('build needs an output folder');
  const kind = deckKind(deckPath);
  if (!kind) throw new Error(`unsupported deck file ${deckPath}`);
  if (kind === 'slajdomat') throw new Error('A Slajdomat presentation cannot be exported as a web page yet; present it with `zoomdown serve` or the desktop app');
  if (kind === 'page') throw new Error('This is a web page exported by ZoomDown already: copy its folder as it is');
  const deckDir = dirname(deckPath);
  const outDir = options.output;
  await fs.mkdir(outDir, { recursive: true });
  const stageDir = await fs.realpath(await fs.mkdtemp(join(tmpdir(), 'zoomdown-')));
  try {
    return await buildInto(options, { deckPath, kind, deckDir, outDir, stageDir });
  } finally {
    await fs.rm(stageDir, { recursive: true, force: true });
  }
}

async function buildInto(options, { deckPath, kind, deckDir, outDir, stageDir }) {
  let entrySource;
  // The files of the deck's folder that the export leaves behind, the deck naming none of them.
  const leftOut = [];
  const sourceIndex = resolve(packageRoot, 'src/index.ts').split(sep).join('/');
  if (kind === 'module') {
    const modulePath = deckPath.split(sep).join('/');
    entrySource = `import { runDeck } from ${JSON.stringify(sourceIndex)};
import * as module from ${JSON.stringify(modulePath)};
const definition = ${options.scene ? `module[${JSON.stringify(options.scene)}]` : 'module.default'};
if (!definition) throw new Error('Deck module has no export ${options.scene ?? 'default'}');
runDeck({ ...definition, showOutline: definition.showOutline || ${options.showOutline} }, { guides: false });`;
  } else if (kind === 'pdf') {
    // The document travels with the export: as a file next to the page, or inside it as a data URL.
    let url;
    if (options.oneFile) {
      url = `data:application/pdf;base64,${(await fs.readFile(deckPath)).toString('base64')}`;
    } else {
      await fs.mkdir(join(outDir, 'deck'), { recursive: true });
      await fs.copyFile(deckPath, join(outDir, 'deck', basename(deckPath)));
      url = `deck/${basename(deckPath)}`;
    }
    entrySource = `import { runDeck, pdfDeck } from ${JSON.stringify(sourceIndex)};
const url = ${JSON.stringify(url)};
runDeck(await pdfDeck({
  url: url.startsWith('data:') ? url : new URL(url, location.href).href,
  title: ${JSON.stringify(basename(deckPath, extname(deckPath)))},
  showOutline: ${options.showOutline},
}));`;
  } else {
    // The export carries the deck parsed, not its markup: the markup (the deck, what it imports,
    // its components and themes) is read and parsed here, and the page gets the parsed records,
    // with neither the markup's text nor its comments. The deck's settings, its front matter over
    // the files it extends and its themes, travel as the parse leaves them.
    const { settings: config, body } = await deckSettings(deckPath);
    const markupPath = deckPath;
    const markupDir = dirname(markupPath);
    const markdown = options.withoutNotes ? stripNotes(body) : body;
    const assets = {};
    // Markup files next to the deck, for [[import: path]], components and themes while it is parsed.
    const files = {};
    const toKey = (path) => path.split(sep).join('/');
    // The search and artwork folders travel with the export as deck/paths/<i>/ and deck/artworks/<i>/,
    // and the player is told those folders relative to the Markdown, the way it names its own files.
    // Every library folder of the deck travels as deck/<kind>/<i>/, named to the player relative to the
    // Markdown; the modules among them (artworks, effects, charts, slide classes) are bundled by name.
    const folders = await deckFolders(deckPath);
    const sources = [{ root: deckDir, key: (file) => toKey(relative(markupDir, file)), copyTo: (file) => join(outDir, 'deck', relative(deckDir, file)) }];
    const folderKeys = {};
    const moduleImports = {};
    for (const { key: kind, modules } of LIBRARY_KINDS) {
      folderKeys[kind] = [];
      moduleImports[kind] = [];
      for (const [i, folder] of (folders[kind] ?? []).entries()) {
        const placed = join(deckDir, kind, String(i));
        sources.push({ root: folder, key: (file) => toKey(relative(markupDir, join(placed, relative(folder, file)))), copyTo: (file) => join(outDir, 'deck', kind, String(i), relative(folder, file)) });
        folderKeys[kind].push(toKey(relative(markupDir, placed)) + '/');
        if (!modules) continue;
        for (const file of await collectAssets(folder)) {
          if (!['.js', '.mjs', '.ts'].includes(extname(file).toLowerCase()) || dirname(file) !== folder) continue;
          moduleImports[kind].push({ name: basename(file, extname(file)), variable: `${kind}_${i}_${moduleImports[kind].length}`, path: toKey(file) });
        }
      }
    }
    // The deck's other files: those it uses travel (below); its code is read for the names it uses.
    const candidates = [];
    const code = [];
    for (const { root, key, copyTo } of sources) {
      for (const file of await collectAssets(root)) {
        if (file === markupPath) continue;
        const ext = extname(file).toLowerCase();
        if (MARKUP_EXTENSIONS.includes(ext)) {
          const text = await fs.readFile(file, 'utf8');
          files[key(file)] = options.withoutNotes ? stripNotes(text) : text;
          continue;
        }
        const recording = relative(root, file).split(sep).includes(RECORDINGS);
        // Modules are bundled; an editor's project files stay behind. Other JSON (data, profiles, code themes) may travel.
        if (!recording && ['.ts', '.js', '.mjs'].includes(ext)) {
          code.push(file);
          continue;
        }
        if (!recording && /^(tsconfig|package|jsconfig)[^/]*\.json$/.test(basename(file))) continue;
        candidates.push({ file, root, copyTo, recording, key: key(file), inside: toKey(relative(root, file)), ext });
      }
    }
    const { settings, compiled } = await compileMarkup(deckPath, {
      source: markdown,
      files,
      title: config.title,
      root: config.root,
      layout: config.layout,
      presenter: config.presenter,
      background: config.background,
      viewport: config.viewport,
      macros: config.macros,
      colors: config.colors,
      styles: config.styles,
      showOutline: config.showOutline,
      theme: config.theme,
      ...Object.fromEntries(LIBRARY_KINDS.map(({ key }) => [key, folderKeys[key]])),
    });
    // The files the deck names travel: by their path (pictures, videos, pages, data, documents) or
    // by their name (artworks, fonts, language profiles, code themes), in the parsed deck, its
    // settings, its code, or a file that travels already (a page, a style sheet, a drawing).
    // Recorded talks travel with a folder (unless left out), never in a single file.
    const names = new FileNames();
    names.addValue(compiled);
    names.addValue(settings);
    for (const file of code) names.addText(await fs.readFile(file, 'utf8'), true);
    const chosen = new Set();
    for (let grew = true; grew;) {
      grew = false;
      for (const candidate of candidates) {
        if (chosen.has(candidate) || candidate.recording) continue;
        if (!options.allFiles && !names.mentions(candidate)) continue;
        chosen.add(candidate);
        grew = true;
        if (TEXT_FILES.has(candidate.ext)) names.addText(await fs.readFile(candidate.file, 'utf8').catch(() => ''), SCRIPTED_FILES.has(candidate.ext));
      }
    }
    leftOut.push(...candidates.filter((candidate) => !candidate.recording && !chosen.has(candidate)).map((candidate) => candidate.key));
    const unpackedRecordings = new Set();
    const copied = new Set();
    const pages = [];
    for (const candidate of candidates) {
      const { file, root, copyTo, recording, key, ext } = candidate;
      if (recording ? options.oneFile || options.withoutTalks : !chosen.has(candidate)) continue;
      if (options.oneFile) {
        const mime = MIME[ext];
        if (mime) assets[key] = `data:${mime};base64,${(await fs.readFile(file)).toString('base64')}`;
        continue;
      }
      const target = copyTo(file);
      await fs.mkdir(dirname(target), { recursive: true });
      if (recording && (isJournal(file) || basename(file) === 'index.json')) continue;
      if (recording && ext === '.zip') {
        // A talk's bundle is unpacked for the viewers' browsers, which stream plain files best; the index is rebuilt below.
        try {
          await extractBundle(file, dirname(target));
          if (basename(dirname(file)) === RECORDINGS) unpackedRecordings.add(dirname(target));
        } catch {
          await fs.copyFile(file, target);
        }
        continue;
      }
      if (recording && basename(dirname(file)) === RECORDINGS) unpackedRecordings.add(dirname(target));
      await fs.copyFile(file, target);
      copied.add(target);
      if (['.html', '.htm'].includes(ext)) pages.push({ page: file, root, copyTo });
    }
    // The scripts and styles the deck's web pages load travel with them, even from a dist folder.
    for (const { page, root, copyTo } of pages) {
      for (const file of await pageReferences(page, root)) {
        const target = copyTo(file);
        if (copied.has(target)) continue;
        await fs.mkdir(dirname(target), { recursive: true });
        await fs.copyFile(file, target);
        copied.add(target);
      }
    }
    for (const folder of unpackedRecordings) await writeIndex(folder);
    const classesModule = config.classes;
    const moduleMap = (kind) => `{ ${moduleImports[kind].map(({ name, variable }) => `${JSON.stringify(name)}: ${variable}`).join(', ')} }`;
    const importsLine = [
      classesModule ? `import * as slides from ${JSON.stringify(resolve(deckDir, classesModule).split(sep).join('/'))};` : 'const slides = undefined;',
      ...LIBRARY_KINDS.filter(({ modules }) => modules).flatMap(({ key }) => moduleImports[key].map(({ variable, path }) => `import * as ${variable} from ${JSON.stringify(path)};`)),
    ].join('\n');
    const markupBase = options.oneFile ? '' : `deck/${relative(deckDir, markupPath).split(sep).join('/')}`;
    const libraries = LIBRARY_KINDS.filter(({ key }) => options.withSource || !['themes', 'components'].includes(key))
      .map(({ key }) => `  ${key}: ${JSON.stringify(folderKeys[key])},`).join('\n');
    const modules = LIBRARY_KINDS.filter(({ modules }) => modules)
      .map(({ key }) => `  ${key.replace(/s$/, '')}Modules: ${moduleMap(key)},`).join('\n');
    if (options.withSource) {
      // The markup travels as it is written, for readers to study: the player parses it when the page opens.
      entrySource = `import { runDeck, loadMarkupDeck } from ${JSON.stringify(sourceIndex)};
${importsLine}
const config = ${JSON.stringify({ ...config, classes: undefined, ...Object.fromEntries(LIBRARY_KINDS.map(({ key }) => [key, undefined])) })};
const source = ${JSON.stringify(markdown)};
const assets = ${JSON.stringify(assets)};
const files = ${JSON.stringify(files)};
runDeck(await loadMarkupDeck({
  source,
  basePath: ${JSON.stringify(markupBase)} ? new URL(${JSON.stringify(markupBase)}, location.href).href : location.href,
  assets: Object.keys(assets).length ? assets : undefined,
  files: Object.keys(files).length ? files : undefined,
  title: config.title,
  root: config.root,
  layout: config.layout,
  presenter: config.presenter,
  background: config.background,
  viewport: config.viewport,
  macros: config.macros,
  colors: config.colors,
  styles: config.styles,
  showOutline: Boolean(config.showOutline) || ${options.showOutline},
  classes: slides,
  theme: config.theme,
${libraries}
${modules}
}), { guides: false });`;
    } else {
    // The parsed deck is JSON read by JSON.parse, which a browser reads faster than the same object written as code.
    entrySource = `import { runDeck, markupDeck } from ${JSON.stringify(sourceIndex)};
${importsLine}
const settings = ${JSON.stringify(settings)};
const compiled = JSON.parse(${JSON.stringify(JSON.stringify(compiled))});
const assets = ${JSON.stringify(assets)};
runDeck(markupDeck({
  compiled,
  basePath: ${JSON.stringify(markupBase)} ? new URL(${JSON.stringify(markupBase)}, location.href).href : location.href,
  assets: Object.keys(assets).length ? assets : undefined,
  title: settings.title,
  root: settings.root,
  layout: settings.layout,
  presenter: settings.presenter,
  background: settings.background,
  viewport: settings.viewport,
  macros: settings.macros,
  colors: settings.colors,
  showOutline: Boolean(settings.showOutline) || ${options.showOutline},
  classes: slides,
  paths: ${JSON.stringify(folderKeys.paths)},
  artworks: ${JSON.stringify(folderKeys.artworks)},
  fonts: ${JSON.stringify(folderKeys.fonts)},
  effects: ${JSON.stringify(folderKeys.effects)},
  charts: ${JSON.stringify(folderKeys.charts)},
  languages: ${JSON.stringify(folderKeys.languages)},
  codeThemes: ${JSON.stringify(folderKeys.codeThemes)},
  slides: ${JSON.stringify(folderKeys.slides)},
  directives: ${JSON.stringify(folderKeys.directives)},
  transitions: ${JSON.stringify(folderKeys.transitions)},
  artworkModules: ${moduleMap('artworks')},
  effectModules: ${moduleMap('effects')},
  chartModules: ${moduleMap('charts')},
  slideModules: ${moduleMap('slides')},
  directiveModules: ${moduleMap('directives')},
  transitionModules: ${moduleMap('transitions')},
}), { guides: false });`;
    }
  }
  const entryFile = join(stageDir, 'entry.ts');
  await fs.writeFile(entryFile, entrySource);
  const htmlFile = join(stageDir, 'index.html');
  // A folder opened from the disk (a double-click on index.html) cannot run: browsers refuse its
  // scripts there. It says so, rather than staying blank; the single file has everything inside.
  const fromDisk = options.oneFile ? '' : `<script>if (location.protocol === 'file:') addEventListener('DOMContentLoaded', function () { document.body.innerHTML = ${JSON.stringify(FROM_DISK)}; });</script>`;
  await fs.writeFile(htmlFile, `<!doctype html>
<html lang="en"><head><meta charset="utf-8">${EXPORT_MARK}<meta name="viewport" content="width=device-width,initial-scale=1"><title>ZoomDown</title>${fromDisk}</head>
<body><script type="module" src="./entry.ts"></script></body></html>
`);
  const buildOut = options.oneFile ? join(stageDir, 'out') : outDir;
  const { build: viteBuild } = await import('vite');
  await viteBuild({
    configFile: false,
    root: stageDir,
    base: './',
    logLevel: 'warn',
    resolve: { alias: optionalStubs },
    plugins: [resolveDeps, dropEngineMuxers],
    // Slide names default to class names, which minification would otherwise mangle.
    esbuild: { keepNames: true },
    server: { fs: { allow: [packageRoot, deckDir] } },
    build: {
      outDir: buildOut,
      emptyOutDir: false,
      assetsInlineLimit: options.oneFile ? Number.MAX_SAFE_INTEGER : 4096,
      cssCodeSplit: false,
      // An export carries the whole engine and the formula renderer, in one chunk when it is one
      // file: Vite's advice to split chunks above 500 kB does not apply, so it is not printed.
      chunkSizeWarningLimit: Number.MAX_SAFE_INTEGER,
      // Dynamic imports stay separate chunks in the one-file export too: the HTML embeds each
      // as inert text and makes it a module when it is first imported, so the formula renderer
      // (11 MB) is compiled when a formula needs it rather than before the page can start.
      modulePreload: options.oneFile ? false : undefined,
      rollupOptions: {
        input: htmlFile,
      },
    },
  });
  if (options.oneFile) {
    const html = await fs.readFile(join(buildOut, 'index.html'), 'utf8');
    const inlined = await inlineHtml(html, buildOut);
    const target = join(outDir, 'offline.html');
    await fs.writeFile(target, inlined);
    return { target, leftOut };
  }
  return { target: join(outDir, 'index.html'), leftOut };
}

/**
 * The page's script and every chunk it may import, embedded as inert text, with a loader that
 * turns a chunk into a module (a blob URL) the first time it is needed: static imports between
 * chunks are rewritten to the blob URLs as the chunks are made, dynamic ones look theirs up when
 * they run. The browser thus parses the text at load but compiles each chunk only on import.
 */
const CHUNK_LOADER = `(() => {
  const texts = new Map();
  for (const el of document.querySelectorAll('script[type="text/plain"][data-zd-chunk]')) texts.set(el.dataset.zdChunk, el.textContent.replace(/<\\\\\\/script/g, '</script'));
  const urls = new Map();
  const chunk = (name) => {
    let url = urls.get(name);
    if (url) return url;
    let code = texts.get(name);
    if (code === undefined) throw new Error('No such chunk: ' + name);
    for (const dep of texts.keys()) {
      if (dep === name) continue;
      code = code.split('import("./' + dep + '")').join('import(self.__zdChunk("' + dep + '"))').split("import('./" + dep + "')").join('import(self.__zdChunk("' + dep + '"))');
    }
    for (const dep of texts.keys()) {
      if (dep === name || !code.includes('./' + dep)) continue;
      const depUrl = chunk(dep);
      code = code.split('"./' + dep + '"').join('"' + depUrl + '"').split("'./" + dep + "'").join("'" + depUrl + "'");
    }
    url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    urls.set(name, url);
    return url;
  };
  self.__zdChunk = chunk;
  const entry = document.querySelector('script[type="text/plain"][data-zd-entry]').dataset.zdChunk;
  import(chunk(entry));
})();`;

async function inlineHtml(html, outDir) {
  let result = html;
  const escape = (code) => code.replace(/<\/script/g, '<\\/script');
  for (const match of [...html.matchAll(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g)]) {
    const entry = match[1].replace(/^\.?\//, '');
    const folder = dirname(join(outDir, entry));
    const names = (await fs.readdir(folder)).filter((name) => name.endsWith('.js'));
    const scripts = [];
    for (const name of names) {
      const code = await fs.readFile(join(folder, name), 'utf8');
      const isEntry = name === basename(entry);
      scripts.push(`<script type="text/plain" data-zd-chunk="${name}"${isEntry ? ' data-zd-entry' : ''}>${escape(code)}</script>`);
    }
    scripts.push(`<script type="module">${CHUNK_LOADER}</script>`);
    // A replacer function keeps `$&`-style sequences inside the code literal.
    result = result.replace(match[0], () => scripts.join('\n'));
  }
  for (const match of [...html.matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g)]) {
    const css = await fs.readFile(join(outDir, match[1]), 'utf8');
    result = result.replace(match[0], () => `<style>${css}</style>`);
  }
  result = result.replace(/<link rel="modulepreload"[^>]*>/g, '');
  return result;
}

/** Forward search: tell the preview serving a file to show the stop of a line. */
async function jump(options) {
  let [file, line] = options.positional;
  if (file && line === undefined) {
    // Also `file:line`, as editors often print it.
    const match = /^(.*):(\d+)$/.exec(file);
    if (match) [, file, line] = match;
  }
  line = Number(line);
  if (!file || !Number.isInteger(line) || line < 1) usage('jump needs a file and a line number');
  file = resolve(file);
  const targets = previewsFor(file);
  if (!targets.length) {
    console.error(`No preview is running; start one with: zoomdown serve ${JSON.stringify(file)}`);
    process.exit(1);
  }
  let sent = 0;
  for (const target of targets) {
    try {
      await requestJump(target, file, line);
      console.log(`Line ${line} of ${basename(file)} sent to the preview on port ${target.port}`);
      sent += 1;
    } catch (error) {
      console.error(`Port ${target.port}: ${error.message}`);
    }
  }
  if (!sent) process.exit(1);
}

/**
 * Rewrite decks in the current dialect (`zoomdown migrate`): the migration module of the engine,
 * loaded through Vite as the player is, rewrites the files and reads every deck among them before
 * and after; nothing is written unless each reads the same.
 */
export async function migrate(options) {
  const paths = options.positional.map((path) => resolve(path));
  if (!paths.length) usage('migrate needs the files to rewrite: a deck, its parts, the YAML it extends');
  const { createServer } = await import('vite');
  const server = await createServer({
    configFile: false,
    root: packageRoot,
    logLevel: 'error',
    appType: 'custom',
    resolve: { alias: optionalStubs },
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  try {
    const { migrateFiles } = await server.ssrLoadModule('/src/markup/migrate.ts');
    const report = await migrateFiles(paths, {
      read: (path) => fs.readFile(path, 'utf8'),
      write: (path, text) => fs.writeFile(path, text),
      join: (base, path) => resolve(base, path),
      dirname,
    }, options.check, options.from ?? null);
    for (const file of report.files) {
      const what = Object.entries(file.changes).map(([rule, count]) => `${count} ${rule}`).join(', ');
      console.log(`${relative(process.cwd(), file.path) || file.path}: ${file.changed ? what : 'already current'}`);
    }
    const failed = report.decks.filter((deck) => deck.error !== null);
    for (const deck of report.decks) console.log(`${relative(process.cwd(), deck.path)}: ${deck.error === null ? 'reads the same after the migration' : `differs, ${deck.error}`}`);
    if (failed.length) {
      console.log('Nothing was written.');
      process.exitCode = 1;
    } else if (report.files.some((file) => file.changed)) console.log(options.check ? 'Written.' : 'Written, unchecked.');
    // Meanings that changed are rewritten only knowing the release the decks were written for.
    if (!options.from) console.log('Former spellings only: to rewrite what changed meaning too (coordinates from the top-left corner since 0.9.0, an include by its top-left corner since 0.8.22), give the release the decks were written for, as in --from 0.8.22.');
  } finally {
    await server.close();
  }
}

/**
 * The preview of `deckPath` that a process started at `since` or later registered, waiting up to
 * `timeout` milliseconds for it; null when none came.
 */
export async function previewOf(deckPath, since, { timeout = 60000, list = previews, interval = 250 } = {}) {
  const wanted = slashes(deckPath);
  const fold = (text) => (process.platform === 'win32' ? text.toLowerCase() : text);
  const until = Date.now() + timeout;
  for (;;) {
    const entry = list().find((candidate) => candidate.deck && fold(candidate.deck) === fold(wanted) && candidate.started >= since);
    if (entry) return entry;
    if (Date.now() >= until) return null;
    await new Promise((done) => setTimeout(done, interval));
  }
}

/**
 * `zoomdown open <deck>`: the deck in the ZoomDown app when one is installed (desktop-app.mjs),
 * else in the browser as `zoomdown serve` shows it; `--browser` asks for the browser. The app gets
 * the deck and `--editor`, and an app that runs already shows the deck in its window. The command
 * waits until the app shows it, so that a failure is reported where it was run.
 */
async function open(options) {
  const app = options.browser ? null : findApp();
  if (!app) return serve(options);
  const [file] = options.positional;
  if (!file) usage('open needs a deck');
  let target;
  try {
    target = resolveDeckPath(file);
  } catch (error) {
    usage(error.message);
  }
  if (!existsSync(target) || !deckKind(target)) usage(`${file} is not a deck: give a .zd or .md file, a PDF, a slide module or an exported website`);
  const editor = typeof options.editor === 'string' ? options.editor : null;
  // A second of slack, for a clock that the app reads a moment before this one.
  const since = Date.now() - 1000;
  try {
    await launchApp(app, [target, ...(editor ? ['--editor', editor] : [])]);
  } catch (error) {
    console.error(`The ZoomDown app (${app.path}) did not start: ${error.message}`);
    console.error(`To use the browser instead: zoomdown serve ${JSON.stringify(file)}`);
    process.exit(1);
  }
  console.log(`Opening ${basename(target)} in the ZoomDown app (${app.path})…`);
  const shown = await previewOf(target, since);
  if (!shown) {
    console.error('The app has not shown the deck after a minute: look at its window for a message.');
    process.exit(1);
  }
  console.log(`The app shows it, and follows each save. Forward search: zoomdown jump <file> <line>`);
  console.log(`For the browser instead: zoomdown serve ${JSON.stringify(file)}`);
}

export { EDITOR_PRESETS };

// The command line runs only when this file is the program (also through the `zoomdown` link
// npm makes); imported by the desktop app, it only lends its functions.
const invoked = process.argv[1] ? (() => { try { return realpathSync(process.argv[1]); } catch { return process.argv[1]; } })() : '';
if (invoked && pathToFileURL(invoked).href === import.meta.url) {
  const [command, ...rest] = process.argv.slice(2);
  if (command === undefined || command === '-h' || command === '--help' || command === 'help') usage();
  if (command === 'mcp') {
    // The assistants' tools take options of their own, and load only when asked for.
    import('./mcp.mjs').then((module) => module.main(rest)).catch((error) => { console.error(error); process.exit(1); });
  } else {
    const options = parseArgs(rest);
    if (command === 'serve') serve(options).catch((error) => { console.error(error); process.exit(1); });
    else if (command === 'open') open(options).catch((error) => { console.error(error); process.exit(1); });
    else if (command === 'build') build(options).catch((error) => { console.error(error); process.exit(1); });
    else if (command === 'jump') jump(options).catch((error) => { console.error(error); process.exit(1); });
    else if (command === 'migrate') migrate(options).catch((error) => { console.error(error); process.exit(1); });
    else if (command === 'editors') console.log(Object.keys(EDITOR_PRESETS).join('\n'));
    else usage(`unknown command ${command}`);
  }
}
