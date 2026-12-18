/**
 * The app part of the setup (`npm run setup -- --only app`, the last part of `npm run setup`): the desktop
 * app, built from this copy of ZoomDown and installed where the system and the zoomdown command
 * look for it (bin/desktop-app.mjs), and then the app's zoomdown command, linked as the app's
 * own setup links it (desktop/setup.mjs):
 *
 *   macOS    /Applications/ZoomDown.app (~/Applications when /Applications can't be written);
 *            the app there before goes to the Trash
 *   Windows  its installer, run without questions, for this user
 *   Linux    the .deb package, through apt (sudo asks for your password); without apt, the
 *            AppImage, as ~/Applications/ZoomDown.AppImage
 *
 * The build records the fingerprint of the files it was made from (`zoomdownSource` in the app's
 * package.json), so that the setup, run again, builds the app only when this copy changed.
 * `--remove` takes out an app that this setup installed, never one installed from a release.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { accessSync, chmodSync, constants, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, posix, relative, win32 } from 'node:path';
import { doneText, onPath, short, todoText } from '../editing/files.mjs';
import { appPlaces } from '../bin/desktop-app.mjs';
import { appContext, commandPlan, commandState, setCommand } from '../desktop/setup.mjs';

/** The macOS program that registers an app's file types with Launch Services. */
const LSREGISTER = '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister';

/** What electron-builder puts in the app (package.json's build.files), which the fingerprint covers. */
export const PACKED = ['desktop', 'bin', 'editing', 'src', 'index.html', 'pad.html', 'remote.html', 'tsconfig.json', 'package.json', 'package-lock.json'];

/**
 * A fingerprint of the files the app is built from. Hidden files, source maps, Python caches and
 * the skill's zip (made from the skill's folder, which counts) are left out.
 */
export function sourceFingerprint(root) {
  const hash = createHash('sha256');
  const visit = (path) => {
    if (!existsSync(path)) return;
    const name = basename(path);
    if (name.startsWith('.') || name === '__pycache__' || name === 'node_modules' || /\.(map|pyc|zip)$/.test(name)) return;
    if (statSync(path).isDirectory()) {
      for (const entry of readdirSync(path).sort()) visit(join(path, entry));
      return;
    }
    hash.update(relative(root, path).split('\\').join('/'));
    hash.update('\0');
    hash.update(readFileSync(path));
    hash.update('\0');
  };
  for (const entry of PACKED) visit(join(root, entry));
  return hash.digest('hex').slice(0, 16);
}

/** Where the setup installs the app on `platform`, and how. */
export function installPlan({ platform = process.platform, env = process.env, home = homedir(), exists = existsSync, writable = canWrite, uid = process.getuid?.() ?? null } = {}) {
  const [first, second] = appPlaces({ platform, env, home });
  if (platform === 'darwin') return { kind: 'mac', target: writable('/Applications') ? first : second };
  if (platform === 'win32') return { kind: 'nsis', target: first };
  if (exists('/usr/bin/apt-get')) return { kind: 'deb', target: first, sudo: uid !== 0 };
  return { kind: 'appimage', target: second };
}

