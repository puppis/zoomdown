// The desktop app on Windows, driven as a person would: the checks of the Linux tests run in Docker
// (opening and drawing a deck, recording, a crash during a recording, rendering, exporting, updates),
// with Playwright instead of X11 tools. Each test starts its own app on its own copy of a small deck,
// in a folder whose path has spaces and non-ASCII letters, so that one failure does not hide another.
// What each test sees goes to e2e-results/: screenshots, the app's output, and summary.json.
import { test, expect, _electron as electron, chromium, type ElectronApplication, type Page } from '@playwright/test';
import { execFileSync, execSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EXE = process.env.ZOOMDOWN_EXE ?? join(ROOT, 'release', 'win-unpacked', 'ZoomDown.exe');
const RESULTS = join(ROOT, 'e2e-results');
const BASE = join(process.env.RUNNER_TEMP ?? tmpdir(), 'ZoomDown tests é');
const WINDOWS = process.platform === 'win32';
// Playwright starts a new worker after a failed test: keep what the earlier tests found.
const summaryFile = join(RESULTS, 'summary.json');
const summary: Record<string, unknown> = existsSync(summaryFile) ? JSON.parse(readFileSync(summaryFile, 'utf8')) : {};

const DECK = `::: slide {#one}
# Première diapositive

A first slide, with some text to draw.

- one point
- another point
:::

::: slide {#two}
# Second slide

Text on the second slide.
:::

::: slide {#three}
# Third slide

The last one.
:::
`;

mkdirSync(RESULTS, { recursive: true });

/** Note a finding under the current test's name, for summary.json. */
function note(key: string, value: unknown): void {
  const name = test.info().title;
  const entry = (summary[name] ??= {}) as Record<string, unknown>;
  entry[key] = value;
  writeFileSync(summaryFile, JSON.stringify(summary, null, 2));
}

/**
 * A fresh folder for a test, its path with spaces and non-ASCII letters, holding the deck; with
 * `crlf`, the deck has Windows line endings, as Notepad writes them.
 */
function workspace(name: string, { crlf = false } = {}): { folder: string; deck: string; recordings: string } {
  const folder = join(BASE, `${name} déck ü`);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const deck = join(folder, 'slides.zd');
  writeFileSync(deck, crlf ? DECK.replace(/\n/g, '\r\n') : DECK);
  return { folder, deck, recordings: join(folder, 'recordings') };
}

/** Stop every copy of the app, so that the next start does not hit the single-instance lock. */
function stopStrays(): void {
  if (!WINDOWS) return;
  try {
    execSync('taskkill /F /T /IM ZoomDown.exe', { stdio: 'ignore' });
  } catch {
    /* none running */
  }
}

/** The dirs of PATH without the one that holds ffmpeg, so that the app finds none. */
function pathWithoutFfmpeg(): string {
  const path = process.env.PATH ?? process.env.Path ?? '';
  return path.split(delimiter).filter((dir) => !existsSync(join(dir, WINDOWS ? 'ffmpeg.exe' : 'ffmpeg'))).join(delimiter);
}

function ffmpegOnPath(): string | null {
  const path = process.env.PATH ?? process.env.Path ?? '';
  for (const dir of path.split(delimiter)) if (dir && existsSync(join(dir, WINDOWS ? 'ffmpeg.exe' : 'ffmpeg'))) return join(dir, WINDOWS ? 'ffmpeg.exe' : 'ffmpeg');
  return null;
}

interface Running {
  app: ElectronApplication;
  page: Page;
  pid: number;
}

/**
 * Start the app on `deck` and wait until the deck is shown. Native dialogs are stubbed at once:
 * they answer with the first of `answers` among their buttons, or cancel, and are kept in
 * globalThis.__boxes of the main process.
 */
async function launch(deck: string, tag: string, { env = {}, answers = [] as string[] } = {}): Promise<Running> {
  stopStrays();
  const log = join(RESULTS, `app-${tag}.log`);
  appendFileSync(log, `--- start ${new Date().toISOString()}\n`);
  const app = await electron.launch({
    executablePath: EXE,
    args: [deck],
    // No update dialogs from the real releases, unless a test names its own feed.
    env: { ...process.env, ZOOMDOWN_UPDATE_FEED: 'http://127.0.0.1:9/none.json', ...env } as Record<string, string>,
    timeout: 3 * 60 * 1000,
  });
  const child = app.process();
  child.stdout?.on('data', (data) => appendFileSync(log, data));
  child.stderr?.on('data', (data) => appendFileSync(log, data));
  await stubDialogs(app, answers);
  const page = await app.firstWindow({ timeout: 3 * 60 * 1000 });
  page.on('console', (message) => appendFileSync(log, `[page ${message.type()}] ${message.text()}\n`));
  page.on('pageerror', (error) => appendFileSync(log, `[page error] ${error.message}\n`));
  await page.waitForFunction(() => /\d/.test(document.querySelector('.counter')?.textContent ?? '') || Boolean(document.querySelector('p.error:not([hidden])')), null, { timeout: 3 * 60 * 1000 });
  return { app, page, pid: child.pid ?? 0 };
}

async function stubDialogs(app: ElectronApplication, answers: string[]): Promise<void> {
  await app.evaluate(({ dialog }, wanted) => {
    const state = globalThis as unknown as { __boxes: unknown[]; __answers: string[] };
    state.__boxes = [];
    state.__answers = wanted;
    const choose = (args: unknown[]) => {
      const box = (args.find((arg) => arg && typeof arg === 'object' && 'buttons' in (arg as object)) ?? args[args.length - 1] ?? {}) as { message?: string; detail?: string; buttons?: string[]; cancelId?: number };
      const buttons = box.buttons ?? ['OK'];
      const label = state.__answers.find((answer) => buttons.includes(answer));
      const response = label ? buttons.indexOf(label) : box.cancelId ?? buttons.length - 1;
      state.__boxes.push({ message: box.message, detail: box.detail, buttons, answered: buttons[response] });
      return response;
    };
    const patched = dialog as unknown as Record<string, unknown>;
    patched.showMessageBox = async (...args: unknown[]) => ({ response: choose(args), checkboxChecked: false });
    patched.showMessageBoxSync = (...args: unknown[]) => choose(args);
    patched.showOpenDialog = async () => ({ canceled: true, filePaths: [] });
    patched.showSaveDialog = async () => ({ canceled: true, filePath: undefined });
  }, answers);
}

async function boxes(app: ElectronApplication): Promise<Array<{ message?: string; detail?: string; buttons: string[]; answered: string }>> {
  return app.evaluate(() => (globalThis as unknown as { __boxes: never[] }).__boxes ?? []);
}

async function close(running: Running | null): Promise<void> {
  if (!running) return;
  await Promise.race([running.app.close().catch(() => undefined), new Promise((done) => setTimeout(done, 20_000))]);
  stopStrays();
}

/** Picture the deck's canvas, save it, and say how many colors it has and how much of it is one color. */
async function pictureDeck(page: Page, name: string): Promise<{ colors: number; dominant: number; file: string }> {
  const box = await page.evaluate(() => {
    const canvases = [...document.querySelectorAll('canvas')].map((canvas) => canvas.getBoundingClientRect()).filter((rect) => rect.width > 50 && rect.height > 50);
    canvases.sort((a, b) => b.width * b.height - a.width * a.height);
    const rect = canvases[0];
    return rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null;
  });
  const file = join(RESULTS, `${name}.png`);
  await page.screenshot({ path: join(RESULTS, `${name}-window.png`) });
  const shot = await page.screenshot({ path: file, ...(box ? { clip: box } : {}) });
  const stats = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 96;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0, 96, 96);
    const pixels = context.getImageData(0, 0, 96, 96).data;
    const counts = new Map<number, number>();
    for (let i = 0; i < pixels.length; i += 4) {
      const key = ((pixels[i] >> 4) << 8) | ((pixels[i + 1] >> 4) << 4) | (pixels[i + 2] >> 4);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return { colors: counts.size, dominant: Math.max(...counts.values()) / (96 * 96) };
  }, shot.toString('base64'));
  return { ...stats, file };
}

