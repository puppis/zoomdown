/**
 * The ZoomDown app, as the zoomdown command reaches it to show a deck (`zoomdown open`): the app
 * that runs, through its socket (bin/app-socket.mjs), or else the app installed on this computer,
 * started with the deck. `npm run setup` finds the copy it installed the same way:
 *
 *   macOS     /Applications/ZoomDown.app, else ~/Applications/ZoomDown.app
 *   Windows   %LOCALAPPDATA%\Programs\ZoomDown\ZoomDown.exe (the installer's place for one user),
 *             else %ProgramFiles%\ZoomDown\ZoomDown.exe
 *   Linux     /opt/ZoomDown/zoomdown (the .deb package), else ~/Applications/ZoomDown.AppImage
 *
 * The app's own command (the zoomdown that the app's setup links) runs inside the app's program,
 * so it finds that app wherever it is.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { posix, win32 } from 'node:path';
import { askApp } from './app-socket.mjs';

/** The places an installed app is looked for on `platform`, in order. */
export function appPlaces({ platform = process.platform, env = process.env, home = homedir() } = {}) {
  if (platform === 'darwin') return ['/Applications/ZoomDown.app', posix.join(home, 'Applications', 'ZoomDown.app')];
  if (platform === 'win32') {
    return [
      env.LOCALAPPDATA && win32.join(env.LOCALAPPDATA, 'Programs', 'ZoomDown', 'ZoomDown.exe'),
      env.ProgramFiles && win32.join(env.ProgramFiles, 'ZoomDown', 'ZoomDown.exe'),
    ].filter(Boolean);
  }
  return ['/opt/ZoomDown/zoomdown', posix.join(home, 'Applications', 'ZoomDown.AppImage')];
}

/**
 * The installed app: `path` is the bundle on macOS and the program elsewhere, `own` whether this
 * command runs inside it. Null when there is none.
 */
export function findApp({ platform = process.platform, env = process.env, home = homedir(), execPath = process.execPath, versions = process.versions, exists = existsSync } = {}) {
  if (versions.electron && env.ELECTRON_RUN_AS_NODE) {
    if (platform === 'darwin') {
      const bundle = posix.resolve(execPath, '..', '..', '..');
      if (bundle.endsWith('.app')) return { path: bundle, own: true };
    } else {
      // An AppImage runs from a folder of its own that goes when it quits; a portable program likewise.
      const path = platform === 'linux' ? env.APPIMAGE || execPath : env.PORTABLE_EXECUTABLE_FILE || execPath;
      return { path, own: true };
    }
  }
  const found = appPlaces({ platform, env, home }).find((place) => exists(place));
  return found ? { path: found, own: false } : null;
}

/**
 * The program and arguments that start the app at `path` with `args`. On macOS `open` starts it,
 * so that the system asks for the camera and the microphone on the app's behalf rather than the
 * terminal's; `-n` starts a second copy when one runs, which hands the arguments over and quits.
 */
export function launchCommand(path, args, platform = process.platform) {
  if (platform === 'darwin') return { command: 'open', args: ['-n', '-a', path, '--args', ...args] };
  return { command: path, args };
}

/**
 * Start the app with `args` (a deck and options). An app that runs already gets them and shows
 * the deck in its window. Resolves once the app was started; rejects when it could not be.
 */
export function launchApp(app, args, { platform = process.platform, env = process.env } = {}) {
  const { command, args: list } = launchCommand(app.path, args, platform);
  // The app's own command runs the app's program as Node.js; the app itself must not.
  const clean = { ...env };
  delete clean.ELECTRON_RUN_AS_NODE;
  return new Promise((done, fail) => {
    if (platform === 'darwin') {
      const child = spawn(command, list, { stdio: ['ignore', 'ignore', 'pipe'], env: clean });
      let said = '';
      child.stderr.on('data', (chunk) => { said += chunk; });
      child.once('error', fail);
      child.once('exit', (status) => (status === 0 ? done() : fail(new Error(said.trim() || `open failed with status ${status}`))));
      return;
    }
    const child = spawn(command, list, { detached: true, stdio: 'ignore', env: clean });
    child.once('error', fail);
    child.once('spawn', () => {
      child.unref();
      done();
    });
  });
}

/** What the command says when there is no app to show a deck in. */
export const NO_APP = 'The ZoomDown app is not installed. Download it from https://github.com/puppis/zoomdown/releases, or build and install it from a copy of ZoomDown with npm run setup -- --only app.';

/** The app's arguments for a request to show a deck (see showInApp). */
export function appArguments({ deck, editor = null, scene = null, watch = [], port = null, local = false }) {
  return [
    deck,
    ...(editor ? ['--editor', editor] : []),
    ...(scene ? ['--scene', scene] : []),
    ...watch.flatMap((path) => ['--watch', path]),
    ...(port !== null && port !== undefined ? ['--port', String(port)] : []),
    ...(local ? ['--local'] : []),
  ];
}

/**
 * Show a deck in the app: `request` names the deck (an absolute path) and, as the command's
 * options do, the editor for source lines, the scene of a deck written in code, more paths to
 * watch, a port and whether to stay off the network. The app that runs gets the request through
 * its socket and shows the deck in a window of its own (or brings forward the window that shows
 * it already); when no app runs, the installed app is started with the deck, and asked once it
 * listens. Resolves with the app's answer (`url`, `network`, `port`, `opened`), plus `started`,
 * whether the app was started for it; rejects when there is no app, or it does not answer in time.
 */
export async function showInApp(request, { ask = askApp, find = findApp, launch = launchApp, wait = 90_000, interval = 300 } = {}) {
  const message = { op: 'show', ...request };
  const asked = async (options) => {
    try {
      return await ask(message, options);
    } catch (error) {
      if (error.fromApp && /^unknown request/.test(error.message)) throw new Error('The ZoomDown app that is running is older than this command: quit it and run the command again.');
      throw error;
    }
  };
  const answer = await asked();
  if (answer) return { ...answer, started: false };
  const app = find();
  if (!app) throw new Error(NO_APP);
  await launch(app, appArguments(request));
  const until = Date.now() + wait;
  for (;;) {
    const later = await asked({ connectTimeout: 1000 });
    if (later) return { ...later, started: true };
    if (Date.now() > until) throw new Error(`The ZoomDown app (${app.path}) did not start within ${Math.round(wait / 1000)} seconds: look for its window or a message from it.`);
    await new Promise((done) => setTimeout(done, interval));
  }
}
