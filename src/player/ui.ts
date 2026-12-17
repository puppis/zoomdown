/**
 * The browser interface: slide outline, navigation controls, keyboard
 * shortcuts, spotlight or laser, highlighter and pen overlays, fullscreen, speed and
 * deep links, drawing on a live canvas instead of video clips.
 */
import type { ResolvedDeck } from '../deck';
import type { NavigationData } from '../runtime';
import type { Player } from './player';
import type { Stage } from './stage';
import playerCss from './player.css?inline';
import {
  ACTIONS, ACTION_GROUPS, CORNERS, DEFAULT_POINTER_BINDINGS, DEFAULT_RECORDING, DEFAULT_TIP_SIZE, MARK_FADES, PIP_SIZES, POINTER_ACTIONS, RELOAD_RENDERING, TIP_SIZES,
  type ActionInfo, type ActionName, type Feature, type PlayerSettings, type PointerAction, type PointerActionInfo, type PointerMode, type RenderingSettings,
  IS_MAC, actionFor, defaultSettings, describeCombo, describeGesture, describeModifiers, enabledFeatures, featureOf, gestureOf, keyCombo, loadSettings, modifierCombo, pointerActionFor, saveSettings, validGesture,
} from './settings';
import {
  DEFAULT_PEN_STYLE, HIGHLIGHTER_COLOR, InkSurface, LASER_MARK_COLOR, PEN_PRESETS, PEN_PRESET_LABELS, newStrokeId, type InkSample, type InkStroke, type InkTool, type PenPreset,
} from './ink';
import MarkdownIt from 'markdown-it';
import { PAD_ALIVE_MS, PAD_GONE_MS, PadLink, PadTaps, fetchPairingInfo, onCableChange, padCode, padLinkAvailable, padUrl, type CableState, type InkOp, type InkSurfaceName, type PadDevice, type PadMessage, type PairingLink } from './pad';
import { PEN_COLORS, Swatches } from './swatches';
import { Recorder, initialEvents, type CapturedMedia } from './recorder';
import { Playback } from './playback';
import { exportMimeType, exportVideo, type ExportSource } from './export';
import { MeasureOverlay, type MeasuredPoint } from './measure';
import { MAX_TALK_MINUTES, MIN_TALK_MINUTES, TimerView, sanitizeTalkMinutes, type TimerReading } from './timer';
import { PRINT_WIDTHS, printDeck, printPages, type PrintPages } from './print';
import { zipFiles } from './zip';
import {
  checkWebExportPlace, defaultWebExportName, downloadUrl, folderProblem, forgetWebExport, placeWebExport, startWebExport, waitForWebExport, webExportAvailable, webExportFileUrl,
  webExportName, webExportZipUrl, writeWebExportFile, writeWebExportFolder, type DirectoryPickerWindow, type WebPageForm,
} from './webpage';
import { deleteRecording, describeMedia, download, listRecordings, loadTimeline, mediaFileName, mediaSource, recordingStoreAvailable, RecordingSession, recordingUrl, saveFile, type RecordingEntry } from './store';
import { awayFromDeck } from './away';
import { serverAvailable } from './server';
import { placeBox, placeKey, placeOnScreen, type Box, type ScreenArea } from './camera-place';
import { boardSaveAvailable, boardStoreAvailable, loadBoard, saveBoard } from './board';
import { displayWidth, frameAspect, frameSize, renderPageUrl, renderPlan, RenderSession, renderStatus, renderTalk, requestRender, VIDEO_HEIGHTS, type AspectChoice, type RenderStatus } from './render';
import { appendPart, aspectName, formatTime, inCameraLane, presentedAspect, recordingName, stopRef, structureHash, timeOfStop, type CameraPlace, type Corner, type MediaLane, type PointerKind, type Timeline, type TimelineEvent, type TimelineMedia, type UntimedEvent } from './timeline';

/** The longest a tablet's tap lasts, in milliseconds, and how far it may wander, in surface units (the slide is 1000 tall). */
const PAD_TAP_MS = 500;
const PAD_TAP_REACH = 8;

/** A tablet page known to the presenter. */
interface PadEntry {
  device: PadDevice | null;
  /** Admitted by trust or by the pairing code: its strokes count and it gets the pictures. */
  admitted: boolean;
  /** Dismissed by the presenter: no prompt for it again in this session. */
  ignored: boolean;
  /** When the page was last heard from (Date.now()), so that one gone without a goodbye is forgotten. */
  seen?: number;
}

/** How far from a stroke's path, in screen pixels, a fingertip still erases it. */
const ERASE_REACH_PX = 12;

/** How long a mark of the pointer gesture takes to fade out once its time is over. */
const MARK_FADE_MS = 600;
/** Fraction of the whiteboard viewport one arrow press scrolls. */
const BOARD_STEP = 0.25;

const SVG_NS = 'http://www.w3.org/2000/svg';

/** The outline of a gear centered at (cx, cy): `teeth` teeth between radii `inner` and `outer`, a hole of radius `hole`. */
function gearPath(cx: number, cy: number, teeth: number, outer: number, inner: number, hole: number): string {
  const step = (2 * Math.PI) / teeth;
  const at = (angle: number, radius: number) => `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`;
  const points: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    points.push(at(a, inner), at(a + step * 0.12, outer), at(a + step * 0.38, outer), at(a + step * 0.5, inner));
  }
  return `M${points.join('L')}Z M${cx - hole},${cy} a${hole},${hole} 0 1,0 ${2 * hole},0 a${hole},${hole} 0 1,0 ${-2 * hole},0Z`;
}

/**
 * The mark of an AI assistant at work: two gears that turn, which the ZoomDown app shows in the
 * top right corner while an assistant's tools (zoomdown mcp) are connected to it.
 */
function assistantMark(): HTMLElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 40 40');
  svg.setAttribute('aria-hidden', 'true');
  for (const [name, cx, cy, teeth, outer, inner, hole] of [['big', 15, 25, 9, 13, 10.4, 4.4], ['small', 29.5, 10.5, 7, 8.6, 6.8, 2.9]] as const) {
    const gear = document.createElementNS(SVG_NS, 'path');
    gear.setAttribute('class', name);
    gear.setAttribute('d', gearPath(cx, cy, teeth, outer, inner, hole));
    gear.setAttribute('fill-rule', 'evenodd');
    gear.setAttribute('style', `transform-origin: ${cx}px ${cy}px`);
    svg.append(gear);
  }
  const mark = el('span', { class: 'assistant-mark', role: 'status', hidden: '' });
  mark.append(svg);
  return mark;
}

/**
 * A sound track of silence, standing in for a microphone the presenter refused: the camera lane
 * then exists all the same, so that the camera, the filmed screen and the computer's sound are
 * recorded as usual. Null where the page has no audio engine.
 */
function silentAudio(): { stream: MediaStream; context: AudioContext } | null {
  const AudioContextClass = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  const context = new AudioContextClass();
  void context.resume();
  const destination = context.createMediaStreamDestination();
  // A constant source at zero keeps samples flowing, so that the recorder writes a steady track.
  const source = context.createConstantSource();
  source.offset.value = 0;
  source.connect(destination);
  source.start();
  return { stream: destination.stream, context };
}

/** The tracks a recorded talk may have, as the list of talks shows them; the deck's own (the timeline) is always there. */
type TrackKind = 'deck' | 'voice' | 'camera' | 'screen' | 'sound';

/** Small line drawings of the tracks, in a 24-unit box: a slide with a play mark, a microphone, a camera, a screen, a loudspeaker. */
const TRACK_ICON_PATHS: Record<TrackKind, string> = {
  deck: 'M3 5h18v14H3zM10 9.5v5l4.5-2.5z',
  voice: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM19 11a7 7 0 0 1-14 0M12 18v3M8 21h8',
  camera: 'M3 7h12v10H3zM15 10.5l6-3.5v10l-6-3.5z',
  screen: 'M3 4h18v12H3zM8 20h8M12 16v4',
  sound: 'M4 9h4l5-4v14l-5-4H4zM16.5 9.5a4 4 0 0 1 0 5M19 7a7.5 7.5 0 0 1 0 10',
};

/** One track's icon, named for screen readers and in its tooltip. */
function trackIcon(kind: TrackKind, label: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'track-icon');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  const title = document.createElementNS(SVG_NS, 'title');
  title.textContent = label;
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', TRACK_ICON_PATHS[kind]);
  svg.append(title, path);
  return svg;
}

/** The live camera as the presenter sets it: off, in a corner of the slides, or full frame. */
export type CameraMode = 'off' | 'corner' | 'full';

/** What the export dialog settles: the file's name (without extension) and where it goes. */
/** The document picture-in-picture API (Chromium): a small always-on-top window with a document of the page's own. */
interface DocumentPictureInPicture {
  requestWindow(options?: { width?: number; height?: number; disallowReturnToOpener?: boolean; preferInitialWindowPlacement?: boolean }): Promise<Window>;
  readonly window: Window | null;
}
type PipWindow = Window & { documentPictureInPicture?: DocumentPictureInPicture };

/** The Window Management API's answer: every screen, in the coordinates of `window.screenX`. */
interface ScreenDetailsLike {
  screens: Array<{ left: number; top: number; width: number; height: number }>;
}

/** Whether the deck runs in the desktop app, which opens the camera's floating window itself, whenever the deck is left. */
const IN_DESKTOP_APP = typeof navigator !== 'undefined' && /\bElectron\//.test(navigator.userAgent);

/** Who asks which screen to share: the desktop app's own dialog, or the browser's. */
const SCREEN_ASKER = IN_DESKTOP_APP ? 'ZoomDown' : 'the browser';

/** How the computer's sound comes with a screen share, said where the share is asked for. */
const SHARE_SOUND = IN_DESKTOP_APP
  ? (/Linux/.test(navigator.userAgent) ? 'if your system supports audio capture' : 'when you select "Include the computer\'s sound" in ZoomDown')
  : 'if your browser supports it. In Chrome, share an entire screen or tab and select "share system audio"';

/** A floating window's box on the screens, in the coordinates of `window.screenX`. */
function windowBox(own: Window): Box {
  return { x: own.screenX, y: own.screenY, width: own.outerWidth || own.innerWidth, height: own.outerHeight || own.innerHeight };
}

interface ExportChoice {
  name: string;
  /** Video format: off the clock by the server (an MP4), or in this page in real time (a WebM). */
  method: 'server' | 'page';
  /** Where the file goes: a folder chosen through the browser's save dialog, the recordings folder next to the deck, the browser's downloads, or nowhere yet (`keep`: the list of talks plays it and offers it for download). */
  destination: 'pick' | 'folder' | 'download' | 'keep';
  /** The frame: a standard height or the display's own width, in the chosen proportions. */
  size: number | 'display';
  aspect: AspectChoice;
  /** The file chosen through the browser's save dialog, where it offers one. */
  handle?: FileSystemFileHandle;
}

/** The File System Access API's save dialog, present in Chromium browsers and not yet in the DOM typings used here. */
interface SavePickerWindow extends Window {
  showSaveFilePicker?: (options?: { suggestedName?: string; types?: Array<{ description?: string; accept: Record<string, string[]> }> }) => Promise<FileSystemFileHandle>;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
  ...children: Array<Node | string>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

/**
 * A field of a dialog: its label on the left, its control on the right, and under the control a
 * hint in plain words, which the dialog may change as the choice changes (an empty hint is hidden).
 */
function field(label: string, control: Node | Node[], hint?: HTMLElement): HTMLDivElement {
  const controls = Array.isArray(control) ? control : [control];
  return el('div', { class: 'field' }, el('div', { class: 'field-label', text: label }), el('div', { class: 'field-control' }, ...controls, ...(hint ? [hint] : [])));
}

/** The hint under a field's control. */
function fieldHint(text = ''): HTMLParagraphElement {
  return el('p', { class: 'field-hint', text });
}

/**
 * Show `text` in a hint that follows a choice, as tall as the longest of the texts the other
 * choices would show (`others`): the texts lie on one another, the others hidden, so the dialog
 * keeps its size, and never starts scrolling, as the choice changes.
 */
function showHint(hint: HTMLElement, text: string, others: readonly string[]): void {
  const spare = [...new Set(others)].filter((other) => other && other !== text);
  hint.classList.toggle('stable', spare.length > 0);
  hint.replaceChildren(el('span', { text }), ...spare.map((other) => el('span', { class: 'spare', 'aria-hidden': 'true', text: other })));
}

/**
 * A row of the settings: its name, with a hint in plain words under it, on the left and its control
 * on the right. A checkbox row is one label, so a click anywhere on it toggles the box.
 */
function setting(label: string, control: HTMLElement, hint?: string): HTMLElement {
  const text = el('span', { class: 'action' }, label, ...(hint ? [el('span', { class: 'setting-hint', text: hint })] : []));
  return control instanceof HTMLInputElement && control.type === 'checkbox'
    ? el('label', { class: 'binding gesture row' }, text, control)
    : el('div', { class: 'binding gesture' }, text, control);
}

/** A small heading over a group of settings. */
function settingGroup(title: string): HTMLElement {
  return el('div', { class: 'binding-group', text: title });
}

/** The keys that move or edit within a text field, besides the characters it types. */
const FIELD_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Backspace', 'Delete', 'Enter', 'Escape', 'Tab']);

/**
 * Whether a key does something inside a text field: it types a character, moves or edits there,
 * or is a shortcut (Control, Alt or ⌘ held). Page Down, Page Up and the function keys do not.
 */
export function editsText(event: KeyboardEvent): boolean {
  return event.key.length === 1 || FIELD_KEYS.has(event.key) || event.ctrlKey || event.altKey || event.metaKey;
}

/** A checkbox with its text, for a field's control. */
function check(box: HTMLInputElement, text: string): HTMLLabelElement {
  return el('label', { class: 'check' }, box, text);
}

export interface PlayerUIOptions {
  /** Query parameter / hash handling for deep links and preview reloads. */
  useLocation?: boolean;
  /**
   * The player is one element of a larger page rather than the page itself: it fills its host,
   * leaves the document's title, colors and styles alone, and takes keys only while it has the
   * focus (a click on the slides gives it). Defaults to false.
   */
  embedded?: boolean;
  /** Features to leave out (`{ camera: false }`); each hides its controls and makes its keys inert. */
  features?: Partial<Record<Feature, boolean>>;
}

/** Build the player page inside `host` and return the stage container. */
export class PlayerUI {
  readonly root: HTMLElement;
  readonly stageHost: HTMLElement;
  private readonly _slides: HTMLElement;
  private readonly _breadcrumb: HTMLElement;
  private readonly _state: HTMLElement;
  private readonly _counter: HTMLElement;
  /** The number of the stop shown, which the user may type over to go to another stop. */
  private readonly _counterInput: HTMLInputElement;
  private readonly _counterTotal: HTMLElement;
  private readonly _progress: HTMLProgressElement;
  private readonly _previous: HTMLButtonElement;
  private readonly _next: HTMLButtonElement;
  private readonly _error: HTMLElement;
  private readonly _loading: HTMLElement;
  private readonly _loadingBar: HTMLProgressElement;
  private readonly _loadingText: HTMLElement;
  private readonly _outlineToggle: HTMLButtonElement;
  private readonly _penColor: Swatches;
  /** Drawing mode: a plain drag of the mouse draws, and the pointer shows the pen in its color. */
  private _drawingOn = false;
  /** What drawing was before the whiteboard turned it on, to come back to when the whiteboard goes. */
  private _drawingBeforeBoard = false;
  private _tipSelect!: HTMLSelectElement;
  private readonly _speed: HTMLSelectElement;
  private readonly _spotlight: HTMLElement;
  private readonly _highlights: SVGSVGElement;
  private readonly _slideInk: InkSurface;
  private readonly _boardLayer: HTMLElement;
  private readonly _board: SVGSVGElement;
  private readonly _boardInk: InkSurface;
  private readonly _remoteCursor: HTMLElement;
  /** The coordinates and the measure shown while the measure gesture is held. */
  private _measure!: MeasureOverlay;
  private readonly _boardButton: HTMLButtonElement;
  private readonly _buttons = new Map<number, HTMLButtonElement>();
  private readonly _deck: ResolvedDeck;
  private _player: Player | null = null;
  private _stage: Stage | null = null;
  private _navigation: NavigationData | null = null;
  /** Modifier keys currently held, as a `modifierCombo` string. */
  private _modifiers = '';
  private _pointer: { x: number; y: number } | null = null;
  private _radius = 96;
  /** The stroke being drawn: its surface, pointer, and the samples not yet sent to the other device. */
  private _live: { id: string; tool: InkTool; surface: InkSurfaceName; pointerId: number; pending: InkSample[]; frame: number | null; pressure: boolean; announce: boolean } | null = null;
  private _highlightedSlide: number | null = null;
  /** Marks drawn with the pointer gesture that fade once it is released, by surface. */
  private _marks: Array<{ surface: InkSurfaceName; id: string }> = [];
  /** The countdown to fading the marks, running while the pointer gesture is released. */
  private _markTimer: ReturnType<typeof setTimeout> | null = null;
  private _boardOn = false;
  private _boardPan = { x: 0, y: 0 };
  private _boardTarget = { x: 0, y: 0 };
  private _boardFrame: number | null = null;
  private readonly _touches = new Map<number, { x: number; y: number }>();
  /** When a pen was last seen: fingers near a working pen are palms, not erasers. */
  private _penSeen = 0;
  private _pad: PadLink | null = null;
  // The camera: a live picture while presenting (full frame on C, else in a corner), or the recording's picture during playback.
  private readonly _camera: HTMLVideoElement;
  private _cameraStream: MediaStream | null = null;
  private _cameraMode: CameraMode = 'off';
  /** The screen share, while the presenter films the screen or holds it for the time spent away from the deck. */
  private _screenStream: MediaStream | null = null;
  /** Whether the screen is being filmed now (the Screen button pressed, or the deck left), beside the camera. */
  private _screenFilming = false;
  /** The element showing a recording's filmed screen, full frame under the camera's corner picture. */
  private readonly _screen: HTMLVideoElement;
  /** The element playing a recording's system lane: the computer's sound, captured with the screen share. */
  private readonly _system: HTMLAudioElement;
  /** Whether the filming began by itself when the deck was left, so that coming back ends it. */
  private _autoFilming = false;
  /** The presenter declined to share the screen when the deck was left during a recording: not asked again in this session. */
  private _screenDeclined = false;
  /** The offer to share the screen, while it is up. */
  private _screenOffer: HTMLElement | null = null;
  /** The camera's floating window, while it is open: the browser's document picture-in-picture, or the desktop app's own window. */
  private _pipWindow: Window | null = null;
  /** The watch on the floating window's place while it is open (see `_watchCameraWindow`). */
  private _cameraWindowTimer: number | null = null;
  /** The screens as the Window Management API gives them, where it is allowed (see `_loadScreenDetails`). */
  private _screenDetails: ScreenDetailsLike | null = null;
  /** Whether the pointer is over the camera's corner picture, which then steps aside so that what it covers shows (the setting allows it). */
  private _cornerHovered = false;
  /** Whether the pointer is over the desktop app's floating camera window, which then hides so that what it covers shows (the same setting). */
  private _floatHovered = false;
  /** Whether the recording was last told that the camera's picture is set aside (see `_noteCornerHidden`). */
  private _cornerNoted = false;
  /** The camera's place over the filmed screen as last noted in the recording (see `_noteCameraPlace`), as a key; null for its corner. */
  private _cameraPlaceKey: string | null = null;
  /** During a playback of a recording made before 0.9.24: the recorded screen shows the camera's floating window at this moment. */
  private _playbackCameraInScreen = false;
  /** During a playback: the camera's place over the filmed screen at this moment, or null for its corner. */
  private _playbackCameraPlace: CameraPlace | null = null;
  /** Whether the recording under way, or the last one, had no microphone: a silent track stood in for it (see `silentAudio`). */
  private _voiceless = false;
  /** The audio engine of that silent track, closed when the recording stops. */
  private _silence: AudioContext | null = null;
  /** The picture the camera lane's file being written carries (its video track), null for sound alone; undefined outside a recording. */
  private _lanePicture: string | null | undefined = undefined;
  /** During a playback: the recorded corner picture was set aside by the presenter's pointer at this moment. */
  private _playbackCornerHidden = false;
  /** Whether the deck was left while the screen was filmed by hand, so that coming back ends the filming too. */
  private _awayWhileFilming = false;
  /** Prompts of the browser open (its pickers for the screen and the camera), whose focus changes are no leave. */
  private _prompting = 0;
  private _awayTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly _screenButton: HTMLButtonElement;
  /** Beside Screen while a share is held: opens the browser's picker again, for another screen or window. */
  private readonly _screenPickButton: HTMLButtonElement;
  /** Whether the camera picture (live, or the recording's during playback) is shown full frame. */
  private _cameraFull = false;
  private readonly _cameraButton: HTMLButtonElement;
  // Recording a talk.
  private _recorder: Recorder | null = null;
  private _printButton: HTMLButtonElement;
  private readonly _fullscreenButton: HTMLButtonElement;
  private readonly _settingsButton: HTMLButtonElement;
  private _recordStream: MediaStream | null = null;
  /** The recording being continued, when the current one appends to an earlier talk. */
  private _appendTo: { name: string; timeline: Timeline } | null = null;
  /** The server writing the talk's bundle while it is recorded; null without the server. */
  private _session: RecordingSession | null = null;
  /** The name of the talk being recorded, chosen when it starts. */
  private _talkName: string | null = null;
  private _draftTick = 0;
  /** What the server says about rendering videos: whether it can (ffmpeg), whether it opens render pages itself, and the jobs of this deck's talks. */
  private _render: RenderStatus = { ffmpeg: false, desktop: false, jobs: [] };
  private _renderToggle!: HTMLInputElement;
  private _renderSizeSelect!: HTMLSelectElement;
  private _renderAspectSelect!: HTMLSelectElement;

  /** The deck viewport's proportions, width over height. */
  private get _deckAspect(): number {
    return this._deck.viewport.width / this._deck.viewport.height;
  }

  /** The stage's proportions as the window shows it now; null before the stage has a size. */
  private _stageAspect(): number | null {
    const width = this.stageHost.clientWidth;
    const height = this.stageHost.clientHeight;
    return width > 0 && height > 0 ? Math.round((width / height) * 1000) / 1000 : null;
  }

  /** A select of video sizes: the standard ones by name, then the display's own; '' stands for the display. */
  private _sizeSelect(label: string, current: number | null): HTMLSelectElement {
    const select = el('select', { 'aria-label': label });
    for (const [height, text] of VIDEO_HEIGHTS) select.append(el('option', { value: String(height), text }));
    select.append(el('option', { value: '', text: `Screen resolution (${displayWidth()} pixels wide)` }));
    select.value = current === null ? '' : String(current);
    return select;
  }

  /** A select of frame proportions; `presented` names the recorded ones when a timeline is given. */
  private _aspectSelect(label: string, current: AspectChoice, timeline: Timeline | null): HTMLSelectElement {
    const select = el('select', { 'aria-label': label });
    const presented = timeline ? presentedAspect(timeline.events, timeline.duration) : null;
    select.append(el('option', { value: 'presented', text: `As you presented it${presented ? ` (${aspectName(presented)})` : timeline ? ` (original size unavailable, using ${aspectName(this._deckAspect)} from the slides)` : ''}` }));
    select.append(el('option', { value: 'deck', text: `Match the slides (${aspectName(this._deckAspect)})` }));
    select.append(el('option', { value: 'wide', text: 'Widescreen (16:9)' }));
    select.value = current;
    return select;
  }
  private readonly _recordButton: HTMLButtonElement;
  private readonly _pauseButton: HTMLButtonElement;
  private readonly _recordLabel: HTMLElement;
  private readonly _assistantMark: HTMLElement = assistantMark();
  private _recordTimer: number | null = null;
  private _pointerMarked = false;
  private _lastPointerMark = 0;
  // Playing a recording back.
  private _playback: Playback | null = null;
  private _playbackName: string | null = null;
  private _playbackPointer: { mode: PointerKind; x: number; y: number; r: number } | null = null;
  /** During a playback: the look of the recorded pointer last shown, which it keeps as it fades out once the recording says it went. */
  private _playbackPointerMode: PointerKind | null = null;
  private readonly _playbackBar: HTMLElement;
  private readonly _playToggle: HTMLButtonElement;
  private readonly _playTime: HTMLElement;
  private readonly _playRange: HTMLInputElement;
  /** The Export button of the footer, beside the settings: it opens the Export dialog. */
  private readonly _exportButton: HTMLButtonElement;
  /** In the playback bar, the progress of a talk being made into a video in this page. */
  private readonly _exportProgress: HTMLElement;
  private readonly _recordingsButton: HTMLButtonElement;
  private _recordings: RecordingEntry[] = [];
  /**
   * Talks recorded where no server keeps them (a deck on a static host, or a save that failed):
   * their timeline and files stay in memory until the page closes, so that they play back and
   * export like the others; the downloaded bundle is their only lasting copy.
   */
  private readonly _memoryTalks = new Map<string, { timeline: Timeline; files: Map<string, Blob>; urls: Map<string, string> }>();
  /** Videos made in this page during the session, by talk: the list of talks plays them and offers them for download. */
  private readonly _sessionVideos = new Map<string, { url: string; name: string }>();
  /** A talk being exported in this page, in real time: the playback is not to be touched meanwhile. */
  private _exporting = false;
  /** The deck being exported as a web page: the server builds it, then this page delivers it. */
  private _webExporting = false;
  /** The last choices made for the web page in the Export dialog, kept for the session. */
  private _webChoice: { form: WebPageForm; notes: boolean; talks: boolean; source: boolean; all: boolean; destination: string | null } = { form: 'file', notes: true, talks: true, source: false, all: false, destination: null };
  private _printing = false;
  /** The last choices made in the print dialog, kept for the session. */
  private _printChoice: { pages: PrintPages; width: number } = { pages: 'stages', width: 2560 };
  private _editSource: ((at?: { x: number; y: number }) => void) | null = null;
  private _stateMessage = 'Loading…';
  private _noticeTimer: number | null = null;
  /** The tablets that said hello, by the id of their page: admitted (by trust or the pairing code), or waiting for approval. */
  private readonly _pads = new Map<string, PadEntry>();
  /** The tablets let in during this session (by the code, or allowed once), by device id: a page of theirs coming back is let in again. */
  private readonly _sessionPads = new Set<string>();
  private _padRequest!: HTMLElement;
  /** The offer to pair a tablet plugged in by cable. */
  private _cableOffer!: HTMLElement;
  /** What is plugged in by cable, as the server last told it. */
  private _cable: CableState = { links: [], devices: [] };
  /** The cable state whose offer was answered or dismissed, so that it is not made again until something changes. */
  private _cableAnswered = '';
  private _padList!: HTMLElement;
  private _frameTimer: number | null = null;
  private readonly _useLocation: boolean;
  private readonly _embedded: boolean;
  private readonly _features: Set<Feature>;
  /** Listeners on the document and the window, and timers, end with the player: `dispose` aborts them. */
  private readonly _abort = new AbortController();
  private _resizeObserver: ResizeObserver | null = null;
  private readonly _settings: PlayerSettings;
  /** The talk timer, whose notice is on the stage and which the progress bar shows while it runs. */
  private readonly _timer: TimerView;
  /** Where the deck stands, which the progress bar shows while the timer is off. */
  private _stopProgress = { value: 0, max: 1 };
  /** The timer's last reading while it runs, which the progress bar shows instead; null while it is paused or off. */
  private _timerReading: TimerReading | null = null;
  private readonly _dialog: HTMLDialogElement;
  private readonly _shortcuts: HTMLElement;
  private _capturing: ActionName | null = null;
  /** The pointer action whose gesture the settings dialog is waiting for, and how to stop waiting. */
  private _capturingGesture: { action: PointerAction; end: () => void } | null = null;