async function counter(page: Page): Promise<string> {
  // The stop's number is a field to type into, followed by the total.
  return page.locator('.counter').first().evaluate((node) => `${node.querySelector('input')?.value ?? ''} ${node.textContent ?? ''}`.trim());
}

async function waitFor<T>(what: string, probe: () => T | Promise<T>, seconds: number): Promise<T> {
  const until = Date.now() + seconds * 1000;
  let value: T;
  while (!(value = await probe()) && Date.now() < until) await new Promise((done) => setTimeout(done, 500));
  if (!value) throw new Error(`timed out after ${seconds} s waiting for ${what}`);
  return value;
}

function listing(folder: string): string[] {
  return existsSync(folder) ? readdirSync(folder).sort() : [];
}

function readIndex(recordings: string): Array<{ name: string; duration?: number }> {
  try {
    return JSON.parse(readFileSync(join(recordings, 'index.json'), 'utf8')).recordings ?? [];
  } catch {
    return [];
  }
}

/** The zip of a talk once it is saved: written and closed, its journal gone. */
async function savedTalk(recordings: string, seconds = 90): Promise<string> {
  return waitFor('a saved talk in recordings/', () => {
    const files = listing(recordings);
    const zip = files.find((file) => file.endsWith('.zip'));
    return zip && !files.some((file) => file.startsWith(zip) && file.endsWith('.journal')) ? zip : undefined;
  }, seconds);
}

