/**
 * Slide contexts, resumable tree traversal, camera focus, clip recording and
 * state snapshots.
 *
 * The presenter executes the complete slide program once, instantly, while
 * recording one `Clip` per authored stop. Each clip holds the operations
 * (plays, waits, camera focus moves) that produced it, and the history keeps
 * a delta snapshot of every settled state. The player later restores a
 * snapshot and replays a clip's operations in real time, so navigation never
 * reruns author programs and needs no video files.
 */
import * as THREE from 'three';
import { Animation as BaseAnimation, linear as linearRate } from 'manim-web';
import {
  Animation,
  AnimationGroup,
  Mobject,
  Rectangle,
  Transform as Morph,
  smooth,
  type RateFunction,
} from 'manim-web';
import { LocalScene, Display, isEarly, type DisplayPicture } from './display';
import {
  Slide,
  PlaceholderSlide,
  TRANSITION_MODES,
  type SourceLocation,
  type TransitionMode,
  Visit,
  startingSlide,
  viewportCorners,
  walk,
  SHOWN_FRAMES,
  tileShare,
} from './slides';
import { Transform, point, positive, type Vec3 } from './geometry';
import { cameraNearness, coordinateGrid, SlideGuides } from './guides';
import { slideKeys } from './position';
import { captureMember, memberChanged, restoreMember, type MemberState } from './snapshot';
import { DISPLAY_SLIDE_KEY, installPatches } from './patches';

installPatches();

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

/** The timing and camera policy of a deck, as `presenter` in its front matter gives it. */
export interface PresenterConfigOptions {
  /** Seconds used for each animated camera move. Zero positions the camera immediately. */
  transitionTime?: number;
  /** `zoom` (default) animates the camera between slides; `cut` replaces the view at once, like
   * turning a PDF page. A slide's own `transition` overrides it for the move into that slide. */
  transition?: TransitionMode;
  /** Camera transitions of the deck's own, by name, for `transition=name`; filled as a Markdown deck loads. */
  transitions?: Record<string, CameraTransition>;
  /** Camera width multiplier around a focused slide; at least one. */
  padding?: number;
  /** Accepted for compatibility with older deck configurations; the browser always shows the surroundings. */
  renderCanvas?: readonly [number, number];
  pauseOnEntry?: boolean;
  pauseOnReturn?: boolean;
  /** Retained for compatibility; live playback needs no still hold. */
  stillTime?: number;
  showSlideBorders?: boolean;
  slideBorderColor?: string;
  slideBorderWidth?: number;
  showSlideGrid?: boolean;
  /** Play a stop's animations backwards when navigating to the previous stop (default true). */
  reversePlayback?: boolean;
  /** Children start invisible and fade in when first entered (default true); false shows every slide's content from the start. */
  revealOnEntry?: boolean;
  /**
   * While the camera rests on a slide, cover what lies around its frame in the color behind the
   * slides (on a screen of another shape than the slide, the neighbors' edges); the moves between
   * slides still show it. A slide's own `letterbox` overrides it. Default false.
   */
  letterbox?: boolean;
}

/** Draw orders a slide may hand to its members before the next slide's band begins. */
const ORDER_BAND = 1_000_000;

/** The nearest slide that is `a` or above it and `b` or above it; null when they belong to different trees. */
export function commonAncestor(a: Slide, b: Slide): Slide | null {
  const above = new Set<Slide>();
  for (let slide: Slide | null = a; slide !== null; slide = slide.parent) above.add(slide);
  for (let slide: Slide | null = b; slide !== null; slide = slide.parent) if (above.has(slide)) return slide;
  return null;
}

/** Timing and camera policy shared by every slide in one deck. */
export class PresenterConfig {
  readonly transitionTime: number;
  readonly transition: TransitionMode;
  readonly transitions: Record<string, CameraTransition>;
  readonly padding: number;
  readonly renderCanvas: readonly [number, number];
  readonly pauseOnEntry: boolean;
  readonly pauseOnReturn: boolean;
  readonly stillTime: number;
  readonly showSlideBorders: boolean;
  readonly slideBorderColor: string;
  readonly slideBorderWidth: number;
  readonly showSlideGrid: boolean;
  readonly reversePlayback: boolean;
  readonly revealOnEntry: boolean;
  readonly letterbox: boolean;

  constructor(options: PresenterConfigOptions = {}) {
    this.reversePlayback = options.reversePlayback ?? true;
    this.letterbox = options.letterbox ?? false;
    this.revealOnEntry = options.revealOnEntry ?? true;
    this.transitionTime = options.transitionTime ?? 0.7;
    if (!Number.isFinite(this.transitionTime) || this.transitionTime < 0) {
      throw new Error('transitionTime must be finite and nonnegative');
    }
    this.transition = options.transition ?? 'zoom';
    if (!TRANSITION_MODES.includes(this.transition) && !/^[A-Za-z_][\w-]*$/.test(this.transition)) {
      throw new Error('transition must be zoom, cut, or the name of a camera transition');
    }
    this.transitions = options.transitions ?? {};
    this.padding = positive(options.padding ?? 1, 'padding');
    if (this.padding < 1) throw new Error('padding must be at least one');
    const canvas = options.renderCanvas ?? [1.4, 1];
    if (canvas.length !== 2) throw new Error('renderCanvas must contain two scale factors');
    if (positive(canvas[0], 'renderCanvas width') < 1 || positive(canvas[1], 'renderCanvas height') < 1) {
      throw new Error('renderCanvas factors must be at least one');
    }
    this.renderCanvas = [Number(canvas[0]), Number(canvas[1])];
    this.pauseOnEntry = options.pauseOnEntry ?? true;
    this.pauseOnReturn = options.pauseOnReturn ?? true;
    this.stillTime = positive(options.stillTime ?? 0.1, 'stillTime');
    this.showSlideBorders = options.showSlideBorders ?? false;
    this.slideBorderColor = options.slideBorderColor ?? '#FC6255';
    this.slideBorderWidth = positive(options.slideBorderWidth ?? 3, 'slideBorderWidth');
    this.showSlideGrid = options.showSlideGrid ?? false;
  }
}

/** Where the camera is: the center of its view and its width in logical units. */
export interface CameraState {
  center: Vec3;
  width: number;
}

/**
 * A camera transition of a deck's own: the camera's state `alpha` of the way (0 to 1, linear
 * in time) from `start` to `target`; the function applies its own easing.
 */
export type CameraTransition = (start: CameraState, target: CameraState, alpha: number) => CameraState;

/** A module in a transitions folder: `export default` the function, or a named `transition`. */
export interface TransitionModule {
  default?: CameraTransition;
  transition?: CameraTransition;
}

/** The camera transition a module of a deck's `transitions/` folder exports, as the presenter calls it. */
export function transitionFromModule(module: TransitionModule, name: string): CameraTransition {
  const transition = module.transition ?? (typeof module.default === 'function' ? module.default : null);
  if (!transition) throw new Error(`The transition module ${name} exports a function (default or \`transition\`) that moves the camera`);
  return transition;
}

/** What a stop says about the clip that follows it: looping, automatic advance, notes, playback rate. */
export interface StopOptions {
  /** Replay the following clip until the viewer advances. */
  loop?: boolean;
  /** Advance automatically when the following clip finishes. */
  autoNext?: boolean;
  /** The presenter's notes for the following clip, as Markdown, shown on the companion tablet once it has played. */
  notes?: string;
  playbackRate?: number;
}

/** Timing applied to every animation of one `play` call. */
export interface PlayOptions {
  /** Duration applied to every animation of the call, in seconds. */
  runTime?: number;
  rateFunc?: RateFunction;
}

/** A report of the recording's progress, as the player's loading indicator receives it. */
export type ProgressEvent = { phase: string; index?: number; total?: number; id?: string | number; name?: string; placeholder?: boolean };

// ---------------------------------------------------------------------------
// Operations
// ---------------------------------------------------------------------------

/** One replayable step of a clip. `alpha` is the linear time fraction. */
export interface Op {
  readonly kind: 'play' | 'focus' | 'wait' | 'reveal';
  readonly duration: number;
  readonly slide: Slide;
  /** Whether `interpolate` may be driven backwards (false for updater-driven waits and media). */
  readonly reversible: boolean;
  /** Membership of the active slide when the operation started. */
  membership: Mobject[];
  begin(): void;
  interpolate(alpha: number): void;
  update(dt: number): void;
  finish(): void;
  cleanUp(): void;
  touched(): Mobject[];
  reset(): void;
}

