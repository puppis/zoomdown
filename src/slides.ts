/**
 * Lightweight slide declarations and stackless traversal.
 *
 * A slide is deliberately lighter than an engine Scene: it owns no renderer
 * or camera. Place children with `addChild` in the constructor, the deck
 * factory or the optional `declare` hook; override `build` to create content
 * and `construct` to play its program. Coordinates always refer to the
 * slide's fixed local canvas, independent of its scale, rotation or depth.
 */
import { Rectangle, Text, RED, type Mobject } from 'manim-web';
import { point, positive, type Vec3 } from './geometry';
import type { SlideContext } from './runtime';

/** The duration of a fade, in seconds, when neither the layout nor the directive says otherwise. */
export const DEFAULT_ANIMATION_TIME = 0.35;

/** Infer omitted canvas dimensions from the configured default proportions. */
export function resolveSize(
  width: number | null | undefined,
  height: number | null | undefined,
  defaultSize: readonly [number, number],
): [number, number] {
  const defaultWidth = positive(defaultSize[0], 'default logical size');
  const defaultHeight = positive(defaultSize[1], 'default logical size');
  if (width == null && height == null) return [defaultWidth, defaultHeight];
  let w = width == null ? null : positive(width, 'logical width');
  let h = height == null ? null : positive(height, 'logical height');
  if (w == null) w = positive((h as number) * defaultWidth / defaultHeight, 'logical width');
  if (h == null) h = positive(w * defaultHeight / defaultWidth, 'logical height');
  return [w, h];
}

/**
 * What a slide's `construct` may return: nothing, or the context itself (as `return ctx.stop()`
 * gives it); a promise of either, as an `async construct` returns; or an iterator of visits, as a
 * generator `*construct` or `async *construct` returns (see `Slide.construct`).
 */
export type ProgramResult =
  | void
  | SlideContext
  | Iterator<Visit, unknown, unknown>
  | AsyncIterator<Visit, unknown, unknown>
  | Promise<void | SlideContext>;

export type BuildCallback = (ctx: SlideContext) => void | Promise<void>;
export type ProgramCallback = (ctx: SlideContext) => ProgramResult;

/** What a slide is made with: its canvas, callbacks in place of subclassing, and the flags of its visit. */
export interface SlideOptions {
  /** Logical `[width, height]`; use this tuple or the width/height keys. */
  size?: readonly [number, number];
  width?: number;
  height?: number;
  /** Callback used instead of subclassing `build`. */
  build?: BuildCallback;
  /** Callback used instead of subclassing `construct`. */
  program?: ProgramCallback;
  /**
   * Zoom back to the parent after this slide, before the next stop, even when a sibling follows at
   * once. By default the camera goes straight from one child to the next, and comes back to the
   * parent only before a step of the parent's own and after the last child. `false` changes
   * nothing: the default applies.
   */
  forceReturn?: boolean;
  /** Leave this slide straight for the next stop, never zooming back to its parent; `false` changes nothing. */
  skipReturn?: boolean;
  /** The return choice itself, for code that computes it: `true` (as `forceReturn`), `false` (as `skipReturn`) or null (the default). */
  returnToParent?: boolean | null;
  /**
   * Never a stop of its own: playback runs straight into its first child and leaves its last
   * child without coming back. The root of a flat sequence of pages is hidden; the camera is
   * never shown its canvas.
   */
  hidden?: boolean;
  /** Select this slide for a partial render. */
  onlyThis?: boolean;
  /** Open playback at this slide's first entry. At most one slide may enable it. */
  startHere?: boolean;
  /** How the camera moves into and out of this slide: `cut` replaces the view at once, `zoom`
   * animates; it governs the move into this slide, and unset follows the presenter's `transition`. */
  transition?: TransitionMode | null;
  /** Show this slide's content before its first visit instead of fading it in on entry. */
  preview?: boolean;
  /** Draw the slide for its design, with a frame and faint dots at its coordinates; unset, as its parent. Never in an export. */
  debug?: boolean | null;
  /** Cover what lies around its frame while the camera rests on it (see the presenter's `letterbox`); unset, as the presenter says. */
  letterbox?: boolean | null;
  /** Lightweight topology callback receiving this slide. */
  declare?: (slide: Slide) => void;
}

