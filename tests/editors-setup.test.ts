import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { EMACS_BEGIN, editors, setupEditors } from '../editing/editors.mjs';
import { asker } from '../editing/files.mjs';
import { builderArguments, clearEarlierBuilds } from '../scripts/build-app.mjs';
import { dependenciesStale } from '../scripts/setup.mjs';

/** A path or a line with paths, with the separators of macOS and Linux (for a Windows host). */
const slash = (text: string) => text.replaceAll('\\', '/');

const editing = resolve(__dirname, '..', 'editing');
const version = JSON.parse(readFileSync(join(editing, 'vscode', 'zoomdown-markup', 'package.json'), 'utf8')).version as string;
let home: string;
let bin: string;
let lines: string[];

/** A program named `name` in the fake PATH: a shell script, or on Windows a .cmd file, which PATHEXT finds. */
function program(name: string): void {
  if (process.platform === 'win32') {
    writeFileSync(join(bin, `${name}.cmd`), '@echo off\r\n');
    return;
  }
  writeFileSync(join(bin, name), '#!/bin/sh\n');
  chmodSync(join(bin, name), 0o755);
}

/** A link from `path` to the folder `target`: a junction on Windows, where symbolic links need a privilege. */
function link(target: string, path: string): void {
  symlinkSync(target, path, process.platform === 'win32' ? 'junction' : undefined);
}

/** A path as a file URI's path, the way VS Code writes it in extensions.json (/c:/… on Windows). */
function uriPath(path: string): string {
  return process.platform === 'win32' ? `/${path[0].toLowerCase()}${path.slice(1).replace(/\\/g, '/')}` : path;
}

function run(options: { only?: string[]; remove?: boolean; list?: boolean } = {}): void {
  lines = [];
  setupEditors({ ...options, env: { PATH: bin }, home, platform: 'linux', log: (line: string) => lines.push(line) });
}

const linkedTo = (path: string, source: string): boolean => lstatSync(path).isSymbolicLink() && realpathSync(path) === realpathSync(source);

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'zoomdown-editors-'));
  bin = join(home, 'bin');
  mkdirSync(bin);
});
afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

describe('finding the editors', () => {
  it('finds nothing in an empty home, and says so for each editor', () => {
    run();
    expect(lines).toContain('VS Code: not found');
    expect(lines).toContain('JetBrains IDEs: not found');
    expect(lines.at(-1)).toMatch(/No editor to set up/);
  });

  it('leaves alone a Vim that came with the system and was never set up', () => {
    program('vim');
    run();
    expect(lines.find((line) => line.startsWith('Vim:'))).toMatch(/never set up for you/);
    expect(existsSync(join(home, '.vim'))).toBe(false);
    run({ only: ['vim'] });
    expect(linkedTo(join(home, '.vim', 'pack', 'zoomdown', 'start', 'zoomdown'), join(editing, 'vim'))).toBe(true);
  });

  it('refuses an editor it does not know', () => {
    expect(() => run({ only: ['notepad'] })).toThrow(/unknown editor notepad/);
  });
});

describe('asking before each change', () => {
  const init = (): string => join(home, '.emacs.d', 'init.el');
  beforeEach(() => {
    mkdirSync(join(home, '.config', 'Code'), { recursive: true });
    mkdirSync(join(home, '.emacs.d'), { recursive: true });
    writeFileSync(init(), '(setq x 1)\n');
  });

  /** Run the setup with `answers` to its questions; returns the questions asked. */
  async function ask(answers: Record<string, boolean>, options: { only?: string[]; remove?: boolean } = {}): Promise<string[]> {
    lines = [];
    const asked: string[] = [];
    await setupEditors({ ...options, env: { PATH: bin }, home, platform: 'linux', log: (line: string) => lines.push(line), confirm: async (question: string) => {
      asked.push(question);
      return answers[question] ?? false;
    } });
    return asked;
  }

  it('says what each editor found would get, and changes only those the user accepts', async () => {
    const extension = join(home, '.vscode', 'extensions', `zoomdown.zoomdown-markup-${version}`);
    expect(await ask({ 'Set up VS Code?': true })).toEqual(['Set up VS Code?', 'Set up Emacs?']);
    expect(lines.map(slash)).toContain(slash(`  Links ~/.vscode/extensions/zoomdown.zoomdown-markup-${version} to ${join(editing, 'vscode', 'zoomdown-markup')}.`));
    expect(lines.map(slash)).toContain(slash(`  Adds two lines that load ${join(editing, 'emacs')} to ~/.emacs.d/init.el, between marker lines.`));
    expect(lines.filter((line) => line === '  npm run setup -- --only editors --remove undoes it.').length).toBe(2);
    expect(linkedTo(extension, join(editing, 'vscode', 'zoomdown-markup'))).toBe(true);
    // Emacs was declined: its init file is as it was.
    expect(readFileSync(init(), 'utf8')).toBe('(setq x 1)\n');
    expect(lines).toContain('  left as it is');
    // Next time, only what is not set up is asked about: VS Code is only brought up to date.
    expect(await ask({})).toEqual(['Set up Emacs?']);
    expect(lines.map(slash)).toContain(`  the extension is already linked: ~/.vscode/extensions/zoomdown.zoomdown-markup-${version}`);
  });

  it('asks nothing about the editors named with --only, nor when taking a setup out', async () => {
    expect(await ask({}, { only: ['emacs'] })).toEqual([]);
    expect(readFileSync(init(), 'utf8')).toContain(EMACS_BEGIN);
    expect(await ask({}, { remove: true })).toEqual([]);
    expect(readFileSync(init(), 'utf8')).toBe('(setq x 1)\n');
  });
});

