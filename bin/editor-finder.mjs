/**
 * Finding the editor in which a source line opens, for the player's E key and ⇧⌘ + click
 * (backward search), when nobody named one: the desktop app always (the Dock, the Finder or a
 * double-click tell it nothing), and `zoomdown serve` started without `--editor`. It looks for the
 * editors whose program it finds on this computer, the one open at that moment first, then those
 * that ZoomDown's setup gave its keys. A choice is an editor spec as the preview server takes it:
 * the program by its full path, since an app started from the desktop has a short PATH.
 *
 * Nothing here needs Electron or the editor setups (which the npm package leaves out): the list of
 * editors comes from the caller, or is the built-in one.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename, delimiter, posix, win32 } from 'node:path';

const JETBRAINS = ['idea', 'webstorm', 'pycharm', 'phpstorm', 'goland', 'clion', 'rubymine', 'rider', 'rustrover', 'datagrip'];

/**
 * How each editor of the setup opens a file at a line, and where its program lies on each system:
 * full paths, or names looked up on the PATH. Neovim and Vim in a terminal are missing: a program
 * started by the app has no terminal to show them in, so only the graphical Vims are there.
 */
const LAUNCHERS = {
  sublime: {
    args: ['{file}:{line}'],
    darwin: (home) => ['/Applications/Sublime Text.app/Contents/SharedSupport/bin/subl', posix.join(home, 'Applications', 'Sublime Text.app', 'Contents', 'SharedSupport', 'bin', 'subl'), 'subl'],
    linux: () => ['subl', '/opt/sublime_text/sublime_text', '/snap/bin/subl'],
    win32: (_home, env) => [win32.join(env.ProgramFiles || 'C:\\Program Files', 'Sublime Text', 'subl.exe'), win32.join(env.ProgramFiles || 'C:\\Program Files', 'Sublime Text 3', 'subl.exe'), 'subl.exe'],
  },
  vscode: {
    args: ['--goto', '{file}:{line}'],
    darwin: (home) => ['/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code', posix.join(home, 'Applications', 'Visual Studio Code.app', 'Contents', 'Resources', 'app', 'bin', 'code'), 'code'],
    linux: () => ['code', '/usr/share/code/bin/code', '/snap/bin/code'],
    win32: (home, env) => [win32.join(env.LOCALAPPDATA || win32.join(home, 'AppData', 'Local'), 'Programs', 'Microsoft VS Code', 'Code.exe'), win32.join(env.ProgramFiles || 'C:\\Program Files', 'Microsoft VS Code', 'Code.exe')],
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
    darwin: (home) => ['/Applications/MacVim.app/Contents/bin/mvim', posix.join(home, 'Applications', 'MacVim.app', 'Contents', 'bin', 'mvim'), 'mvim'],
    linux: () => ['gvim'],
    win32: () => ['gvim.exe'],
  },
  jetbrains: {
    args: ['--line', '{line}', '{file}'],
    any: () => JETBRAINS.flatMap((name) => [name, `${name}.sh`, `${name}64.exe`]),
  },
  zed: {
    args: ['{file}:{line}'],
    darwin: (home) => ['/Applications/Zed.app/Contents/MacOS/cli', posix.join(home, 'Applications', 'Zed.app', 'Contents', 'MacOS', 'cli'), 'zed'],
    linux: (home) => ['zed', 'zeditor', posix.join(home, '.local', 'bin', 'zed')],
    win32: (home, env) => [win32.join(env.LOCALAPPDATA || win32.join(home, 'AppData', 'Local'), 'Programs', 'Zed', 'bin', 'zed.exe'), 'zed.exe'],
  },
  textmate: {
    args: ['--line', '{line}', '{file}'],
    darwin: (home) => ['/Applications/TextMate.app/Contents/MacOS/mate', '/Applications/TextMate.app/Contents/Resources/mate', posix.join(home, 'Applications', 'TextMate.app', 'Contents', 'MacOS', 'mate'), 'mate'],
  },
};

/**
 * The editors in the setup's order (VS Code and its kin, Sublime Text, Emacs, Vim, the JetBrains
 * IDEs), then those the setup does not configure but that can open a line: where the caller has no
 * list of its own, or after it.
 */
export const KNOWN_EDITORS = [
  { key: 'vscode', name: 'VS Code' },
  { key: 'vscode-insiders', name: 'VS Code Insiders' },
  { key: 'vscodium', name: 'VSCodium' },
  { key: 'cursor', name: 'Cursor' },
  { key: 'sublime', name: 'Sublime Text' },
  { key: 'emacs', name: 'Emacs' },
  { key: 'vim', name: 'Vim' },
  { key: 'jetbrains', name: 'JetBrains IDEs' },
];
const OPEN_ONLY = [
  { key: 'zed', name: 'Zed' },
  { key: 'textmate', name: 'TextMate' },
];