/** Record a short talk with the keys: R, the dialog's default button, a few steps, R again. */
async function recordTalk(page: Page, steps: number, { stop = true } = {}): Promise<string> {
  await page.bringToFront();
  await page.keyboard.press('r');
  await page.waitForFunction(() => (document.querySelector('dialog.record') as HTMLDialogElement | null)?.open, null, { timeout: 30_000 });
  const dialogText = await page.evaluate(() => (document.querySelector('dialog.record') as HTMLElement).innerText.replace(/\s+/g, ' ').slice(0, 800));
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.record-button')?.getAttribute('aria-pressed') === 'true', null, { timeout: 60_000 });
  for (let i = 0; i < steps; i++) {
    await page.waitForTimeout(1500);
    await page.keyboard.press('ArrowRight');
  }
  await page.waitForTimeout(1500);
  if (stop) {
    await page.keyboard.press('r');
    await page.waitForFunction(() => document.querySelector('.record-button')?.getAttribute('aria-pressed') !== 'true', null, { timeout: 60_000 });
  }
  return dialogText;
}

/** The entries of a zip, read with ZoomDown's own reader. */
async function zipEntries(file: string): Promise<string[] | null> {
  const bundle = await import(pathToFileURL(join(ROOT, 'bin', 'bundle.mjs')).href);
  const listing = await bundle.readDirectory(file);
  return listing ? listing.entries.map((entry: { name: string; size: number }) => `${entry.name} ${entry.size}`) : null;
}

