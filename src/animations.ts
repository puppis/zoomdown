/**
 * Animations the markup can request by name: property animations (move,
 * rotate, scale, opacity, color), named effects, and entrance/exit styles.
 * They are ordinary engine animations, so clips, snapshots and replay treat
 * them like fades.
 */
import {
  Animation, ApplyWave, Circumscribe, Create, DrawBorderThenFill, Flash, FocusOn, GrowFromCenter, Indicate,
  ShrinkToCenter, Transform, Uncreate, VMobject, Wiggle, Write, type Mobject,
  easeInOutSine, easeInSine, easeOutSine, linear, rushFrom, rushInto, smooth, thereAndBack,
} from 'manim-web';
import { FIXED_COLORS } from './bridges';

/** An easing: progress in, eased progress out, both from 0 to 1. */
export type RateFunction = (t: number) => number;

/** Rate functions addressable from markup (`rate=`). */
export const RATE_FUNCTIONS: Record<string, RateFunction> = {
  smooth, linear, rush_into: rushInto, rush_from: rushFrom, there_and_back: thereAndBack,
  ease_in: easeInSine, ease_out: easeOutSine, ease_in_out: easeInOutSine,
};

/** The duration and rate function of an animation. */
export interface AnimationTiming {
  duration?: number;
  rateFunc?: RateFunction;
}

function timing(options: AnimationTiming): AnimationTiming {
  const result: AnimationTiming = {};
  if (options.duration !== undefined) result.duration = options.duration;
  if (options.rateFunc !== undefined) result.rateFunc = options.rateFunc;
  return result;
}

/** What an `animate` directive changes: a shift, a rotation, a scale, an opacity, a color. */
export interface PropertyTargets {
  /** Translation applied over the animation. */
  shift?: [number, number];
  /** Rotation about `about`, in radians, applied over the animation. */
  rotate?: number;
  /** Scale factor about `about`, applied over the animation. */
  scale?: number;
  /**
   * The point the rotation and the scale keep in place, where it stands at the start; it moves
   * with the shift. The element's center (as it is at each frame) when unset.
   */
  about?: [number, number];
  /** Final uniform opacity. */
  opacity?: number;
  /** Final color of every leaf. */
  color?: string;
}

function hexToRgb(color: string): [number, number, number] {
  const hex = color.replace('#', '');
  const digits = hex.length === 3 ? hex.split('').map((d) => d + d).join('') : hex;
  return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16) || 0) as [number, number, number];
}

function lerpColor(from: string, to: string, alpha: number): string {
  const a = hexToRgb(from);
  const b = hexToRgb(to);
  return '#' + a.map((c, i) => Math.round(c + (b[i] - c) * alpha).toString(16).padStart(2, '0')).join('').toUpperCase();
}

interface OpacityState { opacity: number; fill: number }

/**
 * What an element looked like at full opacity, its parts' stroke and fill opacities, before an
 * `opacity=` of its own lowered them: at opacity 0 nothing of it is left to scale up again, so an
 * animation to a higher opacity reaches this state times the target.
 */
export const FULL_OPACITY = new WeakMap<Mobject, Array<[Mobject, OpacityState]>>();

/** Interpolate position, rotation, scale, opacity and color from the state at `begin()`. */
export class PropertyAnimation extends Animation {
  /** The shift applied so far, in the slide's units: each step adds the difference, never measuring where the element is. */
  private _shifted: [number, number] = [0, 0];
  private _rotated = 0;
  private _scaled = 1;
  /** Each part's opacities at the start, and where they end. */
  private _opacities = new Map<Mobject, { start: OpacityState; end: OpacityState }>();
  private _colors = new Map<Mobject, string>();

  constructor(mobject: Mobject, readonly targets: PropertyTargets, options: AnimationTiming = {}) {
    super(mobject, { rateFunc: smooth, ...timing(options) });
  }

