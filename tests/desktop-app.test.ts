import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { appPlaces, findApp, launchCommand } from '../bin/desktop-app.mjs';
import { previewOf } from '../bin/zoomdown.mjs';
import { buildArguments, installedApp, installPlan, planLines, setupApp, sourceFingerprint } from '../scripts/app-install.mjs';

/** A path or a line with paths, with the separators of macOS and Linux (for a Windows host). */
const slash = (text: string) => text.replaceAll('\\', '/');

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});
function folder() {
  const dir = mkdtempSync(join(tmpdir(), 'zoomdown-app-'));
  made.push(dir);
  return dir;
}

describe('the installed app, as zoomdown open finds it', () => {
  it('is looked for where the installers put it', () => {
    expect(appPlaces({ platform: 'darwin', home: '/Users/ada', env: {} })).toEqual(['/Applications/ZoomDown.app', '/Users/ada/Applications/ZoomDown.app']);
    expect(appPlaces({ platform: 'win32', home: 'C:\\Users\\ada', env: { LOCALAPPDATA: 'C:\\Users\\ada\\AppData\\Local', ProgramFiles: 'C:\\Program Files' } }))
      .toEqual(['C:\\Users\\ada\\AppData\\Local\\Programs\\ZoomDown\\ZoomDown.exe', 'C:\\Program Files\\ZoomDown\\ZoomDown.exe']);
    expect(appPlaces({ platform: 'linux', home: '/home/ada', env: {} })).toEqual(['/opt/ZoomDown/zoomdown', '/home/ada/Applications/ZoomDown.AppImage']);
  });

  it('is the first place that exists, or none', () => {
    const exists = (path: string) => path === '/Users/ada/Applications/ZoomDown.app';
    expect(findApp({ platform: 'darwin', home: '/Users/ada', env: {}, versions: {}, exists })).toEqual({ path: '/Users/ada/Applications/ZoomDown.app', own: false });
    expect(findApp({ platform: 'linux', home: '/home/ada', env: {}, versions: {}, exists: () => false })).toBeNull();
  });

  it('is the app that runs the command, when the command is the app\'s', () => {
    const own = { versions: { electron: '45.0.0' }, exists: () => false };
    expect(findApp({ ...own, platform: 'darwin', env: { ELECTRON_RUN_AS_NODE: '1' }, execPath: '/Volumes/Talk/ZoomDown.app/Contents/MacOS/ZoomDown' })).toEqual({ path: '/Volumes/Talk/ZoomDown.app', own: true });
    expect(findApp({ ...own, platform: 'linux', env: { ELECTRON_RUN_AS_NODE: '1', APPIMAGE: '/home/ada/ZoomDown-0.9.30.AppImage' }, execPath: '/tmp/.mount_Zoom/zoomdown' })).toEqual({ path: '/home/ada/ZoomDown-0.9.30.AppImage', own: true });
    expect(findApp({ ...own, platform: 'win32', env: { ELECTRON_RUN_AS_NODE: '1' }, execPath: 'D:\\ZoomDown\\ZoomDown.exe' })).toEqual({ path: 'D:\\ZoomDown\\ZoomDown.exe', own: true });
    // Node.js itself, with the variable set by chance, is no app.
    expect(findApp({ ...own, versions: {}, platform: 'linux', env: { ELECTRON_RUN_AS_NODE: '1' }, execPath: '/usr/bin/node' })).toBeNull();
  });

  it('is started through open on macOS, as a second copy that hands the deck over', () => {
    expect(launchCommand('/Applications/ZoomDown.app', ['/d/slides.zd', '--editor', 'code'], 'darwin'))
      .toEqual({ command: 'open', args: ['-n', '-a', '/Applications/ZoomDown.app', '--args', '/d/slides.zd', '--editor', 'code'] });
    expect(launchCommand('/opt/ZoomDown/zoomdown', ['/d/slides.zd'], 'linux')).toEqual({ command: '/opt/ZoomDown/zoomdown', args: ['/d/slides.zd'] });
  });

  it('shows the deck once a preview of it registers after the start', async () => {
    const entry = (deck: string, started: number) => ({ port: 8765, pid: 1, roots: ['/d'], deck, editor: null, started });
    let calls = 0;
    const list = () => (++calls < 3 ? [entry('/d/slides.zd', 100)] : [entry('/d/slides.zd', 100), entry('/d/slides.zd', 2000)]);
    expect(await previewOf('/d/slides.zd', 1000, { list, interval: 1, timeout: 1000 })).toMatchObject({ started: 2000 });
    expect(await previewOf('/d/other.zd', 1000, { list: () => [entry('/d/slides.zd', 2000)], interval: 1, timeout: 20 })).toBeNull();
  });
});

