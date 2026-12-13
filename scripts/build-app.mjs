#!/usr/bin/env node
/**
 * `npm run build:app`: the desktop app for this computer, built from this copy of ZoomDown into
 * the folder release/. It builds what the releases offer for this system and processor only:
 * the disk image on macOS, the AppImage and the .deb package on Linux, the installer and the
 * portable program on Windows. The build has no developer certificate, as the releases have none.
 * Once it succeeds, what earlier builds left in release/ goes, so that the folder holds this build only.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, ensureDependencies } from './setup.mjs';

/** The electron-builder arguments for this system and processor. */
export function builderArguments(platform = process.platform, arch = process.arch) {
  const processor = arch === 'arm64' ? 'arm64' : 'x64';
  if (platform === 'darwin') return ['--mac', `dmg:${processor}`, '--publish', 'never'];
  if (platform === 'win32') return ['--win', 'nsis', 'portable', `--${processor}`, '--publish', 'never'];
  return ['--linux', 'AppImage', 'deb', `--${processor}`, '--publish', 'never'];
}

/**
 * What electron-builder leaves in release/: the installers and programs, their blockmaps, its
 * descriptions of the build, the unpacked apps and its icon caches. Nothing else there is touched.
 */
const BUILT = [/^ZoomDown[-.].*\.(dmg|zip|AppImage|exe|blockmap)$/, /^zoomdown_.*\.(deb|blockmap)$/, /^(latest.*|builder-.*)\.ya?ml$/, /^(mac|mac-arm64|mac-universal|(linux|win)(-[\w]+)?-unpacked)$/, /^\.icon-/];

/** Whether a file, or a folder or what it directly holds, was written at `since` or later. */
function writtenSince(path, since) {
  if (statSync(path).mtimeMs >= since) return true;
  if (!statSync(path).isDirectory()) return false;
  return readdirSync(path).some((name) => statSync(join(path, name)).mtimeMs >= since);
}

/** Remove from `folder` what earlier builds left, keeping what this one wrote; the megabytes freed and the entries removed. */
export function clearEarlierBuilds(folder, since) {
  if (!existsSync(folder)) return { removed: [], megabytes: 0 };
  let bytes = 0;
  const size = (path) => (statSync(path).isDirectory() ? readdirSync(path).reduce((sum, name) => sum + size(join(path, name)), 0) : statSync(path).size);
  const removed = readdirSync(folder).filter((name) => BUILT.some((pattern) => pattern.test(name)) && !writtenSince(join(folder, name), since));
  for (const name of removed) {
    bytes += size(join(folder, name));
    rmSync(join(folder, name), { recursive: true, force: true });
  }
  return { removed, megabytes: Math.round(bytes / 1e6) };
}

/** What to do with each kind of file the build leaves, in words. */
const USE = [
  [/\.dmg$/, 'open it and drag ZoomDown to Applications'],
  [/\.AppImage$/, 'make it executable (chmod +x) and double-click it'],
  [/\.deb$/, 'install it with sudo apt install ./ followed by its name'],
  [/Setup.*\.exe$/, 'run it to install the app'],
  [/\.exe$/, 'runs without installing'],
];

function main() {
  console.log('The desktop app, from this copy of ZoomDown');
  if (!ensureDependencies()) process.exit(1);
  const started = Date.now();
  const args = builderArguments();
  console.log(`  building it (electron-builder ${args.join(' ')}); this takes a few minutes…`);
  const builder = join(ROOT, 'node_modules', 'electron-builder', 'cli.js');
  const result = spawnSync(process.execPath, [builder, ...args], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false' } });
  if (result.status !== 0) {
    console.log('\nThe build failed: see the messages above.');
    process.exit(1);
  }
  const release = join(ROOT, 'release');
  // A second of slack: a file system that keeps whole seconds rounds the times down.
  const cleared = clearEarlierBuilds(release, started - 1000);
  const made = existsSync(release) ? readdirSync(release).filter((name) => statSync(join(release, name)).isFile() && statSync(join(release, name)).mtimeMs >= started && USE.some(([pattern]) => pattern.test(name))) : [];
  console.log('\nBuilt:');
  for (const name of made) console.log(`  ${relative(ROOT, join(release, name))}: ${USE.find(([pattern]) => pattern.test(name))[1]}`);
  if (process.platform === 'darwin') {
    const app = readdirSync(release).map((name) => join(release, name, 'ZoomDown.app')).find((path) => existsSync(path) && statSync(path).mtimeMs >= started - 1000);
    if (app) console.log(`  ${relative(ROOT, app)}: the app itself, which also runs from where it is`);
  }
  if (cleared.removed.length) console.log(`\nRemoved what earlier builds left in release/ (${cleared.removed.length} files and folders, ${cleared.megabytes} MB).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