function flattenAnimations(animations: Animation[]): Animation[] {
  const result: Animation[] = [];
  for (const animation of animations) {
    result.push(animation);
    if (animation instanceof AnimationGroup) result.push(...flattenAnimations(animation.animations));
  }
  return result;
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/** Start an animation after `delay` seconds inside a parallel play call. */
export class DelayedAnimation extends BaseAnimation {
  constructor(readonly inner: BaseAnimation, readonly delay: number) {
    super(inner.mobject, { duration: Math.max(0, delay) + inner.duration, rateFunc: linearRate });
    this.remover = inner.remover;
  }

  override begin(): void {
    this.inner.begin();
  }

  interpolate(alpha: number): void {
    const elapsed = alpha * this.duration;
    const local = this.inner.duration > 0 ? clamp01((elapsed - this.delay) / this.inner.duration) : elapsed >= this.delay ? 1 : 0;
    this.inner.interpolateAt(local);
  }

  override finish(): void {
    this.inner.finish();
  }

  override cleanUpFromScene(scene: Parameters<BaseAnimation['cleanUpFromScene']>[0]): void {
    this.inner.cleanUpFromScene(scene);
  }

  override reset(): void {
    this.inner.reset();
  }
}

/** Play ordinary engine animations against one slide's local objects. */
/** The copies `copy=true` transforms move, in place of their elements, which stay shown. */
export const TRANSFORM_COPIES = new WeakSet<Mobject>();

export class PlayOp implements Op {
  readonly kind = 'play';
  readonly duration: number;
  readonly slide: Slide;
  readonly reversible: boolean;
  membership: Mobject[] = [];
  private readonly _all: Animation[];

  constructor(readonly ctx: SlideContext, readonly animations: Animation[]) {
    this.slide = ctx.slide;
    this._all = flattenAnimations(animations);
    this.duration = Math.max(0, ...animations.map((animation) => animation.duration));
    this.reversible = this._all.every((animation) => !(animation as Animation & { irreversible?: boolean }).irreversible);
  }

  touched(): Mobject[] {
    return [...this._all.filter((a) => !(a instanceof AnimationGroup)).map((a) => a.mobject), ...this.offstage()];
  }

  /**
   * What its transforms change besides what is shown: their targets, which a transform moves and
   * fades in before they are shown, and the copies a `copy=true` transform moves in their place.
   */
  offstage(): Mobject[] {
    const result: Mobject[] = [];
    for (const animation of this._all) {
      if (!(animation instanceof Morph)) continue;
      if (TRANSFORM_COPIES.has(animation.mobject)) result.push(animation.mobject);
      result.push(animation.target);
    }
    return result;
  }

  begin(): void {
    // Sync geometry first so animations that inspect Three.js primitives see them.
    for (const animation of this._all) {
      if (!(animation instanceof AnimationGroup) && animation.mobject._dirty) animation.mobject._syncToThree();
    }
    for (const animation of this.animations) animation.begin();
    const family = new Set(this.ctx.getMobjectFamilyMembers());
    // A transform's target is shown from the start too, as the transform fades it in while the
    // source fades out: shown only at the end, it would pop in after the source has vanished.
    for (const mob of [...this._all.filter((a) => !(a instanceof AnimationGroup)).map((a) => a.mobject), ...this.offstage()]) {
      if (!family.has(mob)) {
        this.ctx.add(mob);
        for (const member of mob.getFamily()) family.add(member);
      }
    }
    this.ctx.sync();
  }

  interpolate(alpha: number): void {
    const elapsed = alpha * this.duration;
    for (const animation of this.animations) {
      const local = animation.duration > 0 ? clamp01(elapsed / animation.duration) : 1;
      animation.interpolateAt(local);
    }
    this.ctx.sync();
  }

  update(dt: number): void {
    this.ctx.updateMobjects(dt);
  }

  finish(): void {
    for (const animation of this.animations) animation.finish();
    this.ctx.updateMobjects(0);
    this.ctx.sync();
  }

  cleanUp(): void {
    for (const animation of this._all) animation.cleanUpFromScene(this.ctx);
    this.ctx.sync();
  }

  reset(): void {
    for (const animation of this.animations) animation.reset();
  }
}

/** Hold the current local state while updaters advance. */
export class WaitOp implements Op {
  readonly kind = 'wait';
  readonly slide: Slide;
  readonly reversible = false;
  membership: Mobject[] = [];

  constructor(readonly ctx: SlideContext, readonly duration: number) {
    this.slide = ctx.slide;
  }

  touched(): Mobject[] {
    return this.ctx.mobjects.filter((mob) => mob.getFamily().some((member) => member.hasUpdaters()));
  }
  begin(): void {}
  interpolate(): void {
    this.ctx.sync();
  }
  update(dt: number): void {
    this.ctx.updateMobjects(dt);
  }
  finish(): void {
    this.ctx.sync();
  }
  cleanUp(): void {}
  reset(): void {}
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Move the camera and fade first-entry content and decorations between slides. */
export class FocusOp implements Op {
  readonly kind = 'focus';
  readonly reversible = true;
  readonly duration: number;
  readonly slide: Slide;
  membership: Mobject[] = [];
  private readonly _gridOutTime: number;
  private readonly _gridInTime: number;
  private readonly _contentTime: number;
  private _startCamera: CameraState = { center: [0, 0, 0], width: 1 };
  private _sourceGrid = 0;
  private _destinationGrid = 0;
  private _destinationContent = 1;

  constructor(
    readonly presenter: Presenter,
    readonly source: SlideContext,
    readonly destination: SlideContext,
    readonly target: CameraState,
    readonly cameraTime: number,
    readonly path: CameraTransition | null = null,
    /** A pan inside one slide (its viewport moving): the camera alone moves, nothing fades. */
    pan = false,
  ) {
    this.slide = destination.slide;
    this._gridOutTime = !pan && source.display.gridOpacity > 0 ? source.slide.fadeTime : 0;
    this._gridInTime = !pan && destination.display.backgrounds.length > 0 ? destination.slide.fadeTime : 0;
    this._contentTime = !pan && (destination.display.contentOpacity < 1 || destination.display.earlyOpacity < 1) ? destination.slide.fadeTime : 0;
    this.duration = Math.max(cameraTime, this._gridOutTime + this._gridInTime, this._contentTime);
  }

  touched(): Mobject[] {
    return [];
  }

  begin(): void {
    const camera = this.presenter.camera;
    this._startCamera = { center: [...camera.center] as Vec3, width: camera.width };
    this._sourceGrid = this.source.display.gridOpacity;
    this._destinationGrid = this.destination.display.gridOpacity;
    this._destinationContent = this.destination.display.contentOpacity;
    this._destinationEarly = this.destination.display.earlyOpacity;
  }

  private _destinationEarly = 1;

  private static _opacity(start: number, end: number, elapsed: number, duration: number): number {
    if (duration === 0) return end;
    return start + (end - start) * smooth(clamp01(elapsed / duration));
  }

  /** The camera at `alpha` of this operation (0 to 1, as `interpolate` takes it) when it starts from `start`; nothing changes. */
  cameraAt(start: CameraState, alpha: number): CameraState {
    const elapsed = alpha * this.duration;
    const progress = this.cameraTime > 0 ? clamp01(elapsed / this.cameraTime) : 1;
    const t = smooth(progress);
    return this.path ? this.path(start, this.target, progress) : {
      center: [
        lerp(start.center[0], this.target.center[0], t),
        lerp(start.center[1], this.target.center[1], t),
        lerp(start.center[2], this.target.center[2], t),
      ],
      width: lerp(start.width, this.target.width, t),
    };
  }

  interpolate(alpha: number): void {
    const elapsed = alpha * this.duration;
    this.presenter.camera = this.cameraAt(this._startCamera, alpha);
    const source = this.source.display;
    const destination = this.destination.display;
    source.gridOpacity = FocusOp._opacity(this._sourceGrid, 0, elapsed, this._gridOutTime);
    destination.gridOpacity = FocusOp._opacity(
      this._destinationGrid,
      destination.backgrounds.length > 0 ? 1 : 0,
      elapsed - this._gridOutTime,
      this._gridInTime,
    );
    destination.contentOpacity = FocusOp._opacity(this._destinationContent, 1, elapsed, this._contentTime);
    destination.earlyOpacity = FocusOp._opacity(this._destinationEarly, 1, elapsed, this._contentTime);
    this.source.display.sync(this.source.transform);
    this.destination.display.sync(this.destination.transform);
  }

  update(): void {}

  finish(): void {
    this.interpolate(1);
  }

  cleanUp(): void {}
  reset(): void {}
}

/**
 * Fade in a child's early members (`step=-1`) before the child is visited: a stop of the parent
 * of its own, so that a caption on the child's tile appears at a click and the next click zooms in.
 */
export class RevealOp implements Op {
  readonly kind = 'reveal';
  readonly reversible = true;
  readonly duration: number;
  readonly slide: Slide;
  membership: Mobject[] = [];
  private _start = 0;

  constructor(readonly parent: SlideContext, readonly child: SlideContext) {
    this.slide = parent.slide;
    this.duration = child.slide.fadeTime;
  }

  touched(): Mobject[] {
    return [];
  }

  begin(): void {
    this._start = this.child.display.earlyOpacity;
  }

  interpolate(alpha: number): void {
    this.child.display.earlyOpacity = this._start + (1 - this._start) * smooth(clamp01(alpha));
    this.child.display.sync(this.child.transform);
  }

  update(): void {}

  finish(): void {
    this.interpolate(1);
  }

  cleanUp(): void {}
  reset(): void {}
}

/** Add a slide's child viewports to its local scene, but those drawn already as part of a group. */
function addViewports(ctx: LocalScene, slide: Slide): void {
  const family = new Set(ctx.getMobjectFamilyMembers());
  ctx.add(...slide._children.map((child) => child.viewport as Rectangle).filter((viewport) => !family.has(viewport)));
}

/** Execute an operation to completion without rendering. */
export function runInstantly(op: Op): void {
  op.begin();
  if (op.kind === 'wait' && op.duration > 0) op.update(op.duration);
  op.interpolate(1);
  op.finish();
  op.cleanUp();
}

// ---------------------------------------------------------------------------
// Clips and history
// ---------------------------------------------------------------------------

export type ClipKind = 'entry' | 'program' | 'return';

/** The recorded operations between two authored stops. */
export class Clip {
  index = -1;
  slide: Slide | null = null;
  kind: ClipKind = 'program';
  loop = false;
  autoNext = false;
  notes = '';
  playbackRate = 1;
  /** The source line this clip's stop shows, when the deck was written in Markdown; see `SlideContext.source`. */
  source: SourceLocation | null = null;
  /** Which of its views the clip's slide is at when the clip stops (see `Slide.viewIndex`). */
  view = 0;
  readonly ops: Op[] = [];

  constructor(options: StopOptions = {}) {
    this.loop = Boolean(options.loop);
    this.autoNext = Boolean(options.autoNext);
    this.notes = options.notes ?? '';
    this.playbackRate = positive(options.playbackRate ?? 1, 'playbackRate');
  }

  get duration(): number {
    return this.ops.reduce((sum, op) => sum + op.duration, 0);
  }
}

interface SlideRecord {
  members: Mobject[];
  backgrounds: Mobject[];
  contentOpacity: number;
  earlyOpacity: number;
  gridOpacity: number;
}

interface Snapshot {
  index: number;
  camera: CameraState;
  focused: Slide | null;
  slides: Map<Slide, SlideRecord>;
}

/** Whether a slide's record differs from the one before it (none: the first snapshot). */
function recordChanged(before: SlideRecord | null, after: SlideRecord): boolean {
  if (!before) return true;
  const same = (a: Mobject[], b: Mobject[]) => a.length === b.length && a.every((mob, i) => mob === b[i]);
  return !same(before.members, after.members) || !same(before.backgrounds, after.backgrounds)
    || before.contentOpacity !== after.contentOpacity || before.earlyOpacity !== after.earlyOpacity || before.gridOpacity !== after.gridOpacity;
}

/** Clip list, per-stop delta snapshots and restoration by identity. */
export class History {
  readonly clips: Clip[] = [];
  private _open = new Clip();
  private readonly _snapshots = new Map<number, Snapshot>();
  private readonly _states = new Map<Mobject, Array<[number, MemberState]>>();
  private readonly _latest = new Map<Mobject, MemberState>();
  private readonly _touched = new Set<Mobject>();
  /**
   * Transform targets and copies changed while not shown: a stop restores them too, or a backward
   * replay would leave them where the transform dragged them.
   */
  private readonly _offstage = new Set<Mobject>();
  /**
   * Each slide's versions: the stops after which its own drawing changed (`-1`, the initial state,
   * first), in order. Between two of them the slide looks the same: its members, their states and
   * its opacities are those recorded at the first. A member recorded again counts as a change, even
   * when nothing visible changed: a version too many costs a picture, never a wrong one.
   */
  private readonly _versions = new Map<Slide, number[]>();
  /** The record of each slide at the last snapshot, to tell whether the next one changed it. */
  private readonly _lastRecords = new Map<Slide, SlideRecord>();
  /** The slides each clip changes while it plays, computed when first asked. */
  private readonly _live = new Map<number, ReadonlySet<Slide>>();
  /** The slide each recorded member is drawn by, for the slides a clip's operations touch. */
  private _owners: WeakMap<Mobject, Slide> | null = null;
  /** Whether a stop was restored since recording, which settles what no stop shows yet. */
  private _settled = false;

  constructor(private readonly presenter: Presenter) {}

  get openClip(): Clip {
    return this._open;
  }

  get openEmpty(): boolean {
    return this._open.ops.length === 0;
  }

  mark(slide: Slide, kind: ClipKind): void {
    this._open.slide = slide;
    this._open.kind = kind;
  }

  touch(...mobjects: Mobject[]): void {
    for (const mob of mobjects) this._touched.add(mob);
  }

  /** Record and execute one operation inside the open clip. */
  record(op: Op): void {
    const ctx = this.presenter.contexts.get(op.slide);
    op.membership = ctx ? [...ctx.mobjects] : [];
    // A transform's target or copy, changed by it before it is shown and so captured by no stop
    // yet, is captured as it was at the stop before, so going back there restores it.
    for (const mob of op instanceof PlayOp ? op.offstage() : []) {
      for (const member of mob.getFamily()) {
        this._offstage.add(member);
        if (this._states.has(member)) continue;
        const state = captureMember(member);
        this._latest.set(member, state);
        this._states.set(member, [[this.clips.length - 1, state]]);
      }
    }
    runInstantly(op);
    this._open.ops.push(op);
    for (const mob of op.touched()) this._touched.add(mob);
  }

  /** Close the open clip at a stop and configure the following clip. */
  close(options: StopOptions = {}): Clip {
    const clip = this._open;
    clip.index = this.clips.length;
    clip.view = clip.slide?.viewIndex ?? 0;
    this.clips.push(clip);
    this.snapshot(clip.index);
    this._open = new Clip(options);
    this._open.slide = clip.slide;
    return clip;
  }

  /** Discard an empty trailing clip at the end of traversal, keeping a nonempty one. */
  finish(): void {
    if (!this.openEmpty) this.close();
  }

  /** The most recently closed clip, available only while no new content was recorded. */
  completedClip(): Clip {
    if (!this.openEmpty || this.clips.length === 0) throw new Error('Clip options require a completed recorded stop');
    return this.clips[this.clips.length - 1];
  }

  /** Capture the settled state after clip `index` (`-1` is the initial state). */
  snapshot(index: number): void {
    const changed = new Set<Mobject>();
    for (const mob of this._touched) for (const member of mob.getFamily()) changed.add(member);
    this._touched.clear();
    const slides = new Map<Slide, SlideRecord>();
    for (const [slide, ctx] of this.presenter.contexts) {
      const record: SlideRecord = {
        members: [...ctx.mobjects],
        backgrounds: [...ctx.display.backgrounds],
        contentOpacity: ctx.display.contentOpacity,
        earlyOpacity: ctx.display.earlyOpacity,
        gridOpacity: ctx.display.gridOpacity,
      };
      slides.set(slide, record);
      let altered = recordChanged(this._lastRecords.get(slide) ?? null, record);
      this._lastRecords.set(slide, record);
      for (const root of ctx.display.members()) {
        for (const member of root.getFamily()) {
          const previous = this._latest.get(member);
          if (previous && !changed.has(member) && !memberChanged(member, previous)) continue;
          const state = captureMember(member);
          this._latest.set(member, state);
          let list = this._states.get(member);
          if (!list) this._states.set(member, (list = []));
          list.push([index, state]);
          altered = true;
        }
      }
      if (altered) {
        let versions = this._versions.get(slide);
        if (!versions) this._versions.set(slide, (versions = []));
        if (versions[versions.length - 1] !== index) versions.push(index);
      }
    }
    // What a clip changed without showing it (a transform's target that is still hidden).
    for (const member of this._offstage) {
      if (!changed.has(member)) continue;
      const previous = this._latest.get(member);
      if (previous && !memberChanged(member, previous)) continue;
      const state = captureMember(member);
      this._latest.set(member, state);
      const list = this._states.get(member) as Array<[number, MemberState]>;
      if (list[list.length - 1][0] === index) list[list.length - 1] = [index, state];
      else list.push([index, state]);
    }
    const camera = this.presenter.camera;
    this._snapshots.set(index, {
      index,
      camera: { center: [...camera.center] as Vec3, width: camera.width },
      focused: this.presenter.focused?.slide ?? null,
      slides,
    });
  }

  hasSnapshot(index: number): boolean {
    return this._snapshots.has(index);
  }

  /** The camera recorded after stop `index`, or null. */
  cameraAt(index: number): CameraState | null {
    const camera = this._snapshots.get(index)?.camera;
    return camera ? { center: [...camera.center] as Vec3, width: camera.width } : null;
  }

  /**
   * The version of a slide's drawing after stop `index` (`-1`, the initial state), named by the
   * stop it began at: two stops show the slide alike exactly when their versions are equal. A
   * slide never recorded has none (`null`).
   */
  versionAt(slide: Slide, index: number): number | null {
    const versions = this._versions.get(slide);
    if (!versions) return null;
    let low = 0;
    let high = versions.length - 1;
    let found: number | null = null;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (versions[mid] <= index) {
        found = versions[mid];
        low = mid + 1;
      } else high = mid - 1;
    }
    return found;
  }

  /**
   * The slides whose drawing may change while clip `index` plays, forwards or backwards: those its
   * operations run in, animate or fade (the camera's source and destination among them), and those
   * whose version differs before and after it. Every other slide shows, all along, the version it
   * has at the stops on either side. Moving a slide's tile changes its parent, not the slide.
   */
  liveSlides(index: number): ReadonlySet<Slide> {
    const known = this._live.get(index);
    if (known) return known;
    const live = new Set<Slide>();
    const clip = this.clips[index];
    if (clip) {
      const owners = this._ownerMap();
      for (const op of clip.ops) {
        live.add(op.slide);
        if (op instanceof FocusOp) {
          live.add(op.source.slide);
          live.add(op.destination.slide);
        }
        if (op instanceof RevealOp) live.add(op.child.slide);
        for (const mob of op.touched()) {
          for (const member of mob.getFamily()) {
            const owner = owners.get(member);
            if (owner) live.add(owner);
          }
        }
      }
    }
    for (const slide of this.presenter.contexts.keys()) {
      if (this.versionAt(slide, index - 1) !== this.versionAt(slide, index)) live.add(slide);
    }
    this._live.set(index, live);
    return live;
  }

  /** Which slide draws each member any stop recorded. */
  private _ownerMap(): WeakMap<Mobject, Slide> {
    if (this._owners) return this._owners;
    const owners = new WeakMap<Mobject, Slide>();
    for (const snapshot of this._snapshots.values()) {
      for (const [slide, record] of snapshot.slides) {
        for (const root of [...record.backgrounds, ...record.members]) {
          for (const member of root.getFamily()) if (!owners.has(member)) owners.set(member, slide);
        }
      }
    }
    this._owners = owners;
    return owners;
  }

  private _stateAt(member: Mobject, index: number): MemberState | null {
    const list = this._states.get(member);
    if (!list) return null;
    let low = 0;
    let high = list.length - 1;
    let found: MemberState | null = null;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (list[mid][0] <= index) {
        found = list[mid][1];
        low = mid + 1;
      } else high = mid - 1;
    }
    return found;
  }

  /** Restore the settled state after clip `index` onto the live objects. */
  restore(index: number): void {
    const snapshot = this._snapshots.get(index);
    if (!snapshot) throw new Error(`No snapshot for clip ${index}`);
    const presenter = this.presenter;
    presenter.sceneStop = index;
    presenter.sceneClip = null;
    presenter.camera = { center: [...snapshot.camera.center] as Vec3, width: snapshot.camera.width };
    const seen = new Set<Mobject>();
    for (const [slide, record] of snapshot.slides) {
      const ctx = presenter.contexts.get(slide);
      if (!ctx) continue;
      ctx.mobjects = [...record.members];
      ctx.display.backgrounds = [...record.backgrounds];
      ctx.display.contentOpacity = record.contentOpacity;
      ctx.display.earlyOpacity = record.earlyOpacity;
      ctx.display.gridOpacity = record.gridOpacity;
      for (const root of ctx.display.members()) {
        for (const member of root.getFamily()) {
          if (seen.has(member)) continue;
          seen.add(member);
          const state = this._stateAt(member, index);
          if (state) restoreMember(member, state);
        }
      }
    }
    for (const member of this._offstage) {
      if (seen.has(member)) continue;
      seen.add(member);
      const state = this._stateAt(member, index);
      if (state) restoreMember(member, state);
    }
    // Once, after recording: what this stop does not show is left as the recording left it (a
    // transform's source, morphed into its target). It takes its state at this stop, or as it is
    // first shown, so that its geometry is its own wherever the deck stands.
    if (!this._settled) {
      this._settled = true;
      for (const [member, list] of this._states) {
        if (seen.has(member)) continue;
        const state = this._stateAt(member, index) ?? list[0][1];
        if (memberChanged(member, state)) restoreMember(member, state);
      }
    }
    presenter.focused = snapshot.focused ? presenter.contexts.get(snapshot.focused) ?? null : null;
    presenter.recomputeTransforms();
  }
}