/** The first bytes of a video, as its format's signature. */
function videoKind(file: string): string {
  const head = readFileSync(file).subarray(0, 12);
  if (head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'webm';
  if (head.subarray(4, 8).toString('latin1') === 'ftyp') return 'mp4';
  return `unknown ${head.toString('hex')}`;
}

/** Errors about locked or busy files in a log. */
function lockErrors(log: string): string[] {
  return existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter((line) => /EBUSY|EPERM|EACCES|being used by another process/i.test(line)) : [];
}

test.afterAll(() => stopStrays());

test('the window opens, the deck draws, WebGL works and → moves through the stops', async () => {
  // Written with CRLF line endings, as a deck saved by Notepad is.
  const { deck } = workspace('draw', { crlf: true });
  let running: Running | null = null;
  try {
    running = await launch(deck, 'draw');
    const { app, page } = running;
    note('url', page.url());
    const error = await page.evaluate(() => {
      const node = document.querySelector('p.error') as HTMLElement | null;
      return node && !node.hidden ? node.textContent : null;
    });
    note('drawingError', error);
    const gpu = await app.evaluate(async ({ app: electronApp }) => ({ status: electronApp.getGPUFeatureStatus(), info: await electronApp.getGPUInfo('basic') }));
    note('gpuFeatureStatus', gpu.status);
    note('gpuInfo', gpu.info);
    const webgl = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return { webgl2: false };
      const debug = gl.getExtension('WEBGL_debug_renderer_info');
      return {
        webgl2: true,
        vendor: debug ? gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
        renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        version: gl.getParameter(gl.VERSION),
      };
    });
    note('webgl', webgl);
    const picture = await pictureDeck(page, 'draw-1-first-stop');
    note('picture', picture);
    if (error) {
      // The deck may not draw here; then its message must say what to do, in the app.
      expect.soft(error, 'the drawing error gives advice').toMatch(/WebGL/);
      expect.soft(error, 'the advice fits the desktop app, not only a browser').not.toMatch(/the ZoomDown app, may draw it/);
    } else {
      expect.soft(webgl.webgl2, 'a WebGL2 context').toBe(true);
      expect.soft(picture.colors, 'the deck is not blank').toBeGreaterThan(3);
      expect.soft(picture.dominant, 'the deck is not one color').toBeLessThan(0.995);
    }
    // A presenter remote's arrows send Page Down and Page Up.
    const first = await counter(page);
    await page.keyboard.press('PageDown');
    await page.waitForTimeout(1500);
    const afterDown = await counter(page);
    await page.keyboard.press('PageUp');
    await page.waitForTimeout(2500);
    const afterUp = await counter(page);
    note('remoteKeys', { first, afterDown, afterUp });
    expect.soft(afterDown, 'Page Down moves to the next stop').not.toBe(first);
    expect.soft(afterUp, 'Page Up goes back to it').toBe(first);
    const counts = [await counter(page)];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(1500);
      counts.push(await counter(page));
    }
    await pictureDeck(page, 'draw-2-last-stop');
    note('counter', counts);
    expect.soft(new Set(counts).size, '→ changes the stop').toBeGreaterThan(2);
    // A lost WebGL context (a driver reset, a browser restarting its GPU process): the deck must draw again.
    const restored = await page.evaluate(async () => {
      const canvas = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
      const lose = canvas?.getContext('webgl2')?.getExtension('WEBGL_lose_context');
      if (!lose) return false;
      lose.loseContext();
      await new Promise((done) => setTimeout(done, 500));
      lose.restoreContext();
      await new Promise((done) => setTimeout(done, 2000));
      return true;
    });
    const afterLoss = await pictureDeck(page, 'draw-3-after-context-loss');
    note('afterContextLoss', { restored, ...afterLoss });
    if (restored) expect.soft(afterLoss.colors, 'the deck draws again after a lost WebGL context').toBeGreaterThan(3);
  } finally {
    await close(running);
  }
});

test('a talk is recorded with the keys and listed', async () => {
  const { deck, recordings } = workspace('record');
  let running: Running | null = null;
  try {
    running = await launch(deck, 'record');
    const { page } = running;
    note('dialog', await recordTalk(page, 2));
    const zip = await savedTalk(recordings);
    const talk = zip.replace(/\.zip$/, '');
    note('files', listing(recordings));
    note('entries', await zipEntries(join(recordings, zip)));
    await page.reload();
    await page.waitForFunction(() => /\d/.test(document.querySelector('.counter')?.textContent ?? ''), null, { timeout: 120_000 });
    const index = await waitFor('index.json listing the talk', () => readIndex(recordings).find((entry) => entry.name === talk), 30);
    note('index', index);
    expect.soft(listing(recordings).filter((file) => /\.(journal|side)$/.test(file)), 'no journal or side file left').toEqual([]);
    expect.soft(index.duration ?? 0, 'the talk has a duration').toBeGreaterThan(0);
    expect.soft(lockErrors(join(RESULTS, 'app-record.log')), 'no locked files').toEqual([]);
  } finally {
    await close(running);
  }
});

