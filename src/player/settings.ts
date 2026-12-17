/**
 * Player settings: editable key bindings and playback preferences, kept in
 * `localStorage` so they follow the viewer from deck to deck.
 */

import { DEFAULT_PEN_STYLE, sanitizePenStyle, type PenStyle } from './ink';
import type { Corner } from './timeline';
import { DEFAULT_TALK_MINUTES, sanitizeTalkMinutes } from './timer';

/** How a talk is recorded: which devices, and where the camera picture sits. */
export interface RecordingSettings {
  /** Microphone device id; null for the browser's default. */
  microphone: string | null;
  /** Camera device id; null for the default camera, 'none' for no camera at all. */
  camera: string | null;
  /** Flip the camera picture as a mirror does (for the presenter's own view and the recording). */
  mirror: boolean;
  /** Corner of the camera picture when the slides are shown. */
  corner: Corner;
  /** Width of the camera picture as a share of the frame width. */
  size: number;
  /** Ask for the screen when a recording starts, so that a share is held from the start. */
  screenOnRecord: boolean;
  /** The kind of surface shared last time (a whole screen, a window or a tab), which the browser's picker opens on. */
  screenSurface: 'monitor' | 'window' | 'browser';
  /** Ask the share for the computer's sound too, and record it in a lane of its own while the share is held. */
  systemAudio: boolean;
  /** Set the camera's corner picture aside while the pointer is over it, so that what it covers shows (a recording keeps it so). */
  hideCameraOnHover: boolean;
  /** Render a talk as an MP4 video by itself when its recording stops, where the server has ffmpeg. */
  renderOnStop: boolean;
  /** Height in pixels of rendered and exported videos, as of a 16:9 frame (1080, 1440 or 2160); null for the display's own size. */
  renderHeight: number | null;
  /** The proportions of rendered and exported videos: those the deck was presented in, the deck's own, or 16:9. */
  renderAspect: 'presented' | 'deck' | 'wide';
}

export const RENDER_HEIGHTS = [1080, 1440, 2160];
export const RENDER_ASPECTS = ['presented', 'deck', 'wide'] as const;

export const SCREEN_SURFACES = ['monitor', 'window', 'browser'] as const;

export const CORNERS: Corner[] = ['bottom-right', 'bottom-left', 'top-right', 'top-left'];
export const PIP_SIZES: Array<[number, string]> = [[0.12, 'Small'], [0.18, 'Medium'], [0.25, 'Large']];

export const DEFAULT_RECORDING: RecordingSettings = { microphone: null, camera: null, mirror: true, corner: 'bottom-right', size: 0.18, screenOnRecord: false, screenSurface: 'monitor', systemAudio: true, hideCameraOnHover: true, renderOnStop: true, renderHeight: 1080, renderAspect: 'presented' };

