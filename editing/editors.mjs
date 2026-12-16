/**
 * The text editors that `npm run setup` (its `editors` part) finds and sets up with the files of this folder:
 * VS Code (and Insiders, VSCodium, Cursor), Sublime Text, Emacs, Vim, Neovim and the JetBrains
 * IDEs. Folders are linked, so that `git pull` updates them; Emacs gets two lines in its init
 * file between marker lines; the JetBrains IDEs get a copy of the tools file, since they write
 * their configuration folders themselves.
 *
 * Each editor says in plain words what its setup changes (`plan()`), so that npm run setup and the
 * desktop app's setup dialog can ask before they change anything.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { colorEnabled, doneText, freeName, hasBlock, linkedElsewhere, linksTo, onPath, placeLink, removeBlock, removeLink, short, todoText, writeBlock } from './files.mjs';

/** A line of a setup that leaves something to the user: shown in bold yellow. Other lines are done (green) or plain. */
const todo = (text) => ({ text, todo: true });
/** A line that reports nothing done and nothing to do. */
const plain = (text) => ({ text, plain: true });

const EDITING = dirname(fileURLToPath(import.meta.url));
const VSCODE_EXTENSION = join(EDITING, 'vscode', 'zoomdown-markup');
const SUBLIME_PACKAGE = join(EDITING, 'sublime', 'ZoomDown');
const VIM_PACKAGE = join(EDITING, 'vim');
const EMACS_FOLDER = join(EDITING, 'emacs');
const JETBRAINS_TOOLS = join(EDITING, 'jetbrains', 'ZoomDown.xml');

export const EMACS_BEGIN = ';; zoomdown: begin (added by ZoomDown\'s npm run setup:editors, which also takes it out)';
export const EMACS_END = ';; zoomdown: end';

/** The folders where programs keep their settings, on this system. */
function places({ env, home, platform }) {
  const roaming = env.APPDATA || join(home, 'AppData', 'Roaming');
  const local = env.LOCALAPPDATA || join(home, 'AppData', 'Local');
  const config = platform === 'darwin' ? join(home, 'Library', 'Application Support') : platform === 'win32' ? roaming : env.XDG_CONFIG_HOME || join(home, '.config');
  const xdgConfig = env.XDG_CONFIG_HOME || join(home, '.config');
  const xdgData = env.XDG_DATA_HOME || join(home, '.local', 'share');
  return { config, xdgConfig, xdgData, local };
}

/** Whether the macOS app `name` is installed. */
function macApp(name, { home, platform }) {
  return platform === 'darwin' && [join('/Applications', `${name}.app`), join(home, 'Applications', `${name}.app`)].some(existsSync);
}

/** The first of `paths` that exists, or null. */
function firstExisting(paths) {
  return paths.find((path) => existsSync(path)) ?? null;
}

/** The version of the VS Code extension of this copy. */
function extensionVersion() {
  return JSON.parse(readFileSync(join(VSCODE_EXTENSION, 'package.json'), 'utf8')).version;
}

const EXTENSION_ID = 'zoomdown.zoomdown-markup';

/**
 * Write (or with `target` null, take out) the extension's entry in the editor's list of
 * extensions, extensions.json, which VS Code reads instead of looking at the folder once the list
 * exists; with no list yet, VS Code makes one from the folder. Also clears a mark that an earlier
 * uninstall left in .obsolete, which would have VS Code delete the folder. Returns whether the
 * list changed.
 */