test('a talk cut off by a crash is listed and recovered', async () => {
  const { deck, recordings } = workspace('crash');
  let running: Running | null = null;
  try {
    running = await launch(deck, 'crash');
    note('dialog', await recordTalk(running.page, 1, { stop: false }));
    await running.page.waitForTimeout(5000);
    const journal = await waitFor('the journal of the talk being written', () => listing(recordings).find((file) => file.endsWith('.journal')), 30);
    note('journal', JSON.parse(readFileSync(join(recordings, journal), 'utf8')));
    note('beforeCrash', listing(recordings));
    // A crash: the whole app ends at once, as the Linux test's kill -9 did.
    execSync(`taskkill /F /T /PID ${running.pid}`, { stdio: 'ignore' });
    running = null;
    await new Promise((done) => setTimeout(done, 3000));
    note('afterCrash', listing(recordings));
    running = await launch(deck, 'crash');
    const talk = journal.replace(/\.zip\.journal$|\.journal$/, '');
    const index = await waitFor('index.json listing the cut-off talk', () => readIndex(recordings).find((entry) => talk.startsWith(entry.name) || entry.name.startsWith(talk)), 60);
    note('index', readIndex(recordings));
    note('afterRestart', listing(recordings));
    const zip = listing(recordings).find((file) => file.endsWith('.zip'));
    note('entries', zip ? await zipEntries(join(recordings, zip)) : null);
    expect.soft(index, 'the cut-off talk is listed').toBeTruthy();
    expect.soft(zip && (await zipEntries(join(recordings, zip))), 'its zip reads').toBeTruthy();
    const talkButtons = await running.page.evaluate(() => [...document.querySelectorAll('button')].map((button) => button.textContent ?? '').filter((text) => /Talk/.test(text)));
    note('talkButtons', talkButtons);
    expect.soft(lockErrors(join(RESULTS, 'app-crash.log')), 'no locked files').toEqual([]);
  } finally {
    await close(running);
  }
});