  override begin(): void {
    super.begin();
    this._shifted = [0, 0];
    this._rotated = 0;
    this._scaled = 1;
    this._opacities.clear();
    this._colors.clear();
    // At the target, each part keeps its share of the element's opacity: what it looked like at full
    // opacity, before an opacity of its own lowered it (at 0, nothing else is left), or what it has.
    // The element's own record, or that of the one element a turn wraps.
    const root = this.mobject.opacity;
    let own: Mobject = this.mobject;
    let record = FULL_OPACITY.get(own);
    while (!record && own.children.length === 1) {
      own = own.children[0] as Mobject;
      record = FULL_OPACITY.get(own);
    }
    const full = new Map(record ?? []);
    const target = this.targets.opacity;
    for (const member of this.mobject.getFamily()) {
      const start = { opacity: member.opacity, fill: member.fillOpacity };
      const base = full?.get(member);
      const end = target === undefined ? start
        : base ? { opacity: base.opacity * target, fill: base.fill * target }
        : root > 0 ? { opacity: start.opacity * (target / root), fill: start.fill * (target / root) }
        : { opacity: target, fill: start.fill };
      this._opacities.set(member, { start, end });
      // Halo bridges keep the background's color whatever color their path takes.
      if (member.children.length === 0 && !FIXED_COLORS.has(member)) this._colors.set(member, member.color);
    }
  }

  interpolate(alpha: number): void {
    const t = this.targets;
    const mobject = this.mobject;
    if (t.shift) {
      const want: [number, number] = [t.shift[0] * alpha, t.shift[1] * alpha];
      mobject.shift([want[0] - this._shifted[0], want[1] - this._shifted[1], 0]);
      this._shifted = want;
    }
    const about: [number, number, number] | undefined = t.about ? [t.about[0] + this._shifted[0], t.about[1] + this._shifted[1], 0] : undefined;
    if (t.rotate) {
      const want = t.rotate * alpha;
      mobject.rotate(want - this._rotated, about ? { aboutPoint: about } : undefined);
      this._rotated = want;
    }
    if (t.scale !== undefined && t.scale !== 1) {
      const want = 1 + (t.scale - 1) * alpha;
      mobject.scale(want / this._scaled, about ? { aboutPoint: about } : undefined);
      this._scaled = want;
    }
    if (t.opacity !== undefined) {
      for (const [member, { start, end }] of this._opacities) {
        member.opacity = start.opacity + (end.opacity - start.opacity) * alpha;
        if (member instanceof VMobject) member.setFillOpacity(start.fill + (end.fill - start.fill) * alpha);
      }
    }
    if (t.color) {
      for (const [member, start] of this._colors) member.setColor(lerpColor(start, t.color, alpha));
    }
  }

  override finish(): void {
    this.interpolate(1);
    super.finish();
  }
}

/** How geometry trembles: amplitude, rate and seed. */
export interface TrembleOptions extends AnimationTiming {
  /** Largest displacement of a point, in logical units; 0.04 by default. */
  amplitude?: number;
  /** How many times per second the points jump to new positions; 12 by default. */
  rate?: number;
  /** Seed of the random displacements; the same seed replays the same jitter. */
  seed?: number;
}