export function registerExtension(folder, target, version) {
  const obsolete = join(folder, '.obsolete');
  if (target && existsSync(obsolete)) {
    try {
      const marks = JSON.parse(readFileSync(obsolete, 'utf8'));
      if (marks[basename(target)]) {
        delete marks[basename(target)];
        writeFileSync(obsolete, JSON.stringify(marks));
      }
    } catch {
      /* not VS Code's format: leave it */
    }
  }
  const list = join(folder, 'extensions.json');
  if (!existsSync(list)) return false;
  let entries;
  try {
    entries = JSON.parse(readFileSync(list, 'utf8'));
  } catch {
    return false;
  }
  if (!Array.isArray(entries)) return false;
  const others = entries.filter((entry) => String(entry?.identifier?.id).toLowerCase() !== EXTENSION_ID);
  let path = decodeURIComponent(pathToFileURL(target ?? folder).pathname);
  if (/^\/[A-Z]:/.test(path)) path = `/${path[1].toLowerCase()}${path.slice(2)}`;
  const next = target ? [...others, { identifier: { id: EXTENSION_ID }, version, location: { $mid: 1, path, scheme: 'file' }, relativeLocation: basename(target) }] : others;
  if (JSON.stringify(next) === JSON.stringify(entries)) return false;
  writeFileSync(list, JSON.stringify(next));
  return true;
}

/** Whether the editor's list of extensions, when it has one, names the extension at `target`. */
function registered(folder, target) {
  const list = join(folder, 'extensions.json');
  if (!existsSync(list)) return true;
  try {
    return JSON.parse(readFileSync(list, 'utf8')).some((entry) => String(entry?.identifier?.id).toLowerCase() === EXTENSION_ID && entry.relativeLocation === basename(target));
  } catch {
    return false;
  }
}

const VSCODES = [
  { key: 'vscode', name: 'VS Code', config: 'Code', extensions: '.vscode', app: 'Visual Studio Code', cli: 'code' },
  { key: 'vscode-insiders', name: 'VS Code Insiders', config: 'Code - Insiders', extensions: '.vscode-insiders', app: 'Visual Studio Code - Insiders', cli: 'code-insiders' },
  { key: 'vscodium', name: 'VSCodium', config: 'VSCodium', extensions: '.vscode-oss', app: 'VSCodium', cli: 'codium' },
  { key: 'cursor', name: 'Cursor', config: 'Cursor', extensions: '.cursor', app: 'Cursor', cli: 'cursor' },
];

/** VS Code and the editors built on it: the extension, linked into the editor's extensions. */
function vscodeLike(spec, context) {
  const { home, env } = context;
  const { config } = places(context);
  const folder = join(home, spec.extensions, 'extensions');
  const target = join(folder, `zoomdown.zoomdown-markup-${extensionVersion()}`);
  const found = existsSync(join(config, spec.config)) || existsSync(join(home, spec.extensions)) || macApp(spec.app, context) || Boolean(onPath(spec.cli, env));
  /** Other versions of the extension in the same folder: links and copies made by earlier setups. */
  const others = () => (existsSync(folder) ? readdirSync(folder).filter((name) => /^zoomdown\.zoomdown-markup-/.test(name)).map((name) => join(folder, name)).filter((path) => path !== target) : []);
  return {
    key: spec.key,
    name: spec.name,
    found,
    state: () => (linksTo(VSCODE_EXTENSION, target) && registered(folder, target) ? 'set up' : 'not set up'),
    elsewhere: () => [target, ...others()].map((path) => linkedElsewhere(VSCODE_EXTENSION, path)).find(Boolean) ?? null,
    plan: () => {
      const list = join(folder, 'extensions.json');
      const older = others().length;
      return [
        `Adds ZoomDown's extension: highlighting for .zd files and shortcuts to show the deck in the app, jump to the slide and export.`,
        `Links ${short(target, home)} to ${short(VSCODE_EXTENSION, home)}${existsSync(list) ? `, listed in ${short(list, home)}` : ''}.`,
        ...(older ? [`Replaces the older ZoomDown extension${older > 1 ? 's' : ''} in ${short(folder, home)}.`] : []),
      ];
    },
    setup: () => {
      const done = [];
      for (const other of others()) {
        const removed = removeLink(VSCODE_EXTENSION, other);
        if (removed.action === 'left') {
          const aside = freeName(join(home, spec.extensions, 'zoomdown-markup.previous'));
          renameSync(other, aside);
          done.push(`moved an older copy of the extension to ${short(aside, home)}`);
        } else done.push(`removed the older link ${short(other, home)}`);
      }
      const result = placeLink(VSCODE_EXTENSION, target);
      const listed = registerExtension(folder, target, extensionVersion());
      done.push(linkWords(result, home, 'the extension'));
      if (listed) done.push(`added it to ${short(join(folder, 'extensions.json'), home)}`);
      if (result.action !== 'kept' || listed) done.push(todo('reload the window (Command Palette ▸ Developer: Reload Window) if the editor is open'));
      if (spec.cli === 'code' && !onPath('code', env)) {
        // The Command Palette installs the command on macOS only; elsewhere VS Code's installer puts it on the PATH.
        done.push(todo(context.platform === 'darwin'
          ? 'To open source lines with E, open the Command Palette and choose Shell Command: Install \'code\' command in PATH'
          : 'To open source lines with E, choose "Add to PATH" in the VS Code installer and open a new terminal'));
      }
      return done;
    },
    remove: () => {
      const done = [linkWords(removeLink(VSCODE_EXTENSION, target), home, 'the extension')];
      if (registerExtension(folder, null, null)) done.push(`took it out of ${short(join(folder, 'extensions.json'), home)}`);
      return done;
    },
  };
}

