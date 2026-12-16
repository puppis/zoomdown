import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Slide } from '../src/slides';
import { defineDeck } from '../src/deck';
import { PlayerUI, editsText } from '../src/player/ui';
import * as settingsModule from '../src/player/settings';
import { isRemotePage, remotePage, REMOTE_PAGE } from '../desktop/remote.mjs';
import { PACKED } from '../scripts/app-install.mjs';

// The keys of presenter remotes in the player: Page Down and Page Up move, F5 goes full screen.

/** Whether the page runs under the preview server, as the tests choose. */
const server = vi.hoisted(() => ({ available: false }));
vi.mock('../src/player/server', async (original) => ({ ...(await original<typeof import('../src/player/server')>()), serverAvailable: () => server.available }));

const deck = defineDeck({ title: 'Remote keys', deck: () => new Slide('root'), background: '#ffffff', foreground: '#000000' });
const ROOT = join(__dirname, '..');
let ui: PlayerUI;
let host: HTMLElement;

/** Build the player on the settings saved in this browser. */
const start = () => {
  host = document.createElement('div');
  document.body.append(host);
  ui = new PlayerUI(host, deck, { useLocation: false });
};

beforeEach(() => {
  localStorage.clear();
  server.available = false;
});
afterEach(() => {
  ui?.dispose();
  host?.remove();
});

/** The actions the player runs, without running them. */
function actionsRun(): string[] {
  const run: string[] = [];
  vi.spyOn(ui as unknown as { _runAction: (action: string) => void }, '_runAction').mockImplementation((action) => void run.push(action));
  return run;
}

const press = (target: EventTarget, key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};

describe('a presenter remote', () => {
  it('moves through the deck with Page Down and Page Up, and toggles full screen with F5 without reloading the page', () => {
    start();
    const run = actionsRun();
    const keys = [press(document, 'PageDown'), press(document, 'PageUp'), press(document, 'F5'), press(document, 'F5', { shiftKey: true }), press(document, 'Escape')];
    expect(run).toEqual(['next', 'previous', 'fullscreen', 'fullscreen', 'exit']);
    // The deck took the keys: the browser neither scrolls nor reloads.
    expect(keys.every((event) => event.defaultPrevented)).toBe(true);
  });

  it('leaves F5 to the browser in a deck without full screen, which then reloads the page', () => {
    host = document.createElement('div');
    document.body.append(host);
    ui = new PlayerUI(host, deck, { useLocation: false, features: { fullscreen: false } });
    const run = actionsRun();
    const reload = press(document, 'F5');
    expect(run).toEqual([]);
    expect(reload.defaultPrevented).toBe(false);
    // The deck's other keys still work.
    expect(press(document, 'PageDown').defaultPrevented).toBe(true);
    expect(run).toEqual(['next']);
  });

  it('keeps the keys a presenter gave other actions in settings saved before', () => {
    const bindings = JSON.parse(JSON.stringify(settingsModule.defaultSettings().bindings));
    bindings.next = ['ArrowRight', 'Space'];
    bindings.previous = ['ArrowLeft'];
    bindings.fullscreen = ['f'];
    bindings.home = ['Home', 'PageUp'];
    localStorage.setItem('zoomdown:settings', JSON.stringify({ bindings, version: 2 }));
    start();
    const run = actionsRun();
    press(document, 'PageUp');
    press(document, 'PageDown');
    expect(run).toEqual(['home', 'next']);
  });

  it('reaches the deck from the step counter, which keeps the keys that type or edit the number', () => {
    start();
    const run = actionsRun();
    const field = ui.root.querySelector('.counter-input') as HTMLInputElement;
    field.focus();
    for (const key of ['5', 'Backspace', 'ArrowLeft', 'Home', 'End']) {
      const event = press(field, key);
      expect(event.defaultPrevented, key).toBe(false);
      expect(document.activeElement, key).toBe(field);
    }
    expect(run).toEqual([]);
    // A click on the counter, then the remote's next button: the field lets go and the deck moves.
    const next = press(field, 'PageDown');
    expect(run).toEqual(['next']);
    expect(next.defaultPrevented).toBe(true);
    expect(document.activeElement).not.toBe(field);
  });

  it('tells keys that act inside a field from the others', () => {
    const key = (name: string, init: KeyboardEventInit = {}) => editsText(new KeyboardEvent('keydown', { key: name, ...init }));
    for (const name of ['7', 'a', ' ', 'ArrowRight', 'Backspace', 'Enter', 'Escape', 'Tab']) expect(key(name), name).toBe(true);
    expect(key('PageDown', { metaKey: true })).toBe(true);
    for (const name of ['PageDown', 'PageUp', 'F5', 'MediaTrackNext']) expect(key(name), name).toBe(false);
    expect(key('F5', { shiftKey: true })).toBe(false);
  });

  it('is explained in the keyboard settings', () => {
    start();
    const note = ui.root.querySelector('#zd-settings-keyboard .remote-note');
    expect(note?.textContent).toMatch(/Page Down and Page Up/);
    // Without the preview server there is no page to test a remote with.
    expect(note?.querySelector('a')).toBeNull();
    ui.dispose();
    host.remove();
    // With it, the page opens beside the deck.
    server.available = true;
    start();
    const link = ui.root.querySelector('#zd-settings-keyboard .remote-note a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/remote.html');
    expect(link.target).toBe('_blank');
  });
});

describe('the remote test page', () => {
  const page = readFileSync(join(ROOT, 'remote.html'), 'utf8');

  it('uses only what the settings module offers', () => {
    expect(page).toContain("import('/src/player/settings.ts')");
    const used = new Set([...page.matchAll(/zoomdown(?:\?)?\.([A-Za-z_]+)/g)].map((match) => match[1]));
    expect([...used].sort()).toEqual(['ACTIONS', 'POINTER_ACTIONS', 'actionFor', 'describeCombo', 'gestureOf', 'keyCombo', 'loadSettings', 'pointerActionFor']);
    for (const name of used) expect(settingsModule, name).toHaveProperty(name);
  });

  it('is served and packed with the player', () => {
    const json = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    expect(json.files).toContain('remote.html');
    expect(json.build.files).toContain('remote.html');
    expect(PACKED).toContain('remote.html');
  });

  it('opens in the app beside the deck, or from its file without one', () => {
    expect(remotePage('http://127.0.0.1:8765/?deck=talk', '/app')).toEqual({ url: `http://127.0.0.1:8765${REMOTE_PAGE}` });
    expect(remotePage(null, '/app')).toEqual({ file: join('/app', 'remote.html') });
    expect(isRemotePage('http://127.0.0.1:8765/remote.html', 'http://127.0.0.1:8765/?deck=talk')).toBe(true);
    expect(isRemotePage('http://example.com/remote.html', 'http://127.0.0.1:8765/')).toBe(false);
    expect(isRemotePage('http://127.0.0.1:8765/other.html', 'http://127.0.0.1:8765/')).toBe(false);
    expect(isRemotePage('not a url', 'http://127.0.0.1:8765/')).toBe(false);
  });
});