describe('the app step of npm run setup', () => {
  it('installs where the system looks, with apt where there is apt', () => {
    expect(installPlan({ platform: 'darwin', home: '/Users/ada', env: {}, writable: () => true })).toEqual({ kind: 'mac', target: '/Applications/ZoomDown.app' });
    expect(installPlan({ platform: 'darwin', home: '/Users/ada', env: {}, writable: () => false })).toEqual({ kind: 'mac', target: '/Users/ada/Applications/ZoomDown.app' });
    expect(installPlan({ platform: 'win32', home: 'C:\\Users\\ada', env: { LOCALAPPDATA: 'C:\\L' } })).toEqual({ kind: 'nsis', target: 'C:\\L\\Programs\\ZoomDown\\ZoomDown.exe' });
    expect(installPlan({ platform: 'linux', home: '/home/ada', env: {}, exists: (path) => path === '/usr/bin/apt-get', uid: 1000 })).toEqual({ kind: 'deb', target: '/opt/ZoomDown/zoomdown', sudo: true });
    expect(installPlan({ platform: 'linux', home: '/root', env: {}, exists: () => true, uid: 0 })).toMatchObject({ kind: 'deb', sudo: false });
    expect(installPlan({ platform: 'linux', home: '/home/ada', env: {}, exists: () => false })).toEqual({ kind: 'appimage', target: '/home/ada/Applications/ZoomDown.AppImage' });
  });

  it('builds for this processor and marks the build with the fingerprint', () => {
    expect(buildArguments('mac', 'abc', 'arm64')).toEqual(['--mac', 'dir', '--arm64', '--publish', 'never', '-c.extraMetadata.zoomdownSource=abc']);
    expect(buildArguments('nsis', 'abc', 'x64').slice(0, 3)).toEqual(['--win', 'nsis', '--x64']);
    expect(buildArguments('deb', 'abc', 'x64').slice(0, 2)).toEqual(['--linux', 'deb']);
  });

  it('says what it would do before it asks', () => {
    const [build, after] = planLines({ kind: 'mac', target: '/Applications/ZoomDown.app' }, { version: '0.9.30', source: null }, '/Users/ada');
    expect(build).toBe('Builds the desktop app from this copy (electron-builder, a few minutes) and installs it as /Applications/ZoomDown.app; the ZoomDown app there now (0.9.30) goes to the Trash.');
    expect(after).toContain('npm run setup:app -- --remove undoes it');
    expect(planLines({ kind: 'deb', target: '/opt/ZoomDown/zoomdown', sudo: true }, null, '/home/ada')[0]).toContain('with apt (sudo asks for your password): /opt/ZoomDown/zoomdown.');
  });

  it('fingerprints the files the app is made of, and nothing beside them', () => {
    const root = folder();
    mkdirSync(join(root, 'src'));
    writeFileSync(join(root, 'src', 'a.ts'), 'one');
    writeFileSync(join(root, 'package.json'), '{}');
    const first = sourceFingerprint(root);
    writeFileSync(join(root, 'src', '.DS_Store'), 'x');
    writeFileSync(join(root, 'src', 'a.ts.map'), 'x');
    writeFileSync(join(root, 'notes.txt'), 'x');
    expect(sourceFingerprint(root)).toBe(first);
    writeFileSync(join(root, 'src', 'a.ts'), 'two');
    expect(sourceFingerprint(root)).not.toBe(first);
  });

  it('reads the version and fingerprint of an installed app', () => {
    const dir = folder();
    const bundle = join(dir, 'ZoomDown.app');
    mkdirSync(join(bundle, 'Contents', 'Resources', 'app'), { recursive: true });
    writeFileSync(join(bundle, 'Contents', 'Resources', 'app', 'package.json'), JSON.stringify({ version: '0.9.31', zoomdownSource: 'abc' }));
    expect(installedApp(bundle, 'mac')).toEqual({ version: '0.9.31', source: 'abc' });
    expect(installedApp(join(dir, 'none.app'), 'mac')).toBeNull();
  });

  it('leaves an app built from this copy as it is, asks before building, and removes only its own', async () => {
    const root = folder();
    writeFileSync(join(root, 'package.json'), '{"version":"0.9.31"}');
    const home = folder();
    const target = join(home, 'Applications', 'ZoomDown.AppImage');
    const plan = { kind: 'appimage' as const, target };
    const lines: string[] = [];
    const log = (line: string) => lines.push(slash(line));
    expect(await setupApp({ root, plan, home, list: true, log })).toBe(true);
    expect(lines.pop()).toBe('ZoomDown app: not installed');

    // Declined: nothing is built.
    const asked: string[] = [];
    let prepared = false;
    expect(await setupApp({ root, plan, home, log, confirm: async (question) => { asked.push(question); return false; }, prepare: () => { prepared = true; return true; } })).toBe(true);
    expect(asked).toEqual(['Build and install the app?']);
    expect(lines.slice(-1)).toEqual(['  left as it is']);
    expect(prepared).toBe(false);

    // Built from this copy as it is: no question, no build.
    mkdirSync(join(home, 'Applications'));
    writeFileSync(target, 'app');
    writeFileSync(join(home, 'Applications', '.ZoomDown.AppImage.json'), JSON.stringify({ version: '0.9.31', zoomdownSource: sourceFingerprint(root) }));
    expect(await setupApp({ root, plan, home, log, confirm: async () => { throw new Error('asked'); } })).toBe(true);
    expect(lines.pop()).toBe('  the app is built from this copy as it is: ~/Applications/ZoomDown.AppImage');

    // An app from a release stays; one this setup installed goes.
    writeFileSync(join(home, 'Applications', '.ZoomDown.AppImage.json'), JSON.stringify({ version: '0.9.30' }));
    expect(await setupApp({ root, plan, home, log, remove: true })).toBe(true);
    expect(lines.pop()).toContain('left ~/Applications/ZoomDown.AppImage in place: it comes from a release');
    writeFileSync(join(home, 'Applications', '.ZoomDown.AppImage.json'), JSON.stringify({ version: '0.9.31', zoomdownSource: 'old' }));
    expect(await setupApp({ root, plan, home, log, remove: true })).toBe(true);
    expect(lines.pop()).toBe('  removed the app: ~/Applications/ZoomDown.AppImage');
    expect(installedApp(target, 'appimage')).toBeNull();
  });
});