/** Sublime Text: the package, linked into Packages. */
function sublime(context) {
  const { home, env, platform } = context;
  const { config } = places(context);
  const names = platform === 'darwin' || platform === 'win32' ? ['Sublime Text', 'Sublime Text 3'] : ['sublime-text', 'sublime-text-3'];
  const base = firstExisting(names.map((name) => join(config, name))) ?? join(config, names[0]);
  const target = join(base, 'Packages', 'ZoomDown');
  const found = existsSync(base) || macApp('Sublime Text', context) || Boolean(onPath('subl', env));
  return {
    key: 'sublime',
    name: 'Sublime Text',
    found,
    state: () => (linksTo(SUBLIME_PACKAGE, target) ? 'set up' : 'not set up'),
    elsewhere: () => linkedElsewhere(SUBLIME_PACKAGE, target),
    plan: () => [`Adds ZoomDown's package: highlighting for .zd files and shortcuts to show the deck in the app, jump to the slide and export.`, `Links ${short(target, home)} to ${short(SUBLIME_PACKAGE, home)}.`],
    setup: () => [linkWords(placeLink(SUBLIME_PACKAGE, target, { ours: (folder) => existsSync(join(folder, 'ZoomDown.sublime-syntax')), aside: join(base, 'ZoomDown.previous') }), home, 'the package')],
    remove: () => [linkWords(removeLink(SUBLIME_PACKAGE, target), home, 'the package')],
  };
}

