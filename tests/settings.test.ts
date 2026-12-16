import { beforeEach, describe, expect, it } from 'vitest';
import {
  ACTIONS, DEFAULT_POINTER_BINDINGS, DEFAULT_RENDERING, actionFor, sanitizePads, defaultSettings, describeCombo, describeGesture, gestureOf, keyCombo, loadSettings, modifierCombo, pointerActionFor, renderPixelRatio, sanitizeRendering, saveSettings, validGesture,
} from '../src/player/settings';

describe('player settings', () => {
  beforeEach(() => localStorage.clear());

  it('draws with a plain drag, shows the pointer tool on Shift and leaves click-to-advance off by default', () => {
    const settings = defaultSettings();
    expect(settings.pointer).toEqual(DEFAULT_POINTER_BINDINGS);
    expect(pointerActionFor(settings, '')).toBe('pen');
    expect(pointerActionFor(settings, 'Shift')).toBe('pointer');
    expect(pointerActionFor(settings, DEFAULT_POINTER_BINDINGS.edit as string)).toBe('edit');
    expect(['Shift+Meta', 'Shift+Control']).toContain(DEFAULT_POINTER_BINDINGS.edit);
    expect(pointerActionFor(settings, 'Alt')).toBeNull();
    expect(pointerActionFor(settings, 'Shift+Alt')).toBeNull();
    expect(settings.pointer.advance).toBeNull();
    expect(pointerActionFor(settings, 'Control')).toBe('measure');
    expect(settings.pointerMode).toBe('laser');
    expect(settings.markFade).toBe(3);
    expect(settings.bindings.pointer).toEqual(['l']);
  });

  it('turns the spotlight saved by earlier versions, their default, into the laser, and keeps a spotlight chosen since', () => {
    localStorage.setItem('zoomdown:settings', JSON.stringify({ pointerMode: 'spotlight' }));
    expect(loadSettings().pointerMode).toBe('laser');
    const settings = defaultSettings();
    settings.pointerMode = 'spotlight';
    settings.markFade = null;
    saveSettings(settings);
    const loaded = loadSettings();
    expect(loaded.pointerMode).toBe('spotlight');
    expect(loaded.markFade).toBeNull();
    localStorage.setItem('zoomdown:settings', JSON.stringify({ version: 2, markFade: 7 }));
    expect(loadSettings().markFade).toBe(3);
  });

  it('has a key for the fifth pen color and saves the whiteboard with the usual save keys, which settings saved before keep', () => {
    localStorage.setItem('zoomdown:settings', JSON.stringify({ bindings: { color4: ['4'], screen: ['s'] } }));
    const loaded = loadSettings();
    expect(actionFor(loaded, '5')).toBe('color5');
    expect(actionFor(loaded, 'Meta+s')).toBe('saveBoard');
    expect(actionFor(loaded, 'Control+s')).toBe('saveBoard');
    expect(actionFor(loaded, 's')).toBe('screen');
    expect(ACTIONS.some((action) => action.name === 'saveBoard')).toBe(true);
  });

  it('resolves a key within the groups asked for, the first group first, so that the arrows serve the deck, the whiteboard and a playback', () => {
    const settings = defaultSettings();
    expect(actionFor(settings, 'ArrowLeft')).toBe('previous');
    expect(actionFor(settings, 'ArrowLeft', ['board', 'deck'])).toBe('boardLeft');
    expect(actionFor(settings, 'ArrowLeft', ['playback'])).toBe('seekBack');
    expect(actionFor(settings, 'Space', ['playback'])).toBe('playPause');
    expect(actionFor(settings, 'f', ['playback'])).toBeNull();
    expect(actionFor(settings, 'd', ['board', 'deck'])).toBe('draw');
    // Within a group a key serves one action.
    for (const group of ['deck', 'board', 'playback'] as const) {
      const seen = new Map<string, string>();
      for (const action of ACTIONS.filter((info) => info.group === group)) {
        for (const combo of settings.bindings[action.name]) {
          expect(seen.get(combo), `${combo} in ${group}`).toBeUndefined();
          seen.set(combo, action.name);
        }
      }
    }
  });

  it('keeps the trusted tablets, dropping corrupt entries and duplicates, and starts with none', () => {
    expect(defaultSettings().pads).toEqual({ trusted: [], notes: true });
    expect(sanitizePads(undefined)).toEqual({ trusted: [], notes: true });
    expect(sanitizePads({ trusted: 'no' })).toEqual({ trusted: [], notes: true });
    const pads = sanitizePads({ trusted: [{ id: 'a1', name: 'iPad', since: '2026-11-14T10:00:00.000Z' }, { id: 'a1', name: 'twice' }, { name: 'nameless' }, { id: 'b2' }] });
    expect(pads.trusted).toEqual([{ id: 'a1', name: 'iPad', since: '2026-11-14T10:00:00.000Z' }, { id: 'b2', name: 'Tablet', since: '' }]);
    saveSettings({ ...defaultSettings(), pads });
    expect(loadSettings().pads).toEqual(pads);
  });

  it('normalizes held modifiers in a fixed order', () => {
    expect(modifierCombo({ shiftKey: false, ctrlKey: false, altKey: false, metaKey: false })).toBe('');
    expect(modifierCombo({ shiftKey: true, ctrlKey: true, altKey: false, metaKey: false })).toBe('Shift+Control');
    expect(modifierCombo({ shiftKey: true, ctrlKey: false, altKey: false, metaKey: true })).toBe('Shift+Meta');
  });

  it('reads a gesture from a press of the mouse: the keys held and the button', () => {
    const press = (button: number, keys: Partial<Record<'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey', boolean>> = {}) =>
      gestureOf({ shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, ...keys, button });
    expect(press(0)).toBe('');
    expect(press(0, { metaKey: true, shiftKey: true })).toBe('Shift+Meta');
    expect(press(1)).toBe('Middle');
    expect(press(2, { altKey: true })).toBe('Alt+Right');
    // The back and forward buttons and a pen's eraser have uses of their own.
    for (const button of [3, 4, 5]) expect(press(button)).toBeNull();
  });

  it('names gestures by how the mouse is used', () => {
    expect(describeGesture(null, 'click')).toBe('Off');
    expect(describeGesture('', 'drag')).toBe('Plain drag');
    expect(describeGesture('', 'hold')).toBe('Hover');
    expect(describeGesture('Shift', 'hold')).toMatch(/^Hold (Shift|⇧)$/);
    expect(describeGesture('Shift+Meta', 'click')).toMatch(/^(Shift\+Win|⇧⌘) \+ click$/);
    expect(describeGesture('Middle', 'click')).toBe('Middle click');
    expect(describeGesture('Alt+Right', 'click')).toMatch(/^(Alt|⌥) \+ right click$/);
  });

  it('takes any keys in their order for a gesture, and another button for clicks only', () => {
    for (const gesture of ['', 'Shift+Meta', 'Shift+Control+Alt+Meta', 'Middle', 'Shift+Right']) expect(validGesture('edit', gesture)).toBe(true);
    for (const gesture of ['Meta+Shift', 'Shift+Shift', 'Back', 'Right+Shift', 'Shift+', 'Hyper', 'Middle+Right']) expect(validGesture('edit', gesture), gesture).toBe(false);
    for (const action of ['pen', 'pointer'] as const) {
      expect(validGesture(action, 'Shift+Meta')).toBe(true);
      expect(validGesture(action, 'Middle')).toBe(false);
    }
  });

  it('gives a gesture newer than the saved settings its default, unless one of theirs has its keys', () => {
    localStorage.setItem('zoomdown:settings', JSON.stringify({ pointer: { pen: '', pointer: 'Shift', advance: null, edit: 'Meta' } }));
    expect(loadSettings().pointer.measure).toBe('Control');
    localStorage.setItem('zoomdown:settings', JSON.stringify({ pointer: { pen: '', pointer: 'Shift', advance: null, edit: 'Control' } }));
    expect(loadSettings().pointer).toEqual({ pen: '', pointer: 'Shift', advance: null, edit: 'Control', measure: null });
  });

  it('moves settings saved with the former defaults, never customized, to the new ones', () => {
    for (const pointer of [{ pen: '', pointer: 'Shift', advance: null, edit: 'Alt' }, { pen: '', pointer: 'Shift', advance: null, edit: 'Alt', measure: 'Control' }]) {
      localStorage.setItem('zoomdown:settings', JSON.stringify({ pointer }));
      expect(loadSettings().pointer).toEqual(DEFAULT_POINTER_BINDINGS);
    }
    // One gesture changed: they are the author's own.
    localStorage.setItem('zoomdown:settings', JSON.stringify({ pointer: { pen: '', pointer: 'Shift', advance: 'Middle', edit: 'Alt' } }));
    expect(loadSettings().pointer.edit).toBe('Alt');
  });

  it('keeps saved gestures with a pair of keys or a button', () => {
    const settings = defaultSettings();
    settings.pointer = { pen: '', pointer: 'Shift', advance: 'Middle', edit: 'Shift+Meta', measure: 'Shift+Control' };
    saveSettings(settings);
    expect(loadSettings().pointer).toEqual(settings.pointer);
    localStorage.setItem('zoomdown:settings', JSON.stringify({ pointer: { pen: 'Middle' } }));
    expect(loadSettings().pointer.pen).toBe('');
  });

  it('keeps valid saved gestures and the pointer mode, ignoring corrupt values', () => {
    const settings = defaultSettings();
    settings.pointer = { pen: 'Control', pointer: 'Shift', advance: null, edit: 'Alt', measure: 'Meta' };
    settings.pointerMode = 'laser';
    saveSettings(settings);
    const loaded = loadSettings();
    expect(loaded.pointer).toEqual({ pen: 'Control', pointer: 'Shift', advance: null, edit: 'Alt', measure: 'Meta' });
    expect(loaded.pointerMode).toBe('laser');
    localStorage.setItem('zoomdown:settings', JSON.stringify({ pointer: { pen: 'Hyper' }, pointerMode: 'torch' }));
    const fallback = loadSettings();
    expect(fallback.pointer.pen).toBe('');
    expect(fallback.pointerMode).toBe('laser');
  });
});

