/**
 * When a start of the app's program runs the zoomdown command instead of showing decks. The AI
 * tools' settings start the program with the command's script first and ELECTRON_RUN_AS_NODE set;
 * a launcher that drops the variable once made the app open the script as a deck.
 */
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { COMMAND_WORDS, commandArguments } from '../desktop/command.mjs';

const SCRIPT = '/Applications/ZoomDown.app/Contents/Resources/app/bin/zoomdown.mjs';
const none = () => false;

describe('commandArguments', () => {
  it('runs the command when its script comes first, with the words after it', () => {
    expect(commandArguments([SCRIPT, 'mcp'], { script: SCRIPT, exists: none })).toEqual(['mcp']);
    expect(commandArguments([SCRIPT, 'check', 'slides.zd', '--shots', 'out'], { script: SCRIPT, exists: none })).toEqual(['check', 'slides.zd', '--shots', 'out']);
    expect(commandArguments([SCRIPT], { script: SCRIPT, exists: none })).toEqual([]);
  });

  it('finds the script by a relative path, and in any case on Windows', () => {
    expect(commandArguments(['bin/zoomdown.mjs', 'mcp'], { script: SCRIPT, cwd: '/Applications/ZoomDown.app/Contents/Resources/app', exists: none })).toEqual(['mcp']);
    const windows = 'C:\\Users\\me\\AppData\\Local\\Programs\\ZoomDown\\resources\\app\\bin\\zoomdown.mjs';
    expect(commandArguments([windows.toLowerCase(), 'mcp'], { script: windows, exists: none, platform: 'win32', cwd: 'C:\\' })).toEqual(['mcp']);
  });

  it('finds the script through a link', () => {
    const folder = mkdtempSync(join(tmpdir(), 'zoomdown-command-'));
    try {
      mkdirSync(join(folder, 'bin'));
      writeFileSync(join(folder, 'bin', 'zoomdown.mjs'), '');
      symlinkSync(join(folder, 'bin', 'zoomdown.mjs'), join(folder, 'link.mjs'));
      expect(commandArguments([join(folder, 'link.mjs'), 'mcp'], { script: join(folder, 'bin', 'zoomdown.mjs') })).toEqual(['mcp']);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("runs the command when one of its words comes first, unless a file of that name is in the folder", () => {
    expect(commandArguments(['mcp'], { script: SCRIPT, exists: none })).toEqual(['mcp']);
    expect(commandArguments(['open', 'slides.zd'], { script: SCRIPT, exists: none })).toEqual(['open', 'slides.zd']);
    expect(commandArguments(['open', 'slides.zd'], { script: SCRIPT, exists: () => true })).toBeNull();
    expect([...COMMAND_WORDS]).toContain('mcp');
  });

  it("leaves the command to a process of its own when the app's process imports the script", () => {
    const script = join(__dirname, '..', 'bin', 'zoomdown.mjs');
    const run = (preload: string[]) => spawnSync(process.execPath, [...preload, script, 'help'], { encoding: 'utf8', timeout: 30000 });
    // Run as a program, the script answers help with its usage.
    const program = run([]);
    expect(program.stdout + program.stderr).toMatch(/zoomdown/i);
    // In the app's process (Electron's main process, process.type 'browser') it only lends its functions.
    const asApp = run(['--import', "data:text/javascript,process.type='browser'"]);
    expect(asApp.status).toBe(0);
    expect(asApp.stdout + asApp.stderr).toBe('');
  });

  it('shows decks otherwise', () => {
    expect(commandArguments([], { script: SCRIPT, exists: none })).toBeNull();
    expect(commandArguments(['/Users/me/talk/slides.zd'], { script: SCRIPT, exists: none })).toBeNull();
    expect(commandArguments(['--port', '9000', 'slides.zd'], { script: SCRIPT, exists: none })).toBeNull();
    expect(commandArguments(['/Users/me/tools/zoomdown.mjs'], { script: SCRIPT, exists: none })).toBeNull();
  });
});