/** Camera behaviour between slides: an animated zoom or an instant cut, as between PDF pages. */
/** `zoom`, `cut`, or the name of a camera transition of the deck's own (a module in its transitions folders). */
export type TransitionMode = 'zoom' | 'cut' | (string & {});

/**
 * A place in the deck's source: the document (a URL under the preview server, a path, or ''
 * when unknown) and a one-based line. Editors use it to jump between a line and the stop
 * that shows it.
 */
export interface SourceLocation {
  file: string;
  line: number;
  /** For what a component wrote: the line of its use in a file of the deck, where a stop points. */
  use?: SourceLocation;
}

export const TRANSITION_MODES: readonly TransitionMode[] = ['zoom', 'cut'];

/**
 * The return choice of a slide from its options: `forceReturn: true` zooms back, `skipReturn: true`
 * goes straight on, `returnToParent` says it outright; undefined when none of them decides
 * (`forceReturn: false` and `skipReturn: false` decide nothing).
 */
function returnChoice(options: { forceReturn?: boolean; skipReturn?: boolean; returnToParent?: boolean | null }): boolean | null | undefined {
  if (options.forceReturn && options.skipReturn) throw new Error('forceReturn and skipReturn contradict each other; set one of them');
  const flag = options.forceReturn ? true : options.skipReturn ? false : undefined;
  if (flag !== undefined && options.returnToParent !== undefined && options.returnToParent !== flag) {
    throw new Error(`returnToParent: ${options.returnToParent} contradicts ${flag ? 'forceReturn' : 'skipReturn'}; set one of them`);
  }
  return flag ?? options.returnToParent;
}

function checkTransition(mode: TransitionMode | null | undefined): TransitionMode | null {
  if (mode == null) return null;
  if (!TRANSITION_MODES.includes(mode) && !/^[A-Za-z_][\w-]*$/.test(mode)) throw new Error('transition must be zoom, cut, or the name of a camera transition');
  return mode;
}

export interface PlacementStyle {
  strokeColor?: string;
  strokeOpacity?: number;
  strokeWidth?: number;
  fillColor?: string;
  fillOpacity?: number;
}

/** Where and how a child slide sits in its parent's canvas, and the flags of its visit. */
export interface AddChildOptions extends PlacementStyle {
  /** Center in the parent's logical coordinates. */
  center?: ArrayLike<number>;
  width?: number;
  height?: number;
  /** Rotation in radians. */
  angle?: number;
  onlyThis?: boolean;
  startHere?: boolean;
  forceReturn?: boolean;
  skipReturn?: boolean;
  returnToParent?: boolean | null;
  transition?: TransitionMode | null;
  preview?: boolean;
  debug?: boolean | null;
}

/** A logical canvas and resumable program in a presentation tree. */
export class Slide {
  /** Default logical `[width, height]`; override in a subclass, e.g. `[16, 12]`. */
  static defaultSize: readonly [number, number] = [16, 9];

  name: string;
  width: number;
  height: number;
  /** Whether leaving this slide zooms back to its parent: `true` always, `false` never, null as the default rule says (see `SlideOptions.forceReturn`). */
  returnToParent: boolean | null;
  /** Never a stop of its own; see `SlideOptions.hidden`. */
  hidden: boolean;

  /**
   * The presenter's notes for a stop of this slide, as Markdown: for the whole slide (`null`,
   * the entry and the return) or for one of its steps. Shown on the companion tablet only.
   */
  stopNotes(_step: number | null): string {
    return '';
  }
  onlyThis: boolean;
  startHere: boolean;
  transition: TransitionMode | null;
  /** Content visible before the first visit (a tile on an overview, say). */
  preview: boolean;
  /** Drawn for its design, with a frame and faint dots at its coordinates; null follows the parent. */
  debug: boolean | null;
  /** Covered around its frame while the camera rests on it; null follows the presenter's `letterbox`. */
  letterbox: boolean | null;
  /**
   * Whether the coordinates its author writes start at its top-left corner with y downward, as a
   * deck's do; a slide written in code takes manim-web's, from its center with y upward.
   */
  get cornerCoordinates(): boolean {
    return false;
  }
  /** Where the slide is defined in the deck's source, when it was written in Markdown. */
  source: SourceLocation | null = null;
  /** Where the parent places the slide (its `[[include: …]]` line), when written in Markdown. */
  placement: SourceLocation | null = null;
  /**
   * The ID a deck gave a slide that has no markup of its own, a document placed with
   * `[[pdf: file #id]]`: a link to `#slide=id` goes to its first stop.
   */
  linkId: string | null = null;
  parent: Slide | null = null;
  nextSibling: Slide | null = null;
  /** Invisible engine rectangle placing this slide in its parent's canvas. */
  viewport: Rectangle | null = null;
  /** @internal */
  _children: Slide[] = [];
  /** @internal */
  _frozen = false;
  private readonly _declareCallback: ((slide: Slide) => void) | null;
  private readonly _buildCallback: BuildCallback | null;
  private readonly _programCallback: ProgramCallback | null;

