import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { chosenEditor, editorChoices, findLauncher, runningEditors } from '../desktop/editor.mjs';
import { editorSync } from '../bin/sync.mjs';
import { automaticEditor, viteCacheDir } from '../bin/zoomdown.mjs';
import { taskNames } from '../bin/editor-finder.mjs';

/** An editor of the setup, with ZoomDown's keys or without. */
const known = (key: string, name: string, keys = false) => ({ key, name, state: () => (keys ? 'set up' : 'not set up'), elsewhere: () => null });

describe('the editor the desktop app opens source lines in', () => {
  it('is found by its program, a full path where the system has one, else on the PATH', () => {
    const files = new Set(['/Applications/Sublime Text.app/Contents/SharedSupport/bin/subl', '/home/ada/bin/subl', '/opt/homebrew/bin/emacsclient']);
    const exists = (path: string) => files.has(path);
    expect(findLauncher('sublime', { platform: 'darwin', home: '/Users/ada', path: [], exists })).toBe('/Applications/Sublime Text.app/Contents/SharedSupport/bin/subl');
    expect(findLauncher('sublime', { platform: 'linux', home: '/home/ada', path: ['/usr/bin', '/home/ada/bin'], exists })).toBe('/home/ada/bin/subl');
    expect(findLauncher('emacs', { platform: 'darwin', home: '/Users/ada', path: ['/opt/homebrew/bin'], exists })).toBe('/opt/homebrew/bin/emacsclient');
    expect(findLauncher('vscode', { platform: 'linux', home: '/home/ada', path: ['/usr/bin'], exists })).toBeNull();
    // Neovim in a terminal is no choice: the app has no terminal to show it in.
    expect(findLauncher('nvim', { platform: 'linux', home: '/home/ada', path: ['/usr/bin'], exists: () => true })).toBeNull();
    // JetBrains Toolbox's launchers count, after the PATH.
    const toolbox = '/home/ada/.local/share/JetBrains/Toolbox/scripts/webstorm';
    expect(findLauncher('jetbrains', { platform: 'linux', home: '/home/ada', path: [], exists: (path) => path === toolbox })).toBe(toolbox);
  });

  it('puts the editors with ZoomDown\'s keys first, each as a command with its full path', () => {
    const list = [known('vscode', 'VS Code'), known('sublime', 'Sublime Text', true), known('nvim', 'Neovim', true), known('emacs', 'Emacs')];
    const exists = (path: string) => /Sublime Text\.app|Visual Studio Code\.app/.test(path);
    const choices = editorChoices({ platform: 'darwin', home: '/Users/ada', path: [], exists, list });
    expect(choices.map((choice) => choice.name)).toEqual(['Sublime Text', 'VS Code']);
    expect(choices[0]).toMatchObject({ key: 'sublime', keys: true, spec: '"/Applications/Sublime Text.app/Contents/SharedSupport/bin/subl" {file}:{line}' });
    expect(choices[1].spec).toBe('"/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code" --goto {file}:{line}');
  });

  it('is the one picked in the menu, else the first; None turns it off', () => {
    const choices = editorChoices({ platform: 'linux', home: '/home/ada', path: ['/usr/bin'], exists: (path) => ['/usr/bin/subl', '/usr/bin/code'].includes(path), list: [known('vscode', 'VS Code'), known('sublime', 'Sublime Text')] });
    expect(chosenEditor(choices, null)?.key).toBe('vscode');
    expect(chosenEditor(choices, 'sublime')?.spec).toBe('/usr/bin/subl {file}:{line}');
    // An editor picked once and gone since: the first again.
    expect(chosenEditor(choices, 'cursor')?.key).toBe('vscode');
    expect(chosenEditor(choices, 'none')).toBeNull();
    expect(chosenEditor([], null)).toBeNull();
  });

  it('is, when none was picked, the one open now: the editor you write in answers', () => {
    const choices = editorChoices({ platform: 'darwin', home: '/Users/ada', path: [], exists: (path) => /Sublime Text\.app|Visual Studio Code\.app/.test(path), list: [known('vscode', 'VS Code', true), known('sublime', 'Sublime Text', true)] });
    // The executables, as ps lists them: full paths on macOS, short names on Linux.
    const macOS = '/Applications/Sublime Text.app/Contents/MacOS/sublime_text\n/Applications/Sublime Text.app/Contents/MacOS/plugin_host-3.14\n/usr/sbin/cfprefsd';
    expect([...runningEditors(macOS)]).toEqual(['sublime']);
    expect(chosenEditor(choices, null, runningEditors(macOS))?.key).toBe('sublime');
    // A pick wins over what runs; with nothing open, the first.
    expect(chosenEditor(choices, 'vscode', runningEditors(macOS))?.key).toBe('vscode');
    expect(chosenEditor(choices, null, runningEditors(''))?.key).toBe('vscode');
    expect([...runningEditors('code\nemacs\nsublime_text\nbash')].sort()).toEqual(['emacs', 'sublime', 'vscode']);
    // A program merely named after one, or a command line that mentions one, does not count.
    expect([...runningEditors('codecheck\nvim\nbash -c sublime_text\n/usr/share/emacs/README')]).toEqual([]);
  });
});