describe('the questions in the terminal', () => {
  it('answers no when there is no terminal to answer in, and counts those questions', async () => {
    const written: string[] = [];
    const questions = asker({ input: { isTTY: false }, output: { write: (text: string) => written.push(text) }, prefix: '> ' });
    expect(await questions.confirm('Set up Emacs?')).toBe(false);
    expect(await questions.confirm('Set up Vim?', '    ')).toBe(false);
    expect(questions.skipped()).toBe(2);
    expect(written).toEqual(['> Set up Emacs? No terminal to answer in: no.\n', '    Set up Vim? No terminal to answer in: no.\n']);
  });

  it('takes Enter and y as yes and n as no, and asks again after anything else', async () => {
    const replies = ['', 'n', 'maybe', 'Y'];
    const asked: string[] = [];
    const written: string[] = [];
    const lineReader = { question: async (query: string) => {
      asked.push(query);
      return replies.shift() ?? '';
    }, on: () => lineReader, close: () => undefined };
    const questions = asker({ input: { isTTY: true }, output: { write: (text: string) => written.push(text) }, createInterface: () => lineReader });
    expect(await questions.confirm('A?')).toBe(true);
    expect(await questions.confirm('B?')).toBe(false);
    expect(await questions.confirm('C?')).toBe(true);
    expect(asked).toEqual(['  A? [Y/n] ', '  B? [Y/n] ', '  C? [Y/n] ', '  C? [Y/n] ']);
    expect(written).toEqual(['  Answer y or n.\n']);
    expect(questions.skipped()).toBe(0);
  });
});