  constructor(name?: string | null, options: SlideOptions = {}) {
    this.name = String(name ?? (this.constructor as typeof Slide).name);
    if (!this.name.trim()) throw new Error('Slide name must not be empty');
    let { width, height } = options;
    if (options.size != null) {
      if (width != null || height != null) throw new Error('Specify size or width/height, not both');
      [width, height] = options.size;
    }
    [this.width, this.height] = resolveSize(width, height, (this.constructor as typeof Slide).defaultSize);
    this.returnToParent = returnChoice(options) ?? null;
    this.hidden = Boolean(options.hidden);
    this.onlyThis = Boolean(options.onlyThis);
    this.startHere = Boolean(options.startHere);
    this.transition = checkTransition(options.transition);
    this.preview = Boolean(options.preview);
    this.debug = options.debug ?? null;
    this.letterbox = options.letterbox ?? null;
    this._declareCallback = options.declare ?? null;
    this._buildCallback = options.build ?? null;
    this._programCallback = options.program ?? null;
  }

  /** Whether leaving this slide always zooms back to its parent; clearing it brings back the default. */
  get forceReturn(): boolean {
    return this.returnToParent === true;
  }

  set forceReturn(value: boolean) {
    if (value) this.returnToParent = true;
    else if (this.returnToParent === true) this.returnToParent = null;
  }

  /** Whether leaving this slide skips the zoom back to its parent; clearing it brings back the default. */
  get skipReturn(): boolean {
    return this.returnToParent === false;
  }

  set skipReturn(value: boolean) {
    if (value) this.returnToParent = false;
    else if (this.returnToParent === false) this.returnToParent = null;
  }

  /**
   * Whether this slide plays steps of its own after leaving `child` and before visiting another
   * child: then leaving `child` zooms back here first, even with children left to visit. Null when
   * the slide cannot tell ahead (a construct program decides as it runs); the camera then comes
   * back as soon as the program plays or stops while it is still in the child.
   */
  playsAfter(child: Slide): boolean | null {
    void child;
    return null;
  }

  /** Duration of automatic content and grid fades, in seconds. */
  get fadeTime(): number {
    return DEFAULT_ANIMATION_TIME;
  }

  /** Direct children in presentation order. */
  get children(): readonly Slide[] {
    return [...this._children];
  }

  /**
   * Place `child` in this slide's logical coordinates. Pass an instance or a
   * Slide subclass constructible without arguments. One omitted dimension
   * preserves the child's canvas aspect ratio; both letterbox the canvas.
   */
  addChild(child: Slide | (new () => Slide), options: AddChildOptions = {}): Slide {
    if (this._frozen) throw new Error('Slide topology is frozen during presentation');
    if (typeof child === 'function') child = new child();
    if (!(child instanceof Slide)) throw new TypeError('child must be a Slide instance or subclass');
    if (child._frozen || child.parent !== null) throw new Error('A slide can belong to only one presentation and parent');
    for (let ancestor: Slide | null = this; ancestor !== null; ancestor = ancestor.parent) {
      if (ancestor === child) throw new Error('Slide trees cannot contain cycles');
    }
    if (options.onlyThis != null) child.onlyThis = Boolean(options.onlyThis);
    if (options.startHere != null) child.startHere = Boolean(options.startHere);
    const returns = returnChoice(options);
    if (returns !== undefined) child.returnToParent = returns;
    if (options.transition !== undefined) child.transition = checkTransition(options.transition);
    if (options.preview !== undefined) child.preview = Boolean(options.preview);
    if (options.debug !== undefined) child.debug = options.debug;
    let { width, height } = options;
    if (width == null && height == null) width = this.width / 2;
    if (width == null) width = positive(height as number, 'height') * child.width / child.height;
    if (height == null) height = positive(width, 'width') * child.height / child.width;
    const angle = Number(options.angle ?? 0);
    if (!Number.isFinite(angle)) throw new Error('angle must be finite');
    const viewport = new TileRectangle({
      width: positive(width, 'width'),
      height: positive(height, 'height'),
      color: options.strokeColor ?? '#FFFFFF',
      fillOpacity: options.fillOpacity ?? 0,
      strokeWidth: options.strokeWidth ?? 4,
    });
    viewport.setStrokeOpacity(options.strokeOpacity ?? 0);
    if ((options.strokeOpacity ?? 0) > 0) SHOWN_FRAMES.add(viewport);
    if (options.fillColor !== undefined) viewport.fillColor = options.fillColor;
    if (angle !== 0) viewport.rotate(angle);
    viewport.moveTo(point(options.center ?? [0, 0, 0]));
    child.viewport = viewport;
    if (this._children.length) this._children[this._children.length - 1].nextSibling = child;
    this._children.push(child);
    child.parent = this;
    return child;
  }