describe('key combinations', () => {
  it('names an Alt combination by the physical key, since macOS types another character with Alt held', () => {
    expect(keyCombo(new KeyboardEvent('keydown', { key: 'ß', code: 'KeyS', altKey: true }))).toBe('Alt+s');
    expect(keyCombo(new KeyboardEvent('keydown', { key: 's', code: 'KeyS' }))).toBe('s');
    expect(keyCombo(new KeyboardEvent('keydown', { key: 'S', code: 'KeyS', shiftKey: true }))).toBe('Shift+s');
  });
});

describe('key defaults that changed', () => {
  beforeEach(() => localStorage.clear());

  it('moves a saved setup with the former default keys to the new ones, and keeps customized keys', () => {
    const former = defaultSettings();
    former.bindings.replay = ['r'];
    former.bindings.record = ['Shift+r'];
    former.bindings.print = ['Shift+p', 'Meta+p', 'Control+p'];
    saveSettings(former);
    const migrated = loadSettings();
    expect(migrated.bindings.record).toEqual(['r']);
    expect(migrated.bindings.replay).toEqual(['a']);
    expect(migrated.bindings.print).toEqual(['p', 'Meta+p', 'Control+p']);
    former.bindings.record = ['Shift+r', 'x'];
    saveSettings(former);
    expect(loadSettings().bindings.record).toEqual(['Shift+r', 'x']);
    expect(loadSettings().bindings.replay).toEqual(['r']);
    // A setup saved before printing existed still moves the recording keys.
    const older = defaultSettings();
    older.bindings.replay = ['r'];
    older.bindings.record = ['Shift+r'];
    const { print: _print, ...withoutPrint } = older.bindings;
    localStorage.setItem('zoomdown:settings', JSON.stringify({ ...older, bindings: withoutPrint }));
    const moved = loadSettings();
    expect(moved.bindings.record).toEqual(['r']);
    expect(moved.bindings.replay).toEqual(['a']);
  });
});