// ---------------------------------------------------------------------------
// Slide context
// ---------------------------------------------------------------------------

type Phase = 'build' | 'ready' | 'program' | 'done' | 'skipped';

interface AsyncLike {
  waitForRender?: () => Promise<void>;
  waitForLoad?: () => Promise<void>;
}

/** The scene-like API passed to `build` and `construct`. */
export class SlideContext extends LocalScene {
  readonly presenter: Presenter;

  /**
   * The deck's text color, to give the text made in code, which manim-web draws white unless told
   * otherwise; see [The color of text in code](code-slides.html#the-color-of-text-in-code).
   */
  get foreground(): string {
    return this.presenter.foreground;
  }
  readonly slide: Slide;
  transform: Transform;
  readonly display: Display;
  /** Free-form dictionary for objects shared between build and construct. */
  objects: Record<string, unknown> = {};
  /** @internal */
  placement: Vec3[] | null = null;
  /** @internal */
  program: Iterator<Visit, unknown, unknown> | AsyncIterator<Visit, unknown, unknown> | null = null;
  /** @internal */
  visited = false;
  /** @internal */
  returnSkipped = false;
  /**
   * @internal The child the camera left this slide for and stayed in, its return skipped only
   * because other children were left to visit: should this slide play or stop before visiting
   * one, the camera comes back first.
   */
  stayedIn: Slide | null = null;
  /** @internal */
  autoChild: Slide | null = null;
  /** @internal */
  phase: Phase = 'build';
  private _canvasBorder: Rectangle | null = null;
  /** Whether the slide is drawn for its design, with a frame and the dots of its grid: by its own choice, or as its parent is. */
  readonly debug: boolean;