  /**
   * Settle the size of the canvas before the parent places the slide, once, before `build`: a
   * slide whose viewport moves lays itself out then, its canvas the union of the views it moves
   * through. Nothing to do for most slides.
   */
  prepareCanvas(): void | Promise<void> {}

  /**
   * The part of the canvas the camera shows on this slide at its view `view` (see `viewIndex`), in
   * its canvas coordinates (from the center, y upward), or null for the whole canvas.
   */
  cameraView(_view: number): { center: [number, number]; width: number; height: number } | null {
    return null;
  }

  /** How many views the slide has: one, unless its viewport moves. */
  get viewCount(): number {
    return 1;
  }

  /** Which of its views the slide is at while its program plays: 0, the first, unless its viewport moved. */
  get viewIndex(): number {
    return 0;
  }

  /** Declare children once before resource preparation and selection. */
  declare(): void {
    if (this._declareCallback) this._declareCallback(this);
  }

  /**
   * Make what the slide shows: its objects (`ctx.add`) and its child slides (`addChild`). Runs
   * once, when the deck opens, before any `construct`, never during the talk.
   */
  build(ctx: SlideContext): void | Promise<void> {
    if (this._buildCallback) return this._buildCallback(ctx);
  }

  /**
   * The slide's program. It runs once, when the deck opens, after every `build`, never during the
   * talk: in this preparation pass the program plays at once, unseen, while what each `ctx.play`
   * and `ctx.wait` does is recorded, and each `ctx.stop()` ends a step there. During the talk the
   * player replays the recorded steps, one per click. A generator (`*construct` or
   * `async *construct`) may `yield ctx.visit(child)`: the camera visits that child at this point
   * (zooming in, playing the child's steps and its own children's, coming back before this program
   * plays or stops again), then the program goes on after the `yield`. The children it does not
   * visit so are visited after it ends, in the order they were added.
   */
  construct(ctx: SlideContext): ProgramResult {
    if (this._programCallback) return this._programCallback(ctx);
  }
}

/** The four world-space corners of a viewport rectangle in engine path order. */
export function viewportCorners(viewport: Rectangle): Vec3[] {
  const pts = viewport.getPoints();
  if (pts.length < 10) throw new Error('Slide viewport must remain a finite Rectangle');
  return [0, 3, 6, 9].map((i) => [pts[i][0], pts[i][1], pts[i][2]] as Vec3);
}

/** Create an unfilled red natural-canvas outline with a native-text label. */
export function buildPlaceholder(ctx: SlideContext, label: string): void {
  const outline = new Rectangle({ width: ctx.width, height: ctx.height, fillOpacity: 0, color: RED, strokeWidth: 3 });
  const text = new Text({ text: label, color: ctx.foreground, fontSize: 24 });
  const width = text.getWidth();
  const height = text.getHeight();
  if (width > 0 && height > 0) {
    text.scale(Math.min((ctx.width * 0.8) / width, (ctx.height * 0.4) / height, 1));
  }
  ctx.add(outline as Mobject, text as Mobject);
}

/** A reusable unfilled red outline for content that is not ready yet. */
export class PlaceholderSlide extends Slide {
  label: string;

