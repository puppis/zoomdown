/**
 * Compiled markup slides, the slide builder that links them into a tree, and
 * imports of code-authored slides into markup decks.
 */
import { Group, MoveAlongPath, Rectangle, ReplacementTransform, type Animation, type Mobject } from 'manim-web';
import { sketchSeed, type OutlineMobject } from '../sketch';
import { ENTER_STYLES as BUILT_IN_ENTER, EXIT_STYLES as BUILT_IN_EXIT, MemberFade, MemberMorph, PropertyAnimation, RATE_FUNCTIONS, TileFade, Tremble, enterAnimation, exitAnimation, hideMember, makeEffect, type PropertyTargets } from '../animations';
import { Slide, PlaceholderSlide, SHOWN_FRAMES, TileRectangle, pageSequence, resolveSize, startingSlide, type SourceLocation, type TransitionMode } from '../slides';
import type { ArtworkModule } from '../icons';
import type { EffectModule } from '../animations';
import type { ChartModule } from '../charts';
import type { DirectiveModule } from '../directives';
import { LINKED_OBJECTS, SOURCE_OBJECTS } from '../links';
import { RasterImage, RasterMovie } from '../raster';
import { VideoClip, VideoPlay } from '../video';
import { IframeHost } from './iframe';
import { DelayedAnimation, TRANSFORM_COPIES, type CameraState, type SlideContext } from '../runtime';
import { markEarly, setSourceRank } from '../display';
import { BRIDGE_PATHS, findBridges, withBridges, type BridgePath } from '../bridges';
import {
  ALIGNMENTS, ATTACHMENTS, CONNECTIONS, EFFECT_NAMES, ENTER_STYLES, EXIT_STYLES, HORIZONTAL_POSITION, NEIGHBORS, POSITION_REFERENCES, TEXT_LIKE, VERTICAL_POSITION, textReference, type Attributes,
  ActionSpec, ALIGN_BLOCK, type AlignSpec, AnimationStep, ElementSpec, placedChildren, EventSpec, GroupSpec, CodeSlideSpec, INCLUDE_ROW, IncludeSpec, LayoutSpec, MarkupDocument, MarkupError, NextSpec, TableSpec,
  SkipNextSpec, SlideItem, SlideSpec, StepChange, SLIDE_EDGES, attachmentTargets, childKey, connectionEnd, numberValue, parseAt, parseColor, parseTremble, positionTargets,
  elementStep, roleStyledKeys, trackList, trackSize, trackWidths, type TrackSize,
  stepValue, holdsFrame,
} from './ast';
import { LatexError, type MacroDefinition } from './latex';
import { HOVER_PIECES, StyledLine, markLines, textLines, type SharedColumns, type TextLines } from './text';
import { ASTTransformer } from './parser';
import {
  LOCAL_FRAME, LayoutConfig, MarkupRenderer, anchorPoint, applyOpacity, canvasAxis, centeredAnchor, elementAnchor, looseOutlines, onCanvas, placeRelative, referenced, slideFrame, turnElement, unionRect, type Frame, type ListItemMobject, type OriginMobject, type PartsMobject, slideEdges, frameEdges, isEdge, scaleAbout,
} from './renderer';

/** Slide classes by name, as `[[include: Name]]` finds them. */
export type SlideNamespace = Record<string, unknown>;

/** Build what the item on `line` draws: an error in one of its formulas names that line. */
/** An element, an include or a subslide of one scope, as the layout places it. */
interface FlowNode {
  index: number;
  item: ElementSpec | IncludeSpec | CodeSlideSpec;
  obj: Mobject;
  /** The indent a list gives it, right of its column. */
  indent: number;
  explicit: boolean;
  position: [number, number, number] | null;
  /** Placed at its own points or at a coordinate's point, which the flow does not change. */
  fixed: boolean;
  textLike: boolean;
  anchor: string;
  tight: boolean;
  /** What it has in common with the texts written right before and after it, without a blank line; null for none. */
  run: object | null;
  /** For a group whose members reference what is outside it: those ids, which it waits for, made where it stands. */
  outward: Set<string> | null;
  /** Whether the flow sets its horizontal and its vertical position: no option of its own does. */
  flowX: boolean;
  flowY: boolean;
  /** The element the flow places it after, or null at the start of the flow. */
  after: FlowNode | null;
  /**
   * The block placed by a point written just before it, when it is a text with an x alone: right of
   * that block, it starts a column beside it, at the same top.
   */
  besideOf: FlowNode | null;
  /** Whether it stands beside the block before, as `besideOf` allowed once both were placed. */
  beside: boolean;
  /** What the flow knows of it once it is placed: its column's left edge and width, its bottom and its lines. */
  next: { left: number; width: number; bottom: number; lines: TextLines | null; tight: boolean; run: object | null } | null;
}

/** The blocks the flow goes on after wherever they are placed; pictures and drawings it passes over. */
const FLOW_BLOCKS = new Set(['text', 'math', 'code', 'table', 'chart', 'group', 'grid', 'stack', 'columns', 'multicol']);

/** The anchors on an element's left side, by which a block placed out of the flow starts a column. */
const LEFT_ANCHORS = new Set(['left', 'top-left', 'bottom-left', 'left-baseline', 'origin']);

/** Whether an element is placed by an anchor of its own off its left side, named by anchor= or at=: it stands aside. */
function placedAside(item: ElementSpec | IncludeSpec | CodeSlideSpec): boolean {
  // A relation that sets its right edge: left of something, its right edges aligned, or past a
  // left corner (`left-of=#RIGHTMOST`, a block against the right margin).
  if (RIGHT_END_RELATIONS.some((key) => key in item.attributes)) return true;
  const at = 'at' in item.attributes ? parseAt(item.attributes.at, item.line) : null;
  // Without an anchor of its own an element stands by its top-left corner, a left one.
  const named = at?.anchor ?? item.attributes.anchor;
  return named !== undefined && named !== null && !LEFT_ANCHORS.has(named);
}

/** The relations that place an element by its right end. */
const RIGHT_END_RELATIONS = ['left-of', 'right-aligned', 'above-left-of', 'below-left-of'];

/** The options that set an element's horizontal position (a direction sets both), and its vertical one. */
/** A block written as such (not a caption of the parent's view, nor made by a tile or a drawing), which may head a column. */
function columnHead(item: ElementSpec | IncludeSpec | CodeSlideSpec): boolean {
  return item instanceof ElementSpec && FLOW_BLOCKS.has(item.kind) && item.role === null && item.attributes.step !== '-1';
}

/**
 * Whether a block is placed by a point: a `y` or `at=` a point, by its left edge, and no relative
 * constraint; a text placed against another element (a picture's caption) is not.
 */
function placedAtPoint(item: ElementSpec | IncludeSpec | CodeSlideSpec): boolean {
  const attrs = item.attributes;
  if (Object.keys(attrs).some((key) => POSITION_REFERENCES.has(key)) || placedAside(item)) return false;
  return 'y' in attrs || ('at' in attrs && 'point' in parseAt(attrs.at, item.line).target);
}

// Every direction sets both coordinates: a straight one centers the element across it.
const SETS_X = (key: string) => key in NEIGHBORS || key === 'left-aligned' || key === 'right-aligned';
const SETS_Y = (key: string) => key in NEIGHBORS || key === 'top-aligned' || key === 'bottom-aligned' || key === 'baseline-aligned';

/** What a layout container's arrangement made: its box, top-left at the origin, and everything it placed. */
interface Arranged {
  box: Mobject;
  objects: Mobject[];
}

/** The content of a cell, made at the origin: its objects and their box. */
interface Cell {
  items: SlideItem[];
  span: number;
  objects: Mobject[];
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Move objects together, with the outlines they stand for and do not draw. */
function moveObjects(objects: readonly Mobject[], delta: [number, number, number]): void {
  if (!delta[0] && !delta[1]) return;
  for (const obj of objects) {
    obj.shift(delta);
    for (const loose of looseOutlines(obj)) loose.shift(delta);
  }
}

/** An undrawn box of a layout container, `width` by `height`, its top-left corner at `(left, top)`. */
function layoutBox(left: number, top: number, width: number, height: number): Mobject {
  // A stroke, though never drawn: the engine aligns a rectangle without one by its center (alignTo).
  const box = new Rectangle({ width: Math.max(width, 1e-3), height: Math.max(height, 1e-3), fillOpacity: 0, strokeWidth: 1 });
  box.setStrokeOpacity(0);
  box.moveTo([left + Math.max(width, 1e-3) / 2, top - Math.max(height, 1e-3) / 2, 0]);
  return box as unknown as Mobject;
}

/** Whether an item is placed by a layout as a block: not a directive, a connection, an attachment or a verdict, which go with what they name. */
function laidOut(item: SlideItem): item is ElementSpec | IncludeSpec | CodeSlideSpec {
  if (item instanceof IncludeSpec || item instanceof CodeSlideSpec) return true;
  return item instanceof ElementSpec && item.verdictOf === null && !CONNECTIONS.has(item.kind) && !ATTACHMENTS.has(item.kind);
}

/** Whether a made element draws nothing at all, an empty group, which has no place to stand. */
function drawsNothing(obj: Mobject): boolean {
  return obj instanceof Group && obj.isEmpty();
}

async function located<T>(line: number, build: () => Promise<T>): Promise<T> {
  try {
    return await build();
  } catch (error) {
    if (error instanceof LatexError) throw new MarkupError(error.message, line);
    throw error;
  }
}

function instantiateSlide(spec: CodeSlideSpec, namespace: SlideNamespace | null): Slide {
  if (!namespace) throw new MarkupError('Children written in code need slide classes; pass `classes` to the markup deck', spec.line);
  const parts = spec.className.split('.');
  if (!(parts[0] in namespace)) throw new MarkupError(`Unknown class ${JSON.stringify(spec.className)}`, spec.line);
  let candidate: unknown = namespace[parts[0]];
  for (const part of parts.slice(1)) {
    if (typeof candidate !== 'object' || candidate === null || !(part in candidate)) {
      throw new MarkupError(`Unknown class ${JSON.stringify(spec.className)}`, spec.line);
    }
    candidate = (candidate as Record<string, unknown>)[part];
  }
  if (typeof candidate !== 'function' || !(candidate.prototype instanceof Slide)) {
    throw new MarkupError(`Class ${JSON.stringify(spec.className)} must be a Slide subclass`, spec.line);
  }
  let child: unknown;
  try {
    child = new (candidate as new () => Slide)();
  } catch (error) {
    throw new MarkupError(`Class ${JSON.stringify(spec.className)} must be constructible without arguments (${(error as Error).message})`, spec.line);
  }
  if (!(child instanceof Slide) || child.parent !== null || child._frozen) {
    throw new MarkupError(`Class ${JSON.stringify(spec.className)} must create a fresh unattached Slide`, spec.line);
  }
  return child;
}

/** The return choice `force-return` or `skip-return` makes; undefined when neither is true, which leaves the default. */
function returnChoice(attrs: Record<string, string>): boolean | undefined {
  if (attrs.force_return === 'true') return true;
  if (attrs.skip_return === 'true') return false;
  return undefined;
}

/**
 * The objects a scope's references see: its own elements, then the elements inside its groups at
 * any depth, which stand where their group put them.
 */
/**
 * The ids a group's members reference outside it, at any depth: what they are placed against, the
 * ends of their arrows and lines, what their braces, boxes and blobs enclose. Its own edges, corners
 * and center are its own.
 */
function outwardReferences(group: GroupSpec): Set<string> {
  const inside = new Set<string>();
  const referenced = new Set<string>();
  const walk = (items: readonly SlideItem[]): void => {
    for (const member of items) {
      if (member instanceof IncludeSpec) {
        inside.add(member.target);
        for (const id of positionTargets(member)) referenced.add(id);
        continue;
      }
      if (!(member instanceof ElementSpec)) continue;
      inside.add(member.id);
      for (const id of positionTargets(member)) referenced.add(id);
      if (CONNECTIONS.has(member.kind)) {
        for (const key of ['from', 'to']) {
          const end = connectionEnd(member.attributes[key], member.line);
          if (!Array.isArray(end)) referenced.add(end.id);
        }
      }
      if (ATTACHMENTS.has(member.kind)) for (const id of attachmentTargets(member)) referenced.add(id);
      if (member instanceof GroupSpec) walk(member.items);
    }
  };
  walk(group.items);
  return new Set([...referenced].filter((id) => !inside.has(id) && !SLIDE_EDGES.has(id)));
}

class Reach extends Map<string, Mobject> {
  constructor(private readonly own: Map<string, Mobject>, private readonly inner: (id: string) => Mobject | undefined) {
    super();
  }

  override get(id: string): Mobject | undefined {
    return this.own.get(id) ?? this.inner(id);
  }

  override has(id: string): boolean {
    return this.own.has(id) || this.inner(id) !== undefined;
  }
}

/** A compiled markup component using normal local membership and child calls. */
/** One view of a slide whose viewport moves: the top-left corner of its box in the slide's coordinates, the step it comes at, and how its pan is timed. */
interface ViewBox {
  step: number;
  x: number;
  y: number;
  runTime: number | null;
  rate: string | null;
}

/** Whether an item is placed against the slide's own names, which name the viewport of its step. */
function namesViewport(item: ElementSpec | IncludeSpec | CodeSlideSpec): boolean {
  const attrs = item.attributes;
  for (const [key, value] of Object.entries(attrs)) {
    if (POSITION_REFERENCES.has(key) && value.startsWith('#') && SLIDE_EDGES.has(textReference(value.slice(1)).id)) return true;
  }
  if ('at' in attrs) {
    const at = parseAt(attrs.at, item.line);
    if ('id' in at.target && SLIDE_EDGES.has(at.target.id)) return true;
  }
  return false;
}

/**
 * The views of a slide whose viewport moves, worked out as its layout goes: each move places a
 * box of the first view's size by the relations elements use, an axis it does not mention kept
 * where the view before left it. A view is computed when an element placed against the viewport
 * of its step needs it, the elements its moves name placed first.
 */
class ViewportPlan {
  readonly views: ViewBox[] = [{ step: 0, x: 0, y: 0, runTime: null, rate: null }];
  /** What a name stands for, as the layout knows it, and whether its element is placed yet. */
  objects: ReadonlyMap<string, Mobject> = new Map();
  placed: (id: string) => boolean = () => true;
  private _next = 0;