  constructor(host: HTMLElement, deck: ResolvedDeck, options: PlayerUIOptions = {}) {
    this._deck = deck;
    this._useLocation = options.useLocation ?? true;
    this._embedded = options.embedded ?? false;
    this._features = enabledFeatures(options.features);
    this._settings = loadSettings();
    this._renderingAtLoad = PlayerUI._reloadRendering(this._settings.rendering);
    if (!document.getElementById('zd-player-style')) {
      document.head.append(el('style', { id: 'zd-player-style', text: playerCss }));
    }
    const colorScheme = PlayerUI._isLight(deck.background) ? 'light' : 'dark';
    if (!this._embedded) {
      // The page is the player's: its title, colors and scrollbars follow the deck.
      document.title = deck.title;
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--background', deck.background);
      rootStyle.setProperty('--foreground', deck.foreground);
      rootStyle.colorScheme = colorScheme;
      document.body.classList.add('zd-page');
      document.body.style.background = deck.background;
    }

    this._slides = el('nav', { class: 'slides', 'aria-label': 'Jump to slide' });
    const aside = el(
      'aside',
      { 'aria-label': 'Slide outline' },
      el('div', { class: 'brand', text: 'ZOOMDOWN' }),
      el('h1', { class: 'deck-title', text: deck.title }),
      el('p', { class: 'hint', text: 'Explore the slides or follow the presentation.' }),
      this._slides,
      el(
        'details',
        {},
        el('summary', { text: 'Keyboard shortcuts' }),
        (this._shortcuts = el('p', {})),
      ),
    );
    this._renderShortcuts();
    this._outlineToggle = el('button', {
      class: 'outline-toggle',
      'aria-expanded': 'false',
      'aria-label': 'Show or hide the outline',
      title: 'Show or hide the outline (O)',
      text: '☰',
    });
    this._breadcrumb = el('span', { class: 'breadcrumb' });
    this._state = el('span', { class: 'state', role: 'status', 'aria-live': 'polite', text: 'Loading…' });
    this._recordLabel = el('span', { class: 'record-label', hidden: '', role: 'status' });
    const header = el('header', {}, this._outlineToggle, this._breadcrumb, this._recordLabel, this._state);

    this.stageHost = el('div', { class: 'zd-stage', tabindex: '0', 'aria-label': 'Presentation' });
    const penStyle = () => this._settings.pen;
    this._highlights = document.createElementNS(SVG_NS, 'svg');
    this._highlights.setAttribute('class', 'highlights slide');
    this._highlights.setAttribute('aria-hidden', 'true');
    this._slideInk = new InkSurface(this._highlights, penStyle, 'slide-ink');
    // The whiteboard: an opaque page over the slides with its own strokes, scrolled over an unbounded plane.
    this._boardLayer = el('div', { class: 'whiteboard', hidden: '', 'aria-label': 'Whiteboard' });
    this._board = document.createElementNS(SVG_NS, 'svg');
    this._board.setAttribute('class', 'highlights board');
    this._board.setAttribute('aria-hidden', 'true');
    this._boardInk = new InkSurface(this._board, penStyle, 'board-ink');
    this._boardLayer.append(this._board);
    this._spotlight = el('div', { class: 'spotlight', 'aria-hidden': 'true' });
    this._remoteCursor = el('div', { class: 'remote-cursor', hidden: '', 'aria-hidden': 'true' });
    this._camera = el('video', { class: 'camera', hidden: '', playsinline: '', autoplay: '', 'aria-label': 'Camera' });
    this._camera.muted = true;
    this._camera.addEventListener('loadedmetadata', () => this._layoutCamera());
    this._camera.addEventListener('emptied', () => this._layoutCamera());
    this._screen = el('video', { class: 'screen', hidden: '', playsinline: '', 'aria-label': 'Recorded screen' });
    this._screen.muted = true;
    this._screen.addEventListener('loadedmetadata', () => this._layoutCamera());
    this._system = el('audio', { class: 'system', hidden: '', 'aria-label': "The computer's sound" }) as HTMLAudioElement;
    this._error = el('p', { class: 'error', role: 'alert', hidden: '' });
    // While the deck loads: a bar and the slide count, nothing more.
    this._loadingBar = el('progress', { max: '1', value: '0', 'aria-label': 'Loading the deck' });
    this._loadingText = el('span', { class: 'count' });
    this._loading = el('div', { class: 'loading', role: 'status' }, this._loadingBar, this._loadingText);
    // Playback of a recorded talk: play or pause, a scrubber, the time, the export, and the way out.
    this._playToggle = el('button', { class: 'play-toggle', 'aria-label': 'Play or pause the recording', text: '▶' });
    this._playRange = el('input', { type: 'range', min: '0', max: '1000', value: '0', 'aria-label': 'Position in the recording' });
    this._playTime = el('span', { class: 'play-time', text: '0:00 / 0:00' });
    this._exportProgress = el('span', { class: 'export-progress', role: 'status', hidden: '' });
    const talks = el('button', { class: 'talks-button', text: 'Talks…', title: 'Choose, continue or delete a recorded talk' });
    talks.addEventListener('click', () => this.openRecordingList());
    const closePlayback = el('button', { class: 'close-playback', 'aria-label': 'Exit playback', title: 'Exit playback (Esc)', text: '×' });
    this._playbackBar = el('div', { class: 'playback-bar', hidden: '', role: 'group', 'aria-label': 'Recording playback' },
      this._playToggle, this._playRange, this._playTime, this._exportProgress, talks, closePlayback);
    this._playToggle.addEventListener('click', () => this._playback?.toggle());
    this._playRange.addEventListener('input', () => {
      const playback = this._playback;
      if (playback) playback.seek((Number(this._playRange.value) / 1000) * playback.duration);
    });
    closePlayback.addEventListener('click', () => this.closeRecording());
    this._padRequest = el('div', { class: 'pad-request', role: 'dialog', 'aria-label': 'Tablet pairing request', hidden: '' });
    this._cableOffer = el('div', { class: 'pad-request cable-offer', role: 'dialog', 'aria-label': 'Pair the tablet connected by cable', hidden: '' });
    // The timer is the presenter's: a page embedding decks keeps none through a reload, since its decks would share one.
    this._timer = new TimerView(this._settings.talkMinutes, !this._embedded, (reading) => {
      this._timerReading = reading;
      this._renderProgress();
    });
    this.stageHost.append(this._boardLayer, this._highlights, this._screen, this._system, this._camera, this._spotlight, this._remoteCursor, this._timer.notice, this._error, this._loading, this._padRequest, this._cableOffer);
    this._measure = new MeasureOverlay(this.stageHost);

    this._previous = el('button', { class: 'previous', 'aria-label': 'Previous step', title: 'Previous step (←)', text: '←' });
    this._next = el('button', { class: 'next', 'aria-label': 'Next step', title: 'Next step (→)', text: '→' });
    this._penColor = new Swatches(deck.foreground, (value) => this._pickColor(value), { toggle: true });
    this._updatePenCursor();
    this._speed = el('select', { class: 'speed-select', 'aria-label': 'Playback speed' });
    for (const speed of ['0.5', '1', '1.5', '2']) {
      const option = el('option', { value: speed, text: `${speed}×` });
      if (speed === '1') option.selected = true;
      this._speed.append(option);
    }
    this._counterInput = el('input', { class: 'counter-input', type: 'text', inputmode: 'numeric', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Step number: type another and press Enter to go there', title: 'Type a step number and press Enter to go there' });
    this._counterTotal = el('span', { class: 'counter-total' });
    this._counter = el('span', { class: 'counter' }, this._counterInput, this._counterTotal);
    this._counterInput.addEventListener('focus', () => this._counterInput.select());
    this._counterInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        this._goToTypedStop();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this._counterInput.blur();
      }
    });
    // Left without Enter, the field shows the stop it shows again.
    this._counterInput.addEventListener('blur', () => this._showStopNumber());
    this._boardButton = el('button', { class: 'board-button', text: 'Whiteboard', title: 'Show or hide the whiteboard (W)', 'aria-pressed': 'false' });
    this._boardButton.addEventListener('click', () => this.toggleWhiteboard());
    this._cameraButton = el('button', { class: 'camera-button', text: 'Camera', title: 'Cycle through corner, full screen and camera off (C)', 'aria-pressed': 'false' });
    this._cameraButton.addEventListener('click', () => void this.toggleCamera(this._cameraMode === 'off' ? 'corner' : 'off'));
    this._screenButton = el('button', { class: 'screen-button', text: 'Screen', title: 'Share your screen to record other apps when you switch to them (S). Red means sharing is on.', 'aria-pressed': 'false' });
    this._screenButton.addEventListener('click', () => void this.toggleScreen());
    this._screenPickButton = el('button', { class: 'screen-pick', text: '⌄', title: 'Choose another screen or window to record', 'aria-label': 'Choose another screen or window', hidden: '' });
    this._screenPickButton.addEventListener('click', () => void this.pickScreen());
    this._recordButton = el('button', { class: 'record-button', text: '● Record', title: 'Start or stop recording the talk (R)', 'aria-pressed': 'false' });
    // Only the pointer or the record shortcut starts, pauses or stops a talk: a key that would press
    // the focused button (Space or Enter, after the record dialog gave the focus back to it) must not
    // end a recording by mistake. A click made by a key has no pointer press behind it (detail 0).
    this._recordButton.addEventListener('click', (event) => {
      if (event.detail !== 0) void this.toggleRecording();
    });
    this._pauseButton = el('button', { class: 'pause-button', text: 'Pause', title: 'Pause or resume the recording', hidden: '' });
    this._pauseButton.addEventListener('click', (event) => {
      if (event.detail !== 0) this.pauseRecording();
    });
    this._recordingsButton = el('button', { class: 'recordings-button', text: '▶ Talk', title: 'Play a recorded talk', hidden: '' });
    this._recordingsButton.addEventListener('click', () => this.openRecordings());
    this._fullscreenButton = el('button', { class: 'fullscreen', text: 'Fullscreen' });
    this._printButton = el('button', { class: 'print-button', text: 'Print', title: 'Print to PDF (P)' });
    this._printButton.addEventListener('click', () => this.openPrint());
    this._exportButton = el('button', { class: 'export-button', text: 'Export', title: 'Export a web page or video (X)', hidden: '' });
    this._exportButton.addEventListener('click', () => void this.openExport());
    this._settingsButton = el('button', { class: 'settings-button', 'aria-label': 'Settings', title: 'Settings', text: '⚙' });
    this._dialog = this._buildSettingsDialog();
    this._progress = el('progress', { max: '1', value: '0', 'aria-label': 'Presentation progress' });
    const footer = el(
      'footer',
      {},
      el('div', { class: 'group buttons', role: 'group', 'aria-label': 'Navigation' }, this._previous, this._next, this._counter),
      el(
        'div',
        { class: 'group pen-controls', role: 'group', 'aria-label': 'Drawing' },
        this._penColor.element,
        this._boardButton,
      ),
      el('div', { class: 'group record-controls', role: 'group', 'aria-label': 'Camera and recording' }, this._cameraButton, this._screenButton, this._screenPickButton, this._recordButton, this._pauseButton, this._recordingsButton),
      el('div', { class: 'group page-controls', role: 'group', 'aria-label': 'Page' }, this._printButton, this._fullscreenButton, this._exportButton, this._settingsButton),
      // During a playback the bar takes the whole footer: nothing else can be used meanwhile.
      this._playbackBar,
      this._progress,
    );
    // A button clicked with the pointer gives the focus back to the page, so that the next key
    // goes to the deck without drawing a focus ring around the button; keyboard users keep theirs.
    for (const bar of [header, footer]) {
      bar.addEventListener('click', (event) => {
        const button = (event.target as HTMLElement).closest('button');
        if (!button || event.detail === 0) return;
        // Embedded, the keys reach the deck only while the focus is inside it, so the stage takes it over.
        if (this._embedded) this.stageHost.focus({ preventScroll: true });
        else button.blur();
      });
    }
    const main = el('main', {}, header, this.stageHost, footer, this._assistantMark);
    this.root = el('div', { class: 'zd-app outline-hidden' }, aside, main, this._dialog);
    // The ZoomDown app says so when an AI assistant works with it, before the player starts or after.
    this.setAssistant((window as Window & { __zoomdownAssistant?: string | null }).__zoomdownAssistant ?? null);
    this.root.style.setProperty('--background', deck.background);
    this.root.style.setProperty('--foreground', deck.foreground);
    this.root.style.colorScheme = colorScheme;
    this._applyFeatures(header, footer);
    // A timer kept running through a reload shows in the progress bar from the start.
    this._timer.refresh();
    host.replaceChildren(this.root);

    this._outlineToggle.addEventListener('click', () => this.toggleOutline());
    this._fullscreenButton.addEventListener('click', () => void this.fullscreen());
    this._settingsButton.addEventListener('click', () => this.openSettings());
    this._previous.addEventListener('click', () => void this._player?.previous());
    this._next.addEventListener('click', () => void this._player?.next());
    this._speed.addEventListener('change', () => {
      if (this._player) this._player.speed = Number(this._speed.value);
    });
    this._installPointerTools();
    // The camera's corner picture steps aside while the pointer is over it, so that what it covers shows.
    this.stageHost.addEventListener('pointermove', (event) => this._hoverCamera(event.clientX, event.clientY), { passive: true, signal: this._abort.signal });
    this.stageHost.addEventListener('pointerleave', () => this._hoverCamera(null, null), { signal: this._abort.signal });
    this._keys.addEventListener('keydown', ((event: KeyboardEvent) => this._onKeyDown(event)) as EventListener, { signal: this._abort.signal });
    // Leaving the deck for another tab, application or workspace, and coming back.
    document.addEventListener('visibilitychange', () => this._checkAway(), { signal: this._abort.signal });
    window.addEventListener('blur', () => this._checkAway(), { signal: this._abort.signal });
    window.addEventListener('focus', () => this._checkAway(), { signal: this._abort.signal });
    // The focus moving into or out of a live page (an iframe of the deck) counts as leaving and coming back.
    document.addEventListener('focusin', () => this._checkAway(), { signal: this._abort.signal });
    if (deck.showOutline && this._features.has('outline')) this.toggleOutline();
    this._layoutCamera();
    this._updateSpotlight();
  }

  /** Where the keys are read: the whole page in standalone mode, the player itself when embedded. */
  private get _keys(): EventTarget {
    return this._embedded ? this.root : document;
  }

  /** Whether a feature is on; the actions of one left out do nothing. */
  has(feature: Feature): boolean {
    return this._features.has(feature);
  }

  /** Hide the controls of the features left out, and the groups that end up empty. */
  private _applyFeatures(header: HTMLElement, footer: HTMLElement): void {
    const off = (feature: Feature) => !this._features.has(feature);
    this._outlineToggle.hidden = off('outline');
    if (off('outline')) this.root.querySelector('aside')?.remove();
    this._penColor.element.hidden = off('pen');
    this._boardButton.hidden = off('whiteboard');
    this._cameraButton.hidden = off('camera');
    this._screenButton.hidden = off('screen');
    if (off('screen')) this._screenPickButton.remove();
    this._recordButton.hidden = off('record');
    if (off('record')) {
      this._pauseButton.remove();
      this._recordingsButton.remove();
    }
    this._printButton.hidden = off('print');
    this._fullscreenButton.hidden = off('fullscreen');
    this._settingsButton.hidden = off('settings');
    this._updateExportButtons();
    for (const group of footer.querySelectorAll<HTMLElement>('.group')) {
      group.hidden = [...group.children].every((child) => (child as HTMLElement).hidden);
    }
    // The header keeps the breadcrumb and the state even when the outline, its only button, is left out.
    header.classList.toggle('no-outline', off('outline'));
  }

  /**
   * Take the player down: its listeners on the page, its observers, the camera and a recording in
   * progress, and the elements it built. The deck's own objects (stage, player) are disposed by the caller.
   */
  dispose(): void {
    this._abort.abort();
    this._resizeObserver?.disconnect();
    this._resizeObserver = null;
    if (this._noticeTimer !== null) clearTimeout(this._noticeTimer);
    if (this._frameTimer !== null) clearTimeout(this._frameTimer);
    this._timer.dispose();
    this._finishStroke();
    if (this._recorder) void this.toggleRecording();
    if (this._screenHeld()) void this.toggleScreen();
    this._exitPip();
    this._offerCameraWindow(false);
    if (this._cameraMode !== 'off') void this.toggleCamera('off');
    this.closeRecording();
    if (document.fullscreenElement === this.root) void document.exitFullscreen();
    if (this._dialog.open) this._dialog.close();
    if (!this._embedded) document.body.classList.remove('zd-page');
    this.root.remove();
  }

  /**
   * The progress bar: the share of the stops played, or while the timer runs the share of the
   * talk's time gone by, in the same bar. In full screen, where the footer is gone, the bar stays
   * along the bottom edge while the timer runs (the class `timing`).
   */
  private _renderProgress(): void {
    const progress = this._progress;
    const reading = this._timerReading;
    if (reading) {
      progress.max = 1;
      progress.value = reading.share;
      const label = `Talk timer: ${reading.left}`;
      if (progress.title !== label) {
        progress.title = label;
        progress.setAttribute('aria-label', label);
      }
    } else {
      progress.max = this._stopProgress.max;
      progress.value = this._stopProgress.value;
      if (progress.title) {
        progress.removeAttribute('title');
        progress.setAttribute('aria-label', 'Presentation progress');
      }
    }
    this.root.classList.toggle('timing', reading !== null);
  }

  private _renderShortcuts(): void {
    const keys = (action: ActionName) => this._settings.bindings[action].map(describeCombo).join(' / ') || '—';
    const { pen, pointer, advance, edit, measure } = this._settings.pointer;
    const gestures = [
      pen === null ? null : `${describeGesture(pen, 'drag')}: draw with the pen. Press ${keys('draw')} to toggle drawing or open the whiteboard to turn it on. Press ${keys('color1')}–${keys('color5')} to draw in a color, or press the same key again to stop. A stylus always draws.`,
      pointer === null ? null : `${describeGesture(pointer, 'hold')}: laser or spotlight (${keys('pointer')} switches)`,
      pointer === null ? null : `${describeGesture(pointer, 'drag')}: mark${this._settings.markFade === null ? '' : `, fading ${this._settings.markFade} s after it is released`} · ${pointer ? describeGesture(pointer, 'scroll') : 'scroll'}: resize`,
      advance === null ? null : `${describeGesture(advance, 'click')}: next stop`,
      edit === null || !this._editSource ? null : `${describeGesture(edit, 'click')}: open the element's source in the editor`,
      measure === null ? null : `${describeGesture(measure, 'hold')}: show slide coordinates · ${describeGesture(measure, 'drag')}: measure a rectangle`,
    ].filter((line): line is string => line !== null);
    const lines = [
      `${keys('next')}: continue`, `${keys('previous')}: previous stop`, `${keys('replay')}: replay`, `${keys('home')}: overview`,
      `${keys('fullscreen')}: fullscreen`, `${keys('exit')}: normal view`, `${keys('outline')}: toggle outline`,
      ...gestures,
      `${keys('undo')}: undo stroke`, `${keys('redo')}: redo stroke`, `${keys('clear')}: clear strokes`,
      `${keys('whiteboard')}: whiteboard (${(['boardLeft', 'boardRight', 'boardUp', 'boardDown'] as const).map(keys).join(' ')} or scroll with a wheel or two fingers to pan. Press ${keys('saveBoard')} to save beside the deck.)`,
      `${keys('camera')}: show the camera in a corner, then full screen, then turn it off. The corner view floats over other apps. Full screen pauses screen capture.`, `${keys('screen')}: start or stop sharing. Choose a screen to record when you leave the deck.`, `${keys('record')}: start recording or continue a saved talk`,
      `${keys('timer')}: start or pause the talk timer, which the progress bar shows instead of the steps (${keys('timerReset')} resets it)`,
      ...(this._editSource ? [`${keys('edit')}: open the source for this step`] : []),
      `${keys('settings')}: settings`,
    ];
    const nodes: Array<Node | string> = [];
    lines.forEach((line, index) => {
      if (index) nodes.push(document.createElement('br'));
      nodes.push(line);
    });
    this._shortcuts.replaceChildren(...nodes);
  }