/** Record a talk, then make its video with the button of the talks list; returns the video's file. */
async function renderVideo(tag: string, env: Record<string, string>, extension: string, minutes: number): Promise<void> {
  const { deck, recordings } = workspace(tag);
  let running: Running | null = null;
  try {
    running = await launch(deck, tag, { env });
    const { page } = running;
    await recordTalk(page, 2);
    // Reloaded while the talk is still being saved, the page would not list it until the next start.
    const zip = await savedTalk(recordings);
    const talk = zip.replace(/\.zip$/, '');
    await page.reload();
    await page.waitForFunction(() => /\d/.test(document.querySelector('.counter')?.textContent ?? ''), null, { timeout: 120_000 });
    // The list opens once the page has read the talks (a ▶ Talk button shows then); its button sits in a menu.
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some((button) => /^▶ Talk$/.test(button.textContent?.trim() ?? '')), null, { timeout: 30_000 }).catch(() => undefined);
    await page.evaluate(() => (document.querySelector('.talks-button') as HTMLButtonElement).click());
    await page.waitForFunction(() => Boolean(document.querySelector('table.talks .video-button')), null, { timeout: 30_000 }).catch(() => undefined);
    await page.screenshot({ path: join(RESULTS, `${tag}-talks.png`) });
    // What the list offers, and what the page can film with: the button stays hidden without either.
    const offered = await page.evaluate(() => {
      const button = document.querySelector('table.talks .video-button') as HTMLButtonElement | null;
      const dialog = document.querySelector('table.talks')?.closest('dialog') as HTMLDialogElement | null;
      return {
        dialogOpen: dialog?.open ?? null,
        dialogText: dialog?.innerText.replace(/\s+/g, ' ').slice(0, 600) ?? null,
        button: button ? { hidden: button.hidden, disabled: button.disabled, text: button.textContent, title: button.title, display: getComputedStyle(button).display } : null,
        mediaRecorder: typeof MediaRecorder === 'undefined' ? null : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].map((type) => [type, MediaRecorder.isTypeSupported(type)]),
      };
    });
    note('talksDialog', offered);
    expect(offered.button, 'a video button in the talks list').toBeTruthy();
    expect(offered.button!.hidden, 'the video button is shown').toBe(false);
    // Every text the header shows (notices last a few seconds), to tell what the export said.
    await page.evaluate(() => {
      const state = window as unknown as { __notices: string[] };
      state.__notices = [];
      const node = document.querySelector('.state');
      if (node) new MutationObserver(() => state.__notices.push(`${(performance.now() / 1000).toFixed(1)} ${node.textContent}`)).observe(node, { childList: true, characterData: true, subtree: true });
    });
    await page.locator('table.talks .video-button').first().click();
    const started = Date.now();
    const said = () => page.evaluate(() => (window as unknown as { __notices?: string[] }).__notices ?? []);
    // What the page said, and what its media elements did, when no video comes.
    const stuck = async () => {
      note('notices', await said());
      note('media', await page.evaluate(() => [...document.querySelectorAll('audio, video')].map((media) => ({
        tag: media.tagName, src: (media as HTMLMediaElement).currentSrc.slice(0, 120), readyState: (media as HTMLMediaElement).readyState,
        networkState: (media as HTMLMediaElement).networkState, paused: (media as HTMLMediaElement).paused, error: (media as HTMLMediaElement).error?.code ?? null,
      }))));
      await page.screenshot({ path: join(RESULTS, `${tag}-stuck.png`) });
    };
    if (extension === 'webm') {
      // Made in the page from the list of talks, the video is kept in the page for the session, not
      // written to recordings/: Rendered video, in the list, plays it and downloads it.
      try {
        await waitFor('the page to say the video is ready', async () => (await said()).some((text) => /The video is ready|Export failed/.test(text)), minutes * 60);
      } catch (error) {
        await stuck();
        throw error;
      }
      note('seconds', Math.round((Date.now() - started) / 1000));
      note('notices', await said());
      expect((await said()).some((text) => /The video is ready/.test(text)), 'the page made the video').toBe(true);
      await page.evaluate(() => (document.querySelector('.talks-button') as HTMLButtonElement).click());
      const rendered = page.locator('table.talks .video-button', { hasText: /Rendered video/ }).first();
      await rendered.waitFor({ timeout: 30_000 });
      await rendered.click();
      const kept = await page.waitForFunction(async () => {
        const shown = [...document.querySelectorAll('dialog[open] video')].find((element) => (element as HTMLVideoElement).src.startsWith('blob:')) as HTMLVideoElement | undefined;
        if (!shown) return null;
        const bytes = new Uint8Array(await (await fetch(shown.src)).arrayBuffer());
        return { size: bytes.length, head: [...bytes.slice(0, 4)].map((byte) => byte.toString(16).padStart(2, '0')).join('') };
      }, null, { timeout: 30_000 });
      const video = (await kept.jsonValue()) as { size: number; head: string };
      note('video', video);
      await page.screenshot({ path: join(RESULTS, `${tag}-rendered.png`) });
      expect.soft(video.head, 'a WebM video').toBe('1a45dfa3');
      expect.soft(video.size, 'the video is not empty').toBeGreaterThan(10_000);
      return;
    }
    let video: string;
    try {
      video = await waitFor(`${talk}.video.${extension}`, () => listing(recordings).find((file) => file === `${talk}.video.${extension}`), minutes * 60);
    } catch (error) {
      await stuck();
      throw error;
    }
    // The file may still grow: wait until its size holds.
    let size = -1;
    while (statSync(join(recordings, video)).size !== size) {
      size = statSync(join(recordings, video)).size;
      await new Promise((done) => setTimeout(done, 2000));
    }
    note('seconds', Math.round((Date.now() - started) / 1000));
    note('video', { file: video, size, kind: videoKind(join(recordings, video)) });
    note('files', listing(recordings));
    const job = listing(recordings).find((file) => file.endsWith('.render.json'));
    if (job) note('job', JSON.parse(readFileSync(join(recordings, job), 'utf8')));
    expect.soft(videoKind(join(recordings, video)), 'the video is what its name says').toBe(extension);
    expect.soft(size, 'the video is not empty').toBeGreaterThan(10_000);
    await pictureDeck(page, `${tag}-after`);
  } finally {
    await close(running);
  }
}

test('a talk becomes a WebM video in the page, without ffmpeg', async () => {
  note('ffmpeg', ffmpegOnPath());
  await renderVideo('webm', { PATH: pathWithoutFfmpeg() }, 'webm', 2);
});

test('a talk becomes an MP4 video through the render endpoint, with ffmpeg', async () => {
  const ffmpeg = ffmpegOnPath();
  note('ffmpeg', ffmpeg);
  test.skip(!ffmpeg, 'the runner has no ffmpeg on its PATH');
  await renderVideo('mp4', {}, 'mp4', 10);
});