describe('presenter remotes', () => {
  beforeEach(() => localStorage.clear());

  /** Settings as an earlier version saved them: the keys of then, and its version number (none before version 2). */
  const savedBefore = (change: (bindings: Record<string, string[]>) => void = () => undefined, version: number | null = 2) => {
    const bindings: Record<string, string[]> = JSON.parse(JSON.stringify(defaultSettings().bindings));
    bindings.next = ['ArrowRight', 'Space'];
    bindings.previous = ['ArrowLeft'];
    bindings.fullscreen = ['f'];
    change(bindings);
    localStorage.setItem('zoomdown:settings', JSON.stringify({ bindings, ...(version === null ? {} : { version }) }));
  };
  const remoteKey = (key: string, shiftKey = false) => keyCombo(new KeyboardEvent('keydown', { key, code: key, shiftKey }));

  it('moves with Page Down and Page Up, and goes full screen with the start button, by default', () => {
    expect(remoteKey('PageDown')).toBe('PageDown');
    expect(remoteKey('PageUp')).toBe('PageUp');
    expect(remoteKey('F5', true)).toBe('Shift+F5');
    const settings = defaultSettings();
    expect(actionFor(settings, 'PageDown')).toBe('next');
    expect(actionFor(settings, 'PageUp')).toBe('previous');
    expect(actionFor(settings, 'F5')).toBe('fullscreen');
    expect(actionFor(settings, 'Shift+F5')).toBe('fullscreen');
    expect(actionFor(settings, 'Escape')).toBe('exit');
    // The whiteboard leaves them to the deck; a recorded talk keeps full screen only.
    expect(actionFor(settings, 'PageDown', ['board', 'deck'])).toBe('next');
    expect(actionFor(settings, 'PageDown', ['playback'])).toBeNull();
    expect(describeCombo('PageDown')).toBe('Page Down');
    expect(describeCombo('PageUp')).toBe('Page Up');
  });

  it('gives settings saved before the keys of remotes, whether customized or not', () => {
    savedBefore();
    let loaded = loadSettings();
    expect(loaded.bindings.next).toEqual(['ArrowRight', 'Space', 'PageDown']);
    expect(loaded.bindings.previous).toEqual(['ArrowLeft', 'PageUp']);
    expect(loaded.bindings.fullscreen).toEqual(['f', 'F5', 'Shift+F5']);
    // Settings saved before versions were noted, too.
    savedBefore(() => undefined, null);
    expect(loadSettings().bindings.next).toEqual(['ArrowRight', 'Space', 'PageDown']);
    // A customized action keeps its own keys, and gets the remote's besides.
    savedBefore((bindings) => {
      bindings.next = ['Enter'];
      bindings.previous = [];
    });
    loaded = loadSettings();
    expect(loaded.bindings.next).toEqual(['Enter', 'PageDown']);
    expect(loaded.bindings.previous).toEqual(['PageUp']);
  });

  it('leaves a remote key to the action a presenter gave it', () => {
    savedBefore((bindings) => {
      bindings.home = ['Home', 'PageUp'];
      bindings.export = ['F5'];
    });
    const loaded = loadSettings();
    expect(actionFor(loaded, 'PageUp')).toBe('home');
    expect(loaded.bindings.previous).toEqual(['ArrowLeft']);
    expect(actionFor(loaded, 'F5')).toBe('export');
    expect(loaded.bindings.fullscreen).toEqual(['f', 'Shift+F5']);
    expect(actionFor(loaded, 'PageDown')).toBe('next');
    // A key in another group (the whiteboard's) does not keep it from the deck, as with the arrows.
    savedBefore((bindings) => {
      bindings.boardDown = ['ArrowDown', 'PageDown'];
    });
    const board = loadSettings();
    expect(actionFor(board, 'PageDown')).toBe('next');
    expect(actionFor(board, 'PageDown', ['board', 'deck'])).toBe('boardDown');
  });

  it('keeps a remote key away once the presenter removed it', () => {
    const settings = defaultSettings();
    settings.bindings.next = settings.bindings.next.filter((key) => key !== 'PageDown');
    saveSettings(settings);
    expect(loadSettings().bindings.next).toEqual(['ArrowRight', 'Space']);
    expect(actionFor(loadSettings(), 'PageDown')).toBeNull();
    // Saved again, the settings stay as they are.
    saveSettings(loadSettings());
    expect(loadSettings().bindings.next).toEqual(['ArrowRight', 'Space']);
  });

  it('restores the keys of remotes with the default keys', () => {
    savedBefore((bindings) => {
      bindings.next = ['Enter'];
    });
    const loaded = loadSettings();
    loaded.bindings = defaultSettings().bindings;
    saveSettings(loaded);
    expect(loadSettings().bindings.next).toEqual(['ArrowRight', 'Space', 'PageDown']);
  });
});