export function sanitizeRecording(value: unknown): RecordingSettings {
  const result = { ...DEFAULT_RECORDING };
  if (!value || typeof value !== 'object') return result;
  const saved = value as Partial<Record<keyof RecordingSettings, unknown>>;
  if (typeof saved.microphone === 'string' || saved.microphone === null) result.microphone = saved.microphone as string | null;
  if (typeof saved.camera === 'string' || saved.camera === null) result.camera = saved.camera as string | null;
  if (typeof saved.mirror === 'boolean') result.mirror = saved.mirror;
  if (typeof saved.corner === 'string' && CORNERS.includes(saved.corner as Corner)) result.corner = saved.corner as Corner;
  if (typeof saved.size === 'number' && PIP_SIZES.some(([size]) => size === saved.size)) result.size = saved.size;
  if (typeof saved.screenOnRecord === 'boolean') result.screenOnRecord = saved.screenOnRecord;
  // The setting of the hidden-page mode, before the deck filmed the screen by itself whenever it was left.
  else if (typeof (saved as { screenWhenHidden?: unknown }).screenWhenHidden === 'boolean') result.screenOnRecord = (saved as { screenWhenHidden: boolean }).screenWhenHidden;
  if (typeof saved.screenSurface === 'string' && (SCREEN_SURFACES as readonly string[]).includes(saved.screenSurface)) result.screenSurface = saved.screenSurface as RecordingSettings['screenSurface'];
  if (typeof saved.systemAudio === 'boolean') result.systemAudio = saved.systemAudio;
  if (typeof saved.hideCameraOnHover === 'boolean') result.hideCameraOnHover = saved.hideCameraOnHover;
  if (typeof saved.renderOnStop === 'boolean') result.renderOnStop = saved.renderOnStop;
  if (saved.renderHeight === null || (typeof saved.renderHeight === 'number' && RENDER_HEIGHTS.includes(saved.renderHeight))) result.renderHeight = saved.renderHeight as number | null;
  if (typeof saved.renderAspect === 'string' && (RENDER_ASPECTS as readonly string[]).includes(saved.renderAspect)) result.renderAspect = saved.renderAspect as RecordingSettings['renderAspect'];
  // The short-lived width setting of a 16:9 frame maps to the height of the same frame.
  else if (typeof (saved as { renderWidth?: unknown }).renderWidth === 'number') result.renderHeight = { 1920: 1080, 2560: 1440, 3840: 2160 }[(saved as { renderWidth: number }).renderWidth] ?? 1080;
  return result;
}

export type ActionName =
  | 'next' | 'previous' | 'home' | 'replay' | 'fullscreen' | 'outline' | 'undo' | 'redo' | 'clear' | 'settings' | 'exit' | 'pointer' | 'whiteboard'
  | 'edit' | 'camera' | 'screen' | 'record' | 'print' | 'export' | 'draw' | 'timer' | 'timerReset'
  | 'color1' | 'color2' | 'color3' | 'color4' | 'color5' | 'saveBoard'
  | 'boardLeft' | 'boardRight' | 'boardUp' | 'boardDown'
  | 'playPause' | 'seekBack' | 'seekForward' | 'playStart' | 'closePlayback';

/**
 * When an action's keys are listened to: `deck` while presenting; `board` while the whiteboard
 * is shown, before the deck's; `playback` while a recorded talk plays, when the deck's keys are
 * off (fullscreen apart). A key can serve one action in each.
 */
export type ActionGroup = 'deck' | 'board' | 'playback';

export const ACTION_GROUPS: ReadonlyArray<readonly [ActionGroup, string]> = [
  ['deck', 'While presenting'],
  ['board', 'While the whiteboard is shown, before the keys above'],
  ['playback', 'While a recorded talk plays, when only these and fullscreen work'],
];

export interface ActionInfo {
  name: ActionName;
  label: string;
  group: ActionGroup;
}