  private static _isLight(color: string): boolean {
    const match = color.replace('#', '').match(/../g);
    if (!match || match.length < 3) return false;
    const channels = match.slice(0, 3).map((channel) => {
      const value = parseInt(channel, 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722 > 0.179;
  }

  /** Show how far the deck's preparation is: the slide reached out of the total. */
  setLoading(progress: { index: number; total: number } | null): void {
    if (progress === null) {
      this._loading.hidden = true;
      return;
    }
    this._loading.hidden = false;
    this._loadingBar.value = progress.total ? progress.index / progress.total : 0;
    this._loadingText.textContent = `${progress.index} / ${progress.total}`;
    this._state.textContent = 'Loading…';
  }

  showError(message: string): void {
    this._loading.hidden = true;
    this._error.hidden = false;
    this._error.textContent = message;
    this._stateMessage = 'Error';
    this._state.textContent = 'Error';
  }

  /** Connect the interface to a prepared player. */
  bind(player: Player, stage: Stage, navigation: NavigationData): void {
    this._player = player;
    this._stage = stage;
    this._navigation = navigation;
    // A recording keeps the stage's proportions, so that a video can show what the window showed.
    let resized: number | null = null;
    stage.afterResize.push(() => {
      if (resized !== null) clearTimeout(resized);
      resized = window.setTimeout(() => {
        resized = null;
        const aspect = this._stageAspect();
        if (aspect && this._recorder) this._note({ type: 'stage', aspect });
      }, 300);
    });
    if (this._settings.reversePlayback !== null) player.reversePlayback = this._settings.reversePlayback;
    this._syncSettingsForm();
    const slides = new Map(navigation.slides.map((slide) => [slide.id, slide]));
    const ancestors = (id: number | null) => {
      const path: NavigationData['slides'] = [];
      const seen = new Set<number>();
      let slide = id === null ? undefined : slides.get(id);
      while (slide && !seen.has(slide.id)) {
        seen.add(slide.id);
        path.unshift(slide);
        slide = slide.parent === null ? undefined : slides.get(slide.parent);
      }
      return path;
    };
    this._slides.replaceChildren();
    this._buttons.clear();
    for (const slide of navigation.slides) {
      const button = el('button', { text: slide.name });
      button.style.paddingLeft = `${12 + 15 * (ancestors(slide.id).length - 1)}px`;
      const first = player.firstEntry(slide.id);
      button.disabled = first < 0;
      button.addEventListener('click', () => {
        if (!this._playback) void player.goTo(first, false);
      });
      this._slides.append(button);
      this._buttons.set(slide.id, button);
    }
    player.on('clipchange', ({ index }) => {
      const clip = navigation.clips[index];
      if (clip.slide !== this._highlightedSlide) {
        if (this._live?.surface === 'slide') this._finishStroke();
        this._slideInk.reset();
        this._marks = this._marks.filter((mark) => mark.surface !== 'slide');
        this._broadcast({ type: 'ink', surface: 'slide', op: 'replace', strokes: [] });
      }
      this._highlightedSlide = clip.slide;
      this._sendState();
      this._breadcrumb.textContent = ancestors(clip.slide).map((slide) => slide.name).join(' / ');
      this._showStopNumber(index);
      this._stopProgress = { value: index + 1, max: navigation.clips.length };
      this._renderProgress();
      this._previous.disabled = index === 0;
      this._next.disabled = index === navigation.clips.length - 1;
      for (const [id, button] of this._buttons) button.setAttribute('aria-current', String(id === clip.slide));
      if (this._useLocation) history.replaceState(null, '', `#step=${index + 1}`);
      this._layoutHighlights();
    });
    player.on('navigate', ({ index, autoplay, rewind }) => {
      const stop = stopRef(navigation, index);
      if (!stop) return;
      this._note(rewind ? { type: 'rewind', stop } : { type: 'go', stop, autoplay });
    });
    player.on('speedchange', ({ value }) => {
      this._note({ type: 'speed', value });
      this._speed.value = String(value);
    });
    void this._refreshRecordings();
    player.on('state', ({ state, message }) => {
      this._stateMessage = message;
      this._renderState();
      // Once a stop settles (text sharpened by then), the tablet gets a fresh picture.
      if (state !== 'playing' && state !== 'looping') this._requestFrame(250);
    });
    this._loading.hidden = true;
    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => {
        this._layoutHighlights();
        // A camera placed over a filmed screen follows the picture's place in the stage.
        if (this._camera.classList.contains('placed')) this._layoutCamera();
        this._requestFrame(400);
      });
      this._resizeObserver.observe(this.stageHost);
    }
    this._layoutHighlights();
  }

  toggleOutline(): void {
    const hidden = this.root.classList.toggle('outline-hidden');
    this._outlineToggle.setAttribute('aria-expanded', String(!hidden));
  }

  async fullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await this.root.requestFullscreen();
    } catch {
      this._state.textContent = 'Fullscreen unavailable';
    }
  }

  /** The stop shown, `index` (by default the player's), in the counter, unless the user is typing there. */
  private _showStopNumber(index = this._player?.index ?? 0): void {
    const total = this._navigation?.clips.length ?? 0;
    this._counterTotal.textContent = `/ ${total}`;
    this._counterInput.style.width = `${Math.max(1, String(total).length) + 0.6}ch`;
    if (document.activeElement !== this._counterInput) this._counterInput.value = String(index + 1);
  }

  /** Go to the stop whose number was typed in the counter; a number out of range goes to the nearest stop. */
  private _goToTypedStop(): void {
    const total = this._navigation?.clips.length ?? 0;
    const typed = Number.parseInt(this._counterInput.value.trim(), 10);
    const player = this._player;
    this._counterInput.blur();
    // While a recording plays, the deck follows the recording, as the outline's buttons do.
    if (!player || !total || !Number.isFinite(typed) || this._playback) return;
    void player.goTo(Math.min(total, Math.max(1, typed)) - 1, false);
  }

  private _onKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    // The step counter is a field for a number: a key that does nothing there (a remote's Page
    // Down, say, after a click on the counter) leaves the field and serves the deck.
    const fromCounter = target === this._counterInput && !editsText(event);
    if (!fromCounter && (/^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName) || target.isContentEditable)) return;
    const combo = keyCombo(event);
    if (!combo) return;
    if (this._capturing) {
      event.preventDefault();
      if (combo !== 'Escape') this._assignBinding(this._capturing, combo);
      this._capturing = null;
      this._renderBindings();
      return;
    }
    // Any open dialog (settings, recordings, print) keeps the keys to itself.
    if (this._dialog.open || this.root.querySelector('dialog[open]')) return;
    // Space presses a focused button, except those of the recording, which only the pointer presses: there it serves the deck.
    if (combo === 'Space' && /^(BUTTON|SUMMARY)$/.test(target.tagName) && !target.matches('.record-button, .pause-button')) return;
    const action = this._actionForCombo(combo);
    if (!action) return;
    event.preventDefault();
    if (fromCounter) this._counterInput.blur();
    this._runAction(action);
  }

  /**
   * The action a key combination runs now, or null. The key of a feature the page left out stays
   * the browser's: F5 reloads a page whose deck has no full screen.
   */
  private _actionForCombo(combo: string): ActionName | null {
    const action = this._boundAction(combo);
    const feature = action && featureOf(action);
    return feature && !this._features.has(feature) ? null : action;
  }

  private _boundAction(combo: string): ActionName | null {
    // While a recording plays, the keys serve the playback: the deck follows the recording, not the viewer.
    if (this._playback) {
      const deckAction = actionFor(this._settings, combo);
      return actionFor(this._settings, combo, ['playback']) ?? (deckAction === 'fullscreen' ? deckAction : null);
    }
    // The whiteboard's keys (the arrows scroll it) come before the deck's while it is shown.
    return actionFor(this._settings, combo, this._boardOn ? ['board', 'deck'] : ['deck']);
  }

  /** The keys taken from a live page on their way down, whose release is taken too. */
  private readonly _pageKeys = new Set<string>();

  /**
   * A key pressed or released inside a live page of the deck (an iframe the player can listen
   * to): whether the player takes it, in which case the page must not see it. A key the player
   * has a use for (a shortcut, the arrows included) is the player's alone, so that the two never
   * both act on it; a copy goes where the player reads its keys, so that it works as when the deck
   * has the focus. Modifier keys alone are passed on and left to the page as well, since they act
   * on nothing by themselves (holding one picks a pointer tool, so a stroke can cross the page).
   * Keys typed into a field of the page stay the page's.
   */
  pageKey(event: KeyboardEvent): boolean {
    const target = event.target as HTMLElement | null;
    if (target && (/^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName ?? '') || target.isContentEditable)) return false;
    const forward = () => {
      const copy = new KeyboardEvent(event.type, {
        key: event.key, code: event.code, location: event.location, repeat: event.repeat,
        ctrlKey: event.ctrlKey, shiftKey: event.shiftKey, altKey: event.altKey, metaKey: event.metaKey,
        bubbles: true, cancelable: true,
      });
      this._keys.dispatchEvent(copy);
    };
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) {
      forward();
      return false;
    }
    if (event.type === 'keyup') {
      if (!this._pageKeys.delete(event.code || event.key)) return false;
      forward();
      return true;
    }
    const combo = keyCombo(event);
    if (!combo) return false;
    const taken = this._capturing !== null || (!this._dialog.open && !this.root.querySelector('dialog[open]') && this._actionForCombo(combo) !== null);
    if (!taken) return false;
    this._pageKeys.add(event.code || event.key);
    forward();
    return true;
  }

  private _runAction(action: ActionName): void {
    const feature = featureOf(action);
    if (feature && !this._features.has(feature)) return;
    const player = this._player;
    switch (action) {
      case 'next': void player?.next(); break;
      case 'previous': void player?.previous(); break;
      case 'home': void player?.home(); break;
      case 'replay': void player?.replay(); break;
      case 'fullscreen': void this.fullscreen(); break;
      case 'exit': if (document.fullscreenElement) void this.fullscreen(); break;
      case 'outline': this.toggleOutline(); break;
      case 'undo': this.undoStroke(); break;
      case 'redo': this.redoStroke(); break;
      case 'clear': this.clearStrokes(); break;
      case 'draw': this.toggleDrawing(); break;
      case 'color1': case 'color2': case 'color3': case 'color4': case 'color5':
        this.pickPenColor(Number(action.slice(5)));
        break;
      case 'saveBoard': void this.saveBoard(); break;
      case 'settings': this.openSettings(); break;
      case 'pointer': this.togglePointerMode(); break;
      case 'whiteboard': this.toggleWhiteboard(); break;
      case 'edit':
        if (this._editSource) this._editSource();
        else this.notice('To open source lines in your editor, open the deck in the desktop app');
        break;
      case 'camera': void this.toggleCamera(); break;
      case 'screen': void this.toggleScreen(); break;
      case 'record': void this.toggleRecording(); break;
      case 'timer': this._timer.toggle(); break;
      case 'timerReset': this._timer.reset(); break;
      case 'print': this.openPrint(); break;
      case 'export': void this.openExport(); break;
      case 'boardLeft': this._panBoardBy(-1, 0); break;
      case 'boardRight': this._panBoardBy(1, 0); break;
      case 'boardUp': this._panBoardBy(0, 1); break;
      case 'boardDown': this._panBoardBy(0, -1); break;
      // While a video is exported from the page, the recording must play through untouched: its keys are off.
      case 'playPause': if (!this._exporting) this._playback?.toggle(); break;
      case 'seekBack': if (this._playback && !this._exporting) this._playback.seek(this._playback.time - 5000); break;
      case 'seekForward': if (this._playback && !this._exporting) this._playback.seek(this._playback.time + 5000); break;
      case 'playStart': if (!this._exporting) this._playback?.seek(0); break;
      case 'closePlayback': if (this._playback) this.closeRecording(); break;
    }
  }

  /**
   * How the inverse search opens the editor: with the point of a click, the element under it;
   * without, the current stop. Null (the default) outside the preview server.
   */
  set editSource(handler: ((at?: { x: number; y: number }) => void) | null) {
    this._editSource = handler;
    this._renderShortcuts();
  }

  get editSource(): ((at?: { x: number; y: number }) => void) | null {
    return this._editSource;
  }

  /**
   * Run `action` once no modifier key is held, or after a moment. The editor is launched by
   * the server right away, and some editors read a modifier held at launch as a request for
   * a special mode (Option opens Sublime Text in safe mode on macOS), so the gesture's own key
   * must be up first.
   */
  private _whenModifiersReleased(action: () => void): void {
    if (this._modifiers === '') return action();
    let done = false;
    const run = () => {
      if (done) return;
      done = true;
      document.removeEventListener('keyup', onKey, true);
      window.removeEventListener('blur', run);
      action();
    };
    const onKey = (event: KeyboardEvent) => {
      if (!event.altKey && !event.shiftKey && !event.ctrlKey && !event.metaKey) run();
    };
    document.addEventListener('keyup', onKey, true);
    window.addEventListener('blur', run);
    window.setTimeout(run, 2500);
  }

  /** Show a message in the header for a few seconds, then the player state again. */
  notice(message: string): void {
    if (this._noticeTimer !== null) clearTimeout(this._noticeTimer);
    this._state.textContent = message;
    this._noticeTimer = window.setTimeout(() => {
      this._noticeTimer = null;
      this._renderState();
    }, 3000);
  }

  /**
   * The header's state: the player's, then what is on, as in "Paused | Whiteboard | Camera | Screen | Recording".
   * The camera and the screen are independent, so both may show.
   */
  private _composeState(): string {
    const parts = [this._stateMessage];
    if (this._boardOn) parts.push('Whiteboard');
    if (this._drawingOn) parts.push('Pen');
    if (this._playback) {
      if (this._screenShown()) parts.push('Screen');
      if (this._cameraFull && !this._camera.hidden && !this._screenShown()) parts.push('Camera');
    } else {
      if (this._cameraMode !== 'off') parts.push('Camera');
      if (this._screenFilming) parts.push('Screen');
    }
    const recorder = this._recorder;
    if (recorder) parts.push(recorder.state === 'paused' ? 'Recording paused' : 'Recording');
    return parts.join(' | ');
  }

  /** During playback, whether a filmed screen fills the frame now: from the screen lane, or from the camera lane of an earlier recording. */
  private _screenShown(): boolean {
    return Boolean(this._playback && (this._playback.screenPart || (this._playback.part?.source === 'screen' && this._camera.videoWidth > 0)));
  }

  /** The element showing the filmed screen during playback, for the export: the screen element, or the camera element for an earlier recording; null when none. */
  private _screenVideo(): HTMLVideoElement | null {
    if (!this._playback) return null;
    if (this._playback.screenPart) return this._screen;
    return this._playback.part?.source === 'screen' ? this._camera : null;
  }

  /** Show the state in the header, unless a notice is up. */
  private _renderState(): void {
    if (this._noticeTimer === null) this._state.textContent = this._composeState();
  }

  /** Remove the most recent stroke of the surface in front (the whiteboard when shown, else the slide). */
  undoStroke(): void {
    this._finishStroke();
    const surface = this._activeSurface();
    if (this._surface(surface).undo()) {
      this._broadcast({ type: 'ink', surface, op: 'undo' });
      this._note({ type: 'ink', surface, op: { op: 'undo' } });
    }
  }

  /** Put back the last undone stroke. */
  redoStroke(): void {
    const surface = this._activeSurface();
    if (this._surface(surface).redo()) {
      this._broadcast({ type: 'ink', surface, op: 'redo' });
      this._note({ type: 'ink', surface, op: { op: 'redo' } });
    }
  }

  /** Erase every stroke of the surface in front; undo brings them back one by one. */
  clearStrokes(): void {
    this._finishStroke();
    const surface = this._activeSurface();
    if (this._surface(surface).clear().length) {
      this._broadcast({ type: 'ink', surface, op: 'clear' });
      this._note({ type: 'ink', surface, op: { op: 'clear' } });
    }
  }

  /** Show or hide the whiteboard: a blank page with its own strokes and history, kept while slides change. */
  toggleWhiteboard(on = !this._boardOn): void {
    if (this._playback || !this._features.has('whiteboard')) return;
    this._setBoardShown(on);
    this._broadcast({ type: 'board', on, pan: { ...this._boardTarget } });
  }

  /**
   * Save the whiteboard beside the deck (`<deck>.whiteboard.json`), where the deck finds it when it
   * opens again; marks of the pointer gesture still to fade are left out. Saving an empty whiteboard
   * removes the file.
   */
  async saveBoard(): Promise<void> {
    if (this._playback || !this._features.has('whiteboard')) return;
    const deck = this._deck.file?.url;
    if (!deck || !boardStoreAvailable()) {
      this.notice('To save the whiteboard, open the deck in the desktop app');
      return;
    }
    if (!boardSaveAvailable()) {
      this.notice('Save the whiteboard on the presenting computer');
      return;
    }
    this._finishStroke();
    const fading = new Set(this._marks.filter((mark) => mark.surface === 'board').map((mark) => mark.id));
    const strokes = this._boardInk.strokes.filter((stroke) => !fading.has(stroke.id));
    try {
      const { file, removed } = await saveBoard(deck, { strokes, pan: { ...this._boardTarget } });
      if (strokes.length) this.notice(`Whiteboard saved in ${file} (${strokes.length} ${strokes.length === 1 ? 'stroke' : 'strokes'})`);
      else this.notice(removed ? `Whiteboard empty. Removed ${file}` : 'Nothing to save. The whiteboard is empty');
    } catch (error) {
      this.notice(`The whiteboard could not be saved: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Bring back the whiteboard saved beside the deck, as if it had just been drawn: its strokes join
   * the history, so that undo takes them back one by one and a finger erases them. A whiteboard
   * drawn on already in this session is left as it is.
   */
  async restoreBoard(): Promise<void> {
    const deck = this._deck.file?.url;
    if (!deck || !this._features.has('whiteboard') || !boardStoreAvailable()) return;
    const board = await loadBoard(deck);
    if (!board?.strokes.length || this._playback || this._boardInk.strokes.length || this._live?.surface === 'board') return;
    this._boardInk.replace(board.strokes);
    this._setBoardPan(board.pan.x, board.pan.y, false);
    this._broadcast({ type: 'ink', surface: 'board', op: 'replace', strokes: this._boardInk.strokes });
    this._broadcast({ type: 'board', on: this._boardOn, pan: { ...this._boardTarget } });
    const count = board.strokes.length;
    this.notice(`Restored the whiteboard (${count} ${count === 1 ? 'stroke' : 'strokes'}). Use ${this._settings.bindings.whiteboard.map(describeCombo)[0] ?? 'the Whiteboard button'} to open it`);
  }

  // ---------------------------------------------------------------------
  // Camera: off, in a corner or full frame as the presenter sets it; the recording's picture during playback
  // ---------------------------------------------------------------------

  /**
   * Step the camera (off → in a corner → full frame → off), or go straight to `mode`. The first
   * step asks the browser for the camera chosen in the settings. A recording in progress keeps
   * the camera while it is on; during a playback only full frame or not can be chosen. The
   * camera is independent of the screen: it stays as set while the screen is filmed, in its
   * corner only, since the screen has the frame then.
   */
  async toggleCamera(mode?: CameraMode): Promise<void> {
    if (this._playback) {
      this._setCameraFull(mode ? mode === 'full' : !this._cameraFull);
      return;
    }
    const next = mode ?? (this._cameraMode === 'off' ? 'corner' : this._cameraMode === 'corner' ? 'full' : 'off');
    if (next === this._cameraMode) return;
    if (next !== 'off' && !this._cameraStream && !(await this._acquireCamera())) return;
    const wasOn = this._cameraMode !== 'off';
    const wasFull = this._cameraMode === 'full';
    this._cameraMode = next;
    this._cameraButton.setAttribute('aria-pressed', String(next !== 'off'));
    this._setCameraFull(next === 'full');
    // Only the corner picture floats, and only while the deck is left.
    this._offerCameraWindow(next === 'corner');
    if (next === 'off') {
      // The recording closes the file with the picture before the camera goes.
      if (wasOn) await this._recordPicture();
      this._setCameraStream(null);
    } else if (next === 'full') {
      // Full frame is the page's: the floating window closes, and the screen is not filmed meanwhile.
      this._exitPip();
      if (this._screenFilming) await this._setScreenFilming(false);
      if (!wasOn) await this._recordPicture();
    } else {
      await this._recordPicture();
    }
    this._layoutCamera();
    this._noteCameraPlace();
    // A deck left meanwhile (back from full frame, say) films again, and the corner picture floats.
    if (wasFull || next === 'corner') this._checkAway();
  }

  /**
   * The camera's corner picture is in the page while the deck has the focus, where the rendered
   * video has it too, and floats over the other applications in a window of its own while the
   * deck is left, where the presenter puts it: the desktop app opens its own window every time,
   * on every workspace; a browser allows a page to open one only at certain moments (after a click
   * into a live page of the deck, or when Chrome asks on leaving the tab). The window closes when
   * the deck has the focus again. Whenever it is open the frame in the page is hidden. The camera
   * is recorded in its own lane all along; while a screen is filmed, the recording notes where
   * the floating window is, and the video draws the camera there (see `_noteCameraPlace`).
   */
  private async _floatCamera(float: boolean): Promise<void> {
    if (float) {
      if (this._cameraMode !== 'corner' || this._pipWindow || !(await this._openCameraWindow())) return;
    } else {
      if (!this._pipWindow) return;
      this._exitPip();
    }
    this._layoutCamera();
    this._noteCameraPlace();
    await this._recordPicture();
  }

  /** Let Chrome open the floating window by itself when the deck's tab is left, as it does for a page that uses the camera; only while the camera is in its corner. */
  private _offerCameraWindow(on: boolean): void {
    try {
      navigator.mediaSession?.setActionHandler('enterpictureinpicture' as MediaSessionAction, on ? () => void this._floatCamera(true) : null);
    } catch {
      /* not an action this browser knows */
    }
  }

  /** The pointer moved over the stage, or left it (null): the corner picture steps aside while the pointer is over it, where the setting asks so. */
  private _hoverCamera(x: number | null, y: number | null): void {
    const camera = this._camera;
    let over = false;
    if (x !== null && y !== null && this._settings.recording.hideCameraOnHover && !camera.hidden && !camera.classList.contains('full')) {
      const box = camera.getBoundingClientRect();
      over = x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    }
    if (over === this._cornerHovered) return;
    this._setCornerHovered(over);
    this._layoutCamera();
  }

  /** The corner picture set aside by the pointer, or back; a recording keeps it, so that the video shows what the presenter showed. */
  private _setCornerHovered(on: boolean): void {
    if (on === this._cornerHovered) return;
    this._cornerHovered = on;
    this._noteCornerHidden();
  }

  /** The pointer over the desktop app's floating camera window, or off it: the window hides meanwhile, and a recording keeps that too. */
  private _setFloatHovered(on: boolean): void {
    if (on === this._floatHovered) return;
    this._floatHovered = on;
    const doc = this._pipWindow && !this._pipWindow.closed ? this._pipWindow.document : null;
    doc?.body.classList.toggle('aside', on);
    this._noteCornerHidden();
  }

  /** Tell the recording whether the camera's picture is set aside now, in the deck's corner or in its floating window, so that the video leaves it out then. */
  private _noteCornerHidden(): void {
    const hidden = this._cornerHovered || this._floatHovered;
    if (hidden === this._cornerNoted) return;
    this._cornerNoted = hidden;
    if (!this._playback) this._note({ type: 'corner', hidden });
  }

  /**
   * Whether the camera lane of the recording carries the camera picture now: exactly while the
   * camera is on, without a break, so that its file never restarts on leaving or coming back to
   * the deck (a restart loses the first frames of the new file), and so that the video always has
   * the camera, whatever the filmed screen shows (see `_noteCameraPlace`).
   */
  private _cameraInRecording(): boolean {
    return this._cameraMode !== 'off' && Boolean(this._cameraStream);
  }

  /**
   * Note in the recording where the camera goes over the filmed screen from now on: the place of
   * its floating window, as fractions of the screen the window is on, while a screen is filmed and
   * the window is open; else its corner (null). The video draws the camera there from its own lane,
   * never counting on the filmed screen to show it: over the picture of a whole screen filmed, where
   * it covers the window's own image when that screen shows it, so that the camera never appears
   * twice, and at the same place of the frame for a window or a tab filmed, which leave the floating
   * window out. Noted when the window opens, closes or comes to rest after a move, and when the
   * filming starts, stops or changes what it films.
   */
  private _noteCameraPlace(): void {
    const place = this._cameraPlaceNow();
    const key = placeKey(place);
    if (key === this._cameraPlaceKey) return;
    this._cameraPlaceKey = key;
    this._note({ type: 'camera-place', place });
  }

  /** The camera's place over the filmed screen now, or null for its corner (see `_noteCameraPlace`). */
  private _cameraPlaceNow(): CameraPlace | null {
    const pip = this._pipWindow;
    if (this._cameraMode !== 'corner' || !pip || pip.closed || !this._screenFilming) return null;
    const spot = placeOnScreen(windowBox(pip), this._screenAreas(pip));
    if (!spot) return null;
    if (this._screenSurface() !== 'monitor') return { ...spot, within: 'frame' };
    const settings = this._screenStream?.getVideoTracks()[0]?.getSettings();
    const aspect = settings?.width && settings.height ? Math.round((settings.width / settings.height) * 10_000) / 10_000 : null;
    return { ...spot, within: 'screen', ...(aspect ? { aspect } : {}) };
  }

  /**
   * The screens, in the coordinates of `window.screenX`: exactly, from the Window Management API,
   * where it is allowed (always in the desktop app; in a browser, once the site was allowed to);
   * else the one screen there is; else the deck's screen when the deck fills it, and the floating
   * window's screen from its available area, which may be off by the height of a menu bar.
   */
  private _screenAreas(pip: Window): ScreenArea[] {
    if (this._screenDetails?.screens.length) return this._screenDetails.screens.map(({ left, top, width, height }) => ({ left, top, width, height }));
    type Legacy = Screen & { isExtended?: boolean; availLeft?: number; availTop?: number };
    const own = window.screen as Legacy;
    if (own.isExtended !== true) return [{ left: 0, top: 0, width: own.width, height: own.height }];
    const areas: ScreenArea[] = [];
    if (document.fullscreenElement) areas.push({ left: window.screenX, top: window.screenY, width: own.width, height: own.height });
    let theirs: Legacy = own;
    try {
      theirs = pip.screen as Legacy;
    } catch {
      /* the window is gone */
    }
    areas.push({ left: theirs.availLeft ?? 0, top: theirs.availTop ?? 0, width: theirs.width, height: theirs.height });
    return areas;
  }

  /**
   * Get the screens' places (see `_screenAreas`). The desktop app allows it; a browser when the
   * site was allowed before, or, with `ask`, after asking (see `_screensToAskFor`).
   */
  private async _loadScreenDetails(ask = false): Promise<void> {
    const query = (window as Window & { getScreenDetails?: () => Promise<ScreenDetailsLike> }).getScreenDetails;
    if (this._screenDetails || typeof query !== 'function') return;
    try {
      const state = IN_DESKTOP_APP ? 'granted' : (await navigator.permissions.query({ name: 'window-management' as PermissionName })).state;
      if (state === 'denied' || (state === 'prompt' && !ask)) return;
      // The browser's question takes the focus: no leave of the deck meanwhile.
      if (state === 'prompt') this._prompting++;
      try {
        this._screenDetails = await query.call(window);
      } finally {
        if (state === 'prompt') this._promptEnded();
      }
      // The places noted so far were estimates: note again with the screens known.
      this._noteCameraPlace();
    } catch {
      /* not allowed: the estimates stand */
    }
  }

  /**
   * Whether a recording should ask the browser to let the deck know where the screens are: only
   * where the answer matters and the browser has not been asked, that is, in a browser that floats
   * the camera, on a computer with more than one screen, with a camera chosen in the settings. On
   * one screen its place is exact without asking, and the desktop app needs no question.
   */
  private async _screensToAskFor(): Promise<boolean> {
    const extended = (window.screen as Screen & { isExtended?: boolean }).isExtended === true;
    if (IN_DESKTOP_APP || this._screenDetails || !extended || !(window as PipWindow).documentPictureInPicture) return false;
    if (this._settings.recording.camera === 'none' || typeof (window as Window & { getScreenDetails?: unknown }).getScreenDetails !== 'function') return false;
    try {
      return (await navigator.permissions.query({ name: 'window-management' as PermissionName })).state === 'prompt';
    } catch {
      return false;
    }
  }

  /** Whether the camera is in its floating window over the other applications now. */
  private _cameraFloating(): boolean {
    return this._pipWindow !== null;
  }

  /**
   * Let the recording in progress, if any, capture the camera lane that applies from now on:
   * the sound with the camera while it is in the recording, else the sound alone. The screen is
   * a lane of its own (see `_setScreenFilming`).
   */
  private async _recordPicture(): Promise<void> {
    const recorder = this._recorder;
    if (!recorder || !recorder.capturing) return;
    const audio = this._recordStream?.getAudioTracks() ?? [];
    const camera = this._cameraInRecording() ? this._cameraStream?.getVideoTracks() ?? [] : [];
    // The file being written carries this picture already: a new file would only restart the camera's recording.
    const picture = camera[0]?.id ?? null;
    if (picture === this._lanePicture) return;
    this._lanePicture = picture;
    try {
      await recorder.switchStream(new MediaStream([...audio, ...camera]), 'camera');
    } catch (error) {
      this.notice(`The picture could not be recorded: ${(error as Error).message}`);
    }
  }

  /** The deck was left during a recording without a share: offer the browser's picker; a refusal holds for the rest of the session. */
  private _offerScreen(): void {
    const offer = el('div', { class: 'render-offer screen-offer', role: 'status' });
    const share = el('button', { class: 'add', text: 'Share the screen' });
    const later = el('button', { text: 'Not in this session' });
    const close = () => {
      offer.remove();
      if (this._screenOffer === offer) this._screenOffer = null;
    };
    share.addEventListener('click', () => {
      close();
      void this._acquireScreen().then((shared) => {
        if (shared) this._checkAway();
      });
    });
    later.addEventListener('click', () => {
      close();
      this._screenDeclined = true;
    });
    offer.append(el('span', { text: `You switched away from the slides. To include other apps in your recording, share your screen. When ${SCREEN_ASKER} asks, choose what to record each time you leave the slides.` }), share, later);
    this.root.append(offer);
    this._screenOffer = offer;
  }

  /**
   * Open the camera's floating window, with the camera filling it, mirrored as the presenter sees
   * it: it stays in view over every application. In a browser it is a document picture-in-picture
   * window, the size the settings give the corner picture, which the browser places and keeps a
   * close button on; closing it turns the camera off. In the desktop app it is the app's own
   * window, on every workspace, at the usual corner of the deck's screen (the corner and size the
   * settings give the picture): the pointer passes through it to what is underneath, and it hides
   * while the pointer is over it, where the setting asks so (see `_openAppCameraWindow`). Resolves
   * with whether it opened; where the browser has no such windows, or allows none now, it does not.
   */
  private async _openCameraWindow(): Promise<boolean> {
    const stream = this._cameraStream;
    if (!stream || this._pipWindow) return Boolean(this._pipWindow);
    // The app's page has the browser's kind too, but it opens only after a click, which leaving the deck is not.
    const documentPip = IN_DESKTOP_APP ? undefined : (window as PipWindow).documentPictureInPicture;
    if (!documentPip && !IN_DESKTOP_APP) return false;
    const focused = document.hasFocus();
    void this._loadScreenDetails();
    try {
      let pip: Window | null;
      if (documentPip) {
        const width = Math.round(this.stageHost.clientWidth * this._settings.recording.size) || 320;
        pip = await documentPip.requestWindow({ width, height: Math.round((width * 9) / 16), disallowReturnToOpener: true });
      } else {
        pip = this._openAppCameraWindow();
      }
      if (!pip) return false;
      this._pipWindow = pip;
      const doc = pip.document;
      doc.title = 'Camera';
      const style = doc.createElement('style');
      style.textContent = documentPip
        ? 'html,body{margin:0;height:100%;background:#000;overflow:hidden}video{display:block;width:100%;height:100%;object-fit:cover}video.mirror{transform:scaleX(-1)}'
        // The app's window is see-through: the picture's rounded corners, and nothing at all while it steps aside.
        : 'html,body{margin:0;height:100%;background:transparent;overflow:hidden}video{display:block;width:100%;height:100%;object-fit:cover;background:#000;border-radius:6px;transition:opacity .15s ease}video.mirror{transform:scaleX(-1)}body.aside video{opacity:0}';
      doc.head.append(style);
      const video = doc.createElement('video');
      video.muted = true;
      video.autoplay = true;
      video.setAttribute('playsinline', '');
      video.className = this._settings.recording.mirror ? 'mirror' : '';
      video.srcObject = stream;
      doc.body.append(video);
      if (!documentPip) {
        // The pointer reaches the window though it passes through (desktop/main.mjs): over it, the picture steps aside.
        doc.documentElement.addEventListener('mouseenter', () => {
          if (this._settings.recording.hideCameraOnHover) this._setFloatHovered(true);
        });
        doc.documentElement.addEventListener('mouseleave', () => this._setFloatHovered(false));
      }
      void video.play().catch(() => undefined);
      // The new window took the focus: the page gets it back (a live page of the deck, say), so that the keys keep working there.
      if (focused) window.focus();
      // Closed with its button: the camera goes off with its window.
      pip.addEventListener('pagehide', () => this._cameraWindowClosed(pip));
      this._watchCameraWindow(pip);
      this._layoutCamera();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * The desktop app's floating camera window, at the usual corner of the deck's screen: the corner
   * the settings choose, with the margin the deck gives the picture, and the picture's share of the
   * screen's width, out of the menu bar and the Dock. The app keeps it above every application on
   * every workspace and lets the pointer pass through it (desktop/main.mjs).
   */
  private _openAppCameraWindow(): Window | null {
    type Legacy = Screen & { availLeft?: number; availTop?: number };
    const own = window.screen as Legacy;
    const { corner, size } = this._settings.recording;
    const width = Math.max(160, Math.round(own.width * size));
    const height = Math.round((width * 9) / 16);
    const marginX = Math.round(own.availWidth * 0.015);
    const marginY = Math.round(own.availHeight * 0.015);
    const left = (own.availLeft ?? 0) + (corner.endsWith('right') ? own.availWidth - width - marginX : marginX);
    const top = (own.availTop ?? 0) + (corner.startsWith('bottom') ? own.availHeight - height - marginY : marginY);
    return window.open('about:blank', 'zoomdown-camera', `popup,width=${width},height=${height},left=${Math.round(left)},top=${Math.round(top)}`);
  }

  /**
   * While the floating window is open: notice when it comes to rest after a move (the browser's
   * window is dragged), to note its new place in the recording, and notice when it closed without
   * saying so.
   */
  private _watchCameraWindow(pip: Window): void {
    this._stopWatchingCameraWindow();
    let seen: string | null = null;
    let resting = true;
    this._cameraWindowTimer = window.setInterval(() => {
      if (this._pipWindow !== pip) {
        this._stopWatchingCameraWindow();
        return;
      }
      if (pip.closed) {
        this._cameraWindowClosed(pip);
        return;
      }
      const box = windowBox(pip);
      const key = `${box.x} ${box.y} ${box.width} ${box.height}`;
      if (key !== seen) {
        seen = key;
        resting = false;
        return;
      }
      if (resting) return;
      resting = true;
      this._noteCameraPlace();
    }, 400);
  }

  private _stopWatchingCameraWindow(): void {
    if (this._cameraWindowTimer !== null) window.clearInterval(this._cameraWindowTimer);
    this._cameraWindowTimer = null;
  }

  /** The floating window was closed by the presenter (its close button): the camera goes off with it. */
  private _cameraWindowClosed(pip: Window): void {
    if (this._pipWindow !== pip) return;
    this._pipWindow = null;
    this._stopWatchingCameraWindow();
    this._setFloatHovered(false);
    if (this._cameraMode === 'corner') void this.toggleCamera('off');
    else this._layoutCamera();
  }

  private _exitPip(): void {
    const pip = this._pipWindow;
    this._stopWatchingCameraWindow();
    this._setFloatHovered(false);
    if (pip) {
      this._pipWindow = null;
      pip.close();
    }
  }

  // ---------------------------------------------------------------------
  // Filming the screen: what happens in another application while the talk goes on there
  // ---------------------------------------------------------------------

  /**
   * Hold a screen share, or let it go, as the Screen button and the S key do. Holding one asks the
   * browser which screen or window to share (its picker, which a page can neither skip nor fill
   * in, opens on the kind of surface chosen last time). Holding a share films nothing by itself:
   * while it is held, the screen is filmed exactly while the presenter is away from the deck
   * (another application, window or tab), and a recording in progress takes the filmed screen in
   * a lane of its own; coming back to the deck stops the filming. Letting the share go ends a
   * filming under way. The Screen button is red exactly while a share is held, and the header
   * says Screen while the screen is filmed.
   */
  async toggleScreen(): Promise<void> {
    if (this._playback) return;
    if (this._screenHeld()) {
      // Letting the share go ends a filming under way with it.
      if (this._screenFilming) await this._setScreenFilming(false);
      this._releaseScreen();
      return;
    }
    if (!(await this._acquireScreen())) return;
    // The deck may be left already (a live page has the focus, say): the new share films from now on.
    this._checkAway();
  }

  /** Ask the browser for another screen or window in place of the share held, and film it. */
  async pickScreen(): Promise<void> {
    if (this._playback || !(await this._acquireScreen())) return;
    if (!this._screenFilming) {
      await this._setScreenFilming(true);
      return;
    }
    // Filming goes on with the new share: the screen lane closes its file and begins another.
    const recorder = this._recorder;
    const screen = this._screenStream;
    if (recorder?.capturing && screen) {
      await recorder.stopScreen();
      await recorder.startScreen(screen).catch((error: Error) => this.notice(`The screen could not be recorded: ${error.message}`));
    }
    // A window shared in place of the whole screen, or the other way round, changes whether it shows the camera's window.
    this._noteCameraPlace();
    await this._recordPicture();
  }

  /** The kind of surface shared, as the browser reports it: 'monitor', 'window', 'browser', or null when it does not say. */
  private _screenSurface(): string | null {
    return (this._screenStream?.getVideoTracks()[0]?.getSettings() as { displaySurface?: string } | undefined)?.displaySurface ?? null;
  }

  /** What is shared, for the button's title: "the entire screen", "a window", "a tab", or "the screen" when the browser does not say. */
  private _screenLabel(): string {
    const surface = this._screenSurface();
    return surface === 'monitor' ? 'the entire screen' : surface === 'window' ? 'a window' : surface === 'browser' ? 'a tab' : 'the screen';
  }

  /** Whether a share from before is still live, so that it can be filmed again without the picker. */
  private _screenHeld(): boolean {
    return Boolean(this._screenStream?.getVideoTracks().some((track) => track.readyState === 'live'));
  }

  /** Ask the browser for a screen, replacing any share held; false (with a notice) when it cannot, or the picker was dismissed. */
  private async _acquireScreen(): Promise<boolean> {
    if (typeof navigator.mediaDevices?.getDisplayMedia !== 'function') {
      this.notice('This browser cannot capture the screen here');
      return false;
    }
    try {
      // The picker opens on the kind of surface chosen last time (a whole screen at first) and leaves this tab out.
      // The computer's sound comes with the share where the browser offers it (a whole screen or a tab, with the box ticked), untouched by the microphone's processing.
      const audio = this._settings.recording.systemAudio ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false } : false;
      const options = { video: { displaySurface: this._settings.recording.screenSurface, frameRate: { ideal: 15 } }, audio, systemAudio: 'include', selfBrowserSurface: 'exclude' };
      this._prompting++;
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia(options as DisplayMediaStreamOptions);
      } finally {
        this._promptEnded();
      }
      this._releaseScreen();
      this._screenStream = stream;
      const surface = (stream.getVideoTracks()[0]?.getSettings() as { displaySurface?: string } | undefined)?.displaySurface;
      if (surface === 'monitor' || surface === 'window' || surface === 'browser') {
        this._settings.recording.screenSurface = surface;
        saveSettings(this._settings);
      }
      // Stopping the share from the browser's own bar ends the track.
      for (const track of stream.getVideoTracks()) {
        track.addEventListener('ended', () => {
          if (this._screenStream !== stream) return;
          this.notice('Screen sharing stopped. Press S to share again');
          void this._setScreenFilming(false).then(() => this._releaseScreen());
        });
      }
      // The sound alone may end too (the browser's bar has a control for it): its lane closes.
      for (const track of stream.getAudioTracks()) track.addEventListener('ended', () => void this._syncSystemLane());
      this._updateScreenButton();
      void this._syncSystemLane();
      return true;
    } catch (error) {
      this.notice(`No screen: ${(error as Error).message}`);
      return false;
    }
  }

  private _releaseScreen(): void {
    const stream = this._screenStream;
    this._screenStream = null;
    for (const track of stream?.getVideoTracks() ?? []) track.stop();
    // The sound's track outlives the share until its lane has closed its file, so that the file ends cleanly.
    const audio = stream?.getAudioTracks() ?? [];
    const closing = this._recorder?.systemSound ? this._recorder.stopSystem() : Promise.resolve();
    void closing.catch(() => undefined).finally(() => {
      for (const track of audio) track.stop();
    });
    this._updateScreenButton();
  }

  /**
   * Record the computer's sound exactly while a recording captures and the share held carries
   * it (and the setting asks for it): in a lane of its own, all along, whatever the screen
   * lane does, so that the sound of a demonstration is kept also while the deck has the focus.
   */
  private async _syncSystemLane(): Promise<void> {
    const recorder = this._recorder;
    if (!recorder?.capturing) return;
    const audio = this._screenStream?.getAudioTracks().filter((track) => track.readyState === 'live') ?? [];
    const want = audio.length > 0 && this._settings.recording.systemAudio;
    if (want && !recorder.systemSound) await recorder.startSystem(new MediaStream(audio)).catch((error: Error) => this.notice(`The computer's sound could not be recorded: ${error.message}`));
    else if (!want && recorder.systemSound) await recorder.stopSystem();
  }

  /** Whether the share held carries the computer's sound. */
  private _systemSoundHeld(): boolean {
    return Boolean(this._screenStream?.getAudioTracks().some((track) => track.readyState === 'live'));
  }

  /** The Screen button: red exactly while the browser lets this page capture a screen (a share held), "Filming" while the screen is filmed. */
  private _updateScreenButton(): void {
    const held = this._screenHeld();
    this._screenPickButton.hidden = !held;
    this._screenButton.classList.toggle('held', held);
    this._screenButton.textContent = 'Screen';
    this._screenButton.title = held
      ? `Stop sharing ${this._screenLabel()} (S). The shared content is recorded when you leave the slides. Use the arrow to change what you share.`
      : `Share your screen (S). When ${SCREEN_ASKER} asks, choose what to record when you switch away from the slides.`;
  }

  /**
   * Film the screen into the recording, in a lane of its own beside the camera, or stop. The
   * camera stays as the presenter set it, in its corner only while the screen has the frame, and
   * its lane keeps its picture all along: the recording notes where its floating window is, for
   * the video to draw it there (see `_noteCameraPlace`).
   */
  private async _setScreenFilming(on: boolean): Promise<void> {
    if (on === this._screenFilming) return;
    // While the camera fills the frame the presenter is on the slides: no filming until it leaves full frame.
    if (on && this._cameraFull) return;
    this._screenFilming = on;
    this._autoFilming = false;
    this._awayWhileFilming = false;
    this._screenButton.setAttribute('aria-pressed', String(on));
    this.root.classList.toggle('screen-filming', on);
    this._updateScreenButton();
    this._renderState();
    const recorder = this._recorder;
    if (recorder?.capturing) {
      const screen = this._screenStream;
      if (on && screen) await recorder.startScreen(screen).catch((error: Error) => this.notice(`The screen could not be recorded: ${error.message}`));
      else if (!on) await recorder.stopScreen();
    }
    this._noteCameraPlace();
    await this._recordPicture();
  }

  /**
   * The deck was left or come back to (the page hidden or shown, the window out of focus or in):
   * settle what that means a moment later, once the focus has stopped moving.
   */
  private _checkAway(): void {
    if (this._awayTimer !== null) clearTimeout(this._awayTimer);
    this._awayTimer = setTimeout(() => {
      this._awayTimer = null;
      this._applyAway();
    }, 250);
  }

  /**
   * While a share is held, leaving the deck films the screen by itself (the camera, if on, is
   * set aside) and coming back stops the filming and brings the camera back, unless the
   * setting says otherwise. A filming started by hand is left alone until the deck is left and
   * come back to. The browser's own prompts take the focus too, so a check waits for them.
   */
  private _applyAway(): void {
    if (this._playback || this._prompting) return;
    // The camera's window exists only while the deck is left: the focus in it changes nothing.
    if (this._pipWindow && !this._pipWindow.closed && this._pipWindow.document.hasFocus()) return;
    const away = awayFromDeck(this.stageHost, document);
    void this._floatCamera(away);
    if (!this._screenHeld()) {
      // Left during a recording with no share: the browser's picker needs a click, so the deck asks for one, once per session.
      if (away && this._recorder && !this._screenDeclined && !this._screenOffer) this._offerScreen();
      return;
    }
    if (away) {
      if (this._screenFilming) {
        this._awayWhileFilming = true;
      } else {
        void this._setScreenFilming(true);
        this._autoFilming = true;
      }
    } else if (this._screenFilming && (this._autoFilming || this._awayWhileFilming)) {
      void this._setScreenFilming(false);
    }
  }

  /** A prompt of the browser closed: count it out once the focus has settled, then look where the deck stands. */
  private _promptEnded(): void {
    setTimeout(() => {
      this._prompting--;
      this._checkAway();
    }, 500);
  }

  private _setCameraFull(on: boolean): void {
    if (on === this._cameraFull) return;
    this._finishStroke();
    this._cameraFull = on;
    this._note({ type: 'camera', on });
    this._layoutCamera();
    this._updateSpotlight();
    this._renderState();
  }

  /** Start the camera chosen in the settings for a live picture; false (with a notice) when there is none. */
  private async _acquireCamera(): Promise<boolean> {
    const choice = this._settings.recording.camera;
    if (choice === 'none') {
      this.notice('Choose a camera under Settings ▸ Recording first');
      return false;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      this.notice('This browser can’t access the camera here');
      return false;
    }
    try {
      this._prompting++;
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: this._captureConstraints().video || true });
      } finally {
        this._promptEnded();
      }
      this._setCameraStream(stream);
      return true;
    } catch (error) {
      this.notice(`No camera: ${(error as Error).message}`);
      return false;
    }
  }

  /** Show a live stream in the camera element (null releases it). */
  private _setCameraStream(stream: MediaStream | null): void {
    for (const track of this._cameraStream?.getTracks() ?? []) track.stop();
    this._cameraStream = stream;
    if (!stream) this._exitPip();
    if (stream) {
      this._camera.removeAttribute('src');
      this._camera.srcObject = stream;
      this._camera.muted = true;
      void this._camera.play().catch(() => undefined);
    } else if (!this._playback) {
      this._camera.srcObject = null;
      if (this._cameraFull) this._setCameraFull(false);
    }
    if (!stream) {
      this._cameraMode = 'off';
      this._cameraButton.setAttribute('aria-pressed', 'false');
    }
    this._layoutCamera();
  }

  /** Place the camera picture: hidden without a source, full frame when switched to, else in the chosen corner. */
  private _layoutCamera(): void {
    const camera = this._camera;
    // A filmed screen fills the frame, fitted rather than cropped: from the screen lane in its own
    // element, or, for a recording made before the screen had a lane, from the camera lane's file.
    // Either takes the frame the moment its part is chosen, before a frame has arrived, so that the
    // live page underneath never shows its present content in place of the recorded picture.
    const screenLane = Boolean(this._playback?.screenPart);
    const oldScreen = Boolean(this._playback?.part?.source === 'screen');
    // Live: the camera while it is on, in the page only when it has no floating window of its own or fills the frame.
    // Playback: the camera lane's file, when it carries a picture (a filmed screen counts from the start).
    const hasPicture = this._playback ? camera.videoWidth > 0 || oldScreen : Boolean(this._cameraStream) && (this._cameraFull || !this._pipWindow);
    camera.hidden = !hasPicture;
    const floating = this._pipWindow?.document.querySelector('video');
    if (floating) floating.className = this._settings.recording.mirror ? 'mirror' : '';
    const { corner, size, mirror } = this._settings.recording;
    camera.dataset.corner = corner;
    camera.style.setProperty('--pip-size', `${size * 100}%`);
    // The presenter's own picture mirrors like a mirror does; a recording is shown as recorded.
    this._screen.hidden = !screenLane;
    camera.classList.toggle('mirror', mirror && !this._playback);
    camera.classList.toggle('screen', oldScreen);
    // The camera never fills the frame over a filmed screen: it keeps its corner there.
    const full = oldScreen || (this._cameraFull && !screenLane);
    camera.classList.toggle('full', full);
    // The corner picture steps aside under the pointer (the viewer's, or the presenter's as recorded); a picture gone or full frame ends that.
    if (this._cornerHovered && (!hasPicture || full)) this._setCornerHovered(false);
    camera.classList.toggle('aside', hasPicture && !full && (this._cornerHovered || (Boolean(this._playback) && (this._playbackCornerHidden || (this._playbackCameraInScreen && screenLane)))));
    // Over a filmed screen the camera goes where its floating window was, when it had one, as the video puts it.
    const place = this._playback && screenLane && !full ? this._playbackCameraPlace : null;
    camera.classList.toggle('placed', place !== null);
    const width = this.stageHost.clientWidth;
    const height = this.stageHost.clientHeight;
    if (place && width > 0 && height > 0) {
      const picture = this._screen.videoWidth > 0 ? { width: this._screen.videoWidth, height: this._screen.videoHeight } : null;
      const box = placeBox(place, width, height, picture);
      camera.style.left = `${(box.x / width) * 100}%`;
      camera.style.top = `${(box.y / height) * 100}%`;
      camera.style.width = `${(box.width / width) * 100}%`;
      camera.style.height = `${(box.height / height) * 100}%`;
    } else {
      for (const property of ['left', 'top', 'width', 'height']) camera.style.removeProperty(property);
    }
    this.stageHost.classList.toggle('camera-on', (full && hasPicture) || screenLane);
    this._renderState();
  }

  // ---------------------------------------------------------------------
  // Recording a talk
  // ---------------------------------------------------------------------

  /** Stamp an event on the recording's clock, when one is running. */
  private _note(event: UntimedEvent): void {
    this._recorder?.mark(event);
  }

  /** Record the laser or spotlight while it is shown, a few times a second, and when it goes. */
  private _markPointer(shown: boolean): void {
    if (!this._recorder) return;
    if (!shown) {
      if (this._pointerMarked) this._note({ type: 'pointer-off' });
      this._pointerMarked = false;
      return;
    }
    const now = performance.now();
    if (this._pointerMarked && now - this._lastPointerMark < 33) return;
    this._lastPointerMark = now;
    this._pointerMarked = true;
    const pointer = this._pointer as { x: number; y: number };
    const { scale } = this._highlightGeometry();
    const point = this._surfacePoint(pointer.x, pointer.y, 'slide');
    this._note({ type: 'pointer', mode: this._settings.pointerMode, x: Math.round(point.x), y: Math.round(point.y), r: Math.round(this._radius / scale) });
  }

  get recording(): boolean {
    return this._recorder !== null;
  }

  /**
   * Show the mark of an AI assistant at work, with `note` saying who works (its tooltip), or with
   * null take it away. The ZoomDown app calls this while an assistant's tools are connected to it.
   */
  setAssistant(note: string | null): void {
    this._assistantMark.hidden = !note;
    this._assistantMark.title = note ?? '';
    this._assistantMark.setAttribute('aria-label', note ?? '');
    this.root.classList.toggle('assistant', Boolean(note));
  }

  async toggleRecording(): Promise<void> {
    if (this._recorder) await this.stopRecording();
    else await this.startRecording();
  }

  /** Continue a recording: the dialog opens with it chosen; the new part is stamped after its end and kept as a further media file. */
  async continueRecording(entry: RecordingEntry): Promise<void> {
    await this.startRecording(entry);
  }

  /**
   * Record the talk with the devices chosen in the settings, after the dialog that says what is
   * kept and asks whether to start a new talk or to continue a saved one (`preselect` names the
   * one offered first).
   */
  async startRecording(preselect: RecordingEntry | null = null): Promise<void> {
    if (this._recorder || !this._player || !this._navigation) return;
    const askScreens = await this._screensToAskFor();
    const choice = await this._confirmRecording(preselect, askScreens);
    if (choice === false || this._recorder) return;
    let append: { name: string; timeline: Timeline } | null = null;
    if (choice) {
      try {
        append = { name: choice.name, timeline: await loadTimeline(this._deck.base as string, choice) };
      } catch (error) {
        this.notice((error as Error).message);
        return;
      }
    }
    if (this._playback) this.closeRecording();
    this._stopDeviceTest();
    // The microphone is opened here; the camera is the presenter's to turn on, and is recorded while it is.
    let stream: MediaStream | null = null;
    this._voiceless = false;
    this._silence?.close().catch(() => undefined);
    this._silence = null;
    if (typeof navigator.mediaDevices?.getUserMedia === 'function') {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: this._captureConstraints().audio });
      } catch (error) {
        // The talk is recorded all the same, without the voice: a silent track takes the microphone's place.
        const silence = silentAudio();
        if (silence) {
          stream = silence.stream;
          this._silence = silence.context;
          this._voiceless = true;
        }
        this.notice(silence ? `No microphone (${(error as Error).message}): recording without your voice` : `No microphone (${(error as Error).message}): recording the timeline only`);
      }
    } else {
      this.notice('No microphone available. Recording slide actions without audio');
    }
    // A share asked for at the start, while the click that started this still counts, so that leaving the deck films it.
    if (stream && this._settings.recording.screenOnRecord && !this._screenStream) await this._acquireScreen();
    // With more than one screen, the browser is asked where they are (once: it keeps the answer), so that the video
    // puts the camera exactly where its floating window is (see `_screenAreas`). After the share, which needs the click.
    if (askScreens) await this._loadScreenDetails(true);
    // The camera lane has the sound and the camera; a screen filmed already has its own lane, begun below.
    const videoTracks = this._cameraInRecording() ? this._cameraStream?.getVideoTracks() ?? [] : [];
    // The talk's bundle is opened now and written as the talk goes; without the server, or when it refuses, the talk is kept in memory for a download.
    const name = append?.name ?? recordingName(new Date());
    let session: RecordingSession | null = null;
    if (this._deck.base && recordingStoreAvailable()) {
      session = new RecordingSession(this._deck.base, name);
      try {
        await session.open();
      } catch (error) {
        this.notice(`Can’t save the talk with the deck (${(error as Error).message}). Your browser will download it instead`);
        session = null;
      }
    }
    // A file's number in the bundle is the recorder's, in the order files begin, after the talk's earlier files; the timeline names it the same way.
    const first = (append?.timeline.media.length ?? 0) + 1;
    const sink = session ? { begin: (capture: { type: string; lane: MediaLane; index: number }) => session.begin(first + capture.index, capture.type, capture.lane), write: (chunk: Blob, lane: MediaLane) => session.chunk(chunk, lane), end: (lane: MediaLane) => session.end(lane) } : undefined;
    const recorder = new Recorder({ stream: stream && videoTracks.length ? new MediaStream([...stream.getAudioTracks(), ...videoTracks]) : stream, source: 'camera', sink });
    try {
      await recorder.start();
    } catch (error) {
      this.notice((error as Error).message);
      for (const track of stream?.getTracks() ?? []) track.stop();
      // The bundle opened for nothing: a continued talk gets its timeline back, a new one is removed.
      if (session && append) await session.finish(append.timeline).catch(() => undefined);
      else if (session) await deleteRecording(this._deck.base as string, name).catch(() => undefined);
      return;
    }
    this._recorder = recorder;
    this._recordStream = stream;
    this._lanePicture = stream ? videoTracks[0]?.id ?? null : undefined;
    void this._syncSystemLane();
    if (this._screenFilming && this._screenStream && recorder.capturing) void recorder.startScreen(this._screenStream).catch(() => undefined);
    this._appendTo = append;
    this._session = session;
    this._talkName = name;
    this._draftTick = 0;
    this._pointerMarked = false;
    const ink = { slide: this._slideInk.strokes, board: this._boardInk.strokes };
    for (const event of initialEvents(stopRef(this._navigation, this._player.index), this._boardOn, this._boardTarget, this._cameraFull, this._player.speed, this._stageAspect(), ink)) recorder.mark(event);
    this._cornerNoted = this._cornerHovered || this._floatHovered;
    if (this._cornerNoted) recorder.mark({ type: 'corner', hidden: true });
    // A new recording starts with the camera in its corner: its place is noted when it has one.
    this._cameraPlaceKey = null;
    this._noteCameraPlace();
    this._recordButton.textContent = '■ Stop';
    this._recordButton.setAttribute('aria-pressed', 'true');
    this._pauseButton.hidden = false;
    this._pauseButton.textContent = 'Pause';
    this._recordLabel.hidden = false;
    this._recordTimer = window.setInterval(() => this._updateRecordLabel(), 500);
    this._updateRecordLabel();
    const what = !stream
      ? 'slide actions only'
      : this._voiceless
        ? `without your voice because the microphone is unavailable${videoTracks.length ? ', with the camera' : ' (camera and screen are included when active)'}`
        : videoTracks.length ? 'with the camera' : 'audio (camera and screen are included when active)';
    this.notice(append ? `Continuing ${append.name} at ${formatTime(append.timeline.duration)}, recording ${what}` : `Recording ${what}`);
  }

  /**
   * Say what a recording will keep and where it goes, and ask whether to start a new talk or to
   * continue a saved one: resolves with the talk to continue, null for a new one, or false when
   * the dialog is dismissed.
   */
  private _confirmRecording(preselect: RecordingEntry | null, askScreens = false): Promise<RecordingEntry | null | false> {
    const option = (select: HTMLSelectElement, kind: string) => {
      const text = select.selectedOptions[0]?.textContent ?? '';
      return !text || text === 'Default' ? `The computer's default ${kind}` : text;
    };
    const stored = Boolean(this._deck.base && recordingStoreAvailable());
    const camera = this._settings.recording.camera === 'none'
      ? 'Disabled in settings.'
      : this._cameraMode === 'off'
        ? `${option(this._cameraSelect, 'camera')}. Off. Press C to turn it on. The camera records only while it’s on.`
        : `${option(this._cameraSelect, 'camera')}. On (${this._cameraMode === 'full' ? 'full screen' : 'corner view'}). Recording continues while the camera is on.`;
    // On more than one screen the browser asks once where they are, for the camera's place over a filmed screen.
    const screens = askScreens ? ' You have multiple displays. Your browser will ask to “manage windows on all your displays” so the video can match the camera window’s position. If you decline, ZoomDown estimates its position.' : '';
    // The computer's sound comes with the share, also with one made during the talk: said whether a share is held or not.
    const wantSound = this._settings.recording.systemAudio;
    const sound = !wantSound
      ? " Computer audio is off in settings."
      : ` Screen sharing includes computer audio ${SHARE_SOUND}.`;
    const others: Array<Node | string> = this._screenHeld()
      ? ['Screen sharing is on. ZoomDown records the shared content when you leave the slides.',
        ...(!wantSound ? [sound] : this._systemSoundHeld()
          ? [" Computer audio is recorded throughout the talk."]
          : [el('span', { class: 'warning', text: ` This share has no computer audio. Use the arrow beside Screen to share again. You can include audio ${SHARE_SOUND}.` })])]
      : [this._settings.recording.screenOnRecord
        ? `${SCREEN_ASKER.charAt(0).toUpperCase()}${SCREEN_ASKER.slice(1)} will ask what to share when recording starts. ZoomDown records the shared content when you leave the slides.${sound}`
        : `Press S now or during the talk to share your screen. Only then can ZoomDown record other apps when you switch to them.${sound}`];
    const stop = stored
      ? "Playback skips pauses. Press R to stop. ZoomDown saves the talk as you go in the deck’s recordings folder. You can continue it later."
      : "Playback skips pauses. Press R to stop and download a zip file. Keep it in a recordings folder beside the deck. Use ▶ Talk to play it before closing this page.";
    const dialog = el('dialog', { class: 'settings record' });
    const close = el('button', { class: 'close', 'aria-label': 'Close', text: '×' });
    // What to record: a new talk, or more of a saved one (only where the server keeps them).
    const what = el('select', { 'aria-label': 'What to record' });
    what.append(el('option', { value: '', text: 'A new talk' }));
    const continuable = stored ? this._recordings : [];
    for (const entry of continuable) {
      const when = entry.recorded ? new Date(entry.recorded).toLocaleString() : entry.name;
      what.append(el('option', { value: entry.name, text: `Continue the talk from ${when} (${formatTime(entry.duration)})` }));
    }
    if (preselect && continuable.includes(preselect)) what.value = preselect.name;
    const seam = fieldHint();
    const start = el('button', { class: 'primary', autofocus: '' });
    const cancel = el('button', { text: 'Cancel' });
    const update = () => {
      const chosen = continuable.find((entry) => entry.name === what.value) ?? null;
      start.textContent = chosen ? 'Continue recording' : 'Start recording';
      seam.textContent = chosen ? `Return to the slide where you stopped before recording. New material starts at ${formatTime(chosen.duration)}.` : 'The new recording uses the current date and time as its name.';
    };
    what.addEventListener('change', update);
    update();
    const item = (title: string, ...text: Array<Node | string>) => el('li', {}, el('strong', { text: title }), ...text);
    dialog.append(
      el('header', {}, el('h2', { text: 'Record the talk' }), close),
      el('section', {},
        el('p', { class: 'intro', text: 'ZoomDown records your voice, camera feed when active and actions on the slides. Play the talk back on this deck or export it as a video.' }),
        ...(continuable.length ? [field('Record', what, seam)] : []),
        el('ul', { class: 'summary' },
          item('Microphone', option(this._micSelect, 'microphone')),
          item('Camera', camera + screens),
          item('Other programs', ...others),
          item('When you stop', stop))),
      el('div', { class: 'buttons' }, cancel, start),
    );
    return new Promise((resolve) => {
      let result: RecordingEntry | null | false = false;
      start.addEventListener('click', () => {
        result = continuable.find((entry) => entry.name === what.value) ?? null;
        dialog.close();
      });
      cancel.addEventListener('click', () => dialog.close());
      close.addEventListener('click', () => dialog.close());
      dialog.addEventListener('close', () => { dialog.remove(); resolve(result); });
      this.root.append(dialog);
      dialog.showModal();
    });
  }

  private _updateRecordLabel(): void {
    const recorder = this._recorder;
    if (!recorder) return;
    const offset = this._appendTo?.timeline.duration ?? 0;
    this._recordLabel.textContent = `${recorder.state === 'paused' ? '❚❚' : '●'} ${formatTime(offset + recorder.elapsed)}`;
    this._recordLabel.classList.toggle('paused', recorder.state === 'paused');
    this._renderState();
    // The server gets a draft of the timeline, so that a talk cut short by a crash is closed from it: every two seconds
    // in the first ten (a talk cut short that early is still listed), every ten seconds after, as the draft grows.
    const tick = ++this._draftTick;
    if (this._session && this._talkName && recorder.state === 'recording' && (tick <= 20 ? tick % 4 === 0 : tick % 20 === 0)) {
      void this._session.draft(this._timelineSoFar(recorder, this._talkName)).catch(() => undefined);
    }
  }

  /** A fresh timeline for a talk that began at `started`. */
  private _freshTimeline(started: Date): Timeline {
    return {
      version: 1,
      deck: { title: this._deck.title, hash: structureHash(this._navigation as NavigationData) },
      recorded: started.toISOString(),
      duration: 0,
      media: [],
      pip: { corner: this._settings.recording.corner, size: this._settings.recording.size },
      events: [],
    };
  }

  /** Describe captured media files as the timeline lists them, numbered after the talk's existing ones (name.webm, name.part2.webm, …). */
  private _describeParts(name: string, first: number, parts: ReadonlyArray<Omit<CapturedMedia, 'blob'>>): TimelineMedia[] {
    // Named by the number each file got as it began (as the bundle names it), not by its place in the list, which follows the order files ended.
    return parts.map((captured) => ({ ...describeMedia(name, captured.type, first + captured.index, captured.duration), start: captured.start, ...(captured.source === 'screen' ? { source: 'screen' as const } : {}), ...(captured.lane ? { lane: captured.lane } : {}), ...(!captured.lane && this._voiceless ? { voice: false as const } : {}) }));
  }

  /** The timeline as it would be if the talk stopped now. */
  private _timelineSoFar(recorder: Recorder, name: string): Timeline {
    const previous = this._appendTo?.timeline ?? this._freshTimeline(new Date());
    return appendPart(previous, { events: [...recorder.events], duration: Math.round(recorder.elapsed), media: this._describeParts(name, previous.media.length + 1, recorder.parts) });
  }

  /** Pause the recording, or resume it; the gap is left out of the talk. */
  pauseRecording(): void {
    const recorder = this._recorder;
    if (!recorder) return;
    if (recorder.state === 'recording') {
      this._finishStroke();
      recorder.pause();
      this._pauseButton.textContent = 'Resume';
    } else if (recorder.state === 'paused') {
      recorder.resume();
      this._pauseButton.textContent = 'Pause';
    }
    this._updateRecordLabel();
  }

  /** Stop recording and keep the talk next to the deck, or offer it as downloads. */
  async stopRecording(): Promise<void> {
    const recorder = this._recorder;
    if (!recorder) return;
    this._finishStroke();
    if (this._pointerMarked) {
      this._note({ type: 'pointer-off' });
      this._pointerMarked = false;
    }
    this._recorder = null;
    this._lanePicture = undefined;
    this._screenOffer?.remove();
    this._screenOffer = null;
    if (this._recordTimer !== null) clearInterval(this._recordTimer);
    this._recordTimer = null;
    this._recordLabel.hidden = true;
    this._recordButton.textContent = '● Record';
    this._recordButton.setAttribute('aria-pressed', 'false');
    this._pauseButton.hidden = true;
    this._renderState();
    const result = await recorder.stop();
    // The microphone is released; the camera stays as the presenter left it, and a screen share
    // stays held for the next time (S), until the browser's bar ends it.
    for (const track of this._recordStream?.getAudioTracks() ?? []) track.stop();
    this._recordStream = null;
    // The silence that stood in for a refused microphone ends with the recording.
    this._silence?.close().catch(() => undefined);
    this._silence = null;
    await this._setScreenFilming(false);
    // A new talk, or the one being continued: the part is appended either way.
    const append = this._appendTo;
    this._appendTo = null;
    const session = this._session;
    this._session = null;
    const name = this._talkName ?? append?.name ?? recordingName(result.started);
    this._talkName = null;
    const previous = append?.timeline ?? this._freshTimeline(result.started);
    const first = previous.media.length + 1;
    const files = result.media.map((captured) => ({ captured, number: first + captured.index }));
    const timeline = appendPart(previous, { ...result.part, media: this._describeParts(name, first, result.media) });
    if (session) {
      // The media is in the bundle already: the timeline and the directory close it.
      try {
        await session.finish(timeline);
        await this._refreshRecordings();
        this.notice(append ? `Continued recordings/${name}.zip, now ${formatTime(timeline.duration)}` : `Saved as recordings/${name}.zip`);
        if (this._settings.recording.renderOnStop) void this._offerRender(name);
      } catch (error) {
        this.notice(`Could not save: ${(error as Error).message}`);
        await this._offerDownload(name, timeline, files);
      }
    } else {
      await this._offerDownload(name, timeline, files);
    }
  }

  /** Offer the recording as its bundle to download, the same zip the server keeps; the files one by one only when the archive cannot be made. */
  private async _offerDownload(name: string, timeline: Timeline, files: Array<{ captured: CapturedMedia; number: number }>): Promise<void> {
    const entries = [
      ...files.map((file) => ({ name: mediaFileName(name, file.captured.type, file.number), blob: file.captured.blob })),
      { name: `${name}.json`, blob: new Blob([JSON.stringify(timeline)], { type: 'application/json' }) },
    ];
    try {
      download(await zipFiles(entries), `${name}.zip`);
      this.notice(`Downloaded ${name}.zip. Move it to the recordings folder beside your deck`);
    } catch {
      for (const entry of entries) download(entry.blob, entry.name);
      this.notice("Recording downloaded. Move the zip file to the recordings folder beside your deck");
    }
    // The talk stays playable here until the page closes, and a video of it is offered: the bundle is a file only ZoomDown plays.
    this._memoryTalks.set(name, { timeline, files: new Map(entries.slice(0, -1).map((entry) => [entry.name, entry.blob])), urls: new Map() });
    await this._refreshRecordings();
    this._offerVideo(name);
  }

  /**
   * After a talk recorded where no server keeps it: offer to make a video of it now, composed
   * in this page from the recorded tracks while the talk plays once, in real time, as the
   * server's render is offered elsewhere. It goes where the viewer chooses, or to the downloads.
   */
  private _offerVideo(name: string, note = ''): void {
    if (!this._features.has('export') || !exportMimeType()) return;
    for (const stale of this.root.querySelectorAll('.render-offer')) stale.remove();
    const offer = el('div', { class: 'render-offer', role: 'status' });
    const go = el('button', { class: 'add', text: 'Make the video now' });
    const later = el('button', { text: 'Later' });
    go.addEventListener('click', () => {
      void (async () => {
        const entry = this._recordings.find((candidate) => candidate.name === name);
        if (!entry) return;
        let handle: FileSystemFileHandle | undefined;
        if (typeof (window as SavePickerWindow).showSaveFilePicker === 'function') {
          try {
            // Asked while the click still counts for the browser; the file is written when the video is done.
            handle = await (window as SavePickerWindow).showSaveFilePicker?.({ suggestedName: `${name}.video.webm`, types: [{ description: 'WebM video', accept: { 'video/webm': ['.webm'] } }] });
          } catch (error) {
            if ((error as DOMException).name === 'AbortError') return; // dismissed: the offer stays
          }
        }
        offer.remove();
        const recording = this._settings.recording;
        await this._exportTalk(entry, { name: `${name}.video`, method: 'page', destination: handle ? 'pick' : 'download', handle, size: recording.renderHeight ?? 'display', aspect: recording.renderAspect });
      })();
    });
    later.addEventListener('click', () => offer.remove());
    const saved = this._recordings.some((entry) => entry.name === name && !this._memoryTalks.has(name));
    offer.append(el('span', { text: `${note}Make a video of ${name}? Keep this page visible while the talk plays once. ${saved ? 'You can also use Export (X) later.' : 'You can also use Export (X) before closing this page.'}` }), go, later);
    this.root.append(offer);
  }

  /** A talk kept in memory, as the index would list it. */
  private _memoryEntry(name: string, timeline: Timeline): RecordingEntry {
    const media = timeline.media;
    return {
      name,
      title: timeline.deck.title,
      recorded: timeline.recorded,
      duration: timeline.duration,
      media: media.length ? media[0].file : null,
      video: media.some((part) => part.video),
      voice: media.some((part) => inCameraLane(part) && part.voice !== false),
      camera: media.some((part) => part.video && part.source !== 'screen'),
      screen: media.some((part) => part.source === 'screen'),
      ...(media.some((part) => part.lane === 'system') ? { system: true } : {}),
      parts: media.length,
    };
  }

  /** The URL of a file of a talk kept in memory, made once. */
  private _memoryUrl(talk: { files: Map<string, Blob>; urls: Map<string, string> }, file: string): string {
    let url = talk.urls.get(file);
    if (!url) {
      const blob = talk.files.get(file);
      if (!blob) throw new Error(`${file} is not in the recording`);
      url = URL.createObjectURL(blob);
      talk.urls.set(file, url);
    }
    return url;
  }

  // ---------------------------------------------------------------------
  // Playing a recorded talk
  // ---------------------------------------------------------------------

  private async _refreshRecordings(): Promise<void> {
    const base = this._deck.base;
    // Without the recorder there is no Talk button either: a deck in a page is not asked about its recordings.
    const listed = base && this._features.has('record') ? await listRecordings(base) : [];
    const kept = this._features.has('record') ? [...this._memoryTalks.entries()].filter(([name]) => !listed.some((entry) => entry.name === name)).map(([name, talk]) => this._memoryEntry(name, talk.timeline)) : [];
    this._recordings = [...listed, ...kept].sort((a, b) => (b.recorded ?? '').localeCompare(a.recorded ?? ''));
    this._render = base && this._features.has('record') && recordingStoreAvailable() ? await renderStatus(base).catch(() => ({ ffmpeg: false, desktop: false, jobs: [] })) : { ffmpeg: false, desktop: false, jobs: [] };
    this._recordingsButton.hidden = this._recordings.length === 0;
    this._recordingsButton.textContent = this._recordings.length > 1 ? `▶ Talks (${this._recordings.length})` : '▶ Talk';
    this._updateExportButtons();
  }

  /** The footer's Talk button: one recording opens at once, several are offered in the list. */
  openRecordings(): void {
    if (this._recordings.length === 1) void this.openRecording(this._recordings[0]);
    else this.openRecordingList();
  }

  /**
   * The list of recorded talks, one row each: when it was recorded, how long it lasts, which
   * tracks it has (small icons), and its buttons on one line: Play, its video (Render video, or
   * Rendered video once there is one), and Continue and Delete where the server keeps the talk.
   * Also reached from the playback bar. A render under way shows its progress in its button.
   */
  openRecordingList(): void {
    if (!this._recordings.length) {
      this.notice('No recordings yet. Choose Record to start one');
      return;
    }
    // One list at a time: a list left behind (its close event is delivered later) would stack under the new one.
    for (const stale of this.root.querySelectorAll('dialog.recordings')) stale.remove();
    const dialog = el('dialog', { class: 'settings recordings' });
    const close = el('button', { class: 'close', 'aria-label': 'Close', text: '×' });
    close.addEventListener('click', () => dialog.close());
    const body = el('tbody');
    const fill = () => body.replaceChildren(...this._recordings.map((entry) => this._talkRow(entry, dialog, fill)));
    fill();
    const table = el('table', { class: 'talks' },
      el('thead', {}, el('tr', {},
        el('th', { text: 'Recorded' }),
        el('th', { text: 'Length' }),
        el('th', { text: 'Tracks' }),
        el('th', { 'aria-label': 'Actions' }))),
      body);
    // While a render runs, the rows follow its progress.
    const timer = window.setInterval(() => {
      if (!this._render.jobs.some((job) => ['queued', 'rendering', 'composing'].includes(job.status))) return;
      void this._refreshRecordings().then(() => {
        if (dialog.open) fill();
      });
    }, 3000);
    const done = el('button', { class: 'done', text: 'Close' });
    done.addEventListener('click', () => dialog.close());
    dialog.append(el('header', {}, el('h2', { text: 'Recorded talks' }), close), el('section', {}, table), el('div', { class: 'actions' }, done));
    dialog.addEventListener('close', () => {
      clearInterval(timer);
      dialog.remove();
    });
    this.root.append(dialog);
    dialog.showModal();
  }

  /** A talk's row in the list of talks. */
  private _talkRow(entry: RecordingEntry, dialog: HTMLDialogElement, refresh: () => void): HTMLTableRowElement {
    const when = entry.recorded ? new Date(entry.recorded).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) : entry.name;
    const kept = this._memoryTalks.has(entry.name);
    // Continued and deleted only where the server keeps the talk; a talk in this page alone has its zip as its lasting copy.
    const stored = Boolean(this._deck.base && recordingStoreAvailable()) && !kept;
    const play = el('button', { text: 'Play', title: 'Play the talk on the deck' });
    play.addEventListener('click', () => {
      dialog.close();
      void this.openRecording(entry);
    });
    // The full name where the row has room, "Continue" on a narrow window.
    const more = el('button', { title: 'Resume recording at the end of this talk', 'aria-label': 'Continue recording' },
      el('span', { class: 'label-long', text: 'Continue recording' }), el('span', { class: 'label-short', text: 'Continue' }));
    more.hidden = !stored;
    more.addEventListener('click', () => {
      dialog.close();
      void this.continueRecording(entry);
    });
    const remove = el('button', { text: 'Delete', title: 'Delete the talk and its video' });
    remove.hidden = !stored;
    remove.addEventListener('click', () => {
      if (!confirm(`Delete the recording from ${when} and its video?`)) return;
      void deleteRecording(this._deck.base as string, entry.name).then(() => this._refreshRecordings()).then(() => {
        // The talk being played is gone with its files: the deck is the viewer's again.
        if (this._playbackName === entry.name) this.closeRecording();
        if (this._recordings.length) refresh();
        else dialog.close();
      }).catch((error: Error) => this.notice(error.message));
    });
    const tracks: Array<[TrackKind, boolean, string]> = [
      ['deck', true, 'Slide steps, drawings, pointer movements and camera changes'],
      ['voice', entry.voice ?? Boolean(entry.media), 'Voice'],
      ['camera', entry.camera ?? entry.video, 'Camera'],
      ['screen', Boolean(entry.screen), 'Filmed screen'],
      ['sound', Boolean(entry.system), "Computer's sound"],
    ];
    const icons = el('span', { class: 'track-icons' });
    // A track missing leaves its place empty, so that the icons line up in columns.
    for (const [kind, present, label] of tracks) icons.append(present ? trackIcon(kind, label) : el('span', { class: 'track-gap', 'aria-hidden': 'true' }));
    const whenCell = el('td', { class: 'when' }, when);
    if (kept) whenCell.append(el('span', { class: 'tag', text: 'this page only', title: 'Available until you close this page. Keep the downloaded zip file to play the talk later.' }));
    return el('tr', {},
      whenCell,
      el('td', { class: 'length', text: formatTime(entry.duration) }),
      el('td', { class: 'tracks' }, icons),
      el('td', { class: 'buttons' }, play, this._videoButton(entry, dialog, refresh), more, remove));
  }

  /**
   * A talk's video button. Once there is a video (rendered by the server, or made in this page
   * during the session), Rendered video plays it, with a way to download it. Before, Render
   * video makes one: off the clock by the server where it has ffmpeg (an MP4 in recordings/,
   * the button following its progress), else in this page while the talk plays once (a WebM,
   * kept for the session). The size and the proportions are those of the Recording settings;
   * the Export dialog offers every choice.
   */
  private _videoButton(entry: RecordingEntry, dialog: HTMLDialogElement, refresh: () => void): HTMLButtonElement {
    const talk = entry.name;
    const base = this._deck.base;
    const button = el('button', { class: 'video-button' });
    // The full names where the row has room, shorter ones on a narrow window.
    const label = (long: string, short: string) => button.replaceChildren(el('span', { class: 'label-long', text: long }), el('span', { class: 'label-short', text: short }));
    if ((entry.movie && base) || this._sessionVideos.has(talk)) {
      label('Rendered video', 'Video');
      button.title = 'Open the video to play or download it';
      button.addEventListener('click', () => {
        dialog.close();
        this._showRenderedVideo(entry);
      });
      return button;
    }
    const job = this._render.jobs.find((candidate) => candidate.talk === talk && candidate.status !== 'done') ?? null;
    if (job && ['queued', 'rendering', 'composing'].includes(job.status)) {
      const percent = Math.round(job.progress * 100);
      button.textContent = job.status === 'queued' ? 'Queued…' : job.status === 'composing' ? `Composing… ${percent}%` : `Rendering… ${percent}%`;
      button.disabled = true;
      return button;
    }
    const server = Boolean(base && recordingStoreAvailable() && this._render.ffmpeg) && !this._memoryTalks.has(talk);
    const page = Boolean(exportMimeType());
    label('Render video', 'Render');
    button.hidden = !this._features.has('export') || !(server || page);
    button.title = job?.status === 'failed'
      ? `Rendering failed (${job.error ?? 'unknown error'}). Try again`
      : job?.status === 'interrupted'
        ? 'Rendering was interrupted. Try again'
        : server
          ? 'Create an MP4 in the background, faster than real time'
          : 'Create a video in this tab as the talk plays once';
    if (job?.status === 'failed' || job?.status === 'interrupted') button.classList.add('failed');
    const recording = this._settings.recording;
    button.addEventListener('click', () => {
      if (server) {
        button.disabled = true;
        button.textContent = 'Queued…';
        void this.startRender(talk, `${talk}.video`).then(refresh);
        return;
      }
      dialog.close();
      void this._exportTalk(entry, { name: `${talk}.video`, method: 'page', destination: 'keep', size: recording.renderHeight ?? 'display', aspect: recording.renderAspect });
    });
    return button;
  }

  /** Play a talk's rendered video in a dialog of its own, with a button to download it. */
  private _showRenderedVideo(entry: RecordingEntry): void {
    const session = this._sessionVideos.get(entry.name);
    const base = this._deck.base;
    const url = session ? session.url : entry.movie && base ? recordingUrl(base, entry.movie) : null;
    if (!url) return;
    const file = session ? session.name : (entry.movie as string);
    const when = entry.recorded ? new Date(entry.recorded).toLocaleString() : entry.name;
    for (const stale of this.root.querySelectorAll('dialog.rendered-video')) stale.remove();
    const dialog = el('dialog', { class: 'settings rendered-video' });
    const close = el('button', { class: 'close', 'aria-label': 'Close', text: '×' });
    const video = el('video', { controls: '', autoplay: '', playsinline: '', src: url, 'aria-label': `Video recorded on ${when}` });
    const save = el('button', { class: 'add', text: 'Download', title: `Save ${file}` });
    save.addEventListener('click', () => downloadUrl(url, file));
    const done = el('button', { text: 'Close' });
    for (const button of [close, done]) button.addEventListener('click', () => dialog.close());
    dialog.append(
      el('header', {}, el('h2', { text: `Video recorded on ${when}` }), close),
      el('section', {}, video),
      el('div', { class: 'actions' }, save, done),
    );
    dialog.addEventListener('close', () => {
      video.pause();
      dialog.remove();
    });
    this.root.append(dialog);
    dialog.showModal();
  }

  /** Load a recording and show the playback bar; the deck now follows the recording, which plays unless `autoplay` is false (an export starts it itself). */
  async openRecording(entry: RecordingEntry, autoplay = true): Promise<void> {
    const base = this._deck.base;
    const player = this._player;
    const navigation = this._navigation;
    const memory = this._memoryTalks.get(entry.name) ?? null;
    if ((!base && !memory) || !player || !navigation) return;
    if (this._recorder) await this.stopRecording();
    this.closeRecording();
    let timeline;
    try {
      timeline = memory ? memory.timeline : await loadTimeline(base as string, entry);
    } catch (error) {
      this.notice((error as Error).message);
      return;
    }
    if (timeline.deck.hash !== structureHash(navigation)) this.notice('The deck has changed since recording. Some steps may be out of sync');
    this._finishStroke();
    this._setCameraStream(null);
    this._cameraButton.disabled = true;
    const camera = this._camera;
    if (timeline.media.length) {
      camera.srcObject = null;
      camera.muted = false;
    }
    this._playbackName = entry.name;
    this._playback = new Playback(timeline, {
      navigation,
      player,
      media: timeline.media.length ? camera : null,
      screen: timeline.media.some((part) => part.lane === 'screen') ? this._screen : null,
      system: timeline.media.some((part) => part.lane === 'system') ? this._system : null,
      onScreen: () => this._layoutCamera(),
      mediaUrl: (part) => (memory ? this._memoryUrl(memory, part.file) : mediaSource(base as string, entry, part)),
      apply: (event, instant) => this._applyTimelineEvent(event, instant),
      resetInk: () => {
        this._slideInk.reset();
        this._boardInk.reset();
      },
      onTime: (time) => {
        this._playRange.value = String(Math.round((time / Math.max(1, timeline.duration)) * 1000));
        this._playTime.textContent = `${formatTime(time)} / ${formatTime(timeline.duration)}`;
        this._playToggle.textContent = this._playback?.playing ? '❚❚' : '▶';
      },
      onEnd: () => {
        this._playToggle.textContent = '▶';
      },
      onMissingStop: (key) => this.notice(`The slide ${key.replace(/^markup:/, '')} is no longer in the deck`),
    });
    this.root.classList.add('playing-back');
    this._playbackBar.hidden = false;
    this._updateExportButtons();
    this._layoutCamera();
    // The talk starts where the deck stands: the moment it first reached the stop shown now, or its start when it never did.
    const here = stopRef(navigation, player.index);
    const from = here ? timeOfStop(timeline.events, here) : null;
    if (!autoplay) {
      this._playback.seek(0);
      return;
    }
    if (from === null && here && player.index > 0) this.notice('This step isn’t in the recording. Playing from the start');
    this._playback.seek(from ?? 0);
    void this._playback.play();
  }

  /** Whether a recording is being played: the deck then follows it and takes no navigation, drawing or links from the viewer. */
  get playingBack(): boolean {
    return this._playback !== null;
  }

  /** Whether the whiteboard is shown over the deck. */
  get boardOn(): boolean {
    return this._boardOn;
  }

  /** Shows the popup a talk being played back had open (`hover=`), or none. */
  onPopup: ((state: { slide: string; trigger: string } | null) => void) | null = null;

  /**
   * A tap on the tablet (a stroke on the slide with no length to speak of), at a point of the
   * page: true when it opened or closed a popup, and the dot it drew is then taken back.
   */
  onPadTap: ((clientX: number, clientY: number) => boolean) | null = null;

  /** Record that the presenter opened a popup (or closed it, `null`), for a talk being recorded. */
  notePopup(state: { slide: string; trigger: string } | null): void {
    this._note({ type: 'popup', slide: state?.slide ?? null, trigger: state?.trigger ?? null });
  }

  /** The view changed in place (a popup opened or closed): the tablet gets a fresh picture. */
  refreshPadFrame(): void {
    this._requestFrame(250);
  }

  /** Whether drawing is on (D): a plain drag draws, and links and live pages under the pointer are inert. */
  get drawingOn(): boolean {
    return this._drawingOn;
  }

  /** Exit playback: the deck is the viewer's again, where the recording left it. */
  closeRecording(): void {
    const playback = this._playback;
    if (!playback) return;
    if (this._exporting) return;
    playback.dispose();
    this._playback = null;
    this._playbackName = null;
    this._playbackPointer = null;
    this._playbackPointerMode = null;
    this._playbackCornerHidden = false;
    this._playbackCameraInScreen = false;
    this._playbackCameraPlace = null;
    const camera = this._camera;
    camera.pause();
    camera.removeAttribute('src');
    camera.load();
    camera.muted = true;
    this._screen.pause();
    this._screen.removeAttribute('src');
    this._screen.load();
    this._screen.hidden = true;
    this._system.pause();
    this._system.removeAttribute('src');
    this._system.load();
    if (this._cameraFull) this._setCameraFull(false);
    this._cameraButton.disabled = false;
    this._playbackBar.hidden = true;
    this.root.classList.remove('playing-back');
    this._layoutCamera();
    this._updateSpotlight();
  }

  /**
   * Have `talk` rendered into `recordings/<output>.mp4` off the clock: the desktop app opens the
   * render page in a hidden window of its own; a browser opens it in a new tab (from a click,
   * or the tab is blocked). The list of talks shows the progress and opens the video.
   */
  async startRender(talk: string, output: string, size: number | 'display' = this._settings.recording.renderHeight ?? 'display', aspect: AspectChoice = this._settings.recording.renderAspect): Promise<void> {
    const base = this._deck.base;
    if (!base || !recordingStoreAvailable()) return;
    const url = renderPageUrl(talk, output, size, aspect);
    try {
      const taken = await requestRender(base, talk, output, url);
      if (!taken && !window.open(url, '_blank')) {
        this.notice('Your browser blocked the video window. Allow pop-ups for this site or open it from the list of talks');
        return;
      }
      this.notice(`Rendering ${talk} to recordings/${output}.mp4 in the background. Check progress in the list of talks`);
      await this._refreshRecordings();
    } catch (error) {
      this.notice(`The video cannot be made: ${(error as Error).message}`);
    }
  }

  /**
   * A video rendered by the server lands in the recordings folder; one wanted elsewhere is copied
   * from there when the render ends: into the file chosen through the browser's save dialog, or
   * as a download. This page watches the job meanwhile and must stay open.
   */
  private _deliverWhenRendered(talk: string, output: string, destination: 'pick' | 'download', handle?: FileSystemFileHandle): void {
    const base = this._deck.base;
    if (!base) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      void (async () => {
        const status = await renderStatus(base, talk).catch(() => null);
        const job = status?.jobs.find((candidate) => candidate.output === output) ?? null;
        if (job && job.status !== 'done' && job.status !== 'failed') {
          if (Date.now() - started > 6 * 3600_000) clearInterval(timer);
          return;
        }
        clearInterval(timer);
        if (job?.status === 'failed') {
          this.notice(`The video could not be made: ${job.error ?? 'unknown error'}`);
          return;
        }
        try {
          const response = await fetch(recordingUrl(base, `${output}.mp4`), { cache: 'no-store' });
          if (!response.ok) throw new Error(`the server answered ${response.status}`);
          const blob = await response.blob();
          if (handle) {
            const writable = await handle.createWritable();
            await writable.write(blob);
            await writable.close();
            this.notice(`Video saved as ${handle.name} (and in recordings/)`);
          } else {
            download(blob, `${output}.mp4`);
            this.notice(`${output}.mp4 downloaded (and kept in recordings/)`);
          }
        } catch (error) {
          this.notice(`The video is in recordings/${output}.mp4, but could not be copied: ${(error as Error).message}`);
        }
      })();
    }, 3000);
  }

  /** After a recording: the talk is rendered by itself in the desktop app; a browser, which cannot open a tab without a click, offers a button. */
  private async _offerRender(talk: string): Promise<void> {
    const base = this._deck.base;
    if (!base || !recordingStoreAvailable()) return;
    const status = await renderStatus(base).catch(() => null);
    if (!status?.ffmpeg) {
      // Without ffmpeg the video is still made, in this page, as the talk plays: say so rather than offer nothing.
      this._offerVideo(talk, status ? 'Install ffmpeg to create MP4 videos in the background. ' : '');
      return;
    }
    this._render = status;
    if (status.desktop) {
      await this.startRender(talk, `${talk}.video`);
      return;
    }
    for (const stale of this.root.querySelectorAll('.render-offer')) stale.remove();
    const offer = el('div', { class: 'render-offer', role: 'status' });
    const go = el('button', { class: 'add', text: 'Render the video now' });
    const later = el('button', { text: 'Later' });
    go.addEventListener('click', () => {
      offer.remove();
      void this.startRender(talk, `${talk}.video`);
    });
    later.addEventListener('click', () => offer.remove());
    offer.append(el('span', { text: `Render ${talk} as an MP4? A separate tab creates the video faster than real time. Open the list of talks to check progress or start later.` }), go, later);
    this.root.append(offer);
  }

  /**
   * Render `talk` off the clock in this page, for the server to compose into
   * `recordings/<output>.mp4` (the page opened with `?render=` does this and nothing else):
   * the deck frames go out as they are drawn, the plan at the end, and the page waits for the
   * video before closing itself where it was opened for this alone.
   */
  async renderTalkOffline(talk: string, output: string, fps = 30, size: number | 'display' = 1080, aspectChoice: AspectChoice = 'presented'): Promise<void> {
    const base = this._deck.base;
    const player = this._player;
    const navigation = this._navigation;
    const stage = this._stage;
    if (!base || !player || !navigation || !stage || !recordingStoreAvailable()) return;
    await this._refreshRecordings();
    const entry = this._recordings.find((candidate) => candidate.name === talk) ?? { name: talk, title: '', recorded: '', duration: 0, media: null, video: false };
    let timeline: Timeline;
    try {
      timeline = await loadTimeline(base, entry);
    } catch (error) {
      this.notice((error as Error).message);
      return;
    }
    if (this._recorder) await this.stopRecording();
    this.closeRecording();
    this._setCameraStream(null);
    this._cameraButton.disabled = true;
    const progress = el('div', { class: 'render-progress', text: `Rendering ${talk}…` });
    this.root.append(progress);
    // Without a media element the playback runs on the page's clock, which the renderer drives.
    const playback = new Playback(timeline, {
      navigation,
      player,
      media: null,
      apply: (event, instant) => this._applyTimelineEvent(event, instant),
      resetInk: () => {
        this._slideInk.reset();
        this._boardInk.reset();
      },
      onMissingStop: (key) => this.notice(`The slide ${key.replace(/^markup:/, '')} is no longer in the deck`),
    });
    this._playback = playback;
    this._playbackName = talk;
    this.root.classList.add('playing-back');
    const session = new RenderSession(base, talk, output);
    const aspect = frameAspect(aspectChoice, timeline, this._deckAspect);
    const { width } = frameSize(size, aspect);
    const source = {
      aspect: this._deckAspect,
      background: this._deck.background,
      foreground: this._deck.foreground,
      penStyle: () => this._settings.pen,
      strokes: (surface: InkSurfaceName) => this._surface(surface).strokes,
      screen: () => null,
      mirror: false,
      pip: timeline.pip,
    };
    let outcome = '';
    try {
      await session.open();
      let reported = 0;
      const sent = await renderTalk(playback, player, stage, source, {
        fps,
        width,
        aspect,
        onFrame: async (blob, t, index) => {
          if (blob) await session.frame(index, t, blob);
        },
        onProgress: (fraction) => {
          progress.textContent = `Rendering ${talk}: ${Math.round(fraction * 100)}%`;
          if (fraction - reported >= 0.02 || fraction === 1) {
            reported = fraction;
            void session.progress(fraction);
          }
        },
      });
      if (sent === null) {
        await session.cancel();
        outcome = 'Rendering abandoned';
      } else {
        await session.finish(renderPlan(timeline, aspect, width, fps, sent.clips));
        progress.textContent = `Composing ${output}.mp4…`;
        for (;;) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          const status = await renderStatus(base, talk).catch(() => null);
          const job = status?.jobs.find((candidate) => candidate.output === output) ?? null;
          if (!job || job.status === 'done') {
            outcome = `Rendered recordings/${output}.mp4`;
            break;
          }
          if (job.status === 'failed') {
            outcome = `Rendering failed: ${job.error ?? 'unknown error'}`;
            break;
          }
          progress.textContent = `Composing ${output}.mp4: ${Math.round(job.progress * 100)}%`;
        }
      }
    } catch (error) {
      outcome = `Rendering failed: ${(error as Error).message}`;
      await session.cancel();
    } finally {
      playback.dispose();
      this._playback = null;
      this._playbackName = null;
      this._playbackPointer = null;
      this._playbackPointerMode = null;
      this.root.classList.remove('playing-back');
      this._cameraButton.disabled = false;
      this._layoutCamera();
      this._updateSpotlight();
    }
    progress.textContent = outcome;
    this.notice(outcome);
    await this._refreshRecordings();
    // A page opened for this alone (a tab from the list of talks, the desktop app's window) is done.
    if (window.opener) setTimeout(() => window.close(), 2000);
    else setTimeout(() => progress.remove(), 6000);
  }

  /** Apply a recorded event (other than a navigation) to this page. */
  private _applyTimelineEvent(event: TimelineEvent, instant: boolean): void {
    switch (event.type) {
      case 'ink': this._applyInk(event.surface, event.op, instant ? 0 : MARK_FADE_MS); break;
      case 'board': if (event.on !== this._boardOn) this._setBoardShown(event.on); break;
      case 'pan': this._setBoardPan(event.x, event.y, !instant); break;
      case 'camera': this._setCameraFull(event.on); break;
      case 'corner':
        this._playbackCornerHidden = event.hidden;
        this._layoutCamera();
        break;
      case 'camera-in-screen':
        this._playbackCameraInScreen = event.on;
        this._layoutCamera();
        break;
      case 'camera-place':
        this._playbackCameraPlace = event.place;
        this._layoutCamera();
        break;
      case 'pointer':
        this._playbackPointer = { mode: event.mode, x: event.x, y: event.y, r: event.r };
        this._updateSpotlight();
        break;
      case 'pointer-off':
        this._playbackPointer = null;
        this.stageHost.classList.remove('spotlight-active');
        this._updateSpotlight();
        break;
      case 'popup': this.onPopup?.(event.slide !== null && event.trigger !== null ? { slide: event.slide, trigger: event.trigger } : null); break;
      case 'go': case 'rewind': case 'speed': case 'cut': case 'stage': break;
    }
  }

  // ---------------------------------------------------------------------
  // Exporting: the deck as a web page, a recorded talk as a video
  // ---------------------------------------------------------------------

  /** Whether the deck can be exported as a web page here: a preview server builds it from the deck's own file. */
  private _webExportAvailable(): boolean {
    return webExportAvailable(this._deck.file);
  }

  /** The recorded talks that can be exported as videos: all of them, where this page or the server can make a video. */
  private _exportableTalks(): RecordingEntry[] {
    if (!this._features.has('record')) return [];
    const server = Boolean(this._deck.base && recordingStoreAvailable() && this._render.ffmpeg);
    return server || exportMimeType() ? this._recordings : [];
  }

  /** The Export button shows where there is something to export, and the export feature is on. */
  private _updateExportButtons(): void {
    const shown = this._features.has('export') && (this._webExportAvailable() || this._exportableTalks().length > 0);
    this._exportButton.hidden = !shown;
    const group = this._exportButton.parentElement;
    if (group) group.hidden = [...group.children].every((child) => (child as HTMLElement).hidden);
  }

  /** A talk's timeline: the one played back, or read from its files. */
  private async _timelineOf(entry: RecordingEntry): Promise<Timeline> {
    if (this._playback && this._playbackName === entry.name) return this._playback.timeline;
    const memory = this._memoryTalks.get(entry.name);
    if (memory) return memory.timeline;
    return loadTimeline(this._deck.base as string, entry);
  }

  /**
   * The Export dialog. *What* offers the deck as a web page, where a preview server can build
   * it, and each recorded talk as a video; the rows below follow the choice. `talk` is chosen
   * first when given (the playback bar passes the talk it plays); otherwise the web page is.
   */
  async openExport(talk: string | null = null): Promise<void> {
    if (!this._features.has('export')) return;
    if (this._recorder) {
      this.notice('Stop the recording before exporting');
      return;
    }
    if (this._exporting || this._webExporting) {
      this.notice('An export is already running');
      return;
    }
    const web = this._webExportAvailable();
    const talks = this._exportableTalks();
    if (!web && !talks.length) {
      this.notice('No recorded talks to export. To create a web page, open the deck in the desktop app');
      return;
    }
    for (const stale of this.root.querySelectorAll('dialog.export')) stale.remove();
    const dialog = el('dialog', { class: 'settings export' });
    const close = el('button', { class: 'close', 'aria-label': 'Close', text: '×' });
    const what = el('select', { 'aria-label': 'What to export' });
    const deckGroup = el('optgroup', { label: 'This deck' });
    const webOption = el('option', { value: 'web', text: web ? 'As a web page' : 'As a web page (only in the desktop app)' });
    webOption.disabled = !web;
    deckGroup.append(webOption);
    what.append(deckGroup);
    if (talks.length) {
      const talkGroup = el('optgroup', { label: 'Recorded talks to export as video' });
      for (const entry of talks) {
        const when = entry.recorded ? new Date(entry.recorded).toLocaleString() : entry.name;
        talkGroup.append(el('option', { value: `talk:${entry.name}`, text: `${when} · ${formatTime(entry.duration)}` }));
      }
      what.append(talkGroup);
    }
    what.value = talk && talks.some((entry) => entry.name === talk) ? `talk:${talk}` : web ? 'web' : `talk:${talks[0].name}`;
    const rows = el('div', { class: 'export-rows' });
    const whatHint = fieldHint();
    const status = el('p', { class: 'status', role: 'status' });
    const run = el('button', { class: 'primary', text: 'Export' });
    const cancel = el('button', { text: 'Cancel' });
    dialog.append(
      el('header', {}, el('h2', { text: 'Export' }), close),
      el('section', {}, field('What', what, whatHint), rows, status),
      el('div', { class: 'buttons' }, cancel, run),
    );
    let cancelled = false;
    // While the web page is built and written, the choices hold still; the ones enabled before come back after.
    let locked: Array<HTMLInputElement | HTMLSelectElement | HTMLButtonElement> = [];
    const lock = (on: boolean) => {
      if (on) {
        locked = [...dialog.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select'), run].filter((control) => !control.disabled);
        for (const control of locked) control.disabled = true;
      } else {
        for (const control of locked) control.disabled = false;
        locked = [];
      }
    };
    // The rows of the choice, and what Export then does: true closes the dialog.
    let action: (() => Promise<boolean>) | null = null;
    let generation = 0;
    const show = async () => {
      const mine = ++generation;
      action = null;
      run.disabled = true;
      rows.replaceChildren();
      status.textContent = '';
      const whatTexts = ['Share the interactive deck, including the player and its tools.', 'Save a video of the slides, drawings, camera and audio.'];
      showHint(whatHint, what.value === 'web' ? whatTexts[0] : whatTexts[1], whatTexts);
      if (what.value === 'web') {
        action = this._webExportRows(rows, status, run, lock, () => cancelled);
        run.disabled = false;
        return;
      }
      const entry = talks.find((candidate) => `talk:${candidate.name}` === what.value);
      if (!entry) return;
      status.textContent = 'Loading the recording…';
      let timeline: Timeline;
      try {
        timeline = await this._timelineOf(entry);
      } catch (error) {
        if (mine === generation) status.textContent = (error as Error).message;
        return;
      }
      if (mine !== generation) return;
      action = this._videoExportRows(entry, timeline, rows, status, run);
      run.disabled = false;
    };
    what.addEventListener('change', () => void show());
    run.addEventListener('click', () => {
      const go = action;
      if (!go) return;
      void go().then((done) => {
        if (done) dialog.close();
      });
    });
    cancel.addEventListener('click', () => dialog.close());
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      cancelled = true;
      dialog.remove();
    });
    this.root.append(dialog);
    dialog.showModal();
    await show();
  }

  /**
   * The rows for the deck as a web page: its name, its form, the notes and the outline, and
   * where it goes. Export then has the server build it while the dialog shows the progress.
   */
  private _webExportRows(rows: HTMLElement, status: HTMLElement, run: HTMLButtonElement, lock: (on: boolean) => void, cancelled: () => boolean): () => Promise<boolean> {
    const choice = this._webChoice;
    const nameInput = el('input', { type: 'text', value: defaultWebExportName(this._deck.file, this._deck.title), 'aria-label': 'Name', spellcheck: 'false' });
    const suffix = el('span', { class: 'note' });
    const form = el('select', { 'aria-label': 'Web page format' });
    form.append(
      el('option', { value: 'file', text: 'One HTML file' }),
      el('option', { value: 'folder', text: 'A folder for a website' }),
    );
    const formHint = fieldHint();
    const whereHint = fieldHint();
    form.value = choice.form;
    const notes = el('input', { type: 'checkbox' });
    notes.checked = !choice.notes;
    const talks = el('input', { type: 'checkbox' });
    talks.checked = !choice.talks;
    // As zoomdown build --all-files: a folder may carry the files the deck does not name.
    const everything = el('input', { type: 'checkbox' });
    everything.checked = choice.all;
    const contentsHint = fieldHint();
    // The markup is left out unless asked for: the page carries the deck already parsed.
    const source = el('input', { type: 'checkbox' });
    source.checked = choice.source;
    source.disabled = !/\.(?:zd|md|markdown)$/i.test((this._deck.file?.url ?? '').split(/[?#]/)[0]);
    const outline = el('input', { type: 'checkbox' });
    // A deck that opens its outline by itself keeps doing so.
    outline.checked = this._deck.showOutline;
    outline.disabled = this._deck.showOutline;
    const where = el('select', { 'aria-label': 'Where to save the web page' });
    const pickers = () => form.value === 'folder'
      ? typeof (window as DirectoryPickerWindow).showDirectoryPicker === 'function'
      : typeof (window as SavePickerWindow).showSaveFilePicker === 'function';
    const fillWhere = () => {
      const previous = where.value || choice.destination;
      where.replaceChildren();
      if (pickers()) where.append(el('option', { value: 'pick', text: 'Choose a location' }));
      where.append(el('option', { value: 'build', text: "The deck's build folder" }));
      where.append(el('option', { value: 'download', text: 'Downloads' }));
      if (previous && [...where.options].some((option) => option.value === previous)) where.value = previous;
    };
    const describe = () => {
      const name = webExportName(nameInput.value);
      const folder = form.value === 'folder';
      // A folder's name ends with a slash, a file's with .html: the row keeps its height either way.
      suffix.textContent = folder ? '/' : '.html';
      // Each hint keeps the height of its longest text, whatever the choices: the dialog keeps its size.
      const formTexts = {
        folder: 'Upload the entire folder to a web server. Double-clicking the files won’t open the presentation.',
        file: 'Share one file by email. Double-click it to open the deck offline.',
      };
      showHint(formHint, folder ? formTexts.folder : formTexts.file, Object.values(formTexts));
      // A single file never holds the talks, nor other files: the rows stay, their boxes off.
      talks.disabled = !folder;
      everything.disabled = !folder;
      const contentsTexts = {
        file: 'Omit notes when sharing with your audience. A single HTML file always excludes recordings and unused files.',
        without: 'Omit notes when sharing with your audience. Excluding recordings also hides the Talk button.',
        with: 'Omit notes when sharing with your audience. Visitors can play all included recordings.',
      };
      showHint(contentsHint, !folder ? contentsTexts.file : talks.checked ? contentsTexts.without : contentsTexts.with, Object.values(contentsTexts));
      const whereText = (place: string, asFolder: boolean) => place === 'pick'
        ? asFolder ? `Choose a destination when export starts. ZoomDown creates a folder named ${name} there.` : 'Choose a location when export starts.'
        : place === 'build'
          ? `Saves ${asFolder ? `the folder ${name}` : `${name}.html`} in the deck’s build folder. This replaces any export with the same name.`
          : asFolder ? `Downloads all files as ${name}.zip.` : `Downloads ${name}.html.`;
      showHint(whereHint, whereText(where.value, folder), ['pick', 'build', 'download'].flatMap((place) => [whereText(place, true), whereText(place, false)]));
      status.textContent = '';
    };
    form.addEventListener('change', () => {
      fillWhere();
      describe();
    });
    where.addEventListener('change', describe);
    talks.addEventListener('change', describe);
    nameInput.addEventListener('input', describe);
    nameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') run.click();
    });
    fillWhere();
    describe();
    rows.append(
      field('Format', form, formHint),
      field('Name', el('div', { class: 'with-suffix' }, nameInput, suffix)),
      field('Contents', [check(notes, 'Leave out the presenter notes'), check(talks, 'Leave out the recorded talks'), check(everything, 'Add the unused files of the deck’s folder')], contentsHint),
      field('Source', check(source, 'Include the source markup'), fieldHint('Select this to let anyone read the original markup and comments. Otherwise the export includes only the slides and their assets.')),
      field('Outline', check(outline, 'Open the outline at the start'), fieldHint(this._deck.showOutline ? 'This deck always opens with the outline visible.' : 'Viewers can press O to show or hide the outline.')),
      field('Save to', where, whereHint),
    );
    queueMicrotask(() => nameInput.select());
    return () => {
      this._webChoice = { form: form.value as WebPageForm, notes: !notes.checked, talks: !talks.checked, source: source.checked, all: everything.checked, destination: where.value };
      const contents = { withoutTalks: form.value === 'folder' && talks.checked, withSource: !source.disabled && source.checked, allFiles: form.value === 'folder' && everything.checked };
      return this._exportWebPage(webExportName(nameInput.value), form.value as WebPageForm, !notes.checked, contents, outline.checked, where.value as 'pick' | 'build' | 'download', status, lock, cancelled);
    };
  }

  /**
   * Have the server build the deck as a web page and deliver it: into the folder or the file
   * chosen (asked first, while the click still counts for the browser), the deck's build/
   * folder, or the downloads. Resolves true when the dialog may close.
   */
  private async _exportWebPage(name: string, form: WebPageForm, notes: boolean, contents: { withoutTalks: boolean; withSource: boolean; allFiles: boolean }, outline: boolean, destination: 'pick' | 'build' | 'download', status: HTMLElement, lock: (on: boolean) => void, cancelled: () => boolean): Promise<boolean> {
    const file = this._deck.file;
    if (!file || this._webExporting) return false;
    let folder: FileSystemDirectoryHandle | null = null;
    let target: FileSystemFileHandle | null = null;
    if (destination === 'pick') {
      try {
        if (form === 'folder') folder = (await (window as DirectoryPickerWindow).showDirectoryPicker?.({ id: 'zoomdown-export', mode: 'readwrite' })) ?? null;
        else target = (await (window as SavePickerWindow).showSaveFilePicker?.({ suggestedName: `${name}.html`, types: [{ description: 'Web page', accept: { 'text/html': ['.html'] } }] })) ?? null;
      } catch (error) {
        // Dismissed, the dialog stays as it was; a picker that fails says so, and another place can be chosen.
        if ((error as DOMException).name !== 'AbortError') status.textContent = `Can’t select a folder here (${(error as Error).message}). Choose another location.`;
        return false;
      }
      if (!folder && !target) return false;
      const problem = folder ? await folderProblem(folder, name) : null;
      if (problem) {
        status.textContent = problem;
        return false;
      }
    } else if (destination === 'build') {
      // A name taken by something else in build/ is refused before the build, not after.
      try {
        await checkWebExportPlace(file, name, form);
      } catch (error) {
        status.textContent = (error as Error).message;
        return false;
      }
    }
    this._webExporting = true;
    lock(true);
    let id: string | null = null;
    let keep = false;
    try {
      id = await startWebExport(file, { form, notes, outline, ...contents });
      const started = performance.now();
      const result = await waitForWebExport(id, () => {
        status.textContent = `Building the web page… ${Math.round((performance.now() - started) / 1000)} s. Keep this window open.`;
      }, cancelled);
      if (!result) return true;
      if (result.status === 'failed') throw new Error(result.error ?? 'the build failed');
      if (folder) {
        const done = await writeWebExportFolder(id, result.files, folder, name, (count, total) => {
          status.textContent = `Writing file ${count} of ${total}…`;
        }, cancelled);
        if (done) this.notice(`Exported into ${folder.name}/${name}/`);
      } else if (target) {
        status.textContent = 'Writing the file…';
        await writeWebExportFile(id, target);
        this.notice(`Exported as ${target.name}`);
      } else if (destination === 'build') {
        this.notice(`Saved ${await placeWebExport(id, name)} in the deck folder`);
      } else {
        // The download streams from the server's copy, which therefore stays (the server removes it within the hour).
        keep = true;
        if (form === 'folder') downloadUrl(webExportZipUrl(id, name), `${name}.zip`);
        else downloadUrl(webExportFileUrl(id, 'offline.html', `${name}.html`), `${name}.html`);
        this.notice(`${name}${form === 'folder' ? '.zip' : '.html'} is downloading`);
      }
      return true;
    } catch (error) {
      status.textContent = `The export failed: ${(error as Error).message}`;
      return false;
    } finally {
      if (id && !keep) void forgetWebExport(id);
      this._webExporting = false;
      lock(false);
    }
  }

  /** The rows for a talk as a video: its name, how it is made, where it goes, its size and proportions. Export then starts it and closes the dialog. */
  private _videoExportRows(entry: RecordingEntry, timeline: Timeline, rows: HTMLElement, status: HTMLElement, run: HTMLButtonElement): () => Promise<boolean> {
    const talk = entry.name;
    const folder = Boolean(this._deck.base && recordingStoreAvailable());
    const picker = typeof (window as SavePickerWindow).showSaveFilePicker === 'function';
    const server = folder && this._render.ffmpeg;
    const page = Boolean(exportMimeType());
    const nameInput = el('input', { type: 'text', value: `${talk}.video`, 'aria-label': 'File name', spellcheck: 'false' });
    // Video format, and separately where the file goes.
    const how = el('select', { 'aria-label': 'Video format' });
    if (server) how.append(el('option', { value: 'server', text: 'In the background, with ffmpeg (MP4)' }));
    if (page) how.append(el('option', { value: 'page', text: 'In this page, while the talk plays (WebM)' }));
    const where = el('select', { 'aria-label': 'Where to save the video' });
    if (picker) where.append(el('option', { value: 'pick', text: 'Choose a location' }));
    if (folder) where.append(el('option', { value: 'folder', text: "The deck's recordings folder" }));
    where.append(el('option', { value: 'download', text: 'Downloads' }));
    const suffix = el('span', { class: 'note', text: '.webm' });
    const sizeSelect = this._sizeSelect('Size of the video', this._settings.recording.renderHeight);
    const aspectSelect = this._aspectSelect('Shape of the video', this._settings.recording.renderAspect, timeline);
    const howHint = fieldHint();
    const whereHint = fieldHint();
    const sizeHint = fieldHint();
    const shapeHint = fieldHint();
    const chosenSize = (): number | 'display' => Number(sizeSelect.value) || 'display';
    const chosenAspect = () => aspectSelect.value as AspectChoice;
    const describe = () => {
      const offline = how.value === 'server';
      suffix.textContent = offline ? '.mp4' : '.webm';
      const frame = frameSize(chosenSize(), frameAspect(chosenAspect(), timeline, this._deckAspect));
      // Each hint keeps the height of its longest text, whatever the choices: the dialog keeps its size.
      const howTexts = {
        server: 'Create an MP4 faster than real time while you use the deck. Check progress in the list of talks. Most devices and websites support MP4.',
        page: 'Keep this window visible while the entire talk plays once. The result is a WebM video. Some websites require MP4.',
      };
      showHint(howHint, offline ? howTexts.server : howTexts.page, Object.values(howTexts));
      const whereText = (place: string, inBackground: boolean) => place === 'folder'
        ? 'The video will appear beside the recording in the list of talks.'
        : inBackground
          ? `Keep this page open until ZoomDown finishes the video in the deck’s recordings folder and ${place === 'pick' ? 'copies it to your chosen location' : 'copies it to Downloads'}.`
          : place === 'pick' ? 'Choose a location when export starts.' : 'Saves the video in Downloads.';
      showHint(whereHint, whereText(where.value, offline), ['pick', 'folder', 'download'].flatMap((place) => [whereText(place, true), whereText(place, false)]));
      showHint(sizeHint, `${frame.width} × ${frame.height} pixels. Higher resolutions give a sharper picture but take longer to render.`, []);
      const shapeTexts = {
        presented: 'Match the presentation window to keep everything you saw, including drawings outside the slides.',
        standard: 'Use a standard shape for websites and video players. Drawings outside the slides may be cropped.',
      };
      showHint(shapeHint, chosenAspect() === 'presented' ? shapeTexts.presented : shapeTexts.standard, Object.values(shapeTexts));
      status.textContent = '';
    };
    how.addEventListener('change', describe);
    where.addEventListener('change', describe);
    sizeSelect.addEventListener('change', describe);
    aspectSelect.addEventListener('change', describe);
    nameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') run.click();
    });
    describe();
    rows.append(
      field('Format', server && page ? how : el('span', { class: 'check', text: how.selectedOptions[0]?.textContent ?? '' }), howHint),
      field('Name', el('div', { class: 'with-suffix' }, nameInput, suffix)),
      field('Save to', where, whereHint),
      field('Size', sizeSelect, sizeHint),
      field('Shape', aspectSelect, shapeHint),
    );
    queueMicrotask(() => nameInput.select());
    return async () => {
      // Characters a file name or the server refuse become dashes; an empty name falls back to the talk's.
      const name = nameInput.value.trim().replace(/[^\w.-]+/g, '-').replace(/^[^A-Za-z0-9]+|-+$/g, '') || `${talk}.video`;
      const destination = where.value as ExportChoice['destination'];
      const method = (how.value === 'server' ? 'server' : 'page') as ExportChoice['method'];
      let handle: FileSystemFileHandle | undefined;
      if (destination === 'pick') {
        try {
          // The picker must follow the click directly; the file is written when the export, or the render, ends.
          const extension = method === 'server' ? 'mp4' : 'webm';
          handle = await (window as SavePickerWindow).showSaveFilePicker?.({ suggestedName: `${name}.${extension}`, types: [{ description: method === 'server' ? 'MP4 video' : 'WebM video', accept: { [method === 'server' ? 'video/mp4' : 'video/webm']: [`.${extension}`] } }] });
        } catch (error) {
          // Dismissed, the dialog stays as it was; a picker that fails says so, and another place can be chosen.
          if ((error as DOMException).name !== 'AbortError') status.textContent = `Can’t select a file here (${(error as Error).message}). Choose another location.`;
          return false;
        }
        if (!handle) return false;
      }
      void this._exportTalk(entry, { name, method, destination, handle, size: chosenSize(), aspect: chosenAspect() });
      return true;
    };
  }

  /**
   * Export a talk as a video: off the clock by the server, or in this page in real time, where
   * the talk is opened (when another, or none, plays) and played from its start while it is
   * filmed; the playback bar shows the progress meanwhile.
   */
  private async _exportTalk(entry: RecordingEntry, choice: ExportChoice): Promise<void> {
    const talk = entry.name;
    const name = choice.name;
    if (choice.method === 'server') {
      await this.startRender(talk, name, choice.size, choice.aspect);
      // The server writes into the recordings folder; a file wanted elsewhere is handed over from there when the render ends.
      if (choice.destination === 'pick' || choice.destination === 'download') this._deliverWhenRendered(talk, name, choice.destination, choice.handle);
      return;
    }
    if (this._exporting) return;
    // Opened without playing: a play started and paused at once would end after the export's own play began, and stop it.
    if (!this._playback || this._playbackName !== talk) await this.openRecording(entry, false);
    const playback = this._playback;
    if (!playback || this._playbackName !== talk || this._exporting) return;
    if (playback.playing) playback.pause();
    const aspect = frameAspect(choice.aspect, playback.timeline, this._deckAspect);
    const { width } = frameSize(choice.size, aspect);
    this._exporting = true;
    // A video shows no guides of the slides being designed, whatever the page does.
    const presenter = this._stage?.presenter ?? null;
    const guides = presenter?.guides ?? true;
    if (presenter) presenter.guides = false;
    this._exportProgress.textContent = 'Exporting… 0%';
    this._exportProgress.hidden = false;
    this._playRange.disabled = true;
    this._playToggle.disabled = true;
    const source: ExportSource = {
      aspect: this._deckAspect,
      frameAspect: aspect,
      background: this._deck.background,
      foreground: this._deck.foreground,
      penStyle: () => this._settings.pen,
      strokes: (surface) => this._surface(surface).strokes,
      stage: () => this._stageCrop(aspect),
      camera: playback.timeline.media.length ? this._camera : null,
      screen: () => this._screenVideo(),
      system: playback.timeline.media.some((part) => part.lane === 'system') ? this._system : null,
      mirror: false,
      pip: playback.timeline.pip,
    };
    // Every frame of the video has all its pixels and draws every slide itself, whatever the settings say about motion.
    this._stage?.beginCapture();
    try {
      const blob = await exportVideo(playback, source, {
        width,
        onProgress: (fraction) => {
          this._exportProgress.textContent = `Exporting… ${Math.round(fraction * 100)}%`;
        },
      });
      // The video stays in this page for the session too: the list of talks plays it and offers it for download.
      const previous = this._sessionVideos.get(talk);
      if (previous) URL.revokeObjectURL(previous.url);
      this._sessionVideos.set(talk, { url: URL.createObjectURL(blob), name: `${name}.webm` });
      if (choice.handle) {
        const writable = await choice.handle.createWritable();
        await writable.write(blob);
        await writable.close();
        this.notice(`Video saved as ${choice.handle.name}`);
      } else if (choice.destination === 'folder') {
        await saveFile(this._deck.base as string, name, 'webm', blob);
        await this._refreshRecordings();
        this.notice(`Video saved as recordings/${name}.webm`);
      } else if (choice.destination === 'keep') {
        this.notice('The video is ready. Choose Rendered video in the list of talks to play or download it');
      } else {
        download(blob, `${name}.webm`);
        this.notice(`${name}.webm downloaded`);
      }
    } catch (error) {
      this.notice(`Export failed: ${(error as Error).message}`);
    } finally {
      this._stage?.endCapture();
      this._exporting = false;
      if (presenter) presenter.guides = guides;
      this._exportProgress.hidden = true;
      this._playRange.disabled = false;
      this._playToggle.disabled = false;
    }
  }

  // ---------------------------------------------------------------------
  // Printing
  // ---------------------------------------------------------------------

  /** The print dialog: which stops become pages and at what resolution; the PDF is then downloaded. */
  openPrint(): void {
    const player = this._player;
    const stage = this._stage;
    const navigation = this._navigation;
    if (!player || !stage || !navigation || this._printing) return;
    if (this._recorder) {
      this.notice('Stop the recording before printing');
      return;
    }
    if (this._playback) {
      this.notice('Exit playback before printing');
      return;
    }
    const dialog = el('dialog', { class: 'settings print' });
    const close = el('button', { class: 'close', 'aria-label': 'Close', text: '×' });
    close.addEventListener('click', () => dialog.close());
    const pagesSelect = el('select', { 'aria-label': 'Pages' });
    const counts: Record<PrintPages, number> = { stages: printPages(navigation, 'stages').length, slides: printPages(navigation, 'slides').length };
    for (const [value, label] of [['stages', `Every step (${counts.stages} pages)`], ['slides', `Each slide once, complete (${counts.slides} pages)`]] as Array<[PrintPages, string]>) {
      const option = el('option', { value, text: label });
      if (value === this._printChoice.pages) option.selected = true;
      pagesSelect.append(option);
    }
    const widthSelect = el('select', { 'aria-label': 'Sharpness' });
    for (const [width, label] of PRINT_WIDTHS) {
      const option = el('option', { value: String(width), text: label });
      if (width === this._printChoice.width) option.selected = true;
      widthSelect.append(option);
    }
    const run = el('button', { class: 'primary', text: 'Print to PDF' });
    const status = el('p', { class: 'status', role: 'status' });
    const pagesHint = fieldHint();
    const describe = () => {
      const texts = {
        slides: 'Print the final step of each slide for a shorter handout.',
        stages: 'Print each step on a separate page to show how the slides build up.',
      };
      showHint(pagesHint, pagesSelect.value === 'slides' ? texts.slides : texts.stages, Object.values(texts));
    };
    pagesSelect.addEventListener('change', describe);
    describe();
    const done = el('button', { text: 'Close' });
    done.addEventListener('click', () => dialog.close());
    run.addEventListener('click', () => {
      this._printChoice = { pages: pagesSelect.value as PrintPages, width: Number(widthSelect.value) };
      pagesSelect.disabled = widthSelect.disabled = run.disabled = true;
      done.textContent = 'Cancel';
      void this._print(dialog, status).finally(() => dialog.close());
    });
    dialog.append(
      el('header', {}, el('h2', { text: 'Print to PDF' }), close),
      el('section', {},
        el('p', { class: 'intro', text: 'The PDF contains an image of each page and a bookmark for each slide. It excludes pen strokes, the whiteboard and the camera.' }),
        field('Pages', pagesSelect, pagesHint),
        field('Sharpness', widthSelect, fieldHint('Sharper pages make a larger file.')),
        status),
      el('div', { class: 'buttons' }, done, run),
    );
    dialog.addEventListener('close', () => dialog.remove());
    this.root.append(dialog);
    dialog.showModal();
  }

  /** Render the pages and download the file; closing the dialog cancels. */
  private async _print(dialog: HTMLDialogElement, status: HTMLElement): Promise<void> {
    const player = this._player;
    const stage = this._stage;
    if (!player || !stage) return;
    this._printing = true;
    this._printButton.disabled = true;
    this._finishStroke();
    try {
      const blob = await printDeck(player, stage, {
        ...this._printChoice,
        title: this._deck.title,
        onProgress: (done, total) => {
          status.textContent = done < total ? `Printing page ${done + 1} of ${total}… Slides advance automatically. You’ll return here when printing finishes.` : 'Writing the file…';
        },
        cancelled: () => !dialog.open,
      });
      if (!blob) {
        this.notice('Printing cancelled');
        return;
      }
      const name = this._deck.title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'deck';
      download(blob, `${name}.pdf`);
      this.notice(`${name}.pdf is ready`);
    } catch (error) {
      this.notice(`Printing failed: ${(error as Error).message}`);
    } finally {
      this._printing = false;
      this._printButton.disabled = false;
    }
  }

  /** The WebGL canvas and the device-pixel rectangle of the deck's viewport in it, after a fresh render. */
  /** The live canvas, freshly rendered, and the centered part of it in the proportions `aspect` (the deck's by default), as large as the canvas allows. */
  private _stageCrop(aspect = this._deckAspect): { canvas: HTMLCanvasElement; sx: number; sy: number; sw: number; sh: number } | null {
    const stage = this._stage;
    const canvas = this.stageHost.querySelector('canvas');
    if (!stage || !canvas || canvas.width === 0) return null;
    stage.render();
    const wide = canvas.width / canvas.height > aspect;
    const sw = Math.max(1, Math.round(wide ? canvas.height * aspect : canvas.width));
    const sh = Math.max(1, Math.round(wide ? canvas.height : canvas.width / aspect));
    return { canvas, sx: Math.round((canvas.width - sw) / 2), sy: Math.round((canvas.height - sh) / 2), sw, sh };
  }

  // ---------------------------------------------------------------------
  // Settings dialog
  // ---------------------------------------------------------------------

  private _reverseToggle!: HTMLInputElement;
  private _bindingsTable!: HTMLElement;
  private _pointerModeSelect!: HTMLSelectElement;
  private _markFadeSelect!: HTMLSelectElement;
  private _talkMinutesInput!: HTMLInputElement;
  private _gestureTable!: HTMLElement;
  private _penPreset!: HTMLSelectElement;
  private readonly _penRanges = new Map<'thinning' | 'smoothing' | 'streamline' | 'pencilPressure' | 'pencilWidth', HTMLInputElement>();
  private readonly _penToggles = new Map<'taper' | 'simulatePressure', HTMLInputElement>();
  private _pairingStatus!: HTMLElement;
  private _pairingPanel!: HTMLElement;

  /** The settings as saved in this browser; the stage is created from their rendering part. */
  get settings(): PlayerSettings {
    return this._settings;
  }

  /** Open the settings, on the category last looked at (or `category`: pointer, pen, recording, timer, tablet, keyboard, advanced). */
  openSettings(category?: string): void {
    this._syncSettingsForm();
    this._renderBindings();
    if (category) this._showSettingsCategory(category);
    if (!this._dialog.open) this._dialog.showModal();
  }

  /** The settings' categories: a list on the left, one pane shown at a time; the choice is kept in this browser. */
  private _settingsCategories: Array<{ id: string; tab: HTMLButtonElement; pane: HTMLElement }> = [];

  private _showSettingsCategory(id: string): void {
    const categories = this._settingsCategories;
    const chosen = categories.find((category) => category.id === id) ?? categories[0];
    if (!chosen) return;
    for (const category of categories) {
      const on = category === chosen;
      category.tab.setAttribute('aria-selected', String(on));
      category.tab.tabIndex = on ? 0 : -1;
      category.pane.hidden = !on;
    }
    try {
      localStorage.setItem('zoomdown:settings-category', chosen.id);
    } catch {
      /* storage unavailable */
    }
  }

  private _buildSettingsDialog(): HTMLDialogElement {
    const dialog = el('dialog', { class: 'settings main' });
    const close = el('button', { class: 'close', 'aria-label': 'Close settings', text: '×' });
    close.addEventListener('click', () => dialog.close());
    const done = el('button', { class: 'done', text: 'Close' });
    done.addEventListener('click', () => dialog.close());

    // Pointer: the tool shown while its gesture is held, and the modifier keys of each gesture.
    this._pointerModeSelect = el('select', { 'aria-label': 'Pointer tool' });
    for (const [value, label] of [['laser', 'Laser pointer'], ['spotlight', 'Spotlight']]) {
      this._pointerModeSelect.append(el('option', { value, text: label }));
    }
    this._pointerModeSelect.addEventListener('change', () => {
      this._settings.pointerMode = this._pointerModeSelect.value as PointerMode;
      saveSettings(this._settings);
      this._updateSpotlight();
    });
    this._markFadeSelect = el('select', { 'aria-label': 'Pointer marks' });
    for (const seconds of MARK_FADES) {
      this._markFadeSelect.append(el('option', { value: String(seconds ?? 'keep'), text: seconds === null ? 'Stay, like pen strokes' : `Fade out ${seconds} s after you let go` }));
    }
    this._markFadeSelect.addEventListener('change', () => {
      const value = this._markFadeSelect.value;
      this._settings.markFade = value === 'keep' ? null : Number(value);
      saveSettings(this._settings);
      this._renderShortcuts();
      this._syncMarks();
    });
    const gestures = el('div', { class: 'bindings' });
    gestures.append(
      settingGroup('Laser and spotlight'),
      setting('Pointer tool', this._pointerModeSelect, 'Hold Shift to use this tool. You can change the gesture below.'),
      setting('Marks', this._markFadeSelect, 'Drag with the pointer active to mark the slide.'));
    this._gestureTable = el('div', { class: 'bindings' });
    const resetPointer = el('button', { text: 'Restore default gestures' });
    resetPointer.addEventListener('click', () => {
      this._capturingGesture?.end();
      this._settings.pointer = { ...DEFAULT_POINTER_BINDINGS };
      this._settings.pointerMode = defaultSettings().pointerMode;
      this._settings.markFade = defaultSettings().markFade;
      saveSettings(this._settings);
      this._syncSettingsForm();
      this._renderShortcuts();
      this._updateSpotlight();
    });

    this._bindingsTable = el('div', { class: 'bindings' });
    const resetKeys = el('button', { text: 'Restore default keys' });
    resetKeys.addEventListener('click', () => {
      this._settings.bindings = defaultSettings().bindings;
      this._capturing = null;
      saveSettings(this._settings);
      this._renderShortcuts();
      this._renderBindings();
    });

    // Rendering: the WebGL context is made once, so these apply when the page loads again.
    this._antialiasToggle = el('input', { type: 'checkbox' });
    this._antialiasToggle.addEventListener('change', () => {
      this._settings.rendering.antialias = this._antialiasToggle.checked;
      saveSettings(this._settings);
      this._renderingChanged();
    });
    this._resolutionSelect = el('select', { 'aria-label': 'Render resolution' });
    for (const [value, label] of [['auto', 'As many as the screen has'], ['1', 'Fewer: faster'], ['2', 'More: sharper on a low-resolution screen']]) {
      this._resolutionSelect.append(el('option', { value, text: label }));
    }
    this._resolutionSelect.addEventListener('change', () => {
      const value = this._resolutionSelect.value;
      this._settings.rendering.resolution = value === 'auto' ? 'auto' : (Number(value) as 1 | 2);
      saveSettings(this._settings);
      this._renderingChanged();
    });
    const reload = el('button', { class: 'add', text: 'Reload now' });
    reload.addEventListener('click', () => location.reload());
    this._renderingNote = el('p', { class: 'note', hidden: '' }, 'Reload the page to apply changes to Smooth edges and Pixels. ', reload);
    // These two apply at once.
    this._fewerPixelsToggle = el('input', { type: 'checkbox' });
    this._fewerPixelsToggle.addEventListener('change', () => {
      this._settings.rendering.fewerPixelsMoving = this._fewerPixelsToggle.checked;
      saveSettings(this._settings);
      this._stage?.applyRendering(this._settings.rendering);
    });
    this._picturesToggle = el('input', { type: 'checkbox' });
    this._picturesToggle.addEventListener('change', () => {
      this._settings.rendering.slidePictures = this._picturesToggle.checked;
      saveSettings(this._settings);
      this._stage?.applyRendering(this._settings.rendering);
    });
    this._reverseToggle = el('input', { type: 'checkbox' });
    this._reverseToggle.addEventListener('change', () => {
      this._settings.reversePlayback = this._reverseToggle.checked;
      if (this._player) this._player.reversePlayback = this._reverseToggle.checked;
      saveSettings(this._settings);
    });

    // Pen: how pressure and motion shape a stroke.
    this._penPreset = el('select', { 'aria-label': 'Pen preset' });
    for (const [value, label] of Object.entries(PEN_PRESET_LABELS)) this._penPreset.append(el('option', { value, text: label }));
    this._penPreset.addEventListener('change', () => {
      const preset = this._penPreset.value as PenPreset;
      if (preset !== 'custom') this._settings.pen = { preset, ...PEN_PRESETS[preset] };
      else this._settings.pen = { ...this._settings.pen, preset };
      this._penChanged();
    });
    this._tipSelect = el('select', { 'aria-label': 'Tip size' });
    for (const size of TIP_SIZES) this._tipSelect.append(el('option', { value: String(size), text: `${size} px` }));
    this._tipSelect.addEventListener('change', () => {
      this._finishStroke();
      this._settings.tipSize = Number(this._tipSelect.value);
      saveSettings(this._settings);
    });
    const penRows = el('div', { class: 'bindings' });
    penRows.append(setting('Tip size', this._tipSelect, 'Stroke width at medium pressure.'));
    penRows.append(setting('Style', this._penPreset, 'Moving a slider switches the style to Custom.'));
    const ranges: Array<['thinning' | 'smoothing' | 'streamline' | 'pencilPressure' | 'pencilWidth', string, string, number, number]> = [
      ['pencilWidth', 'Pencil width', 'Width relative to the tip size. Applies only to a stylus.', 0.2, 1.5],
      ['pencilPressure', 'Pencil pressure', 'Lower values produce lighter strokes. Applies only to a stylus.', 0.2, 1.5],
      ['thinning', 'Pressure effect', 'Higher pressure widens the line. Negative values reverse the effect.', -1, 1],
      ['smoothing', 'Smoothing', 'Adjust how smooth the edges of each stroke look.', 0, 1],
      ['streamline', 'Steadying', 'Add a slight delay to smooth out shaky strokes.', 0, 1],
    ];
    for (const [key, label, hint, min, max] of ranges) {
      const range = el('input', { type: 'range', min: String(min), max: String(max), step: '0.05', 'aria-label': label });
      range.addEventListener('input', () => {
        this._settings.pen = { ...this._settings.pen, preset: 'custom', [key]: Number(range.value) };
        this._penChanged();
      });
      this._penRanges.set(key, range);
      penRows.append(setting(label, range, hint));
    }
    const toggles: Array<['taper' | 'simulatePressure', string, string]> = [
      ['taper', 'Taper the ends', 'Strokes start and end thin.'],
      ['simulatePressure', 'Vary the width with speed', 'Faster strokes draw thinner lines with a mouse or a pen without pressure sensitivity.'],
    ];
    for (const [key, label, hint] of toggles) {
      const toggle = el('input', { type: 'checkbox' });
      toggle.addEventListener('change', () => {
        this._settings.pen = { ...this._settings.pen, preset: 'custom', [key]: toggle.checked };
        this._penChanged();
      });
      this._penToggles.set(key, toggle);
      penRows.append(setting(label, toggle, hint));
    }
    const resetPen = el('button', { text: 'Restore the default pen' });
    resetPen.addEventListener('click', () => {
      this._settings.pen = { ...DEFAULT_PEN_STYLE };
      this._settings.tipSize = DEFAULT_TIP_SIZE;
      this._penChanged();
    });

    // Recording: the devices and the camera picture's place.
    this._micSelect = el('select', { 'aria-label': 'Microphone' });
    this._cameraSelect = el('select', { 'aria-label': 'Camera' });
    this._fillDeviceSelects([]);
    this._micSelect.addEventListener('change', () => {
      this._settings.recording.microphone = this._micSelect.value || null;
      saveSettings(this._settings);
      if (this._testStream) void this._startDeviceTest();
    });
    this._cameraSelect.addEventListener('change', () => {
      this._settings.recording.camera = this._cameraSelect.value || null;
      saveSettings(this._settings);
      if (this._cameraStream && !this._recorder) this._setCameraStream(null);
      if (this._testStream) void this._startDeviceTest();
    });
    const detect = el('button', { text: 'Detect devices' });
    detect.addEventListener('click', () => void this._detectDevices());
    // The test: the chosen devices opened as a recording would, with the picture, a sound level and a sample to hear.
    this._testButton = el('button', { text: 'Test the devices', title: 'Preview the camera and check the microphone level' });
    this._testButton.addEventListener('click', () => void this._toggleDeviceTest());
    this._testVideo = el('video', { class: 'preview', hidden: '', playsinline: '', autoplay: '', 'aria-label': 'Camera test picture' });
    this._testVideo.muted = true;
    this._testLevel = el('span');
    this._listenButton = el('button', { class: 'add', text: 'Hear a 3-second sample', title: 'Record three seconds from the microphone and play them back' });
    this._listenButton.disabled = true;
    this._listenButton.addEventListener('click', () => void this._listenToSample());
    this._testStatus = el('p', { class: 'note' });
    this._testPanel = el('div', { class: 'device-test', hidden: '' },
      this._testVideo,
      el('div', { class: 'sound' }, el('div', { class: 'meter', role: 'meter', 'aria-label': 'Sound level' }, this._testLevel), this._listenButton),
      this._testStatus);
    this._screenAskToggle = el('input', { type: 'checkbox' });
    this._screenAskToggle.addEventListener('change', () => {
      this._settings.recording.screenOnRecord = this._screenAskToggle.checked;
      saveSettings(this._settings);
    });
    this._systemAudioToggle = el('input', { type: 'checkbox' });
    this._systemAudioToggle.addEventListener('change', () => {
      this._settings.recording.systemAudio = this._systemAudioToggle.checked;
      saveSettings(this._settings);
      void this._syncSystemLane();
    });
    this._renderToggle = el('input', { type: 'checkbox' });
    this._renderToggle.addEventListener('change', () => {
      this._settings.recording.renderOnStop = this._renderToggle.checked;
      saveSettings(this._settings);
    });
    this._renderSizeSelect = this._sizeSelect('Size of rendered and exported videos', DEFAULT_RECORDING.renderHeight);
    this._renderSizeSelect.addEventListener('change', () => {
      this._settings.recording.renderHeight = Number(this._renderSizeSelect.value) || null;
      saveSettings(this._settings);
    });
    this._renderAspectSelect = this._aspectSelect('Proportions of rendered and exported videos', DEFAULT_RECORDING.renderAspect, null);
    this._renderAspectSelect.addEventListener('change', () => {
      this._settings.recording.renderAspect = this._renderAspectSelect.value as AspectChoice;
      saveSettings(this._settings);
    });
    this._hoverCameraToggle = el('input', { type: 'checkbox' });
    this._hoverCameraToggle.addEventListener('change', () => {
      this._settings.recording.hideCameraOnHover = this._hoverCameraToggle.checked;
      saveSettings(this._settings);
      if (!this._hoverCameraToggle.checked) this._hoverCamera(null, null);
    });
    this._mirrorToggle = el('input', { type: 'checkbox' });
    this._mirrorToggle.addEventListener('change', () => {
      this._settings.recording.mirror = this._mirrorToggle.checked;
      saveSettings(this._settings);
      this._layoutCamera();
      this._testVideo.classList.toggle('mirror', this._mirrorToggle.checked);
    });
    this._cornerSelect = el('select', { 'aria-label': 'Corner of the camera picture' });
    for (const corner of CORNERS) this._cornerSelect.append(el('option', { value: corner, text: corner.replace('-', ' ') }));
    this._cornerSelect.addEventListener('change', () => {
      this._settings.recording.corner = this._cornerSelect.value as Corner;
      saveSettings(this._settings);
      this._layoutCamera();
      // The app's floating window sits in that corner of the screen: it opens again there.
      if (this._pipWindow && IN_DESKTOP_APP) {
        this._exitPip();
        void this._openCameraWindow();
      }
    });
    this._pipSizeSelect = el('select', { 'aria-label': 'Size of the camera picture' });
    for (const [size, label] of PIP_SIZES) this._pipSizeSelect.append(el('option', { value: String(size), text: label }));
    this._pipSizeSelect.addEventListener('change', () => {
      this._settings.recording.size = Number(this._pipSizeSelect.value);
      saveSettings(this._settings);
      this._layoutCamera();
      // The floating window cannot be resized once open: it opens again at the new size (the change is a gesture, which the browser wants).
      if (this._pipWindow) {
        this._exitPip();
        void this._openCameraWindow();
      }
    });
    const recordingRows = el('div', { class: 'bindings' },
      settingGroup('Devices'),
      setting('Microphone', this._micSelect),
      setting('Camera', this._cameraSelect, 'Choose None to disable the camera.'),
      settingGroup('Camera picture'),
      setting('Corner', this._cornerSelect, 'Choose where the camera appears in presentations and videos.'),
      setting('Size', this._pipSizeSelect),
      setting('Mirror my picture', this._mirrorToggle, 'Mirroring affects only your screen. Recordings keep the original view.'),
      setting('Hide under the pointer', this._hoverCameraToggle, 'Move the pointer over the camera to see what’s underneath. The camera also disappears from the recording during that time.'),
      settingGroup('Other programs and their sound'),
      setting('Ask to share the screen when recording starts', this._screenAskToggle, 'Choose what to share at the start so the first switch to another app is recorded without pressing S.'),
      setting("Record the computer's sound", this._systemAudioToggle, `Screen sharing includes audio from other apps ${SHARE_SOUND}.`),
      settingGroup('Videos of talks'),
      setting('Make a video when recording stops', this._renderToggle, 'With ffmpeg, ZoomDown creates an MP4 in the background. The app starts automatically. In a browser, click to start. Without ffmpeg, you can create a WebM video by playing the talk once in real time.'),
      setting('Size', this._renderSizeSelect),
      setting('Shape', this._renderAspectSelect),
    );
    const resetRecording = el('button', { text: 'Restore the default recording settings' });
    resetRecording.addEventListener('click', () => {
      this._settings.recording = { ...DEFAULT_RECORDING };
      saveSettings(this._settings);
      this._syncSettingsForm();
      this._layoutCamera();
    });
    this._recordingStatus = el('p', { class: 'note' });

    // Tablet: pairing through the preview server.
    this._pairingStatus = el('p', { class: 'note' });
    this._padList = el('div', { class: 'bindings pads', hidden: '' });
    this._pairingPanel = el('div', { class: 'pairing' });
    const pairButton = el('button', { text: 'Show the pairing code' });
    pairButton.addEventListener('click', () => void this._showPairing());
    this._padNotesToggle = el('input', { type: 'checkbox' });
    this._padNotesToggle.addEventListener('change', () => {
      this._settings.pads.notes = this._padNotesToggle.checked;
      saveSettings(this._settings);
      this._sendState();
    });
    const padNotesRow = el('div', { class: 'bindings' }, setting('Show my notes on the tablet', this._padNotesToggle, 'Presenter notes appear below each slide on the tablet.'));

    // Timer: the talk's length, which the bar along the bottom of the stage fills up in.
    this._talkMinutesInput = el('input', { type: 'number', min: String(MIN_TALK_MINUTES), max: String(MAX_TALK_MINUTES), step: '1', class: 'talk-minutes', 'aria-label': 'Length of the talk in minutes' });
    this._talkMinutesInput.addEventListener('change', () => {
      this._settings.talkMinutes = sanitizeTalkMinutes(Number(this._talkMinutesInput.value));
      this._talkMinutesInput.value = String(this._settings.talkMinutes);
      this._timer.lengthMinutes = this._settings.talkMinutes;
      saveSettings(this._settings);
    });
    this._timerNote = el('p', { class: 'note' });

    const categories: Array<[string, string, HTMLElement]> = [
      ['pointer', 'Pointer', el('section', { role: 'tabpanel', id: 'zd-settings-pointer' },
        el('h3', { text: 'Pointer' }),
        el('p', { class: 'note', text: 'A gesture combines keys with a mouse action, such as Shift and drag. Choose Set gesture, hold the keys and click. Press Esc to cancel. Click an existing gesture to remove it.' }),
        gestures,
        el('div', { class: 'bindings' }, settingGroup('Mouse gestures')),
        this._gestureTable,
        resetPointer,
      )],
      ['pen', 'Pen', el('section', { role: 'tabpanel', id: 'zd-settings-pen' },
        el('h3', { text: 'Pen' }),
        el('p', { class: 'note', text: 'With a pressure-sensitive pen, press harder for a thicker stroke. Draw a line, then adjust the settings to see how it changes. Choose colors in the bottom bar.' }),
        penRows,
        resetPen,
      )],
      ['recording', 'Recording', el('section', { class: 'recording', role: 'tabpanel', id: 'zd-settings-recording' },
        el('h3', { text: 'Recording' }),
        el('p', { class: 'note', text: 'Choose Detect devices to find your microphone and camera, then Test the devices to check them. Press R to record your voice, camera feed when active and actions on the slides.' }),
        this._recordingStatus,
        // Finding the devices comes first: the lists below are empty until they are detected.
        el('div', { class: 'row' }, detect, this._testButton),
        this._testPanel,
        recordingRows,
        el('div', { class: 'row' }, resetRecording),
      )],
      ['timer', 'Timer', el('section', { role: 'tabpanel', id: 'zd-settings-timer' },
        el('h3', { text: 'Timer' }),
        this._timerNote,
        el('div', { class: 'bindings' }, setting('Length of the talk', el('span', { class: 'minutes' }, this._talkMinutesInput, ' minutes'), 'The progress bar is full when this time has passed. Changing it keeps the time already counted.')),
      )],
      ['tablet', 'Tablet', el('section', { class: 'tablet', role: 'tabpanel', id: 'zd-settings-tablet' },
        el('h3', { text: 'Tablet' }),
        el('p', { class: 'note', text: 'Connect your tablet to the same network, choose Show the pairing code and scan it. Draw on the tablet with a stylus to show your strokes here. Trusted tablets reconnect without a code.' }),
        this._pairingStatus,
        this._padList,
        pairButton,
        this._pairingPanel,
        padNotesRow,
      )],
      ['keyboard', 'Keyboard', el('section', { role: 'tabpanel', id: 'zd-settings-keyboard' },
        el('h3', { text: 'Keyboard' }),
        el('p', { class: 'note', text: 'Click a shortcut to remove it. To assign one, choose Add key and press the key. Press Esc to cancel. Reusing a key in the same group moves it to the new action. Press a color key once to draw and again to stop. This browser remembers your shortcuts for all decks.' }),
        this._bindingsTable,
        resetKeys,
        this._remoteNote(),
      )],
      ['advanced', 'Advanced', el('section', { role: 'tabpanel', id: 'zd-settings-advanced' },
        el('h3', { text: 'Advanced' }),
        el('div', { class: 'bindings' },
          settingGroup('Animations'),
          setting('Speed', this._speed, 'Adjust animation speed relative to the deck’s default.'),
          setting('Play backwards when going back', this._reverseToggle, 'Turn this off to jump straight to the previous step with ←.'),
          settingGroup('Drawing on the screen'),
          setting('Smooth edges', this._antialiasToggle, 'Turn this off if animations stutter, especially in Firefox.'),
          setting('Pixels', this._resolutionSelect, 'Fewer pixels improve speed. More pixels sharpen the image on low-resolution screens.'),
          setting('Fewer pixels while moving', this._fewerPixelsToggle, 'Halve the resolution in each direction during camera moves. This smooths motion but may briefly blur the slide.'),
          setting('Distant slides as pictures', this._picturesToggle, 'Use cached images of nearby slides for smoother navigation. The current slide stays sharp when the camera stops.'),
        ),
        this._renderingNote,
      )],
    ];
    // The categories as a list on the left, one pane at a time; arrows move along the list, as in a tab list.
    const list = el('nav', { class: 'categories', role: 'tablist', 'aria-label': 'Settings categories' });
    this._settingsCategories = categories.map(([id, label, pane]) => {
      const tab = el('button', { role: 'tab', text: label, 'aria-controls': pane.id, 'aria-selected': 'false' });
      tab.addEventListener('click', () => this._showSettingsCategory(id));
      list.append(tab);
      return { id, tab, pane };
    });
    list.addEventListener('keydown', (event) => {
      const ids = this._settingsCategories.map((category) => category.id);
      const current = ids.indexOf(this._settingsCategories.find((category) => category.tab.getAttribute('aria-selected') === 'true')?.id ?? ids[0]);
      const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      const next = this._settingsCategories[(current + step + ids.length) % ids.length];
      this._showSettingsCategory(next.id);
      next.tab.focus();
    });
    let remembered: string | null = null;
    try {
      remembered = localStorage.getItem('zoomdown:settings-category');
    } catch {
      /* storage unavailable */
    }
    dialog.append(
      el('header', {}, el('h2', { text: 'Settings' }), close),
      el('div', { class: 'layout' }, list, el('div', { class: 'panes' }, ...categories.map(([, , pane]) => pane))),
      el('div', { class: 'actions' }, done),
    );
    this._showSettingsCategory(remembered ?? 'pointer');
    dialog.addEventListener('close', () => {
      this._capturing = null;
      this._capturingGesture?.end();
      this._stopDeviceTest();
    });
    return dialog;
  }

  private _micSelect!: HTMLSelectElement;
  private _cameraSelect!: HTMLSelectElement;
  private _mirrorToggle!: HTMLInputElement;
  private _padNotesToggle!: HTMLInputElement;
  private _timerNote!: HTMLElement;
  private _screenAskToggle!: HTMLInputElement;
  private _systemAudioToggle!: HTMLInputElement;
  private _hoverCameraToggle!: HTMLInputElement;
  private _antialiasToggle!: HTMLInputElement;
  private _resolutionSelect!: HTMLSelectElement;
  private _renderingNote!: HTMLElement;
  private _fewerPixelsToggle!: HTMLInputElement;
  private _picturesToggle!: HTMLInputElement;
  /** The rendering settings the page was loaded with, those that apply on loading only; a difference shows the reload note. */
  private _renderingAtLoad = '';

  private static _reloadRendering(rendering: RenderingSettings): string {
    return JSON.stringify(RELOAD_RENDERING.map((key) => rendering[key]));
  }

  private _renderingChanged(): void {
    this._renderingNote.hidden = PlayerUI._reloadRendering(this._settings.rendering) === this._renderingAtLoad;
  }
  private _cornerSelect!: HTMLSelectElement;
  private _pipSizeSelect!: HTMLSelectElement;
  private _recordingStatus!: HTMLElement;

  /** Fill the device lists from what the browser reports (labels appear once a device was used or detected). */
  private _fillDeviceSelects(devices: MediaDeviceInfo[]): void {
    const { microphone, camera } = this._settings.recording;
    const fill = (select: HTMLSelectElement, kind: MediaDeviceKind, chosen: string | null, none: string | null) => {
      select.replaceChildren(el('option', { value: '', text: 'Default' }));
      if (none) select.append(el('option', { value: 'none', text: none }));
      let index = 0;
      for (const device of devices) {
        if (device.kind !== kind || !device.deviceId) continue;
        index += 1;
        select.append(el('option', { value: device.deviceId, text: device.label || `${kind === 'videoinput' ? 'Camera' : 'Microphone'} ${index}` }));
      }
      if (chosen && ![...select.options].some((option) => option.value === chosen)) select.append(el('option', { value: chosen, text: 'Previously selected (unavailable)' }));
      select.value = chosen ?? '';
    };
    fill(this._micSelect, 'audioinput', microphone, null);
    fill(this._cameraSelect, 'videoinput', camera, 'None');
  }

  /** Ask for the devices once (the browser prompts), then list them by name. */
  private async _detectDevices(): Promise<void> {
    if (!navigator.mediaDevices?.enumerateDevices) {
      this._recordingStatus.textContent = 'To use the microphone or camera, open this page over HTTPS or run it on this computer.';
      return;
    }
    try {
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true, video: true }).catch(() => navigator.mediaDevices.getUserMedia({ audio: true }));
      for (const track of probe.getTracks()) track.stop();
    } catch (error) {
      this._recordingStatus.textContent = `Can’t access the devices (${(error as Error).message}). Allow microphone and camera access for this page and try again.`;
    }
    const devices = await navigator.mediaDevices.enumerateDevices();
    this._fillDeviceSelects(devices);
    const mics = devices.filter((device) => device.kind === 'audioinput').length;
    const cameras = devices.filter((device) => device.kind === 'videoinput').length;
    this._recordingStatus.textContent = `Found ${mics} microphone${mics === 1 ? '' : 's'} and ${cameras} camera${cameras === 1 ? '' : 's'}. Choose which to use below.`;
  }

  // Testing the devices: the chosen camera's picture, the microphone's level, and a short sample to hear.
  private _testButton!: HTMLButtonElement;
  private _testPanel!: HTMLElement;
  private _testVideo!: HTMLVideoElement;
  private _testLevel!: HTMLElement;
  private _testStatus!: HTMLElement;
  private _listenButton!: HTMLButtonElement;
  private _testStream: MediaStream | null = null;
  private _meter: { context: AudioContext; frame: number } | null = null;
  private _sampleAudio: HTMLAudioElement | null = null;

  /** The microphone and camera the settings choose, as capture constraints. */
  private _captureConstraints(): { audio: MediaTrackConstraints | true; video: MediaTrackConstraints | false } {
    const choice = this._settings.recording;
    const video = choice.camera === 'none' ? false : { ...(choice.camera ? { deviceId: { exact: choice.camera } } : {}), width: { ideal: 1280 }, height: { ideal: 720 } };
    const audio = choice.microphone ? { deviceId: { exact: choice.microphone } } : true;
    return { audio, video };
  }

  /** Open the chosen devices as a recording does; when the camera fails, the sound alone, with the camera's error. */
  private async _openDevices(): Promise<{ stream: MediaStream; cameraError: string | null }> {
    const { audio, video } = this._captureConstraints();
    try {
      return { stream: await navigator.mediaDevices.getUserMedia({ audio, video }), cameraError: null };
    } catch (error) {
      if (!video) throw error;
      return { stream: await navigator.mediaDevices.getUserMedia({ audio }), cameraError: (error as Error).message };
    }
  }

  private async _toggleDeviceTest(): Promise<void> {
    if (this._testStream) this._stopDeviceTest();
    else await this._startDeviceTest();
  }

  /** Open the chosen devices and show what they capture: the camera picture and a bar following the sound level. */
  private async _startDeviceTest(): Promise<void> {
    this._stopDeviceTest();
    if (typeof navigator.mediaDevices?.getUserMedia !== 'function') {
      this._recordingStatus.textContent = 'To use the microphone or camera, open this page over HTTPS or run it on this computer.';
      return;
    }
    this._testButton.disabled = true;
    this._testPanel.hidden = false;
    this._testStatus.textContent = 'Opening the devices…';
    let opened: { stream: MediaStream; cameraError: string | null };
    try {
      opened = await this._openDevices();
    } catch (error) {
      this._testStatus.textContent = `No device: ${(error as Error).message}`;
      this._testButton.disabled = false;
      return;
    }
    const stream = opened.stream;
    this._testStream = stream;
    this._testButton.disabled = false;
    this._testButton.textContent = 'Stop the test';
    const video = stream.getVideoTracks()[0] ?? null;
    const audio = stream.getAudioTracks()[0] ?? null;
    this._testVideo.hidden = !video;
    this._testVideo.classList.toggle('mirror', this._settings.recording.mirror);
    if (video) {
      this._testVideo.srcObject = new MediaStream([video]);
      void this._testVideo.play().catch(() => undefined);
    }
    if (audio) this._startMeter(new MediaStream([audio]));
    this._listenButton.disabled = !audio || typeof MediaRecorder === 'undefined';
    const parts = [
      video ? `Camera: ${video.label || 'unnamed'}.` : opened.cameraError ? `No camera (${opened.cameraError}).` : 'No camera.',
      audio ? `Microphone: ${audio.label || 'unnamed'}. Speak to check the level on the meter.` : 'No microphone.',
    ];
    this._testStatus.textContent = parts.join(' ');
    // A device that is unplugged, or taken by another application, ends its track.
    for (const track of stream.getTracks()) {
      track.addEventListener('ended', () => {
        if (this._testStream === stream) this._stopDeviceTest('A device stopped; test again to see the others.');
      });
    }
  }

  /** Release the devices under test; `status` is left in the panel, which otherwise folds away. */
  private _stopDeviceTest(status = ''): void {
    const stream = this._testStream;
    this._testStream = null;
    for (const track of stream?.getTracks() ?? []) track.stop();
    this._stopMeter();
    this._sampleAudio?.pause();
    this._sampleAudio = null;
    this._testVideo.srcObject = null;
    this._testVideo.hidden = true;
    this._testButton.textContent = 'Test the devices';
    this._testButton.disabled = false;
    this._listenButton.disabled = true;
    this._testStatus.textContent = status;
    this._testPanel.hidden = !status;
  }

  /** Drive the level bar from the sound: full at −6 dBFS, empty at −60 dBFS. */
  private _startMeter(stream: MediaStream): void {
    const AudioContextClass = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const meter = { context, frame: 0 };
    const tick = () => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const value of samples) sum += value * value;
      const rms = Math.sqrt(sum / samples.length);
      const level = Math.min(1, Math.max(0, (20 * Math.log10(rms || 1e-6) + 60) / 54));
      this._testLevel.style.width = `${(level * 100).toFixed(1)}%`;
      this._testLevel.classList.toggle('loud', level > 0.92);
      meter.frame = requestAnimationFrame(tick);
    };
    meter.frame = requestAnimationFrame(tick);
    this._meter = meter;
    void context.resume();
  }

  private _stopMeter(): void {
    const meter = this._meter;
    this._meter = null;
    if (!meter) return;
    cancelAnimationFrame(meter.frame);
    void meter.context.close().catch(() => undefined);
    this._testLevel.style.width = '0';
    this._testLevel.classList.remove('loud');
  }

  /** Record three seconds from the microphone under test and play them back, to hear what a recording would keep. */
  private async _listenToSample(): Promise<void> {
    const stream = this._testStream;
    const audio = stream?.getAudioTracks()[0];
    if (!stream || !audio || typeof MediaRecorder === 'undefined') return;
    const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((candidate) => MediaRecorder.isTypeSupported(candidate));
    this._listenButton.disabled = true;
    const chunks: Blob[] = [];
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(new MediaStream([audio]), type ? { mimeType: type } : undefined);
    } catch (error) {
      this._testStatus.textContent = `The sample could not be recorded: ${(error as Error).message}`;
      return;
    }
    recorder.addEventListener('dataavailable', (event) => {
      if (event.data.size) chunks.push(event.data);
    });
    const stopped = new Promise<void>((resolve) => recorder.addEventListener('stop', () => resolve(), { once: true }));
    recorder.start();
    for (let left = 3; left > 0; left -= 1) {
      this._testStatus.textContent = `Speak now. Recording… ${left}`;
      await new Promise((resolve) => setTimeout(resolve, 1000));
      if (this._testStream !== stream) break;
    }
    if (recorder.state !== 'inactive') recorder.stop();
    await stopped;
    if (this._testStream !== stream) return;
    const sample = new Audio(URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType || type || 'audio/webm' })));
    this._sampleAudio = sample;
    this._testStatus.textContent = 'Playing the sample back…';
    const finish = (text: string) => {
      URL.revokeObjectURL(sample.src);
      if (this._sampleAudio !== sample) return;
      this._sampleAudio = null;
      this._testStatus.textContent = text;
      this._listenButton.disabled = false;
    };
    sample.addEventListener('ended', () => finish('The sample played; the bar follows the sound level again.'), { once: true });
    sample.addEventListener('error', () => finish('The sample could not be played back.'), { once: true });
    try {
      await sample.play();
    } catch (error) {
      finish(`The sample could not be played back: ${(error as Error).message}`);
    }
  }

  private _syncSettingsForm(): void {
    this._reverseToggle.checked = this._settings.reversePlayback ?? this._player?.reversePlayback ?? this._deck.presenter.reversePlayback;
    this._padNotesToggle.checked = this._settings.pads.notes;
    const recording = this._settings.recording;
    this._micSelect.value = recording.microphone ?? '';
    this._cameraSelect.value = recording.camera ?? '';
    this._mirrorToggle.checked = recording.mirror;
    this._screenAskToggle.checked = recording.screenOnRecord;
    this._systemAudioToggle.checked = recording.systemAudio;
    this._hoverCameraToggle.checked = recording.hideCameraOnHover;
    this._renderToggle.checked = recording.renderOnStop;
    this._renderSizeSelect.value = recording.renderHeight === null ? '' : String(recording.renderHeight);
    this._renderAspectSelect.value = recording.renderAspect;
    this._antialiasToggle.checked = this._settings.rendering.antialias;
    this._resolutionSelect.value = String(this._settings.rendering.resolution);
    this._fewerPixelsToggle.checked = this._settings.rendering.fewerPixelsMoving;
    this._picturesToggle.checked = this._settings.rendering.slidePictures;
    this._renderingChanged();
    this._cornerSelect.value = recording.corner;
    this._pipSizeSelect.value = String(recording.size);
    this._recordingStatus.textContent = this._deck.base && recordingStoreAvailable()
      ? "ZoomDown saves each talk as you record it, in the deck’s recordings folder."
      : "When you stop recording, the browser downloads a zip file. To keep it with the deck, move it to the recordings folder beside the deck file.";
    this._pointerModeSelect.value = this._settings.pointerMode;
    this._markFadeSelect.value = String(this._settings.markFade ?? 'keep');
    this._talkMinutesInput.value = String(this._settings.talkMinutes);
    const timerKeys = (action: ActionName) => this._settings.bindings[action].map(describeCombo).join(' or ') || 'its key (none is set)';
    this._timerNote.textContent = `Press ${timerKeys('timer')} to start or pause the timer, and ${timerKeys('timerReset')} to reset it. While it runs, the progress bar under the slides follows the time instead of the steps, and in full screen it shows along the bottom edge. Paused, the bar follows the steps again. A line of small text says when it starts or pauses.`;
    this._renderGestures();
    const pen = this._settings.pen;
    this._tipSelect.value = String(this._settings.tipSize);
    this._penPreset.value = pen.preset;
    for (const [key, range] of this._penRanges) range.value = String(pen[key]);
    for (const [key, toggle] of this._penToggles) toggle.checked = pen[key];
    const connected = this._admittedPads();
    this._pairingStatus.textContent = !padLinkAvailable()
      ? 'To pair a tablet, open the original deck in the desktop app.'
      : connected
        ? `${connected} tablet${connected > 1 ? 's' : ''} connected.`
        : 'No tablet connected yet.';
    this._renderPadList();
  }

  private _penChanged(): void {
    saveSettings(this._settings);
    this._syncSettingsForm();
    this._slideInk.restyle();
    this._boardInk.restyle();
  }

  /** Render the tablet's URL as a QR code, or explain what is missing; `preferred` picks the address shown first. */
  private async _showPairing(preferred?: string): Promise<void> {
    this._pairingPanel.replaceChildren();
    if (!this._pad) {
      this._pairingPanel.append(el('p', { class: 'note', text: 'Tablet pairing is unavailable on this page.' }));
      return;
    }
    const info = await fetchPairingInfo();
    if (!info) {
      this._pairingPanel.append(el('p', { class: 'note', text: 'The deck’s server didn’t respond. Open the deck in the desktop app.' }));
      return;
    }
    if (!info.lan || info.addresses.length === 0) {
      this._pairingPanel.append(el('p', { class: 'note', text: 'This deck is open for this computer only (--local). Open it again without --local, as in zoomdown open and the deck. Then return here to pair your tablet.' }));
      return;
    }
    // One code at a time, chosen with a toggle: the computer's name on the network, which outlives a
    // change of address but is found by multicast DNS, which not every network passes, and each of
    // its addresses (the Wi-Fi, the cable to a tablet, another network).
    const room = this._pad?.room ?? '';
    const code = padCode();
    const links: PairingLink[] = info.links ?? info.addresses.map((address) => ({ address, interface: '', kind: 'other' as const }));
    const kindOrder = { cable: 0, shared: 1, wifi: 2, other: 3 } as const;
    const plugged = this._cableLinks().map((link) => link.address);
    const kindLabel = (link: PairingLink) => (plugged.includes(link.address) || link.kind === 'cable' ? 'Cable' : link.kind === 'shared' ? 'Shared network' : link.kind === 'wifi' ? 'Wi-Fi' : 'Network');
    const choices = [
      ...(info.names ?? []).map((host) => ({
        key: 'name',
        host,
        label: `Name · ${host}`,
        caption: 'The computer name works even if its address changes. Some networks, including eduroam, may block Bonjour (multicast DNS). If pairing fails, choose a numeric address.',
      })),
      ...[...links].sort((a, b) => kindOrder[a.kind] - kindOrder[b.kind]).map((link) => ({
        key: link.kind as string,
        host: link.address,
        label: `${kindLabel(link)} · ${link.address}`,
        caption: plugged.includes(link.address) || link.kind === 'cable'
          ? `The tablet connects to this computer over the cable.`
          : `Both devices must be on the same network. If the address changes on another network, scan a new code.`,
      })),
    ].slice(0, 6);
    // The address asked for, else the cable of a tablet plugged in, else the kind of link chosen last time, else the name.
    let remembered: string | null = null;
    try {
      remembered = localStorage.getItem('zoomdown:pairing-choice');
    } catch {
      remembered = null;
    }
    let current = choices.find((choice) => choice.host === preferred)
      ?? (plugged.length ? choices.find((choice) => plugged.includes(choice.host)) : undefined)
      ?? choices.find((choice) => choice.key === remembered)
      ?? choices[0];
    this._pairingPanel.append(el('p', { class: 'note', text: 'This code works until you close the deck. To reconnect from a bookmark or the tablet’s home screen without a new code, choose Always allow when prompted or Trust in the list above.' }));
    let QRCode: typeof import('qrcode') | null = null;
    try {
      QRCode = await import('qrcode');
    } catch {
      QRCode = null;
    }
    const toggle = el('div', { class: 'choices', role: 'radiogroup', 'aria-label': 'Reach this computer' });
    const canvas = el('canvas', { class: 'qr' });
    const caption = el('p', { class: 'note' });
    const address = el('p', { class: 'note url' });
    const copy = el('button', { text: 'Copy the link' });
    const copied = el('span', { class: 'note' });
    const buttons = choices.map((choice) => {
      const button = el('button', { role: 'radio', text: choice.label });
      button.addEventListener('click', () => {
        current = choice;
        try {
          localStorage.setItem('zoomdown:pairing-choice', choice.key);
        } catch {
          /* the choice is not remembered */
        }
        void draw();
      });
      toggle.append(button);
      return button;
    });
    const draw = async () => {
      const url = padUrl(current.host, info.port, room, code);
      buttons.forEach((button, index) => button.setAttribute('aria-checked', String(choices[index] === current)));
      caption.textContent = current.caption;
      address.textContent = url;
      copied.textContent = '';
      canvas.setAttribute('aria-label', `Pairing code for ${current.host}`);
      try {
        if (QRCode) await QRCode.toCanvas(canvas, url, { width: 200, margin: 1 });
        else canvas.hidden = true;
      } catch {
        canvas.hidden = true;
      }
    };
    copy.addEventListener('click', () => {
      const url = padUrl(current.host, info.port, room, code);
      void navigator.clipboard?.writeText(url).then(
        () => { copied.textContent = 'Copied. An iPad signed in to the same Apple Account can paste it into Safari.'; },
        () => { copied.textContent = 'Couldn’t copy the link. Select it above and copy it manually.'; },
      );
    });
    if (choices.length > 1) this._pairingPanel.append(toggle);
    this._pairingPanel.append(el('div', { class: 'code' }, canvas, el('div', {}, caption, address, el('p', { class: 'note' }, copy, ' ', copied))));
    await draw();
  }

  private _renderGestures(): void {
    this._gestureTable.replaceChildren(...POINTER_ACTIONS.map((action) => this._gestureRow(action)));
  }

  private _gestureRow(action: PointerActionInfo): HTMLElement {
    const gesture = this._settings.pointer[action.name];
    const capturing = this._capturingGesture?.action === action.name;
    const shown = describeGesture(gesture, action.kind);
    const chip = gesture === null
      ? el('span', { class: 'off', text: shown })
      : el('button', { class: 'chip', title: `Remove ${shown}`, text: shown });
    chip.addEventListener('click', () => { if (gesture !== null) this._assignPointer(action.name, null); });
    const set = el('button', { class: 'add', text: capturing ? 'Hold keys, click…' : 'Set gesture', 'aria-label': `Set gesture: ${action.label}` });
    set.addEventListener('click', () => this._captureGesture(action));
    return el('div', { class: `binding${capturing ? ' capturing' : ''}` },
      el('span', { class: 'action', text: action.label }),
      el('span', { class: 'keys' }, chip),
      set,
    );
  }

  /**
   * Wait for the gesture of a pointer action: the next press of the mouse, with the keys held. A
   * plain press of the main button counts on the row's own button only; elsewhere it stops waiting
   * and does what it would, so that Close closes the dialog. Esc stops waiting too.
   */
  private _captureGesture(action: PointerActionInfo): void {
    this._capturingGesture?.end();
    const abort = new AbortController();
    const options = { capture: true, signal: abort.signal };
    const capture = {
      action: action.name,
      end: () => {
        abort.abort();
        if (this._capturingGesture !== capture) return;
        this._capturingGesture = null;
        this._renderGestures();
      },
    };
    this._capturingGesture = capture;
    this._renderGestures();
    // Looked up each time: the form may be drawn afresh while it waits (a tablet comes or goes).
    const button = () => this._gestureTable.querySelector<HTMLElement>('.capturing .add');
    const say = (text: string) => { const shown = button(); if (shown) shown.textContent = text; };
    button()?.focus();
    const swallow = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    /** What is held so far, on the button. */
    const show = (event: KeyboardEvent) => {
      const held = describeModifiers(modifierCombo(event));
      say(held ? `${held} + click…` : 'Hold keys, click…');
    };
    window.addEventListener('keydown', (event) => {
      swallow(event);
      if (event.key === 'Escape') capture.end();
      else show(event);
    }, options);
    window.addEventListener('keyup', (event) => {
      swallow(event);
      show(event);
    }, options);
    window.addEventListener('pointerdown', (event) => {
      const gesture = gestureOf(event);
      if (gesture === '' && !(event.target instanceof Node && button()?.contains(event.target))) {
        capture.end();
        return;
      }
      // Not cancelled: the press goes on as a mouse event, which is where a menu, a scroll or a paste is cancelled.
      event.stopPropagation();
      if (gesture === null || !validGesture(action.name, gesture)) {
        say(action.kind === 'click' ? 'Another button…' : 'Main button only…');
        return;
      }
      capture.end();
      this._swallowClick();
      this._assignPointer(action.name, gesture);
    }, options);
    // A press that is not taken as the gesture must open no menu, scroll or paste either.
    for (const type of ['mousedown', 'contextmenu', 'auxclick'] as const) {
      window.addEventListener(type, (event) => { if (gestureOf(event) !== '') swallow(event); }, options);
    }
  }

  /** Keep the rest of a press already handled (its release, its click, its menu) from doing anything. */
  private _swallowClick(): void {
    const abort = new AbortController();
    const options = { capture: true, signal: abort.signal };
    for (const type of ['mousedown', 'pointerup', 'mouseup', 'click', 'auxclick', 'contextmenu'] as const) {
      window.addEventListener(type, (event) => {
        event.preventDefault();
        event.stopPropagation();
        // The click ends it; so does the release of a button without one, after the menu it may open.
        if (type === 'click') abort.abort();
        if (type === 'pointerup') window.setTimeout(() => abort.abort(), 50);
      }, options);
    }
    for (const type of ['pointerdown', 'blur'] as const) window.addEventListener(type, () => abort.abort(), options);
  }

  /** Bind a pointer action to a gesture, freeing it from any other action. */
  private _assignPointer(action: PointerAction, gesture: string | null): void {
    if (gesture !== null) {
      for (const other of POINTER_ACTIONS) if (other.name !== action && this._settings.pointer[other.name] === gesture) this._settings.pointer[other.name] = null;
    }
    this._settings.pointer[action] = gesture;
    saveSettings(this._settings);
    this._syncSettingsForm();
    this._renderShortcuts();
    this._finishStroke();
    this._updateSpotlight();
  }

  private _assignBinding(action: ActionName, combo: string): void {
    // A key serves one action in its group; the same key may do something else while the whiteboard is shown or a talk plays.
    const group = ACTIONS.find((info) => info.name === action)?.group;
    for (const other of ACTIONS) {
      if (other.group === group) this._settings.bindings[other.name] = this._settings.bindings[other.name].filter((item) => item !== combo);
    }
    this._settings.bindings[action].push(combo);
    saveSettings(this._settings);
    this._renderShortcuts();
  }

  /**
   * How presenter remotes work, and, under the preview server or in the app, a link to the page
   * that shows what each button of one sends (remote.html, served beside the player).
   */
  private _remoteNote(): HTMLElement {
    const note = el('p', { class: 'note remote-note', text: 'A presenter remote works as a keyboard. Most remotes send Page Down and Page Up for their arrows, and F5, then Esc, for their start button. To use another button, choose Add key and press it.' });
    if (serverAvailable() && !this._embedded) {
      note.append(' ', el('a', { href: '/remote.html', target: '_blank', rel: 'noopener', text: 'Test your remote' }), ' to see what each button sends.');
    }
    return note;
  }

  private _renderBindings(): void {
    const rows = ACTION_GROUPS.flatMap(([group, heading]) => [
      el('div', { class: 'binding-group', text: heading }),
      ...ACTIONS.filter((action) => action.group === group).map((action) => this._bindingRow(action)),
    ]);
    this._bindingsTable.replaceChildren(...rows);
  }

  private _bindingRow(action: ActionInfo): HTMLElement {
    const chips = this._settings.bindings[action.name].map((combo) => {
      const chip = el('button', { class: 'chip', title: `Remove ${describeCombo(combo)}`, text: describeCombo(combo) });
      chip.addEventListener('click', () => {
        this._settings.bindings[action.name] = this._settings.bindings[action.name].filter((item) => item !== combo);
        saveSettings(this._settings);
        this._renderShortcuts();
        this._renderBindings();
      });
      return chip;
    });
    const add = el('button', { class: 'add', text: this._capturing === action.name ? 'Press keys…' : 'Add key' });
    add.addEventListener('click', () => {
      this._capturing = this._capturing === action.name ? null : action.name;
      this._renderBindings();
    });
    return el('div', { class: `binding${this._capturing === action.name ? ' capturing' : ''}` },
      el('span', { class: 'action', text: action.label }),
      el('span', { class: 'keys' }, ...chips),
      add,
    );
  }

  // ---------------------------------------------------------------------
  // Ink: pen and highlighter strokes on the slide or the whiteboard
  // ---------------------------------------------------------------------

  private _viewportPixels(): { width: number; height: number } {
    const aspect = this._deck.viewport.width / this._deck.viewport.height;
    return { width: Math.round(1000 * aspect), height: 1000 };
  }

  private _highlightGeometry() {
    const bounds = this.stageHost.getBoundingClientRect();
    const { width, height } = this._viewportPixels();
    return { bounds, width, height, scale: Math.min(bounds.width / width, bounds.height / height) || 1 };
  }

  private _layoutHighlights(): void {
    const { width, height, scale } = this._highlightGeometry();
    for (const svg of [this._highlights, this._board]) {
      svg.setAttribute('viewBox', `${-width / 2} ${-height / 2} ${width} ${height}`);
      svg.style.width = `${width * scale}px`;
      svg.style.height = `${height * scale}px`;
    }
    this._layoutBoardGrid();
  }

  /** The dotted grid of the whiteboard scrolls with its content. */
  private _layoutBoardGrid(): void {
    const { scale } = this._highlightGeometry();
    const cell = 50 * scale;
    this._boardLayer.style.backgroundSize = `${cell}px ${cell}px`;
    this._boardLayer.style.backgroundPosition =
      `calc(50% - ${(this._boardPan.x * scale) % cell}px) calc(50% - ${(this._boardPan.y * scale) % cell}px)`;
  }

  /** Surface coordinates of a page point: slide units around the stage center, plus the whiteboard's pan. */
  private _surfacePoint(clientX: number, clientY: number, surface: InkSurfaceName): { x: number; y: number } {
    const { bounds, scale } = this._highlightGeometry();
    const x = (clientX - bounds.left - bounds.width / 2) / scale;
    const y = (clientY - bounds.top - bounds.height / 2) / scale;
    return surface === 'board' ? { x: x + this._boardPan.x, y: y + this._boardPan.y } : { x, y };
  }

  private _activeSurface(): InkSurfaceName {
    return this._boardOn ? 'board' : 'slide';
  }

  private _surface(name: InkSurfaceName): InkSurface {
    return name === 'board' ? this._boardInk : this._slideInk;
  }

  /** The pointer action selected by the modifier keys currently held. */
  private _activeTool(): PointerAction | null {
    // While a recording plays, the pointer has no tool: no tap advances, nothing draws, no spotlight but the recorded one.
    if (this._playback) return null;
    return pointerActionFor(this._settings, this._modifiers);
  }

  /** The pointer action a press of the mouse selects: its button counts as well as the keys held. */
  private _pressedTool(event: MouseEvent): PointerAction | null {
    if (this._playback) return null;
    const gesture = gestureOf(event);
    const tool = gesture === null ? null : pointerActionFor(this._settings, gesture);
    // On a Mac, Control with the main button is a right click to some browsers: the tool held with Control takes it.
    if (tool === null && event.ctrlKey && event.button === 2 && IS_MAC) return pointerActionFor(this._settings, modifierCombo(event));
    return tool;
  }

  private _drawingTool(pointerType?: string): InkTool | null {
    if (!this._features.has('pen')) return null;
    const tool = this._activeTool();
    return tool === 'pen' ? (this._penReady(pointerType) ? 'pen' : null) : tool === 'pointer' ? 'highlighter' : null;
  }

  /**
   * Whether the pen gesture draws: while drawing is on (D, which the whiteboard turns on), and
   * always for a stylus, which is held to draw. The mouse otherwise only clicks.
   */
  private _penReady(pointerType?: string): boolean {
    return this._drawingOn || pointerType === 'pen';
  }

  /**
   * Turn drawing on or off: while on, a plain drag draws, the pointer is a pencil in the pen's
   * color, and links and live pages under it are inert, so that a stroke can cross them.
   */
  toggleDrawing(on = !this._drawingOn): void {
    if (this._playback || on === this._drawingOn) return;
    // The whiteboard is there to be drawn on: drawing stays on for as long as it is shown.
    if (!on && this._boardOn) {
      this.notice('Drawing stays on while the whiteboard is open. Press W to close it');
      return;
    }
    this._drawingOn = on;
    if (!on) this._finishStroke();
    this._penColor.setActive(on);
    this.stageHost.classList.toggle('drawing-on', on);
    if (on) this.stageHost.classList.remove('over-link');
    this._updatePenCursor();
    this._updateSpotlight();
    this._renderState();
  }

  /**
   * Pick the pen color of the footer's swatch `index`, numbered from 1 as the keys 1 to 5 pick
   * them, not from 0: 1 Default (the deck's text color), 2 red, 3 blue, 4 green, 5 yellow. A color
   * turns drawing on in that color, and the color in use turns drawing off again; another number
   * does nothing.
   */
  pickPenColor(index: number): void {
    const entry = PEN_COLORS[index - 1];
    if (entry) this._pickColor(entry[0]);
  }

  /** A click on a swatch: the color in use while drawing is on toggles drawing off; any other turns it on in that color. */
  private _pickColor(value: string): void {
    if (this._playback) return;
    if (this._drawingOn && value === this._penColor.value) {
      this.toggleDrawing(false);
      return;
    }
    this._finishStroke();
    this._penColor.select(value);
    this._updatePenCursor();
    this.toggleDrawing(true);
  }

  /**
   * The pointer over the stage while drawing is on: a pencil in the pen's color, its tip at the
   * top left as the hot spot and its body running to the south east, edged in white and dark so
   * that it shows on any ground.
   */
  private _updatePenCursor(): void {
    const color = this._penColor.value === 'foreground' ? this._deck.foreground : this._penColor.value;
    const body = 'M4.4 15.3 16.9 2.9l4.2 4.2L8.7 19.6Z';
    const tip = 'M3 21l1.4-5.7 4.3 4.3Z';
    // Drawn with the tip at the bottom left, then flipped so that it points down.
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><g stroke-linejoin="round" transform="matrix(1 0 0 -1 0 24)">`
      + `<path d="${body}" fill="${color}" stroke="#fff" stroke-width="3" paint-order="stroke"/>`
      + `<path d="${tip}" fill="#f3e3c3" stroke="#fff" stroke-width="3" paint-order="stroke"/>`
      + `<path d="${body}" fill="none" stroke="#000" stroke-opacity=".7"/><path d="${tip}" fill="none" stroke="#000" stroke-opacity=".7"/>`
      + `<path d="M13.4 6.4l4.2 4.2" fill="none" stroke="#000" stroke-opacity=".35"/><path d="M3 21l.5-2 1.5 1.5Z" fill="#333"/></g></svg>`;
    this.stageHost.style.setProperty('--pen-cursor', `url("data:image/svg+xml,${encodeURIComponent(svg)}") 3 3, crosshair`);
  }

  /** Switch the tool shown by the pointer gesture between the spotlight and the laser. */
  togglePointerMode(): void {
    this._settings.pointerMode = this._settings.pointerMode === 'laser' ? 'spotlight' : 'laser';
    saveSettings(this._settings);
    this._syncSettingsForm();
    this._updateSpotlight();
    this.notice(this._settings.pointerMode === 'laser' ? 'Laser pointer' : 'Spotlight');
  }

  private _sample(event: { clientX: number; clientY: number; pressure?: number; pointerType?: string }, surface: InkSurfaceName): InkSample {
    const { x, y } = this._surfacePoint(event.clientX, event.clientY, surface);
    const p = event.pointerType === 'pen' && event.pressure ? event.pressure : 0.5;
    return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, p: Math.round(p * 1000) / 1000 };
  }

  private _beginStroke(event: PointerEvent, tool: InkTool): void {
    this._finishStroke();
    const surface = this._activeSurface();
    const { scale } = this._highlightGeometry();
    // A laser's marks are half as wide as its dot (a third of the radius, player.css), so that they follow its size and leave what they underline readable.
    const highlighterWidth = this._settings.pointerMode === 'laser' ? this._radius / 3 / 2 : 2 * this._radius;
    const stroke: InkStroke = {
      id: newStrokeId(this._pad?.id ?? 'local'),
      tool,
      // The pointer gesture's marks take the color of its tool: the laser's red, or the highlighter's yellow with the spotlight.
      color: tool === 'pen' ? (this._penColor.value === 'foreground' ? this._deck.foreground : this._penColor.value) : this._settings.pointerMode === 'laser' ? LASER_MARK_COLOR : HIGHLIGHTER_COLOR,
      size: (tool === 'pen' ? this._settings.tipSize : highlighterWidth) / scale,
      pressure: event.pointerType === 'pen' && event.pressure > 0,
      samples: [this._sample(event, surface)],
      // The pointer gesture's marks fade a while after it is released, unless the settings keep them.
      ...(tool === 'highlighter' && this._settings.markFade !== null ? { transient: true } : {}),
    };
    this._surface(surface).begin(stroke);
    if (stroke.transient) this._marks.push({ surface, id: stroke.id });
    this._live = { id: stroke.id, tool, surface, pointerId: event.pointerId, pending: [], frame: null, pressure: stroke.pressure, announce: false };
    try {
      this.stageHost.setPointerCapture(event.pointerId);
    } catch {
      /* capture unavailable */
    }
    this.stageHost.classList.add('stroking');
    this._broadcast({ type: 'ink', surface, op: 'begin', stroke });
    this._note({ type: 'ink', surface, op: { op: 'begin', stroke: { ...stroke, samples: [...stroke.samples] } } });
  }

  /** Add the samples of a move event (every coalesced one) to the live stroke. */
  private _extendStroke(event: PointerEvent): void {
    const live = this._live;
    if (!live || event.pointerId !== live.pointerId) return;
    const events = event.getCoalescedEvents?.() ?? [];
    const source = events.length ? events : [event];
    const samples = source.map((sample) => this._sample(sample, live.surface));
    const surface = this._surface(live.surface);
    surface.extend(live.id, samples);
    if (!live.pressure && source.some((sample) => sample.pointerType === 'pen' && sample.pressure > 0)) {
      live.pressure = true;
      live.announce = true;
      surface.setPressure(live.id, true);
    }
    if (this._recorder) this._note({ type: 'ink', surface: live.surface, op: { op: 'extend', id: live.id, samples, ...(live.pressure ? { pressure: true as const } : {}) } });
    // Draw at once rather than at the next frame, with the browser's prediction of where the pen goes.
    const predicted = (event.getPredictedEvents?.() ?? []).slice(0, 4).map((sample) => this._sample(sample, live.surface));
    surface.drawLive(live.id, predicted);
    if (!this._pad) return;
    live.pending.push(...samples);
    if (live.frame === null) {
      live.frame = requestAnimationFrame(() => {
        live.frame = null;
        this._flushPending(live);
      });
    }
  }

  /** Send the samples gathered since the last frame to the other device. */
  private _flushPending(live: NonNullable<PlayerUI['_live']>): void {
    if (live.pending.length === 0 && !live.announce) return;
    this._broadcast({ type: 'ink', surface: live.surface, op: 'extend', id: live.id, samples: live.pending, ...(live.announce ? { pressure: true as const } : {}) });
    live.pending = [];
    live.announce = false;
  }

  private _finishStroke(): void {
    const live = this._live;
    if (!live) return;
    this._live = null;
    if (live.frame !== null) cancelAnimationFrame(live.frame);
    this._flushPending(live);
    this._surface(live.surface).end(live.id);
    this._broadcast({ type: 'ink', surface: live.surface, op: 'end', id: live.id });
    this._note({ type: 'ink', surface: live.surface, op: { op: 'end', id: live.id } });
    try {
      this.stageHost.releasePointerCapture(live.pointerId);
    } catch {
      /* not captured */
    }
    this.stageHost.classList.remove('stroking');
  }

  /** Remove the dots left by the taps of a click or double-click that followed a link. */
  dropTaps(count = 2): void {
    this._finishStroke();
    const surface = this._activeSurface();
    const dropped = this._surface(surface).dropRecentTaps(count, 1500);
    for (let n = 0; n < dropped; n++) {
      this._broadcast({ type: 'ink', surface, op: 'undo' });
      this._note({ type: 'ink', surface, op: { op: 'undo' } });
    }
  }

  // ---------------------------------------------------------------------
  // Whiteboard panning: arrows glide by a quarter of the view, wheel and two fingers scroll directly
  // ---------------------------------------------------------------------

  /** Scroll the whiteboard by a fraction of its viewport; dy > 0 moves the view up. */
  private _panBoardBy(dx: number, dy: number): void {
    const { width, height } = this._viewportPixels();
    this._setBoardPan(this._boardTarget.x + dx * width * BOARD_STEP, this._boardTarget.y - dy * height * BOARD_STEP, true);
    this._broadcast({ type: 'board', on: this._boardOn, pan: { ...this._boardTarget } });
  }

  /** Move the whiteboard viewport to (x, y), at once or gliding there. */
  private _setBoardPan(x: number, y: number, animate: boolean): void {
    if (x !== this._boardTarget.x || y !== this._boardTarget.y) this._note({ type: 'pan', x, y });
    this._boardTarget = { x, y };
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A hidden page gets no animation frames, so a paired device in the background jumps instead.
    if (!animate || reduced || document.hidden) {
      if (this._boardFrame !== null) {
        cancelAnimationFrame(this._boardFrame);
        this._boardFrame = null;
      }
      this._applyBoardPan(x, y);
      return;
    }
    if (this._boardFrame !== null) return;
    const step = () => {
      const dx = this._boardTarget.x - this._boardPan.x;
      const dy = this._boardTarget.y - this._boardPan.y;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
        this._boardFrame = null;
        this._applyBoardPan(this._boardTarget.x, this._boardTarget.y);
        return;
      }
      this._applyBoardPan(this._boardPan.x + dx * 0.2, this._boardPan.y + dy * 0.2);
      this._boardFrame = requestAnimationFrame(step);
    };
    this._boardFrame = requestAnimationFrame(step);
  }

  private _applyBoardPan(x: number, y: number): void {
    this._boardPan = { x, y };
    this._boardInk.setPan(x, y);
    this._layoutBoardGrid();
  }

  private _boardSyncFrame: number | null = null;

  /** Tell the other device where the whiteboard is, at most once per frame. */
  private _queueBoardBroadcast(): void {
    if (!this._pad || this._boardSyncFrame !== null) return;
    this._boardSyncFrame = requestAnimationFrame(() => {
      this._boardSyncFrame = null;
      this._broadcast({ type: 'board', on: this._boardOn, pan: { ...this._boardTarget } });
    });
  }

  private _setBoardShown(on: boolean): void {
    this._finishStroke();
    const changed = on !== this._boardOn;
    if (changed) this._note({ type: 'board', on });
    this._boardOn = on;
    this._boardLayer.hidden = !on;
    this.stageHost.classList.toggle('board-on', on);
    this._boardButton.setAttribute('aria-pressed', String(on));
    // The whiteboard is there to be drawn on: it turns drawing on, and leaves it as it was before.
    if (changed && on) {
      this._drawingBeforeBoard = this._drawingOn;
      this.toggleDrawing(true);
    } else if (changed) {
      this.toggleDrawing(this._drawingBeforeBoard);
    }
    this._renderState();
    this._updateSpotlight();
  }

  /**
   * A fingertip rubbed over a stroke erases it. Not while a pen is at work or was just seen
   * (that finger is a resting palm), and not for a wide contact, which is a palm as well.
   */
  private _fingerErase(event: PointerEvent): void {
    // Safari reports a fingertip as 40 to 60 px across, a palm as well over 100; a hovering pen does not count as working.
    if (this._touches.size !== 1 || this._live || performance.now() - this._penSeen < 300) return;
    if (event.width > 90 || event.height > 90) return;
    const surface = this._activeSurface();
    const { scale } = this._highlightGeometry();
    const point = this._surfacePoint(event.clientX, event.clientY, surface);
    const id = this._surface(surface).strokeAt(point.x, point.y, ERASE_REACH_PX / scale);
    if (!id) return;
    this._surface(surface).erase(id);
    this._broadcast({ type: 'ink', surface, op: 'erase', id });
    this._note({ type: 'ink', surface, op: { op: 'erase', id } });
  }

  /** Two fingers on a touch screen scroll the whiteboard; a single finger never draws, it erases. */
  private _touchMove(event: PointerEvent): void {
    const previous = this._touches.get(event.pointerId);
    if (!previous) return;
    this._touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this._playback) return;
    if (this._touches.size === 1) {
      this._fingerErase(event);
      return;
    }
    if (!this._boardOn || this._touches.size < 2) return;
    const { scale } = this._highlightGeometry();
    const share = this._touches.size;
    this._setBoardPan(
      this._boardTarget.x - (event.clientX - previous.x) / scale / share,
      this._boardTarget.y - (event.clientY - previous.y) / scale / share,
      false,
    );
    this._queueBoardBroadcast();
  }

  // ---------------------------------------------------------------------
  // Spotlight or laser
  // ---------------------------------------------------------------------

  private _updateSpotlight(): void {
    const stage = this.stageHost;
    const tool = this._activeTool();
    // A recording being played shows its own pointer, where the presenter had it.
    const replayed = this._playbackPointer;
    if (replayed) {
      const { bounds, scale } = this._highlightGeometry();
      this._spotlight.style.setProperty('--spot-x', `${bounds.width / 2 + replayed.x * scale}px`);
      this._spotlight.style.setProperty('--spot-y', `${bounds.height / 2 + replayed.y * scale}px`);
      this._spotlight.style.setProperty('--spot-radius', `${Math.max(8, replayed.r * scale)}px`);
      stage.classList.toggle('laser-mode', replayed.mode === 'laser');
      stage.classList.add('spotlight-active');
      stage.classList.remove('sketch-active', 'tool-held');
      this._playbackPointerMode = replayed.mode;
      return;
    }
    if (this._playback) {
      // The recorded pointer went: it fades out as it looked (a laser stays a laser), not as the viewer's own setting would show it.
      if (this._playbackPointerMode) stage.classList.toggle('laser-mode', this._playbackPointerMode === 'laser');
      stage.classList.remove('spotlight-active', 'sketch-active', 'tool-held');
      return;
    }
    if (this._pointer) {
      const bounds = stage.getBoundingClientRect();
      this._spotlight.style.setProperty('--spot-x', `${this._pointer.x - bounds.left}px`);
      this._spotlight.style.setProperty('--spot-y', `${this._pointer.y - bounds.top}px`);
    }
    this._radius = Math.max(24, Math.min(this._radius, Math.max(stage.clientWidth, stage.clientHeight, 24)));
    this._spotlight.style.setProperty('--spot-radius', `${this._radius}px`);
    stage.classList.toggle('laser-mode', this._settings.pointerMode === 'laser');
    const shown = tool === 'pointer' && this._pointer !== null;
    stage.classList.toggle('spotlight-active', shown);
    this._markPointer(shown);
    stage.classList.toggle('sketch-active', tool === 'pen' && this._pointer !== null && this._penReady());
    // Links and live pages give way to a tool selected with a held key, never to a plain gesture.
    stage.classList.toggle('tool-held', tool !== null && this._modifiers !== '' && this._pointer !== null);
    this._showMeasure(tool === 'measure' ? this._pointer : null);
    this._syncMarks();
  }

  /**
   * The marks of the pointer gesture stay while it is held, however many are drawn, and fade
   * together once it has been released for the time the settings give; holding it again before
   * then keeps them, with the new ones.
   */
  private _syncMarks(): void {
    if (!this._marks.length) return;
    const fade = this._settings.markFade;
    const held = fade !== null && (this._activeTool() === 'pointer' || this._live?.tool === 'highlighter');
    if (fade === null || held) {
      if (this._markTimer !== null) clearTimeout(this._markTimer);
      this._markTimer = null;
      // Marks the settings now keep become strokes like any other.
      if (fade === null) this._marks = [];
      return;
    }
    this._markTimer ??= setTimeout(() => {
      this._markTimer = null;
      this._fadeMarks();
    }, fade * 1000);
  }

  /** Fade the marks out, here and on the tablet, and take them out of the history. */
  private _fadeMarks(): void {
    const marks = this._marks;
    this._marks = [];
    for (const surface of ['slide', 'board'] as const) {
      const ids = marks.filter((mark) => mark.surface === surface).map((mark) => mark.id);
      const gone = ids.length ? this._surface(surface).expire(ids, MARK_FADE_MS) : [];
      if (!gone.length) continue;
      this._broadcast({ type: 'ink', surface, op: 'expire', ids: gone });
      this._note({ type: 'ink', surface, op: { op: 'expire', ids: gone } });
    }
  }

  /** A page point in the coordinates of the slide the camera is on, and that slide's name; null without a deck. */
  private _slidePoint(clientX: number, clientY: number): { point: MeasuredPoint; slide: string } | null {
    const stage = this._stage;
    const ctx = stage?.presenter?.cameraFocus().ctx;
    if (!stage || !ctx) return null;
    const bounds = this.stageHost.getBoundingClientRect();
    const world = stage.pixelToWorld(clientX - bounds.left, clientY - bounds.top);
    const [x, y] = ctx.toLocal([world.x, world.y, 0]);
    const spec = (ctx.slide as { spec?: { id?: string } }).spec;
    // A deck's coordinates start at the slide's top-left corner, y downward; code keeps manim-web's.
    const slide = ctx.slide;
    const point = slide.cornerCoordinates
      ? { x: x + slide.width / 2, y: slide.height / 2 - y, clientX, clientY }
      : { x, y, clientX, clientY, up: true };
    return { point, slide: spec?.id ? `#${spec.id}` : slide.name };
  }

  /** The measure's label at the pointer, or none. */
  private _showMeasure(at: { x: number; y: number } | null): void {
    const found = at ? this._slidePoint(at.x, at.y) : null;
    this.stageHost.classList.toggle('measuring', found !== null);
    if (found) this._measure.show(found.point, found.slide);
    else this._measure.hide();
  }

  private _releaseSpotlight(): void {
    this._modifiers = '';
    this._finishStroke();
    this._updateSpotlight();
  }

  private _installPointerTools(): void {
    const stage = this.stageHost;
    const modifierKeys = ['Shift', 'Control', 'Alt', 'Meta'];
    // Clicks on links, live pages and controls inside the stage are theirs, not the pen's.
    const interactive = (event: Event) => Boolean((event.target as Element | null)?.closest?.('a, iframe, button, select, input'));
    // Cancelling touch events on the stage (not on links, pages or controls) ends Safari's gesture
    // arbitration at once: with a palm resting, a pencil coming down otherwise looks like a pinch
    // and its first events are held back, which loses the start of quick strokes.
    for (const type of ['touchstart', 'touchmove', 'touchend'] as const) {
      stage.addEventListener(type, (event) => { if (!interactive(event)) event.preventDefault(); }, { passive: false });
    }
    // Raw updates reach the page before the frame is painted, which is what makes a pen feel immediate.
    const raw = 'onpointerrawupdate' in stage;
    if (raw) {
      stage.addEventListener('pointerrawupdate' as 'pointermove', (event: PointerEvent) => {
        if (event.pointerType !== 'touch' && event.buttons & 1) this._extendStroke(event);
      });
    }
    stage.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') {
        this._touchMove(event);
        return;
      }
      if (event.pointerType === 'pen' && event.buttons & 1) this._penSeen = performance.now();
      this._pointer = { x: event.clientX, y: event.clientY };
      this._modifiers = modifierCombo(event);
      if (this._live) {
        if (!(event.buttons & 1)) this._finishStroke();
        else if (!raw) this._extendStroke(event);
      }
      this._updateSpotlight();
    });
    stage.addEventListener('pointerdown', (event) => {
      // A pointer on the slides brings the keys to the deck; drawing cancels the browser's own focus change.
      if (this._embedded && !interactive(event)) stage.focus({ preventScroll: true });
      if (event.pointerType === 'touch') {
        this._touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (!interactive(event) && !this._playback) this._fingerErase(event);
        return;
      }
      if (event.pointerType === 'pen') this._penSeen = performance.now();
      if (interactive(event)) return;
      const tool = this._pressedTool(event);
      if (event.button !== 0 && tool === null) return;
      this._modifiers = modifierCombo(event);
      this._pointer = { x: event.clientX, y: event.clientY };
      // Another button's press goes on as a mouse event, cancelled below.
      if (tool === 'advance') {
        if (event.button === 0) event.preventDefault();
        void this._player?.next();
        return;
      }
      if (tool === 'measure') {
        event.preventDefault();
        const found = this._slidePoint(event.clientX, event.clientY);
        if (found) this._measure.begin(found.point);
        this._updateSpotlight();
        return;
      }
      if (tool === 'edit') {
        if (event.button === 0) event.preventDefault();
        const at = { x: event.clientX, y: event.clientY };
        if (this._editSource) this._whenModifiersReleased(() => this._editSource?.(at));
        else this.notice('To open source lines in your editor, open the deck in the desktop app');
        return;
      }
      const drawing = this._drawingTool(event.pointerType);
      if (drawing) {
        event.preventDefault();
        this._beginStroke(event, drawing);
      }
      this._updateSpotlight();
    });
    const release = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        this._touches.delete(event.pointerId);
        return;
      }
      if (event.pointerType === 'pen') this._penSeen = performance.now();
      if (this._live && this._live.pointerId === event.pointerId) this._finishStroke();
      this._measure.end();
    };
    document.addEventListener('pointerup', release, { signal: this._abort.signal });
    stage.addEventListener('pointercancel', release);
    // A button bound to a tool must not also scroll or paste (the middle one) as the browser would have it.
    stage.addEventListener('mousedown', (event) => {
      if (event.button !== 0 && !interactive(event) && this._pressedTool(event) !== null) event.preventDefault();
    });
    stage.addEventListener('contextmenu', (event) => {
      // Control + click is a context menu on macOS; keep it for the tools bound to Control.
      if (event.ctrlKey && pointerActionFor(this._settings, modifierCombo(event)) !== null) event.preventDefault();
      else if (event.button === 2 && !interactive(event) && this._pressedTool(event) !== null) event.preventDefault();
    });
    stage.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'touch') return;
      this._pointer = null;
      this._updateSpotlight();
    });
    const signal = this._abort.signal;
    this._keys.addEventListener('keydown', ((event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (!modifierKeys.includes(event.key) || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName) || target.isContentEditable) return;
      this._modifiers = modifierCombo(event);
      if (this._live && this._live.tool !== this._drawingTool()) this._finishStroke();
      this._updateSpotlight();
    }) as EventListener, { signal });
    this._keys.addEventListener('keyup', ((event: KeyboardEvent) => {
      if (!modifierKeys.includes(event.key)) return;
      this._modifiers = modifierCombo(event);
      if (this._live && this._live.tool !== this._drawingTool()) this._finishStroke();
      this._updateSpotlight();
    }) as EventListener, { signal });
    stage.addEventListener('wheel', (event) => {
      if (this._playback) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
      if (this._boardOn && this._activeTool() !== 'pointer') {
        event.preventDefault();
        const { scale } = this._highlightGeometry();
        this._setBoardPan(this._boardTarget.x + (event.deltaX * unit) / scale, this._boardTarget.y + (event.deltaY * unit) / scale, false);
        this._queueBoardBroadcast();
        return;
      }
      if (this._activeTool() !== 'pointer' || this._pointer === null) return;
      event.preventDefault();
      const delta = Math.max(-1000, Math.min(1000, (event.deltaY || event.deltaX) * unit));
      this._radius *= Math.exp(-delta * 0.002);
      this._updateSpotlight();
    }, { passive: false });
    window.addEventListener('blur', () => this._releaseSpotlight(), { signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this._releaseSpotlight(); }, { signal });
  }

  // ---------------------------------------------------------------------
  // The companion tablet
  // ---------------------------------------------------------------------

  /** Join a pairing room: this page drives the stop and sends pictures; both devices draw. */
  connectPad(link: PadLink): void {
    this._pad = link;
    link.on((message, from) => this._onPadMessage(message, from));
    link.send({ type: 'hello', role: 'presenter' });
    this._syncSettingsForm();
    // A tablet plugged in by cable is offered pairing: the server tells when the cable changes.
    onCableChange((state) => this._cableChanged(state));
    // A tablet gone without a goodbye (its cable pulled out, its network lost) is forgotten once silent.
    const forget = window.setInterval(() => this._forgetSilentPads(), PAD_ALIVE_MS);
    this._abort.signal.addEventListener('abort', () => window.clearInterval(forget));
    void fetchPairingInfo().then((info) => {
      if (info?.cable) this._cableChanged(info.cable);
    });
  }

  private _cableChanged(state: CableState): void {
    this._cable = state;
    this._renderCableOffer();
  }

  /** The links on the cable of a plugged-in device: a wire with a network, or a network this computer shares while one is plugged in. */
  private _cableLinks(): PairingLink[] {
    const plugged = this._cable.devices.length > 0;
    return this._cable.links.filter((link) => link.kind === 'cable' || (link.kind === 'shared' && plugged));
  }

  /**
   * The offer on the deck to pair a tablet plugged in by cable, while no tablet is connected:
   * the pairing code for the cable's address, or, when the cable carries no network yet, how to
   * give it one (Internet Sharing to the tablet's USB). Answered or dismissed, it waits for the
   * cable to change.
   */
  private _renderCableOffer(): void {
    const device = this._cable.devices[0] ?? null;
    const links = this._cableLinks();
    const key = JSON.stringify([links.map((link) => link.address), device, this._cable.unshared ?? []]);
    if (!links.length && !device) this._cableAnswered = '';
    const tabletIn = [...this._pads.values()].some((entry) => entry.admitted);
    if ((!links.length && !device) || tabletIn || key === this._cableAnswered || !this._features.has('pen')) {
      this._cableOffer.hidden = true;
      this._cableOffer.replaceChildren();
      return;
    }
    const name = device ?? 'A tablet';
    const show = el('button', { class: 'primary', text: 'Show the code' });
    show.addEventListener('click', () => {
      this._cableAnswered = key;
      this._renderCableOffer();
      this.openSettings('tablet');
      void this._showPairing(links[0]?.address);
    });
    const dismiss = el('button', { class: 'dismiss', text: '×', 'aria-label': 'Not now' });
    dismiss.addEventListener('click', () => {
      this._cableAnswered = key;
      this._renderCableOffer();
    });
    const unshared = (this._cable.unshared ?? []).length > 0;
    const text = unshared
      ? `${name} is plugged in, but Internet Sharing isn’t working over the cable. In System Settings ▸ General ▸ Sharing, turn Internet Sharing off and on again. Then open the new address on the tablet.`
      : links.length
        ? `${name} is connected by cable. Pair it to draw on the deck?`
        : `${name} is plugged in. To pair over the cable, turn on Internet Sharing for ${device} USB in System Settings ▸ General ▸ Sharing. You can also pair over Wi-Fi.`;
    this._cableOffer.replaceChildren(el('span', { text }), show, dismiss);
    this._cableOffer.hidden = false;
  }

  private _broadcast(message: PadMessage): void {
    this._pad?.send(message);
  }

  private _sendState(): void {
    if (!this._pad || !this._player) return;
    this._pad.send({
      type: 'state',
      clip: this._player.index,
      board: this._boardOn,
      pan: { ...this._boardTarget },
      aspect: this._deck.viewport.width / this._deck.viewport.height,
      background: this._deck.background,
      foreground: this._deck.foreground,
      notes: this._settings.pads.notes ? this._notesHtml(this._player.clips[this._player.index]?.notes ?? '') : '',
    });
  }

  private _notesMarkdown: MarkdownIt | null = null;

  /** The presenter's notes of a stop, Markdown rendered for the tablet; formulas stay as written. */
  private _notesHtml(markdown: string): string {
    if (!markdown.trim()) return '';
    this._notesMarkdown ??= new MarkdownIt('commonmark', { html: false, linkify: false });
    return this._notesMarkdown.render(markdown);
  }

  /** Forget the tablet pages not heard from for a while: they went away without saying goodbye. */
  private _forgetSilentPads(): void {
    const limit = Date.now() - PAD_GONE_MS;
    let gone = false;
    for (const [from, entry] of this._pads) {
      if ((entry.seen ?? 0) >= limit) continue;
      this._pads.delete(from);
      gone = true;
    }
    if (!gone) return;
    this._renderPadRequest();
    this._syncSettingsForm();
  }

  private _onPadMessage(message: PadMessage, from: string): void {
    const known = this._pads.get(from);
    if (known) known.seen = Date.now();
    // A tablet forgotten while it was still there (silent for a while: a network that stalled) is
    // asked to say hello again, which lets it back in for this session; at most every few seconds.
    // Only tablets say they are alive or hover; another page presenting in this browser draws too.
    else if (message.type === 'alive' || message.type === 'hover') this._askHello(from);
    switch (message.type) {
      case 'hello':
        if (message.role === 'pad') this._onPadHello(from, message.device ?? null, message.code);
        break;
      case 'bye':
        this._pads.delete(from);
        this._renderPadRequest();
        this._syncSettingsForm();
        break;
      // The tablet's strokes and board stay out of a recording being played, like the viewer's own;
      // a tablet not admitted yet is heard but not followed.
      case 'board':
        if (!this._playback && this._padAdmitted(from)) this._applyBoard(message.on, message.pan);
        break;
      case 'ink':
        if (!this._playback && this._padAdmitted(from)) {
          this._applyInk(message.surface, message);
          // A tap of the pencil on what opens a popup opens or closes it, and leaves no dot.
          const tap = this._padTap(message);
          if (tap && this.onPadTap?.(tap.x, tap.y)) {
            this._applyInk('slide', { op: 'erase', id: tap.id });
            this._broadcast({ type: 'ink', surface: 'slide', op: 'erase', id: tap.id });
          }
        }
        break;
      case 'hover':
        if (this._padAdmitted(from)) this._showRemoteCursor(message);
        break;
      case 'state':
      case 'frame':
      case 'admit':
      case 'alive':
        break;
    }
  }

  /** The tablet's strokes on the slide, to tell a tap (which opens or closes a popup) from a drawing. */
  private readonly _padTaps = new PadTaps(PAD_TAP_REACH, PAD_TAP_MS);

  /** A tap of the tablet on the slide (not the whiteboard): its point on the page and the stroke's id. */
  private _padTap(message: { surface: InkSurfaceName } & InkOp): { x: number; y: number; id: string } | null {
    if (message.surface !== 'slide' || this._boardOn) return null;
    const tap = this._padTaps.follow(message, performance.now());
    if (!tap) return null;
    const { bounds, scale } = this._highlightGeometry();
    return { x: bounds.left + bounds.width / 2 + tap.x * scale, y: bounds.top + bounds.height / 2 + tap.y * scale, id: tap.id };
  }

  /** When each unknown tablet page was last asked to say hello. */
  private readonly _helloAsked = new Map<string, number>();

  private _askHello(from: string): void {
    const now = Date.now();
    if (now - (this._helloAsked.get(from) ?? 0) < PAD_ALIVE_MS) return;
    this._helloAsked.set(from, now);
    this._pad?.send({ type: 'hello', role: 'presenter' });
  }

  private _padAdmitted(from: string): boolean {
    return this._pads.get(from)?.admitted ?? false;
  }

  private _admittedPads(): number {
    let count = 0;
    for (const entry of this._pads.values()) if (entry.admitted) count += 1;
    return count;
  }

  private _isTrusted(device: PadDevice | null): boolean {
    return Boolean(device) && this._settings.pads.trusted.some((known) => known.id === device!.id);
  }

  /**
   * A tablet announces itself: it is admitted when this browser trusts it or when it opened the
   * pad page with this tab's pairing code; otherwise it waits for the presenter to allow it, once
   * or for good, from a prompt on the deck or the settings.
   */
  private _onPadHello(from: string, device: PadDevice | null, code: string | undefined): void {
    const entry = this._pads.get(from) ?? { device, admitted: false, ignored: false };
    entry.device = device;
    entry.seen = Date.now();
    // The same tablet's earlier page (before a reload, or a lost connection) is gone.
    if (device) for (const [other, known] of this._pads) if (other !== from && known.device?.id === device.id) this._pads.delete(other);
    this._pads.set(from, entry);
    const trusted = this._isTrusted(device);
    const comingBack = Boolean(device) && this._sessionPads.has(device!.id);
    if (entry.admitted || trusted || comingBack || (Boolean(code) && code === padCode())) {
      this._admitPad(from, trusted);
      return;
    }
    if (device) this._pad?.send({ type: 'admit', to: device.id, ok: false });
    this._renderPadRequest();
    this._syncSettingsForm();
  }

  private _admitPad(from: string, trusted: boolean): void {
    const entry = this._pads.get(from);
    if (!entry) return;
    entry.admitted = true;
    if (entry.device) this._sessionPads.add(entry.device.id);
    if (entry.device) this._pad?.send({ type: 'admit', to: entry.device.id, ok: true, trusted });
    this.notice(`${entry.device?.name ?? 'Tablet'} connected`);
    this._sendState();
    this._pad?.send({ type: 'ink', surface: 'slide', op: 'replace', strokes: this._slideInk.strokes });
    this._pad?.send({ type: 'ink', surface: 'board', op: 'replace', strokes: this._boardInk.strokes });
    this._sendFrame();
    this._renderPadRequest();
    this._syncSettingsForm();
  }

  /** Allow a tablet for good: it then opens the pad page without the code, in every deck of this browser. */
  private _trustPad(device: PadDevice): void {
    if (!this._isTrusted(device)) this._settings.pads.trusted.push({ id: device.id, name: device.name, since: new Date().toISOString() });
    saveSettings(this._settings);
    for (const entry of this._pads.values()) if (entry.device?.id === device.id && entry.admitted) this._pad?.send({ type: 'admit', to: device.id, ok: true, trusted: true });
    this._syncSettingsForm();
  }

  /** Forget a tablet: it is out at once, and asks again next time. */
  private _forgetPad(id: string): void {
    this._settings.pads.trusted = this._settings.pads.trusted.filter((known) => known.id !== id);
    saveSettings(this._settings);
    for (const entry of this._pads.values()) {
      if (entry.device?.id !== id) continue;
      entry.admitted = false;
      entry.ignored = true;
      this._pad?.send({ type: 'admit', to: id, ok: false });
    }
    this._syncSettingsForm();
  }

  /** The prompt on the deck for the first tablet waiting for approval, if any. */
  private _renderPadRequest(): void {
    // A tablet coming in answers the offer to pair one by cable.
    this._renderCableOffer();
    const waiting = [...this._pads].find(([, entry]) => !entry.admitted && !entry.ignored && entry.device);
    if (!waiting) {
      this._padRequest.hidden = true;
      this._padRequest.replaceChildren();
      return;
    }
    const [from, entry] = waiting;
    const device = entry.device!;
    const once = el('button', { text: 'Allow once' });
    once.addEventListener('click', () => this._admitPad(from, false));
    const always = el('button', { class: 'primary', text: 'Always allow' });
    always.addEventListener('click', () => {
      this._trustPad(device);
      this._admitPad(from, true);
    });
    const ignore = el('button', { class: 'dismiss', text: '×', 'aria-label': 'Ignore' });
    ignore.addEventListener('click', () => {
      entry.ignored = true;
      this._renderPadRequest();
    });
    this._padRequest.replaceChildren(el('span', { text: `Allow ${device.name} to draw on this deck?` }), once, always, ignore);
    this._padRequest.hidden = false;
  }

  /** The Tablet section's list: the tablets connected now and those trusted. */
  private _renderPadList(): void {
    const rows: HTMLElement[] = [];
    const listed = new Set<string>();
    for (const [from, entry] of this._pads) {
      const device = entry.device;
      const name = device?.name ?? 'Tablet';
      const trusted = this._isTrusted(device);
      const state = entry.admitted ? (trusted ? 'connected, trusted' : 'connected for this session') : entry.ignored ? 'ignored' : 'waiting for approval';
      const row = el('div', { class: 'binding gesture pad' }, el('span', { class: 'action', text: `${name} · ${state}` }));
      if (device && trusted) {
        const forget = el('button', { text: 'Forget' });
        forget.addEventListener('click', () => this._forgetPad(device.id));
        row.append(forget);
        listed.add(device.id);
      } else if (device && entry.admitted) {
        const trust = el('button', { text: 'Trust' });
        trust.addEventListener('click', () => this._trustPad(device));
        row.append(trust);
      } else if (device) {
        const allow = el('button', { text: 'Allow' });
        allow.addEventListener('click', () => this._admitPad(from, false));
        row.append(allow);
      }
      rows.push(row);
    }
    for (const known of this._settings.pads.trusted) {
      if (listed.has(known.id)) continue;
      const since = known.since ? new Date(known.since) : null;
      const when = since && !Number.isNaN(since.getTime()) ? `, since ${since.toLocaleDateString()}` : '';
      const forget = el('button', { text: 'Forget' });
      forget.addEventListener('click', () => this._forgetPad(known.id));
      rows.push(el('div', { class: 'binding gesture pad' }, el('span', { class: 'action', text: `${known.name} · trusted${when}, not connected` }), forget));
    }
    this._padList.replaceChildren(...rows);
    this._padList.hidden = rows.length === 0;
  }

  private _applyBoard(on: boolean, pan: { x: number; y: number }): void {
    if (on !== this._boardOn) this._setBoardShown(on);
    if (pan.x !== this._boardTarget.x || pan.y !== this._boardTarget.y) this._setBoardPan(pan.x, pan.y, true);
  }

  private _applyInk(surface: InkSurfaceName, op: InkOp, fade = MARK_FADE_MS): void {
    const target = this._surface(surface);
    if (this._recorder) this._note({ type: 'ink', surface, op: op.op === 'begin' ? { ...op, stroke: { ...op.stroke, samples: [...op.stroke.samples] } } : op });
    switch (op.op) {
      case 'begin': target.begin(op.stroke); break;
      case 'extend':
        target.extend(op.id, op.samples);
        if (op.pressure) target.setPressure(op.id, true);
        break;
      case 'end': target.end(op.id); break;
      case 'erase': target.erase(op.id); break;
      case 'undo': target.undo(); break;
      case 'redo': target.redo(); break;
      case 'clear': target.clear(); break;
      case 'replace': target.replace(op.strokes); break;
      case 'expire': target.expire(op.ids, fade); break;
    }
  }

  /** Send the tablet a picture of the current view, a moment after things settle. */
  private _requestFrame(delay: number): void {
    if (!this._pad || this._admittedPads() === 0) return;
    if (this._frameTimer !== null) clearTimeout(this._frameTimer);
    this._frameTimer = window.setTimeout(() => {
      this._frameTimer = null;
      this._sendFrame();
    }, delay);
  }

  /**
   * Capture the deck's viewport (the letterboxed area the ink overlay covers) from the WebGL
   * canvas right after a render, when its buffer is still readable, as a JPEG data URL.
   */
  private _sendFrame(): void {
    const stage = this._stage;
    const canvas = this.stageHost.querySelector('canvas');
    if (!this._pad || !stage || !canvas || canvas.width === 0) return;
    stage.render();
    const { width, height, scale } = this._highlightGeometry();
    const ratio = canvas.width / Math.max(1, this.stageHost.clientWidth);
    const sw = Math.max(1, Math.round(width * scale * ratio));
    const sh = Math.max(1, Math.round(height * scale * ratio));
    const sx = Math.round((canvas.width - sw) / 2);
    const sy = Math.round((canvas.height - sh) / 2);
    const k = Math.min(1, 1600 / sw);
    const target = document.createElement('canvas');
    target.width = Math.max(1, Math.round(sw * k));
    target.height = Math.max(1, Math.round(sh * k));
    const context = target.getContext('2d');
    if (!context) return;
    context.fillStyle = this._deck.background;
    context.fillRect(0, 0, target.width, target.height);
    try {
      context.drawImage(canvas, sx, sy, sw, sh, 0, 0, target.width, target.height);
      this._pad.send({ type: 'frame', image: target.toDataURL('image/jpeg', 0.85), clip: this._player?.index ?? 0 });
    } catch {
      /* a tainted or lost canvas: the tablet keeps its last picture */
    }
  }

  private _showRemoteCursor(message: { x: number; y: number; visible: boolean }): void {
    this._remoteCursor.hidden = !message.visible;
    if (!message.visible) return;
    const { bounds, scale } = this._highlightGeometry();
    const pan = this._boardOn ? this._boardPan : { x: 0, y: 0 };
    this._remoteCursor.style.left = `${bounds.width / 2 + (message.x - pan.x) * scale}px`;
    this._remoteCursor.style.top = `${bounds.height / 2 + (message.y - pan.y) * scale}px`;
  }
}
