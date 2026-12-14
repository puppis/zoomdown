#!/usr/bin/env node
// ZoomDown deck check without a browser tool. It serves the deck with `zoomdown serve`, opens it in
// Chrome, Chromium or Edge without a window, prints the report of layout_check.js (the same check a
// browser tool runs in the page) and, with --shots, saves a picture of every stop, with a list of
// the stops, for you to look at.
//
//   node scripts/check_deck.mjs deck.zd [--shots DIR] [--sheets DIR] [--slides ID,ID] [--geometry FILE]
//                                       [--chrome PATH] [--zoomdown PATH] [--timeout SECONDS]
//
//   --shots DIR      a picture of every stop, listed in DIR/stops.txt
//   --sheets DIR     contact sheets: the last stop of each slide, four slides to a picture, listed in
//                    DIR/sheets.txt, to look over a whole deck at once
//   --slides ID,ID   only these slides in the pictures (shots and sheets), for a fast recheck
//   --geometry FILE  every element's box per slide, as JSON (scripts/geometry.js); two of them, from
//                    before and after a revision, compare with scripts/compare_geometry.mjs
//
// Needs Node 22 or later and a Chrome, Chromium or Edge (one of the usual places, the PATH, the
// browsers that Playwright or Puppeteer downloaded, or --chrome / the CHROME variable). ZoomDown is
// the `zoomdown` command on the PATH, --zoomdown (a command or the zoomdown.mjs of a checkout), the
// ZOOMDOWN variable, or else `npx --yes zoomdown`. Exit status: 0 when the deck loaded (the report
// says whether it has problems), 1 when it did not load, 2 when something needed is missing.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const WIDTH = 1600;
const HEIGHT = 900;

function usage(status) {
  console.log('usage: node check_deck.mjs deck.zd [--shots DIR] [--sheets DIR] [--slides ID,ID] [--geometry FILE] [--chrome PATH] [--zoomdown PATH] [--timeout SECONDS]');
  process.exit(status);
}

const options = { deck: null, shots: null, sheets: null, slides: null, geometry: null, chrome: process.env.CHROME ?? null, zoomdown: process.env.ZOOMDOWN ?? null, timeout: 120 };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 1) {
  const arg = argv[i];
  if (arg === '--shots') options.shots = argv[++i];
  else if (arg === '--sheets') options.sheets = argv[++i];
  else if (arg === '--slides') options.slides = new Set((argv[++i] ?? '').split(',').map((id) => id.trim().replace(/^#/, '')).filter(Boolean));
  else if (arg === '--geometry') options.geometry = argv[++i];
  else if (arg === '--chrome') options.chrome = argv[++i];
  else if (arg === '--zoomdown') options.zoomdown = argv[++i];
  else if (arg === '--timeout') options.timeout = Number(argv[++i]);
  else if (arg === '-h' || arg === '--help') usage(0);
  else if (!options.deck && !arg.startsWith('--')) options.deck = arg;
  else usage(2);
}
if (!options.deck) usage(2);
const deckPath = resolve(options.deck);
if (!existsSync(deckPath)) fail(2, `No deck at ${deckPath}.`);
if (typeof WebSocket !== 'function') fail(2, `Node ${process.versions.node} has no WebSocket: use Node 22 or later.`);

const children = [];
let profile = null;
let browserProcess = null;
let finishing = false;

/** Removes the browser profiles that runs stopped early left in the temporary folder over a day ago. */
function removeOldProfiles() {
  const dayAgo = Date.now() - 24 * 3600 * 1000;
  let entries = [];
  try { entries = readdirSync(tmpdir()); } catch { return; }
  for (const entry of entries) {
    if (!entry.startsWith('zoomdown-check-')) continue;
    const folder = join(tmpdir(), entry);
    try { if (statSync(folder).mtimeMs < dayAgo) rmSync(folder, { recursive: true, force: true }); } catch { /* in use or gone */ }
  }
}

function cleanUp() {
  finishing = true;
  for (const child of children) if (child.exitCode === null) child.kill();
  if (profile) {
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may still hold it */ }
  }
}

function fail(status, message) {
  console.error(message);
  cleanUp();
  process.exit(status);
}

// Stopped in any way (Control-C, a timeout, a closed terminal), the script closes the browser and
// the server it started. Killed outright, it cannot: the browser then quits by itself, since it
// talks to the script over a pipe that closes (see launch).
process.on('SIGINT', () => fail(130, 'Interrupted.'));
process.on('SIGTERM', () => fail(143, 'Stopped.'));
process.on('SIGHUP', () => fail(129, 'Stopped.'));
process.on('exit', () => { if (!finishing) cleanUp(); });

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** An executable of that name on the PATH, or null. */
function onPath(name) {
  const extensions = process.platform === 'win32' ? (process.env.PATHEXT ?? '.EXE;.CMD;.BAT').split(';') : [''];
  for (const folder of (process.env.PATH ?? '').split(delimiter)) {
    for (const extension of extensions) {
      const candidate = join(folder, name + extension);
      try { if (statSync(candidate).isFile()) return candidate; } catch { /* not there */ }
    }
  }
  return null;
}

/** The command and arguments that run ZoomDown. */
function zoomdownCommand() {
  const named = options.zoomdown;
  if (named) {
    if (/\.(mjs|cjs|js)$/.test(named)) return [process.execPath, [resolve(named)]];
    return [named, []];
  }
  const installed = onPath('zoomdown');
  if (installed) return [installed, []];
  const npx = onPath('npx');
  if (npx) return [npx, ['--yes', 'zoomdown']];
  return fail(2, 'ZoomDown is not installed and npx is missing: install it with `npm install -g zoomdown`, or pass --zoomdown.');
}

/** The browsers Playwright and Puppeteer download, newest first. */
function downloadedBrowsers() {
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    join(homedir(), '.cache', 'ms-playwright'),
    join(homedir(), 'Library', 'Caches', 'ms-playwright'),
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'ms-playwright'),
    join(homedir(), '.cache', 'puppeteer', 'chrome'),
    join(homedir(), '.cache', 'puppeteer', 'chrome-headless-shell'),
  ].filter(Boolean);
  const inside = [
    'chrome-linux/chrome', 'chrome-linux64/chrome', 'chrome-linux/headless_shell', 'chrome-headless-shell-linux64/chrome-headless-shell',
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'chrome-win/chrome.exe', 'chrome-win64/chrome.exe',
  ];
  const found = [];
  for (const root of roots) {
    let entries = [];
    try { entries = readdirSync(root).sort().reverse(); } catch { continue; }
    for (const entry of entries) for (const tail of inside) found.push(join(root, entry, tail));
  }
  return found;
}