  constructor(presenter: Presenter, slide: Slide, transform: Transform) {
    super();
    this.presenter = presenter;
    this.slide = slide;
    this.transform = transform;
    const config = presenter.config;
    this.debug = slide.debug ?? (slide.parent ? presenter.contexts.get(slide.parent)?.debug ?? false : false);
    const guides = this.debug && !slide.hidden ? this._guides(true) : null;
    if (config.showSlideBorders && !guides && !slide.hidden) {
      this._canvasBorder = new Rectangle({
        width: slide.width,
        height: slide.height,
        fillOpacity: 0,
        color: config.slideBorderColor,
        strokeWidth: config.slideBorderWidth,
      });
    }
    const backgrounds = config.showSlideGrid && !slide.hidden ? [coordinateGrid(slide.width, slide.height, slide.cornerCoordinates)] : [];
    const shownFromTheStart = slide.parent === null || slide.parent.hidden || slide instanceof PlaceholderSlide || slide.preview || !config.revealOnEntry;
    this.display = new Display(this, {
      contentOpacity: slide.parent === null || slide instanceof PlaceholderSlide || slide.preview || !config.revealOnEntry ? 1 : 0,
      earlyOpacity: shownFromTheStart ? 1 : 0,
      gridOpacity: slide.parent === null && backgrounds.length ? 1 : 0,
      backgrounds,
      overlays: this._canvasBorder ? [this._canvasBorder] : [],
      guides,
    });
    this.display.group.userData[DISPLAY_SLIDE_KEY] = slide;
  }

  /** The slide's frame in the presenter's border style, with the dots of its grid or alone. */
  private _guides(dots: boolean): SlideGuides {
    const { slideBorderColor, slideBorderWidth } = this.presenter.config;
    return new SlideGuides(this.slide.width, this.slide.height, { color: this.presenter.foreground, frameColor: slideBorderColor, frameWidth: slideBorderWidth, dots, corner: this.slide.cornerCoordinates });
  }

  /**
   * @internal Leave the slide out of a partial rendering: nothing of it is drawn, but for its frame
   * when `framed`, as a child of a slide that is drawn. The frame is a guide: no export shows it.
   */
  leaveOut(framed: boolean): void {
    const display = this.display;
    display.backgrounds = [];
    display.gridOpacity = 0;
    display.contentOpacity = 1;
    display.earlyOpacity = 1;
    display.setGuides(null);
    display.overlays = [];
    if (framed && !this.slide.hidden) display.setGuides(this._guides(false));
    display.sync(this.transform);
  }

  /** Width of the slide's logical canvas. */
  get width(): number {
    return this.slide.width;
  }

  /** Height of the slide's logical canvas. */
  get height(): number {
    return this.slide.height;
  }

  /** Map a point from this slide's logical coordinates into world space. */
  toWorld(p: ArrayLike<number>): Vec3 {
    return this.transform.apply(point(p));
  }

  /** Map a point from world space into this slide's logical coordinates. */
  toLocal(p: ArrayLike<number>): Vec3 {
    return this.transform.inverse(point(p));
  }

  /** Align a mobject to this logical canvas instead of the engine's global slide. */
  toEdge<M extends Mobject>(mobject: M, direction: ArrayLike<number>, options: { buff?: number } = {}): M {
    const dir = point(direction);
    if (dir[2] !== 0 || (dir[0] === 0 && dir[1] === 0)) {
      throw new Error('Edge direction must lie in the canvas plane and be nonzero');
    }
    const buff = Number(options.buff ?? 0.5);
    if (!Number.isFinite(buff) || buff < 0) throw new Error('buff must be finite and nonnegative');
    const edge = mobject.getEdge(dir);
    const target = [Math.sign(dir[0]) * (this.width / 2 - buff), Math.sign(dir[1]) * (this.height / 2 - buff), 0];
    mobject.shift([dir[0] !== 0 ? target[0] - edge[0] : 0, dir[1] !== 0 ? target[1] - edge[1] : 0, 0]);
    return mobject;
  }

  toCorner<M extends Mobject>(mobject: M, direction: ArrayLike<number>, options: { buff?: number } = {}): M {
    return this.toEdge(mobject, direction, options);
  }

  override add(...mobjects: Mobject[]): this {
    super.add(...mobjects);
    if (this.phase !== 'build') this.sync();
    return this;
  }

  override remove(...mobjects: Mobject[]): this {
    super.remove(...mobjects);
    if (this.phase !== 'build') this.sync();
    return this;
  }

  override replace(oldMobject: Mobject, newMobject: Mobject): this {
    super.replace(oldMobject, newMobject);
    if (this.phase !== 'build') this.sync();
    return this;
  }