  constructor(name = 'Unfinished slide', options: SlideOptions & { label?: string } = {}) {
    const { label, ...rest } = options;
    super(name, rest);
    this.label = label ?? this.name;
  }

  override build(ctx: SlideContext): void {
    buildPlaceholder(ctx, this.label);
  }
}

/** A request yielded by a slide program to visit one direct child. */
export class Visit {
  constructor(readonly child: Slide) {}
}

/** Resolve the optional starting slide, rejecting ambiguous declarations. */
export function startingSlide(root: Slide): Slide | null {
  const selected = [...walk(root)].filter((slide) => slide.startHere);
  if (selected.length > 1) {
    throw new Error('At most one slide may be the starting one (start-here; startHere in code): ' + selected.map((f) => f.name).join(', '));
  }
  return selected[0] ?? null;
}

/** Yield a slide tree in preorder using parent and sibling links only. */
/**
 * The frames of tiles that are drawn (a stroke opacity given when the child was added): they draw
 * over what the parent's children show, so that a child with an opaque page does not hide its frame.
 */
export const SHOWN_FRAMES = new WeakSet<Rectangle>();

/**
 * A tile: the rectangle of the parent where a child is drawn, and how much of the child shows
 * there, 1 unless the parent hides the tile at a click (0 once hidden, between the two while it
 * fades). A stop records it with the rectangle, so that going back shows the tile again.
 */
export class TileRectangle extends Rectangle {
  tileOpacity = 1;

  captureExtra(): unknown {
    return this.tileOpacity;
  }

  restoreExtra(value: unknown): void {
    this.tileOpacity = Number(value);
  }
}

/** How much of a slide shows through the tiles that hold it: its own tile's share times its parent's. */
export function tileShare(slide: Slide): number {
  let share = 1;
  for (let at: Slide | null = slide; at !== null && share > 0; at = at.parent) share *= at.viewport instanceof TileRectangle ? at.viewport.tileOpacity : 1;
  return share;
}

export function* walk(root: Slide): Generator<Slide> {
  let node: Slide | null = root;
  while (node !== null) {
    yield node;
    if (node._children.length) {
      node = node._children[0];
      continue;
    }
    while (node !== root && node.nextSibling === null) node = node.parent as Slide;
    node = node === root ? null : node.nextSibling;
  }
}

/** How the pages of a flat document are laid out side by side under their hidden root. */
export interface PageSequenceOptions {
  /** Name of the hidden root in code that lists the tree; never shown. */
  name?: string;
  /** Distance between page centers, as a multiple of the largest page side; 3 by default. */
  spacing?: number;
  /**
   * Pages stacked at one place instead of a row, as a document is read: the first page shows
   * from the start, every next one appears over the previous when it is visited.
   */
  stack?: boolean;
}

/**
 * Arrange `pages` as a flat document: a hidden root places them side by side, far enough apart
 * that no page is ever in view with another, and playback cuts from each to the next, first to
 * last, without a stop or a zoom at the root (a move whose nearest common ancestor is hidden is a
 * cut unless a slide asks for a zoom). A page shows at once instead of fading in, and keeps its
 * own children and their zooms. This is what a Markdown document without includes and a PDF become.
 */
export function pageSequence(pages: readonly Slide[], options: PageSequenceOptions = {}): Slide {
  if (!pages.length) throw new Error('A sequence of pages needs at least one page');
  for (const page of pages) if (page.parent !== null) throw new Error('A page of a sequence cannot have a parent already');
  // Three times the largest page between centers by default: a view padded around a page of any proportions never reaches the next.
  const unit = Math.max(...pages.map((page) => Math.max(page.width, page.height)));
  const spacing = positive(options.spacing ?? 3, 'spacing') * unit;
  const root = new Slide(options.name ?? 'Pages', {
    width: options.stack ? Math.max(...pages.map((page) => page.width)) : spacing * pages.length,
    height: Math.max(...pages.map((page) => page.height)),
    hidden: true,
  });
  pages.forEach((page, index) => {
    page.preview = options.stack ? index === 0 : true;
    const center: [number, number, number] = options.stack ? [0, 0, 0] : [(index - (pages.length - 1) / 2) * spacing, 0, 0];
    root.addChild(page, { center, width: page.width, height: page.height });
  });
  return root;
}