/** Actions in the order the settings dialog lists them. */
export const ACTIONS: ActionInfo[] = [
  { name: 'next', label: 'Next step', group: 'deck' },
  { name: 'previous', label: 'Play the current step in reverse', group: 'deck' },
  { name: 'home', label: 'Back to the start', group: 'deck' },
  { name: 'replay', label: 'Play this step again', group: 'deck' },
  { name: 'undo', label: 'Undo the last stroke', group: 'deck' },
  { name: 'redo', label: 'Redo a stroke', group: 'deck' },
  { name: 'clear', label: 'Clear the strokes on this slide', group: 'deck' },
  { name: 'draw', label: 'Drawing on or off', group: 'deck' },
  { name: 'color1', label: "Draw in the deck's text color", group: 'deck' },
  { name: 'color2', label: 'Draw in red', group: 'deck' },
  { name: 'color3', label: 'Draw in blue', group: 'deck' },
  { name: 'color4', label: 'Draw in green', group: 'deck' },
  { name: 'color5', label: 'Draw in yellow', group: 'deck' },
  { name: 'pointer', label: 'Switch between laser and spotlight', group: 'deck' },
  { name: 'whiteboard', label: 'Show or hide the whiteboard', group: 'deck' },
  { name: 'saveBoard', label: 'Save the whiteboard', group: 'deck' },
  { name: 'camera', label: 'Camera: in a corner, full frame, off', group: 'deck' },
  { name: 'screen', label: 'Share the screen to record other apps', group: 'deck' },
  { name: 'record', label: 'Start or stop recording', group: 'deck' },
  { name: 'timer', label: 'Start or pause the talk timer', group: 'deck' },
  { name: 'timerReset', label: 'Reset the talk timer', group: 'deck' },
  { name: 'edit', label: "Open this step's line in your editor", group: 'deck' },
  { name: 'print', label: 'Print to PDF', group: 'deck' },
  { name: 'export', label: 'Export the deck or a recorded talk', group: 'deck' },
  { name: 'fullscreen', label: 'Full screen on or off', group: 'deck' },
  { name: 'exit', label: 'Leave full screen', group: 'deck' },
  { name: 'outline', label: 'Show or hide the outline', group: 'deck' },
  { name: 'settings', label: 'Open the settings', group: 'deck' },
  { name: 'boardLeft', label: 'Scroll the whiteboard left', group: 'board' },
  { name: 'boardRight', label: 'Scroll the whiteboard right', group: 'board' },
  { name: 'boardUp', label: 'Scroll the whiteboard up', group: 'board' },
  { name: 'boardDown', label: 'Scroll the whiteboard down', group: 'board' },
  { name: 'playPause', label: 'Play or pause', group: 'playback' },
  { name: 'seekBack', label: 'Back five seconds', group: 'playback' },
  { name: 'seekForward', label: 'Forward five seconds', group: 'playback' },
  { name: 'playStart', label: 'Back to the start', group: 'playback' },
  { name: 'closePlayback', label: 'Exit playback', group: 'playback' },
];

/**
 * The player's optional features, which a page embedding a deck may leave out: each hides its
 * controls, and its keys are left to the browser. Navigation, the spotlight and the slides' links always work.
 */
export type Feature = 'outline' | 'pen' | 'whiteboard' | 'camera' | 'screen' | 'record' | 'print' | 'export' | 'fullscreen' | 'settings';

/** The features of the player a page may leave out: the outline, the pen, the whiteboard, the camera, the screen, recording, printing, exporting, fullscreen and the settings. */
export const FEATURES: readonly Feature[] = ['outline', 'pen', 'whiteboard', 'camera', 'screen', 'record', 'print', 'export', 'fullscreen', 'settings'];

/** The feature an action belongs to, or null for the actions that are always available. */
export function featureOf(action: ActionName): Feature | null {
  switch (action) {
    case 'undo': case 'redo': case 'clear': case 'draw': case 'color1': case 'color2': case 'color3': case 'color4': case 'color5': return 'pen';
    case 'whiteboard': case 'saveBoard': case 'boardLeft': case 'boardRight': case 'boardUp': case 'boardDown': return 'whiteboard';
    case 'camera': return 'camera';
    case 'screen': return 'screen';
    case 'record': return 'record';
    case 'print': return 'print';
    case 'export': return 'export';
    case 'fullscreen': case 'exit': return 'fullscreen';
    case 'outline': return 'outline';
    case 'settings': return 'settings';
    default: return null;
  }
}

/** The features left on by `flags`: all of them unless a flag says false. */
export function enabledFeatures(flags: Partial<Record<Feature, boolean>> = {}): Set<Feature> {
  return new Set(FEATURES.filter((feature) => flags[feature] !== false));
}

