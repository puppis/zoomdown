import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { appContext, appImageScript, applySetup, commandPlan, commandState, dataFolder, filesFolder, keepSetUp, refreshFiles, SCRIPT_MARK, setCommand, setupDue, setupRows } from '../desktop/setup.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const nodeRequire = createRequire(import.meta.url);
const made: string[] = [];
function temporary(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'zoomdown-setup-')));
  made.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/**
 * The tests below that make a Linux user's folders on disk (links, modes, a PATH with colons)
 * run on macOS and Linux; a Windows host checks the Windows paths instead.
 */
const POSIX_HOST = process.platform !== 'win32';

/** A Linux user with nothing but `bin` on the PATH, and the app's files in this checkout. */
function linuxUser({ install = null as unknown, version = '9.9.9', appImage = null as string | null } = {}) {
  const home = temporary();
  const bin = join(home, 'tools');
  mkdirSync(bin);
  const calls: Array<{ command: string; args: string[] }> = [];
  const env: Record<string, string> = { PATH: bin, SHELL: '/bin/sh', HOME: home, ...(appImage ? { APPIMAGE: appImage } : {}) };
  const context = appContext({
    version,
    appPath: ROOT,
    install,
    env,
    home,
    platform: 'linux',
    // Node's own loader, as the app has it (require takes ES modules): the test runner rewrites the import() it sees, and its loader keeps to the project.
    load: async (path: string) => nodeRequire(path),
    run: (command: string, args: string[]) => {
      calls.push({ command, args });
      // The login shell's PATH: what the user's profile gives, here the PATH above.
      return command === '/bin/sh' ? env.PATH : '';
    },
  });
  return { home, bin, env, calls, context };
}

describe('the app\'s setup: where things go', () => {
  it('keeps its copy of the editor and skill files where each system keeps a user\'s data', () => {
    expect(dataFolder({ platform: 'darwin', env: {}, home: '/Users/u' })).toBe('/Users/u/Library/Application Support/ZoomDown');
    expect(dataFolder({ platform: 'linux', env: {}, home: '/home/u' })).toBe('/home/u/.local/share/zoomdown');
    expect(dataFolder({ platform: 'linux', env: { XDG_DATA_HOME: '/data' }, home: '/home/u' })).toBe('/data/zoomdown');
    expect(dataFolder({ platform: 'win32', env: { LOCALAPPDATA: 'C:\\Users\\u\\AppData\\Local' }, home: 'C:\\Users\\u' })).toContain('ZoomDown');
  });

  it('puts the command where each system expects it, or says why it cannot', () => {
    const mac = commandPlan({ platform: 'darwin', home: '/Users/u', env: {}, appPath: '/Applications/ZoomDown.app/Contents/Resources/app', install: { kind: 'mac', self: true, target: '/Applications/ZoomDown.app' } });
    expect(mac).toMatchObject({ how: 'link', target: '/usr/local/bin/zoomdown', source: '/Applications/ZoomDown.app/Contents/Resources/app/desktop/bin/zoomdown.sh' });
    // Run from the disk image, the app has no place that lasts.
    expect(commandPlan({ platform: 'darwin', home: '/Users/u', env: {}, appPath: '/Volumes/ZoomDown/ZoomDown.app/Contents/Resources/app', install: { kind: 'mac', self: true, target: '/Volumes/ZoomDown/ZoomDown.app' } }).how).toBeNull();
    // A home folder on another disk is no disk image.
    expect(commandPlan({ platform: 'darwin', home: '/Volumes/Data/Users/u', env: {}, appPath: '/Volumes/Data/Users/u/Applications/ZoomDown.app/Contents/Resources/app', install: { kind: 'mac', self: true, target: '/Volumes/Data/Users/u/Applications/ZoomDown.app' } }).how).toBe('link');
    expect(commandPlan({ platform: 'linux', home: '/home/u', env: {}, appPath: '/opt/ZoomDown/resources/app', install: { kind: 'deb', self: true } })).toMatchObject({ how: 'link', target: '/home/u/.local/bin/zoomdown', admin: false });
    expect(commandPlan({ platform: 'linux', home: '/home/u', env: { APPIMAGE: '/home/u/Apps/ZoomDown.AppImage' }, appPath: '/tmp/.mount_x/resources/app', install: { kind: 'appimage', self: true } })).toMatchObject({ how: 'script', source: '/home/u/Apps/ZoomDown.AppImage' });
    expect(commandPlan({ platform: 'win32', home: 'C:\\Users\\u', env: {}, appPath: 'C:\\Programs\\ZoomDown\\resources\\app', install: { kind: 'nsis', self: true } }).how).toBe('path');
    expect(commandPlan({ platform: 'win32', home: 'C:\\Users\\u', env: {}, appPath: 'C:\\Temp\\x\\resources\\app', install: { kind: 'portable', self: false } }).how).toBeNull();
  });

  it('writes an AppImage\'s script that finds the mounted app and passes the arguments on, quoted for the shell', () => {
    const script = appImageScript("/home/u/My Apps/Zoom'Down.AppImage");
    expect(script.split('\n')[1]).toContain(SCRIPT_MARK);
    expect(script).toContain("exec '/home/u/My Apps/Zoom'\\''Down.AppImage' -e ");
    expect(script).toContain('process.env.APPDIR');
    expect(script.trim().endsWith('"$@"')).toBe(true);
  });
});