/** The folders where JetBrains Toolbox puts its launchers, looked in after the PATH. */
function toolboxFolders(platform, home, env) {
  if (platform === 'darwin') return [posix.join(home, 'Library', 'Application Support', 'JetBrains', 'Toolbox', 'scripts')];
  if (platform === 'win32') return [win32.join(env.LOCALAPPDATA || win32.join(home, 'AppData', 'Local'), 'JetBrains', 'Toolbox', 'scripts')];
  return [posix.join(env.XDG_DATA_HOME || posix.join(home, '.local', 'share'), 'JetBrains', 'Toolbox', 'scripts')];
}

/** The program of `key` on this computer, by its full path, or null. */
export function findLauncher(key, { platform, home, env = {}, path = [], exists = existsSync }) {
  const launcher = LAUNCHERS[key];
  if (!launcher) return null;
  const names = (launcher[platform] ?? launcher.any ?? (() => []))(home, env);
  const folders = [...path, ...(key === 'jetbrains' ? toolboxFolders(platform, home, env) : [])];
  // The paths of the system asked about, which the tests vary.
  const paths = platform === 'win32' ? win32 : posix;
  for (const name of names) {
    if (paths.isAbsolute(name)) {
      if (exists(name)) return name;
      continue;
    }
    for (const folder of folders) {
      const file = paths.join(folder, name);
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
 * The editors a source line can open in: `{ key, name, spec, keys }`, `keys` telling whether
 * ZoomDown's setup gave the editor its keys (by this copy or by another copy of ZoomDown), which
 * `list` says (the editor setups' own list, with `state()` and `elsewhere()`; without it, the
 * built-in list, no keys known). Those with keys come first, in the setup's order; each editor
 * once. `path` is the PATH of a login shell, as the setup finds it.
 */
export function editorChoices({ platform = process.platform, home, env = process.env, path = [], exists = existsSync, list = null }) {
  const given = list ?? KNOWN_EDITORS;
  const all = [...given, ...OPEN_ONLY.filter((extra) => !given.some((editor) => editor.key === extra.key))];
  const choices = [];
  for (const editor of all) {
    if (choices.some((choice) => choice.key === editor.key)) continue;
    const program = findLauncher(editor.key, { platform, home, env, path, exists });
    if (!program) continue;
    let keys = false;
    try {
      keys = all.some((other) => other.key === editor.key && typeof other.state === 'function' && (other.state() === 'set up' || Boolean(other.elsewhere?.())));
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
 * application on macOS, a name of at most 15 letters on Linux, the program's file on Windows.
 */
const RUNNING = {
  sublime: /Sublime Text\.app\/|^sublime_text(\.exe)?$/im,
  vscode: /Visual Studio Code\.app\/|^code(\.exe)?$/im,
  'vscode-insiders': /Visual Studio Code - Insiders\.app\/|^code-insiders$|^Code - Insiders\.exe$/im,
  vscodium: /VSCodium\.app\/|^codium(\.exe)?$|^VSCodium\.exe$/im,
  cursor: /Cursor\.app\/|^cursor(\.exe)?$/im,
  emacs: /Emacs\.app\/|^emacs(-[\d.]+)?(\.exe)?$|^runemacs\.exe$/im,
  vim: /MacVim\.app\/|^gvim(\.exe)?$/im,
  jetbrains: /(IntelliJ IDEA|WebStorm|PyCharm|PhpStorm|GoLand|CLion|RubyMine|Rider|RustRover|DataGrip)[^/]*\.app\/|^(idea|webstorm|pycharm|phpstorm|goland|clion|rubymine|rider|rustrover|datagrip)(\.sh|64\.exe)?$/im,
  zed: /Zed\.app\/|^zed(-editor)?(\.exe)?$|^zeditor$/im,
  textmate: /TextMate\.app\//m,
};

/** The program files named in the CSV that `tasklist /fo csv /nh` prints (Windows), one a line. */
export function taskNames(csv) {
  return csv.split(/\r?\n/).map((line) => /^"([^"]+)"/.exec(line.trim())?.[1]).filter(Boolean).join('\n');
}

/** The executables of the programs running now, one a line; '' where they cannot be listed. */
export function runningPrograms(platform = process.platform) {
  try {
    if (platform === 'win32') return taskNames(execFileSync('tasklist', ['/fo', 'csv', '/nh'], { encoding: 'utf8', timeout: 4000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }));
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