  override clear(): this {
    super.clear();
    if (this.phase !== 'build') this.sync();
    return this;
  }

  /** Mark mobjects changed outside animations so snapshots record them. */
  touch(...mobjects: Mobject[]): this {
    this.presenter.history.touch(...mobjects);
    return this;
  }

  /** Update the display and propagate animated viewport placements to descendants. */
  sync(): void {
    this.display.sync(this.transform);
    for (const child of this.slide._children) {
      const childCtx = this.presenter.contexts.get(child);
      if (!childCtx || !child.viewport) continue;
      const corners = viewportCorners(child.viewport);
      const placement = childCtx.placement;
      const same =
        placement !== null && corners.every((corner, i) => corner.every((value, j) => value === placement[i][j]));
      if (!same) this.presenter.reposition(child, corners);
    }
  }

  /** Wait for text, math, SVG and image resources of local members. */
  async awaitAssets(): Promise<void> {
    const pending: Promise<void>[] = [];
    for (const root of this.display.members()) {
      for (const member of root.getFamily()) {
        const asyncMob = member as Mobject & AsyncLike;
        if (typeof asyncMob.waitForRender === 'function') pending.push(asyncMob.waitForRender().catch(() => undefined));
        if (typeof asyncMob.waitForLoad === 'function') pending.push(asyncMob.waitForLoad().catch(() => undefined));
      }
    }
    if (pending.length) await Promise.all(pending);
  }

  private _requireProgram(): void {
    if (this.phase !== 'program' || this.presenter.active !== this) {
      throw new Error('play, wait and stop belong in the active slide\'s construct program');
    }
  }

  /**
   * Play ordinary engine animations in parallel. A trailing options object
   * sets `runTime` and `rateFunc` for every animation of the call.
   */
  async play(...args: Array<Animation | PlayOptions>): Promise<this> {
    this._requireProgram();
    const animations: Animation[] = [];
    let options: PlayOptions = {};
    for (const arg of args) {
      if (arg instanceof Animation) animations.push(arg);
      else if (arg && typeof arg === 'object') options = { ...options, ...arg };
      else throw new TypeError('play accepts animations and one options object');
    }
    if (animations.length === 0) return this;
    for (const animation of animations) {
      if (options.runTime !== undefined) {
        Object.defineProperty(animation, 'duration', { value: positive(options.runTime, 'runTime'), writable: true, configurable: true });
      }
      if (options.rateFunc !== undefined) {
        Object.defineProperty(animation, 'rateFunc', { value: options.rateFunc, writable: true, configurable: true });
      }
      if (!Number.isFinite(animation.duration) || animation.duration < 0) throw new Error('animation duration must be finite');
    }
    this.presenter.comeBack(this);
    this.presenter.history.record(new PlayOp(this, animations));
    await Promise.resolve();
    return this;
  }

  /** Hold the current local state for `duration` seconds. */
  async wait(duration = 1): Promise<this> {
    this._requireProgram();
    this.presenter.comeBack(this);
    this.presenter.history.record(new WaitOp(this, positive(duration, 'wait duration')));
    await Promise.resolve();
    return this;
  }

  /**
   * End a step here: during the talk, the presentation waits at this point for a click. In the
   * preparation pass this closes the clip recorded since the stop before. `options` apply to the
   * next clip, the one the next click plays (up to the following stop): `loop` replays it until
   * the viewer moves on, `autoNext` moves on by itself when it ends, `notes` are its notes.
   */
  stop(options: StopOptions = {}): this {
    this._requireProgram();
    this.presenter.comeBack(this);
    this.presenter.boundary(this, 'program', { force: true, options });
    return this;
  }

  nextSlide(options: StopOptions = {}): this {
    return this.stop(options);
  }

  /**
   * Attribute the stop being recorded to a place in the deck's source, for the editor's
   * forward and inverse search. Markup slides call it at every step; a later call before the
   * stop wins.
   */
  source(location: SourceLocation | null): this {
    this.presenter.history.openClip.source = location;
    return this;
  }

  /** The most recently completed clip, for options applied after recording it. */
  completedStop(): Clip {
    this._requireProgram();
    return this.presenter.history.completedClip();
  }

  /** Advance playback automatically after the most recently recorded stop. */
  autoAdvance(): this {
    this.completedStop().autoNext = true;
    return this;
  }

  /** Omit one following markup step, child visit or parent return. */
  skipNext(): this {
    this._requireProgram();
    this.presenter.skipNextPending = true;
    return this;
  }

  /**
   * A visit of `child`, a direct child of this slide, for a generator `construct` to yield:
   * `yield ctx.visit(child)` visits the child at that point of the program (see `Slide.construct`).
   */
  visit(child: Slide): Visit {
    this._requireProgram();
    if (child.parent !== this.slide) throw new Error('visit expects a direct child of the active slide');
    return new Visit(child);
  }
}

// ---------------------------------------------------------------------------
// Presenter
// ---------------------------------------------------------------------------

export interface PresenterOptions {
  config?: PresenterConfig;
  /** Width over height of the presentation viewport the camera fits. */
  viewportAspect?: number;
  /** The deck's text color, offered to code-authored slides as `ctx.foreground`. */
  foreground?: string;
  progress?: (event: ProgressEvent) => void;
}

function isIterator(value: unknown): value is Iterator<Visit> | AsyncIterator<Visit> {
  return typeof value === 'object' && value !== null && typeof (value as { next?: unknown }).next === 'function';
}

/** Prepare previews once and run a slide tree using parent links. */
export class Presenter {
  readonly config: PresenterConfig;
  readonly viewportAspect: number;
  readonly foreground: string;
  readonly progress: ((event: ProgressEvent) => void) | null;
  readonly contexts = new Map<Slide, SlideContext>();
  readonly history = new History(this);
  /** Three.js root holding every slide's display group in preorder. */
  readonly root3D = new THREE.Group();
  camera: CameraState = { center: [0, 0, 0], width: 16 };
  active: SlideContext | null = null;
  focused: SlideContext | null = null;
  /** The last slide the camera went to: the focus without the hidden slides it passes through. */
  private _shown: Slide | null = null;
  /**
   * @internal What the scene shows: the state recorded after stop `sceneStop`, or, while
   * `sceneClip` is set, that clip being played from the stop before it (or back to it). Both are
   * null until a stop is first restored, and the recording pass shows neither.
   */
  sceneStop: number | null = null;
  /** @internal See `sceneStop`. */
  sceneClip: number | null = null;
  /**
   * @internal A picture to draw a slide from instead of its members, asked for each slide in view
   * at every render (the player's slide pictures); null draws every slide itself.
   */
  pictureFor: ((ctx: SlideContext) => DisplayPicture | null) | null = null;
  /** Whether the frames and dots of the slides drawn for their design (`debug`) show; off in exports, prints and videos. */
  guides = true;
  skipNextPending = false;
  root: Slide | null = null;
  startSlide: Slide | null = null;
  selectedRender = false;
  private _renderSlides = new Set<Slide>();
  private readonly _ids = new Map<Slide, number>();
  private _visits = 0;
  private _keys = new Map<Slide, string>();

  constructor(options: PresenterOptions = {}) {
    this.foreground = options.foreground ?? '#000000';
    this.config = options.config ?? new PresenterConfig();
    this.viewportAspect = positive(options.viewportAspect ?? 16 / 9, 'viewportAspect');
    this.progress = options.progress ?? null;
  }

  private _report(phase: string, slide?: Slide, details: Partial<ProgressEvent> = {}): void {
    if (!this.progress) return;
    const event: ProgressEvent = { phase, ...details };
    if (slide) {
      const spec = (slide as Slide & { spec?: { id?: string } }).spec;
      event.id = spec?.id ?? this._ids.get(slide);
      event.name = slide.name;
    }
    this.progress(event);
  }

  frameId(slide: Slide): number {
    const id = this._ids.get(slide);
    if (id === undefined) throw new Error('Unknown slide');
    return id;
  }