describe('setting up every editor found, and undoing it', () => {
  beforeEach(() => {
    mkdirSync(join(home, '.config', 'Code'), { recursive: true });
    mkdirSync(join(home, '.config', 'sublime-text'), { recursive: true });
    mkdirSync(join(home, '.emacs.d'), { recursive: true });
    writeFileSync(join(home, '.emacs.d', 'init.el'), '(setq inhibit-startup-screen t)\n');
    writeFileSync(join(home, '.vimrc'), 'set number\n');
    program('vim');
    program('nvim');
    mkdirSync(join(home, '.config', 'JetBrains', 'WebStorm2025.2'), { recursive: true });
    mkdirSync(join(home, '.config', 'JetBrains', 'WebStorm2025.3'), { recursive: true });
    mkdirSync(join(home, '.config', 'JetBrains', 'PyCharm2025.3'), { recursive: true });
  });

  it('links the folders, adds the Emacs lines and copies the JetBrains tools, once', () => {
    run();
    const extension = join(home, '.vscode', 'extensions', `zoomdown.zoomdown-markup-${version}`);
    expect(linkedTo(extension, join(editing, 'vscode', 'zoomdown-markup'))).toBe(true);
    expect(linkedTo(join(home, '.config', 'sublime-text', 'Packages', 'ZoomDown'), join(editing, 'sublime', 'ZoomDown'))).toBe(true);
    expect(linkedTo(join(home, '.vim', 'pack', 'zoomdown', 'start', 'zoomdown'), join(editing, 'vim'))).toBe(true);
    expect(linkedTo(join(home, '.local', 'share', 'nvim', 'site', 'pack', 'zoomdown', 'start', 'zoomdown'), join(editing, 'vim'))).toBe(true);
    const init = readFileSync(join(home, '.emacs.d', 'init.el'), 'utf8');
    expect(init.startsWith('(setq inhibit-startup-screen t)\n\n')).toBe(true);
    // Emacs reads forward slashes on every system.
    expect(init).toContain(`(add-to-list 'load-path "${join(editing, 'emacs').replace(/\\/g, '/')}")\n(require 'zoomdown)`);
    const tools = readFileSync(join(editing, 'jetbrains', 'ZoomDown.xml'), 'utf8');
    expect(readFileSync(join(home, '.config', 'JetBrains', 'WebStorm2025.3', 'tools', 'ZoomDown.xml'), 'utf8')).toBe(tools);
    expect(readFileSync(join(home, '.config', 'JetBrains', 'PyCharm2025.3', 'tools', 'ZoomDown.xml'), 'utf8')).toBe(tools);
    expect(existsSync(join(home, '.config', 'JetBrains', 'WebStorm2025.2', 'tools'))).toBe(false);

    // The notes left to the user, in plain text: this log is not a terminal.
    expect(lines).toContain('  reload the window (Command Palette ▸ Developer: Reload Window) if the editor is open');
    expect(lines.filter((line) => line.startsWith('  restart the IDE')).length).toBe(2);
    expect(lines.join('\n')).not.toMatch(/\u001b\[/);
    run({ list: true });
    for (const name of ['VS Code', 'Sublime Text', 'Emacs', 'Vim', 'Neovim', 'WebStorm 2025.3', 'PyCharm 2025.3']) expect(lines).toContain(`${name}: set up`);
    run();
    expect(lines.filter((line) => /linked|added|copied/.test(line) && !/already/.test(line))).toEqual([]);
    expect(readFileSync(join(home, '.emacs.d', 'init.el'), 'utf8').split(EMACS_BEGIN).length).toBe(2);
  });

  it('takes everything out again and leaves the rest as it was', () => {
    run();
    run({ remove: true });
    expect(existsSync(join(home, '.vscode', 'extensions', `zoomdown.zoomdown-markup-${version}`))).toBe(false);
    expect(existsSync(join(home, '.config', 'sublime-text', 'Packages', 'ZoomDown'))).toBe(false);
    expect(existsSync(join(home, '.vim', 'pack', 'zoomdown', 'start', 'zoomdown'))).toBe(false);
    expect(readFileSync(join(home, '.emacs.d', 'init.el'), 'utf8')).toBe('(setq inhibit-startup-screen t)\n');
    expect(existsSync(join(home, '.config', 'JetBrains', 'WebStorm2025.3', 'tools', 'ZoomDown.xml'))).toBe(false);
  });

  it('replaces what earlier setups left: other versions, copies, the old tools file', () => {
    const extensions = join(home, '.vscode', 'extensions');
    mkdirSync(extensions, { recursive: true });
    link(join(home, 'gone'), join(extensions, 'zoomdown.zoomdown-markup-0.2.4'));
    mkdirSync(join(extensions, 'zoomdown.zoomdown-markup-0.1.0'));
    const packages = join(home, '.config', 'sublime-text', 'Packages', 'ZoomDown');
    mkdirSync(packages, { recursive: true });
    writeFileSync(join(packages, 'ZoomDown.sublime-syntax'), 'old');
    const jetbrainsTools = join(home, '.config', 'JetBrains', 'WebStorm2025.3', 'tools');
    mkdirSync(jetbrainsTools, { recursive: true });
    writeFileSync(join(jetbrainsTools, 'External Tools.xml'), readFileSync(join(editing, 'jetbrains', 'ZoomDown.xml')));
    run({ only: ['vscode', 'sublime', 'jetbrains'] });
    expect(existsSync(join(extensions, 'zoomdown.zoomdown-markup-0.2.4'))).toBe(false);
    expect(existsSync(join(extensions, 'zoomdown.zoomdown-markup-0.1.0'))).toBe(false);
    expect(existsSync(join(home, '.vscode', 'zoomdown-markup.previous'))).toBe(true);
    expect(readFileSync(join(home, '.config', 'sublime-text', 'ZoomDown.previous', 'ZoomDown.sublime-syntax'), 'utf8')).toBe('old');
    expect(linkedTo(packages, join(editing, 'sublime', 'ZoomDown'))).toBe(true);
    expect(existsSync(join(jetbrainsTools, 'External Tools.xml'))).toBe(false);
    expect(existsSync(join(jetbrainsTools, 'External Tools.xml.previous'))).toBe(true);
  });

  it('lists the VS Code extension in extensions.json when the editor keeps that list', () => {
    const extensions = join(home, '.vscode', 'extensions');
    mkdirSync(extensions, { recursive: true });
    const other = { identifier: { id: 'someone.else' }, version: '1.0.0', relativeLocation: 'someone.else-1.0.0' };
    writeFileSync(join(extensions, 'extensions.json'), JSON.stringify([other]));
    writeFileSync(join(extensions, '.obsolete'), JSON.stringify({ [`zoomdown.zoomdown-markup-${version}`]: true, 'someone.else-0.9.0': true }));
    run({ only: ['vscode'] });
    const listed = JSON.parse(readFileSync(join(extensions, 'extensions.json'), 'utf8'));
    expect(listed[0]).toEqual(other);
    expect(listed[1]).toMatchObject({ identifier: { id: 'zoomdown.zoomdown-markup' }, version, relativeLocation: `zoomdown.zoomdown-markup-${version}`, location: { scheme: 'file', path: uriPath(join(extensions, `zoomdown.zoomdown-markup-${version}`)) } });
    expect(JSON.parse(readFileSync(join(extensions, '.obsolete'), 'utf8'))).toEqual({ 'someone.else-0.9.0': true });
    run({ only: ['vscode'], list: true });
    expect(lines).toContain('VS Code: set up');
    run({ only: ['vscode'], remove: true });
    expect(JSON.parse(readFileSync(join(extensions, 'extensions.json'), 'utf8'))).toEqual([other]);
  });

  it('knows each editor by the folders of its system', () => {
    const found = (platform: string, key: string): boolean => editors({ env: { PATH: bin }, home, platform }).find((editor) => editor.key === key)!.found;
    expect(found('linux', 'vscodium')).toBe(false);
    mkdirSync(join(home, '.config', 'VSCodium'), { recursive: true });
    expect(found('linux', 'vscodium')).toBe(true);
    mkdirSync(join(home, 'Library', 'Application Support', 'Cursor'), { recursive: true });
    expect(found('darwin', 'cursor')).toBe(true);
    expect(found('linux', 'cursor')).toBe(false);
  });
});

describe('building the desktop app', () => {
  it('builds what the releases offer, for this system and processor only', () => {
    expect(builderArguments('darwin', 'arm64')).toEqual(['--mac', 'dmg:arm64', '--publish', 'never']);
    expect(builderArguments('darwin', 'x64')).toEqual(['--mac', 'dmg:x64', '--publish', 'never']);
    expect(builderArguments('linux', 'x64')).toEqual(['--linux', 'AppImage', 'deb', '--x64', '--publish', 'never']);
    expect(builderArguments('win32', 'x64')).toEqual(['--win', 'nsis', 'portable', '--x64', '--publish', 'never']);
  });

  it('leaves in release/ the latest build only, and whatever else is there', () => {
    const release = mkdtempSync(join(tmpdir(), 'zd-release-'));
    const old = new Date('2026-01-01T00:00:00Z');
    const earlier = ['ZoomDown-0.9.11.dmg', 'ZoomDown-0.9.11.dmg.blockmap', 'ZoomDown-0.9.12-arm64.dmg', 'zoomdown_0.9.12_amd64.deb', 'ZoomDown.Setup.0.9.12.exe', 'builder-debug.yml', 'latest-mac.yml', 'my-notes.txt'];
    for (const name of earlier) writeFileSync(join(release, name), 'x');
    mkdirSync(join(release, 'mac'));
    writeFileSync(join(release, 'mac', 'old'), 'x');
    for (const name of [...earlier, 'mac/old', 'mac']) utimesSync(join(release, name), old, old);
    // This build: a disk image, and the unpacked app of the other processor.
    const since = Date.now() - 1000;
    writeFileSync(join(release, 'ZoomDown-0.9.21-arm64.dmg'), 'x');
    mkdirSync(join(release, 'mac-arm64'));
    writeFileSync(join(release, 'latest-mac.yml'), 'x');
    const { removed } = clearEarlierBuilds(release, since);
    expect(removed.sort()).toEqual(['ZoomDown-0.9.11.dmg', 'ZoomDown-0.9.11.dmg.blockmap', 'ZoomDown-0.9.12-arm64.dmg', 'ZoomDown.Setup.0.9.12.exe', 'builder-debug.yml', 'mac', 'zoomdown_0.9.12_amd64.deb']);
    expect(readdirSync(release).sort()).toEqual(['ZoomDown-0.9.21-arm64.dmg', 'latest-mac.yml', 'mac-arm64', 'my-notes.txt']);
    rmSync(release, { recursive: true, force: true });
  });
});

describe('installing the dependencies', () => {
  it('happens when a package of the lock is missing or in another version, not when only the dates differ', () => {
    const lock = { packages: { '': { name: 'zoomdown' }, 'node_modules/a': { version: '1.0.0' }, 'node_modules/b': { version: '2.0.0', optional: true } } };
    writeFileSync(join(home, 'package-lock.json'), JSON.stringify(lock));
    expect(dependenciesStale(home)).toBe(true);
    mkdirSync(join(home, 'node_modules'));
    const installed = (packages: object): void => writeFileSync(join(home, 'node_modules', '.package-lock.json'), JSON.stringify({ packages }));
    installed({ 'node_modules/a': { version: '1.0.0' } });
    expect(dependenciesStale(home)).toBe(false);
    installed({ 'node_modules/a': { version: '0.9.0' } });
    expect(dependenciesStale(home)).toBe(true);
    installed({ 'node_modules/b': { version: '2.0.0' } });
    expect(dependenciesStale(home)).toBe(true);
  });
});