function canWrite(path) {
  try {
    accessSync(path, constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/** The side file that holds an AppImage's fingerprint, which the AppImage itself can't show. */
const sideFile = (target) => join(dirname(target), `.${basename(target)}.json`);

/** The version and fingerprint of the app at `target` (`kind` as installPlan says); null when there is no app. */
export function installedApp(target, kind) {
  if (!existsSync(target)) return null;
  const file = kind === 'mac' ? join(target, 'Contents', 'Resources', 'app', 'package.json')
    : kind === 'appimage' ? sideFile(target)
      : join(dirname(target), 'resources', 'app', 'package.json');
  try {
    const info = JSON.parse(readFileSync(file, 'utf8'));
    return { version: info.version ?? null, source: info.zoomdownSource ?? null };
  } catch {
    return { version: null, source: null };
  }
}

/** The electron-builder arguments that build the app for `kind` on this processor. */
export function buildArguments(kind, fingerprint, arch = process.arch) {
  const processor = `--${arch === 'arm64' ? 'arm64' : 'x64'}`;
  const target = { mac: ['--mac', 'dir'], nsis: ['--win', 'nsis'], deb: ['--linux', 'deb'], appimage: ['--linux', 'AppImage'] }[kind];
  return [...target, processor, '--publish', 'never', `-c.extraMetadata.zoomdownSource=${fingerprint}`];
}

/** What the setup would do, in words, before it asks. */
export function planLines(plan, installed, home = homedir()) {
  const where = short(plan.target, home);
  const now = installed ? ` the ZoomDown app there now${installed.version ? ` (${installed.version}${installed.source ? ', built from a copy of ZoomDown' : ''})` : ''}` : '';
  const how = {
    mac: `installs it as ${where}${now ? `; ${now.trim()} goes to the Trash` : ''}.`,
    nsis: `runs its installer for this user, without questions: ${where}${now ? `, replacing${now}` : ''}.`,
    deb: `installs its .deb package with apt${plan.sudo ? ' (sudo asks for your password)' : ''}: ${where}${now ? `, replacing${now}` : ''}.`,
    appimage: `puts the AppImage at ${where}${now ? `, replacing${now}` : ''}.`,
  }[plan.kind];
  return [
    `Builds the desktop app from this copy (electron-builder, a few minutes) and ${how}`,
    'Your editors\' Preview then shows decks in the app. npm run setup -- --only app --remove undoes it.',
  ];
}

/** Whether ZoomDown runs now (Windows and macOS). */
function appRunning(platform) {
  if (platform === 'win32') {
    const found = spawnSync('tasklist', ['/fi', 'imagename eq ZoomDown.exe', '/nh'], { encoding: 'utf8' });
    return /ZoomDown\.exe/i.test(found.stdout ?? '');
  }
  if (platform === 'darwin') return spawnSync('pgrep', ['-x', 'ZoomDown']).status === 0;
  return spawnSync('pgrep', ['-x', 'zoomdown']).status === 0;
}

/** Put `path` in the Trash (macOS), where Finder would: on its own volume. Returns an error message or null. */
function trash(path) {
  const script = 'function run(argv) { ObjC.import("Foundation"); const error = Ref(); const ok = $.NSFileManager.defaultManager.trashItemAtURLResultingItemURLError($.NSURL.fileURLWithPath(argv[0]), null, error); return ok ? "" : ObjC.unwrap(error[0].localizedDescription); }';
  const done = spawnSync('osascript', ['-l', 'JavaScript', '-e', script, path], { encoding: 'utf8' });
  const said = `${done.stdout ?? ''}${done.stderr ?? ''}`.trim();
  return done.status === 0 && !existsSync(path) ? null : said || `osascript failed with status ${done.status}`;
}

/** Run a program with its output shown; returns its exit status. */
function run(command, args, options = {}) {
  return spawnSync(command, args, { stdio: 'inherit', ...options }).status ?? 1;
}

/** What this build wrote in release/ for `kind`: the app (macOS) or the installer, package or AppImage. */
function builtProduct(release, kind, since) {
  if (!existsSync(release)) return null;
  const fresh = (name) => statSync(join(release, name)).mtimeMs >= since;
  const names = readdirSync(release).filter(fresh);
  if (kind === 'mac') {
    const folder = names.find((name) => /^mac/.test(name) && existsSync(join(release, name, 'ZoomDown.app')));
    return folder ? { path: join(release, folder, 'ZoomDown.app'), remove: join(release, folder) } : null;
  }
  const pattern = { nsis: /Setup.*\.exe$/, deb: /\.deb$/, appimage: /\.AppImage$/ }[kind];
  const name = names.find((candidate) => pattern.test(candidate));
  return name ? { path: join(release, name), remove: join(release, name) } : null;
}

/**
 * The app step: build and install the app (or with `list`, say what is installed; with `remove`,
 * take out an app this setup installed). With `confirm`, the step is described first and done only
 * when `confirm(question)` resolves true. `prepare` installs the dependencies (false when it failed).
 * Returns false when something failed.
 */
export async function setupApp({ root, list = false, remove = false, confirm = null, prepare = () => true, log = console.log, color = false, platform = process.platform, home = homedir(), plan = installPlan({ platform, home }) } = {}) {
  const installed = installedApp(plan.target, plan.kind);
  const where = short(plan.target, home);
  if (list) {
    const fingerprint = sourceFingerprint(root);
    log(!installed ? 'ZoomDown app: not installed'
      : `ZoomDown app: ${where}${installed.version ? `, ${installed.version}` : ''}, ${installed.source === fingerprint ? doneText('built from this copy as it is', color) : installed.source ? 'built from a copy of ZoomDown (npm run setup -- --only app builds it again)' : 'from a release'}`);
    return true;
  }
  if (remove) {
    if (!installed) {
      log('  no app to remove');
      return true;
    }
    if (!installed.source) {
      log(`  left ${where} in place: it comes from a release, not from this setup`);
      return true;
    }
    let status = 0;
    if (plan.kind === 'mac') {
      const failed = trash(plan.target);
      if (failed) log(`  ${todoText(`could not move ${where} to the Trash: ${failed}`, color)}`);
      status = failed ? 1 : 0;
    } else if (plan.kind === 'nsis') {
      status = run(join(dirname(plan.target), 'Uninstall ZoomDown.exe'), ['/S', '/currentuser']);
      // The uninstaller hands its work to a copy of itself and returns at once: wait until the app is gone.
      const until = Date.now() + 120_000;
      while (status === 0 && existsSync(plan.target) && Date.now() < until) spawnSync(process.execPath, ['-e', 'setTimeout(() => {}, 1000)']);
      if (existsSync(plan.target)) {
        log(`  ${todoText(`the uninstaller ran, but ${where} is still there: quit ZoomDown and run it again`, color)}`);
        status = 1;
      }
    } else if (plan.kind === 'deb') {
      status = run(plan.sudo ? 'sudo' : 'apt-get', [...(plan.sudo ? ['apt-get'] : []), 'remove', '-y', 'zoomdown']);
    } else {
      rmSync(plan.target, { force: true });
      rmSync(sideFile(plan.target), { force: true });
    }
    if (status === 0) log(`  ${doneText(`removed the app${plan.kind === 'mac' ? ' (it is in the Trash)' : ''}: ${where}`, color)}`);
    return status === 0;
  }
  const fingerprint = sourceFingerprint(root);
  if (installed?.source === fingerprint) {
    log(`  ${doneText(`the app is built from this copy as it is: ${where}`, color)}`);
    return true;
  }
  if (confirm) {
    for (const text of planLines(plan, installed, home)) log(`  ${text}`);
    if (!(await confirm('Build and install the app?'))) {
      log('  left as it is');
      return true;
    }
  }
  if (!prepare()) return false;
  if (platform === 'win32' && appRunning(platform)) {
    log(`  ${todoText('Quit ZoomDown, then run npm run setup -- --only app again: its installer can\'t replace a running app.', color)}`);
    return false;
  }
  const started = Date.now() - 1000;
  const args = buildArguments(plan.kind, fingerprint);
  log(`  building the app (electron-builder ${args.slice(0, -1).join(' ')}); this takes a few minutes…`);
  const builder = join(root, 'node_modules', 'electron-builder', 'cli.js');
  const built = spawnSync(process.execPath, [builder, ...args], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false' } });
  const product = built.status === 0 ? builtProduct(join(root, 'release'), plan.kind, started) : null;
  if (!product) {
    log(`${built.stdout ?? ''}${built.stderr ?? ''}`.trim().split('\n').slice(-25).join('\n'));
    log(`  ${todoText('The build failed: see the messages above.', color)}`);
    return false;
  }
  const running = platform !== 'win32' && appRunning(platform);
  let status = 0;
  if (plan.kind === 'mac') {
    if (existsSync(plan.target)) {
      const failed = trash(plan.target);
      if (failed) {
        log(`  ${todoText(`could not move the app at ${where} to the Trash (${failed}); the new one is ${short(product.path, home)}`, color)}`);
        return false;
      }
      log(`  moved the app that was at ${where} to the Trash`);
    }
    mkdirSync(dirname(plan.target), { recursive: true });
    status = run('ditto', [product.path, plan.target]);
    // Launch Services reads the new app's file types at once, so that Finder's Open with lists
    // it for PDFs before its first start.
    if (status === 0 && existsSync(LSREGISTER)) run(LSREGISTER, ['-f', plan.target]);
  } else if (plan.kind === 'nsis') {
    log('  running the installer…');
    status = run(product.path, ['/S', '/currentuser']);
  } else if (plan.kind === 'deb') {
    log(`  installing the package with apt${plan.sudo ? ' (sudo asks for your password)' : ''}…`);
    status = run(plan.sudo ? 'sudo' : 'apt-get', [...(plan.sudo ? ['apt-get'] : []), 'install', '-y', '--reinstall', '--allow-downgrades', product.path]);
  } else {
    mkdirSync(dirname(plan.target), { recursive: true });
    copyFileSync(product.path, plan.target);
    chmodSync(plan.target, 0o755);
    writeFileSync(sideFile(plan.target), `${JSON.stringify({ version: JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version, zoomdownSource: fingerprint })}\n`);
  }
  if (status !== 0 || installedApp(plan.target, plan.kind)?.source !== fingerprint) {
    log(`  ${todoText(`The app was built (${short(product.path, home)}) but not installed: see the messages above.`, color)}`);
    return false;
  }
  // What the build left is in its place now.
  rmSync(product.remove, { recursive: true, force: true });
  log(`  ${doneText(`installed the app: ${where}`, color)}`);
  if (running) log(`  ${todoText('ZoomDown is running the app from before: quit it and open it again.', color)}`);
  return true;
}

/**
 * The context in which the app's own setup (desktop/setup.mjs) sees the app installed at
 * `plan.target`: its folder of files, and how it is installed. An AppImage is named by the
 * variable it sets when it runs.
 */
export function installedContext(plan, { version, home = homedir(), env = process.env, platform = process.platform } = {}) {
  const path = platform === 'win32' ? win32 : posix;
  const appPath = plan.kind === 'mac' ? path.join(plan.target, 'Contents', 'Resources', 'app') : path.join(path.dirname(plan.target), 'resources', 'app');
  return appContext({ version, appPath, install: { kind: plan.kind, self: true, target: plan.target }, home, platform, env: plan.kind === 'appimage' ? { ...env, APPIMAGE: plan.target } : env });
}

/**
 * The zoomdown command of the app installed by this step: linked where the app's own setup
 * links it (/usr/local/bin on macOS, ~/.local/bin on Linux, the app's folder on the PATH on
 * Windows), or with `remove`, taken out; with `list`, where it leads. A command that earlier
 * releases linked with npm from this copy goes first. With `confirm`, the change is described
 * first and made only when `confirm(question)` resolves true. Returns false when it failed.
 */
export async function setupAppCommand({ root, plan, list = false, remove = false, confirm = null, log = console.log, color = false, home = homedir(), env = process.env, platform = process.platform } = {}) {
  const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
  const context = installedContext(plan, { version, home, env, platform });
  const target = commandPlan(context);
  if (!target.how) {
    if (!list) log(`  ${todoText(target.reason, color)}`);
    return true;
  }
  const state = commandState(context, target);
  if (list) {
    log(state.state === 'ours' ? `zoomdown: ${doneText(`${target.target}, the app's command`, color)}` : state.state === 'other' ? `zoomdown: ${state.found}, not the app's` : 'zoomdown: not set up');
    return true;
  }
  if (remove) {
    if (state.state !== 'ours') return true;
    for (const line of setCommand(context, { remove: true, plan: target })) log(`  ${line.kind === 'todo' ? todoText(line.text, color) : line.kind === 'done' ? doneText(line.text, color) : line.text}`);
    return true;
  }
  if (state.state === 'ours') {
    log(`  ${doneText(`the zoomdown command runs the app: ${target.target}`, color)}`);
    return true;
  }
  const linked = npmLink(root, env);
  if (confirm) {
    log(`  ${target.how === 'path' ? `Puts ${target.folder} on your PATH` : `Links ${short(target.target, home)} to the app's command`}, which your editors' shortcuts and the AI assistants' checks use${linked ? `, in place of the command npm linked to this copy (${short(linked, home)})` : ''}.${target.admin ? ' macOS asks for your password.' : ''}`);
    if (!(await confirm('Set up the zoomdown command?'))) {
      log('  left as it is');
      return true;
    }
  }
  try {
    if (linked) {
      // The command of earlier releases: npm's link to this copy, which ran it with Node.js.
      const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
      const done = spawnSync(npm, ['rm', '-g', 'zoomdown'], { encoding: 'utf8', shell: process.platform === 'win32', env: { ...process.env, npm_config_loglevel: 'error' } });
      log(done.status === 0 ? `  removed the command npm linked to this copy: ${short(linked, home)}` : `  ${todoText(`npm could not remove the command it linked (${short(linked, home)}): run npm rm -g zoomdown`, color)}`);
    }
    for (const line of setCommand(context, { plan: target })) log(`  ${line.kind === 'todo' ? todoText(line.text, color) : line.kind === 'done' ? doneText(line.text, color) : line.text}`);
    return true;
  } catch (error) {
    log(`  ${todoText(`The command could not be set up: ${error.message}`, color)}`);
    return false;
  }
}

/** The zoomdown command on the PATH when it is npm's link to this copy, as earlier releases made it; null otherwise. */
function npmLink(root, env) {
  const found = onPath('zoomdown', env);
  if (!found) return null;
  try {
    if (realpathSync(found) === realpathSync(join(root, 'bin', 'zoomdown.mjs'))) return found;
  } catch {
    /* a broken link */
  }
  // On Windows, npm writes zoomdown.cmd next to node_modules/zoomdown, its link to the copy.
  try {
    if (realpathSync(join(dirname(found), 'node_modules', 'zoomdown')) === realpathSync(root)) return found;
  } catch {
    /* not npm's */
  }
  return null;
}