/** Emacs: two lines in the init file, between marker lines. */
function emacs(context) {
  const { home, env } = context;
  const { xdgConfig } = places(context);
  const candidates = [join(home, '.emacs'), join(home, '.emacs.el'), join(home, '.emacs.d', 'init.el'), join(xdgConfig, 'emacs', 'init.el')];
  const init = firstExisting(candidates) ?? (existsSync(join(xdgConfig, 'emacs')) ? join(xdgConfig, 'emacs', 'init.el') : join(home, '.emacs.d', 'init.el'));
  const found = Boolean(onPath('emacs', env)) || macApp('Emacs', context) || candidates.some(existsSync);
  const folder = EMACS_FOLDER.replace(/\\/g, '/').replace(/"/g, '\\"');
  const body = `(add-to-list 'load-path "${folder}")\n(require 'zoomdown)`;
  return {
    key: 'emacs',
    name: 'Emacs',
    found,
    state: () => (candidates.some((file) => hasBlock(file, EMACS_BEGIN)) ? 'set up' : 'not set up'),
    // The lines name the folder they load: another copy's, when it is not this one.
    elsewhere: () => {
      for (const file of candidates.filter((candidate) => hasBlock(candidate, EMACS_BEGIN))) {
        const named = /\(add-to-list 'load-path "([^"]*)"\)/.exec(readFileSync(file, 'utf8').split(EMACS_BEGIN)[1] ?? '')?.[1];
        if (named && named !== folder) return named;
      }
      return null;
    },
    plan: () => [
      `Adds zoomdown-mode: highlighting for .zd files and shortcuts to show the deck in the app, jump to the slide and export.`,
      `Adds two lines that load ${short(EMACS_FOLDER, home)} to ${short(init, home)}${existsSync(init) ? '' : ' (a new file)'}, between marker lines.`,
    ],
    setup: () => {
      const done = writeBlock(init, body, EMACS_BEGIN, EMACS_END);
      return [`${{ added: 'added the two lines to', updated: 'updated the two lines in', kept: 'the two lines are already in' }[done]} ${short(init, home)}`];
    },
    remove: () => {
      const removed = candidates.filter((file) => removeBlock(file, EMACS_BEGIN, EMACS_END) === 'removed');
      return removed.length ? removed.map((file) => `removed the two lines from ${short(file, home)}`) : [plain('no ZoomDown settings in the init file')];
    },
  };
}

/** Vim and Neovim: the folder editing/vim, linked as a package that starts with the editor. */
function vimLike(kind, context) {
  const { home, env, platform } = context;
  const { xdgConfig, xdgData, local } = places(context);
  let target;
  let found;
  let absent;
  const notes = [];
  if (kind === 'vim') {
    const root = platform === 'win32' ? join(home, 'vimfiles') : join(home, '.vim');
    target = join(root, 'pack', 'zoomdown', 'start', 'zoomdown');
    const program = onPath('vim', env) || onPath('gvim', env) || onPath('mvim', env) || macApp('MacVim', context);
    // Vim comes with macOS and most Linux systems: it counts once it has been set up at all.
    const used = [join(home, '.vimrc'), join(home, '_vimrc'), root].some(existsSync) || macApp('MacVim', context) || Boolean(onPath('gvim', env));
    found = Boolean(program) && used;
    if (program && !used) absent = `installed but never set up for you (no ${platform === 'win32' ? '_vimrc' : '~/.vimrc'}): left alone; --only vim sets it up`;
    const older = join(root, 'plugin', 'zoomdown.vim');
    if (existsSync(older)) notes.push(todo(`an older copy is in ${short(older, home)}: remove it, with ftdetect/zoomdown.vim and after/syntax/markdown.vim next to it if they came from ZoomDown`));
  } else {
    const data = platform === 'win32' ? join(local, 'nvim-data') : join(xdgData, 'nvim');
    target = join(data, 'site', 'pack', 'zoomdown', 'start', 'zoomdown');
    found = Boolean(onPath('nvim', env)) || existsSync(join(platform === 'win32' ? local : xdgConfig, 'nvim'));
  }
  const aside = join(dirname(dirname(target)), 'zoomdown.previous');
  return {
    key: kind,
    name: kind === 'vim' ? 'Vim' : 'Neovim',
    found,
    absent,
    state: () => (linksTo(VIM_PACKAGE, target) ? 'set up' : 'not set up'),
    elsewhere: () => linkedElsewhere(VIM_PACKAGE, target),
    plan: () => [`Adds ZoomDown's plugin: highlighting for .zd files and shortcuts to show the deck in the app, jump to the slide and export.`, `Links ${short(target, home)} to ${short(VIM_PACKAGE, home)}.`],
    setup: () => [linkWords(placeLink(VIM_PACKAGE, target, { ours: (folder) => existsSync(join(folder, 'plugin', 'zoomdown.vim')), aside }), home, 'the plugin'), ...notes],
    remove: () => [linkWords(removeLink(VIM_PACKAGE, target), home, 'the plugin')],
  };
}

/** The newest configuration folder of each JetBrains IDE, such as WebStorm2025.3. */
function jetbrainsFolders(context) {
  const { home, env, platform } = context;
  const base = platform === 'darwin' ? join(home, 'Library', 'Application Support', 'JetBrains') : platform === 'win32' ? join(env.APPDATA || join(home, 'AppData', 'Roaming'), 'JetBrains') : join(env.XDG_CONFIG_HOME || join(home, '.config'), 'JetBrains');
  if (!existsSync(base)) return [];
  const newest = new Map();
  for (const name of readdirSync(base)) {
    const match = /^([A-Za-z]+?)(\d{4})\.(\d+)$/.exec(name);
    if (!match) continue;
    const version = Number(match[2]) * 100 + Number(match[3]);
    const known = newest.get(match[1]);
    if (!known || known.version < version) newest.set(match[1], { name, version, folder: join(base, name) });
  }
  return [...newest.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** A JetBrains IDE: the tools file, copied into its configuration folder. */
function jetbrains(ide, context) {
  const { home } = context;
  const target = join(ide.folder, 'tools', 'ZoomDown.xml');
  const older = join(ide.folder, 'tools', 'External Tools.xml');
  const ours = (file) => existsSync(file) && readFileSync(file, 'utf8').includes('<toolSet name="ZoomDown">');
  return {
    key: 'jetbrains',
    name: ide.name.replace(/(\d{4}\.\d+)$/, ' $1'),
    found: true,
    state: () => (existsSync(target) && readFileSync(target, 'utf8') === readFileSync(JETBRAINS_TOOLS, 'utf8') ? 'set up' : 'not set up'),
    // A copied file: any copy of ZoomDown's tools may replace it.
    elsewhere: () => null,
    plan: () => [
      'Adds ZoomDown\'s external tools to show the deck in the app, jump to the slide and export, which you give shortcuts yourself.',
      `Copies ${short(JETBRAINS_TOOLS, home)} to ${short(target, home)}.`,
    ],
    setup: () => {
      const done = [];
      if (ours(older) && (readFileSync(older, 'utf8').match(/<toolSet /g) ?? []).length === 1) {
        const aside = freeName(`${older}.previous`);
        renameSync(older, aside);
        done.push(`moved an older copy of the tools to ${short(aside, home)}`);
      }
      const same = existsSync(target) && readFileSync(target, 'utf8') === readFileSync(JETBRAINS_TOOLS, 'utf8');
      if (!same) {
        mkdirSync(dirname(target), { recursive: true });
        copyFileSync(JETBRAINS_TOOLS, target);
      }
      done.push(same ? `the tools are already in ${short(target, home)}` : `copied the tools to ${short(target, home)}`);
      if (!same) done.push(todo('restart the IDE; then give the tools keys (Settings ▸ Keymap ▸ External Tools ▸ ZoomDown) and add *.zd under Settings ▸ Editor ▸ File Types ▸ Markdown'));
      return done;
    },
    remove: () => {
      if (!ours(target)) return [plain('no tools of ZoomDown in this IDE')];
      unlinkSync(target);
      return [`removed ${short(target, home)}`];
    },
  };
}

/** What a link step did, in words: done, or left to the user (a copy to refresh, a folder to remove by hand). */
function linkWords(result, home, what) {
  const at = short(result.target, home);
  const words = {
    kept: `${what} is already linked: ${at}`,
    linked: `linked ${what}: ${at}`,
    relinked: `linked ${what}: ${at} (it pointed to ${short(result.from ?? '', home)})`,
    moved: `linked ${what} at ${at}. Moved the previous copy to ${short(result.from ?? '', home)}`,
    copied: `copied ${what} to ${at}. This system couldn’t create a link. Run setup again after each ZoomDown update.`,
    refreshed: `updated ${what} at ${at}. This system couldn’t create a link. Run setup again after each ZoomDown update.`,
    removed: `removed the link ${at}`,
    absent: `nothing at ${at}`,
    left: `left ${at} in place: it is not a link to this copy of ZoomDown`,
  }[result.action];
  return result.action === 'copied' || result.action === 'refreshed' || result.action === 'left' ? todo(words) : result.action === 'absent' ? plain(words) : words;
}

/**
 * Every editor this script knows, found or not, in a fixed order. `found` says whether it looks
 * installed; `state()`, `setup()` and `remove()` describe, make and undo its setup, `plan()` says
 * in plain words what `setup()` would change, and
 * `elsewhere()` names another copy of ZoomDown that set it up (null when none did): setting it up
 * from this copy takes it over.
 */
export function editors({ env = process.env, home = homedir(), platform = process.platform } = {}) {
  const context = { env, home, platform };
  const ides = jetbrainsFolders(context).map((ide) => jetbrains(ide, context));
  return [
    ...VSCODES.map((spec) => vscodeLike(spec, context)),
    sublime(context),
    emacs(context),
    vimLike('vim', context),
    vimLike('nvim', context),
    ...(ides.length ? ides : [{ key: 'jetbrains', name: 'JetBrains IDEs', found: false, state: () => 'not set up', elsewhere: () => null, plan: () => [], setup: () => [], remove: () => [] }]),
  ];
}

/** The keys `--only` accepts. */
export const EDITOR_KEYS = [...VSCODES.map((spec) => spec.key), 'sublime', 'emacs', 'vim', 'nvim', 'jetbrains'];

/**
 * Set up (or with `remove`, undo; with `list`, only describe) the editors found, or those named in
 * `only`. Prints what it does through `log`: what is done in green and what is left to the user
 * in bold yellow, when `color` holds (by default, when `log` writes to a terminal).
 *
 * With `confirm`, an editor found that this copy has not set up yet is first described (what its
 * setup changes, and how to undo it) and set up only when `confirm(question)` resolves true; the
 * editors named in `only` and those set up already (which are only brought up to date) are not
 * asked about. Without `confirm`, nothing waits, and the work is done before this returns.
 */
export function setupEditors({ only = [], remove = false, list = false, confirm = null, log = console.log, color = log === console.log && colorEnabled(), env = process.env, home = homedir(), platform = process.platform } = {}) {
  for (const key of only) if (!EDITOR_KEYS.includes(key)) throw new Error(`unknown editor ${key}: one of ${EDITOR_KEYS.join(', ')}`);
  return walkEditors({ only, remove, list, confirm, log, color, env, home, platform });
}

async function walkEditors({ only, remove, list, confirm, log, color, env, home, platform }) {
  const all = editors({ env, home, platform });
  const chosen = only.length ? all.filter((editor) => only.includes(editor.key) && (editor.found || editor.key !== 'jetbrains')) : all.filter((editor) => editor.found);
  const declined = [];
  for (const editor of all) {
    if (!chosen.includes(editor)) {
      if (!only.length || only.includes(editor.key)) log(`${editor.name}: ${editor.absent ?? 'not found'}`);
      continue;
    }
    if (list) {
      const state = editor.state();
      log(`${editor.name}: ${state === 'set up' ? doneText(state, color) : state}`);
      continue;
    }
    log(editor.name);
    if (confirm && !remove && !only.includes(editor.key) && editor.state() !== 'set up') {
      const other = editor.elsewhere();
      if (other) log(`  Set up now from another copy of ZoomDown, ${short(other, home)}: this moves it to this copy.`);
      for (const line of editor.plan()) log(`  ${line}`);
      log('  npm run setup -- --only editors --remove undoes it.');
      if (!(await confirm(`Set up ${editor.name}?`))) {
        log('  left as it is');
        declined.push(editor.key);
        continue;
      }
    }
    for (const item of remove ? editor.remove() : editor.setup()) {
      log(`  ${typeof item === 'string' ? doneText(item, color) : item.todo ? todoText(item.text, color) : item.text}`);
    }
  }
  if (!chosen.length && !list) log('No editor to set up: any text editor works, with the app open next to it.');
  return { chosen: chosen.map((editor) => editor.key).filter((key) => !declined.includes(key)), declined };
}