  /** Declare topology, resolve selection and prepare render contexts. */
  async prepare(root: Slide): Promise<this> {
    if (this.root !== null) throw new Error('A Presenter can prepare and render only one tree');
    if (!(root instanceof Slide) || root.parent !== null || root._frozen) {
      throw new Error('Presentation root must be an unattached, unused Slide');
    }
    this.root = root;
    const declared = new Set<Slide>();
    for (const slide of walk(root)) {
      slide.declare();
      declared.add(slide);
    }
    startingSlide(root);
    let total = declared.size;
    const countSubtrees = (slides: readonly Slide[]) => slides.reduce((sum, child) => sum + [...walk(child)].length, 0);
    this.selectedRender = [...walk(root)].some((slide) => slide.onlyThis);
    const skipBuilds = this.selectedRender;
    for (const slide of walk(root)) {
      if (!declared.has(slide)) {
        const before = slide.children.length;
        slide.declare();
        declared.add(slide);
        total += countSubtrees(slide.children.slice(before));
      }
      if (this.contexts.has(slide)) throw new Error('A slide cannot be reused in the tree');
      // Its canvas settled (a slide whose viewport moves has laid itself out when its parent did).
      await slide.prepareCanvas();
      let transform: Transform;
      let corners: Vec3[] | null = null;
      if (slide === root) transform = new Transform();
      else {
        corners = viewportCorners(slide.viewport as Rectangle);
        const parentCtx = this.contexts.get(slide.parent as Slide) as SlideContext;
        transform = parentCtx.transform.compose(Transform.fit(corners, slide.width, slide.height));
      }
      const ctx = new SlideContext(this, slide, transform);
      ctx.placement = corners;
      this.contexts.set(slide, ctx);
      this._ids.set(slide, this._ids.size);
      this._report('build', slide, {
        index: this._ids.size,
        total,
        placeholder: slide instanceof PlaceholderSlide || (skipBuilds && !slide.onlyThis),
      });
      const before = slide.children.length;
      if (!skipBuilds || this._drawn(slide)) await slide.build(ctx);
      total += countSubtrees(slide.children.slice(before));
      // Viewports belong to the parent canvas; they are ordinary animatable local objects (one in a
      // group is drawn with it already: adding it alone would break the group up).
      addViewports(ctx, slide);
      await ctx.awaitAssets();
      slide._frozen = true;
      ctx.phase = 'ready';
      ctx.display.sync(transform);
      this.root3D.add(ctx.display.group);
    }
    this._renderSlides = new Set([...walk(root)].filter((slide) => slide.onlyThis));
    this.selectedRender = this._renderSlides.size > 0;
    if (this.selectedRender) {
      for (const [slide, ctx] of this.contexts) {
        if (this._drawn(slide)) continue;
        if (!skipBuilds) {
          ctx.clear();
          addViewports(ctx, slide);
        }
        ctx.leaveOut(slide.parent?.onlyThis ?? false);
      }
    }
    this._guided = [...this.contexts.values()].some((ctx) => ctx.display.guides !== null);
    this.startSlide = startingSlide(root);
    if (this.startSlide && !this.enabled(this.startSlide)) throw new Error(`The starting slide ${this.startSlide.name} (start-here; startHere in code) is left out by only-this (onlyThis): give it only-this too`);
    this._keys = slideKeys(root);
    this._report('prepared', undefined, { total: this.contexts.size });
    return this;
  }

  /** Whether any slide has guides, drawn for its design. */
  private _guided = false;

  /** The slide the camera is on, or nearest to while it moves (of two that fill the view alike, the inner), and how near. */
  cameraFocus(): { ctx: SlideContext | null; near: number } {
    let best: { ctx: SlideContext | null; near: number } = { ctx: null, near: 0 };
    for (const ctx of this.contexts.values()) {
      // Only where the camera can stop: no hidden slide, none left out, no placeholder of an undefined one.
      if (ctx.slide.hidden || !this.enabled(ctx.slide) || ctx.slide instanceof PlaceholderSlide) continue;
      const near = cameraNearness(this.cameraTarget(ctx), this.camera);
      if (near > 0 && near >= best.near) best = { ctx, near };
    }
    return best;
  }

  /** Whether some slide is drawn with a letterbox: the deck's setting, or a slide's own; found once. */
  private _letterboxed: boolean | null = null;