  constructor(
    private readonly moves: ReadonlyArray<{ step: number; props: Attributes; line: number; runTime: number | null; rate: string | null }>,
    readonly width: number,
    readonly height: number,
    private readonly frame: Frame,
  ) {}

  /** The elements the moves up to `step` are placed against, which an element of that step placed against the viewport waits for. */
  needs(step: number): string[] {
    const ids: string[] = [];
    for (const move of this.moves) {
      if (move.step > step) break;
      for (const [key, value] of Object.entries(move.props)) {
        if (POSITION_REFERENCES.has(key) && value.startsWith('#')) ids.push(textReference(value.slice(1)).id);
      }
      if ('at' in move.props) {
        const at = parseAt(move.props.at, move.line);
        if ('id' in at.target) ids.push(at.target.id);
      }
    }
    return ids.filter((id) => !SLIDE_EDGES.has(id));
  }

  /** The view the audience sees at `step`: the last one that comes at it or before. */
  at(step: number): ViewBox {
    while (this._next < this.moves.length && this.moves[this._next].step <= step) this._compute(this.moves[this._next++]);
    let found = this.views[0];
    for (const view of this.views) if (view.step <= step) found = view;
    return found;
  }

  /** Every view, once the whole slide is placed. */
  finish(): ViewBox[] {
    this.at(Infinity);
    return this.views;
  }

  /** The slide's own names for a view: its edges, corners and center, and the whole box. */
  edges(view: ViewBox): Map<string, Mobject> {
    const unit = this.frame.unit ?? 1;
    return frameEdges({ ...this.frame, x: this.frame.x + view.x * unit, y: this.frame.y - view.y * unit }, this.width, this.height);
  }