function findChrome() {
  if (options.chrome) return existsSync(options.chrome) ? options.chrome : fail(2, `No browser at ${options.chrome}.`);
  const places = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    join(homedir(), 'Applications', 'Google Chrome.app', 'Contents', 'MacOS', 'Google Chrome'),
    process.env.PROGRAMFILES && join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env['PROGRAMFILES(X86)'] && join(process.env['PROGRAMFILES(X86)'], 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env['PROGRAMFILES(X86)'] && join(process.env['PROGRAMFILES(X86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  ].filter(Boolean);
  for (const place of places) if (existsSync(place)) return place;
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome', 'microsoft-edge', 'msedge', 'headless_shell', 'chrome-headless-shell']) {
    const found = onPath(name);
    if (found) return found;
  }
  for (const place of downloadedBrowsers()) if (existsSync(place)) return place;
  return fail(2, 'No Chrome, Chromium or Edge found: pass --chrome PATH, or install one (for instance `npx playwright install chromium`).');
}

/** Start `zoomdown serve` and wait for the address of its page. */
async function serve() {
  const [command, prefix] = zoomdownCommand();
  const child = spawn(command, [...prefix, 'serve', deckPath, '--no-open', '--port', '0'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32' && !command.endsWith('.exe'),
  });
  children.push(child);
  let output = '';
  return new Promise((done) => {
    const timer = setTimeout(() => fail(1, `zoomdown serve did not start:\n${output}`), options.timeout * 1000);
    const read = (chunk) => {
      output += chunk;
      const match = output.match(/ZoomDown preview \([^)]*\) at (\S+)/);
      if (match) { clearTimeout(timer); done(match[1]); }
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('exit', (code) => { if (!finishing) fail(1, `zoomdown serve stopped (status ${code}):\n${output}`); });
  });
}

/**
 * Start the browser without a window and connect to it. The script talks to it over a pipe (its
 * file descriptors 3 and 4), not a network port: when the script ends, however it ends, the pipe
 * closes and the browser quits, so no browser is left running with a deck in it.
 */
async function launch() {
  const chrome = findChrome();
  profile = mkdtempSync(join(tmpdir(), 'zoomdown-check-'));
  const flags = [
    '--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-first-run',
    '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', `--window-size=${WIDTH},${HEIGHT}`,
  ];
  // Containers: no sandbox for root, a small /dev/shm, and no GPU for WebGL.
  if (process.platform === 'linux') flags.push('--disable-dev-shm-usage', '--enable-unsafe-swiftshader');
  if (process.getuid?.() === 0) flags.push('--no-sandbox');
  const child = spawn(chrome, [...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  children.push(child);
  browserProcess = child;
  let errors = '';
  child.stderr.on('data', (chunk) => { errors += chunk; });
  const browser = connect(child.stdio[3], child.stdio[4]);
  const started = await Promise.race([
    browser.send('Browser.getVersion').then(() => true, () => false),
    sleep(options.timeout * 1000).then(() => false),
  ]);
  if (started) return browser;
  if (child.exitCode !== null) return fail(1, `The browser stopped (status ${child.exitCode}):\n${errors.slice(-2000)}`);
  return fail(1, `The browser did not start:\n${errors.slice(-2000)}`);
}

/** A minimal DevTools protocol client over the browser's pipe, where each message ends with a NUL. */
function connect(output, input) {
  let next = 0;
  let closed = false;
  const pending = new Map();
  const listeners = [];
  const receive = (message) => {
    if (message.id && pending.has(message.id)) {
      const { done, reject, method } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(`${method}: ${message.error.message}`));
      else done(message.result);
    } else if (message.method) for (const listener of listeners) listener(message);
  };
  let parts = [];
  input.setEncoding('utf8');
  input.on('data', (chunk) => {
    let start = 0;
    for (let end = chunk.indexOf('\0'); end >= 0; end = chunk.indexOf('\0', start)) {
      parts.push(chunk.slice(start, end));
      receive(JSON.parse(parts.join('')));
      parts = [];
      start = end + 1;
    }
    if (start < chunk.length) parts.push(chunk.slice(start));
  });
  const shut = () => {
    closed = true;
    for (const { reject, method } of pending.values()) reject(new Error(`${method}: the browser closed`));
    pending.clear();
  };
  input.on('close', shut);
  input.on('error', shut);
  output.on('error', shut);
  const send = (method, params = {}, sessionId = undefined) => new Promise((done, reject) => {
    if (closed) { reject(new Error(`${method}: the browser closed`)); return; }
    next += 1;
    pending.set(next, { done, reject, method });
    output.write(`${JSON.stringify({ id: next, method, params, sessionId })}\0`);
  });
  return { send, listeners, close: () => output.end() };
}

async function main() {
  removeOldProfiles();
  const url = await serve();
  const browser = await launch();
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => browser.send(method, params, sessionId);
  const pageErrors = [];
  browser.listeners.push((message) => {
    if (message.sessionId !== sessionId) return;
    if (message.method === 'Runtime.exceptionThrown') {
      const details = message.params.exceptionDetails;
      pageErrors.push(details.exception?.description ?? details.text);
    } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      pageErrors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '));
    }
  });
  await page('Runtime.enable');
  await page('Page.enable');
  await page('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  await page('Page.navigate', { url });

  // Wait for the deck, or for the error the player shows.
  const state = `(() => {
    const error = document.querySelector('p.error[role=alert]');
    if (error && !error.hidden && error.textContent.trim()) return 'error:' + error.textContent.trim();
    const z = window.zoomdown;
    return z && z.presenter && z.navigation && z.player && z.navigation.clips.length ? 'ready' : 'wait';
  })()`;
  let status = 'wait';
  for (let i = 0; i < options.timeout * 4 && status === 'wait'; i += 1) {
    await sleep(250);
    try { status = await evaluate(state); } catch { status = 'wait'; }
  }
  if (status === 'wait') fail(1, `The deck did not load in ${options.timeout} s.${pageErrors.length ? `\nPage errors:\n${pageErrors.join('\n')}` : ''}`);
  if (status.startsWith('error:')) fail(1, `The deck did not load: ${status.slice(6)}`);

  // The report, once two runs a second apart agree (fonts and slides laid out).
  const check = readFileSync(join(HERE, 'layout_check.js'), 'utf8');
  await evaluate('document.fonts.ready.then(() => true)');
  let report = '';
  for (let i = 0; i < 30; i += 1) {
    const current = await evaluate(check);
    if (current === report) break;
    report = current;
    await sleep(1000);
  }
  console.log(report);

  if (options.geometry) {
    const file = resolve(options.geometry);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${await evaluate(readFileSync(join(HERE, 'geometry.js'), 'utf8'))}\n`);
    console.log(`\nThe boxes of every slide's elements in ${file}.`);
  }

  // The stops: [kind, slide name, view, source line], in the order the player plays them.
  const stops = options.shots || options.sheets || options.slides ? await evaluate(`window.zoomdown.navigation.clips.map((clip) => {
    const slide = window.zoomdown.navigation.slides.find((s) => s.id === clip.slide);
    const name = slide ? '#' + slide.key.replace(/^markup:/, '') : 'slide ' + clip.slide;
    return [clip.kind, name, clip.view ?? 0, clip.source ? clip.source.line : null];
  })`) : [];
  const wanted = (name) => !options.slides || options.slides.has(name.replace(/^#/, ''));
  if (options.slides) {
    const known = new Set(stops.map((stop) => stop[1].replace(/^#/, '')));
    const unknown = [...options.slides].filter((id) => !known.has(id));
    if (unknown.length) console.log(`\nNo stop on ${unknown.map((id) => `#${id}`).join(', ')}: check the slide ids.`);
    if (!options.shots && !options.sheets) console.log('\n--slides chooses the slides of the pictures: add --shots DIR or --sheets DIR to take them.');
  }
  const shoot = async (index) => {
    await evaluate(`window.zoomdown.player.goTo(${index}, false).then(() => document.fonts.ready).then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))`);
    await sleep(150);
    return (await page('Page.captureScreenshot', { format: 'png' })).data;
  };

  if (options.shots) {
    const folder = resolve(options.shots);
    mkdirSync(folder, { recursive: true });
    const lines = [];
    for (let i = 0; i < stops.length; i += 1) {
      const [kind, name, view, line] = stops[i];
      if (!wanted(name)) continue;
      const file = `stop-${String(i + 1).padStart(3, '0')}.png`;
      writeFileSync(join(folder, file), Buffer.from(await shoot(i), 'base64'));
      lines.push(`${file}  ${kind.padEnd(7)} ${name}${view ? `  view ${view + 1}` : ''}${line ? `  line ${line}` : ''}`);
    }
    writeFileSync(join(folder, 'stops.txt'), `${lines.join('\n')}\n`);
    console.log(`\n${lines.length} pictures of the stops in ${folder} (listed in stops.txt).`);
  }

  if (options.sheets) {
    // The last stop of each slide, in the order the slides are first visited: the slide with all
    // its clicks played. Four of them to a picture, two by two, each named in its corner.
    const folder = resolve(options.sheets);
    mkdirSync(folder, { recursive: true });
    const last = new Map();
    stops.forEach(([, name], index) => { if (wanted(name)) last.set(name, index); });
    const order = [...new Set(stops.map((stop) => stop[1]))].filter((name) => last.has(name));
    // All the pictures first: a second tab sends the deck's to the background, where it stops drawing.
    const pictures = new Map();
    for (const name of order) pictures.set(name, await shoot(last.get(name)));
    const { targetId: sheetTarget } = await browser.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId: sheetSession } = await browser.send('Target.attachToTarget', { targetId: sheetTarget, flatten: true });
    const sheet = (method, params) => browser.send(method, params, sheetSession);
    await sheet('Page.enable');
    await sheet('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
    const { frameTree } = await sheet('Page.getFrameTree');
    const lines = [];
    for (let k = 0; k < order.length; k += 4) {
      const names = order.slice(k, k + 4);
      const cells = [];
      for (const name of names) cells.push({ name, data: pictures.get(name) });
      const html = `<!doctype html><html><body style="margin:0;background:#888;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:2px;width:${WIDTH}px;height:${HEIGHT}px;box-sizing:border-box;padding:2px">${cells.map((cell) => `<div style="position:relative;overflow:hidden;background:#fff"><img src="data:image/png;base64,${cell.data}" style="width:100%;height:100%;object-fit:contain;display:block"><span style="position:absolute;left:6px;top:4px;font:14px sans-serif;background:rgba(255,255,255,.85);padding:1px 5px;border-radius:3px">${cell.name}</span></div>`).join('')}</body></html>`;
      await sheet('Page.setDocumentContent', { frameId: frameTree.frame.id, html });
      await browser.send('Runtime.evaluate', { expression: 'Promise.all([...document.images].map((img) => img.decode()))', awaitPromise: true }, sheetSession);
      const { data } = await sheet('Page.captureScreenshot', { format: 'png' });
      const file = `sheet-${String(k / 4 + 1).padStart(2, '0')}.png`;
      writeFileSync(join(folder, file), Buffer.from(data, 'base64'));
      lines.push(`${file}  ${names.join('  ')}`);
    }
    writeFileSync(join(folder, 'sheets.txt'), `${lines.join('\n')}\n`);
    console.log(`\n${lines.length} contact sheet(s) of ${order.length} slides in ${folder} (listed in sheets.txt).`);
  }
  if (pageErrors.length) console.log(`\nPage errors:\n${pageErrors.join('\n')}`);
  // The browser writes into its profile while it quits: remove the profile once it has quit.
  finishing = true;
  const quit = new Promise((done) => { if (browserProcess.exitCode !== null) done(); else browserProcess.once('exit', done); });
  try { await browser.send('Browser.close'); } catch { /* already closing */ }
  browser.close();
  await Promise.race([quit, sleep(5000)]);
  cleanUp();
  process.exit(0);
}

main().catch((error) => fail(1, error instanceof Error ? error.message : String(error)));