  /**
   * The frame a letterbox leaves open, its corners in world units, and how much the band around it
   * covers: all of it while the camera rests on the slide (or on its current view, for a slide whose
   * viewport moves), less as the camera moves away, nothing a little away. Null without a band.
   */
  letterbox(): { corners: Vec3[]; opacity: number } | null {
    this._letterboxed ??= this.config.letterbox || [...this.contexts.keys()].some((slide) => slide.letterbox === true);
    if (!this._letterboxed) return null;
    const { ctx } = this.cameraFocus();
    if (!ctx || !(ctx.slide.letterbox ?? this.config.letterbox)) return null;
    const target = this.cameraTarget(ctx);
    const camera = this.camera;
    const zoom = Math.abs(Math.log2(target.width / camera.width));
    const away = Math.hypot(target.center[0] - camera.center[0], target.center[1] - camera.center[1]) / target.width;
    const opacity = clamp01(1 - zoom / 0.15) * clamp01(1 - away / 0.05);
    if (opacity <= 0) return null;
    const view = ctx.slide.viewCount > 1 ? ctx.slide.cameraView(this._viewOf(ctx)) : null;
    const [x, y, width, height] = view ? [view.center[0], view.center[1], view.width, view.height] : [0, 0, ctx.width, ctx.height];
    const corners = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sy]) => ctx.transform.apply([x + (sx * width) / 2, y + (sy * height) / 2, 0]));
    return { corners, opacity };
  }

  /** Whether a partial rendering draws a slide: when it is selected, or stands for an undefined one in a selected slide. */
  private _drawn(slide: Slide): boolean {
    return slide.onlyThis || (slide instanceof PlaceholderSlide && (slide.parent?.onlyThis ?? false));
  }

  enabled(slide: Slide): boolean {
    return !this.selectedRender || this._renderSlides.has(slide);
  }

  /** Recompute one subtree's transforms after its viewport moved. */
  reposition(root: Slide, corners: Vec3[]): void {
    const rootCtx = this.contexts.get(root) as SlideContext;
    rootCtx.placement = corners.map((c) => [...c] as Vec3);
    for (const slide of walk(root)) {
      const ctx = this.contexts.get(slide) as SlideContext;
      const own = viewportCorners(slide.viewport as Rectangle);
      const parentCtx = this.contexts.get(slide.parent as Slide) as SlideContext;
      ctx.transform = parentCtx.transform.compose(Transform.fit(own, slide.width, slide.height));
      ctx.placement = own;
      ctx.display.sync(ctx.transform);
    }
  }

  /** Recompute every transform from the current viewport rectangles. */
  recomputeTransforms(): void {
    if (!this.root) return;
    for (const slide of walk(this.root)) {
      const ctx = this.contexts.get(slide) as SlideContext;
      if (slide === this.root) ctx.transform = new Transform();
      else {
        const corners = viewportCorners(slide.viewport as Rectangle);
        const parentCtx = this.contexts.get(slide.parent as Slide) as SlideContext;
        ctx.transform = parentCtx.transform.compose(Transform.fit(corners, slide.width, slide.height));
        ctx.placement = corners;
      }
      ctx.display.sync(ctx.transform);
    }
  }

  /** Center and width of the presentation viewport that fits a slide. */
  cameraTarget(ctx: SlideContext): CameraState {
    // A slide whose viewport moves: the view it is at, not the whole canvas.
    const view = ctx.slide.viewCount > 1 ? ctx.slide.cameraView(this._viewOf(ctx)) : null;
    if (view) {
      const box = ctx.transform.boundsOfCanvas(view.width, view.height);
      return {
        center: ctx.transform.apply([view.center[0], view.center[1], 0]),
        width: Math.max(box.max[0] - box.min[0], (box.max[1] - box.min[1]) * this.viewportAspect) * this.config.padding,
      };
    }
    const bounds = ctx.transform.boundsOfCanvas(ctx.width, ctx.height);
    const width = bounds.max[0] - bounds.min[0];
    const height = bounds.max[1] - bounds.min[1];
    return {
      center: [...ctx.transform.offset] as Vec3,
      width: Math.max(width, height * this.viewportAspect) * this.config.padding,
    };
  }

  /**
   * How the camera moves into `to`: the destination's own `transition` when it has one. Else
   * every move follows the deck's `transition`, a zoom by default, with two exceptions. A root of
   * the forest (a page of a document, a slide nothing includes) is reached with a cut from
   * outside its own tree, as the next page is; zooming back out to a root from its own children
   * is a move like any other. A page of a document placed inside a slide (`[[pdf]]`) is reached
   * with a cut from the page before, and from outside the document as the document's own
   * `transition` says, when it has one. The slide being left has no say.
   */
  transitionMode(from: Slide, to: Slide): TransitionMode {
    if (to.transition) return to.transition;
    if (to.parent?.hidden) {
      const common = commonAncestor(from, to);
      if (to.parent.parent === null ? common !== to : common === to.parent) return 'cut';
      if (to.parent.parent !== null && to.parent.transition) return to.parent.transition;
    }
    return this.config.transition;
  }

  /** Seconds of the camera move from one slide to another: zero for a cut. */
  transitionTime(from: Slide, to: Slide): number {
    return this.transitionMode(from, to) === 'cut' ? 0 : this.config.transitionTime;
  }

  /** The camera transition of the deck's own that a move uses, by the destination's name or the deck's; null for the built-in zoom. */
  transitionPath(from: Slide, to: Slide): CameraTransition | null {
    const mode = this.transitionMode(from, to);
    return mode === 'zoom' || mode === 'cut' ? null : this.config.transitions[mode] ?? null;
  }

  /** Record a clip boundary; options configure the following clip. */
  boundary(ctx: SlideContext, kind: ClipKind, { force = true, options = {} }: { force?: boolean; options?: StopOptions } = {}): void {
    if (!this.enabled(ctx.slide)) return;
    if (!force && this.history.openEmpty) return;
    this.history.close(options);
    this.history.mark(ctx.slide, kind);
  }

  private _focus(ctx: SlideContext, { returning = false, initial = false, from = null as Slide | null } = {}): void {
    ctx.stayedIn = null;
    this.history.mark(ctx.slide, returning ? 'return' : 'entry');
    // An entry shows the slide's definition; a return shows the line of the parent that placed the child.
    this.history.openClip.source = (returning ? from?.placement : null) ?? ctx.slide.source;
    if (ctx.slide.hidden) {
      // Never a stop: the camera stays where it is (on the first page, when the deck starts) and no clip closes here.
      this.focused = ctx;
      return;
    }
    const target = this.cameraTarget(ctx);
    if (initial) {
      this.camera = target;
    } else {
      if (!this.focused) throw new Error('Presentation focus must be initialized before moving');
      const needsFade =
        ctx.display.contentOpacity < 1 || ctx.display.backgrounds.length > 0 || this.focused.display.gridOpacity > 0;
      // The move starts where the camera is: at the last slide shown, not at a hidden one passed
      // through (a PDF's document, entered on the way from its slide to its first page).
      const origin = this._shown ?? this.focused.slide;
      const time = this.transitionTime(origin, ctx.slide);
      if (time > 0 || needsFade) {
        this.history.record(new FocusOp(this, this.focused, ctx, target, time, this.transitionPath(origin, ctx.slide)));
      } else {
        this.camera = target;
      }
    }
    this.focused = ctx;
    this._shown = ctx.slide;
    const startEntry = ctx.slide === this.startSlide && !returning;
    if (startEntry || (returning ? this.config.pauseOnReturn : this.config.pauseOnEntry)) {
      // The clip ending at this stop shows the slide's own notes on the tablet.
      if (!this.history.openClip.notes) this.history.openClip.notes = ctx.slide.stopNotes(null);
      this.boundary(ctx, 'program');
    }
  }

  private async _enter(ctx: SlideContext, initial = false): Promise<void> {
    if (ctx.visited) throw new Error('Each slide can be visited only once per render');
    this.active = ctx;
    ctx.visited = true;
    ctx.phase = 'program';
    if (!this.enabled(ctx.slide)) {
      ctx.program = null;
      ctx.autoChild = ctx.slide._children[0] ?? null;
      return;
    }
    initial = initial || this.focused === null;
    this._visits += 1;
    this._report('visit', ctx.slide, {
      index: this._visits,
      total: this.selectedRender ? this._renderSlides.size : this.contexts.size,
    });
    if (initial) {
      ctx.display.contentOpacity = 1;
      ctx.display.earlyOpacity = 1;
      ctx.display.gridOpacity = ctx.display.backgrounds.length ? 1 : 0;
      ctx.display.sync(ctx.transform);
    }
    this._focus(ctx, { initial });
    let result: unknown = ctx.slide.construct(ctx);
    if (result instanceof Promise) result = await result;
    if (result === ctx || result == null) result = null;
    if (result !== null && !isIterator(result)) {
      throw new TypeError('construct must return nothing or an iterator yielding Visit objects');
    }
    ctx.program = result as SlideContext['program'];
    ctx.autoChild = ctx.slide._children[0] ?? null;
  }

  /**
   * @internal Whether visiting `child` first shows its early members (step=-1) on the parent
   * `ctx`, at a stop of the parent: what the parent plays right before the visit shares that stop.
   */
  showsEarly(ctx: SlideContext, child: Slide): boolean {
    if (child instanceof PlaceholderSlide) return false;
    const childCtx = this.contexts.get(child) as SlideContext;
    return childCtx.display.earlyOpacity < 1 && childCtx.mobjects.some(isEarly) && this.enabled(ctx.slide) && this.enabled(child);
  }

  private _consumeSkipNext(): boolean {
    const skip = this.skipNextPending;
    this.skipNextPending = false;
    return skip;
  }

  /** @internal Used by markup slides to honour skipped reveal steps. */
  consumeSkipNext(): boolean {
    return this._consumeSkipNext();
  }

  private _skipSubtree(slide: Slide): void {
    for (const descendant of walk(slide)) {
      const ctx = this.contexts.get(descendant) as SlideContext;
      ctx.visited = true;
      ctx.phase = 'skipped';
      ctx.returnSkipped = true;
    }
  }

  /**
   * Whether leaving `slide` zooms back to its parent: as the slide says when it says anything,
   * otherwise when no sibling is left to visit or the parent plays steps of its own before the
   * next one, so that the camera goes straight from one child to the next only when nothing
   * happens in between, and comes back after the last. A hidden parent is never returned to.
   */
  private _returnsToParent(slide: Slide): boolean {
    const parent = slide.parent;
    if (parent === null || parent.hidden) return false;
    if (slide.returnToParent !== null) return slide.returnToParent;
    const left = parent._children.some((sibling) => {
      if (sibling instanceof PlaceholderSlide || !this.enabled(sibling)) return false;
      return !(this.contexts.get(sibling) as SlideContext).visited;
    });
    return !left || parent.playsAfter(slide) === true;
  }

  /**
   * Which of its views a slide is at: as its program left it while the deck is recorded, else as
   * the stop the scene shows (or the clip it plays) left it, the last clip of that slide before it.
   */
  private _viewOf(ctx: SlideContext): number {
    const at = this.sceneClip ?? this.sceneStop;
    if (at === null) return ctx.slide.viewIndex;
    const clips = this.history.clips;
    for (let index = Math.min(at, clips.length - 1); index >= 0; index--) if (clips[index].slide === ctx.slide) return clips[index].view;
    return 0;
  }

  /**
   * @internal Pan the camera inside `ctx` to the view its slide is now at (a slide whose viewport
   * moves, at a step): recorded in the open clip as a camera move without fades.
   */
  pan(ctx: SlideContext, time: number, path: CameraTransition | null = null): void {
    this.comeBack(ctx);
    if (this.focused !== ctx || ctx.slide.hidden) return;
    const target = this.cameraTarget(ctx);
    if (time > 0) this.history.record(new FocusOp(this, ctx, ctx, target, time, path, true));
    else this.camera = target;
  }

  /**
   * @internal Bring the camera back to `ctx` before it plays or stops, when it stayed in a child
   * whose return was skipped only because other children were left (a construct program cannot
   * tell ahead that it plays steps of its own between two children).
   */
  comeBack(ctx: SlideContext): void {
    const from = ctx.stayedIn;
    if (from === null || this.active !== ctx || this.focused === ctx) return;
    this._focus(ctx, { returning: true, from });
  }

  /** The context the camera shows first: a hidden root's first child that will be a stop, else the root itself. */
  private _firstShown(rootCtx: SlideContext): SlideContext {
    let ctx = rootCtx;
    while (ctx.slide.hidden) {
      const child = ctx.slide._children.find((candidate) => !(candidate instanceof PlaceholderSlide) && this.enabled(candidate));
      if (!child) break;
      ctx = this.contexts.get(child) as SlideContext;
    }
    return ctx;
  }

  private _nextChild(ctx: SlideContext): Slide | null {
    while (ctx.autoChild !== null && (this.contexts.get(ctx.autoChild) as SlideContext).visited) {
      ctx.autoChild = ctx.autoChild.nextSibling;
    }
    const child = ctx.autoChild;
    if (child !== null) ctx.autoChild = child.nextSibling;
    return child;
  }

  /** Execute `root` and its descendants in resumable traversal order, recording clips. */
  async play(root: Slide): Promise<this> {
    if (this.root === null) await this.prepare(root);
    else if (this.root !== root) throw new Error('play must use the prepared root');
    const rootCtx = this.contexts.get(root) as SlideContext;
    rootCtx.display.contentOpacity = 1;
    rootCtx.display.earlyOpacity = 1;
    rootCtx.display.gridOpacity = rootCtx.display.backgrounds.length ? 1 : 0;
    rootCtx.display.sync(rootCtx.transform);
    this.camera = this.cameraTarget(this._firstShown(rootCtx));
    this.history.snapshot(-1);
    await this._enter(rootCtx, true);
    while (this.active !== null) {
      const ctx = this.active;
      let visit: Visit | null = null;
      if (ctx.program !== null) {
        const step = await ctx.program.next();
        if (step.done) ctx.program = null;
        else {
          if (!(step.value instanceof Visit)) throw new TypeError('Slide programs may yield only ctx.visit(child)');
          if (step.value.child.parent !== ctx.slide) throw new Error('A slide program can visit only its direct children');
          visit = step.value;
        }
      }
      if (visit === null && ctx.program === null) {
        const child = this._nextChild(ctx);
        if (child !== null) visit = new Visit(child);
      }
      if (visit !== null) {
        // What the parent has just played on its way to the visit (the step that visits the child)
        // shares its click with the child's caption, when the child has one to show first.
        const open = this.history.openClip;
        const shared = !this.history.openEmpty && open.kind === 'program' && open.slide === ctx.slide && this.focused === ctx && !this.skipNextPending
          && this.showsEarly(ctx, visit.child);
        if (!shared) this.boundary(ctx, 'program', { force: false });
        if (this._consumeSkipNext()) {
          this._skipSubtree(visit.child);
          continue;
        }
        if (visit.child instanceof PlaceholderSlide) {
          // A placeholder for an undefined slide is drawn but never a stop.
          this._skipSubtree(visit.child);
          continue;
        }
        const childCtx = this.contexts.get(visit.child) as SlideContext;
        if (this.showsEarly(ctx, visit.child)) {
          // The child's early members (step=-1) appear at a stop of the parent, right before the visit,
          // with the camera on the parent.
          this.comeBack(ctx);
          this.history.mark(ctx.slide, 'program');
          if (!shared) this.history.openClip.source = visit.child.placement ?? ctx.slide.source;
          this.history.record(new RevealOp(ctx, childCtx));
          this.boundary(ctx, 'program');
        }
        // Straight on to the next child: the camera stays away from this slide.
        ctx.stayedIn = null;
        await this._enter(childCtx);
        continue;
      }
      this.boundary(ctx, 'program', { force: false });
      ctx.phase = 'done';
      const parent = ctx.slide.parent;
      if (parent === null) {
        this.active = null;
        break;
      }
      this.active = this.contexts.get(parent) as SlideContext;
      const returns = this._returnsToParent(ctx.slide);
      ctx.returnSkipped = !returns || this._consumeSkipNext();
      // Skipped only for the siblings left (not by the child's choice or a skipNext): the parent may still need the camera back.
      this.active.stayedIn = !returns && ctx.slide.returnToParent === null && !parent.hidden ? ctx.slide : null;
      if (this.enabled(parent)) {
        if (!ctx.returnSkipped && (!this.selectedRender || this.focused !== this.active)) {
          this._focus(this.active, { returning: true, from: ctx.slide });
        } else if (!this.selectedRender) {
          this.history.mark(this.active.slide, 'program');
        }
      }
    }
    this.history.finish();
    if (this.startSlide !== null && !this.history.clips.some((clip) => clip.slide === this.startSlide && clip.kind === 'entry')) {
      throw new Error(`The starting slide ${this.startSlide.name} (start-here; startHere in code) was not visited: it may have been skipped`);
    }
    this._report('traversed', undefined, {
      index: this._visits,
      total: this.selectedRender ? this._renderSlides.size : this.contexts.size,
    });
    return this;
  }

  /** Serializable slide outline and clip metadata for the player. */
  navigation(): NavigationData {
    if (!this.root) throw new Error('No slide tree has been prepared');
    const shownParent = (slide: Slide): Slide | null => {
      let parent = slide.parent;
      while (parent && parent.hidden) parent = parent.parent;
      return parent;
    };
    return {
      version: 1,
      slides: [...walk(this.root)].filter((slide) => !slide.hidden).map((slide) => ({
        id: this._ids.get(slide) as number,
        name: slide.name,
        key: this._keys.get(slide) as string,
        parent: shownParent(slide) ? (this._ids.get(shownParent(slide) as Slide) as number) : null,
        placeholder: slide instanceof PlaceholderSlide || (this.selectedRender && !this._renderSlides.has(slide)),
        source: slide.source,
        placement: slide.placement,
      })),
      clips: this.history.clips.map((clip) => ({
        slide: this._ids.get(clip.slide as Slide) as number,
        kind: clip.kind,
        loop: clip.loop,
        autoNext: clip.autoNext,
        notes: clip.notes,
        rate: clip.playbackRate,
        duration: clip.duration,
        source: clip.source,
        ...(clip.view ? { view: clip.view } : {}),
      })),
      startSlide: this.startSlide ? (this._ids.get(this.startSlide) as number) : null,
      ...(() => {
        // A hidden slide named by a link (a PDF placed in a slide) goes to its first slide shown.
        const targets: Record<string, number> = {};
        for (const slide of walk(this.root as Slide)) {
          if (slide.linkId === null || !slide.hidden) continue;
          for (const inner of walk(slide)) {
            if (inner.hidden || !this.enabled(inner)) continue;
            targets[slide.linkId] = this._ids.get(inner) as number;
            break;
          }
        }
        return Object.keys(targets).length ? { targets } : {};
      })(),
    };
  }

  /**
   * Prepare every display for one render: culling, dirty syncs, stroke
   * scaling, opacity multipliers and draw order.
   */
  prepareRender(rendererWidth: number, rendererHeight: number, view: { min: Vec3; max: Vec3 }, cameraWidth: number): void {
    const focus = this._guided ? this.cameraFocus() : null;
    // Draw orders are stable: each slide owns a band of them, in the order the tree is walked, so
    // that a later sibling always draws over an earlier one (the pages of a document stacked in a
    // slide, say) whichever of the two changed last; a display numbers its members within its band.
    let index = 0;
    const pictureFor = this.pictureFor;
    // The slides drawn from pictures, and those inside them, which the pictures draw. The tree is
    // walked parents first, so a slide's parent has been decided before it.
    const covered = new Set<Slide>();
    for (const ctx of this.contexts.values()) {
      const bounds = ctx.transform.boundsOfCanvas(ctx.width * 2, ctx.height * 2);
      const outside =
        bounds.max[0] < view.min[0] || bounds.min[0] > view.max[0] || bounds.max[1] < view.min[1] || bounds.min[1] > view.max[1];
      ctx.display.setCulled(outside);
      // A hidden tile draws nothing of its slide, a fading one part of it, from its members.
      const share = tileShare(ctx.slide);
      ctx.display.setTileOpacity(share);
      const inside = ctx.slide.parent !== null && covered.has(ctx.slide.parent);
      ctx.display.setCovered(inside);
      const picture = inside || outside || share < 1 || !pictureFor ? null : pictureFor(ctx);
      ctx.display.usePicture(picture);
      if (inside || picture) covered.add(ctx.slide);
      let order = index * ORDER_BAND;
      ctx.display.prepareRender(rendererWidth, rendererHeight, cameraWidth, () => order++);
      if (focus && ctx.display.guides) {
        // The guides are those of the slide the camera is on: its dots, its frame and its children's frames.
        const own = this.guides && ctx === focus.ctx ? focus.near : 0;
        const child = this.guides && ctx.slide.parent !== null && ctx.slide.parent === focus.ctx?.slide ? focus.near : 0;
        ctx.display.guides.show(Math.max(own, child), own);
      }
      index += 1;
    }
    for (const ctx of this._framed().keys()) this._raiseFrames(ctx);
  }

  /** Where each slide's band ends: the band after its last descendant's, the walk being depth first. */
  private _subtreeEnd: Map<SlideContext, number> | null = null;

  /** The slides with drawn tile frames, and those frames, found once (most decks have none). */
  private _framedSlides: Map<SlideContext, Rectangle[]> | null = null;

  private _framed(): Map<SlideContext, Rectangle[]> {
    if (!this._framedSlides) {
      this._framedSlides = new Map();
      for (const ctx of this.contexts.values()) {
        const frames = ctx.slide._children.map((child) => child.viewport).filter((viewport): viewport is Rectangle => viewport !== null && SHOWN_FRAMES.has(viewport));
        if (frames.length) this._framedSlides.set(ctx, frames);
      }
    }
    return this._framedSlides;
  }

  /**
   * The drawn frames of a slide's tiles go over everything its children show, their own pages and
   * children included, and under what follows the slide: at the end of the bands of its subtree.
   */
  private _raiseFrames(ctx: SlideContext): void {
    const frames = this._framed().get(ctx);
    if (!frames) return;
    if (!this._subtreeEnd) {
      const order = [...this.contexts.values()];
      this._subtreeEnd = new Map(order.map((context, index) => [context, index + [...walk(context.slide)].filter((slide) => this.contexts.has(slide)).length]));
    }
    const end = (this._subtreeEnd.get(ctx) ?? 0) * ORDER_BAND;
    frames.forEach((frame, index) => {
      const order = end - frames.length + index;
      frame.getThreeObject().traverse((node) => {
        node.renderOrder = order;
      });
    });
  }

  /** The place of each slide in the draw order, the order `prepareRender` walks them in. */
  private _drawIndex: Map<SlideContext, number> | null = null;

  /**
   * @internal Prepare one slide's display for a render of its own (a picture of it): its strokes
   * sized for a renderer `rendererWidth × rendererHeight` CSS pixels whose camera is
   * `cameraWidth` world units wide, its members synchronized, and its draw order the one every
   * render gives it.
   */
  prepareDisplay(ctx: SlideContext, rendererWidth: number, rendererHeight: number, cameraWidth: number): void {
    if (!this._drawIndex) this._drawIndex = new Map([...this.contexts.values()].map((context, index) => [context, index]));
    let order = (this._drawIndex.get(ctx) ?? 0) * ORDER_BAND;
    ctx.display.prepareRender(rendererWidth, rendererHeight, cameraWidth, () => order++);
    this._raiseFrames(ctx);
  }
}