describe('the app\'s setup: the command', () => {
  it.runIf(POSIX_HOST)('links ~/.local/bin/zoomdown on Linux to the launcher the app carries, says when that folder is not on the PATH yet, and takes it out', () => {
    const { home, context } = linuxUser({ install: { kind: 'deb', self: true } });
    const plan = commandPlan(context);
    expect(commandState(context, plan).state).toBe('none');
    const lines = setCommand(context);
    const link = join(home, '.local', 'bin', 'zoomdown');
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(readlinkSync(link)).toBe(join(ROOT, 'desktop', 'bin', 'zoomdown.sh'));
    expect(lines.some((line) => line.kind === 'todo' && line.text.includes('missing from your PATH'))).toBe(true);
    expect(commandState(context, plan).state).toBe('ours');
    setCommand(context, { remove: true });
    expect(existsSync(link)).toBe(false);
  });

  it.runIf(POSIX_HOST)('tells another zoomdown on the PATH (a full copy\'s) from its own, and leaves it alone', () => {
    const { bin, context } = linuxUser({ install: { kind: 'deb', self: true } });
    writeFileSync(join(bin, 'zoomdown'), '#!/bin/sh\n');
    expect(commandState(context)).toMatchObject({ state: 'other', found: join(bin, 'zoomdown') });
    expect(setCommand(context, { remove: true })[0].kind).toBe('plain');
    expect(existsSync(join(bin, 'zoomdown'))).toBe(true);
  });

  it.runIf(POSIX_HOST)('writes an AppImage\'s script, and writes it again when the AppImage moved', () => {
    const { home, env, context } = linuxUser({ install: { kind: 'appimage', self: true }, appImage: '/home/u/Apps/ZoomDown-1.AppImage' });
    setCommand(context);
    const script = join(home, '.local', 'bin', 'zoomdown');
    expect(readFileSync(script, 'utf8')).toBe(appImageScript('/home/u/Apps/ZoomDown-1.AppImage'));
    expect(lstatSync(script).mode & 0o111).toBeTruthy();
    env.APPIMAGE = '/home/u/Apps/ZoomDown-2.AppImage';
    keepSetUp(context);
    expect(readFileSync(script, 'utf8')).toBe(appImageScript('/home/u/Apps/ZoomDown-2.AppImage'));
  });

  it('puts the launcher\'s folder on the user\'s PATH on Windows, as an expandable string, keeping the other folders', () => {
    const calls: string[] = [];
    const context = appContext({ version: '1.0.0', appPath: 'C:\\Programs\\ZoomDown\\resources\\app', install: { kind: 'nsis', self: true }, env: { Path: 'C:\\Windows' }, home: 'C:\\Users\\u', platform: 'win32', run: (_command: string, args: string[]) => {
      calls.push(args[args.length - 1]);
      return '%USERPROFILE%\\bin;C:\\Tools';
    } });
    setCommand(context);
    const written = calls.find((script) => script.includes('SetValue'));
    expect(written).toContain('[Microsoft.Win32.RegistryValueKind]::ExpandString');
    expect(written).toContain('%USERPROFILE%\\bin;C:\\Tools;');
    expect(written).toContain('desktop');
  });
});

