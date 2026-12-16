import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, posix, win32 } from 'node:path';
import { TOML_BEGIN, TOML_END, addTools, claudeAdd, claudePlaces, removeTools, tomlBody, toolTargets, toolsCommand, toolsPlan, toolsState } from '../editing/skills/tools.mjs';
import { setupTools } from '../editing/skills/install.mjs';
import { appSocket } from '../bin/app-socket.mjs';
import { allowedCommand, allowedUrl, pictureSize } from '../desktop/assistant.mjs';

// The setup that adds ZoomDown's tools for assistants (zoomdown mcp) to Claude Code, Codex and the
// ChatGPT app, and the Claude app; and how the tools reach the desktop app.

let home = '';
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'zoomdown-tools-'));
});
afterEach(() => rmSync(home, { recursive: true, force: true }));

const command = toolsCommand({ execPath: '/usr/local/bin/node', script: '/z/bin/zoomdown.mjs', electron: false });
const target = (key: string) => toolTargets({ env: {}, home, platform: 'darwin', exists: (path: string) => existsSync(path), chatgpt: false }).find((item) => item.key === key)!;

describe('the command the assistants start', () => {
  it('is Node.js with ZoomDown and mcp, or the desktop app run as Node.js', () => {
    expect(command).toEqual({ command: '/usr/local/bin/node', args: ['/z/bin/zoomdown.mjs', 'mcp'] });
    expect(toolsCommand({ execPath: '/Applications/ZoomDown.app/Contents/MacOS/ZoomDown', script: '/a/zoomdown.mjs', electron: true }).env).toEqual({ ELECTRON_RUN_AS_NODE: '1' });
    expect(tomlBody(command)).toBe('[mcp_servers.zoomdown]\ncommand = "/usr/local/bin/node"\nargs = ["/z/bin/zoomdown.mjs", "mcp"]\ntool_timeout_sec = 120');
    expect(claudeAdd(command)).toEqual(['mcp', 'add', '--scope', 'user', 'zoomdown', '--', '/usr/local/bin/node', '/z/bin/zoomdown.mjs', 'mcp']);
    // The name before --env, which would take it as a variable.
    expect(claudeAdd({ command: '/A/ZoomDown', args: ['/A/zoomdown.mjs', 'mcp'], env: { ELECTRON_RUN_AS_NODE: '1' } })).toEqual(['mcp', 'add', '--scope', 'user', 'zoomdown', '--env', 'ELECTRON_RUN_AS_NODE=1', '--', '/A/ZoomDown', '/A/zoomdown.mjs', 'mcp']);
  });

  it('goes to Claude Code, to Codex and the ChatGPT app, and to the Claude app, where each keeps its settings', () => {
    mkdirSync(join(home, '.claude'));
    const mac = toolTargets({ env: {}, home, platform: 'darwin', exists: (path: string) => existsSync(path), chatgpt: true });
    expect(mac.map((item) => [item.key, item.name, item.installed])).toEqual([['claude', 'Claude Code', true], ['codex', 'Codex and the ChatGPT app', true], ['claude-app', 'the Claude app', false]]);
    // Each system's own separators, whatever system runs the tests.
    expect(mac[2].file).toBe(posix.join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json'));
    const windows = toolTargets({ env: { APPDATA: 'C:\\Users\\a\\AppData\\Roaming' }, home, platform: 'win32', exists: () => false });
    expect(windows[2].file).toBe(win32.join('C:\\Users\\a\\AppData\\Roaming', 'Claude', 'claude_desktop_config.json'));
    expect(windows[1].name).toBe('Codex');
    expect(toolTargets({ env: { CODEX_HOME: '/c' }, home, exists: () => false })[1].file).toBe(join('/c', 'config.toml'));
  });
});

describe('Codex and the ChatGPT app', () => {
  it('get the tools between marker lines in their settings, which keep the rest', () => {
    const codex = target('codex');
    mkdirSync(join(home, '.codex'));
    writeFileSync(codex.file, 'model = "gpt-5"\n\n[mcp_servers.other]\ncommand = "x"\n');
    expect(toolsState(codex, command)).toBe('none');
    expect(addTools(codex, command)).toEqual({ done: 'added' });
    const text = readFileSync(codex.file, 'utf8');
    expect(text).toContain('model = "gpt-5"');
    expect(text).toContain(`${TOML_BEGIN}\n${tomlBody(command)}\n${TOML_END}`);
    expect(toolsState(codex, command)).toBe('ours');
    expect(addTools(codex, command)).toEqual({ done: 'kept' });
    // Another copy of ZoomDown: its paths are replaced by this one's.
    const other = toolsCommand({ execPath: '/opt/node', script: '/elsewhere/bin/zoomdown.mjs', electron: false });
    expect(toolsState(codex, other)).toBe('outdated');
    expect(addTools(codex, other)).toEqual({ done: 'updated' });
    expect(readFileSync(codex.file, 'utf8')).toContain('/elsewhere/bin/zoomdown.mjs');
    expect(removeTools(codex)).toBe('removed');
    expect(readFileSync(codex.file, 'utf8')).toBe('model = "gpt-5"\n\n[mcp_servers.other]\ncommand = "x"\n');
    expect(removeTools(codex)).toBe('absent');
  });

  it('keep a zoomdown server of their own', () => {
    const codex = target('codex');
    mkdirSync(join(home, '.codex'));
    writeFileSync(codex.file, '[mcp_servers.zoomdown]\ncommand = "mine"\n');
    expect(toolsState(codex, command)).toBe('other');
    expect(addTools(codex, command).left).toMatch(/of its own/);
    expect(removeTools(codex)).toBe('absent');
    expect(readFileSync(codex.file, 'utf8')).toBe('[mcp_servers.zoomdown]\ncommand = "mine"\n');
  });
});

describe('the Claude app', () => {
  it('gets the tools among its servers, keeping its other settings and servers', () => {
    const app = target('claude-app');
    mkdirSync(join(home, 'Library', 'Application Support', 'Claude'), { recursive: true });
    writeFileSync(app.file, JSON.stringify({ mcpServers: { files: { command: 'npx', args: ['files'] } }, theme: 'dark' }));
    expect(addTools(app, command)).toEqual({ done: 'added' });
    const settings = JSON.parse(readFileSync(app.file, 'utf8'));
    expect(settings.theme).toBe('dark');
    expect(settings.mcpServers.files).toEqual({ command: 'npx', args: ['files'] });
    expect(settings.mcpServers.zoomdown).toEqual({ command: '/usr/local/bin/node', args: ['/z/bin/zoomdown.mjs', 'mcp'] });
    expect(toolsState(app, command)).toBe('ours');
    expect(removeTools(app)).toBe('removed');
    expect(JSON.parse(readFileSync(app.file, 'utf8')).mcpServers).toEqual({ files: { command: 'npx', args: ['files'] } });
  });

  it('makes its settings file when there is none, and leaves one that is not valid', () => {
    const app = target('claude-app');
    expect(addTools(app, command)).toEqual({ done: 'added' });
    expect(JSON.parse(readFileSync(app.file, 'utf8')).mcpServers.zoomdown.args[1]).toBe('mcp');
    writeFileSync(app.file, '{ not json');
    expect(toolsState(app, command)).toBe('unreadable');
    expect(addTools(app, command).left).toMatch(/not valid/);
    expect(readFileSync(app.file, 'utf8')).toBe('{ not json');
  });
});

describe('Claude Code', () => {
  /** A claude command on the PATH that runs nothing: the calls are recorded instead. */
  const fakeClaude = () => {
    const bin = join(home, 'bin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'claude'), '#!/bin/sh\n');
    chmodSync(join(bin, 'claude'), 0o755);
    const calls: string[][] = [];
    return { env: { PATH: bin }, calls, run: (file: string, args: string[]) => void calls.push([file, ...args]) };
  };

  it('gets the tools through its own claude mcp command', () => {
    const claude = target('claude');
    const fake = fakeClaude();
    expect(addTools(claude, command, fake)).toEqual({ done: 'added' });
    expect(fake.calls).toEqual([[join(home, 'bin', 'claude'), ...claudeAdd(command)]]);
  });

  it('is updated, or has them removed, only when they are ZoomDown\'s', () => {
    const claude = target('claude');
    const fake = fakeClaude();
    writeFileSync(claude.file, JSON.stringify({ mcpServers: { zoomdown: { command: '/old/node', args: ['/old/bin/zoomdown.mjs', 'mcp'] } } }));
    expect(addTools(claude, command, fake)).toEqual({ done: 'updated' });
    expect(fake.calls.map((call) => call.slice(1, 3))).toEqual([['mcp', 'remove'], ['mcp', 'add']]);
    expect(removeTools(claude, fake)).toBe('removed');
    writeFileSync(claude.file, JSON.stringify({ mcpServers: { zoomdown: { command: 'other-tool' } } }));
    expect(removeTools(claude, fake)).toBe('left');
    expect(addTools(claude, command, fake).left).toMatch(/of its own/);
  });

  it('finds the claude command where its installers put it, and runs it with its folder on the PATH', () => {
    const claude = target('claude');
    const fake = fakeClaude();
    const calls: { file: string; path: string }[] = [];
    const run = (file: string, _args: string[], options?: Record<string, unknown>) => void calls.push({ file, path: (options?.env as Record<string, string>).PATH });
    const place = join(home, 'bin', 'claude');
    expect(addTools(claude, command, { env: { PATH: '/usr/bin' }, run, places: [join(home, 'nowhere', 'claude'), place] })).toEqual({ done: 'added' });
    expect(calls).toEqual([{ file: place, path: `${join(home, 'bin')}${delimiter}/usr/bin` }]);
    expect(fake.calls).toEqual([]);
    expect(claudePlaces({ home: '/Users/u', env: {}, platform: 'darwin' })[0]).toBe('/Users/u/.local/bin/claude');
  });

  it('says what to run when the claude command is missing or fails', () => {
    const words = 'claude mcp add --scope user zoomdown -- /usr/local/bin/node /z/bin/zoomdown.mjs mcp';
    expect(addTools(target('claude'), command, { env: { PATH: '' }, places: [] }).left).toBe(`The claude command was not found. Run this in a terminal: ${words}`);
    const fake = fakeClaude();
    const fail = () => { throw new Error('env: node: No such file or directory\nmore'); };
    expect(addTools(target('claude'), command, { env: fake.env, run: fail, places: [] }).left).toMatch(/did not add them \(env: node: No such file or directory\)\. Run this in a terminal: claude mcp add/);
  });
});

describe('the ai part of npm run setup', () => {
  it('describes the change and asks before adding the tools to each assistant found, and lists and removes them', async () => {
    mkdirSync(join(home, '.codex'));
    mkdirSync(join(home, 'Library', 'Application Support', 'Claude'), { recursive: true });
    const targets = toolTargets({ env: {}, home, platform: 'darwin', exists: (path: string) => existsSync(path), chatgpt: true });
    const lines: string[] = [];
    const asked: string[] = [];
    const log = (line: string) => void lines.push(line);
    const given = await setupTools({ env: {}, home, command, targets, log, color: false, confirm: async (question: string) => { asked.push(question); return !/Claude app/.test(question); } });
    expect(asked).toEqual(["Add ZoomDown's tools to Codex and the ChatGPT app?", "Add ZoomDown's tools to the Claude app?"]);
    expect(given).toEqual(['Codex and the ChatGPT app']);
    expect(lines.join('\n')).toMatch(/Gives Codex and the ChatGPT app ZoomDown's tools/);
    expect(lines.join('\n')).toMatch(/Restart it to load them/);
    expect(existsSync(targets[2].file)).toBe(false);
    // Asked again, only what still lacks them comes up.
    asked.length = 0;
    await setupTools({ env: {}, home, command, targets, log, color: false, confirm: async (question: string) => { asked.push(question); return false; } });
    expect(asked).toEqual(["Add ZoomDown's tools to the Claude app?"]);
    lines.length = 0;
    await setupTools({ env: {}, home, command, targets, log, color: false, list: true });
    expect(lines).toEqual(["ZoomDown's tools for assistants (zoomdown mcp)", "  Codex and the ChatGPT app: has ZoomDown's tools", '  the Claude app: no tools']);
    lines.length = 0;
    await setupTools({ env: {}, home, command, targets, log, color: false, remove: true });
    expect(lines[1]).toBe('  Codex and the ChatGPT app: tools removed');
    expect(readFileSync(targets[1].file, 'utf8')).toBe('');
    expect(toolsPlan(targets[2], command, home)[1]).toBe('Adds "zoomdown" to "mcpServers" in ~/Library/Application Support/Claude/claude_desktop_config.json.');
  });
});

describe('the desktop app lends its windows', () => {
  it('at a socket of the user\'s own, which both ends find the same way', () => {
    expect(appSocket({ platform: 'darwin', home: '/Users/ada', env: {} })).toBe('/Users/ada/Library/Caches/ZoomDown/app.sock');
    expect(appSocket({ platform: 'linux', home: '/home/ada', env: { XDG_RUNTIME_DIR: '/run/user/1000' } })).toBe('/run/user/1000/app.sock');
    expect(appSocket({ platform: 'linux', home: '/home/ada', env: {} })).toBe('/home/ada/.cache/zoomdown/app.sock');
    expect(appSocket({ platform: 'win32', user: 'Ada Lovelace' })).toBe('\\\\.\\pipe\\zoomdown-app-Ada_Lovelace');
    // A path too long for a socket goes to the temporary folder.
    expect(appSocket({ platform: 'darwin', home: `/Users/${'a'.repeat(90)}`, env: {}, uid: 501 })).toMatch(/zoomdown-app-501\.sock$/);
  });

  it('that make pictures of the size the DevTools protocol would, when the window captures them itself (Linux)', () => {
    // The slide area at 1024 pixels of 1600, the emulated screen at its own scale.
    expect(pictureSize({ clip: { x: 0, y: 0, width: 1600, height: 900, scale: 0.64 } }, { width: 1600, height: 900, deviceScaleFactor: 1 })).toMatchObject({ width: 1024, height: 576 });
    // A crop drawn at twice the pixels, to read small text.
    expect(pictureSize({ clip: { x: 400, y: 225, width: 400, height: 225, scale: 1 } }, { width: 1600, height: 900, deviceScaleFactor: 2 })).toMatchObject({ width: 800, height: 450 });
    // No clip: the whole emulated screen, as a sheet of pictures takes it.
    expect(pictureSize({}, { width: 1568, height: 980, deviceScaleFactor: 1 })).toMatchObject({ clip: { x: 0, y: 0, width: 1568, height: 980 }, width: 1568, height: 980 });
  });

  it('that load only this computer\'s pages and run only page commands', () => {
    expect(allowedUrl('about:blank')).toBe(true);
    expect(allowedUrl('http://127.0.0.1:5173/?deck=x')).toBe(true);
    expect(allowedUrl('http://localhost:8000/')).toBe(true);
    expect(allowedUrl('https://example.com/')).toBe(false);
    expect(allowedUrl('http://127.0.0.1.example.com/')).toBe(false);
    expect(allowedUrl('file:///etc/passwd')).toBe(false);
    expect(allowedCommand('Page.captureScreenshot')).toBe(true);
    expect(allowedCommand('Page.navigate', { url: 'http://127.0.0.1:1/' })).toBe(true);
    expect(allowedCommand('Page.navigate', { url: 'https://example.com/' })).toBe(false);
    expect(allowedCommand('Target.createTarget', { url: 'about:blank' })).toBe(false);
    expect(allowedCommand('Browser.close')).toBe(false);
  });
});