export const DEFAULT_BINDINGS: Record<ActionName, string[]> = {
  // Page Down and Page Up are what most presenter remotes send for their two arrows.
  next: ['ArrowRight', 'Space', 'PageDown'],
  previous: ['ArrowLeft', 'PageUp'],
  home: ['Home'],
  replay: ['a'],
  undo: ['Meta+z', 'Control+z'],
  redo: ['Meta+Shift+z', 'Control+Shift+z', 'Control+y'],
  clear: ['Delete', 'Backspace'],
  draw: ['d'],
  color1: ['1'],
  color2: ['2'],
  color3: ['3'],
  color4: ['4'],
  color5: ['5'],
  boardLeft: ['ArrowLeft'],
  boardRight: ['ArrowRight'],
  boardUp: ['ArrowUp'],
  boardDown: ['ArrowDown'],
  playPause: ['Space', 'k'],
  seekBack: ['ArrowLeft'],
  seekForward: ['ArrowRight'],
  playStart: ['Home'],
  closePlayback: ['Escape'],
  pointer: ['l'],
  whiteboard: ['w'],
  saveBoard: ['Meta+s', 'Control+s'],
  camera: ['c'],
  screen: ['s'],
  record: ['r'],
  timer: ['t'],
  timerReset: ['Shift+t'],
  edit: ['e'],
  print: ['p', 'Meta+p', 'Control+p'],
  export: ['x'],
  // A remote's start button sends F5 or Shift+F5 (and Esc the next time it is pressed), as in other presentation programs.
  fullscreen: ['f', 'F5', 'Shift+F5'],
  exit: ['Escape'],
  outline: ['o'],
  settings: [','],
};

/** Mouse gestures on the stage: the keys held, and for a click also the mouse button, that select each tool. */
export type PointerAction = 'pen' | 'pointer' | 'advance' | 'edit' | 'measure';

export interface PointerActionInfo {
  name: PointerAction;
  label: string;
  /** How the mouse is used: a click may take any button, a drag and a held tool the main one. */
  kind: 'drag' | 'hold' | 'click';
}

export const POINTER_ACTIONS: PointerActionInfo[] = [
  { name: 'pen', label: 'Drag to draw with the pen', kind: 'drag' },
  { name: 'pointer', label: 'Hold to point with the laser or spotlight. Drag to mark.', kind: 'hold' },
  { name: 'advance', label: 'Click to advance (off by default)', kind: 'click' },
  { name: 'edit', label: 'Click an element to open its source in your editor', kind: 'click' },
  { name: 'measure', label: 'Hold to show coordinates. Drag to measure.', kind: 'hold' },
];

/**
 * Defaults of earlier versions that changed since: settings saved with exactly these keys were
 * never customized, so they follow the new defaults instead of pinning the old ones.
 */
const FORMER_BINDINGS: Array<Partial<Record<ActionName, string[]>>> = [
  { replay: ['r'], record: ['Shift+r'] },
  { print: ['Shift+p', 'Meta+p', 'Control+p'] },
];

/**
 * Keys added to the defaults of an action, by the version of the saved settings that brought
 * them. Settings saved before that version get each key as well, unless they give it to another
 * action of its group already: the presenter's own choice stands. Saved settings are then of the
 * new version, so a key the presenter takes away later stays away.
 */
const ADDED_BINDINGS: Array<{ version: number; bindings: Partial<Record<ActionName, string[]>> }> = [
  // The keys of presenter remotes.
  { version: 3, bindings: { next: ['PageDown'], previous: ['PageUp'], fullscreen: ['F5', 'Shift+F5'] } },
];

/**
 * How the stage renders. The first two are read when the page loads, since the WebGL context is
 * created once; the other two apply at once.
 */
export interface RenderingSettings {
  /** Multisampled edges on shapes and lines; the costliest option on Firefox. */
  antialias: boolean;
  /** Device pixels per CSS pixel: 'auto' follows the screen (up to 2), 1 and 2 force it (2 supersamples a low-resolution screen). */
  resolution: 'auto' | 1 | 2;
  /** Half the pixels in each direction while the camera moves; the full count again as soon as it stops. */
  fewerPixelsMoving: boolean;
  /** Slides other than the one shown and its ancestors drawn from pictures of themselves, when a picture is at hand. */
  slidePictures: boolean;
}

