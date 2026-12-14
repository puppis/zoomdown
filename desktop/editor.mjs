/**
 * The editor in which the desktop app opens a source line, for the player's E key and ⇧⌘ + click
 * (backward search). `zoomdown serve` hears of it from the editor setups (`--editor`), but the app
 * is started by the Dock, the Finder, a desktop menu or a double-click, which tell it nothing. So
 * it looks for itself: the editors whose program it finds on this computer, the one open at that
 * moment first, then those that ZoomDown's setup gave its keys, unless the user picked one in the
 * menu (or `--editor` or `ZOOMDOWN_EDITOR` named one, which win). A choice is an editor spec as the
 * preview server takes it: the program by its full path, since an app started from the desktop
 * has a short PATH.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename, delimiter, isAbsolute, join } from 'node:path';
import { editors as knownEditors } from '../editing/editors.mjs';

const JETBRAINS = ['idea', 'webstorm', 'pycharm', 'phpstorm', 'goland', 'clion', 'rubymine', 'rider', 'rustrover', 'datagrip'];

/**
 * How each editor of the setup opens a file at a line, and where its program lies on each system:
 * full paths, or names looked up on the PATH. Neovim and Vim in a terminal are missing: a program
 * started by the app has no terminal to show them in, so only the graphical Vims are there.
 */
const LAUNCHERS = {
  sublime: {
    args: ['{file}:{line}'],
    darwin: (home) => ['/Applications/Sublime Text.app/Contents/SharedSupport/bin/subl', join(home, 'Applications', 'Sublime Text.app', 'Contents', 'SharedSupport', 'bin', 'subl'), 'subl'],
    linux: () => ['subl', '/opt/sublime_text/sublime_text', '/snap/bin/subl'],
    win32: (_home, env) => [join(env.ProgramFiles || 'C:\\Program Files', 'Sublime Text', 'subl.exe'), join(env.ProgramFiles || 'C:\\Program Files', 'Sublime Text 3', 'subl.exe'), 'subl.exe'],
  },
  vscode: {
    args: ['--goto', '{file}:{line}'],
    darwin: (home) => ['/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code', join(home, 'Applications', 'Visual Studio Code.app', 'Contents', 'Resources', 'app', 'bin', 'code'), 'code'],
    linux: () => ['code', '/usr/share/code/bin/code', '/snap/bin/code'],
    win32: (home, env) => [join(env.LOCALAPPDATA || join(home, 'AppData', 'Local'), 'Programs', 'Microsoft VS Code', 'Code.exe'), join(env.ProgramFiles || 'C:\\Program Files', 'Microsoft VS Code', 'Code.exe')],
  },
  'vscode-insiders': { args: ['--goto', '{file}:{line}'], any: () => ['code-insiders'] },
  vscodium: { args: ['--goto', '{file}:{line}'], any: () => ['codium'] },
  cursor: { args: ['--goto', '{file}:{line}'], any: () => ['cursor'] },
  emacs: {
    // The running Emacs opens it, when it runs a server (M-x server-start).
    args: ['--no-wait', '+{line}', '{file}'],
    darwin: () => ['/Applications/Emacs.app/Contents/MacOS/bin/emacsclient', 'emacsclient'],
    linux: () => ['emacsclient'],
    win32: () => ['emacsclientw.exe', 'emacsclient.exe'],
  },
  vim: {
    args: ['--remote-silent', '+{line}', '{file}'],
    darwin: (home) => ['/Applications/MacVim.app/Contents/bin/mvim', join(home, 'Applications', 'MacVim.app', 'Contents', 'bin', 'mvim'), 'mvim'],
    linux: () => ['gvim'],
    win32: () => ['gvim.exe'],
  },
  jetbrains: {
    args: ['--line', '{line}', '{file}'],
    any: () => JETBRAINS.flatMap((name) => [name, `${name}.sh`, `${name}64.exe`]),
  },
};

/** The folders where JetBrains Toolbox puts its launchers, looked in after the PATH. */
function toolboxFolders(platform, home, env) {
  if (platform === 'darwin') return [join(home, 'Library', 'Application Support', 'JetBrains', 'Toolbox', 'scripts')];
  if (platform === 'win32') return [join(env.LOCALAPPDATA || join(home, 'AppData', 'Local'), 'JetBrains', 'Toolbox', 'scripts')];
  return [join(env.XDG_DATA_HOME || join(home, '.local', 'share'), 'JetBrains', 'Toolbox', 'scripts')];
}

