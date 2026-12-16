import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { askApp } from '../bin/app-socket.mjs';
import { appArguments, NO_APP, showInApp } from '../bin/desktop-app.mjs';
import { parseArgs, UsageError } from '../bin/zoomdown.mjs';
import { checkArguments, lastStops, stopLine } from '../bin/check.mjs';
import { startAppSocket } from '../desktop/app-socket.mjs';
import { ZoomdownTools } from '../bin/mcp.mjs';

const made: string[] = [];
const closers: Array<() => void> = [];
afterEach(() => {
  for (const close of closers.splice(0)) close();
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A socket path of a test's own (a named pipe on Windows). */
function socketPath() {
  if (process.platform === 'win32') return `\\\\.\\pipe\\zoomdown-test-${process.pid}-${made.length}-${Date.now()}`;
  const dir = mkdtempSync(join(tmpdir(), 'zd-sock-'));
  made.push(dir);
  return join(dir, 'app.sock');
}

describe('the running app\'s socket', () => {
  it('answers hello and show, and says so when it does not know a request', async () => {
    const path = socketPath();
    const asked: Array<Record<string, unknown>> = [];
    const socket = await startAppSocket({ version: '1.2.3', path, show: async (request) => { asked.push(request); return { url: 'http://127.0.0.1:8765/?deck=x', network: [], port: 8765, opened: true }; } });
    expect(socket).not.toBeNull();
    closers.push(() => socket?.close());
    expect(await askApp({ op: 'hello' }, { path })).toEqual({ app: 'ZoomDown', version: '1.2.3' });
    expect(await askApp({ op: 'show', deck: '/d/slides.zd', editor: 'emacs' }, { path })).toMatchObject({ url: 'http://127.0.0.1:8765/?deck=x', opened: true });
    expect(asked[0]).toMatchObject({ op: 'show', deck: '/d/slides.zd', editor: 'emacs' });
    // Without windows to lend (no assistant tools here), the assistants' requests are unknown.
    await expect(askApp({ op: 'open' }, { path })).rejects.toThrow('unknown request open');
  });

  it('gives the app\'s own errors back, as errors of the app', async () => {
    const path = socketPath();
    const socket = await startAppSocket({ version: '1', path, show: async () => { throw new Error('ZoomDown can’t open /d/notes.txt as a deck.'); } });
    closers.push(() => socket?.close());
    const error = await askApp({ op: 'show', deck: '/d/notes.txt' }, { path }).catch((problem) => problem);
    expect(error.message).toBe('ZoomDown can’t open /d/notes.txt as a deck.');
    expect(error.fromApp).toBe(true);
  });

  it('lends the assistants\' windows through the same socket', async () => {
    const path = socketPath();
    const handled: Array<Record<string, unknown>> = [];
    let closed = 0;
    const windows = { connect: () => ({ handle: async (message: Record<string, unknown>) => { handled.push(message); return { tab: 1 }; }, close: () => { closed += 1; } }), closeAll: () => undefined };
    const socket = await startAppSocket({ version: '1', path, show: async () => ({}), windows });
    closers.push(() => socket?.close());
    expect(await askApp({ op: 'open' }, { path })).toEqual({ tab: 1 });
    expect(handled[0]).toMatchObject({ op: 'open' });
    // The connection closed, its windows close with it.
    await new Promise((done) => setTimeout(done, 50));
    expect(closed).toBe(1);
  });

  it('hears when an assistant works with the app, until its tools stop', async () => {
    const path = socketPath();
    const counts: number[] = [];
    const socket = await startAppSocket({ version: '1', path, show: async () => ({}), assistants: (count) => counts.push(count) });
    closers.push(() => socket?.close());
    const settle = () => new Promise((done) => setTimeout(done, 80));
    const first = new ZoomdownTools({ socket: path, openSession: async () => { throw new Error('no deck here'); } });
    const second = new ZoomdownTools({ socket: path });
    await first.call('decks', {});
    await first.call('decks', {});
    await second.call('decks', {});
    await settle();
    expect(counts).toEqual([1, 2]);
    await first.close();
    await settle();
    expect(counts).toEqual([1, 2, 1]);
    second.absent();
    await settle();
    expect(counts).toEqual([1, 2, 1, 0]);
    // Plain requests, such as the command's, are no assistant at work.
    await askApp({ op: 'hello' }, { path });
    expect(counts).toEqual([1, 2, 1, 0]);
  });

  it('is no app where nothing listens', async () => {
    expect(await askApp({ op: 'hello' }, { path: socketPath() })).toBeNull();
  });

  it('is taken by one copy of the app only', async () => {
    const path = socketPath();
    const first = await startAppSocket({ version: '1', path, show: async () => ({}) });
    closers.push(() => first?.close());
    expect(await startAppSocket({ version: '1', path, show: async () => ({}) })).toBeNull();
  });
});

describe('zoomdown open shows the deck in the app', () => {
  const answer = { url: 'http://127.0.0.1:8765/?deck=x', network: ['http://192.168.1.5:8765/?deck=x'], port: 8765, opened: true };

  it('in the app that runs, without starting another', async () => {
    let launched = 0;
    const shown = await showInApp({ deck: '/d/slides.zd', editor: 'emacs' }, { ask: async () => answer, find: () => ({ path: '/Applications/ZoomDown.app', own: false }), launch: async () => { launched += 1; } });
    expect(shown).toEqual({ ...answer, started: false });
    expect(launched).toBe(0);
  });

  it('in the app started for it, asked again once it listens', async () => {
    let asks = 0;
    const launches: string[][] = [];
    const ask = async () => (++asks < 3 ? null : answer);
    const shown = await showInApp({ deck: '/d/slides.zd', editor: 'code', local: true }, { ask, find: () => ({ path: '/Applications/ZoomDown.app', own: false }), launch: async (_app, args) => { launches.push(args); }, interval: 1 });
    expect(shown).toEqual({ ...answer, started: true });
    expect(launches).toEqual([['/d/slides.zd', '--editor', 'code', '--local']]);
  });

  it('says how to get the app when there is none', async () => {
    await expect(showInApp({ deck: '/d/slides.zd' }, { ask: async () => null, find: () => null })).rejects.toThrow(NO_APP);
  });

  it('says so when the app that runs is too old to take the request', async () => {
    const old = Object.assign(new Error('unknown request show'), { fromApp: true });
    await expect(showInApp({ deck: '/d/slides.zd' }, { ask: async () => { throw old; } })).rejects.toThrow('older than this command');
  });

  it('gives up when the app started does not answer', async () => {
    await expect(showInApp({ deck: '/d/slides.zd' }, { ask: async () => null, find: () => ({ path: '/opt/ZoomDown/zoomdown', own: false }), launch: async () => undefined, wait: 5, interval: 1 })).rejects.toThrow('did not start within');
  });

  it('passes the options as the app takes them', () => {
    expect(appArguments({ deck: '/d/s.zd', scene: 'Intro', watch: ['/d/data', '/d/pics'], port: 9000 })).toEqual(['/d/s.zd', '--scene', 'Intro', '--watch', '/d/data', '--watch', '/d/pics', '--port', '9000']);
    expect(appArguments({ deck: '/d/s.zd' })).toEqual(['/d/s.zd']);
  });
});

describe('the command\'s options', () => {
  it('keep a deck to this computer, or say what became of the browser\'s', () => {
    expect(parseArgs(['slides.zd', '--local'])).toMatchObject({ local: true, positional: ['slides.zd'] });
    expect(parseArgs(['slides.zd', '--host'])).toMatchObject({ host: true, local: false });
    expect(() => parseArgs(['slides.zd', '--browser'])).toThrow(UsageError);
    expect(() => parseArgs(['slides.zd', '--no-open'])).toThrow(/ZoomDown app now/);
  });

  it('are mistakes the app can show, rather than an end of the program', () => {
    expect(() => parseArgs(['--editor'])).toThrow('--editor needs an editor name or command');
    expect(() => parseArgs(['--port', 'eighty'])).toThrow('--port needs a port number');
    expect(() => parseArgs(['--frobnicate'])).toThrow('unknown option --frobnicate');
    expect(parseArgs(['--help']).help).toBe(true);
  });
});

describe('zoomdown check', () => {
  it('takes a deck and where to put the pictures', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'zd-check-'));
    made.push(dir);
    const deck = join(dir, 'slides.zd');
    (await import('node:fs')).writeFileSync(deck, '::: slide {#a}\n# A\n:::\n');
    const options = await checkArguments([deck, '--shots', join(dir, 'shots'), '--slides', '#a, b']);
    expect(options).toMatchObject({ deck, shots: join(dir, 'shots'), sheets: null });
    expect([...(options.slides ?? [])]).toEqual(['a', 'b']);
    await expect(checkArguments([])).rejects.toThrow('check needs a deck');
    await expect(checkArguments([join(dir, 'none.zd')])).rejects.toThrow('deck not found');
    await expect(checkArguments([deck, '--shots'])).rejects.toThrow('--shots needs a value');
  });

  it('lists the stops and picks the last of each slide for the sheets', () => {
    const stops = [
      { number: 1, slide: 'root', nth: 1, kind: 'enter', view: 1, source: { file: '/d/s.zd', line: 1 } },
      { number: 2, slide: 'a', nth: 1, kind: 'enter', view: 1, source: { file: '/d/s.zd', line: 5 } },
      { number: 3, slide: 'a', nth: 2, kind: 'step', view: 2, source: null },
      { number: 4, slide: 'root', nth: 2, kind: 'return', view: 1, source: null },
    ];
    expect(stopLine('stop-003.png', stops[2])).toBe('stop-003.png  step    #a  view 2');
    expect(stopLine('stop-002.png', stops[1])).toBe('stop-002.png  enter   #a  line 5');
    expect(lastStops(stops).map((stop) => stop.number)).toEqual([4, 3]);
    expect(lastStops(stops, (slide) => slide === 'a').map((stop) => stop.number)).toEqual([3]);
  });
});