export const DEFAULT_RENDERING: RenderingSettings = { antialias: true, resolution: 'auto', fewerPixelsMoving: false, slidePictures: true };

/** The rendering settings that take effect only when the page loads again. */
export const RELOAD_RENDERING: ReadonlyArray<keyof RenderingSettings> = ['antialias', 'resolution'];

export function sanitizeRendering(value: unknown): RenderingSettings {
  const result = { ...DEFAULT_RENDERING };
  if (!value || typeof value !== 'object') return result;
  const saved = value as Partial<Record<keyof RenderingSettings, unknown>>;
  if (typeof saved.antialias === 'boolean') result.antialias = saved.antialias;
  if (saved.resolution === 'auto' || saved.resolution === 1 || saved.resolution === 2) result.resolution = saved.resolution;
  if (typeof saved.fewerPixelsMoving === 'boolean') result.fewerPixelsMoving = saved.fewerPixelsMoving;
  if (typeof saved.slidePictures === 'boolean') result.slidePictures = saved.slidePictures;
  return result;
}

/** The pixel ratio the stage should render at for a rendering setting, on this screen. */
export function renderPixelRatio(rendering: RenderingSettings): number {
  if (rendering.resolution !== 'auto') return rendering.resolution;
  return typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
}

/** Whether the player runs on a Mac (or an iPad), where keys are named by their symbols. */
export const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * The gesture of each pointer action: the keys held, in the order of `modifierCombo`, then the
 * mouse button unless it is the main one (`Shift+Meta`, `Alt+Right`, `Middle`); `''` is the mouse
 * used plainly, null leaves the action without a gesture.
 */
export type PointerBindings = Record<PointerAction, string | null>;

/** Click-to-advance has no gesture by default: a click on a slide draws, and only the keys move between stops. */
export const DEFAULT_POINTER_BINDINGS: PointerBindings = { pen: '', pointer: 'Shift', advance: null, edit: IS_MAC ? 'Shift+Meta' : 'Shift+Control', measure: 'Control' };

/**
 * Gestures of earlier versions' defaults: settings saved with exactly these were never customized,
 * so they follow the new defaults (the source was opened with Alt + click until 0.8.18).
 */
const FORMER_POINTER_BINDINGS: Array<Partial<PointerBindings>> = [
  { pen: '', pointer: 'Shift', advance: null, edit: 'Alt' },
  { pen: '', pointer: 'Shift', advance: null, edit: 'Alt', measure: 'Control' },
];

export type PointerMode = 'spotlight' | 'laser';

/** A tablet allowed to draw on the decks of this browser without the pairing code. */
export interface TrustedPad {
  id: string;
  name: string;
  /** When it was allowed, as an ISO date. */
  since: string;
}

export interface PadSettings {
  trusted: TrustedPad[];
  /** Send the presenter's notes of the current stop to the tablets; on by default. */
  notes: boolean;
}

export function sanitizePads(value: unknown): PadSettings {
  const result: PadSettings = { trusted: [], notes: true };
  if (!value || typeof value !== 'object') return result;
  const saved = value as { trusted?: unknown; notes?: unknown };
  if (typeof saved.notes === 'boolean') result.notes = saved.notes;
  if (!Array.isArray(saved.trusted)) return result;
  for (const item of saved.trusted as Array<Partial<TrustedPad>>) {
    if (!item || typeof item.id !== 'string' || !item.id || result.trusted.some((known) => known.id === item.id)) continue;
    result.trusted.push({ id: item.id, name: typeof item.name === 'string' && item.name ? item.name : 'Tablet', since: typeof item.since === 'string' ? item.since : '' });
  }
  return result;
}

/**
 * How long the marks drawn with the pointer gesture stay once it is released, in seconds; null
 * keeps them, as pen strokes are kept.
 */