/** The program of `key` on this computer, by its full path, or null. */
export function findLauncher(key, { platform, home, env = {}, path = [], exists = existsSync }) {
  const launcher = LAUNCHERS[key];
  if (!launcher) return null;
  const names = (launcher[platform] ?? launcher.any ?? (() => []))(home, env);
  const folders = [...path, ...(key === 'jetbrains' ? toolboxFolders(platform, home, env) : [])];
  for (const name of names) {
    if (isAbsolute(name)) {
      if (exists(name)) return name;
      continue;
    }
    for (const folder of folders) {
      const file = join(folder, name);
      if (exists(file)) return file;
    }
  }
  return null;
}

/** `text` as one argument of a command line that the preview server splits. */
function quoted(text) {
  return /[\s"']/.test(text) ? `"${text.replace(/"/g, '\\"')}"` : text;
}

/**
 * The editors the app can open a source line in: `{ key, name, spec, keys }`, `keys` telling
 * whether ZoomDown's setup gave the editor its keys (by this app or by another copy of ZoomDown).
 * Those come first, in the setup's order (VS Code and its kin, Sublime Text, Emacs, Vim, the
 * JetBrains IDEs); each editor once. `path` is the PATH of a login shell, as the setup finds it.
 */
export function editorChoices({ platform = process.platform, home, env = process.env, path = [], exists = existsSync, list = null }) {
  const all = list ?? knownEditors({ env, home, platform });
  const choices = [];
  for (const editor of all) {
    if (choices.some((choice) => choice.key === editor.key)) continue;
    const program = findLauncher(editor.key, { platform, home, env, path, exists });
    if (!program) continue;
    let keys = false;
    try {
      keys = all.some((other) => other.key === editor.key && (other.state() === 'set up' || Boolean(other.elsewhere())));
    } catch {
      /* a setup that cannot be read gives no keys */
    }
    const name = editor.key === 'jetbrains' ? `JetBrains (${basename(program).replace(/(64)?\.(exe|sh)$/, '')})` : editor.name;
    choices.push({ key: editor.key, name, spec: [quoted(program), ...LAUNCHERS[editor.key].args].join(' '), keys });
  }
  return [...choices.filter((choice) => choice.keys), ...choices.filter((choice) => !choice.keys)];
}

/**
 * How each editor shows among the running programs, by its executable: a full path inside the
 * application on macOS, a name of at most 15 letters on Linux.
 */
const RUNNING = {
  sublime: /Sublime Text\.app\/|^sublime_text$/m,
  vscode: /Visual Studio Code\.app\/|^code$/m,
  'vscode-insiders': /Visual Studio Code - Insiders\.app\/|^code-insiders$/m,
  vscodium: /VSCodium\.app\/|^codium$/m,
  cursor: /Cursor\.app\/|^cursor$/m,
  emacs: /Emacs\.app\/|^emacs(-[\d.]+)?$/m,
  vim: /MacVim\.app\/|^gvim$/m,
  jetbrains: /(IntelliJ IDEA|WebStorm|PyCharm|PhpStorm|GoLand|CLion|RubyMine|Rider|RustRover|DataGrip)[^/]*\.app\/|^(idea|webstorm|pycharm|phpstorm|goland|clion|rubymine|rider|rustrover|datagrip)(\.sh)?$/m,
};

/** The executables of the programs running now, one a line (macOS and Linux); '' where they cannot be listed. */
export function runningPrograms(platform = process.platform) {
  if (platform === 'win32') return '';
  try {
    const listed = execFileSync('ps', [platform === 'darwin' ? '-axo' : '-eo', 'comm='], { encoding: 'utf8', timeout: 2000, stdio: ['ignore', 'pipe', 'ignore'] });
    return listed.split('\n').map((line) => line.trim()).filter(Boolean).join('\n');
  } catch {
    return '';
  }
}

/** The keys of the editors among `programs`, the executables of the running programs, one a line. */
export function runningEditors(programs) {
  return new Set(Object.keys(RUNNING).filter((key) => RUNNING[key].test(programs)));
}

/**
 * The choice in effect: the one the user picked (`saved`, an editor's key), else, automatically,
 * the first of those open now (`running`), else the first: none when the user picked None, or
 * when no editor was found.
 */
export function chosenEditor(choices, saved, running = new Set()) {
  if (saved === 'none') return null;
  return choices.find((choice) => choice.key === saved) ?? choices.find((choice) => running.has(choice.key)) ?? choices[0] ?? null;
}

/** The PATH folders of `env`, for a system whose login shell cannot be asked (Windows). */
export function pathFolders(env, platform = process.platform) {
  return (env.Path || env.PATH || '').split(platform === 'win32' ? ';' : delimiter).filter(Boolean);
}