test('an export to one HTML file opens in Edge', async () => {
  const { folder, deck } = workspace('export');
  const output = join(folder, 'build out');
  const printed = execFileSync(process.execPath, [join(ROOT, 'bin', 'zoomdown.mjs'), 'build', deck, '-o', output, '--one-file'], { cwd: folder, encoding: 'utf8', timeout: 5 * 60 * 1000 });
  writeFileSync(join(RESULTS, 'export.log'), printed);
  note('files', listing(output));
  const html = listing(output).find((file) => file.endsWith('.html'));
  expect(html, 'an HTML file').toBeTruthy();
  // First Edge as it comes; if it draws nothing for want of WebGL (a runner has no graphics card),
  // again with Chromium's software WebGL, to tell the export apart from the runner.
  for (const args of [[], ['--enable-unsafe-swiftshader']]) {
    const tag = args.length ? 'export-edge-swiftshader' : 'export-edge';
    const drawn = await openExport(join(output, html!), tag, args);
    if (drawn) break;
  }
});

/** Open an exported page in Edge, picture it, step once; returns whether it drew. */
async function openExport(file: string, tag: string, args: string[]): Promise<boolean> {
  const browser = await chromium.launch({ channel: 'msedge', args });
  const messages: string[] = [];
  try {
    const page = await browser.newPage();
    page.on('console', (message) => messages.push(`[${message.type()}] ${message.text()}`));
    page.on('pageerror', (error) => messages.push(`[error] ${error.message}`));
    await page.goto(pathToFileURL(file).href);
    await page.waitForFunction(() => /\d/.test(document.querySelector('.counter')?.textContent ?? '') || Boolean(document.querySelector('p.error:not([hidden])')), null, { timeout: 120_000 });
    const webgl = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const debug = gl?.getExtension('WEBGL_debug_renderer_info');
      return gl ? { webgl2: true, renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) } : { webgl2: false };
    });
    note(`${tag} webgl`, webgl);
    note(`${tag} error`, await page.evaluate(() => {
      const node = document.querySelector('p.error') as HTMLElement | null;
      return node && !node.hidden ? node.textContent : null;
    }));
    // The first frame may come a moment after the counter: wait up to 15 s for a picture with something in it.
    let picture = await pictureDeck(page, tag);
    for (let i = 0; i < 15 && picture.colors <= 3; i++) {
      await page.waitForTimeout(1000);
      picture = await pictureDeck(page, tag);
    }
    note(`${tag} picture`, picture);
    const before = await counter(page);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(1500);
    note(`${tag} counter`, [before, await counter(page)]);
    await pictureDeck(page, `${tag}-second-stop`);
    expect.soft(await counter(page), '→ moves in the export').not.toBe(before);
    // Without WebGL the next attempt tells; with it, a blank deck is a failure of the export.
    if (webgl.webgl2 || args.length) expect.soft(picture.colors, `the exported deck is not blank (${tag})`).toBeGreaterThan(3);
    return picture.colors > 3;
  } finally {
    writeFileSync(join(RESULTS, `${tag}-console.log`), messages.join('\n'));
    await browser.close();
  }
}