export const MARK_FADES: ReadonlyArray<number | null> = [1, 2, 3, 5, 10, null];
export const DEFAULT_MARK_FADE = 3;

/** The pen tip sizes offered, in screen pixels. */
export const TIP_SIZES: readonly number[] = [1, 3, 6, 10];
export const DEFAULT_TIP_SIZE = 3;

export interface PlayerSettings {
  bindings: Record<ActionName, string[]>;
  pointer: PointerBindings;
  /** The tool shown while the pointer gesture is held. */
  pointerMode: PointerMode;
  /** Seconds the marks drawn with the pointer gesture stay once it is released; null keeps them. */
  markFade: number | null;
  /** null keeps the deck's own setting. */
  reversePlayback: boolean | null;
  /** How pressure and motion shape pen strokes. */
  pen: PenStyle;
  /** The width of a pen stroke at medium pressure, in screen pixels: one of TIP_SIZES. */
  tipSize: number;
  /** Antialiasing and pixel ratio of the stage. */
  rendering: RenderingSettings;
  /** Devices and camera layout of a recording. */
  recording: RecordingSettings;
  /** The tablets allowed to draw without the pairing code. */
  pads: PadSettings;
  /** The length of a talk in minutes, which the timer's bar fills up in. */
  talkMinutes: number;
}

const STORAGE_KEY = 'zoomdown:settings';
/**
 * The version of the saved settings. Settings saved before version 2 kept the spotlight as the
 * default tool of the pointer gesture, which the laser has been since: a spotlight saved then
 * follows the new default. Version 3 added the keys of presenter remotes (see ADDED_BINDINGS).
 */
const SETTINGS_VERSION = 3;
const MODIFIERS = ['Control', 'Alt', 'Meta', 'Shift'];

/** Normalize a key event to a binding string such as `Meta+Shift+z` or `ArrowRight`. */
export function keyCombo(event: KeyboardEvent): string | null {
  if (MODIFIERS.includes(event.key)) return null;
  let key = event.key === ' ' ? 'Space' : event.key;
  // With Alt held, macOS types another character (Alt with S gives ß): the physical key names the letter or digit.
  if (event.altKey && /^(?:Key[A-Z]|Digit[0-9])$/.test(event.code)) key = event.code.replace(/^Key|^Digit/, '');
  if (key.length === 1) key = key.toLowerCase();
  const parts: string[] = [];
  if (event.ctrlKey) parts.push('Control');
  if (event.altKey) parts.push('Alt');
  if (event.metaKey) parts.push('Meta');
  if (event.shiftKey) parts.push('Shift');
  parts.push(key);
  return parts.join('+');
}


const PRETTY: Record<string, string> = {
  Control: IS_MAC ? '⌃' : 'Ctrl', Alt: IS_MAC ? '⌥' : 'Alt', Meta: IS_MAC ? '⌘' : 'Win', Shift: IS_MAC ? '⇧' : 'Shift',
  ArrowRight: '→', ArrowLeft: '←', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space', Escape: 'Esc', Backspace: '⌫', Delete: 'Del',
  PageDown: 'Page Down', PageUp: 'Page Up',
};

/** Human-readable form of a binding. */
export function describeCombo(combo: string): string {
  return combo.split('+').map((part) => PRETTY[part] ?? (part.length === 1 ? part.toUpperCase() : part)).join(IS_MAC ? '' : '+');
}

interface HeldKeys { shiftKey: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean }

const HELD = ['Shift', 'Control', 'Alt', 'Meta'];

/** The modifier keys held during an event, in the order Shift, Control, Alt, Meta. */
export function modifierCombo(event: HeldKeys): string {
  const held = [event.shiftKey, event.ctrlKey, event.altKey, event.metaKey];
  return HELD.filter((_, index) => held[index]).join('+');
}

/** The mouse buttons a click gesture may name, by their number in an event; the others (back, forward, a pen's eraser) have uses of their own. */
const BUTTONS: Record<number, string> = { 0: '', 1: 'Middle', 2: 'Right' };