/** A slide as the outline shows it: its id, name, key, parent and source location. */
export interface NavigationSlide {
  id: number;
  name: string;
  key: string;
  parent: number | null;
  placeholder: boolean;
  /** Where the slide is defined and where its parent places it, for Markdown decks; absent in older recordings. */
  source?: SourceLocation | null;
  placement?: SourceLocation | null;
}

/** One recorded clip: the slide it belongs to, its kind, its duration and the options of the stop that opened it. */
export interface NavigationClip {
  slide: number;
  kind: ClipKind;
  loop: boolean;
  autoNext: boolean;
  notes: string;
  rate: number;
  duration: number;
  /** The source line the clip's stop shows, for Markdown decks; absent in older recordings. */
  source?: SourceLocation | null;
  /** Which of its views the clip's slide is at when it stops, for a slide whose viewport moves; absent means the first. */
  view?: number;
}

/** Everything the player needs to navigate a recorded deck: its slides, its clips and the starting slide. */
export interface NavigationData {
  version: 1;
  slides: NavigationSlide[];
  clips: NavigationClip[];
  startSlide: number | null;
  /**
   * The slides a link may name by an ID they do not list as a key: a document placed with
   * `[[pdf: file #id]]`, by its ID, stands for its first page shown (its slide's `id`).
   */
  targets?: Record<string, number>;
}