describe('the app\'s setup: editors and assistants', () => {
  it.runIf(POSIX_HOST)('lists what is found with its state, sets up what is ticked into the copy, and takes out what is unticked', async () => {
    const { home, context } = linuxUser();
    mkdirSync(join(home, '.vscode'));
    mkdirSync(join(home, '.claude'));
    const rows = await setupRows(context);
    const ids = rows.map((row) => row.id);
    expect(ids).toContain('editor:vscode:0');
    expect(ids).toContain('assistant:claude');
    // No installed app here: the command cannot be set up, and says why.
    expect(rows.find((row) => row.id === 'command')).toMatchObject({ state: 'unavailable', on: false });
    // At the first setup, what is found starts ticked.
    expect(rows.find((row) => row.id === 'editor:vscode:0')).toMatchObject({ state: 'none', on: true });
    const copy = filesFolder(context);
    // Each row says what its setup changes, in the words npm run setup uses before it asks.
    expect(rows.find((row) => row.id === 'editor:vscode:0')?.note).toContain(`Links ~/.vscode/extensions/zoomdown.zoomdown-markup-`);
    expect(rows.find((row) => row.id === 'editor:vscode:0')?.note).toContain('to ~/.local/share/zoomdown/editing/vscode/zoomdown-markup.');
    expect(rows.find((row) => row.id === 'assistant:claude')?.note).toContain('Links ~/.claude/skills/zoomdown-slide-design to ~/.local/share/zoomdown/editing/skills/zoomdown-slide-design.');
    expect(readFileSync(join(copy, '.zoomdown-version'), 'utf8').trim()).toBe('9.9.9');
    const { results } = await applySetup(context, rows, ['editor:vscode:0', 'assistant:claude']);
    expect(results.filter((result) => result.kind === 'error')).toEqual([]);
    // The programs the skill's checks use, as npm run setup lists them: none is on this PATH.
    const checks = results.filter((result) => result.section === 'The skill\'s checks').map((result) => result.text);
    // (Chrome is looked for in the usual places of the system running the tests, outside this PATH.)
    expect(checks.map((text) => text.split(',')[0]).slice(0, 3)).toEqual(['Missing Python 3', 'Missing the zoomdown command', 'Missing Node.js 22 or later']);
    expect(checks[1]).toContain('select The zoomdown command above');
    const skill = join(home, '.claude', 'skills', 'zoomdown-slide-design');
    expect(realpathSync(skill)).toBe(realpathSync(join(copy, 'skills', 'zoomdown-slide-design')));
    expect(readFileSync(join(home, '.claude', 'CLAUDE.md'), 'utf8')).toContain('zoomdown-slide-design: begin');
    const again = await setupRows(context);
    expect(again.find((row) => row.id === 'assistant:claude')).toMatchObject({ state: 'ours', on: true });
    expect(again.find((row) => row.id === 'editor:vscode:0')).toMatchObject({ state: 'ours', on: true });
    // Unticked, what the app set up goes.
    await applySetup(context, again, ['editor:vscode:0']);
    expect(existsSync(skill)).toBe(false);
    expect(readFileSync(join(home, '.claude', 'CLAUDE.md'), 'utf8')).not.toContain('zoomdown-slide-design: begin');
  });

  it.runIf(POSIX_HOST)('adds ZoomDown\'s tools for assistants to Codex when ticked, and takes them out when unticked', async () => {
    const { home, context } = linuxUser();
    mkdirSync(join(home, '.codex'));
    const rows = await setupRows(context);
    const row = rows.find((candidate) => candidate.id === 'tools:codex');
    expect(row).toMatchObject({ group: 'assistants', state: 'none', on: true, name: 'ZoomDown\'s tools in Codex' });
    expect(row?.note).toContain('Adds [mcp_servers.zoomdown] to ~/.codex/config.toml, between marker lines.');
    const { results } = await applySetup(context, rows, ['tools:codex']);
    expect(results.filter((result) => result.section === row?.name).map((result) => result.text)).toEqual(['added', 'Restart Codex to load them.']);
    const settings = readFileSync(join(home, '.codex', 'config.toml'), 'utf8');
    expect(settings).toContain('[mcp_servers.zoomdown]');
    expect(settings).toContain(`args = [${JSON.stringify(join(ROOT, 'bin', 'zoomdown.mjs'))}, "mcp"]`);
    const again = await setupRows(context);
    expect(again.find((candidate) => candidate.id === 'tools:codex')).toMatchObject({ state: 'ours', on: true, note: 'set up' });
    await applySetup(context, again, []);
    expect(readFileSync(join(home, '.codex', 'config.toml'), 'utf8')).not.toContain('mcp_servers.zoomdown');
  });

  it.runIf(POSIX_HOST)('leaves alone what another copy of ZoomDown set up, unless it is ticked', async () => {
    const { home, context } = linuxUser();
    mkdirSync(join(home, '.claude', 'skills'), { recursive: true });
    // A full copy's skill, linked from Claude Code's skills.
    const full = join(ROOT, 'editing', 'skills', 'zoomdown-slide-design');
    symlinkSync(full, join(home, '.claude', 'skills', 'zoomdown-slide-design'));
    const rows = await setupRows(context);
    const row = rows.find((candidate) => candidate.id === 'assistant:claude');
    expect(row).toMatchObject({ state: 'other', on: false });
    expect(row?.note).toContain(full);
    await applySetup(context, rows, []);
    expect(readlinkSync(join(home, '.claude', 'skills', 'zoomdown-slide-design'))).toBe(full);
    // Ticked, it moves over to the app's copy.
    await applySetup(context, rows, ['assistant:claude']);
    expect(realpathSync(join(home, '.claude', 'skills', 'zoomdown-slide-design'))).toBe(realpathSync(join(filesFolder(context), 'skills', 'zoomdown-slide-design')));
  });

  it.runIf(POSIX_HOST)('after an update, ticks what was chosen before, and refreshes the copy the links lead to', async () => {
    const { home, context } = linuxUser({ version: '1.0.0' });
    mkdirSync(join(home, '.vscode'));
    mkdirSync(join(home, '.claude'));
    const first = await setupRows(context);
    await applySetup(context, first, ['assistant:claude']);
    // The next version: the copy follows it at the start, before anyone is asked.
    const next = { ...context, version: '1.0.1' };
    keepSetUp(next);
    expect(readFileSync(join(filesFolder(next), '.zoomdown-version'), 'utf8').trim()).toBe('1.0.1');
    expect(existsSync(join(home, '.claude', 'skills', 'zoomdown-slide-design', 'SKILL.md'))).toBe(true);
    const rows = await setupRows(next, ['assistant:claude']);
    expect(rows.find((row) => row.id === 'assistant:claude')?.on).toBe(true);
    // VS Code was not chosen the first time: it stays unticked.
    expect(rows.find((row) => row.id === 'editor:vscode:0')?.on).toBe(false);
    refreshFiles(next);
    expect(setupDue(null, '1.0.1')).toBe(true);
    expect(setupDue({ version: '1.0.0' }, '1.0.1')).toBe(true);
    expect(setupDue({ version: '1.0.1' }, '1.0.1')).toBe(false);
  });
});