/** The gesture of a press of the mouse, as in `PointerBindings`, or null for a button no gesture may use. */
export function gestureOf(event: HeldKeys & { button: number }): string | null {
  const button = BUTTONS[event.button];
  return button === undefined ? null : [modifierCombo(event), button].filter(Boolean).join('+');
}

/** The keys and the button of a gesture. */
function gestureParts(gesture: string): { keys: string[]; button: string } {
  const parts = gesture.split('+').filter(Boolean);
  const button = parts.length && !HELD.includes(parts[parts.length - 1]) ? parts.pop() as string : '';
  return { keys: parts, button };
}

/** Whether a pointer action can have a gesture: keys in their order, each once, and for a click a button. */
export function validGesture(action: PointerAction, gesture: string): boolean {
  const { keys, button } = gestureParts(gesture);
  if ([...keys, button].filter(Boolean).join('+') !== gesture || HELD.filter((key) => keys.includes(key)).join('+') !== keys.join('+')) return false;
  return button === '' || (Object.values(BUTTONS).includes(button) && POINTER_ACTIONS.find((info) => info.name === action)?.kind === 'click');
}

/** Human-readable form of the keys held, as in ⇧⌘. */
export function describeModifiers(combo: string): string {
  return combo.split('+').filter(Boolean).map((part) => PRETTY[part] ?? part).join(IS_MAC ? '' : '+');
}

/** Human-readable form of a gesture for a use of the mouse: `⇧⌘ + click`, `Hold Shift`, `Plain drag`, `Middle click`. */
export function describeGesture(gesture: string | null, use: PointerActionInfo['kind'] | 'scroll'): string {
  if (gesture === null) return 'Off';
  const { keys, button } = gestureParts(gesture);
  const held = describeModifiers(keys.join('+'));
  if (use === 'hold') return held ? `Hold ${held}` : 'Hover';
  if (held) return `${held} + ${button ? `${button.toLowerCase()} ` : ''}${use}`;
  return `${button || 'Plain'} ${use}`;
}

/** The pointer action bound to a gesture, if any. */
export function pointerActionFor(settings: PlayerSettings, gesture: string): PointerAction | null {
  for (const action of POINTER_ACTIONS) if (settings.pointer[action.name] === gesture) return action.name;
  return null;
}

export function defaultSettings(): PlayerSettings {
  return {
    bindings: Object.fromEntries(Object.entries(DEFAULT_BINDINGS).map(([k, v]) => [k, [...v]])) as PlayerSettings['bindings'],
    rendering: { ...DEFAULT_RENDERING },
    pointer: { ...DEFAULT_POINTER_BINDINGS },
    pointerMode: 'laser',
    markFade: DEFAULT_MARK_FADE,
    reversePlayback: null,
    pen: { ...DEFAULT_PEN_STYLE },
    tipSize: DEFAULT_TIP_SIZE,
    recording: { ...DEFAULT_RECORDING },
    pads: { trusted: [], notes: true },
    talkMinutes: DEFAULT_TALK_MINUTES,
  };
}