describe('the editors found without a setup list, as zoomdown serve finds them', () => {
  it('knows Zed and TextMate too, which the setup does not configure, after the setup\'s editors', () => {
    const files = new Set(['/Applications/Zed.app/Contents/MacOS/cli', '/Applications/TextMate.app/Contents/MacOS/mate', '/Applications/Sublime Text.app/Contents/SharedSupport/bin/subl']);
    const choices = editorChoices({ platform: 'darwin', home: '/Users/ada', path: [], exists: (path) => files.has(path) });
    expect(choices.map((choice) => choice.key)).toEqual(['sublime', 'zed', 'textmate']);
    expect(choices.find((choice) => choice.key === 'zed')?.spec).toBe('/Applications/Zed.app/Contents/MacOS/cli {file}:{line}');
    expect(choices.find((choice) => choice.key === 'textmate')?.spec).toBe('/Applications/TextMate.app/Contents/MacOS/mate --line {line} {file}');
    expect([...runningEditors('/Applications/Zed.app/Contents/MacOS/zed')]).toEqual(['zed']);
  });

  it('sees the editor open on Windows too, in the program names tasklist prints', () => {
    const csv = '"System Idle Process","0","Services","0","8 K"\r\n"Code.exe","4321","Console","1","120,000 K"\r\n"sublime_text.exe","77","Console","1","50,000 K"\r\n"explorer.exe","12","Console","1","90,000 K"\r\n';
    expect(taskNames(csv)).toBe('System Idle Process\nCode.exe\nsublime_text.exe\nexplorer.exe');
    expect([...runningEditors(taskNames(csv))].sort()).toEqual(['sublime', 'vscode']);
    expect([...runningEditors('idea64.exe\nCursor.exe')].sort()).toEqual(['cursor', 'jetbrains']);
  });

  it('gives zoomdown serve an editor when none is named: a spec at each opening, with the editors found', async () => {
    const home = realpathSync(mkdtempSync(join(tmpdir(), 'zoomdown-serve-editor-')));
    try {
      const bin = join(home, 'bin');
      mkdirSync(bin);
      for (const name of ['subl', 'zed']) {
        writeFileSync(join(bin, name), '#!/bin/sh\n');
        chmodSync(join(bin, name), 0o755);
      }
      const found = await automaticEditor({ platform: 'linux', home, env: { PATH: bin } });
      expect(found?.choices.map((choice) => choice.key)).toEqual(['sublime', 'zed']);
      // Linux's separators on a folder of the host's (a Windows host writes the two kinds).
      const slash = (text: string) => text.replaceAll('\\', '/');
      expect([`${join(bin, 'subl')} {file}:{line}`, `${join(bin, 'zed')} {file}:{line}`].map(slash)).toContain(slash(found?.() ?? ''));
      expect(await automaticEditor({ platform: 'linux', home, env: { PATH: join(home, 'nothing') } })).toBeNull();
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});

/** The answer of the preview's sync endpoint to a GET of `url`. */
async function ask(plugin: ReturnType<typeof editorSync>, url: string): Promise<Record<string, unknown>> {
  let handler: ((request: unknown, response: unknown) => Promise<void>) | null = null;
  const server = { config: { root: '/talk' }, httpServer: null, middlewares: { use: (_path: string, use: typeof handler) => { handler = use; } } };
  (plugin.configureServer as (server: unknown) => void)(server);
  let body = '';
  await (handler as unknown as (request: unknown, response: unknown) => Promise<void>)({ url, method: 'GET' }, { statusCode: 0, setHeader: () => undefined, end: (text: string) => { body = text; } });
  return JSON.parse(body) as Record<string, unknown>;
}

describe('the preview\'s editor', () => {
  it('may change while it runs, as the app\'s menu changes it, and says what to do without one', async () => {
    let editor: string | null = null;
    const plugin = editorSync({ editor: () => editor, noEditor: 'choose one in the menu' });
    expect((await ask(plugin, '/')).editor).toBeNull();
    expect(await ask(plugin, '/edit?file=/talk/slides.zd&line=3')).toEqual({ ok: false, error: 'choose one in the menu' });
    editor = 'subl {file}:{line}';
    expect((await ask(plugin, '/')).editor).toBe('subl {file}:{line}');
  });
});

describe('Vite\'s cache for the preview', () => {
  const made: string[] = [];
  afterEach(() => {
    for (const dir of made.splice(0)) {
      chmodSync(join(dir, 'app', 'node_modules'), 0o755);
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('stays in the package where it may be written, and goes to the user\'s cache folder where not', () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'zoomdown-cache-')));
    made.push(dir);
    const root = join(dir, 'app');
    mkdirSync(join(root, 'node_modules'), { recursive: true });
    expect(viteCacheDir(root, 'linux', {}, '/home/ada')).toBeNull();
    // Modes don't make a folder read-only on Windows.
    if (process.platform === 'win32') return;
    // An installed app's files: they belong to root, or the AppImage cannot be written at all.
    chmodSync(join(root, 'node_modules'), 0o555);
    expect(viteCacheDir(root, 'linux', {}, '/home/ada')).toBe('/home/ada/.cache/zoomdown/vite');
    expect(viteCacheDir(root, 'linux', { XDG_CACHE_HOME: '/cache' }, '/home/ada')).toBe('/cache/zoomdown/vite');
    expect(viteCacheDir(root, 'darwin', {}, '/Users/ada')).toBe('/Users/ada/Library/Caches/zoomdown/vite');
  });
});