  private _compute(move: { step: number; props: Attributes; line: number; runTime: number | null; rate: string | null }): void {
    const before = this.views[this.views.length - 1];
    const own = this.edges(before);
    const unit = this.frame.unit ?? 1;
    const find = (reference: { id: string; text?: boolean }): Mobject => {
      const edge = own.get(reference.id);
      if (edge) return edge;
      if (!this.placed(reference.id)) {
        throw new MarkupError(`The viewport move of step ${move.step} is placed against #${reference.id}, which is placed against the viewport of that step or a later one: place one of them otherwise`, move.line);
      }
      const obj = referenced(this.objects, reference);
      if (!obj) throw new MarkupError(`Unknown move-viewport reference #${reference.id}`, move.line);
      return obj;
    };
    // A box in the slide's coordinates, from its top-left corner, y downward.
    const box = (obj: Mobject) => ({
      left: (obj.getLeft()[0] - this.frame.x) / unit,
      right: (obj.getRight()[0] - this.frame.x) / unit,
      top: (this.frame.y - obj.getTop()[1]) / unit,
      bottom: (this.frame.y - obj.getBottom()[1]) / unit,
    });
    const props = move.props;
    const [w, h] = [this.width, this.height];
    let { x, y } = before;
    const buff = Number(props.buff ?? 0);
    for (const [key, [across, up]] of Object.entries(NEIGHBORS)) {
      if (!(key in props)) continue;
      const r = box(find(textReference(props[key].slice(1))));
      if (across > 0) x = r.right + buff;
      if (across < 0) x = r.left - buff - w;
      if (up < 0) y = r.bottom + buff;
      if (up > 0) y = r.top - buff - h;
    }
    for (const [key, [across, up]] of Object.entries(ALIGNMENTS)) {
      if (!(key in props)) continue;
      const r = box(find(textReference(props[key].slice(1))));
      if (across < 0) x = r.left;
      if (across > 0) x = r.right - w;
      if (up > 0) y = r.top;
      if (up < 0) y = r.bottom - h;
    }
    if ('x' in props) x = Number(props.x);
    if ('y' in props) y = Number(props.y);
    if ('at' in props) {
      const at = parseAt(props.at, move.line);
      let point: [number, number];
      if ('point' in at.target) point = [at.target.point[0], at.target.point[1]];
      else {
        const target = find(at.target);
        const p = anchorPoint(target, at.target.anchor ?? 'center');
        point = [(p[0] - this.frame.x) / unit, (this.frame.y - p[1]) / unit];
      }
      const anchor = at.anchor ?? 'top-left';
      const fx = anchor.includes('left') ? 0 : anchor.includes('right') ? 1 : 0.5;
      const fy = anchor.includes('top') ? 0 : anchor.includes('bottom') ? 1 : 0.5;
      x = point[0] - fx * w;
      y = point[1] - fy * h;
    }
    x += Number(props.dx ?? 0);
    y += Number(props.dy ?? 0);
    if (x < -1e-6 || y < -1e-6) {
      throw new MarkupError(`This move puts the viewport ${y < -1e-6 ? 'above' : 'left of'} the slide's first view: a viewport moves right or down from it, the slide's coordinates starting at its first view's top-left corner`, move.line);
    }
    this.views.push({ step: move.step, x: Math.max(0, x), y: Math.max(0, y), runTime: move.runTime, rate: move.rate });
  }
}

/**
 * What opens a popup on a slide: an element with `hover=#id`, a run of a text's words (the
 * `index`th of `line.hovers`), or a formula inside a text. `key` names it within its slide, the
 * same each time the deck loads, for the talks that record it.
 */
export interface HoverTrigger {
  key: string;
  popup: string;
  object: Mobject;
  line?: StyledLine;
  index?: number;
}

/** A popup's shape, which is not on its slide until the pointer rests on what opens it. */
export type PopupMobject = Mobject & { markupPopup?: 'follows' | 'placed' };

/**
 * What opens the popups of a slide: elements with `hover=#id`, then, inside each element that is
 * not a group (a group's members are found as such), its runs of words and formulas that do.
 */
function hoverTriggers(items: readonly SlideItem[], elements: ReadonlyMap<string, Mobject>): HoverTrigger[] {
  const found: HoverTrigger[] = [];
  const visit = (list: readonly SlideItem[]): void => {
    for (const item of list) {
      if (!(item instanceof ElementSpec)) continue;
      const obj = elements.get(item.id);
      if (obj && !item.popup) {
        const own = item.attributes.hover?.trim().replace(/^#/, '');
        if (own) found.push({ key: item.id, popup: own, object: obj });
        // Only a text with words that open a popup is looked into, so that a deck without popups pays nothing.
        if (!(item instanceof GroupSpec) && (item instanceof TableSpec ? item.rows.flat(2) : item.spans).some((span) => span.hover)) {
          let n = 0;
          for (const member of obj.getFamily()) {
            if (member instanceof StyledLine) member.hovers.forEach((box, index) => found.push({ key: `${item.id}~${n++}`, popup: box.popup, object: member, line: member, index }));
            const piece = HOVER_PIECES.get(member);
            if (piece) found.push({ key: `${item.id}~${n++}`, popup: piece, object: member });
          }
        }
      }
      if (item instanceof GroupSpec) visit(item.items);
    }
  };
  visit(items);
  return found;
}

export class MarkupSlide extends Slide {
  readonly spec: SlideSpec;
  readonly renderer: MarkupRenderer;
  readonly animationSteps: AnimationStep[];
  readonly elements = new Map<string, Mobject>();
  /** What opens the slide's popups, found when it is built. */
  hoverTriggers: HoverTrigger[] = [];
  readonly movies = new Map<string, RasterMovie | VideoPlay>();
  readonly components = new Map<string, Slide>();
  /** Where a line of the parsed document was written (the document itself, or an imported file). */
  readonly locate: (line: number) => SourceLocation;
  /** The distance from the slide's top edge to the top of its first flowing block (`flow-top`, the layout margin by default). */
  readonly flowTop: number;
  /** The distance from the slide's left edge to the left edge of its flow (`flow-left`, the layout margin by default). */
  readonly flowLeft: number;
  /** The members of its groups, at any depth, each shown when its group first is or not (it shows at a later step). */
  private readonly _members = new Map<string, boolean>();
  /** Whether each member is shown, as the slide's steps play. */
  private _shown = new Map<string, boolean>();
  /** The lines a graph or a timeline made, each with its container's box and unit: they are drawn in its frame. */
  private readonly _framed = new Map<ElementSpec, { box: Mobject; unit: number }>();
  /** The boxes of the layout containers and drawing blocks, by id, for what refers to one from outside its group. */
  private readonly _boxes = new Map<string, Mobject>();
  /** The size of the slide's first view, which a moving viewport keeps: the canvas may grow past it. */
  readonly viewSize: readonly [number, number];
  /** The `[[move-viewport: …]]` of the slide, in the order of their steps. */
  private readonly _moves: Array<{ step: number; props: Attributes; line: number; runTime: number | null; rate: string | null }>;
  /** The views the viewport moves through, the first at step 0 (one alone when it never moves). */
  private _views: ViewBox[] = [{ step: 0, x: 0, y: 0, runTime: null, rate: null }];
  /** The view the camera is on, while the slide's program plays. */
  private _view = 0;
  /** The layout, made once: early, when the parent places a slide whose viewport moves. */
  private _prepared: Promise<void> | null = null;

  constructor(spec: SlideSpec, options: { renderer: MarkupRenderer; locate?: (line: number) => SourceLocation }) {
    const heading = spec.items.find((item): item is ElementSpec => item instanceof ElementSpec && item.level > 0);
    const title = heading ? heading.spans.map((s) => s.content).join('') : spec.id;
    super(spec.attributes.title ?? title, {
      size: resolveSize(
        numberValue(spec.attributes, 'width', spec.line),
        numberValue(spec.attributes, 'height', spec.line),
        options.renderer.layout.defaultSlideSize,
      ),
      onlyThis: (spec.attributes.only_this ?? 'false') === 'true',
      startHere: (spec.attributes.start_here ?? 'false') === 'true',
      transition: (spec.attributes.transition as TransitionMode | undefined) ?? null,
      preview: (spec.attributes.preview ?? 'false') === 'true',
      debug: (spec.attributes.debug ?? 'false') === 'true',
      letterbox: spec.attributes.letterbox === undefined ? null : spec.attributes.letterbox === 'true',
    });
    this.spec = spec;
    this.renderer = options.renderer;
    this.locate = options.locate ?? ((line) => ({ file: '', line }));
    this.source = this.locate(spec.line);
    this.animationSteps = new ASTTransformer().plan(spec);
    const margin = this.renderer.layout.margin;
    this.flowTop = numberValue(spec.attributes, 'flow_top', spec.line, margin) as number;
    this.flowLeft = numberValue(spec.attributes, 'flow_left', spec.line, margin) as number;
    if (this.flowTop < 0 || this.flowTop >= this.height) throw new MarkupError(`flow-top must be nonnegative and less than the slide's height, ${this.height}`, spec.line);
    if (this.flowLeft < 0 || this.flowLeft >= this.width) throw new MarkupError(`flow-left must be nonnegative and less than the slide's width, ${this.width}`, spec.line);
    this.viewSize = [this.width, this.height];
    this._moves = this.animationSteps.flatMap((step) => step.changes
      .filter((change) => change.action === 'move_viewport')
      .map((change) => ({ step: step.number, props: change.props ?? {}, line: change.line ?? step.line, runTime: change.runTime ?? null, rate: change.rate ?? null })));
  }

  /** Whether the slide's viewport moves at some step: its canvas is then the union of its views. */
  get movesViewport(): boolean {
    return this._moves.length > 0;
  }

  /** The views the viewport moves through: the top-left corner of each in the slide's coordinates, and its step. */
  get views(): ReadonlyArray<{ step: number; x: number; y: number }> {
    return this._views;
  }

  override get viewIndex(): number {
    return this._view;
  }

  override get viewCount(): number {
    return this._views.length;
  }

  override cameraView(index: number): { center: [number, number]; width: number; height: number } | null {
    if (!this._moves.length) return null;
    const view = this._views[index] ?? this._views[0];
    const [w, h] = this.viewSize;
    return { center: [view.x + w / 2 - this.width / 2, this.height / 2 - view.y - h / 2], width: w, height: h };
  }

  /** A slide whose viewport moves lays itself out before its parent places it, to give its whole extent. */
  override prepareCanvas(): void | Promise<void> {
    if (this._moves.length) return this._prepare();
  }

  private _prepare(): Promise<void> {
    this._prepared ??= this._layoutCanvas();
    return this._prepared;
  }

  /** A deck's coordinates start at the slide's top-left corner, y downward. */
  override get cornerCoordinates(): boolean {
    return true;
  }

  override get fadeTime(): number {
    return this.renderer.layout.animationTime;
  }

  /** The `::: notes` of the slide, and of the step, for the tablet. */
  override stopNotes(step: number | null): string {
    return this.spec.notesFor(step);
  }

  /** A stop of this slide's program, whose clip shows the notes of `step` on the tablet. */
  private _stop(ctx: SlideContext, step: number): void {
    ctx.stop();
    const clip = ctx.completedStop();
    if (!clip.notes) clip.notes = this.stopNotes(step);
  }

  /**
   * Load the deck's effects the slide plays, then lay out its content and its children's tiles in
   * its canvas; a slide whose viewport moves then knows its views, and its canvas becomes their
   * union.
   */
  private async _layoutCanvas(): Promise<void> {
    const layout = this.renderer.layout;
    // Effects of the deck's own, played by name or as enter and exit styles, load now: they are
    // made later, when their step plays, without waiting.
    for (const step of this.animationSteps) {
      for (const change of step.changes) {
        const name = change.action === 'effect' ? change.name : change.action === 'show' || change.action === 'hide' ? change.style : undefined;
        const builtIn = change.action === 'effect' ? EFFECT_NAMES : change.action === 'show' ? ENTER_STYLES : EXIT_STYLES;
        if (!name || builtIn.has(name)) continue;
        if (!(await this.renderer.effect(name))) {
          const what = change.action === 'effect' ? 'effect' : change.action === 'show' ? 'enter style' : 'exit style';
          throw new MarkupError(`Unknown ${what} ${JSON.stringify(name)}: not ${[...builtIn].join(', ')} and no ${name}.js or ${name}.ts in the deck's effects folders`, this.spec.line);
        }
      }
    }
    // Children whose viewport moves know their whole extent before their tiles are placed here.
    for (const child of this.components.values()) if (child instanceof MarkupSlide && child.movesViewport) await child._prepare();
    // The flow starts `flowTop` below the top edge and `flowLeft` right of the left edge, and its
    // paragraphs wrap at the right margin.
    const available = this.width - this.flowLeft - layout.margin;
    if (available <= 0) {
      const message = 'flow_left' in this.spec.attributes ? 'flow-left must leave room before the right margin' : 'Canvas width must exceed twice the layout margin';
      throw new MarkupError(message, this.spec.line);
    }
    // The slide's coordinates start at its top-left corner, y downward; so does its flow, at
    // (flow-left, flow-top).
    const frame = slideFrame(this.width, this.height);
    const views = this._moves.length ? new ViewportPlan(this._moves, this.width, this.height, frame) : undefined;
    await this._layout(
      this.spec.items,
      // The flow ends a margin above the bottom edge: a row of PDFs that fills the width is no taller.
      { left: frame.x + this.flowLeft, top: frame.y - this.flowTop, width: available, local: new Map(), frame, views, bottom: frame.y - this.height + layout.margin },
      (index, item) => (this.components.get(childKey(index, item)) as Slide).viewport as Mobject,
    );
    if (views) this._extend(views.finish());
  }

  /**
   * The canvas of a slide whose viewport moves: the union of its views, its top-left corner the
   * first view's, so that the slide's coordinates do not change. What the layout placed moves with
   * the canvas's center, and the tile on the parent grows to the whole extent, at the scale the
   * include gave the first view.
   */
  private _extend(views: ViewBox[]): void {
    this._views = views;
    const [w, h] = this.viewSize;
    const width = Math.max(...views.map((view) => view.x + w));
    const height = Math.max(...views.map((view) => view.y + h));
    if (width <= w + 1e-9 && height <= h + 1e-9) return;
    const objects: Mobject[] = [];
    this.spec.items.forEach((item, index) => {
      if (item instanceof ElementSpec && !(item instanceof LayoutSpec)) {
        const obj = this.elements.get(item.id);
        if (obj) objects.push(obj);
      } else if (item instanceof IncludeSpec || item instanceof CodeSlideSpec) {
        const tile = this.components.get(childKey(index, item))?.viewport;
        if (tile) objects.push(tile as Mobject);
      }
    });
    // Each object once, and none inside another, which moves with it.
    const inside = new Set<Mobject>();
    const unique = [...new Set(objects)];
    for (const obj of unique) for (const member of obj.getFamily().slice(1)) inside.add(member);
    moveObjects(unique.filter((obj) => !inside.has(obj)), [-(width - w) / 2, (height - h) / 2, 0]);
    this.width = width;
    this.height = height;
    const tile = this.viewport as unknown as Rectangle | null;
    if (tile) {
      const scale = tile.getWidth() / w;
      tile.setWidth(width * scale);
      tile.setHeight(height * scale);
    }
  }

  /** Lay out content and component previews once in this logical canvas. */
  override async build(ctx: SlideContext): Promise<void> {
    await this._prepare();
    // Elements draw in source order, whichever click reveals each one; popups over all of them.
    const count = this.spec.items.length;
    for (const [rank, item] of this.spec.items.entries()) {
      if (item instanceof ElementSpec && this.elements.has(item.id)) setSourceRank(this.elements.get(item.id) as Mobject, item.popup ? count + rank : rank);
    }
    const focused: Mobject[] = [];
    for (const item of this.spec.items) {
      // A layout container is not drawn: what it holds is.
      if (!(item instanceof ElementSpec) || item instanceof LayoutSpec) continue;
      const appear = elementStep(item.attributes, item.line);
      if (appear > 0) continue;
      const obj = this.elements.get(item.id) as Mobject;
      // A popup waits off the slide until the pointer rests on what opens it (see the player's hover layer).
      if (item.popup) {
        (obj as PopupMobject).markupPopup = item.popup;
        continue;
      }
      if (item.attributes.focus_only === 'true') {
        focused.push(obj);
        continue;
      }
      // step=-1: shown in the parent's view before this slide is first visited, outside the entry fade.
      if (appear < 0) markEarly(obj);
      ctx.add(obj);
    }
    if (focused.length) {
      // Share the focus-faded background layer with coordinate grids.
      ctx.display.backgrounds = [...focused, ...ctx.display.backgrounds];
    }
    for (const [id, obj] of this.elements) ctx.objects[id] = obj;
    // A member shown after its group waits in it at opacity 0, the group drawn as a whole.
    const waiting = (group: GroupSpec, appearing: number): void => {
      for (const member of group.items) {
        if (!(member instanceof ElementSpec)) continue;
        const own = elementStep(member.attributes, member.line);
        this._members.set(member.id, own <= appearing);
        const obj = this.elements.get(member.id);
        if (own > appearing && obj) hideMember(obj);
        if (member instanceof GroupSpec) waiting(member, Math.max(own, appearing));
      }
    };
    for (const item of this.spec.items) if (item instanceof GroupSpec) waiting(item, elementStep(item.attributes, item.line));
    this.hoverTriggers = hoverTriggers(this.spec.items, this.elements);
  }

  /** The shape of the popup `id`, if the slide has one by that name. */
  popup(id: string): PopupMobject | null {
    const obj = this.elements.get(id) as PopupMobject | undefined;
    return obj?.markupPopup ? obj : null;
  }

  /**
   * Place a popup that goes by what opens it, `trigger`, whose box on the slide is `box`: by its
   * own placement against `#HOVERED` (`right-of=#HOVERED`, `at=top-left:#HOVERED.bottom-right`), or
   * below it, left-aligned with it (`above` it instead). An element of the slide itself stands for
   * itself (texts line up as lines of type); anything else, a run of words or a member of a group,
   * for its box. Returns whether the popup was placed by default, which the player may turn above
   * when there is no room below.
   */
  placePopup(trigger: HoverTrigger, box: { left: number; right: number; top: number; bottom: number }, above = false): 'default' | 'own' {
    const spec = this.spec.items.find((item): item is ElementSpec => item instanceof ElementSpec && item.id === trigger.popup);
    const obj = this.elements.get(trigger.popup);
    if (!spec || !obj) return 'own';
    const standing = trigger.line === undefined && this.spec.items.some((item) => item instanceof ElementSpec && item.id === trigger.key);
    const hovered: Mobject = standing
      ? trigger.object
      : new Rectangle({ width: Math.max(box.right - box.left, 1e-6), height: Math.max(box.top - box.bottom, 1e-6) }).moveTo([(box.left + box.right) / 2, (box.top + box.bottom) / 2, 0]);
    const placement = spec.popupPlacement ?? { [above ? 'above' : 'below']: '#HOVERED', 'left-aligned': '#HOVERED' };
    const item = Object.assign(Object.create(Object.getPrototypeOf(spec) as object) as ElementSpec, spec, { attributes: { ...placement } });
    const objects = new Map(this.elements);
    objects.set('HOVERED', hovered);
    const layout = this.renderer.layout;
    placeRelative(item, obj, objects, layout.gap, layout.textAnchor, layout.margin, slideFrame(this.width, this.height));
    return spec.popupPlacement ? 'own' : 'default';
  }

  /**
   * Flow, explicit, relative and offset placement of `items` inside one
   * coordinate scope (the slide canvas or a group), then attachments and
   * connections. Objects are recorded in `scope.local` and `this.elements`.
   */
  private async _layout(
    items: SlideItem[],
    scope: { left: number; top: number; width: number; local: Map<string, Mobject>; edges?: boolean; frame?: Frame; frameSize?: [number, number]; outer?: ReadonlyMap<string, Mobject>; views?: ViewportPlan; onDemand?: ReadonlySet<SlideItem>; bottom?: number },
    viewportOf: ((index: number, item: IncludeSpec | CodeSlideSpec) => Mobject) | null,
  ): Promise<void> {
    const layout = this.renderer.layout;
    // Where the scope's coordinates start: the slide's top-left corner, or a group's or a cell's
    // own origin, where its flow starts; y grows downward in both.
    const frame = scope.frame ?? LOCAL_FRAME;
    // What the flow knows of the element it goes on after: where its column starts (its left edge,
    // less the indent a list gave it), where it ends, and its lines when it is text. Paragraphs
    // follow one another with their baselines `layout.paragraphSpacing` interlines apart, as in
    // LaTeX; a text and any other block keep the space two paragraphs have between their lines;
    // two other blocks keep `layout.gap`.
    const paragraphGap = (lines: TextLines) => Math.max(0, layout.paragraphSpacing * lines.interline - lines.ascent - lines.descent);
    const elements = new Map<string, ElementSpec>();
    // Where the text of the last item of each depth starts, right of its marker's left edge: the
    // blocks that continue an item (indented under it in the source) flow under its text.
    const textColumns: number[] = [];
    const pointShapes = ['polyline', 'polygon', 'arc'];
    // Where an element with outlines it does not draw stood when it was made, so that they follow it.
    const madeAt = new Map<Mobject, [number, number, number]>();
    const nodes: FlowNode[] = [];
    // The slide's edges and center, which the elements of its canvas may be placed against; a group's
    // elements may not, its coordinates being its own.
    if (scope.edges !== false) {
      // The edges, corners and center of the scope's frame: the slide's canvas, or a group's frame
      // (its width, and its height when it gives one), which its elements may be placed against.
      const edges = scope.frameSize ? frameEdges(frame, scope.frameSize[0], scope.frameSize[1]) : viewportOf ? slideEdges(this.width, this.height) : null;
      if (edges) for (const [name, line] of edges) scope.local.set(name, line);
    }
    const documentRows = viewportOf ? this._shareRows(items, scope.width, viewportOf) : new Map<IncludeSpec, IncludeSpec[]>();
    // What a layout container holds it places itself, when the layout reaches it.
    const held = new Set<SlideItem>();
    for (const item of items) if (item instanceof LayoutSpec) for (const member of item.contents()) held.add(member);
    // A container's box, where its arrangement left it, and everything it placed, which follows it.
    const followers = new Map<Mobject, { at: [number, number, number]; objects: Mobject[] }>();
    // The width a text wraps at, less its indent, and the columns its `::: align` block shares.
    const indentOf = (item: ElementSpec) => (item.list ? item.list.depth * layout.listIndent + (item.list.marker ? 0 : textColumns[item.list.depth] ?? layout.listIndent) : 0);
    const shared = new Map<AlignSpec, SharedColumns>();
    const columnsOf = async (item: ElementSpec): Promise<{ columns?: SharedColumns }> => {
      const align = item.align;
      if (!align) return {};
      let columns = shared.get(align);
      if (!columns) {
        const rows = items.filter((other): other is ElementSpec => other instanceof ElementSpec && other.align === align);
        columns = await located(align.line, () => this.renderer.columns(rows.map((row) => ({ element: row, maxWidth: Math.max(scope.width - indentOf(row), 0.5) })), align.gap));
        shared.set(align, columns);
      }
      return { columns };
    };
    // The node of the item written just before (directives aside), or null when that item makes none.
    let written: FlowNode | null = null;
    for (const [index, item] of items.entries()) {
      if (item instanceof EventSpec || item instanceof ActionSpec || item instanceof NextSpec || item instanceof SkipNextSpec) continue;
      if (held.has(item)) continue;
      if (item instanceof ElementSpec && (CONNECTIONS.has(item.kind) || ATTACHMENTS.has(item.kind))) {
        written = null;
        continue;
      }
      let obj: Mobject;
      let explicit: boolean;
      let position: [number, number, number] | null;
      let fixedShape = false;
      let outward: Set<string> | null = null;
      // Nested list items flow indented by their depth and wrap within the remaining width; the
      // blocks that continue an item start where its text does, past its bullet or number.
      const list = item instanceof ElementSpec ? item.list : null;
      const indent = item instanceof ElementSpec ? indentOf(item) : 0;
      if (item instanceof IncludeSpec || item instanceof CodeSlideSpec) {
        if (!viewportOf) throw new MarkupError('Groups cannot contain includes or children written in code here', item.line);
        obj = viewportOf(index, item);
        explicit = 'x' in item.attributes || 'y' in item.attributes;
        position = [Number(item.attributes.x ?? 0), Number(item.attributes.y ?? 0), 0];
      } else if (item instanceof LayoutSpec) {
        const arranged = await this._arrange(item, scope, viewportOf);
        obj = arranged.box;
        followers.set(obj, { at: obj.getCenter() as [number, number, number], objects: arranged.objects });
        scope.local.set(item.id, obj);
        this._boxes.set(item.id, obj);
        elements.set(item.id, item);
        explicit = item.position !== null;
        position = item.position;
      } else {
        // A verdict wraps at its tile's width, unless it has a width of its own.
        const tile = item.verdictOf !== null && viewportOf ? this._tile(items, item.verdictOf, viewportOf) : null;
        const wrap = tile ? tile.getWidth() : Math.max(scope.width - indent, 0.5);
        const columns = await columnsOf(item);
        // A group whose members reference what is outside it is made once that is placed, where it stands.
        outward = item instanceof GroupSpec ? outwardReferences(item) : null;
        if (outward && !outward.size) outward = null;
        obj = item instanceof GroupSpec ? (outward ? new Group() : await this._buildGroup(item, scope.width, viewportOf)) : await located(item.line, () => this.renderer.make(item, wrap, { ...columns, frame }));
        if (!(item instanceof GroupSpec) && drawsNothing(obj)) {
          throw new MarkupError(item.kind === 'code' ? 'This listing has no lines: write one, or leave the listing out' : 'This element draws nothing: give it some text, or &nbsp; for a blank line', item.line);
        }
        if (list?.marker) textColumns[list.depth] = (obj as ListItemMobject).markupTextColumn ?? layout.listIndent;
        this._register(item, obj, scope.local);
        elements.set(item.id, item);
        if (looseOutlines(obj).length) madeAt.set(obj, obj.getCenter() as [number, number, number]);
        if (obj instanceof IframeHost) obj.slide = this;
        if (item.kind === 'image' && 'play' in item.attributes) {
          const plays = item.attributes.play === 'once' ? 1 : 0;
          if (obj instanceof VideoClip) this.movies.set(item.id, new VideoPlay(obj, { plays }));
          else if (obj instanceof RasterImage && obj.source.frameCount >= 2) this.movies.set(item.id, new RasterMovie(obj, { plays }));
          else throw new MarkupError('play= requires a video or a multi-slide raster file', item.line);
        }
        explicit = item.position !== null;
        position = item.position;
        // Point-defined shapes keep their own coordinates unless positioned (an arc's x and y are
        // the center of its circle, which it was made around).
        if (pointShapes.includes(item.kind) && (!explicit || item.kind === 'arc') && !('at' in item.attributes) && positionTargets(item).size === 0) {
          explicit = true;
          position = obj.getCenter();
          fixedShape = true;
        }
      }
      const attrs = item.attributes;
      const keys = Object.keys(attrs);
      const textLike = item instanceof ElementSpec && TEXT_LIKE.has(item.kind);
      const anchor = elementAnchor(item, layout.textAnchor);
      // Point-defined shapes stand at their points; anything else takes from the flow each axis no
      // option sets.
      const fixed = fixedShape;
      const flowing = !fixed;
      nodes.push({
        index, item, obj, indent, explicit, position, fixed, textLike, anchor, tight: Boolean(list?.tight), run: item instanceof ElementSpec ? item.run : null, outward,
        flowX: flowing && !('x' in attrs) && !('at' in attrs) && !keys.some(SETS_X),
        flowY: flowing && !('y' in attrs) && !('at' in attrs) && !keys.some(SETS_Y),
        after: null, next: null, besideOf: null, beside: false,
      });
      const node = nodes[nodes.length - 1];
      if (node.flowY && 'x' in attrs && written && columnHead(node.item) && columnHead(written.item) && (placedAtPoint(written.item) || written.besideOf)) node.besideOf = written;
      written = node;
    }
    // A reference names an element or, at the top level and when no element has that id, an include
    // by the slide it shows; a child written in code by the name of its tile, when it has one.
    const named = new Map<string, FlowNode>();
    for (const node of nodes) if (node.item instanceof ElementSpec) named.set(node.item.id, node);
    for (const node of nodes) {
      const key = node.item instanceof IncludeSpec ? node.item.target : node.item instanceof CodeSlideSpec ? node.item.tileName : null;
      if (key === null || named.has(key)) continue;
      named.set(key, node);
      scope.local.set(key, node.obj);
    }
    // An align block by its id: what is placed against it waits for its last row, the block placed.
    const blockNodes = new Map<AlignSpec, FlowNode[]>();
    for (const node of nodes) {
      const block = node.item instanceof ElementSpec ? ALIGN_BLOCK.get(node.item) : undefined;
      if (block?.id) blockNodes.set(block, [...(blockNodes.get(block) ?? []), node]);
    }
    for (const [block, rows] of blockNodes) if (!named.has(block.id as string)) named.set(block.id as string, rows[rows.length - 1]);
    // The elements inside this scope's groups, at any depth, may be referenced too: such a
    // reference waits for the group that holds them, placed with its members, which then stand
    // where the group put them.
    const inside = new Map<string, FlowNode>();
    const collect = (members: SlideItem[], holder: FlowNode): void => {
      for (const member of members) {
        // The tile of an include, or of a child written in code, by the name a reference gives it.
        const tile = member instanceof IncludeSpec ? member.target : member instanceof CodeSlideSpec ? member.tileName : null;
        if (tile !== null) {
          if (!named.has(tile) && !inside.has(tile)) inside.set(tile, holder);
          continue;
        }
        if (!(member instanceof ElementSpec)) continue;
        if (!named.has(member.id)) inside.set(member.id, holder);
        if (member instanceof GroupSpec) collect(member.items, holder);
      }
    };
    for (const node of nodes) {
      if (node.item instanceof GroupSpec) collect(node.item.items, node);
      // What a layout container holds it places: a reference to it waits for the container too.
      else if (node.item instanceof LayoutSpec) collect(node.item.contents(), node);
    }
    // What is outside the scope, placed already, its elements may reference too.
    const reach = new Reach(scope.local, (id) => (inside.has(id) ? this.elements.get(id) ?? this._boxes.get(id) : scope.outer?.get(id)));
    // The braces, boxes and blobs of this scope, which are made from what they surround once that is
    // placed: an element placed against one waits for what it surrounds, and the attachment is made
    // just before that element, as it is made at the end otherwise.
    const attachments = new Map<string, ElementSpec>();
    for (const item of items) if (item instanceof ElementSpec && ATTACHMENTS.has(item.kind)) attachments.set(item.id, item);
    // The pairs of elements that arrows and lines join, which blobs follow.
    const edges: [string, string][] = [];
    for (const item of items) {
      if (!(item instanceof ElementSpec && CONNECTIONS.has(item.kind))) continue;
      const [from, to] = ['from', 'to'].map((key) => connectionEnd(item.attributes[key], item.line));
      if (!Array.isArray(from) && !Array.isArray(to)) edges.push([from.id, to.id]);
    }
    const nodesOf = (id: string, seen = new Set<string>()): FlowNode[] => {
      const node = named.get(id) ?? inside.get(id);
      if (node) return [node];
      const attachment = attachments.get(id);
      if (!attachment || seen.has(id)) return [];
      seen.add(id);
      return attachmentTargets(attachment).flatMap((target) => nodesOf(target, seen));
    };
    const madeAttachments = new Set<string>();
    const makeAttachment = async (id: string): Promise<void> => {
      const item = attachments.get(id);
      if (!item || madeAttachments.has(id)) return;
      madeAttachments.add(id);
      // A box around a box: the inner one first.
      for (const target of attachmentTargets(item)) await makeAttachment(target);
      const obj = await located(item.line, () => this.renderer.attachment(item, reach, edges));
      if (item.attributes.href) LINKED_OBJECTS.set(obj, item.attributes.href);
      SOURCE_OBJECTS.set(obj, this.locate(item.line));
      this.elements.set(item.id, obj);
      scope.local.set(item.id, obj);
    };
    // An element placed against an attachment that surrounds it would wait for itself.
    for (const node of nodes) {
      for (const id of [...positionTargets(node.item), ...(node.outward ?? [])]) {
        if (attachments.has(id) && nodesOf(id).includes(node)) {
          const name = node.item instanceof IncludeSpec ? `the tile of #${node.item.target}` : node.item instanceof ElementSpec ? `#${node.item.id}` : 'this element';
          throw new MarkupError(`${name} is placed against #${id}, which surrounds it and is made from where it stands: place it against something else`, node.item.line);
        }
      }
    }
    const placed = new Set<FlowNode>();
    // On a slide whose viewport moves, the slide's own names (#TOP, #BOTTOMRIGHT, #VIEWPORT, …) are
    // those of the view of each element's step, a tile's at its visit: an element placed against
    // them waits for what the moves up to its step are placed against.
    const views = scope.views ?? null;
    const visits = new Map<string, number>();
    if (views) {
      for (const step of this.animationSteps) for (const key of step.visits) visits.set(key, step.number);
      views.objects = reach;
      views.placed = (id) => {
        const holder = named.get(id) ?? inside.get(id);
        return !holder || placed.has(holder);
      };
    }
    const stepOf = (node: FlowNode) => (node.item instanceof ElementSpec ? Math.max(0, elementStep(node.item.attributes, node.item.line)) : visits.get(childKey(node.index, node.item)) ?? 0);
    const viewNeeds = (node: FlowNode) => (views && namesViewport(node.item) ? views.needs(stepOf(node)) : []);
    const references = (node: FlowNode) => [...positionTargets(node.item), ...(node.outward ?? []), ...viewNeeds(node)].flatMap((id) => nodesOf(id)).filter((target) => target !== node);
    // Whether `from` is placed, through references and the flow, from `to`.
    const reaches = (from: FlowNode, to: FlowNode): boolean => {
      const seen = new Set<FlowNode>();
      const stack = [from];
      while (stack.length) {
        const node = stack.pop() as FlowNode;
        if (node === to) return true;
        if (seen.has(node)) continue;
        seen.add(node);
        stack.push(...references(node), ...(node.after ? [node.after] : []));
      }
      return false;
    };
    // An element that flows down goes on after the block written before it (text, a formula, a
    // listing, a table, a chart or a group), however that one is placed, or after whatever flowed
    // down before it. Pictures and drawings placed out of the flow (images, icons, shapes, includes)
    // stand beside or behind it and are passed over, as is a block placed by its right end or its
    // middle (a corner link, a centered label), and a caption of the parent's view (step=-1)
    // placed out of the flow, shown before the slide is visited, and an element placed against it
    // (an overlay written before what it marks). An element with an x of its own stands in a column
    // of its own: it goes on after the last element that flowed down, as the flow always did. An
    // element whose height is set keeps the flow's left edge: it follows nothing.
    const before: FlowNode[] = [];
    for (const node of nodes) {
      if (node.flowY) {
        const ownColumn = 'x' in node.item.attributes;
        for (let k = before.length - 1; k >= 0; k -= 1) {
          const candidate = before[k];
          const block = candidate.item instanceof ElementSpec && FLOW_BLOCKS.has(candidate.item.kind);
          if (!candidate.flowY && (ownColumn || !block || placedAside(candidate.item))) continue;
          if (reaches(candidate, node)) continue;
          node.after = candidate;
          break;
        }
      }
      // A verdict hangs under its tile, out of the flow.
      if ((node.item.attributes.step !== '-1' || node.flowY) && !(node.item instanceof ElementSpec && node.item.verdictOf !== null)) before.push(node);
    }
    // An offset applies once the item is placed by flow, coordinates or references, and before
    // anything placed against it, which so sees it where it is drawn.
    const offset = (item: ElementSpec | IncludeSpec | CodeSlideSpec, obj: Mobject) => {
      const dx = Number(item.attributes.dx ?? 0);
      const dy = Number(item.attributes.dy ?? 0);
      // dy grows downward, as y does.
      if (dx || dy) obj.shift([dx, -dy, 0]);
    };
    // A turn, likewise, about the element's center, or about the anchor it names (`at=anchor:…`,
    // `anchor=`): the flow keeps the room of the upright element. An arc's angle is its sweep instead.
    const turn = (item: ElementSpec, obj: Mobject) => {
      const angle = item.kind === 'arc' ? 0 : Number(item.attributes.angle ?? 0);
      if (!angle) return;
      const named = 'at' in item.attributes ? parseAt(item.attributes.at, item.line).anchor : null;
      const pivot = named ?? item.attributes.anchor ?? 'center';
      // The group that turns it stands for the element from now on.
      const holder = turnElement(obj, angle, anchorPoint(obj, pivot));
      this.elements.set(item.id, holder);
      scope.local.set(item.id, holder);
      SOURCE_OBJECTS.set(holder, this.locate(item.line));
      if (item.attributes.href) LINKED_OBJECTS.set(holder, item.attributes.href);
    };
    // An align block placed against something (`above-right-of=#BOTTOMLEFT`) gives its position to
    // its first row, under which the others flow; rows written apart (list items, rows with steps)
    // are several elements, so once the last is placed the block is placed again as a whole, its
    // first row's relations measured on all of its rows, as they are on a block of one element.
    const blockRows = new Map<AlignSpec, FlowNode[]>();
    for (const node of nodes) {
      const block = node.item instanceof ElementSpec && node.item.kind === 'text' ? ALIGN_BLOCK.get(node.item) : undefined;
      if (block) blockRows.set(block, [...(blockRows.get(block) ?? []), node]);
    }
    const placesBlock = (attrs: Attributes) => 'at' in attrs || Object.keys(attrs).some((key) => POSITION_REFERENCES.has(key));
    // A box standing for rows of text: their union, its lines from the first row's first to the last row's last.
    const rowsProxy = (objects: Mobject[]): Mobject => {
      const union = unionRect(objects);
      const proxy = new Rectangle({ width: union.width, height: union.height });
      proxy.moveTo([union.x, union.y, 0]);
      const [top, bottom] = [textLines(objects[0]), textLines(objects[objects.length - 1])];
      if (top && bottom) {
        markLines(proxy, { first: top.first, last: bottom.last, ascent: top.ascent, descent: bottom.descent, interline: top.interline });
        (proxy as Mobject & { markupBaselineFraction?: number }).markupBaselineFraction = (top.first - union.y) / union.height;
      }
      return proxy;
    };
    // Once its last row is placed, an align block with an id stands for all its rows.
    const nameBlock = (item: ElementSpec) => {
      const block = ALIGN_BLOCK.get(item);
      const rows = block?.id ? blockNodes.get(block) : undefined;
      if (!block?.id || !rows || rows[rows.length - 1].item !== item || named.get(block.id) !== rows[rows.length - 1]) return;
      scope.local.set(block.id, rowsProxy(rows.map((row) => row.obj)));
    };
    const placeAlignBlock = (item: ElementSpec) => {
      const block = ALIGN_BLOCK.get(item);
      const rows = block ? blockRows.get(block) : undefined;
      if (!rows || rows.length < 2 || rows[rows.length - 1].item !== item) return;
      const [first, ...rest] = rows;
      if (!placesBlock(first.item.attributes) || rest.some((row) => row.explicit || !row.flowY)) return;
      const objects = rows.map((row) => row.obj);
      const union = unionRect(objects);
      const proxy = rowsProxy(objects);
      placeRelative(first.item, proxy, reach, layout.gap, layout.textAnchor, layout.margin, frame);
      offset(first.item, proxy);
      // Only the axes its relations set: the other keeps where the flow and the first row put it.
      const attrs = first.item.attributes;
      const keys = Object.keys(attrs);
      // Above or below centers it across, unless an x says where; beside, likewise down.
      const across = 'at' in attrs || keys.some((key) => HORIZONTAL_POSITION.has(key)) || (('above' in attrs || 'below' in attrs) && !('x' in attrs));
      const down = 'at' in attrs || keys.some((key) => VERTICAL_POSITION.has(key)) || (('left-of' in attrs || 'right-of' in attrs) && !('y' in attrs));
      const [x, y] = proxy.getCenter();
      const delta: [number, number, number] = [across ? x - union.x : 0, down ? y - union.y : 0, 0];
      if (delta[0] || delta[1]) for (const row of objects) row.shift(delta);
    };
    // Each element is placed once what it is placed from is: the elements it references and the one
    // it flows after, in the order of the source otherwise.
    while (placed.size < nodes.length) {
      const node = nodes.find((candidate) => !placed.has(candidate) && references(candidate).every((target) => placed.has(target)) && (!candidate.after || placed.has(candidate.after)) && (!candidate.besideOf || placed.has(candidate.besideOf)));
      if (!node) {
        const stuck = nodes.find((candidate) => !placed.has(candidate)) as FlowNode;
        const name = stuck.item instanceof IncludeSpec ? stuck.item.target : stuck.item instanceof ElementSpec ? stuck.item.id : '?';
        throw new MarkupError(`Relative positioning cycle involving #${name}`, stuck.item.line);
      }
      // The view of its step, before it counts as placed: a move of that step placed against it is a cycle.
      if (views && (namesViewport(node.item) || node.outward)) for (const [name, edge] of views.edges(views.at(stepOf(node)))) scope.local.set(name, edge);
      placed.add(node);
      const { item, indent } = node;
      const attrs = item.attributes;
      for (const id of [...positionTargets(item), ...(node.outward ?? [])]) await makeAttachment(id);
      if (node.outward && item instanceof GroupSpec) {
        // What its members reference is placed: it is made with its origin at its point, its
        // members placed on the canvas from there (its offset in that point already).
        node.obj = await this._buildGroup(item, scope.width, viewportOf, { origin: this._pinnedOrigin(item, frame, reach), outer: reach });
        this._register(item, node.obj, scope.local);
      }
      const previous = node.after?.next ?? null;
      const column = previous ? previous.left : scope.left;
      // A column is as wide as its first block says: text that flows in it without a width of its own
      // wraps at that width, less its indent, or at the flow's.
      const columnWidth = previous ? previous.width : scope.width;
      if (node.flowX && item instanceof ElementSpec && item.kind === 'text' && !('width' in attrs) && Math.abs(columnWidth - scope.width) > 1e-9) {
        const columns = await columnsOf(item);
        const made = await located(item.line, () => this.renderer.make(item, Math.max(columnWidth - indent, 0.5), { ...columns, frame }));
        for (const member of node.obj.getFamily()) if (member instanceof StyledLine) member.dispose();
        node.obj = made;
        this._register(item, made, scope.local);
      }
      const obj = node.obj;
      const flowPlacement = () => {
        obj.moveTo([column + indent + obj.getWidth() / 2, (previous ? previous.bottom - layout.gap : scope.top) - obj.getHeight() / 2, 0]);
        if (previous === null) return;
        const lines = textLines(obj);
        let shift: number;
        if (node.flowY && 'buff' in attrs) {
          // A buff of its own is the space after the block before, as below: gives it: between two
          // texts, from the font's reach of the last line to that of the first, plus the lines' gap.
          const buff = Number(attrs.buff);
          if (lines && previous.lines) {
            const lead = Math.max(0, previous.lines.interline - previous.lines.ascent - previous.lines.descent);
            shift = previous.lines.last - previous.lines.descent - lead - buff - lines.ascent - lines.first;
          } else shift = previous.bottom - buff - obj.getTop()[1];
        } else if (lines && previous.lines) {
          // Between the two texts' lines, the gap of two lines of type and the extra part of the
          // paragraph spacing, by the larger interline: of one size, their baselines are
          // `paragraphSpacing` interlines apart; a heading keeps its descent clear without spreading
          // the paragraph after it. The items of a tight list, with no blank line between them,
          // follow one another as lines.
          const spacing = (previous.tight && node.tight) || (previous.run !== null && previous.run === node.run) ? 1 : layout.paragraphSpacing;
          const lead = Math.max(0, previous.lines.interline - previous.lines.ascent - previous.lines.descent, lines.interline - lines.ascent - lines.descent);
          const gap = (spacing - 1) * Math.max(previous.lines.interline, lines.interline) + lead;
          shift = previous.lines.last - previous.lines.descent - gap - lines.ascent - lines.first;
        } else if (lines) shift = previous.bottom - paragraphGap(lines) - lines.ascent - lines.first;
        else if (previous.lines) shift = previous.lines.last - previous.lines.descent - paragraphGap(previous.lines) - obj.getTop()[1];
        else shift = previous.bottom - layout.gap - obj.getTop()[1];
        obj.shift([0, shift, 0]);
      };
      if (node.outward) {
        // Made where it stands.
      } else if (!node.explicit) flowPlacement();
      else if (node.fixed) {
        // Already at its own coordinates.
      } else {
        // An element keeps its flow position on an omitted axis; its anchor lands on the given one
        // (a nested list item keeps its indentation to the right of the given x).
        flowPlacement();
        for (const [key, axis] of [['x', 0], ['y', 1]] as const) {
          if (key in attrs) {
            const delta: [number, number, number] = [0, 0, 0];
            delta[axis] = canvasAxis(frame, axis, Number(attrs[key])) + (axis === 0 ? indent : 0) - anchorPoint(obj, node.anchor)[axis];
            obj.shift(delta);
          }
        }
      }
      // A row of PDFs that fills the width is made smaller, its members alike, to end where the flow
      // does, above the slide's bottom margin; the next ones go right of the first, as before.
      const documentRow = item instanceof IncludeSpec ? documentRows.get(item) : undefined;
      if (documentRow && node.flowY && !node.explicit && !node.outward && scope.bottom !== undefined) {
        const room = obj.getTop()[1] - scope.bottom;
        const height = Math.max(...documentRow.map((member) => viewportOf?.(items.indexOf(member), member).getHeight() ?? 0));
        if (room > 0.5 && height > room + 1e-9) {
          for (const member of documentRow) {
            const view = viewportOf?.(items.indexOf(member), member) as unknown as Rectangle;
            const [w, h] = [view.getWidth(), view.getHeight()];
            view.setWidth((w * room) / height);
            view.setHeight((h * room) / height);
          }
          flowPlacement();
        }
      }
      // A text with an x alone, written right after a block placed by a point (or a column this rule
      // started) and standing right of it, starts a column beside it: its top at that block's top.
      const head = node.besideOf;
      if (head && (head.beside || placedAtPoint(head.item)) && obj.getLeft()[0] >= head.obj.getRight()[0] - 1e-9) {
        node.beside = true;
        obj.shift([0, head.obj.getTop()[1] - obj.getTop()[1], 0]);
      }
      if (!node.outward) placeRelative(item, obj, reach, layout.gap, layout.textAnchor, layout.margin, frame);
      if (!node.outward) offset(item, obj);
      if (item instanceof ElementSpec) {
        placeAlignBlock(item);
        nameBlock(item);
      }
      const following = followers.get(obj);
      if (following) {
        const now = obj.getCenter();
        moveObjects(following.objects, [now[0] - following.at[0], now[1] - following.at[1], 0]);
      }
      const made = madeAt.get(obj);
      if (made) {
        const now = obj.getCenter();
        const delta: [number, number, number] = [now[0] - made[0], now[1] - made[1], 0];
        if (delta[0] || delta[1]) for (const loose of looseOutlines(obj)) loose.shift(delta);
      }
      // The next block goes on at this one's left edge, less the indent a list gave it: aligned with
      // it, as left-aligned:#LAST.text aligns this one. One that flows down with an x of its own
      // stands in a column of its own and passes on the column it was given.
      // A text beside the block before starts a column of its own, as a placed block does.
      const flowsDown = node.flowY && !node.beside;
      const ownColumn = flowsDown && 'x' in attrs;
      node.next = {
        left: ownColumn ? column : obj.getLeft()[0] - indent,
        // A block placed out of the flow starts a column as wide as it says; one in the flow passes on
        // the width of the column it is in, though it has a width of its own.
        width: flowsDown ? columnWidth : 'width' in attrs ? Number(attrs.width) + indent : scope.width,
        bottom: obj.getBottom()[1], lines: textLines(obj), tight: node.tight, run: node.run,
      };
      if (item instanceof ElementSpec) turn(item, obj);
    }
    // Those made on demand only (a column's boxes, which the slide makes once the columns stand)
    // wait for an element placed against them.
    // A brace along a line or an arrow waits for the connections, which are drawn after the rest.
    const connected = new Set(items.filter((item): item is ElementSpec => item instanceof ElementSpec && CONNECTIONS.has(item.kind)).map((item) => item.id));
    const alongConnection = (item: ElementSpec) => attachmentTargets(item).some((target) => connected.has(target));
    for (const [id, item] of attachments) if (!scope.onDemand?.has(item) && !alongConnection(item)) await makeAttachment(id);
    const drawn: [ElementSpec, Mobject][] = [];
    for (const item of items) {
      if (item instanceof ElementSpec && CONNECTIONS.has(item.kind)) {
        const obj = await located(item.line, () => this.renderer.connection(item, reach, this._frameOf(item) ?? frame));
        drawn.push([item, obj]);
        this.elements.set(item.id, obj);
        scope.local.set(item.id, obj);
      }
    }
    // Where an arrow or a line with halo_bridge crosses one written before it, which it is drawn
    // over, it bridges it: a patch in the background color hides the earlier one beside it.
    const paths = drawn.map(([, obj]) => BRIDGE_PATHS.get(obj) as BridgePath);
    const bridges = findBridges(paths, layout.haloBridgeTolerance);
    for (const [index, [item, plain]] of drawn.entries()) {
      const quads = bridges.get(index);
      const obj = quads ? withBridges(plain, quads, (paths[index].bridge as { color: string }).color) : plain;
      if (item.attributes.href) LINKED_OBJECTS.set(obj, item.attributes.href);
      SOURCE_OBJECTS.set(obj, this.locate(item.line));
      this.elements.set(item.id, obj);
      scope.local.set(item.id, obj);
    }
    for (const [id, item] of attachments) if (!scope.onDemand?.has(item) && alongConnection(item)) await makeAttachment(id);
  }

  /**
   * Lay out what `items` holds as one cell, in a flow from the origin `width` wide: its objects,
   * recorded in `local` too, and their box. An include the cell sizes (`fit`) is as wide as the
   * cell unless it gives a size of its own.
   */
  private async _cell(
    items: SlideItem[], span: number, width: number, local: Map<string, Mobject>,
    viewportOf: ((index: number, item: IncludeSpec | CodeSlideSpec) => Mobject) | null, fit: boolean,
    frames: SlideItem[] = [],
  ): Promise<Cell> {
    if (fit && viewportOf) {
      for (const [index, item] of items.entries()) {
        if (!(item instanceof IncludeSpec || item instanceof CodeSlideSpec) || 'width' in item.attributes || 'height' in item.attributes) continue;
        // Resized, not scaled: the engine's rectangle measures itself by the size it was given.
        const viewport = viewportOf(index, item) as unknown as Rectangle;
        const [w, h] = [viewport.getWidth(), viewport.getHeight()];
        if (w > 0) {
          viewport.setWidth(width);
          viewport.setHeight((h * width) / w);
        }
      }
    }
    const own = new Map<string, Mobject>();
    // The cell's braces, boxes and blobs (`frames`) are made by the slide once the cells stand; one
    // an element of the cell is placed against is made here too, for that placement only: it is
    // neither measured with the cell nor kept.
    const onDemand = new Set(frames);
    await this._layout([...items, ...frames], { left: 0, top: 0, width, local: own, edges: false, onDemand }, viewportOf);
    const proxies = new Set(frames.map((item) => own.get((item as ElementSpec).id)).filter((obj): obj is Mobject => obj !== undefined));
    for (const [id, obj] of own) if (!proxies.has(obj)) local.set(id, obj);
    const objects = [...new Set(own.values())].filter((obj) => !proxies.has(obj));
    if (!objects.length) return { items, span, objects, left: 0, top: 0, width: 0, height: 0 };
    const box = unionRect(objects);
    return { items, span, objects, left: box.x - box.width / 2, top: box.y + box.height / 2, width: box.width, height: box.height };
  }

  /**
   * The includes of a row (written one after another) that give no size share the flow's width,
   * `width`: what the others and the spaces between them leave, in equal parts, none wider than an
   * include alone (6, or the slide's width less its margins). Resized, not scaled, as in a cell.
   *
   * A row of PDFs (`[[pdf: file]]`), a single one included, fills the flow's width instead, with no
   * bound of its own: the flow makes it smaller only to fit in the height left below it. Those rows
   * are returned, by their first include, with their members.
   */
  private _shareRows(items: SlideItem[], width: number, viewportOf: (index: number, item: IncludeSpec | CodeSlideSpec) => Mobject): Map<IncludeSpec, IncludeSpec[]> {
    const documents = new Map<IncludeSpec, IncludeSpec[]>();
    const layout = this.renderer.layout;
    const rows: IncludeSpec[][] = [];
    const rowOf = new Map<IncludeSpec, IncludeSpec[]>();
    for (const item of items) {
      if (!(item instanceof IncludeSpec)) continue;
      const before = INCLUDE_ROW.get(item);
      let row = before ? rowOf.get(before) : undefined;
      if (!row) rows.push((row = []));
      row.push(item);
      rowOf.set(item, row);
    }
    const alone = Math.min(6, this.width - 2 * layout.margin);
    const viewport = (item: IncludeSpec) => viewportOf(items.indexOf(item), item) as unknown as Rectangle;
    for (const row of rows) {
      const free = row.filter((item) => !('width' in item.attributes) && !('height' in item.attributes));
      const pdfs = free.length === row.length && row.every((item) => 'src' in item.attributes);
      if ((row.length < 2 && !pdfs) || !free.length) continue;
      if (pdfs) documents.set(row[0], row);
      const taken = row.reduce((sum, item) => sum + (free.includes(item) ? 0 : viewport(item).getWidth()), 0);
      const spaces = row.slice(1).reduce((sum, item) => sum + Number(item.attributes.buff ?? layout.gap), 0);
      const part = Math.max(0.5, Math.min(pdfs ? Infinity : alone, (width - taken - spaces) / free.length));
      for (const item of free) {
        const view = viewport(item);
        const [w, h] = [view.getWidth(), view.getHeight()];
        if (w > 0 && Math.abs(w - part) > 1e-9) {
          view.setWidth(part);
          view.setHeight((h * part) / w);
        }
      }
    }
    return documents;
  }

  /**
   * Share `width` among the cells of a row, when what they take at the full width would not fit in
   * it: a cell whose member gives a width (or a height, for an include or a picture, which keep their
   * proportions) keeps it; the others share what remains in equal parts, and one that needs less than
   * its part keeps its own width, leaving the rest to the others. A cell narrowed so is laid out again
   * at its part (`relayout`, an include resized to it); one that cannot be narrower keeps its width.
   */
  private static async _share(cells: Cell[], width: number, relayout: (index: number, part: number) => Promise<Cell>): Promise<void> {
    const natural = cells.map((cell) => cell.width);
    if (natural.reduce((sum, w) => sum + w, 0) <= width + 1e-9) return;
    const kept = new Set<number>();
    for (const [index, cell] of cells.entries()) {
      const first = cell.items[0];
      const proportional = first instanceof IncludeSpec || first instanceof CodeSlideSpec || (first instanceof ElementSpec && first.kind === 'image');
      if ('width' in first.attributes || (proportional && 'height' in first.attributes)) kept.add(index);
    }
    for (let round = 0; round < cells.length; round++) {
      // The level the others reach: each needing less than an equal part of what remains keeps its own.
      let left = width - [...kept].reduce((sum, index) => sum + cells[index].width, 0);
      const open = natural.flatMap((w, index) => (kept.has(index) ? [] : [{ w, index }])).sort((a, b) => a.w - b.w);
      let count = open.length;
      let part = Infinity;
      for (const { w } of open) {
        if (w > left / count) {
          part = Math.max(left / count, 0.5);
          break;
        }
        left -= w;
        count -= 1;
      }
      if (part === Infinity) return;
      let stuck = false;
      for (const { w, index } of open) {
        if (w <= part) continue;
        cells[index] = await relayout(index, part);
        if (cells[index].width > part + 1e-6) {
          kept.add(index);
          stuck = true;
        }
      }
      if (!stuck) return;
    }
  }

  /** The cells of a grid or a stack: each element or include it holds, an include with its verdict. */
  private static _cellItems(spec: LayoutSpec): Array<{ items: SlideItem[]; span: number }> {
    const cells: Array<{ items: SlideItem[]; span: number }> = [];
    for (const member of spec.members) {
      if (member instanceof ElementSpec && member.verdictOf !== null) {
        const tile = cells.find((cell) => cell.items.some((item) => item instanceof IncludeSpec && item.target === member.verdictOf));
        if (tile) tile.items.push(member);
        else cells.push({ items: [member], span: 1 });
        continue;
      }
      if (!laidOut(member)) continue;
      // An align block is one member: its rows share their columns and follow one another as lines.
      const block = ALIGN_BLOCK.get(member);
      const last = cells[cells.length - 1]?.items.at(-1);
      if (block && last && ALIGN_BLOCK.get(last) === block) {
        cells[cells.length - 1].items.push(member);
        continue;
      }
      cells.push({ items: [member], span: spec.columnSpans.get(member) ?? 1 });
    }
    return cells;
  }

  /**
   * Place what a layout container holds, in its own frame: its top-left corner at the origin. Its
   * box (not drawn) stands for it in the flow and for references; what it placed follows the box.
   */
  private async _arrange(
    spec: LayoutSpec,
    scope: { width: number; local: Map<string, Mobject> },
    viewportOf: ((index: number, item: IncludeSpec | CodeSlideSpec) => Mobject) | null,
  ): Promise<Arranged> {
    const layout = this.renderer.layout;
    const attrs = spec.attributes;
    const line = spec.line;
    // Includes are found by their place among the slide's items, wherever a layout puts them.
    const viewport = viewportOf ? (_: number, item: IncludeSpec | CodeSlideSpec) => viewportOf(this.spec.items.indexOf(item), item) : null;
    const width = numberValue(attrs, 'width', line, scope.width) as number;
    const gap = numberValue(attrs, 'gap', line, layout.gap) as number;
    const objects: Mobject[] = [];
    const place = (cell: Cell, left: number, top: number) => {
      moveObjects(cell.objects, [left, top, 0]);
      objects.push(...cell.objects);
    };
    // Where a cell's content starts horizontally (its origin, or its box when aligned otherwise), and vertically.
    const along = (cell: Cell, extent: number, how: string | undefined, start: number, size: number) =>
      how === 'center' ? start + (extent - size) / 2 : how === 'end' ? start + extent - size : null;
    // With align=baseline the cells of a row stand on the first baseline of the first text each
    // holds, how far below its top that is; a cell without text keeps its top at the row's.
    const baselineDepth = (cell: Cell): number | null => {
      for (const obj of cell.objects) {
        const lines = textLines(obj);
        if (lines) return cell.top - lines.first;
      }
      return null;
    };
    const rowBaseline = (cells: Cell[]) => Math.max(0, ...cells.map((cell) => baselineDepth(cell) ?? 0));
    // How far down a cell of a row aligned on its baseline stands, and so how tall it makes the row.
    const sink = (cell: Cell, depth: number) => {
      const own = baselineDepth(cell);
      return own === null ? 0 : depth - own;
    };
    if (holdsFrame(spec)) return this._frame(spec, scope, viewport);
    if (spec.kind === 'grid') {
      const columnWidth = numberValue(attrs, 'column_width', line, null);
      const tracks: TrackSize[] = trackList(attrs.columns ?? '1', line).map((track) => (columnWidth === null ? track : { unit: 'units', value: columnWidth }));
      const count = tracks.length;
      const columnGap = numberValue(attrs, 'column_gap', line, gap) as number;
      const rowGap = numberValue(attrs, 'row_gap', line, gap) as number;
      // Cells fill the rows in order; one that does not fit in what remains of a row starts the next.
      const slots: Array<{ row: number; column: number; span: number; items: SlideItem[] }> = [];
      let row = 0;
      let column = 0;
      for (const cell of MarkupSlide._cellItems(spec)) {
        const span = Math.min(cell.span, count);
        if (column + span > count) {
          row += 1;
          column = 0;
        }
        slots.push({ row, column, span, items: cell.items });
        column += span;
      }
      const built = new Map<number, Cell>();
      // A column as wide as its content is measured first, its cells wrapping at the grid's width.
      for (const [index, slot] of slots.entries()) {
        if (slot.span === 1 && tracks[slot.column].unit === 'auto') built.set(index, await this._cell(slot.items, 1, width, scope.local, viewport, false));
      }
      const natural = (track: number) => Math.max(0, ...[...built.entries()].filter(([index]) => slots[index].column === track).map(([, cell]) => cell.width));
      const widths = trackWidths(tracks, width, columnGap, natural);
      const lefts = widths.map((_, index) => widths.slice(0, index).reduce((sum, w) => sum + w, 0) + columnGap * index);
      const spanned = (slot: { column: number; span: number }) => widths.slice(slot.column, slot.column + slot.span).reduce((sum, w) => sum + w, 0) + columnGap * (slot.span - 1);
      for (const [index, slot] of slots.entries()) {
        if (built.has(index)) continue;
        const fit = tracks.slice(slot.column, slot.column + slot.span).every((track) => track.unit !== 'auto');
        built.set(index, await this._cell(slot.items, slot.span, spanned(slot), scope.local, viewport, fit));
      }
      const rows = slots.length ? Math.max(...slots.map((slot) => slot.row)) + 1 : 0;
      const baseline = attrs.align === 'baseline';
      const cellsOf = (r: number) => slots.flatMap((slot, index) => (slot.row === r ? [built.get(index) as Cell] : []));
      const depths = Array.from({ length: rows }, (_, r) => (baseline ? rowBaseline(cellsOf(r)) : 0));
      const heights = Array.from({ length: rows }, (_, r) => Math.max(0, ...cellsOf(r).map((cell) => cell.height + (baseline ? sink(cell, depths[r]) : 0))));
      const tops = heights.map((_, r) => -(heights.slice(0, r).reduce((sum, h) => sum + h, 0) + rowGap * r));
      for (const [index, slot] of slots.entries()) {
        const cell = built.get(index) as Cell;
        const x = along(cell, spanned(slot), attrs.justify, lefts[slot.column], cell.width);
        const y = baseline ? null : along(cell, heights[slot.row], attrs.align, 0, cell.height);
        const top = baseline ? tops[slot.row] - sink(cell, depths[slot.row]) - cell.top : y === null ? tops[slot.row] : tops[slot.row] - y - cell.top;
        place(cell, x === null ? lefts[slot.column] : x - cell.left, top);
      }
      const total = widths.reduce((sum, w) => sum + w, 0) + columnGap * Math.max(0, count - 1);
      const tall = heights.reduce((sum, h) => sum + h, 0) + rowGap * Math.max(0, rows - 1);
      return { box: layoutBox(0, 0, total, tall), objects };
    }
    if (spec.kind === 'stack') {
      const direction = attrs.direction ?? 'down';
      const wrap = attrs.wrap === 'true';
      const members = MarkupSlide._cellItems(spec);
      const cells: Cell[] = [];
      for (const cell of members) cells.push(await this._cell(cell.items, 1, width, scope.local, viewport, false));
      // The space before a cell: its own buff, else the stack's gap.
      const before = (cell: Cell) => {
        const first = cell.items[0];
        return 'buff' in first.attributes ? Number(first.attributes.buff) : gap;
      };
      // A row that does not wrap shares the stack's width among its members.
      if ((direction === 'right' || direction === 'left') && !wrap) {
        const gaps = (direction === 'left' ? [...cells].reverse() : cells).slice(1).reduce((sum, cell) => sum + before(cell), 0);
        await MarkupSlide._share(cells, width - gaps, (index, part) => this._cell(members[index].items, 1, part, scope.local, viewport, true));
      }
      const ordered = direction === 'up' || direction === 'left' ? [...cells].reverse() : cells;
      if (direction === 'down' || direction === 'up') {
        const across = 'width' in attrs ? width : Math.max(0, ...cells.map((cell) => cell.width));
        let cursor = 0;
        for (const [index, cell] of ordered.entries()) {
          if (index > 0) cursor += before(cell);
          const x = along(cell, across, attrs.align, 0, cell.width);
          place(cell, x === null ? 0 : x - cell.left, -cursor - cell.top);
          cursor += cell.height;
        }
        return { box: layoutBox(0, 0, across, cursor), objects };
      }
      // Along a row, wrapping at the stack's width when asked.
      const lines: Cell[][] = [[]];
      let used = 0;
      for (const cell of ordered) {
        const current = lines[lines.length - 1];
        const extra = current.length ? before(cell) : 0;
        if (wrap && current.length && used + extra + cell.width > width + 1e-9) {
          lines.push([cell]);
          used = cell.width;
        } else {
          current.push(cell);
          used += extra + cell.width;
        }
      }
      let top = 0;
      let widest = 0;
      for (const [index, row] of lines.entries()) {
        if (index > 0) top -= gap;
        const baseline = attrs.align === 'baseline';
        const depth = baseline ? rowBaseline(row) : 0;
        const tall = Math.max(0, ...row.map((cell) => cell.height + (baseline ? sink(cell, depth) : 0)));
        let cursor = 0;
        for (const [k, cell] of row.entries()) {
          if (k > 0) cursor += before(cell);
          const y = baseline ? sink(cell, depth) : along(cell, tall, attrs.align, 0, cell.height);
          place(cell, cursor - cell.left, y === null ? top - cell.top : top - y - cell.top);
          cursor += cell.width;
        }
        widest = Math.max(widest, cursor);
        top -= tall;
      }
      return { box: layoutBox(0, 0, widest, -top), objects };
    }
    if (spec.kind === 'columns') {
      const columns = spec.members.filter((member): member is LayoutSpec => member instanceof LayoutSpec && member.kind === 'column');
      const tracks: TrackSize[] = columns.map((column) => ('width' in column.attributes ? trackSize(column.attributes.width, column.line, 'The width of a column') : { unit: 'fr', value: 1 }));
      const content = (column: LayoutSpec) => column.members.filter((member) => !(member instanceof ElementSpec && (CONNECTIONS.has(member.kind) || ATTACHMENTS.has(member.kind))));
      const frames = (column: LayoutSpec) => column.members.filter((member) => member instanceof ElementSpec && ATTACHMENTS.has(member.kind));
      const built = new Map<number, Cell>();
      for (const [index, column] of columns.entries()) {
        if (tracks[index].unit === 'auto') built.set(index, await this._cell(content(column), 1, width, scope.local, viewport, false, frames(column)));
      }
      const widths = trackWidths(tracks, width, gap, (index) => (built.get(index) as Cell).width);
      for (const [index, column] of columns.entries()) {
        if (!built.has(index)) built.set(index, await this._cell(content(column), 1, widths[index], scope.local, viewport, false, frames(column)));
      }
      const baseline = attrs.align === 'baseline';
      const depth = baseline ? rowBaseline([...built.values()]) : 0;
      const tall = Math.max(0, ...[...built.values()].map((cell) => cell.height - cell.top + (baseline ? sink(cell, depth) : 0)));
      let left = 0;
      for (const [index, column] of columns.entries()) {
        const cell = built.get(index) as Cell;
        const height = cell.height - cell.top;
        const y = baseline ? sink(cell, depth) : along(cell, tall, attrs.align, 0, height);
        place(cell, left, y === null ? 0 : -y);
        // A column stands for its part of the container: references reach it.
        const box = layoutBox(left, y === null ? 0 : -y, widths[index], height);
        scope.local.set(column.id, box);
        objects.push(box);
        left += widths[index] + gap;
      }
      return { box: layoutBox(0, 0, Math.max(0, left - gap), tall), objects };
    }
    // ::: multicol: one flow, continued into the next column when one is full.
    const count = Number(attrs.columns ?? 2);
    const columnWidth = Math.max((width - gap * (count - 1)) / count, 0.5);
    const content = spec.members.filter((member) => !(member instanceof ElementSpec && (CONNECTIONS.has(member.kind) || ATTACHMENTS.has(member.kind))));
    const own = new Map<string, Mobject>();
    await this._layout(content, { left: 0, top: 0, width: columnWidth, local: own, edges: false }, viewport);
    for (const [id, obj] of own) scope.local.set(id, obj);
    // The blocks the columns are cut between: each element or include written in it, with what goes with it.
    const units = content.filter(laidOut).map((member) => {
      const ids = member instanceof IncludeSpec ? [member.target, `${member.target}-verdict`]
        : member instanceof LayoutSpec ? [member.id, ...member.contents().map((inner) => (inner instanceof IncludeSpec ? inner.target : 'id' in inner ? (inner as ElementSpec).id : '')), ...member.contents().filter((inner): inner is LayoutSpec => inner instanceof LayoutSpec).map((inner) => inner.id)]
        : [(member as ElementSpec).id];
      const parts = [...new Set(ids.map((id) => own.get(id)).filter((obj): obj is Mobject => obj !== undefined))];
      // A text by its line boxes, as the flow spaces it, so that letters reaching up or down do not count.
      const lines = parts.length === 1 ? textLines(parts[0]) : null;
      if (lines) return { parts, top: lines.first + lines.ascent, bottom: lines.last - lines.descent };
      const box = parts.length ? unionRect(parts) : { x: 0, y: 0, width: 0, height: 0 };
      return { parts, top: box.y + box.height / 2, bottom: box.y - box.height / 2 };
    }).filter((unit) => unit.parts.length);
    const fill = (limit: number): number[] => {
      const columnOf: number[] = [];
      let current = 0;
      let top = units.length ? units[0].top : 0;
      for (const [index, unit] of units.entries()) {
        if (index > 0 && top - unit.bottom > limit + 1e-9 && columnOf.some((c) => c === current)) {
          current += 1;
          top = unit.top;
        }
        columnOf.push(current);
      }
      return columnOf;
    };
    const total = units.length ? units[0].top - Math.min(...units.map((unit) => unit.bottom)) : 0;
    let limit = numberValue(attrs, 'height', line, null) ?? total;
    if (!('height' in attrs) || attrs.balance === 'true') {
      // Balanced: the lowest height at which the flow fits in the columns.
      let low = Math.max(0, ...units.map((unit) => unit.top - unit.bottom));
      let high = Math.max(low, 'height' in attrs ? limit : total);
      if (fill(high).every((c) => c < count)) {
        for (let i = 0; i < 40; i += 1) {
          const middle = (low + high) / 2;
          if (fill(middle).every((c) => c < count)) high = middle;
          else low = middle;
        }
      }
      limit = high;
    }
    const columnOf = fill(limit);
    const starts = new Map<number, number>();
    let deepest = 0;
    for (const [index, unit] of units.entries()) {
      const c = columnOf[index];
      if (!starts.has(c)) starts.set(c, unit.top);
      const shift: [number, number, number] = [c * (columnWidth + gap), units[0].top - (starts.get(c) as number), 0];
      moveObjects(unit.parts, shift);
      objects.push(...unit.parts);
      deepest = Math.max(deepest, units[0].top - (unit.bottom + shift[1]));
    }
    const used = units.length ? Math.max(...columnOf) + 1 : 1;
    return { box: layoutBox(0, 0, Math.max(width, used * columnWidth + (used - 1) * gap), deepest), objects };
  }

  /**
   * Lay out what a graph or a timeline made in its frame: the container's origin at the canvas's
   * origin, `scale` to a unit. Its box holds its elements and the points its lines join, and knows
   * where the origin is, by which the container is placed; its lines are drawn with the others of
   * the slide (or the group), once it is placed, in its frame.
   */
  private async _frame(
    spec: LayoutSpec, scope: { width: number; local: Map<string, Mobject> },
    viewport: ((index: number, item: IncludeSpec | CodeSlideSpec) => Mobject) | null,
  ): Promise<Arranged> {
    const unit = numberValue(spec.attributes, 'scale', spec.line, 1) as number;
    const frame: Frame = { x: 0, y: 0, unit };
    const content = spec.members.filter((member) => !(member instanceof ElementSpec && (CONNECTIONS.has(member.kind) || ATTACHMENTS.has(member.kind))));
    const own = new Map<string, Mobject>();
    await this._layout(content, { left: 0, top: 0, width: scope.width, local: own, edges: false, frame }, viewport);
    for (const [id, obj] of own) scope.local.set(id, obj);
    const objects = [...new Set(own.values())];
    const rects = objects.map((obj) => {
      const [x, y] = obj.getCenter();
      return { left: x - obj.getWidth() / 2, right: x + obj.getWidth() / 2, top: y + obj.getHeight() / 2, bottom: y - obj.getHeight() / 2 };
    });
    for (const member of spec.members) {
      if (!(member instanceof ElementSpec && CONNECTIONS.has(member.kind))) continue;
      for (const key of ['from', 'to']) {
        const end = connectionEnd(member.attributes[key], member.line);
        if (!Array.isArray(end)) continue;
        const [x, y] = onCanvas(frame, end);
        rects.push({ left: x, right: x, top: y, bottom: y });
      }
    }
    const [left, right, top, bottom] = rects.length
      ? [Math.min(...rects.map((r) => r.left)), Math.max(...rects.map((r) => r.right)), Math.max(...rects.map((r) => r.top)), Math.min(...rects.map((r) => r.bottom))]
      : [0, 0, 0, 0];
    const box = layoutBox(left, top, right - left, top - bottom) as OriginMobject;
    const center = box.getCenter();
    box.markupOrigin = [-center[0], -center[1]];
    for (const member of spec.members) if (member instanceof ElementSpec && CONNECTIONS.has(member.kind)) this._framed.set(member, { box, unit });
    return { box, objects };
  }

  /** The frame a line of a graph or a timeline is drawn in, where its container stands now, or null for any other. */
  private _frameOf(item: ElementSpec): Frame | null {
    const held = this._framed.get(item);
    if (!held) return null;
    const [x, y] = anchorPoint(held.box, 'origin');
    return { x, y, unit: held.unit };
  }

  /** The point a pinned group's origin stands at, on the canvas: its x and y, or what at= names, moved by dx and dy. */
  private _pinnedOrigin(spec: GroupSpec, frame: Frame, reach: ReadonlyMap<string, Mobject>): [number, number, number] {
    const attrs = spec.attributes;
    let point: [number, number, number];
    if ('at' in attrs) {
      const at = parseAt(attrs.at, spec.line);
      if ('point' in at.target) point = onCanvas(frame, at.target.point);
      else {
        const reference = referenced(reach, at.target);
        point = anchorPoint(reference, at.target.anchor ?? (textLines(reference) ? 'baseline' : 'center'));
      }
    } else point = [canvasAxis(frame, 0, Number(attrs.x)), canvasAxis(frame, 1, Number(attrs.y)), 0];
    return [point[0] + Number(attrs.dx ?? 0), point[1] - Number(attrs.dy ?? 0), 0];
  }

  /** Lay out a group's members in local coordinates (flow from the origin) and wrap them in one object. */
  private async _buildGroup(
    spec: GroupSpec, availableWidth: number, viewportOf: ((index: number, item: IncludeSpec | CodeSlideSpec) => Mobject) | null,
    pin: { origin: [number, number, number]; outer: ReadonlyMap<string, Mobject> } | null = null,
  ): Promise<Mobject> {
    const local = new Map<string, Mobject>();
    // Its frame is in its own units, `scale` of the slide's each.
    const scale = numberValue(spec.attributes, 'scale', spec.line, 1) as number;
    const width = numberValue(spec.attributes, 'width', spec.line, availableWidth / scale) as number;
    const height = 'height' in spec.attributes ? (numberValue(spec.attributes, 'height', spec.line) as number) : 0;
    // Its includes stand in its frame and move with it; its edges are its frame's.
    // Made where it stands (its members reference outside it), its frame starts at its origin on the canvas.
    const [x0, y0] = pin ? [pin.origin[0], pin.origin[1]] : [0, 0];
    await this._layout(spec.items, { left: x0, top: y0, width, local, frameSize: [width, height], frame: { x: x0, y: y0 }, outer: pin?.outer }, viewportOf);
    // Its members draw in source order, as a slide's do: an enclosure or a connection written before
    // an element draws under it, though it is laid out after the elements (a filled box around code
    // written before the code covered it). What a layout container holds takes its place in it.
    const written: string[] = [];
    const walk = (items: SlideItem[]): void => {
      for (const item of items) {
        if (item instanceof LayoutSpec) walk(item.members);
        else if (item instanceof ElementSpec) written.push(item.id);
      }
    };
    walk(spec.items);
    const inSourceOrder = written.map((id) => local.get(id)).filter((obj): obj is Mobject => obj !== undefined);
    const members = [...new Set([...inSourceOrder, ...local.values()])].filter((obj) => !isEdge(obj));
    const group = new Group(...members) as OriginMobject & PartsMobject;
    // Scaled about its origin, the start of its flow.
    if (scale !== 1) scaleAbout(group, scale, [0, 0, 0]);
    if (members.length) {
      const center = group.getCenter();
      group.markupOrigin = [x0 - center[0], y0 - center[1]];
      // Blobs flow around the members rather than around the group's box.
      group.markupParts = members;
    }
    if ('opacity' in spec.attributes) applyOpacity(group, Number(spec.attributes.opacity));
    return group;
  }

  /** Record an element's object for its id, its source line and its link; a second call replaces it in place. */
  /** The viewport of the tile of slide `target` among `items`, or null when it is not included there. */
  private _tile(items: SlideItem[], target: string, viewportOf: (index: number, item: IncludeSpec | CodeSlideSpec) => Mobject): Mobject | null {
    const index = items.findIndex((other) => other instanceof IncludeSpec && other.target === target);
    return index < 0 ? null : viewportOf(index, items[index] as IncludeSpec);
  }


  private _register(item: ElementSpec, obj: Mobject, local: Map<string, Mobject>): void {
    if (item.attributes.href) LINKED_OBJECTS.set(obj, item.attributes.href);
    SOURCE_OBJECTS.set(obj, this.locate(item.line));
    this.elements.set(item.id, obj);
    local.set(item.id, obj);
  }

  /** The object an animation directive addresses: a slide element or an included child's viewport. */
  private _actionTarget(id: string): Mobject {
    return this.elements.get(id) ?? ((this.components.get(id) as Slide).viewport as Mobject);
  }

  /** Build the engine animation for one step change, or null when the state already matches. */
  /** Pan the camera to the view the viewport moves to at `step`. */
  private _pan(ctx: SlideContext, step: number): void {
    const index = this._views.findIndex((view) => view.step === step);
    if (index <= 0) return;
    this._view = index;
    const view = this._views[index];
    const rate = view.rate ? RATE_FUNCTIONS[view.rate] : null;
    const path = rate ? (start: CameraState, target: CameraState, alpha: number): CameraState => {
      const t = rate(alpha);
      return {
        center: [0, 1, 2].map((axis) => start.center[axis] + (target.center[axis] - start.center[axis]) * t) as CameraState['center'],
        width: start.width + (target.width - start.width) * t,
      };
    } : null;
    ctx.presenter.pan(ctx, view.runTime ?? ctx.presenter.config.transitionTime, path);
  }

  private _changeAnimation(ctx: SlideContext, change: StepChange, movies: string[]): Animation | null {
    if (change.action === 'move_viewport') return null;
    const duration = change.runTime ?? this.renderer.layout.animationTime;
    const rateFunc = change.rate ? RATE_FUNCTIONS[change.rate] : undefined;
    const options = rateFunc ? { duration, rateFunc } : { duration };
    if ((change.action === 'show' || change.action === 'hide') && !this.elements.has(change.target)) {
      // A tile: what the child draws there fades, the tile holding its place.
      const tile = (this.components.get(change.target) as Slide).viewport as TileRectangle;
      if (tile.tileOpacity === (change.action === 'show' ? 1 : 0)) return null;
      return new TileFade(tile, change.action === 'show', SHOWN_FRAMES.has(tile), options);
    }
    if (change.action === 'show' || change.action === 'hide') {
      const obj = this.elements.get(change.target) as Mobject;
      const member = this._members.has(change.target);
      // Skipped steps can leave the object in the desired state already. A group's member is shown
      // in its group, which stays one object of the slide.
      if ((member ? this._shown.get(change.target) ?? true : ctx.mobjects.includes(obj)) === (change.action === 'show')) return null;
      if (member) this._shown.set(change.target, change.action === 'show');
      const movie = change.action === 'show' ? this.movies.get(change.target) : undefined;
      if (movie) {
        // The movie's own picture: a turned one is held in the group that turns it.
        if (movie instanceof VideoPlay) movie.video.rewind();
        else (movie.mobject as RasterImage).showFrame(0);
        movies.push(change.target);
      }
      const style = change.style ?? 'fade';
      if (member) {
        const builtIn: readonly string[] = change.action === 'show' ? BUILT_IN_ENTER : BUILT_IN_EXIT;
        return new MemberFade(obj, change.action === 'show', options, builtIn.includes(style) ? style : 'fade');
      }
      const own = (change.action === 'show' ? ENTER_STYLES : EXIT_STYLES).has(style) ? null : this.renderer.customEffect(style, obj, options);
      return own ?? (change.action === 'show' ? enterAnimation(style, obj, options) : exitAnimation(style, obj, options));
    }
    const obj = this._actionTarget(change.target);
    if (change.action === 'animate') return new PropertyAnimation(obj, this._propertyTargets(change, obj), options);
    if (change.action === 'effect') {
      const opts = change.options ?? {};
      const effectOptions = {
        ...options,
        ...(opts.color ? { color: parseColor(opts.color) } : {}),
        ...(opts.scale ? { scale: Number(opts.scale) } : {}),
      };
      return this.renderer.customEffect(change.name as string, obj, effectOptions) ?? makeEffect(change.name as string, obj, effectOptions);
    }
    if (change.action === 'transform') {
      const target = this.elements.get(change.to as string) as Mobject;
      // A member of a group stays in its group: shown and hidden there, never swapped out of it.
      const members = { source: !change.copy && this._members.has(change.target), target: this._members.has(change.to as string) };
      if (members.source) this._shown.set(change.target, false);
      if (members.target) this._shown.set(change.to as string, true);
      const grouped = members.source || members.target;
      if (!change.copy) return grouped ? new MemberMorph(obj, target, members, options) : new ReplacementTransform(obj, target, options);
      // A copy of the element, as it is now, moves into the target; the element stays where it is.
      const copy = obj.copy();
      TRANSFORM_COPIES.add(copy);
      return grouped ? new MemberMorph(copy, target, members, options) : new ReplacementTransform(copy, target, options);
    }
    const path = this.elements.get(change.path as string) as OutlineMobject;
    // Sketchy shapes move along the exact geometry they approximate.
    return new MoveAlongPath(obj, { ...options, path: path.markupOutline ?? path, rotateAlongPath: change.rotate });
  }

  /** Translate `animate` attributes into relative targets from the object's current geometry. */
  private _propertyTargets(change: StepChange, obj: Mobject): PropertyTargets {
    const props = change.props ?? {};
    // An element by its id, a child's view (an include) by the slide it shows.
    const spec = this.spec.items.find((item): item is ElementSpec | IncludeSpec => (item instanceof ElementSpec && item.id === change.target) || (item instanceof IncludeSpec && item.target === change.target));
    // The anchor it moves by: at a point (x, y, at=(x,y)) the one it is placed by, its top-left
    // corner by default; onto an element, its center by default.
    const textAnchor = this.renderer.layout.textAnchor;
    const anchor = props.anchor ?? (spec ? elementAnchor(spec, textAnchor) : 'top-left');
    // Coordinates are the slide's: from its top-left corner, y downward.
    const frame = slideFrame(this.width, this.height);
    const targets: PropertyTargets = {};
    let shift: [number, number] | null = null;
    // A scale or a turn keeps in place the anchor that lands on the point, or the one anchor= names;
    // the center otherwise.
    let about: [number, number] | null = 'anchor' in props ? (anchorPoint(obj, props.anchor).slice(0, 2) as [number, number]) : null;
    if ('at' in props) {
      const at = parseAt(props.at, spec?.line ?? 1);
      const point = 'point' in at.target
        ? onCanvas(frame, at.target.point)
        : anchorPoint(referenced(new Map([[at.target.id, this._actionTarget(at.target.id)]]), at.target), at.target.anchor ?? 'center');
      const onto = props.anchor ?? (spec ? centeredAnchor(spec, textAnchor) : 'center');
      const mine = anchorPoint(obj, at.anchor ?? ('point' in at.target ? anchor : onto));
      shift = [point[0] - mine[0], point[1] - mine[1]];
      about = [mine[0], mine[1]];
    } else if ('x' in props || 'y' in props) {
      const mine = anchorPoint(obj, anchor);
      shift = ['x' in props ? canvasAxis(frame, 0, Number(props.x)) - mine[0] : 0, 'y' in props ? canvasAxis(frame, 1, Number(props.y)) - mine[1] : 0];
      about = [mine[0], mine[1]];
    }
    if ('dx' in props || 'dy' in props) shift = [(shift?.[0] ?? 0) + Number(props.dx ?? 0), (shift?.[1] ?? 0) - Number(props.dy ?? 0)];
    if (shift) targets.shift = shift;
    if ('angle' in props) targets.rotate = Number(props.angle);
    if ('scale' in props) targets.scale = Number(props.scale);
    if (about && (targets.rotate || (targets.scale !== undefined && targets.scale !== 1))) targets.about = about;
    if ('opacity' in props) targets.opacity = Number(props.opacity);
    if ('color' in props) targets.color = parseColor(props.color);
    return targets;
  }

  private static _autoAdvance(ctx: SlideContext): void {
    // Finish this cycle before advancing; a looping clip never ends on its own.
    const clip = ctx.completedStop();
    clip.loop = false;
    clip.autoNext = true;
  }

  /** Trembling animations of the shown elements whose `tremble=` range covers `step`. */
  private _tremblers(ctx: SlideContext, step: number): Animation[] {
    const shown = new Set(ctx.getMobjectFamilyMembers());
    const result: Animation[] = [];
    const visit = (items: SlideItem[]): void => {
      for (const item of items) {
        if (!(item instanceof ElementSpec)) continue;
        if (item instanceof GroupSpec) visit(item.items);
        if (!('tremble' in item.attributes)) continue;
        const range = parseTremble(item.attributes.tremble, Math.max(0, elementStep(item.attributes, item.line)), item.line);
        if (!range || step < range.start || (range.end !== null && step >= range.end)) continue;
        const obj = this.elements.get(item.id);
        if (!obj || !shown.has(obj)) continue;
        result.push(new Tremble(obj, {
          amplitude: numberValue(item.attributes, 'tremble_amplitude', item.line) ?? undefined,
          rate: numberValue(item.attributes, 'tremble_rate', item.line) ?? undefined,
          seed: sketchSeed(`${item.id}@${item.line}`),
        }));
      }
    };
    visit(this.spec.items);
    return result;
  }

  /**
   * Play finite movies once, then record the continuous motion of a stop
   * (looping movies and trembling elements) as a separate looping clip, so
   * that the fades of the stop are not repeated with every cycle.
   */
  private async _playContinuous(ctx: SlideContext, targets: string[], step: number, reveal: boolean, stop = true): Promise<void> {
    const movies = targets.filter((target) => this.movies.has(target)).map((target) => this.movies.get(target) as RasterMovie | VideoPlay);
    const finite = movies.filter((movie) => movie.plays !== 0);
    const looping: Animation[] = [...movies.filter((movie) => movie.plays === 0), ...this._tremblers(ctx, step)];
    if (finite.length) await ctx.play(...finite);
    if (looping.length) {
      if (reveal || finite.length) this._stop(ctx, step);
      // The reveal (or the entry stop before the slide's program) runs straight into the loop.
      MarkupSlide._autoAdvance(ctx);
      await ctx.play(...looping);
    }
    if (!stop && !looping.length) {
      // No stop of its own: the clip goes on into the next one's (a child's caption), with this step's notes.
      const clip = ctx.presenter.history.openClip;
      if (!clip.notes) clip.notes = this.stopNotes(step);
      return;
    }
    this._stop(ctx, step);
    if (looping.length) ctx.completedStop().loop = true;
  }

  /** After a pause recorded by the runtime (a return from a child), keep trembling elements moving. */
  private async _loopIdle(ctx: SlideContext, step: number): Promise<void> {
    const tremblers = this._tremblers(ctx, step);
    if (!tremblers.length) return;
    MarkupSlide._autoAdvance(ctx);
    await ctx.play(...tremblers);
    this._stop(ctx, step);
    ctx.completedStop().loop = true;
  }

  /**
   * After a child's visit, the slide's next step plays something of its own (its changes, or a
   * pause of an empty step) before any other child, unless the step that visits the child visits
   * another one too, or the next step only visits children.
   */
  override playsAfter(child: Slide): boolean {
    let found = false;
    for (const step of this.animationSteps) {
      if (step.number === 0) continue;
      if (!found) {
        const index = step.visits.findIndex((target) => this.components.get(target) === child);
        if (index < 0) continue;
        found = true;
        if (index < step.visits.length - 1) return false;
        continue;
      }
      return step.changes.length > 0 || step.visits.length === 0;
    }
    return false;
  }

  /** Execute planned clicks and resume after visits through the slide runtime. */
  override async *construct(ctx: SlideContext): AsyncGenerator<ReturnType<SlideContext['visit']>> {
    const presenter = ctx.presenter;
    this._shown = new Map(this._members);
    this._view = 0;
    // Every stop remembers the line it shows: the slide's own until a numbered step names another.
    ctx.source(this.source);
    if (!presenter.config.pauseOnEntry) this._stop(ctx, 0);
    const entry = this.animationSteps.find((step) => step.number === 0) ?? null;
    if (entry) {
      if (entry.autoNext) MarkupSlide._autoAdvance(ctx);
      if (entry.skipNext) ctx.skipNext();
    }
    const initialMovies = this.spec.items
      .filter((item): item is ElementSpec => item instanceof ElementSpec && this.movies.has(item.id) && elementStep(item.attributes, item.line) <= 0)
      .map((item) => item.id);
    if ((initialMovies.length || this._tremblers(ctx, 0).length) && !presenter.consumeSkipNext()) {
      await this._playContinuous(ctx, initialMovies, 0, false);
      if (entry && entry.autoNext) MarkupSlide._autoAdvance(ctx);
    }
    for (const step of this.animationSteps) {
      if (step.number === 0) continue;
      // A step a component's use starts points at the use, not inside the component's file.
      const at = this.locate(step.line);
      ctx.source(at.use ?? at);
      let eventSkipped = false;
      if (step.changes.length) {
        eventSkipped = presenter.consumeSkipNext();
        if (!eventSkipped) {
          // The viewport moves first: what the step shows appears inside the new view.
          if (step.changes.some((change) => change.action === 'move_viewport')) this._pan(ctx, step.number);
          const animations: Animation[] = [];
          const movies: string[] = [];
          for (const change of step.changes) {
            const animation = this._changeAnimation(ctx, change, movies);
            if (animation) animations.push(change.lag ? new DelayedAnimation(animation, change.lag) : animation);
          }
          if (animations.length) await ctx.play(...animations);
          // What the step shows before it visits a child shares a click with the child's caption, if it has one.
          const first = step.visits.length ? (this.components.get(step.visits[0]) as Slide) : null;
          await this._playContinuous(ctx, movies, step.number, true, !first || !presenter.showsEarly(ctx, first));
        }
      }
      for (const target of step.visits) {
        const child = this.components.get(target) as Slide;
        yield ctx.visit(child);
        const childCtx = presenter.contexts.get(child) as SlideContext;
        eventSkipped = childCtx.phase === 'skipped';
        if (!childCtx.returnSkipped) {
          if (!presenter.config.pauseOnReturn) this._stop(ctx, step.number);
          await this._loopIdle(ctx, step.number);
        }
      }
      if (!step.changes.length && !step.visits.length) {
        eventSkipped = presenter.consumeSkipNext();
        if (!eventSkipped) await this._playContinuous(ctx, [], step.number, true);
      }
      if (!eventSkipped) {
        if (step.autoNext) MarkupSlide._autoAdvance(ctx);
        if (step.skipNext) ctx.skipNext();
      }
    }
  }
}

/** What a slide builder is made with: the layout, or a renderer to share. */
export interface SlideBuilderOptions {
  layout?: LayoutConfig;
  renderer?: MarkupRenderer;
}

/** Compile a document into markup slides and imported code-authored children. */
export class SlideBuilder {
  readonly layout: LayoutConfig;
  readonly renderer: MarkupRenderer | null;
  slides = new Map<string, Slide>();

  constructor(options: SlideBuilderOptions = {}) {
    this.layout = options.layout ?? new LayoutConfig();
    this.renderer = options.renderer ?? null;
  }

  /**
   * Link markup slides and instantiate fresh imports from `namespace`. `locate` maps a line of
   * the parsed document to the file and line it was written in, for editor jumps.
   */
  build(
    document: MarkupDocument,
    options: {
      namespace?: SlideNamespace | null; macros?: Record<string, MacroDefinition>; assets?: Record<string, string>; locate?: (line: number) => SourceLocation;
      paths?: string[]; artworks?: string[]; artworkModules?: Record<string, ArtworkModule>;
      fonts?: string[]; effects?: string[]; charts?: string[]; languages?: string[]; codeThemes?: string[]; directives?: string[];
      effectModules?: Record<string, EffectModule>; chartModules?: Record<string, ChartModule>; directiveModules?: Record<string, DirectiveModule>;
      /** The folder, relative to the main document, of the file each line came from: relative paths in an imported file name files next to it. */
      folderOf?: (line: number) => string;
      /** The documents `[[pdf: file #id]]` placed, loaded ahead, by id. */
      documents?: Map<string, Slide>;
      /** The deck's background color, which halo bridges take unless they name another. */
      background?: string;
    } = {},
  ): Slide {
    document = new ASTTransformer().validate(document);
    const renderer = this.renderer ?? new MarkupRenderer({
      layout: this.layout, basePath: document.basePath, macros: options.macros, assets: options.assets, background: options.background,
      paths: options.paths, folderOf: options.folderOf, artworks: options.artworks, artworkModules: options.artworkModules,
      fonts: options.fonts, effects: options.effects, charts: options.charts, languages: options.languages, codeThemes: options.codeThemes,
      directives: options.directives, effectModules: options.effectModules, chartModules: options.chartModules, directiveModules: options.directiveModules,
    });
    const locate = options.locate ?? ((line: number) => ({ file: '', line }));
    this.slides = new Map(
      document.slides.map((slide) => [
        slide.id,
        slide.placeholder
          ? options.documents?.get(slide.id) ?? new PlaceholderSlide(slide.id, { label: slide.attributes.src ? `${slide.attributes.src}\nPDF not loaded` : `#${slide.id}\nNot defined`, size: renderer.layout.defaultSlideSize })
          : new MarkupSlide(slide, { renderer, locate }),
      ]),
    );
    // A document's own pages, and a slide not defined yet, are not designed here; a document is
    // named by its ID in links (`href=#slide=id`), its own root having no markup.
    for (const slide of document.slides) {
      if (!slide.placeholder) continue;
      const placed = this.slides.get(slide.id) as Slide;
      placed.debug = false;
      if (options.documents?.has(slide.id)) placed.linkId = slide.id;
    }
    const definitions = new Map(document.slides.map((slide) => [slide.id, slide]));
    const order = [...document.roots];
    for (let i = 0; i < order.length; i++) {
      const slide = definitions.get(order[i]) as SlideSpec;
      for (const [, item] of placedChildren(slide.items)) if (item instanceof IncludeSpec) order.push(item.target);
    }
    // Link descendants first so each parent is still unattached when its children arrive.
    for (const identifier of [...order].reverse()) {
      const slide = definitions.get(identifier) as SlideSpec;
      const parent = this.slides.get(slide.id) as Slide;
      for (const [index, item] of placedChildren(slide.items)) {
        const child = item instanceof IncludeSpec ? (this.slides.get(item.target) as Slide) : instantiateSlide(item, options.namespace ?? null);
        // A code-authored child has no definition in the document; its directive stands for it.
        child.placement = locate(item.line);
        if (item instanceof CodeSlideSpec) child.source = child.placement;
        const attrs = item.attributes;
        if ('only_this' in attrs) child.onlyThis = attrs.only_this === 'true';
        if ('start_here' in attrs) child.startHere = attrs.start_here === 'true';
        const returns = returnChoice(attrs);
        if (returns !== undefined) child.returnToParent = returns;
        if ('transition' in attrs) child.transition = attrs.transition as TransitionMode;
        if ('preview' in attrs) child.preview = attrs.preview === 'true';
        if ('debug' in attrs) child.debug = attrs.debug === 'true';
        else if (item instanceof CodeSlideSpec) child.debug ??= item.debug;
        let width = numberValue(attrs, 'width', item.line);
        const height = numberValue(attrs, 'height', item.line);
        if (width === null && height === null) width = Math.min(6, parent.width - 2 * renderer.layout.margin);
        parent.addChild(child, {
          width: width ?? undefined,
          height: height ?? undefined,
          // Where it stands until the layout places it: at its coordinates, else the parent's middle.
          center: 'x' in attrs || 'y' in attrs ? onCanvas(slideFrame(parent.width, parent.height), [Number(attrs.x ?? 0), Number(attrs.y ?? 0)]) : [0, 0, 0],
          angle: numberValue(attrs, 'angle', item.line, 0) ?? 0,
          // The tile's frame is drawn only when the include gives it a color.
          ...(attrs.color ? { strokeColor: parseColor(attrs.color), strokeOpacity: 1, strokeWidth: numberValue(attrs, 'stroke_width', item.line, 2) ?? 2 } : {}),
        });
        if (parent instanceof MarkupSlide) parent.components.set(childKey(index, item), child);
        if (child.viewport) SOURCE_OBJECTS.set(child.viewport as unknown as Mobject, child.placement);
        // href= makes the tile a link, as on an element: the tile's frame, which the parent shows, is the click area.
        if (child.viewport && attrs.href) LINKED_OBJECTS.set(child.viewport as unknown as Mobject, attrs.href);
      }
    }
    // Several top-level slides are the pages of a flat document, under a hidden root that is never a stop.
    const root = document.sequence ? pageSequence(document.roots.map((id) => this.slides.get(id) as Slide)) : this.slides.get(document.root) as Slide;
    try {
      startingSlide(root);
    } catch (error) {
      throw new MarkupError((error as Error).message);
    }
    return root;
  }
}