export function loadSettings(): PlayerSettings {
  const settings = defaultSettings();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<PlayerSettings> | null;
    if (saved?.bindings) {
      for (const action of ACTIONS) {
        const list = saved.bindings[action.name];
        if (Array.isArray(list)) settings.bindings[action.name] = list.filter((item) => typeof item === 'string');
      }
      // An action newer than the saved settings gets its default keys, except those they give to another action of its group.
      for (const action of ACTIONS) {
        if (Array.isArray(saved.bindings[action.name])) continue;
        const taken = (key: string) => ACTIONS.some((other) => other.group === action.group && other.name !== action.name && Array.isArray(saved.bindings?.[other.name]) && settings.bindings[other.name].includes(key));
        settings.bindings[action.name] = settings.bindings[action.name].filter((key) => !taken(key));
      }
      for (const former of FORMER_BINDINGS) {
        const untouched = Object.entries(former).every(([name, keys]) => JSON.stringify(settings.bindings[name as ActionName]) === JSON.stringify(keys));
        if (untouched) for (const name of Object.keys(former) as ActionName[]) settings.bindings[name] = [...DEFAULT_BINDINGS[name]];
      }
      addNewKeys(settings.bindings, savedVersion(saved));
    }
    const untouched = saved?.pointer && FORMER_POINTER_BINDINGS.some((former) => JSON.stringify(Object.entries(former).sort()) === JSON.stringify(Object.entries(saved.pointer as object).sort()));
    if (saved?.pointer && !untouched) {
      for (const action of POINTER_ACTIONS) {
        const combo = saved.pointer[action.name];
        if (combo === null || (typeof combo === 'string' && validGesture(action.name, combo))) settings.pointer[action.name] = combo;
      }
      // A gesture newer than the settings saved gives way to one of theirs that has its keys.
      for (const action of POINTER_ACTIONS) {
        if (action.name in saved.pointer) continue;
        const own = settings.pointer[action.name];
        if (POINTER_ACTIONS.some((other) => other.name !== action.name && other.name in (saved.pointer as object) && settings.pointer[other.name] === own)) settings.pointer[action.name] = null;
      }
    }
    const version = savedVersion(saved);
    if (saved?.pointerMode === 'laser' || (saved?.pointerMode === 'spotlight' && version >= SETTINGS_VERSION)) settings.pointerMode = saved.pointerMode;
    if (saved && 'markFade' in saved && MARK_FADES.includes(saved.markFade as number | null)) settings.markFade = saved.markFade as number | null;
    if (typeof saved?.reversePlayback === 'boolean') settings.reversePlayback = saved.reversePlayback;
    if (saved?.pen) settings.pen = sanitizePenStyle(saved.pen);
    if (typeof saved?.tipSize === 'number' && TIP_SIZES.includes(saved.tipSize)) settings.tipSize = saved.tipSize;
    if (saved?.recording) settings.recording = sanitizeRecording(saved.recording);
    if (saved?.pads) settings.pads = sanitizePads(saved.pads);
    if (saved?.rendering) settings.rendering = sanitizeRendering(saved.rendering);
    if (saved && 'talkMinutes' in saved) settings.talkMinutes = sanitizeTalkMinutes(saved.talkMinutes);
  } catch {
    /* no storage or corrupt data: defaults */
  }
  return settings;
}

/** The version the settings were saved with; 1 for settings saved before versions were noted. */
function savedVersion(saved: unknown): number {
  const version = (saved as { version?: unknown } | null)?.version;
  return typeof version === 'number' ? version : 1;
}

/** Give saved keys of an earlier version the keys added since, where no action of their group has them. */
function addNewKeys(bindings: Record<ActionName, string[]>, version: number): void {
  for (const added of ADDED_BINDINGS) {
    if (version >= added.version) continue;
    for (const [name, keys] of Object.entries(added.bindings) as Array<[ActionName, string[]]>) {
      const group = ACTIONS.find((info) => info.name === name)?.group;
      for (const key of keys) {
        const taken = ACTIONS.some((info) => info.group === group && bindings[info.name].includes(key));
        if (!taken) bindings[name].push(key);
      }
    }
  }
}

export function saveSettings(settings: PlayerSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...settings, version: SETTINGS_VERSION }));
  } catch {
    /* storage unavailable */
  }
}

/** The action bound to a combo among the given groups, the first group taking precedence, if any. */
export function actionFor(settings: PlayerSettings, combo: string, groups: readonly ActionGroup[] = ['deck']): ActionName | null {
  for (const group of groups) {
    for (const action of ACTIONS) if (action.group === group && settings.bindings[action.name].includes(combo)) return action.name;
  }
  return null;
}