/** A fake release, newer than any, served from this process; the first answer waits, so that the dialogs are stubbed first. */
async function fakeRelease(): Promise<{ server: Server; feed: string; assets: Record<string, Buffer> }> {
  const assets: Record<string, Buffer> = { 'ZoomDown.Setup.99.0.0.exe': randomBytes(150_000), 'ZoomDown.99.0.0.exe': randomBytes(120_000) };
  const server = createServer((request, response) => {
    const name = decodeURIComponent((request.url ?? '').slice(1));
    if (name === 'release.json') {
      setTimeout(() => {
        const port = (server.address() as { port: number }).port;
        response.setHeader('Content-Type', 'application/json');
        response.end(JSON.stringify({
          tag_name: 'v99.0.0',
          name: 'ZoomDown 99.0.0',
          html_url: `http://127.0.0.1:${port}/notes`,
          body: 'A test release.',
          draft: false,
          prerelease: false,
          assets: Object.entries(assets).map(([asset, body]) => ({ name: asset, size: body.length, browser_download_url: `http://127.0.0.1:${port}/${encodeURIComponent(asset)}`, digest: `sha256:${createHash('sha256').update(body).digest('hex')}` })),
        }));
      }, 15_000);
      return;
    }
    const body = assets[name];
    if (!body) {
      response.statusCode = 404;
      response.end();
      return;
    }
    response.setHeader('Content-Length', String(body.length));
    response.end(body);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return { server, feed: `http://127.0.0.1:${(server.address() as { port: number }).port}/release.json`, assets };
}

function appData(): string {
  return join(process.env.APPDATA ?? '', 'zoomdown');
}

test('updates: an installed copy downloads the installer and asks before installing', async () => {
  test.skip(!WINDOWS, 'Windows only');
  const { deck } = workspace('update-nsis');
  const { server, feed, assets } = await fakeRelease();
  const uninstaller = join(dirname(EXE), 'Uninstall ZoomDown.exe');
  rmSync(join(appData(), 'updates'), { recursive: true, force: true });
  rmSync(join(appData(), 'update.json'), { force: true });
  writeFileSync(uninstaller, '');
  let running: Running | null = null;
  try {
    running = await launch(deck, 'update-nsis', { env: { ZOOMDOWN_UPDATE_FEED: feed }, answers: ['Download in the Background', 'Later'] });
    const seen = await waitFor('two update dialogs', async () => ((await boxes(running!.app)).length >= 2 ? boxes(running!.app) : null), 120);
    note('dialogs', seen);
    const file = join(appData(), 'updates', 'ZoomDown.Setup.99.0.0.exe');
    note('updates', listing(join(appData(), 'updates')));
    expect.soft(seen[0].buttons, 'the offer to download').toContain('Download in the Background');
    expect.soft(seen[0].detail ?? '', 'what the installer does').toMatch(/installer|background|ask before installing/i);
    expect.soft(seen[1].buttons, 'the offer to install').toEqual(['Install and Restart', 'Later']);
    expect.soft(existsSync(file) && statSync(file).size, 'the installer is downloaded whole').toBe(assets['ZoomDown.Setup.99.0.0.exe'].length);
    const label = await running.app.evaluate(({ Menu }) => {
      const find = (items: Electron.MenuItem[]): string | null => {
        for (const item of items) {
          if (/Install ZoomDown|Check for Updates|Downloading/.test(item.label)) return item.label;
          const inner = item.submenu ? find(item.submenu.items) : null;
          if (inner) return inner;
        }
        return null;
      };
      return find(Menu.getApplicationMenu()?.items ?? []);
    });
    note('menu', label);
    expect.soft(label, 'the menu offers the install').toMatch(/Install ZoomDown 99\.0\.0/);
  } finally {
    await close(running);
    rmSync(uninstaller, { force: true });
    server.close();
  }
});

test('updates: the portable program downloads the new one to Downloads', async () => {
  test.skip(!WINDOWS, 'Windows only');
  const { folder, deck } = workspace('update-portable');
  const { server, feed, assets } = await fakeRelease();
  rmSync(join(appData(), 'updates'), { recursive: true, force: true });
  rmSync(join(appData(), 'update.json'), { force: true });
  let running: Running | null = null;
  try {
    running = await launch(deck, 'update-portable', { env: { ZOOMDOWN_UPDATE_FEED: feed, PORTABLE_EXECUTABLE_FILE: join(folder, 'ZoomDown 0.9.12.exe') }, answers: ['Download in the Background', 'Later'] });
    const seen = await waitFor('two update dialogs', async () => ((await boxes(running!.app)).length >= 2 ? boxes(running!.app) : null), 120);
    note('dialogs', seen);
    const downloads = await running.app.evaluate(({ app }) => app.getPath('downloads'));
    const file = join(downloads, 'ZoomDown.99.0.0.exe');
    note('downloads', listing(downloads));
    expect.soft(seen[0].detail ?? '', 'the portable program goes to Downloads').toMatch(/Downloads/);
    expect.soft(existsSync(file) && statSync(file).size, 'the new program is downloaded whole').toBe(assets['ZoomDown.99.0.0.exe'].length);
    rmSync(file, { force: true });
  } finally {
    await close(running);
    server.close();
  }
});

test.afterAll(() => {
  // What the app keeps in its data folder, without its caches.
  const data = appData();
  if (!existsSync(data)) return;
  const copy = join(RESULTS, 'userData');
  cpSync(data, copy, { recursive: true, filter: (source) => !/vite-cache|Cache|GPUCache|Code Cache|blob_storage/.test(source) });
});