function mulberry(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(...values: number[]): number {
  let h = 2166136261;
  for (const value of values) {
    h ^= value & 0xffff;
    h = Math.imul(h, 16777619);
    h ^= value >>> 16;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Size of the random displacement lattice in logical units: nearby points move together. */
const TREMBLE_CELL = 0.3;

interface TrembleState {
  points: number[][];
  lengths: number[] | undefined;
}

/**
 * Make the control points of every vector member of a mobject vibrate: a few
 * times per second each point jumps to a new nearby position, with nearby
 * points moving together so that outlines wobble as if drawn by an unsteady
 * hand. The geometry is restored exactly when the animation ends.
 */
export class Tremble extends Animation {
  /** Random motion has no meaningful reverse; backward navigation jumps over it. */
  readonly irreversible = true;
  readonly amplitude: number;
  readonly rate: number;
  readonly seed: number;
  private readonly _states = new Map<VMobject, TrembleState>();
  private _frame = -1;

  constructor(mobject: Mobject, options: TrembleOptions = {}) {
    super(mobject, { duration: options.duration ?? 1, rateFunc: linear });
    this.amplitude = options.amplitude ?? 0.04;
    this.rate = options.rate ?? 12;
    this.seed = options.seed ?? 1;
    if (!Number.isFinite(this.amplitude) || this.amplitude < 0) throw new Error('Tremble amplitude must be a nonnegative number');
    if (!Number.isFinite(this.rate) || this.rate <= 0) throw new Error('Tremble rate must be positive');
  }

  override begin(): void {
    super.begin();
    this._states.clear();
    this._frame = -1;
    for (const member of this.mobject.getFamily()) {
      if (member instanceof VMobject && member.hasOwnPoints()) {
        this._states.set(member, { points: member.getLocalPoints(), lengths: member.getSubpathLengths() });
      }
    }
  }

  private _restore(): void {
    for (const [member, state] of this._states) {
      member.setPoints(state.points.map((p) => [...p]));
      member.setBaseSubpathLengths(state.lengths);
    }
  }

  interpolate(alpha: number): void {
    const frame = Math.floor(alpha * this.duration * this.rate);
    if (frame === this._frame) return;
    this._frame = frame;
    if (alpha >= 1) {
      this._restore();
      return;
    }
    const lattice = new Map<number, [number, number]>();
    const displacement = (ix: number, iy: number): [number, number] => {
      const key = ix * 73856093 + iy;
      let value = lattice.get(key);
      if (!value) {
        const random = mulberry(hash(this.seed, frame, ix, iy));
        value = [random() * 2 - 1, random() * 2 - 1];
        lattice.set(key, value);
      }
      return value;
    };
    const smooth01 = (t: number) => t * t * (3 - 2 * t);
    const offset = (x: number, y: number): [number, number] => {
      const gx = x / TREMBLE_CELL;
      const gy = y / TREMBLE_CELL;
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const tx = smooth01(gx - ix);
      const ty = smooth01(gy - iy);
      const result: [number, number] = [0, 0];
      for (const [cx, cy, weight] of [[ix, iy, (1 - tx) * (1 - ty)], [ix + 1, iy, tx * (1 - ty)], [ix, iy + 1, (1 - tx) * ty], [ix + 1, iy + 1, tx * ty]]) {
        const d = displacement(cx, cy);
        result[0] += d[0] * weight;
        result[1] += d[1] * weight;
      }
      return [result[0] * this.amplitude, result[1] * this.amplitude];
    };
    for (const [member, state] of this._states) {
      // The lattice is sampled near world positions, so separate shapes never wobble in unison.
      const center = member.getCenter();
      const points = state.points.map((p) => {
        const [dx, dy] = offset(p[0] + center[0], p[1] + center[1]);
        return [p[0] + dx, p[1] + dy, p[2]];
      });
      member.setPoints(points);
      member.setBaseSubpathLengths(state.lengths);
    }
  }

  override finish(): void {
    this._restore();
    super.finish();
  }

  override reset(): void {
    if (this._states.size) this._restore();
    super.reset();
  }
}

/** Effects addressable from markup (`[[effect: name #id ...]]`). */
export const EFFECT_NAMES = ['indicate', 'wiggle', 'circumscribe', 'flash', 'focus', 'grow', 'shrink', 'write', 'create', 'uncreate', 'draw', 'wave'] as const;
export type EffectName = (typeof EFFECT_NAMES)[number];

/** The options of an effect: color, scale and timing. */
export interface EffectOptions extends AnimationTiming {
  color?: string;
  scale?: number;
}

/** An effect of a deck's own: a function returning the animation that plays on a target. */
export type EffectFactory = (target: Mobject, options: EffectOptions) => Animation;

/** A module in an effects folder: `export default` the function, or a named `effect`. */
export interface EffectModule {
  default?: EffectFactory;
  effect?: EffectFactory;
}

/** The animation an effect module makes for `target`. */
export function effectFromModule(module: EffectModule, target: Mobject, options: EffectOptions = {}): Animation {
  const factory = module.effect ?? (typeof module.default === 'function' ? module.default : null);
  if (!factory) throw new Error('An effect module exports a function (default or `effect`) that returns an animation');
  return factory(target, options);
}

/** A built-in effect by name (`indicate`, `wiggle`, …) on a mobject, with its color, scale and timing. */
export function makeEffect(name: string, mobject: Mobject, options: EffectOptions = {}): Animation {
  const base = timing(options);
  const colored = options.color ? { color: options.color } : {};
  switch (name as EffectName) {
    case 'indicate': return new Indicate(mobject, { ...base, ...colored, ...(options.scale ? { scaleFactor: options.scale } : {}) });
    case 'wiggle': return new Wiggle(mobject, { ...base, ...(options.scale ? { scaleFactor: options.scale } : {}) });
    case 'circumscribe': return new Circumscribe(mobject, { ...base, ...colored });
    case 'flash': return new Flash(mobject, { ...base, ...colored, ...(options.scale ? { flashRadius: options.scale } : {}) });
    case 'focus': return new FocusOn(mobject, { ...base, ...colored });
    case 'grow': return new GrowFromCenter(mobject, base);
    case 'shrink': return new ShrinkToCenter(mobject, base);
    case 'write': return new Write(mobject, base);
    case 'create': return new Create(mobject, base);
    case 'uncreate': return new Uncreate(mobject, base);
    case 'draw': return new DrawBorderThenFill(mobject, base);
    case 'wave': return new ApplyWave(mobject, { ...base, ...(options.scale ? { amplitude: options.scale } : {}) });
    default: throw new Error(`Unknown effect ${JSON.stringify(name)}`);
  }
}

/** Entrance styles for `enter=` and exit styles for `exit=`. */
export const ENTER_STYLES = ['fade', 'grow', 'write', 'create', 'draw'] as const;
export const EXIT_STYLES = ['fade', 'shrink', 'uncreate'] as const;

/**
 * A fade in to the opacities an object's parts have of their own, or out from them, where the engine's
 * fades bring every part to 1 and leave every part at 0. The opacities are taken when the fade first
 * begins, as the deck is recorded, so a replay ends at them whatever an interrupted replay left behind,
 * and an object faded out leaves with them, so a fade that shows it again ends at them too.
 */
export class OpacityFade extends Animation {
  private _own: Array<[Mobject, number]> | null = null;

  constructor(mobject: Mobject, readonly entering: boolean, options: AnimationTiming = {}) {
    super(mobject, timing(options));
    this.remover = !entering;
  }

  override begin(): void {
    super.begin();
    // Parts before their own parts (a group passes its opacity on to its members).
    this._own ??= this.mobject.getFamily().map((member) => [member, member.opacity]);
    this.interpolate(0);
  }

  interpolate(alpha: number): void {
    const factor = this.entering ? alpha : 1 - alpha;
    for (const [member, own] of this._own ?? []) member.opacity = own * factor;
  }

  override finish(): void {
    this.interpolate(1);
    super.finish();
  }

  override cleanUpFromScene(scene: Parameters<Animation['cleanUpFromScene']>[0]): void {
    super.cleanUpFromScene(scene);
    // Out of the scene, a faded-out object takes its own opacities back.
    if (!this.entering) this.interpolate(0);
  }
}

/**
 * A tile shown or hidden at a click: what the child draws there, and the tile's frame if it has
 * one, fade in or out; the tile stays where it is, holding the child's place.
 */
export class TileFade extends Animation {
  private _from = 1;
  private _frame = 0;

  /** `framed`: the tile draws a frame of its own, which fades with it. */
  constructor(readonly tile: Mobject & { tileOpacity: number }, readonly entering: boolean, readonly framed: boolean, options: AnimationTiming = {}) {
    super(tile, timing(options));
  }

  override begin(): void {
    super.begin();
    this._from = this.tile.tileOpacity;
    // The frame's own opacity, which a hidden tile keeps for its next showing.
    if (this.framed) {
      this._frame = TILE_FRAMES.get(this.tile) ?? this.tile.opacity;
      TILE_FRAMES.set(this.tile, this._frame);
    }
  }

  interpolate(alpha: number): void {
    const share = this._from + ((this.entering ? 1 : 0) - this._from) * alpha;
    this.tile.tileOpacity = share;
    if (this.framed) this.tile.opacity = this._frame * share;
  }

  override finish(): void {
    this.interpolate(1);
    super.finish();
  }
}

/** The opacity of a drawn tile frame while its tile is hidden, given back when it shows again. */
const TILE_FRAMES = new WeakMap<Mobject, number>();

/**
 * The opacities each part of a group member has of its own, while the member is hidden in its
 * group (at opacity 0, still drawn with the group): the member's appearance brings them back.
 */
export const MEMBER_OPACITIES = new WeakMap<Mobject, Array<[Mobject, number]>>();

/** Hide a member in its group: its parts at opacity 0, their own opacities kept for its appearance. */
export function hideMember(mobject: Mobject): void {
  if (!MEMBER_OPACITIES.has(mobject)) MEMBER_OPACITIES.set(mobject, mobject.getFamily().map((part) => [part, part.opacity]));
  for (const part of mobject.getFamily()) part.opacity = 0;
}

/**
 * A group member shown or hidden in its group, which stays drawn as a whole: its parts fade to their
 * own opacities or to 0, and it never joins or leaves the slide's objects, which would break the group
 * up. Another style than a fade plays the named effect on the member, shown at its opacities.
 */
export class MemberFade extends Animation {
  private _own: Array<[Mobject, number]> | null = null;
  private readonly _inner: Animation | null;

  constructor(mobject: Mobject, readonly entering: boolean, options: AnimationTiming = {}, style = 'fade') {
    super(mobject, timing(options));
    this._inner = style === 'fade' || !style ? null : makeEffect(style, mobject, options);
    if (this._inner) this._inner.remover = false;
  }

  override begin(): void {
    super.begin();
    // The opacities to show it at: kept while it was hidden, else those it has now.
    this._own ??= MEMBER_OPACITIES.get(this.mobject) ?? this.mobject.getFamily().map((part) => [part, part.opacity]);
    if (!this.entering) MEMBER_OPACITIES.set(this.mobject, this._own);
    if (this._inner) {
      if (this.entering) this._set(1);
      this._inner.begin();
    } else this.interpolate(0);
  }

  private _set(factor: number): void {
    for (const [part, own] of this._own ?? []) part.opacity = own * factor;
  }

  interpolate(alpha: number): void {
    if (this._inner) this._inner.interpolate(alpha);
    else this._set(this.entering ? alpha : 1 - alpha);
  }

  override finish(): void {
    if (this._inner) this._inner.finish();
    this._set(this.entering ? 1 : 0);
    super.finish();
  }
}

/**
 * A transform that leaves the groups it touches whole: a member of a group stays in its group, which
 * stays one object of the slide. The source morphs into the target as the target looks when shown
 * (a member waiting for its step is at opacity 0), then hides as a member does, at opacity 0, and
 * the target shows at its own opacities. A source that is not a member (an element of the slide, a
 * copy) leaves the slide at the end, and a target that is not one joins it, as with a
 * ReplacementTransform, which would take members out of their groups.
 */
export class MemberMorph extends Transform {
  constructor(mobject: Mobject, target: Mobject, private readonly members: { source: boolean; target: boolean }, options: AnimationTiming = {}) {
    super(mobject, target, timing(options));
  }

  override begin(): void {
    const own = MEMBER_OPACITIES.get(this.target);
    // The look to morph into: the target's own opacities, which it waits without.
    if (own) for (const [part, opacity] of own) part.opacity = opacity;
    super.begin();
    if (own) for (const part of this.target.getFamily()) part.opacity = 0;
  }

  override finish(): void {
    super.finish();
    if (this.members.source) hideMember(this.mobject);
    const own = MEMBER_OPACITIES.get(this.target);
    if (this.members.target && own) for (const [part, opacity] of own) part.opacity = opacity;
  }

  override cleanUpFromScene(scene: Parameters<Transform['cleanUpFromScene']>[0]): void {
    if (!this.members.source) scene.remove(this.mobject);
    if (!this.members.target) scene.add(this.target);
  }
}

/** The animation of an element's appearance: a fade, or the named style. */
export function enterAnimation(style: string, mobject: Mobject, options: AnimationTiming = {}): Animation {
  if (style === 'fade' || !style) return new OpacityFade(mobject, true, options);
  return makeEffect(style, mobject, options);
}

/** The animation of an element's disappearance: a fade, or the named style. */
export function exitAnimation(style: string, mobject: Mobject, options: AnimationTiming = {}): Animation {
  if (style === 'fade' || !style) return new OpacityFade(mobject, false, options);
  return makeEffect(style, mobject, options);
}