describe('rendering settings', () => {
  it('keeps valid rendering choices and drops the rest', () => {
    expect(sanitizeRendering(null)).toEqual(DEFAULT_RENDERING);
    expect(sanitizeRendering({ antialias: false, resolution: 2 })).toEqual({ ...DEFAULT_RENDERING, antialias: false, resolution: 2 });
    expect(sanitizeRendering({ antialias: 'no', resolution: 3 })).toEqual(DEFAULT_RENDERING);
    const rendering = (resolution: 'auto' | 1 | 2) => ({ ...DEFAULT_RENDERING, resolution });
    expect(renderPixelRatio(rendering(1))).toBe(1);
    expect(renderPixelRatio(rendering(2))).toBe(2);
    expect(renderPixelRatio(rendering('auto'))).toBe(Math.min(window.devicePixelRatio || 1, 2));
  });

  it('draws with all the pixels while moving and with slide pictures unless told otherwise', () => {
    expect(DEFAULT_RENDERING.fewerPixelsMoving).toBe(false);
    expect(DEFAULT_RENDERING.slidePictures).toBe(true);
    expect(sanitizeRendering({ fewerPixelsMoving: true, slidePictures: false })).toEqual({ ...DEFAULT_RENDERING, fewerPixelsMoving: true, slidePictures: false });
    expect(sanitizeRendering({ fewerPixelsMoving: 'yes', slidePictures: 0 })).toEqual(DEFAULT_RENDERING);
  });
});
