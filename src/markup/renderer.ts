/**
 * Create engine objects for markup elements, with a replaceable rendering
 * policy. Prose uses canvas typography, math uses MathJax through the engine's
 * `MathTex`, images resolve against the document's base URL.
 */
import {
  Arc, Arrow, Brace, Circle, Dot, Ellipse, Group, Line, MathTex, Polygon, Rectangle, RoundedRectangle, VGroup, VMobject,
  renderLatexToSVG, type Mobject,
} from 'manim-web';
import { loadSvgMobject } from '../svg';
import { dashPattern, dashSegments, sketch, sketchSeed, type FillStyle, type OutlineMobject, type ShaftMobject, type SketchOptions } from '../sketch';
import { BRIDGE_PATHS, strokePolylines, type BridgePath, type Point2 } from '../bridges';
import { Spline, bendCubic, curveMobject, dashPieces, drawPath, lineCubic, loopCubic, sineCubics, throughPoints, viaPoints, waveCubics, type TipKind, type Vec } from '../curves';
import { artworkFromModule, makeIcon, type ArtworkModule, type ArtworkOptions, type IconName } from '../icons';
import { ICON_KINDS, type StepMode } from './ast';
import { FULL_OPACITY, effectFromModule, type EffectModule, type EffectOptions } from '../animations';
import { chartFromModule, chartDataFromJson, CHART_TYPES, type ChartModule } from '../charts';
import { directiveFromModule, type DirectiveModule, type DirectiveOptions } from '../directives';
import { knownLanguage, languageMath, registerLanguage, type Language } from './tokens';
import { DEFAULT_CODE_FONT, DEFAULT_HANDWRITING_FONT } from '../fonts';
import type { CodeTheme } from './code';
import type { Animation } from 'manim-web';
import { blobMobject, type Rect } from '../blob';
import { installMathPathFix } from '../pathdata';
import { setGradientFill, type GradientDirection } from '../gradient';
import { buildChart, parseChartData, type ChartType } from '../charts';
import { buildTable, type TableRules, type TableValign } from './table';
import { DEFAULT_ANIMATION_TIME, Slide, resolveSize } from '../slides';
import { RasterImage, RasterSource } from '../raster';
import { VideoClip } from '../video';
import { IframeHost } from './iframe';
import {
  ALIGNMENTS, BRACE_SIDES, CONNECTIONS, GROUP_ANCHORS, NEIGHBORS, POSITION_REFERENCES, SHAPES, TEXT_ANCHORS, TEXT_LIKE, VIDEO_EXTENSIONS,
  ElementSpec, CodeSlideSpec, GroupSpec, IncludeSpec, InlineSpan, LayoutSpec, MarkupError, TableSpec, holdsFrame, type AtExpression, attachmentReferences, attachmentTargets, connectionEnd, endpoint, gradientColor, numberValue, parseAt, parseColor, SLIDE_CORNERS, textReference,
  polylinePoints, span, type Attributes,
} from './ast';
import { MarkupParser } from './parser';
import { besideFile } from './imports';
import { MONOSPACE, PX_PER_WORLD_BASE, StyledLine, baselineY, layoutParagraph, markLines, markSpacingLines, measureRun, shareColumns, spacingLines, textLines, textResolutionScale, type ColumnMeasure, type MathPiece, type SharedColumns } from './text';
import { UnclosedFormula, codeFormulas, layoutCode } from './code';
import { DEFAULT_TEXT_FONT } from '../fonts';
import {
  LatexError, applyLatexBoxes, applyLatexColors, compileMacros, edgeSpaces, emptyEdgeGroups, expandMacros, latexErrorOf, plainMacros, preprocessLatex, ruleGlyphs, type Macro, type MacroDefinition, type RuledGlyph,
} from './latex';

/** Formula pixel size per prose point, so that `font-size` means the same for both. */
export const MATH_SIZE_RATIO = 4 / 3;

/** The typography and spacing of a deck, as `layout` in its front matter gives them. */
/**
 * A laid-out list item, which remembers where its text starts, that far right of its marker's
 * left edge, where the blocks that continue the item flow, and its text, which `#id.text` names.
 */
export type ListItemMobject = Mobject & { markupTextColumn?: number; markupListText?: Mobject };

/** The object a reference names: the element, or a list item's text alone when it asks for `.text`. */
export function referenced(objects: ReadonlyMap<string, Mobject>, reference: { id: string; text?: boolean }): Mobject {
  const obj = objects.get(reference.id) as Mobject;
  return (reference.text && obj && (obj as ListItemMobject).markupListText) || obj;
}

export interface LayoutConfigOptions {
  fontSize?: number;
  headingSize?: number;
  /** Font size of code listings; defaults to 80% of `fontSize`. */
  codeSize?: number;
  color?: string;
  font?: string;
  /** Monospace font family for inline code and listings. */
  codeFont?: string;
  /** Name of a code theme, `name.json` in the deck's code-themes folders; the default follows the text color. */
  codeTheme?: string;
  margin?: number;
  gap?: number;
  lineGap?: number;
  /**
   * The distance between the baselines of two lines of prose, in ems of its size; when set, it
   * replaces the font's own reach above and below the baseline plus `lineGap`. Unset by default.
   */
  lineHeight?: number;
  /**
   * The distance between the baselines of two paragraphs in the flow, in interlines (the distance
   * between the baselines of two lines of one paragraph); 1.5 by default.
   */
  paragraphSpacing?: number;
  /** Indentation of nested list items per level, and the minimum width of the marker column. */
  listIndent?: number;
  /**
   * Two paths whose ends lie closer than this, in logical units, never bridge one another with
   * `halo-bridge`; 0.2 by default.
   */
  haloBridgeTolerance?: number;
  animationTime?: number;
  defaultSlideSize?: readonly [number, number];
  textAnchor?: 'left-baseline' | 'top-left' | 'center';
  /**
   * How the elements of a slide get their steps: `explicit` (the default), where an element
   * without `step` is shown from the start, or `sequential`, where it takes the step of the
   * element before it in the source, `step=+` is the click after that one and `hide=+` the click
   * after the element's own.
   */
  steps?: StepMode;
}

/** Defaults for deterministic text flow within fixed slide coordinates. */
export class LayoutConfig {
  readonly fontSize: number;
  readonly headingSize: number;
  readonly codeSize: number;
  readonly color: string;
  readonly font: string;
  readonly codeFont: string;
  readonly codeTheme: string;
  readonly margin: number;
  readonly gap: number;
  readonly lineGap: number;
  readonly lineHeight: number | null;
  readonly paragraphSpacing: number;
  readonly listIndent: number;
  readonly haloBridgeTolerance: number;
  readonly animationTime: number;
  readonly defaultSlideSize: readonly [number, number];
  readonly textAnchor: 'left-baseline' | 'top-left' | 'center';
  readonly steps: StepMode;

  constructor(options: LayoutConfigOptions = {}) {
    this.fontSize = options.fontSize ?? 28;
    this.headingSize = options.headingSize ?? 42;
    this.codeSize = options.codeSize ?? this.fontSize * 0.8;
    this.color = parseColor(options.color ?? '#000000');
    this.font = options.font ?? '';
    this.codeFont = options.codeFont ?? '';
    this.codeTheme = options.codeTheme ?? '';
    this.margin = options.margin ?? 0.65;
    this.gap = options.gap ?? 0.35;
    this.lineGap = options.lineGap ?? 0.12;
    this.lineHeight = options.lineHeight ?? null;
    if (this.lineHeight !== null && !(Number.isFinite(this.lineHeight) && this.lineHeight > 0)) throw new Error('lineHeight must be finite and positive');
    this.paragraphSpacing = options.paragraphSpacing ?? 1.5;
    this.listIndent = options.listIndent ?? 0.6;
    this.haloBridgeTolerance = options.haloBridgeTolerance ?? 0.2;
    this.animationTime = options.animationTime ?? DEFAULT_ANIMATION_TIME;
    this.defaultSlideSize = options.defaultSlideSize ?? Slide.defaultSize;
    this.textAnchor = options.textAnchor ?? 'top-left';
    this.steps = options.steps ?? 'explicit';
    if (this.steps !== 'explicit' && this.steps !== 'sequential') throw new Error('steps must be explicit or sequential');
    // A step never changes the size of a text: the setting that sized captions by their tile is gone.
    if ((options as { captionSize?: unknown }).captionSize !== undefined) {
      throw new Error('captionSize is no longer a layout setting: a caption of a tile (step=-1) has the size of the same text at any other step. Remove it; a font-size or a class sizes a caption');
    }
    resolveSize(null, null, this.defaultSlideSize);
    if (!TEXT_ANCHORS.has(this.textAnchor)) throw new Error(`textAnchor must be an anchor (left-baseline, top-left, center, …), not ${JSON.stringify(this.textAnchor)}`);
    for (const key of ['fontSize', 'headingSize', 'codeSize', 'animationTime'] as const) {
      if (!Number.isFinite(this[key]) || this[key] <= 0) throw new Error(`${key} must be finite and positive`);
    }
    for (const key of ['margin', 'gap', 'lineGap', 'listIndent', 'paragraphSpacing', 'haloBridgeTolerance'] as const) {
      if (!Number.isFinite(this[key]) || this[key] < 0) throw new Error(`${key} must be finite and nonnegative`);
    }
  }

  /** CSS font family used for prose: the configured font, else the bundled Latin Modern Roman. */
  get fontFamily(): string {
    return this.font ? `"${this.font.replace(/"/g, '')}", "${DEFAULT_TEXT_FONT}", serif` : `"${DEFAULT_TEXT_FONT}", serif`;
  }

  /** CSS font family for an element: its `font=` face in front of the prose family. */
  fontFamilyFor(font: string | undefined): string {
    return font ? `"${font.replace(/"/g, '')}", ${this.fontFamily}` : this.fontFamily;
  }

  /** CSS font family used for code listings. */
  get codeFontFamily(): string {
    return this.codeFont ? `"${this.codeFont.replace(/"/g, '')}", ${MONOSPACE}` : MONOSPACE;
  }
}

export type AnyMobject = Mobject & { markupBaselineFraction?: number };
/** A formula that draws nothing, with the width MathJax typeset it to, in thousandths of an em. */
type TypesetMobject = Mobject & { markupTypesetWidth?: number };
/** Whether a formula draws anything. */
const hasInk = (tex: Mobject) => tex.getFamily().some((member) => member instanceof VMobject && member.hasOwnPoints());

/** The height, in ems, of the rules that stand for characters MathJax has no glyph for: a hair, told from any other. */
const GLYPH_RULE_HEIGHT = 0.0071;
const GLYPH_RULE_MARK = `}{${GLYPH_RULE_HEIGHT}em}`;
const FOREIGN_GLYPHS = new Map<string, Promise<boolean>>();

/** Whether MathJax has no glyph for a character: it sets it as text, which the engine does not draw. */
function foreignGlyph(char: string): Promise<boolean> {
  let known = FOREIGN_GLYPHS.get(char);
  if (!known) {
    known = renderLatexToSVG(char, { displayMode: true }).then((rendered) => /<text[\s>]/.test(rendered.svgString) && !latexErrorOf(rendered.svgString)).catch(() => false);
    FOREIGN_GLYPHS.set(char, known);
  }
  return known;
}

/** Hand-drawn options of an element with `sketch=true`, or null when it is drawn crisply. */
export function sketchOptions(
  element: ElementSpec,
  style: { color: string; strokeWidth: number; fillColor: string; fillOpacity: number },
  defaultFillStyle?: FillStyle,
): SketchOptions | null {
  const attrs = element.attributes;
  if (attrs.sketch !== 'true') return null;
  const optional = (key: string) => (key in attrs ? Number(attrs[key]) : undefined);
  return {
    ...style,
    fillStyle: (attrs.fill_style as FillStyle | undefined) ?? defaultFillStyle,
    roughness: optional('roughness'),
    bowing: optional('bowing'),
    hachureAngle: optional('hachure_angle'),
    hachureGap: optional('hachure_gap'),
    fillWeight: optional('fill_weight'),
    // Without a seed the look is still stable across reloads: it follows the element's identity.
    seed: optional('seed') ?? sketchSeed(`${element.id}@${element.line}`),
  };
}

/**
 * Where the coordinates of a scope stand on the canvas they are drawn on: the canvas point of the
 * scope's origin (a slide's top-left corner, the start of a group's flow), y growing downward. The
 * canvas is manim-web's, centered with y upward; the markup's coordinates enter it through a frame.
 */
export interface Frame {
  readonly x: number;
  readonly y: number;
  /** How long its unit is on the canvas: a graph's `scale`, 1 elsewhere. */
  readonly unit?: number;
}

/** The frame of a group or a cell: its own origin, where its flow starts. */
export const LOCAL_FRAME: Frame = { x: 0, y: 0 };

/** The frame of a slide `width` by `height`: its top-left corner. */
export function slideFrame(width: number, height: number): Frame {
  return { x: -width / 2, y: height / 2 };
}

/** A point of a scope, (x, y) with y downward, where it stands on the canvas. */
export function onCanvas(frame: Frame, point: readonly number[]): [number, number, number] {
  const unit = frame.unit ?? 1;
  return [frame.x + unit * point[0], frame.y - unit * point[1], 0];
}

/** The points of a polyline or a polygon, on the canvas. */
function shapePoints(element: ElementSpec, frame: Frame, minimum = 2): Array<[number, number, number]> {
  return polylinePoints(element.attributes.points, element.line, minimum).map((point) => onCanvas(frame, point));
}

/** The center of an arc's circle, on the canvas. */
function arcCenter(element: ElementSpec, frame: Frame): [number, number, number] {
  return onCanvas(frame, [Number(element.attributes.x ?? 0), Number(element.attributes.y ?? 0)]);
}

/** A dot's shape: round, or square (shape=square), as a control event of a space-time diagram. */
function dotShape(element: ElementSpec): 'round' | 'square' {
  const shape = element.attributes.shape ?? 'round';
  if (shape !== 'round' && shape !== 'square') throw new MarkupError(`A dot's shape is round or square, not ${shape}`, element.line);
  return shape;
}

/** The hand-drawn counterpart of a crisp shape, remembering the exact geometry for paths. */
function sketchShape(element: ElementSpec, crisp: VMobject, options: SketchOptions, frame: Frame): Mobject {
  const attrs = element.attributes;
  let rough;
  switch (element.kind) {
    case 'rectangle':
      rough = sketch.rectangle(Number(attrs.width), Number(attrs.height), options, Number(attrs.corner_radius ?? 0));
      break;
    case 'circle':
      rough = sketch.circle(Number(attrs.radius), options);
      break;
    case 'dot': {
      const radius = Number(attrs.radius ?? 0.08);
      rough = dotShape(element) === 'square' ? sketch.rectangle(radius * Math.sqrt(Math.PI), radius * Math.sqrt(Math.PI), options, 0) : sketch.circle(radius, options);
      break;
    }
    case 'ellipse':
      rough = sketch.ellipse(Number(attrs.width), Number(attrs.height), options);
      break;
    case 'polygon':
      rough = sketch.polygon(shapePoints(element, frame, 3), options);
      break;
    case 'arc': {
      const center = arcCenter(element, frame);
      rough = sketch.arc([center[0], center[1]], Number(attrs.radius), Number(attrs.start_angle ?? 0), Number(attrs.angle), options);
      break;
    }
    default:
      rough = sketch.polyline(shapePoints(element, frame), options);
  }
  (rough as OutlineMobject).markupOutline = crisp;
  return rough;
}

/**
 * The anchor an item is placed by at a point (`x`, `y`, `at=(x,y)`): its `anchor` attribute, else
 * its top-left corner (a text's is `text-anchor`, top-left by default), a group's local origin (the
 * top-left corner of its flow), or an arc's center, the center of its circle.
 */
export function elementAnchor(item: ElementSpec | IncludeSpec | CodeSlideSpec, textAnchor = 'top-left'): string {
  const explicit = item.attributes.anchor;
  if (explicit) return explicit;
  if (item instanceof GroupSpec || holdsFrame(item)) return 'origin';
  if (item instanceof ElementSpec && item.kind === 'arc') return 'center';
  return item instanceof ElementSpec && TEXT_LIKE.has(item.kind) ? textAnchor : 'top-left';
}

/**
 * The anchor an item lands by on another element (`at=#id`): its `anchor` attribute, else its
 * center, a text's `text-anchor`, a group's origin, a child's view's and a layout's top-left corner.
 */
export function centeredAnchor(item: ElementSpec | IncludeSpec | CodeSlideSpec, textAnchor = 'top-left'): string {
  const explicit = item.attributes.anchor;
  if (explicit) return explicit;
  if (item instanceof GroupSpec || holdsFrame(item)) return 'origin';
  if (standsByCorner(item)) return 'top-left';
  return item instanceof ElementSpec && TEXT_LIKE.has(item.kind) ? textAnchor : 'center';
}

/** Objects built from a group remember where their local origin sits relative to their center. */
export type OriginMobject = Mobject & { markupOrigin?: [number, number] };
/**
 * An element turned by `angle=`: its box before the turn, as half sizes, the angle, and where the
 * turned box's center lies from the center of the element's box as drawn.
 */
export type TurnedMobject = Mobject & { markupTurn?: { angle: number; half: [number, number]; offset: [number, number] } };

/**
 * The exact geometry that the members of `obj` stand for and do not draw (a sketchy shape's crisp
 * outline, a connection's path), which so does not move with it: placing or turning `obj` moves
 * them too.
 */
export function looseOutlines(obj: Mobject): VMobject[] {
  const family = new Set(obj.getFamily());
  const loose: VMobject[] = [];
  for (const member of family) {
    const outline = (member as OutlineMobject).markupOutline;
    if (outline && !family.has(outline)) loose.push(outline);
  }
  return loose;
}

/** The box an element is met in: the one it had before `angle=` turned it, turned with it, or its bounding box. */
export function shapeFrame(obj: Mobject): { center: [number, number, number]; half: [number, number]; angle: number } {
  const center = obj.getCenter() as [number, number, number];
  const turn = (obj as TurnedMobject).markupTurn;
  if (!turn) return { center, half: [obj.getWidth() / 2, obj.getHeight() / 2], angle: 0 };
  return { center: [center[0] + turn.offset[0], center[1] + turn.offset[1], center[2]], half: turn.half, angle: turn.angle };
}

/**
 * Turn a placed element by `angle` radians counterclockwise about `pivot`, held in a group that
 * does the turning (the engine measures a single object without its own rotation): the holder
 * stands for the element from then on. Connections meet its turned box (or outline, for a
 * circle, a dot or an ellipse), a group keeps its origin, and a path follows the turned shape;
 * anything else measures it by the box around it as drawn, so its baseline anchors are its middle
 * and its lines no longer count as text.
 */
export function turnElement(obj: Mobject, angle: number, pivot: [number, number, number]): Mobject {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const turned = (p: readonly number[]): [number, number] => [
    pivot[0] + cos * (p[0] - pivot[0]) - sin * (p[1] - pivot[1]),
    pivot[1] + sin * (p[0] - pivot[0]) + cos * (p[1] - pivot[1]),
  ];
  const half: [number, number] = [obj.getWidth() / 2, obj.getHeight() / 2];
  const center = turned(obj.getCenter());
  const origin = (obj as OriginMobject).markupOrigin ? turned(anchorPoint(obj, 'origin')) : null;
  const holder = new Group(obj) as Group & TurnedMobject & OriginMobject & OutlineMobject & RoundMobject;
  holder.rotate(angle, { aboutPoint: pivot });
  // The exact geometry its sketchy shapes and connections stand for turns with it; a path follows
  // the element's own, or the shape itself.
  for (const loose of looseOutlines(obj)) loose.rotate(angle, { aboutPoint: pivot });
  const path = (obj as OutlineMobject).markupOutline ?? (obj instanceof VMobject ? obj : undefined);
  if (path) holder.markupOutline = path;
  if ((obj as RoundMobject).markupRound) holder.markupRound = true;
  const now = holder.getCenter();
  holder.markupTurn = { angle, half, offset: [center[0] - now[0], center[1] - now[1]] };
  if (origin) holder.markupOrigin = [origin[0] - now[0], origin[1] - now[1]];
  return holder;
}

/** Composite objects name the parts a blob should flow around separately (group members, an icon and its label). */
export type PartsMobject = Mobject & { markupParts?: Mobject[] };
/** A composite whose connections and endpoints address one part (an icon under its label). */
export type BodyMobject = Mobject & { markupBody?: Mobject };
/** A composite placed by one part (a shape under its labels): its anchors are that part's. */
export type AnchoredMobject = Mobject & { markupAnchor?: Mobject };
/** A circle, a dot or an ellipse, whose connections end on its outline. */
export type RoundMobject = Mobject & { markupRound?: boolean };
/**
 * An arc, whose anchor `center` is the center of its circle: where that lies from the center of
 * the arc's box, in widths and heights of the box, so that it follows the arc moved or scaled.
 */
export type ArcMobject = Mobject & { markupCircle?: [number, number] };

/**
 * The rectangles a blob encloses for an object: its parts' rectangles, else its own bounding box,
 * round for a circle, a dot or an ellipse.
 */
export function enclosedRects(obj: Mobject): Rect[] {
  const parts = (obj as PartsMobject).markupParts;
  if (parts && parts.length) return parts.flatMap(enclosedRects);
  const [x, y] = obj.getCenter();
  const width = obj.getWidth();
  const height = obj.getHeight();
  if (!(width > 0) && !(height > 0)) return [];
  return [{ x, y, width, height, ...((obj as RoundMobject).markupRound ? { round: true } : {}) }];
}

/**
 * The disc an edge of a blob starts from at an object: its center, and as radius half its size
 * (the larger side of a round shape, the smaller of anything else), so the band along the edge is
 * never wider than the members it joins.
 */
function edgeDisc(obj: Mobject): [number, number, number] {
  const body = (obj as BodyMobject).markupBody ?? obj;
  const [x, y] = body.getCenter();
  const sides = [body.getWidth(), body.getHeight()];
  return [x, y, ((body as RoundMobject).markupRound ? Math.max(...sides) : Math.min(...sides)) / 2];
}

/** The axis-aligned bounding box of several objects together. */
export function unionRect(objects: readonly Mobject[]): Rect {
  const rects = objects.map((obj) => {
    const [x, y] = obj.getCenter();
    return { x, y, width: obj.getWidth(), height: obj.getHeight() };
  });
  const left = Math.min(...rects.map((r) => r.x - r.width / 2));
  const right = Math.max(...rects.map((r) => r.x + r.width / 2));
  const bottom = Math.min(...rects.map((r) => r.y - r.height / 2));
  const top = Math.max(...rects.map((r) => r.y + r.height / 2));
  return { x: (left + right) / 2, y: (bottom + top) / 2, width: right - left, height: top - bottom };
}

/** A named point of an object's current geometry (see `ANCHORS`; `origin` for groups). */
export function anchorPoint(obj: Mobject, anchor: string): [number, number, number] {
  if (!GROUP_ANCHORS.has(anchor)) throw new Error(`Unknown anchor ${JSON.stringify(anchor)}`);
  const own = (obj as AnchoredMobject).markupAnchor;
  if (own) return anchorPoint(own, anchor);
  const center = obj.getCenter();
  if (anchor === 'origin') {
    const origin = (obj as OriginMobject).markupOrigin;
    return origin ? [center[0] + origin[0], center[1] + origin[1], center[2]] : center;
  }
  const halfWidth = obj.getWidth() / 2;
  const halfHeight = obj.getHeight() / 2;
  const circle = (obj as ArcMobject).markupCircle;
  if (anchor === 'center' && circle) return [center[0] + 2 * halfWidth * circle[0], center[1] + 2 * halfHeight * circle[1], center[2]];
  const x = anchor.includes('left') ? center[0] - halfWidth : anchor.includes('right') ? center[0] + halfWidth : center[0];
  const y = anchor.includes('baseline') ? baselineY(obj)
    : anchor.includes('top') ? center[1] + halfHeight
    : anchor.includes('bottom') ? center[1] - halfHeight
    : center[1];
  return [x, y, center[2]];
}

/** Whether an item stands by its top-left corner on another element too: a child's view (an include) and a layout container. */
export function standsByCorner(item: ElementSpec | IncludeSpec | CodeSlideSpec): boolean {
  return item instanceof IncludeSpec || item instanceof CodeSlideSpec || item instanceof LayoutSpec;
}

/**
 * The anchor of an element that `at=` lands: the one it names; at a point, the one it stands by at
 * a point; at a corner of the slide, its own corner of that side; on an element, its center.
 */
export function atAnchor(item: ElementSpec | IncludeSpec | CodeSlideSpec, at: AtExpression, textAnchor = 'top-left'): string {
  if (at.anchor) return at.anchor;
  if ('point' in at.target) return elementAnchor(item, textAnchor);
  // At a corner of the slide, an element fills it: its own corner of that side lands there.
  if (at.target.id in SLIDE_CORNERS && !item.attributes.anchor) return SLIDE_CORNERS[at.target.id];
  return centeredAnchor(item, textAnchor);
}

/** Return an item's anchor point from current geometry, including uniform text scaling. */
export function positionAnchor(item: ElementSpec | IncludeSpec | CodeSlideSpec, obj: Mobject, textAnchor = 'top-left'): [number, number, number] {
  return anchorPoint(obj, elementAnchor(item, textAnchor));
}

/** Set a uniform opacity on a whole object: texture and stroke opacity plus scaled fills. */
export function applyOpacity(obj: Mobject, opacity: number): void {
  // What it looks like at full opacity, which an animation from opacity 0 goes back to.
  if (!FULL_OPACITY.has(obj)) FULL_OPACITY.set(obj, obj.getFamily().map((member) => [member, { opacity: member.opacity, fill: member.fillOpacity }]));
  obj.opacity = opacity;
  for (const member of obj.getFamily()) {
    if (member instanceof VMobject) member.setFillOpacity(member.fillOpacity * opacity);
  }
}

/** A slide's edge, corner or center as a reference of positions: a line along the side of its canvas, or a point. */
type EdgeMobject = Mobject & { markupEdge?: string };

/**
 * The slide's edges, corners and center, `#TOP`, `#BOTTOM`, `#LEFTMOST`, `#RIGHTMOST`, `#TOPLEFT`,
 * `#TOPRIGHT`, `#BOTTOMLEFT`, `#BOTTOMRIGHT` and `#CENTER`, for a canvas of this size.
 */
export function slideEdges(width: number, height: number): Map<string, Mobject> {
  return frameEdges(slideFrame(width, height), width, height);
}

/**
 * The edges, corners and center of a frame `width` by `height` from the frame's origin, its
 * top-left corner (a slide's canvas, a group's frame), as lines and points of the canvas.
 */
export function frameEdges(frame: Frame, width: number, height: number): Map<string, Mobject> {
  const point = (x: number, y: number): [number, number] => {
    const at = onCanvas(frame, [x, y]);
    return [at[0], at[1]];
  };
  const [left, right, top, bottom] = [0, width, 0, height];
  const ends: Record<string, [[number, number], [number, number]]> = {
    TOP: [point(left, top), point(right, top)], BOTTOM: [point(left, bottom), point(right, bottom)],
    LEFTMOST: [point(left, bottom), point(left, top)], RIGHTMOST: [point(right, bottom), point(right, top)],
    CENTER: [point(width / 2, height / 2), point(width / 2, height / 2)],
    TOPLEFT: [point(left, top), point(left, top)], TOPRIGHT: [point(right, top), point(right, top)],
    BOTTOMLEFT: [point(left, bottom), point(left, bottom)], BOTTOMRIGHT: [point(right, bottom), point(right, bottom)],
  };
  const edges = new Map(Object.entries(ends).map(([name, [a, b]]) => {
    const line = new Line({ start: [a[0], a[1], 0], end: [b[0], b[1], 0] }) as EdgeMobject;
    line.markupEdge = name;
    return [name, line as Mobject];
  }));
  // The whole box, whose anchors are the edges' points: at=top-left:#VIEWPORT.left.
  const [x0, y0] = point(left, top);
  const [x1, y1] = point(right, bottom);
  const box = new Rectangle({ width: Math.abs(x1 - x0) || 1e-9, height: Math.abs(y1 - y0) || 1e-9, strokeWidth: 0, fillOpacity: 0 }) as EdgeMobject;
  box.moveTo([(x0 + x1) / 2, (y0 + y1) / 2, 0]);
  box.markupEdge = 'VIEWPORT';
  edges.set('VIEWPORT', box);
  return edges;
}

/**
 * Scale an object `factor` times about a point, its geometry baked in: the engine keeps a scale as
 * a transform, which a rectangle's and an arc's sizes do not see (their width, height and radius are
 * their own), so those are set again.
 */
export function scaleAbout(obj: Mobject, factor: number, about: [number, number, number]): void {
  // An arc is made again from its radius: then put where its box goes.
  const arcs = obj.getFamily().filter((part): part is Arc => part instanceof Arc).map((arc) => ({ arc, center: arc.getCenter(), radius: arc.getRadius() }));
  obj.scale(factor, { aboutPoint: about });
  obj.normalizeTransform();
  for (const part of obj.getFamily()) {
    if (part instanceof Rectangle) {
      const sized = part as unknown as { _width: number; _height: number };
      sized._width *= factor;
      sized._height *= factor;
    }
  }
  for (const { arc, center, radius } of arcs) {
    arc.setRadius(radius * factor);
    arc.moveTo([about[0] + (center[0] - about[0]) * factor, about[1] + (center[1] - about[1]) * factor, center[2]]);
  }
}

/** Whether an object stands for an edge, a corner or the center of a slide or a group. */
export function isEdge(obj: Mobject): boolean {
  return (obj as EdgeMobject).markupEdge !== undefined;
}

/** Apply nextTo/alignTo placement in the owning slide's logical coordinates. */
export function placeRelative(
  item: ElementSpec | IncludeSpec | CodeSlideSpec,
  obj: Mobject,
  objects: Map<string, Mobject>,
  gap: number,
  textAnchor = 'top-left',
  edgeGap = gap,
  frame: Frame = LOCAL_FRAME,
): void {
  const attrs = item.attributes;
  if ('at' in attrs) {
    // One anchor of this object lands on an anchor of another object or on a literal point.
    const at = parseAt(attrs.at, item.line);
    const reference = 'point' in at.target ? null : referenced(objects, at.target);
    // A text is aimed at its baseline (in the middle), anything else at its center.
    const target = reference === null
      ? onCanvas(frame, (at.target as { point: [number, number, number] }).point)
      : anchorPoint(reference, (at.target as { anchor: string | null }).anchor ?? (textLines(reference) ? 'baseline' : 'center'));
    const mine = anchorPoint(obj, atAnchor(item, at, textAnchor));
    obj.shift([target[0] - mine[0], target[1] - mine[1], 0]);
    return;
  }
  if (!Object.keys(attrs).some((key) => POSITION_REFERENCES.has(key))) return;
  for (const [key, direction] of Object.entries(NEIGHBORS)) {
    if (!(key in attrs)) continue;
    const reference = referenced(objects, textReference(attrs[key].slice(1)));
    // Beside an edge of the slide, a margin from it, as the flow keeps.
    const buff = Number(attrs.buff ?? ((reference as EdgeMobject).markupEdge ? edgeGap : gap));
    // A diagonal keeps `buff` along both axes, corner to corner (nextTo spreads it along the diagonal).
    const diagonal = direction[0] !== 0 && direction[1] !== 0;
    obj.nextTo(reference, direction, diagonal ? buff * Math.SQRT2 : buff);
    // Beside a corner, against the side of the slide it shares with it (below #TOPLEFT, on the left
    // edge), not centered on it half off the slide; an alignment or a coordinate below may move it.
    // Diagonally from it (below-right-of=#TOPLEFT), a margin from both sides.
    const corner = SLIDE_CORNERS[(reference as EdgeMobject).markupEdge ?? ''];
    if (corner && !diagonal) {
      const [vertical, horizontal] = corner.split('-');
      obj.alignTo(reference, direction[0] === 0 ? (horizontal === 'left' ? [-1, 0, 0] : [1, 0, 0]) : (vertical === 'top' ? [0, 1, 0] : [0, -1, 0]));
    }
    // Two texts line up as lines of type: side by side on one baseline; one below the other a
    // line apart, its first line's top `buff` below the other's last line (both measured by
    // their fonts, not their ink), and the lines' own gap between them. A box around one text
    // has that text's lines pushed out by its margin: against it, an element is placed as against
    // the text with the margin added to `buff`.
    const mine = textLines(obj);
    const theirs = spacingLines(reference);
    // A tile under or over a text (a row of tiles under the verdicts of the row before) is set by
    // the text's line box, the font's reach times its lines, not by how far its letters reach.
    if (!mine && theirs && direction[0] === 0 && !(item instanceof ElementSpec)) {
      const edge = direction[1] < 0 ? theirs.last - theirs.descent - buff - obj.getTop()[1] : theirs.first + theirs.ascent + buff - obj.getBottom()[1];
      obj.shift([0, edge, 0]);
    }
    // A verdict hangs from its first line box under its tile, so the verdicts of a row share a baseline.
    if (mine && !theirs && item instanceof ElementSpec && item.verdictOf !== null && direction[0] === 0) {
      const edge = direction[1] < 0 ? reference.getBottom()[1] - buff - (mine.first + mine.ascent) : reference.getTop()[1] + buff - (mine.last - mine.descent);
      obj.shift([0, edge, 0]);
    }
    if (mine && theirs) {
      if (direction[1] === 0) obj.shift([0, theirs.first - mine.first, 0]);
      else if (direction[1] < 0) {
        const lead = Math.max(0, theirs.interline - theirs.ascent - theirs.descent);
        obj.shift([0, theirs.last - theirs.descent - lead - buff - mine.ascent - mine.first, 0]);
      } else {
        const lead = Math.max(0, mine.interline - mine.ascent - mine.descent);
        obj.shift([0, theirs.first + theirs.ascent + lead + buff + mine.descent - mine.last, 0]);
      }
    }
    // Icons line up by their symbols, not by the boxes their labels make: a label above one and below
    // the other would otherwise stagger them, and an arrow between them would slant.
    const myBody = (obj as BodyMobject).markupBody;
    const theirBody = (reference as BodyMobject).markupBody;
    if (myBody && theirBody && !diagonal) {
      const axis = direction[0] !== 0 ? 1 : 0;
      const delta: [number, number, number] = [0, 0, 0];
      delta[axis] = theirBody.getCenter()[axis] - myBody.getCenter()[axis];
      obj.shift(delta);
    }
  }
  for (const [key, direction] of Object.entries(ALIGNMENTS)) {
    if (key in attrs) obj.alignTo(referenced(objects, textReference(attrs[key].slice(1))), direction);
  }
  if ('baseline-aligned' in attrs) {
    const reference = referenced(objects, textReference(attrs['baseline-aligned'].slice(1)));
    obj.shift([0, baselineY(reference) - baselineY(obj), 0]);
  }
  // An explicit coordinate may override the otherwise centered orthogonal axis.
  for (const [key, axis] of [['x', 0], ['y', 1]] as const) {
    if (key in attrs) {
      const point = positionAnchor(item, obj, textAnchor);
      const delta: [number, number, number] = [0, 0, 0];
      delta[axis] = canvasAxis(frame, axis, Number(attrs[key])) - point[axis];
      obj.shift(delta);
    }
  }
}

/** One coordinate of a scope (axis 0 for x, 1 for y, which grows downward) on the canvas. */
export function canvasAxis(frame: Frame, axis: 0 | 1, value: number): number {
  const unit = frame.unit ?? 1;
  return axis === 0 ? frame.x + unit * value : frame.y - unit * value;
}

/** What a renderer is made with: the layout, the document's base path, macros, preloaded assets, and the deck's library folders and modules. */
/** The point where a ray from the center of `obj` along `direction` leaves its box, turned with it by `angle=`. */
export function boundaryPoint(obj: Mobject, direction: [number, number, number], shift = 0): [number, number, number] {
  const { center, half, angle } = shapeFrame(obj);
  // The direction in the box's own frame, and the way back.
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const d = angle ? [cos * direction[0] + sin * direction[1], -sin * direction[0] + cos * direction[1]] : direction;
  // The line leaves from the center, or `shift` to the left of it across the direction (an offset arrow).
  const norm = Math.hypot(d[0], d[1]);
  const s = shift && norm > 1e-12 ? [(-d[1] / norm) * shift, (d[0] / norm) * shift] : [0, 0];
  const point = (t: number): [number, number, number] => {
    const [x, y] = [s[0] + d[0] * t, s[1] + d[1] * t];
    return angle ? [center[0] + cos * x - sin * y, center[1] + sin * x + cos * y, center[2]] : [center[0] + x, center[1] + y, center[2]];
  };
  // A circle, a dot or an ellipse is met on its outline, not on the corner of its box.
  if ((obj as RoundMobject).markupRound) {
    if (!(half[0] > 0 && half[1] > 0)) return point(0);
    const a = (d[0] / half[0]) ** 2 + (d[1] / half[1]) ** 2;
    const b = 2 * ((s[0] * d[0]) / half[0] ** 2 + (s[1] * d[1]) / half[1] ** 2);
    const c = (s[0] / half[0]) ** 2 + (s[1] / half[1]) ** 2 - 1;
    const disc = b * b - 4 * a * c;
    return a < 1e-12 || disc < 0 ? point(0) : point((-b + Math.sqrt(disc)) / (2 * a));
  }
  let t = Infinity;
  for (const axis of [0, 1] as const) {
    if (Math.abs(d[axis]) > 1e-9 && half[axis] > 0) t = Math.min(t, (Math.sign(d[axis]) * half[axis] - s[axis]) / d[axis]);
  }
  return Number.isFinite(t) ? point(Math.max(0, t)) : point(0);
}

export interface MarkupRendererOptions {
  layout?: LayoutConfig;
  /** Base URL for images; relative paths resolve against it. */
  basePath?: string;
  /** The deck's LaTeX macros, in MathJax's form: an expansion, or [expansion, arguments, default of an optional first one]. */
  macros?: Record<string, MacroDefinition>;
  /** The deck's background color, which halo bridges take unless they name another; white by default. */
  background?: string;
  /** Preloaded assets keyed by document-relative path, e.g. data URIs in single-file bundles. */
  assets?: Record<string, string>;
  /**
   * Folders searched for a file (an image, a video, a page) after the document's own, as
   * absolute URLs ending in a slash, or as keys of `assets` ending in a slash in a bundle.
   */
  paths?: string[];
  /**
   * The folder of the file that a line of the expanded markup came from, relative to the main
   * document and ending in a slash ('' for the main document's own lines): a relative path written
   * in an imported file names a file next to it.
   */
  folderOf?: (line: number) => string;
  /** Folders searched for artworks (`name.svg`, or `name.js`, `.mjs`, `.ts`), the same way. */
  artworks?: string[];
  /** Artwork modules bundled ahead of time, by name; an export carries them this way. */
  artworkModules?: Record<string, ArtworkModule>;
  /** Folders with font files, `Family.woff2` (`.woff`, `.ttf`, `.otf`) and `Family-Bold`, `-Italic`, `-BoldItalic` variants. */
  fonts?: string[];
  /** Folders with effect modules, `name.js`/`.ts`, for `[[effect: name …]]`. */
  effects?: string[];
  /** Folders with chart modules, `type.js`/`.ts`, for `type=` of a chart. */
  charts?: string[];
  /** Folders with language profiles, `lang.json`, for the fences of listings. */
  languages?: string[];
  /** Folders with code themes, `name.json`, for `layout.codeTheme`. */
  codeThemes?: string[];
  /** Folders with directive modules, `name.js`/`.ts`, for `[[name: …]]` the dialect does not know. */
  directives?: string[];
  directiveModules?: Record<string, DirectiveModule>;
  effectModules?: Record<string, EffectModule>;
  chartModules?: Record<string, ChartModule>;
}

/** Faces the player bundles or the browser has: never looked for in a deck's font folders. */
const BUNDLED_FONTS = new Set([DEFAULT_TEXT_FONT, DEFAULT_CODE_FONT, DEFAULT_HANDWRITING_FONT]);
const FONT_VARIANTS: Array<[suffix: string, weight: string, style: string]> = [['', '400', 'normal'], ['-Bold', '700', 'normal'], ['-Italic', '400', 'italic'], ['-BoldItalic', '700', 'italic']];
const FONT_EXTENSIONS = ['woff2', 'woff', 'ttf', 'otf'];
const MODULE_EXTENSIONS = ['js', 'mjs', 'ts'];

// Formulas read by the engine keep every point of their glyphs (see pathdata.ts).
installMathPathFix();

/** Create engine objects for AST elements. Subclass `make` to customize. */
export class MarkupRenderer {
  readonly layout: LayoutConfig;
  readonly basePath: string;
  /** The deck's background color. */
  readonly background: string;
  /** The deck's LaTeX macros, expanded in every formula before MathJax reads it. */
  readonly macros: ReadonlyMap<string, Macro>;
  /** The macros without arguments, also handed to MathJax for what expansion leaves alone. */
  private readonly _plainMacros: Record<string, string> | undefined;
  readonly assets: Record<string, string>;
  readonly paths: string[];
  /** The folder, relative to the main document, of the file each line of the markup came from. */
  readonly folderOf: (line: number) => string;
  readonly artworks: string[];
  readonly artworkModules: Record<string, ArtworkModule>;
  readonly fonts: string[];
  readonly effects: string[];
  readonly charts: string[];
  readonly languages: string[];
  readonly codeThemes: string[];
  readonly directives: string[];
  readonly directiveModules: Record<string, DirectiveModule>;
  readonly effectModules: Record<string, EffectModule>;
  readonly chartModules: Record<string, ChartModule>;
  private readonly _parser = new MarkupParser();
  private readonly _sources = new Map<string, Promise<RasterSource>>();
  private readonly _located = new Map<string, Promise<string>>();
  private readonly _probed = new Map<string, Promise<boolean>>();
  private readonly _modules = new Map<string, Promise<unknown>>();
  private readonly _fonts = new Map<string, Promise<void>>();
  private readonly _loadedEffects = new Map<string, EffectModule>();
  private readonly _languages = new Map<string, Promise<void>>();
  private _layoutFonts: Promise<void> | null = null;
  private _codeTheme: Promise<CodeTheme | undefined> | null = null;

  constructor(options: MarkupRendererOptions = {}) {
    this.layout = options.layout ?? new LayoutConfig();
    this.basePath = options.basePath ?? '';
    this.background = parseColor(options.background ?? '#FFFFFF');
    this.macros = compileMacros(options.macros);
    this._plainMacros = plainMacros(this.macros);
    this.assets = options.assets ?? {};
    this.paths = options.paths ?? [];
    this.folderOf = options.folderOf ?? (() => '');
    this.artworks = options.artworks ?? [];
    this.artworkModules = options.artworkModules ?? {};
    this.fonts = options.fonts ?? [];
    this.effects = options.effects ?? [];
    this.charts = options.charts ?? [];
    this.languages = options.languages ?? [];
    this.codeThemes = options.codeThemes ?? [];
    this.directives = options.directives ?? [];
    this.directiveModules = options.directiveModules ?? {};
    this.effectModules = options.effectModules ?? {};
    this.chartModules = options.chartModules ?? {};
  }

  /** The URL of `file` in the first of `folders` that has it, or null. */
  private async _fileIn(file: string, folders: string[], kind: 'file' | 'module' | 'page' = 'file'): Promise<string | null> {
    for (const folder of folders) {
      const [url] = this._candidates(file, [folder]).slice(1);
      if (!url) continue;
      if (url.startsWith('data:')) return url;
      // A bundled folder travels whole: what it lacks is on no server either.
      if (this._bundled(folder)) continue;
      if (await this._exists(url, kind)) return url;
    }
    return null;
  }

  /** Whether `folder` came along in the bundle (an export embedded at least one of its files). */
  private _bundled(folder: string): boolean {
    const prefix = folder.replace(/^\.\//, '');
    return Object.keys(this.assets).some((key) => key.startsWith(prefix));
  }

  /** The module `name.js`, `.mjs` or `.ts` in the first of `folders` that has it, imported once; null when none has. */
  private _moduleIn<T>(name: string, folders: string[]): Promise<T | null> {
    const key = `${folders.join('|')}::${name}`;
    let pending = this._modules.get(key);
    if (!pending) {
      pending = (async () => {
        for (const extension of MODULE_EXTENSIONS) {
          const url = await this._fileIn(`${name}.${extension}`, folders, 'module');
          if (url && !url.startsWith('data:')) return (await import(/* @vite-ignore */ url)) as T;
        }
        return null;
      })();
      this._modules.set(key, pending);
    }
    return pending as Promise<T | null>;
  }

  /**
   * Load a font family from the deck's font folders unless it is bundled or was loaded
   * already: `Family.woff2` (or `.woff`, `.ttf`, `.otf`), and the `-Bold`, `-Italic` and
   * `-BoldItalic` variants when the folder has them. A family no folder has is left to the
   * browser, as a system font.
   */
  ensureFont(family: string | undefined): Promise<void> {
    const clean = (family ?? '').replace(/^"|"$/g, '').trim();
    if (!clean || BUNDLED_FONTS.has(clean) || typeof document === 'undefined' || typeof FontFace === 'undefined') return Promise.resolve();
    const folders = [...this.fonts, ...this.paths];
    if (!folders.length) return Promise.resolve();
    let pending = this._fonts.get(clean);
    if (!pending) {
      pending = (async () => {
        for (const [suffix, weight, style] of FONT_VARIANTS) {
          for (const extension of FONT_EXTENSIONS) {
            const url = await this._fileIn(`${clean}${suffix}.${extension}`, folders);
            if (!url) continue;
            try {
              const face = new FontFace(clean, `url(${JSON.stringify(url)})`, { weight, style });
              await face.load();
              document.fonts.add(face);
            } catch (error) {
              console.warn(`[zoomdown] could not load the font ${clean}${suffix} from ${url}:`, error);
            }
            break;
          }
        }
      })();
      this._fonts.set(clean, pending);
    }
    return pending;
  }

  /** The prose and code faces of the layout, loaded once before any text is laid out. */
  layoutFonts(): Promise<void> {
    this._layoutFonts ??= Promise.all([this.ensureFont(this.layout.font), this.ensureFont(this.layout.codeFont)]).then(() => undefined);
    return this._layoutFonts;
  }

  /**
   * An effect of the deck's own, by name, from the bundled modules or the effects folders;
   * loaded ahead of playback, since effects are made when their step plays.
   */
  async effect(name: string): Promise<EffectModule | null> {
    const bundled = this.effectModules[name];
    const module = bundled ?? (await this._moduleIn<EffectModule>(name, [...this.effects, ...this.paths]));
    if (module) this._loadedEffects.set(name, module);
    return module;
  }

  /** The animation of a loaded effect of the deck's own, or null for a built-in name. */
  customEffect(name: string, target: Mobject, options: EffectOptions): Animation | null {
    const module = this._loadedEffects.get(name) ?? this.effectModules[name];
    return module ? effectFromModule(module, target, options) : null;
  }

  /** A chart module of the deck's own, by type name, or null. */
  chart(type: string): Promise<ChartModule | null> {
    const bundled = this.chartModules[type];
    return bundled ? Promise.resolve(bundled) : this._moduleIn<ChartModule>(type, [...this.charts, ...this.paths]);
  }

  /** Register the language profile `lang.json` of the deck's languages folders for a fence language the player does not know. */
  language(lang: string): Promise<void> {
    const key = lang.trim().toLowerCase();
    if (knownLanguage(key)) return Promise.resolve();
    let pending = this._languages.get(key);
    if (!pending) {
      pending = (async () => {
        const url = await this._fileIn(`${key}.json`, [...this.languages, ...this.paths]);
        if (!url) return;
        try {
          const profile = (await (await fetch(url)).json()) as Language & { aliases?: string[] };
          registerLanguage(key, profile);
        } catch (error) {
          console.warn(`[zoomdown] the language profile ${url} could not be read:`, error);
        }
      })();
      this._languages.set(key, pending);
    }
    return pending;
  }

  /** The code theme `layout.codeTheme` names, `name.json` in the code-themes folders, loaded once; undefined for the default. */
  codeTheme(): Promise<CodeTheme | undefined> {
    this._codeTheme ??= (async () => {
      const name = this.layout.codeTheme;
      if (!name) return undefined;
      const url = await this._fileIn(`${name}.json`, [...this.codeThemes, ...this.paths]);
      if (!url) {
        console.warn(`[zoomdown] no code theme ${name}.json in the deck's code-themes folders`);
        return undefined;
      }
      return (await (await fetch(url)).json()) as CodeTheme;
    })();
    return this._codeTheme;
  }

  /**
   * Whether `url` answers with what is asked for, asked once: a module must come back as
   * JavaScript and a file as anything but a page, since a development server answers every
   * path with its page. A page (`.html`) is asked for as such. Without `fetch` (tests)
   * everything is taken to exist.
   */
  private _exists(url: string, kind: 'file' | 'module' | 'page' = 'file'): Promise<boolean> {
    const key = `${kind} ${url}`;
    let pending = this._probed.get(key);
    if (!pending) {
      pending = typeof fetch === 'undefined'
        ? Promise.resolve(true)
        : fetch(url, { method: 'HEAD' }).then((response) => {
          if (!response.ok) return false;
          const type = (response.headers.get('content-type') ?? '').toLowerCase();
          if (kind === 'module') return /javascript|ecmascript|typescript/.test(type);
          if (kind === 'page') return true;
          return !type.includes('text/html');
        }, () => false);
      this._probed.set(key, pending);
    }
    return pending;
  }

  /** The candidates for a relative path: a preloaded asset or a URL in the document's folder, then in each search folder. */
  private _candidates(path: string, folders: string[]): string[] {
    const clean = path.replace(/^\.\//, '');
    const first = this.resolveUrl(path);
    const candidates = [first];
    for (const folder of folders) {
      const key = folder + clean;
      const preloaded = this.assets[key];
      if (preloaded) candidates.push(preloaded);
      else if (/^(?:[a-z]+:)?\/\//i.test(folder) || folder.startsWith('/')) candidates.push(folder + clean);
      else candidates.push(this.resolveUrl(folder + clean));
    }
    return candidates;
  }

  /**
   * Find a file named in the document: in its own folder, then in each of the deck's search
   * folders, the first that answers; a path that is absolute, a data URI or preloaded is taken
   * as it is. When nothing answers, the document's own URL is returned, so the error names it.
   */
  locate(path: string, folders: string[] = this.paths, line?: number): Promise<string> {
    const folder = line === undefined || this._absolute(path) ? '' : this.folderOf(line);
    // A path written in an imported file names a file next to it; until 0.9.32 it named one next
    // to the main document, so that place comes next, before the search folders.
    const own = folder ? besideFile(folder, path) : path;
    const first = this.resolveUrl(own);
    const preloaded = this.assets[own] ?? this.assets[own.replace(/^\.\//, '')];
    if ((!folders.length && !folder) || this._absolute(path) || preloaded) return Promise.resolve(first);
    const key = `${folders.join('|')}::${folder}::${path}`;
    let pending = this._located.get(key);
    if (!pending) {
      pending = (async () => {
        const candidates = folder ? [first, ...this._candidates(path, folders)] : this._candidates(path, folders);
        const kind = /\.x?html?(\?|#|$)/i.test(path) ? 'page' : 'file';
        for (const candidate of candidates) {
          if (candidate.startsWith('data:') || (await this._exists(candidate, kind))) return candidate;
        }
        return candidates[0];
      })();
      this._located.set(key, pending);
    }
    return pending;
  }

  private _absolute(path: string): boolean {
    return /^(?:[a-z]+:)?\/\//i.test(path) || path.startsWith('data:') || path.startsWith('/');
  }

  /**
   * An artwork of the deck's own, by name: a module bundled with the deck, else `name.js`,
   * `name.mjs`, `name.ts` or `name.svg` in the artworks folders (then in the search folders),
   * drawn with the icon options. Throws, with the line, when no folder has it.
   */
  async artwork(name: string, options: ArtworkOptions, line: number): Promise<Mobject> {
    const bundled = this.artworkModules[name];
    if (bundled) return artworkFromModule(bundled, options);
    const folders = [...this.artworks, ...this.paths];
    const module = await this._moduleIn<ArtworkModule>(name, folders);
    if (module) return artworkFromModule(module, options);
    const svg = await this._fileIn(`${name}.svg`, folders);
    // The drawing keeps its own colors; `currentColor` in it follows `color=`, else the deck's text color.
    if (svg) return loadSvgMobject(svg, { height: options.size, defaultColor: 'color' in options.attributes ? options.color : options.foreground });
    const where = folders.length ? ` or in ${folders.join(', ')}` : '';
    throw new MarkupError(`Unknown icon or artwork ${JSON.stringify(name)}: not a built-in icon (${[...ICON_KINDS].join(', ')}) and no ${name}.svg, ${name}.js or ${name}.ts in the deck's artworks folders${where}`, line);
  }


  /**
   * A directive of the deck's own, drawn by the module `name.js`/`.ts` of the directives folders
   * (bundled ahead in an export), with the directive's attributes and the deck's style.
   */
  async directive(element: ElementSpec, fontSize: number, width: number, color: string): Promise<Mobject> {
    const name = element.source;
    const module = this.directiveModules[name] ?? (await this._moduleIn<DirectiveModule>(name, [...this.directives, ...this.paths]));
    if (!module) {
      throw new MarkupError(`Unknown directive ${JSON.stringify(name)}: not one of the dialect's and no ${name}.js or ${name}.ts in the deck's directives folders`, element.line);
    }
    const attrs = element.attributes;
    const strokeWidth = Number(attrs.stroke_width ?? 2);
    const fillColor = attrs.fill_color ? parseColor(attrs.fill_color) : color;
    const fillOpacity = Number(attrs.fill_opacity ?? 0);
    // Colors arrive as CSS values, the deck's names resolved as the built-in directives resolve them.
    const attributes = Object.fromEntries(Object.entries(attrs).map(([key, value]) => {
      if (!/(^|_)color$/.test(key)) return [key, value];
      try {
        return [key, parseColor(value)];
      } catch {
        return [key, value];
      }
    }));
    const options: DirectiveOptions = {
      name, attributes, resolveColor: (value) => parseColor(value), color, fontSize, width, foreground: this.layout.color, layout: this.layout,
      sketch: sketchOptions(element, { color, strokeWidth, fillColor, fillOpacity }),
      text: (markup, size = fontSize, maxWidth = width) => {
        if (typeof markup !== 'string') {
          throw new MarkupError(`[[${element.source}: …]] asked for the text of ${markup === undefined ? 'an undefined value' : JSON.stringify(markup)}: text() takes a string (an attribute the directive was not given?)`, element.line);
        }
        return this.text(this._parser.parseInlineSpans(markup, element.line), size, maxWidth, color, attrs.font);
      },
      icon: (iconName, iconOptions = {}) => {
        if (!ICON_KINDS.has(iconName)) throw new MarkupError(`[[${name}: …]] asks for an icon ${JSON.stringify(iconName)} that is not built in`, element.line);
        return makeIcon(iconName as IconName, { size: 1, color, strokeWidth, fillColor, fillOpacity, ...iconOptions });
      },
      artwork: (artworkName, attributes = {}) => this.artwork(artworkName, {
        size: 1, color, strokeWidth, fillColor, fillOpacity, attributes, foreground: this.layout.color,
      }, element.line),
    };
    try {
      return await directiveFromModule(module, options);
    } catch (error) {
      if (error instanceof MarkupError) throw error;
      throw new MarkupError(`[[${name}: …]]: ${(error as Error).message}`, element.line);
    }
  }

  /** Resolve an asset path relative to the document. */
  resolveUrl(path: string): string {
    const preloaded = this.assets[path] ?? this.assets[path.replace(/^\.\//, '')];
    if (preloaded) return preloaded;
    if (/^(?:[a-z]+:)?\/\//i.test(path) || path.startsWith('data:') || path.startsWith('/')) return path;
    const base = this.basePath || (typeof location !== 'undefined' ? location.href : '');
    try {
      return new URL(path, base).href;
    } catch {
      return path;
    }
  }

  private _rasterSource(path: string, line?: number): Promise<RasterSource> {
    const folder = line === undefined ? '' : this.folderOf(line);
    const key = `${folder}::${path}`;
    let pending = this._sources.get(key);
    if (!pending) {
      pending = this.locate(path, this.paths, line).then((url) => RasterSource.load(url));
      this._sources.set(key, pending);
    }
    return pending;
  }

  /**
   * Render a math object with its left edge at x = 0 and baseline at y = 0. Characters MathJax has
   * no glyph for are drawn in the text font, `fontFamily` (the prose's by default), and the space a
   * formula that draws starts or ends with keeps its width.
   */
  async mathPiece(latex: string, color: string, fontSize: number, fontFamily = this.layout.fontFamily): Promise<MathPiece> {
    let source = expandMacros(latex, this.macros);
    let glyphs: RuledGlyph[] = [];
    if (/[^\x00-\x7f]/.test(source)) {
      const ruled = await this._ruleGlyphs(source, fontSize, fontFamily);
      if (ruled) ({ latex: source, glyphs } = ruled);
    }
    // Space at the edges of a formula that draws is measured as a formula of its own, before and
    // after the rest, which is measured by its ink; so is the space next to an empty group there.
    const { lead, core, trail } = edgeSpaces(source);
    const groups = await this._emptyGroupSpace(core, fontSize);
    if (!lead && !trail && !groups) return this._mathPiece(source, glyphs, color, fontSize, fontFamily);
    const rules = (part: string) => part.split(GLYPH_RULE_MARK).length - 1;
    const [before, piece, after] = await Promise.all([
      lead ? this._mathPiece(lead, glyphs.slice(0, rules(lead)), color, fontSize, fontFamily) : null,
      this._mathPiece(core, glyphs.slice(rules(lead), rules(lead) + rules(core)), color, fontSize, fontFamily),
      trail ? this._mathPiece(trail, glyphs.slice(rules(lead) + rules(core)), color, fontSize, fontFamily) : null,
    ]);
    const start = Math.max(0, before?.advance ?? 0) + (groups?.before ?? 0);
    piece.mobject.shift([start, 0, 0]);
    const end = (groups?.after ?? 0) + Math.max(0, after?.advance ?? 0);
    return { ...piece, advance: start + piece.advance + end, inset: (piece.inset ?? 0) + start };
  }

  /**
   * The space TeX puts between a formula's ink and the empty group (`{}`) it starts or ends with,
   * or null without one. The group adds that space to the typeset width and nothing to the ink but
   * what it adds inside, as a binary operator it makes binary, `m + {}`, is spaced on both sides.
   */
  private async _emptyGroupSpace(core: string, fontSize: number): Promise<{ before: number; after: number } | null> {
    const { withoutLead, withoutTrail } = emptyEdgeGroups(core);
    if (withoutLead === null && withoutTrail === null) return null;
    const em = ((fontSize * 4) / 3) / PX_PER_WORLD_BASE;
    // A typeset width less the ink: the edge glyphs' side bearings and the space at the edges.
    const margin = async (latex: string) => {
      const macros = this._plainMacros ? { macros: this._plainMacros } : {};
      const [rendered, tex] = await Promise.all([
        renderLatexToSVG(preprocessLatex(expandMacros(latex, this.macros)), { displayMode: true, ...macros }).catch(() => null),
        this._mathTex(latex, '#000000', fontSize).catch(() => null),
      ]);
      if (!rendered || latexErrorOf(rendered.svgString) || !tex || !hasInk(tex)) return null;
      return (rendered.width / 1000) * em - tex.getWidth();
    };
    const whole = await margin(core);
    if (whole === null) return null;
    // A group that is a command's argument, `\frac{a}{}`, leaves an error behind.
    const space = async (rest: string | null) => {
      const without = rest === null ? null : await margin(rest);
      return without === null ? 0 : Math.max(0, whole - without);
    };
    const [before, after] = await Promise.all([space(withoutLead), space(withoutTrail)]);
    return before || after ? { before, after } : null;
  }

  /**
   * A formula as `\rule`s of the width of the characters MathJax has no glyph for, with those
   * characters, or null when it has none.
   */
  private async _ruleGlyphs(source: string, fontSize: number, fontFamily: string): Promise<{ latex: string; glyphs: RuledGlyph[] } | null> {
    const chars = [...new Set([...source].filter((char) => (char.codePointAt(0) as number) >= 0x80))];
    const foreign = new Set<string>();
    await Promise.all(chars.map(async (char) => {
      if (await foreignGlyph(char)) foreign.add(char);
    }));
    if (!foreign.size) return null;
    await this.layoutFonts();
    const px = ((fontSize * 4) / 3) * textResolutionScale();
    const width = (char: string) => measureRun({ text: char, bold: false, italic: false, color: '#000000', mono: false, href: null }, px, fontFamily).advance / px;
    return ruleGlyphs(source, (char) => foreign.has(char), width, GLYPH_RULE_HEIGHT);
  }

  /**
   * Draw each character over its rule in the text font, as large as the rule is wide for it (a
   * script's smaller), in the rule's color, and take the rule away.
   */
  private _drawGlyphs(tex: Mobject, glyphs: RuledGlyph[], color: string, fontSize: number, fontFamily: string): Mobject {
    const em = ((fontSize * 4) / 3) / PX_PER_WORLD_BASE;
    const members = tex.getFamily().filter((member): member is VMobject => member instanceof VMobject && member.hasOwnPoints());
    const lines: Mobject[] = [];
    let from = 0;
    for (const glyph of glyphs) {
      // A rule is told from the formula's own by its proportions, a hair high for its width.
      const ratio = GLYPH_RULE_HEIGHT / glyph.width;
      const index = members.findIndex((member, k) => k >= from && member.getWidth() > 0 && Math.abs(member.getHeight() / member.getWidth() - ratio) <= 0.03 * ratio);
      if (index < 0) continue;
      from = index + 1;
      const rule = members[index];
      const line = new StyledLine({
        runs: [{ text: glyph.char, bold: false, italic: false, color: rule.fillColor ?? color, mono: false, href: null }],
        fontSize: fontSize * (rule.getWidth() / (glyph.width * em)), fontFamily, baseColor: color, measure: 'ink',
      });
      line.placeOrigin(rule.getLeft()[0], rule.getBottom()[1]);
      (rule.parent ?? tex).remove(rule);
      lines.push(line);
    }
    return lines.length ? new Group(tex, ...lines) : tex;
  }

  /** A formula's piece once its characters without glyphs are rules and its edges hold no space. */
  private async _mathPiece(latex: string, glyphs: RuledGlyph[], color: string, fontSize: number, fontFamily: string): Promise<MathPiece> {
    const [obj, probe] = await Promise.all([
      this._mathTex(latex, color, fontSize),
      this._mathTex(['\\mathrm{H}', latex], color, fontSize),
    ]);
    let baseline = probe.getPart(0).getBottom()[1];
    const probeHeight = probe.getHeight();
    probe.remove(probe.getPart(0));
    let center = probe.isEmpty() ? [0, 0, 0] : probe.getCenter();
    const height = probe.isEmpty() ? probeHeight : probe.getHeight();
    const fraction = height > 0 ? (baseline - center[1]) / height : 0;
    const left = obj.getLeft()[0];
    const objCenterY = obj.getCenter()[1];
    const objHeight = obj.getHeight();
    baseline = objCenterY + fraction * objHeight;
    obj.shift([-left, -baseline, 0]);
    (obj as AnyMobject).markupBaselineFraction = fraction;
    const top = obj.getTop()[1];
    const bottom = obj.getBottom()[1];
    // A formula of space alone has no ink to measure. A phantom takes the room of what it hides,
    // which a formula's ink measures, so that `$\phantom{X}$` is as wide as `$X$`; other space,
    // `\quad` or `\hspace{…}`, is as wide as it is typeset, in thousandths of its em, the prose's.
    const typeset = (obj as TypesetMobject).markupTypesetWidth;
    if (typeset !== undefined) {
      let advance = (typeset / 1000) * (((fontSize * 4) / 3) / PX_PER_WORLD_BASE);
      const shown = latex.replace(/\\h?phantom(?![A-Za-z])/g, '');
      if (shown !== latex) {
        const visible = await this._mathTex(shown, color, fontSize).catch(() => null);
        if (visible && hasInk(visible)) advance = visible.getWidth();
      }
      return { mobject: obj, advance, ascent: 0, descent: 0, blank: true };
    }
    const drawn = glyphs.filter((glyph) => !glyph.hidden);
    if (!drawn.length) return { mobject: obj, advance: obj.getWidth(), ascent: Math.max(0, top), descent: Math.max(0, -bottom) };
    // The rules give the formula's width; the characters drawn over them its height.
    const advance = obj.getWidth();
    const mobject = this._drawGlyphs(obj, drawn, color, fontSize, fontFamily);
    const extent = mobject.getHeight();
    (mobject as AnyMobject).markupBaselineFraction = extent > 0 ? -mobject.getCenter()[1] / extent : 0;
    return { mobject, advance, ascent: Math.max(0, mobject.getTop()[1]), descent: Math.max(0, -mobject.getBottom()[1]) };
  }

  private async _mathTex(latex: string | string[], color: string, fontSize: number): Promise<MathTex> {
    const prepare = (source: string) => preprocessLatex(expandMacros(source, this.macros));
    const processed = Array.isArray(latex) ? latex.map(prepare) : prepare(latex);
    const macros = this._plainMacros ? { macros: this._plainMacros } : {};
    // Prose sizes are points (an em of fontSize * 4/3 canvas pixels); the engine sizes formulas in
    // pixels. Scaling by 4/3 gives formulas and prose of the same `fontSize` the same em.
    const tex = new MathTex({ latex: processed, color, fontSize: fontSize * MATH_SIZE_RATIO, ...macros });
    await tex.waitForRender();
    // MathJax shows an error in place of the formula, which the engine leaves out: nothing is drawn.
    if (!hasInk(tex)) {
      const source = Array.isArray(processed) ? processed.join('') : processed;
      const rendered = await renderLatexToSVG(source, { displayMode: true, ...macros }).catch(() => null);
      const message = rendered && latexErrorOf(rendered.svgString);
      if (message) throw new LatexError(`${message} in $${Array.isArray(latex) ? latex[latex.length - 1] : latex}$`);
      // Without an error it is space alone, `\phantom{MMM}` or `\quad`: its typeset width, in thousandths of an em.
      if (rendered) (tex as TypesetMobject).markupTypesetWidth = rendered.width;
    }
    applyLatexColors(tex);
    applyLatexBoxes(tex, ((fontSize * 4) / 3) / PX_PER_WORLD_BASE);
    return tex;
  }

  /**
   * A shape with its labels: `label` in its middle (`label-side=center`, the default) or beside it,
   * and `sublabel` beside it (below by default), `label-buff` and `sublabel-buff` away (0.1), at
   * the shape's `font-size` and `sublabel-font-size`, in the shape's color unless `label-color` and
   * `sublabel-color` say otherwise. The shape stays what places the whole and what arrows, lines
   * and blobs reach, so that the labels change neither.
   */
  private async _shapeLabels(element: ElementSpec, shape: Mobject, size: number, color: string): Promise<Mobject> {
    const attrs = element.attributes;
    const parts: Mobject[] = [shape];
    const directions: Record<string, [number, number, number]> = { below: [0, -1, 0], above: [0, 1, 0], left: [-1, 0, 0], right: [1, 0, 0] };
    for (const [key, fallback] of [['label', 'center'], ['sublabel', 'below']] as const) {
      if (!attrs[key]) continue;
      const fontSize = key === 'label' ? size : numberValue(attrs, 'sublabel_font_size', element.line, size) as number;
      const tint = attrs[`${key}_color`] ? parseColor(attrs[`${key}_color`]) : color;
      // A label wraps at label_width or sublabel_width, else not at all.
      const wrap = numberValue(attrs, `${key}_width`, element.line, 100) as number;
      const text = await this.text(this._parser.parseInlineSpans(attrs[key], element.line), fontSize, wrap, tint, attrs.font);
      const side = attrs[`${key}_side`] ?? fallback;
      if (side === 'center') text.moveTo(anchorPoint(shape, 'center'));
      // Beside it by the text's box, as `at=top:#shape.bottom` puts it, centered on the other axis.
      else text.nextTo(shape, directions[side], numberValue(attrs, `${key}_buff`, element.line, 0.1) as number);
      parts.push(text);
    }
    const group = new Group(...parts) as PartsMobject & BodyMobject & AnchoredMobject;
    group.markupParts = parts;
    group.markupBody = shape;
    group.markupAnchor = shape;
    return group;
  }

  /** Create one local mobject; connections follow anchor layout. */
  async make(element: ElementSpec, maxWidth: number, options: { columns?: SharedColumns; frame?: Frame } = {}): Promise<Mobject> {
    const attrs = element.attributes;
    const frame = options.frame ?? LOCAL_FRAME;
    const size = this._size(element);
    const width = numberValue(attrs, 'width', element.line, maxWidth) as number;
    const color = attrs.color ? parseColor(attrs.color) : this.layout.color;
    let obj: Mobject;
    // A drawing made at its height already, which scaling would leave with strokes of the wrong width.
    let sized = false;
    if (element.kind === 'iframe') {
      const boxWidth = Number(attrs.width);
      const boxHeight = Number(attrs.height);
      const box = new Rectangle({ width: boxWidth, height: boxHeight });
      // No border unless stroke_width asks for one, in color, around the placeholder and the live page.
      box.setStyle({ strokeColor: color, strokeWidth: numberValue(attrs, 'stroke_width', element.line, 0) as number });
      // A lightly tinted box stands for the page, unless a poster does: then the box is all but
      // invisible (the live page still finds its place by it) and the poster fills it, edge to edge.
      box.setFill(color, attrs.poster ? 0.001 : 0.06);
      const caption = attrs.title ?? element.source;
      let inside: Mobject | null = null;
      if (attrs.poster) {
        // A still of the page for previews, fitted to the box.
        inside = await this.loadImage(attrs.poster, boxWidth, element.line);
        if (inside.getHeight() > boxHeight && inside.getHeight() > 0) inside.scaleToFitHeight(boxHeight);
      } else {
        const label = await this.text([{ content: caption, kind: 'code', bold: false, italic: false, color: null }], this.layout.fontSize * 0.7, boxWidth - 0.4, color);
        if (label.getWidth() > 0) inside = label;
      }
      inside?.moveTo([0, 0, 0]);
      obj = new IframeHost(await this.locate(element.source, this.paths, element.line), box, inside, caption);
    } else if (element.kind === 'image' && VIDEO_EXTENSIONS.test(element.source)) {
      // A clip that cannot load (a missing file, a codec the browser lacks) leaves its place blank
      // and a warning in the console, rather than stopping the deck.
      const video = new VideoClip(await this.locate(element.source, this.paths, element.line), { width, muted: attrs.muted !== 'false' });
      await video.waitForLoad();
      obj = video;
    } else if (element.kind === 'image') {
      if (/\.svg(?:[?#].*)?$/i.test(element.source)) {
        // An SVG is drawn at its size at once: the engine keeps a stroke's width when a shape is scaled.
        const tall = numberValue(attrs, 'height', element.line);
        try {
          obj = await loadSvgMobject(await this.locate(element.source, this.paths, element.line), tall !== null && tall > 0 ? { height: tall, defaultColor: this.layout.color } : { width, defaultColor: this.layout.color });
          sized = tall !== null && tall > 0;
        } catch (error) {
          throw new MarkupError(`Image not found: ${element.source} (${(error as Error).message})`, element.line);
        }
      } else {
        let source: RasterSource;
        try {
          source = await this._rasterSource(element.source, element.line);
        } catch (error) {
          throw new MarkupError(`Image not found: ${element.source} (${(error as Error).message})`, element.line);
        }
        const image = new RasterImage(source, { width });
        await image.waitForLoad();
        obj = image;
      }
    } else if (SHAPES.has(element.kind)) {
      if (element.kind === 'rectangle') {
        const radius = Number(attrs.corner_radius ?? 0);
        obj = radius
          ? new RoundedRectangle({ width: Number(attrs.width), height: Number(attrs.height), cornerRadius: radius })
          : new Rectangle({ width: Number(attrs.width), height: Number(attrs.height) });
      } else if (element.kind === 'circle') {
        obj = new Circle({ radius: Number(attrs.radius) });
      } else if (element.kind === 'dot') {
        // shape=square draws a square of the dot's area, as a control event of a space-time diagram is drawn.
        const radius = Number(attrs.radius ?? 0.08);
        obj = dotShape(element) === 'square' ? new Rectangle({ width: radius * Math.sqrt(Math.PI), height: radius * Math.sqrt(Math.PI) }) : new Dot({ radius });
      } else if (element.kind === 'ellipse') {
        obj = new Ellipse({ width: Number(attrs.width), height: Number(attrs.height) });
      } else if (element.kind === 'polygon') {
        obj = new Polygon({ vertices: shapePoints(element, frame, 3), closed: true });
      } else if (element.kind === 'arc') {
        obj = new Arc({
          radius: Number(attrs.radius), startAngle: Number(attrs.start_angle ?? 0), angle: Number(attrs.angle),
          center: arcCenter(element, frame),
        });
      } else {
        obj = new VMobject().setPointsAsCorners(shapePoints(element, frame));
      }
      const shape = obj as VMobject;
      const strokeWidth = Number(attrs.stroke_width ?? 2);
      const fillColor = attrs.fill_color ? parseColor(attrs.fill_color) : color;
      const fillOpacity = Number(attrs.fill_opacity ?? (element.kind === 'dot' ? 1 : 0));
      // Setting the stroke color through setStyle also resets the fill color, so apply the fill afterwards.
      shape.setStyle({ strokeColor: color, strokeWidth });
      if (attrs.fill_gradient) {
        // A gradient's colors carry their own alphas; fill_opacity, 1 here, scales them all.
        const stops = attrs.fill_gradient.trim().split(/\s+/).map(gradientColor);
        shape.setFill(stops[0].color, Number(attrs.fill_opacity ?? 1));
        setGradientFill(shape, stops, (attrs.gradient_direction as GradientDirection | undefined) ?? 'right');
      } else {
        // A shape with neither stroke nor fill, which stands for a place or a size, takes a fill no
        // one sees: the engine measures what it draws, and would leave it out of its group's box.
        shape.setFill(fillColor, strokeWidth <= 0 && fillOpacity <= 0 ? UNSEEN_FILL : fillOpacity);
      }
      const sketchy = sketchOptions(element, { color, strokeWidth, fillColor, fillOpacity }, element.kind === 'dot' ? 'solid' : undefined);
      if (sketchy) obj = sketchShape(element, shape, sketchy, frame);
      else {
        // A dashed or dotted outline: the shape keeps its fill, and its outline is drawn in pieces.
        const dash = strokeWidth > 0 ? strokeDashes(attrs, strokeWidth) : undefined;
        if (dash) obj = dashedOutline(shape, dash, color, strokeWidth, attrs.fill_gradient ? null : [fillColor, fillOpacity]);
      }
      if (element.kind === 'circle' || (element.kind === 'dot' && dotShape(element) === 'round') || element.kind === 'ellipse') (obj as RoundMobject).markupRound = true;
      if (element.kind === 'arc') {
        // An arc is placed, and met, by the center of its circle, which is not its box's.
        const box = obj.getCenter();
        const center = arcCenter(element, frame);
        const [width, height] = [obj.getWidth(), obj.getHeight()];
        (obj as ArcMobject).markupCircle = [
          width > 1e-9 ? (center[0] - box[0]) / width : 0,
          height > 1e-9 ? (center[1] - box[1]) / height : 0,
        ];
      }
      if (attrs.label || attrs.sublabel) obj = await this._shapeLabels(element, obj, size, color);
    } else if (element.kind === 'icon') {
      const strokeWidth = Number(attrs.stroke_width ?? 2);
      const fillColor = attrs.fill_color ? parseColor(attrs.fill_color) : color;
      const fillOpacity = Number(attrs.fill_opacity ?? 0);
      const iconOptions = {
        size: numberValue(attrs, 'size', element.line, 1) as number,
        color, strokeWidth, fillColor, fillOpacity,
        sketch: sketchOptions(element, { color, strokeWidth, fillColor, fillOpacity }),
      };
      const icon = ICON_KINDS.has(element.source)
        ? makeIcon(element.source as IconName, iconOptions)
        : await this.artwork(element.source, { ...iconOptions, attributes: attrs, foreground: this.layout.color }, element.line);
      obj = icon;
      if (attrs.label) {
        const label = await this.text(this._parser.parseInlineSpans(attrs.label, element.line), size * 0.8, 6, attrs.label_color ? parseColor(attrs.label_color) : color, attrs.font);
        const side = attrs.label_side ?? 'below';
        const direction = { below: [0, -1, 0], above: [0, 1, 0], left: [-1, 0, 0], right: [1, 0, 0] }[side] as [number, number, number];
        placeBeside(label, icon, direction, numberValue(attrs, 'label_buff', element.line, 0.15) as number);
        const group = new Group(icon, label) as PartsMobject & BodyMobject;
        group.markupParts = [icon, label];
        group.markupBody = icon;
        obj = group;
      }
    } else if (element.kind === 'custom') {
      obj = await this.directive(element, size, width, color);
    } else if (element.kind === 'table') {
      const table = element as TableSpec;
      const optional = (key: string) => (key in attrs ? Number(attrs[key]) : undefined);
      const borderColor = attrs.border_color ? parseColor(attrs.border_color) : color;
      obj = await buildTable(table.rows, {
        fontSize: size,
        ...('header_font_size' in attrs ? { headerFontSize: Number(attrs.header_font_size) } : {}),
        ...('col_font_size' in attrs ? { columnFontSizes: columnWidths(attrs.col_font_size) } : {}),
        color,
        aligns: table.aligns,
        header: attrs.header !== 'false',
        ...tablePadding(attrs),
        ...('col_width' in attrs ? { columnWidths: columnWidths(attrs.col_width) } : {}),
        rules: attrs.rules as TableRules | undefined,
        valign: attrs.valign as TableValign | undefined,
        borderColor,
        strokeWidth: optional('stroke_width'),
        rowRuleColor: attrs.row_rule_color ? parseColor(attrs.row_rule_color) : undefined,
        rowRuleWidth: optional('row_rule_width'),
        colRuleColor: attrs.col_rule_color ? parseColor(attrs.col_rule_color) : undefined,
        colRuleWidth: optional('col_rule_width'),
        headerColRules: attrs.header_col_rules === 'true',
        headerColRuleColor: attrs.header_col_rule_color ? parseColor(attrs.header_col_rule_color) : undefined,
        headerColRuleWidth: optional('header_col_rule_width'),
        fillColor: attrs.fill_color ? parseColor(attrs.fill_color) : undefined,
        fillOpacity: optional('fill_opacity'),
        headerColor: attrs.header_color ? parseColor(attrs.header_color) : undefined,
        headerOpacity: optional('header_opacity'),
        stripeOpacity: optional('stripe_opacity'),
        maxWidth: width,
        sketch: sketchOptions(element, { color: borderColor, strokeWidth: optional('stroke_width') ?? 1.5, fillColor: borderColor, fillOpacity: 0 }, 'solid'),
        // A cell's own fill: its color, at its opacity (fully, unless it says otherwise).
        ...(table.cells.length ? {
          cellFills: table.cells.map((row) => row.map((own) => (own?.fill_color ? { color: parseColor(own.fill_color), opacity: Number(own.fill_opacity ?? 1) } : null))),
        } : {}),
      }, (spans, fontSize, maxWidth) => this.text(spans, fontSize, maxWidth, color, attrs.font));
    } else if (element.kind === 'chart') {
      let data;
      let rows = element.source;
      if (attrs.src) {
        // The rows come from a CSV (or TSV, or JSON) file next to the document or in its search folders.
        const url = await this.locate(attrs.src, this.paths, element.line);
        try {
          const response = await fetch(url);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          rows = await response.text();
        } catch (error) {
          throw new MarkupError(`Chart data ${attrs.src}: ${(error as Error).message}`, element.line);
        }
      }
      try {
        const header = 'header' in attrs ? attrs.header === 'true' : undefined;
        data = /^\s*[[{]/.test(rows) ? chartDataFromJson(JSON.parse(rows), header) : parseChartData(rows, header);
      } catch (error) {
        throw new MarkupError(`Chart data${attrs.src ? ` ${attrs.src}` : ''}: ${(error as Error).message}`, element.line);
      }
      const optional = (key: string) => (key in attrs ? Number(attrs[key]) : undefined);
      const flag = (key: string) => (key in attrs ? attrs[key] === 'true' : undefined);
      const colors = attrs.colors ? attrs.colors.split(/[\s,]+/).filter(Boolean).map(parseColor) : undefined;
      const borderColor = attrs.border_color ? parseColor(attrs.border_color) : undefined;
      const sketchy = sketchOptions(element, { color, strokeWidth: optional('stroke_width') ?? 2, fillColor: color, fillOpacity: optional('fill_opacity') ?? 0.85 }, 'solid');
      try {
        const type = attrs.type ?? 'bar';
        const custom = (CHART_TYPES as readonly string[]).includes(type) ? null : await this.chart(type);
        if (!custom && !(CHART_TYPES as readonly string[]).includes(type)) {
          throw new MarkupError(`Unknown chart type ${JSON.stringify(type)}: not ${CHART_TYPES.join(', ')} and no ${type}.js or ${type}.ts in the deck's charts folders`, element.line);
        }
        const draw = custom ? (chartData: typeof data, chartOptions: Parameters<typeof buildChart>[1], label: Parameters<typeof buildChart>[2]) => chartFromModule(custom, chartData, chartOptions, label) : buildChart;
        obj = await draw(data, {
          type: (CHART_TYPES as readonly string[]).includes(type) ? (type as ChartType) : 'bar',
          width: numberValue(attrs, 'width', element.line, 6) as number,
          height: numberValue(attrs, 'height', element.line, 3.5) as number,
          colors,
          color,
          axisColor: attrs.axis_color ? parseColor(attrs.axis_color) : undefined,
          borderColor,
          fillOpacity: optional('fill_opacity'),
          strokeWidth: optional('stroke_width'),
          fontSize: size * 0.75,
          grid: flag('grid'),
          legend: flag('legend'),
          values: flag('values'),
          min: optional('min'),
          max: optional('max'),
          ...(attrs.scale ? { scale: attrs.scale as 'linear' | 'log' } : {}),
          ...(attrs.x_title ? { xTitle: attrs.x_title } : {}),
          ...(attrs.y_title ? { yTitle: attrs.y_title } : {}),
          sketch: sketchy,
        }, (text, fontSize, labelColor, markup = false) => this.text(markup ? this._parser.parseInlineSpans(text, element.line) : [span(text)], fontSize, 20, labelColor, attrs.font));
      } catch (error) {
        if (error instanceof MarkupError) throw error;
        throw new MarkupError(`Chart: ${(error as Error).message}`, element.line);
      }
    } else if (element.kind === 'math') {
      const piece = await this.mathPiece(element.source, color, size, this.layout.fontFamilyFor(attrs.font));
      obj = piece.mobject;
      // A display formula is one line on its baseline (y = 0 here), spaced as a line of prose of its size.
      const interline = this.layout.lineHeight !== null ? this.layout.lineHeight * (size / 72) : (size / 72) * 1.2 + this.layout.lineGap;
      markLines(obj, { first: 0, last: 0, ascent: piece.ascent, descent: piece.descent, interline });
      if (obj.getWidth() > width) obj.scale(width / obj.getWidth());
    } else if (element.kind === 'text') {
      const lineHeight = numberValue(attrs, 'line_height', element.line);
      // A row of an align block with a width of its own wraps its last column within that width.
      const rowColumns = options.columns && 'width' in attrs ? { ...options.columns, wrapLast: true } : options.columns;
      obj = element.list?.marker
        ? await this.listItem(element.spans, element.list.marker, size, width, color, attrs.font, lineHeight, rowColumns)
        : await this.text(element.spans, size, width, color, attrs.font, lineHeight, rowColumns, attrs.text_align as 'left' | 'center' | 'right' | undefined);
    } else if (element.kind === 'code') {
      const lang = attrs.lang ?? '';
      const theme = await this.prepareCode(lang);
      // A profile's `math` typesets its fences' formulas, unless a fence says otherwise.
      const math = 'math' in attrs ? attrs.math === 'true' : languageMath(lang);
      obj = await this.code(element.source, lang, size, width, color, theme, math, element.line);
    } else {
      throw new MarkupError(`Unsupported rendered element kind ${JSON.stringify(element.kind)}`, element.line);
    }
    const height = numberValue(attrs, 'height', element.line);
    if (!sized && !SHAPES.has(element.kind) && !['icon', 'chart'].includes(element.kind) && height !== null && obj.getHeight() > 0) obj.scaleToFitHeight(height);
    if ('opacity' in attrs) applyOpacity(obj, Number(attrs.opacity));
    return obj;
  }

  /** Load an SVG or raster image at `width` logical units. */
  async loadImage(source: string, width: number, line: number): Promise<Mobject> {
    if (/\.svg(?:[?#].*)?$/i.test(source)) {
      try {
        return await loadSvgMobject(await this.locate(source, this.paths, line), { width, defaultColor: this.layout.color });
      } catch (error) {
        throw new MarkupError(`Image not found: ${source} (${(error as Error).message})`, line);
      }
    }
    let raster: RasterSource;
    try {
      raster = await this._rasterSource(source, line);
    } catch (error) {
      throw new MarkupError(`Image not found: ${source} (${(error as Error).message})`, line);
    }
    const image = new RasterImage(raster, { width });
    await image.waitForLoad();
    return image;
  }

  /**
   * Create a brace, a surrounding box or a blob around already laid-out elements. `edges` are the
   * pairs of element ids that arrows and lines join; a blob follows those between its targets.
   */
  async attachment(element: ElementSpec, objects: Map<string, Mobject>, edges: readonly (readonly [string, string])[] = []): Promise<Mobject> {
    const attrs = element.attributes;
    const targets = attachmentReferences(element).map((reference) => referenced(objects, reference));
    const target = targets[0];
    const color = attrs.color ? parseColor(attrs.color) : this.layout.color;
    const strokeWidth = Number(attrs.stroke_width ?? 2);
    const buff = Number(attrs.buff ?? (element.kind === 'blob' ? 0.3 : 0.15));
    let obj: Mobject;
    if (element.kind === 'blob') {
      const fillColor = attrs.fill_color ? parseColor(attrs.fill_color) : color;
      const fillOpacity = Number(attrs.fill_opacity ?? 0);
      const rects = targets.flatMap(enclosedRects);
      if (!rects.length) throw new MarkupError('A blob needs targets with a visible size', element.line);
      const members = new Set(attachmentTargets(element));
      const bridges = edges
        .filter(([from, to]) => from !== to && members.has(from) && members.has(to))
        .map(([from, to]) => ({ from: edgeDisc(objects.get(from) as Mobject), to: edgeDisc(objects.get(to) as Mobject) }));
      const blob = blobMobject(rects, { buff, smoothness: numberValue(attrs, 'smoothness', element.line, 0.5) as number }, bridges);
      blob.setStyle({ strokeColor: color, strokeWidth });
      blob.setFill(fillColor, fillOpacity);
      obj = blob;
      const sketchy = sketchOptions(element, { color, strokeWidth, fillColor, fillOpacity });
      const dash = strokeDashes(attrs, strokeWidth);
      if (sketchy) obj = sketch.of(blob, sketchy);
      else if (dash) obj = dashedOutline(blob, dash, color, strokeWidth, [fillColor, fillOpacity]);
    } else if (element.kind === 'brace') {
      const side = attrs.side ?? 'bottom';
      const direction = BRACE_SIDES[side];
      // A brace under several elements spans their joint bounding box.
      let target = targets[0];
      if (targets.length > 1) {
        const bounds = unionRect(targets);
        target = new Rectangle({ width: bounds.width, height: bounds.height }).moveTo([bounds.x, bounds.y, 0]);
      }
      const sketchy = sketchOptions(element, { color, strokeWidth, fillColor: color, fillOpacity: 0 });
      let brace: Mobject;
      if (sketchy) {
        // A hand-drawn brace is a single stroke along the brace's centerline, turned to face its side.
        const horizontal = side === 'bottom' || side === 'top';
        const span = horizontal ? target.getWidth() : target.getHeight();
        brace = sketch.brace(span, Math.min(0.3, span / 4), sketchy);
        brace.rotate({ bottom: 0, top: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }[side] as number);
        brace.nextTo(target, direction, buff);
      } else brace = new Brace(target, { direction, buff, color, strokeWidth });
      obj = brace;
      if (attrs.label) {
        // label-font-size, as label-color and label-buff name the label's; font-size says the same.
        const size = numberValue(attrs, 'label_font_size', element.line, numberValue(attrs, 'font_size', element.line, this.layout.fontSize * 0.8)) as number;
        const text = await this.text(this._parser.parseInlineSpans(attrs.label, element.line), size, 6, attrs.label_color ? parseColor(attrs.label_color) : color, attrs.font);
        placeBeside(text, brace, direction, numberValue(attrs, 'label_buff', element.line, 0.1) as number);
        obj = new Group(brace, text);
      }
    } else {
      const cornerRadius = Number(attrs.corner_radius ?? 0);
      // The box of a popup written as its text is filled with the slide's background, unless its style says otherwise.
      const fillColor = attrs.fill_color ? parseColor(attrs.fill_color) : element.role === 'hover-box' ? this.background : color;
      const fillOpacity = Number(attrs.fill_opacity ?? 0);
      // The box surrounds the joint bounding box of all its targets.
      const bounds = unionRect(targets);
      const width = bounds.width + 2 * buff;
      const height = bounds.height + 2 * buff;
      const box: VMobject = cornerRadius > 0
        ? new RoundedRectangle({ width, height, cornerRadius: Math.min(cornerRadius, width / 2, height / 2) })
        : new Rectangle({ width, height });
      box.moveTo([bounds.x, bounds.y, 0]);
      box.setStyle({ strokeColor: color, strokeWidth });
      box.setFill(fillColor, fillOpacity);
      obj = box;
      const sketchy = sketchOptions(element, { color, strokeWidth, fillColor, fillOpacity });
      const dash = strokeDashes(attrs, strokeWidth);
      if (sketchy) {
        const rough = sketch.rectangle(box.getWidth(), box.getHeight(), sketchy, cornerRadius);
        rough.moveTo(box.getCenter());
        (rough as OutlineMobject).markupOutline = box;
        obj = rough;
      } else if (dash) obj = dashedOutline(box, dash, color, strokeWidth, [fillColor, fillOpacity]);
      // Around one text, the text's lines pushed out by the margin, the interline by both margins so
      // that the lines' own gap stays: a text placed below the box stands as below the text with
      // `buff` grown by the margin.
      const lines = targets.length === 1 ? textLines(target) : null;
      if (lines) markSpacingLines(obj, { ...lines, ascent: lines.ascent + buff, descent: lines.descent + buff, interline: lines.interline + 2 * buff });
    }
    if ('opacity' in attrs) applyOpacity(obj, Number(attrs.opacity));
    return obj;
  }

  /** The font size of a text, a formula or a listing: its own, or the layout's for its kind. */
  private _size(element: ElementSpec): number {
    const defaultSize = element.kind === 'code' ? this.layout.codeSize
      : element.level ? this.layout.headingSize / (1 + 0.12 * Math.max(0, element.level - 1)) : this.layout.fontSize;
    return numberValue(element.attributes, 'font_size', element.line, defaultSize) as number;
  }

  /**
   * The columns the rows of a `::: align` block share: each as wide as its widest cell in any of
   * them, and the rows shrunk alike when the widest does not fit. `rows` are given with the width
   * each may take and its size when the layout decides it.
   */
  async columns(rows: ReadonlyArray<{ element: ElementSpec; maxWidth: number }>, gap: number | null): Promise<SharedColumns> {
    const measured: Array<{ measure: ColumnMeasure; room: number; wraps: boolean }> = [];
    for (const { element, maxWidth } of rows) {
      const attrs = element.attributes;
      const size = this._size(element);
      const color = attrs.color ? parseColor(attrs.color) : this.layout.color;
      let room = numberValue(attrs, 'width', element.line, maxWidth) as number;
      if (element.list?.marker) {
        const label = await this.text([span(element.list.marker)], size, room, color, attrs.font);
        room = Math.max(room - Math.max(this.layout.listIndent, label.getWidth() + 0.15), 0.5);
        for (const member of label.getFamily()) if (member instanceof StyledLine) member.dispose();
      }
      await this.text(element.spans, size, room, color, attrs.font, undefined, (measure) => measured.push({ measure, room, wraps: 'width' in attrs }));
    }
    return shareColumns(measured, gap);
  }

  /**
   * Lay out styled prose with inline math within `maxWidth` logical units; `columns` are those a row
   * of a `::: align` block shares, or what takes its measures, which lays nothing out.
   */
  async text(spans: InlineSpan[], fontSize: number, maxWidth: number, defaultColor: string, font?: string, lineHeight?: number | null, columns?: SharedColumns | ((measure: ColumnMeasure) => void), align?: 'left' | 'center' | 'right'): Promise<Mobject> {
    // No text at all is nothing; spaces alone that the source wrote (`&nbsp;`) are a blank line.
    if (!spans.some((s) => s.content.trim()) && !spans.some((s) => s.content.length)) return new Group();
    await this.layoutFonts();
    if (font) await this.ensureFont(font);
    // Span colors may be palette names; the canvas and MathJax need hex values.
    const resolved = spans.map((s) => (s.color ? { ...s, color: parseColor(s.color) } : s));
    return layoutParagraph(
      resolved,
      { fontSize, maxWidth, defaultColor, fontFamily: this.layout.fontFamilyFor(font), lineGap: this.layout.lineGap, lineHeight: lineHeight ?? this.layout.lineHeight, ...(typeof columns === 'function' ? { measureColumns: columns } : columns ? { columns } : {}), ...(align ? { align } : {}) },
      (latex, color) => this.mathPiece(latex, color, fontSize, this.layout.fontFamilyFor(font)),
    );
  }

  /**
   * A list item: the marker in a hanging-indent column of at least `layout.listIndent`, the prose
   * wrapped to the rest of `maxWidth` next to it, first baselines aligned.
   */
  async listItem(spans: InlineSpan[], marker: string, fontSize: number, maxWidth: number, defaultColor: string, font?: string, lineHeight?: number | null, columns?: SharedColumns): Promise<Mobject> {
    const label = await this.text([span(marker)], fontSize, maxWidth, defaultColor, font, lineHeight);
    const column = Math.max(this.layout.listIndent, label.getWidth() + 0.15);
    if (!spans.some((s) => s.content.trim())) {
      (label as ListItemMobject).markupTextColumn = column;
      return label;
    }
    const body = await this.text(spans, fontSize, Math.max(maxWidth - column, 0.5), defaultColor, font, lineHeight, columns);
    body.shift([label.getLeft()[0] + column - body.getLeft()[0], baselineY(label) - baselineY(body), 0]);
    const item = new Group(label, body) as Group & { markupBaselineFraction: number; markupTextColumn: number; markupListText: Mobject };
    item.markupTextColumn = column;
    item.markupListText = body;
    item.markupBaselineFraction = (baselineY(body) - item.getCenter()[1]) / item.getHeight();
    const lines = textLines(body);
    if (lines) markLines(item, lines);
    return item;
  }

  /**
   * Lay out a verbatim listing; it shrinks uniformly when wider than `maxWidth`. With `math`, its
   * `$…$` are formulas at the listing's size, typeset first; `line` is the fence's, for errors.
   */
  async code(source: string, language: string, fontSize: number, maxWidth: number, defaultColor: string, theme?: CodeTheme, math = false, line: number | null = null): Promise<Mobject> {
    const options = { fontSize, maxWidth, defaultColor, lineGap: this.layout.lineGap, fontFamily: this.layout.codeFontFamily, ...(theme ? { theme } : {}) };
    if (!math) return layoutCode(source, language, options);
    const key = (latex: string, color: string) => `${color}\u0000${latex}`;
    const pieces = new Map<string, MathPiece>();
    try {
      await Promise.all(codeFormulas(source, language, options).map(async ({ latex, color }) => {
        pieces.set(key(latex, color), await this.mathPiece(latex, color, fontSize, this.layout.fontFamily));
      }));
    } catch (error) {
      // The fence's line is the one before the listing's first.
      if (error instanceof UnclosedFormula) throw new MarkupError(error.message, line === null ? null : line + 1 + error.lineIndex);
      throw error;
    }
    return layoutCode(source, language, { ...options, formula: (latex, color) => pieces.get(key(latex, color)) as MathPiece });
  }

  /** What a listing needs before it is laid out: the code face, the language's profile, the deck's code theme. */
  async prepareCode(language: string): Promise<CodeTheme | undefined> {
    await this.layoutFonts();
    await this.language(language);
    return this.codeTheme();
  }

  /**
   * The bridges an arrow or a line asks for with `halo-bridge=`: their color, the deck's background
   * with `true` or the color named, and the width of the halo around the line, `halo-width=` engine
   * units (the line's width plus 12 by default); null without `halo-bridge` or with `false`.
   */
  bridge(element: ElementSpec, strokeWidth: number): BridgePath['bridge'] {
    const value = element.attributes.halo_bridge;
    if (value === undefined || value === 'false') return null;
    const color = value === 'true' ? this.background : parseColor(value);
    return { color, width: numberValue(element.attributes, 'halo_width', element.line, strokeWidth + 12) as number };
  }

  /**
   * Create an arrow or line between laid-out objects or fixed coordinates: straight, or bent
   * (`bend`), a loop (`loop`), wavy (`wavy`) or through points (`via`), with an arrow's tip
   * (`tip`) a filled triangle, open or none.
   */
  async connection(element: ElementSpec, objects: Map<string, Mobject>, frame: Frame = LOCAL_FRAME): Promise<Mobject> {
    const attrs = element.attributes;
    const [start, end] = ['from', 'to'].map((key) => connectionEnd(attrs[key], element.line));
    // An arrow to a labeled icon aims at the icon itself, not at the box of icon and label together.
    const body = (obj: Mobject | undefined): Mobject | null => (obj ? (obj as BodyMobject).markupBody ?? obj : null);
    const source = Array.isArray(start) ? null : body(referenced(objects, start));
    const target = Array.isArray(end) ? null : body(referenced(objects, end));
    const anchorOf = (side: typeof start) => (Array.isArray(side) ? null : side.anchor);
    // An end at a named anchor is that point; any other end of an element aims from its center.
    const at = (obj: Mobject | null, side: typeof start): [number, number, number] => {
      if (!obj) return onCanvas(frame, side as [number, number, number]);
      const anchor = anchorOf(side);
      return anchor ? anchorPoint(obj, anchor) : shapeFrame(obj).center;
    };
    let a = at(source, start);
    let b = at(target, end);
    // offset= shifts a straight arrow or line sideways, to the left of its way: two arrows between
    // the same elements, one each way, side by side.
    const offset = numberValue(attrs, 'offset', element.line, 0) as number;
    const color = attrs.color ? parseColor(attrs.color) : this.layout.color;
    const isArrow = element.kind === 'arrow';
    const strokeWidth = element.kind === 'line' || (element.lifeline ?? null) !== null || 'stroke_width' in attrs ? Number(attrs.stroke_width ?? 2) : undefined;
    const width = strokeWidth ?? (isArrow ? 4 : 2);
    const dash = strokeDashes(attrs, width);
    const sketchy = sketchOptions(element, { color, strokeWidth: width, fillColor: color, fillOpacity: 0, ...(dash ? { dash } : {}) });
    const tip: TipKind = isArrow ? (attrs.tip as TipKind | undefined) ?? 'triangle' : 'none';
    // An arrow both ways (a <-> b) has a tip at its start too.
    const tipStart: TipKind = isArrow ? (attrs.tip_start as TipKind | undefined) ?? 'none' : 'none';
    const explicit = (key: string) => (key in attrs ? Number(attrs[key]) : undefined);
    const curved = ['bend', 'loop', 'via'].some((key) => key in attrs);
    // A straight path, or a wave along one, runs between the points where the line between the
    // ends leaves the elements; a curve leaves and reaches them along its own way.
    let start3: [number, number, number] = a;
    let end3: [number, number, number] = b;
    let path: Spline | null = null;
    // The length of the straight way, which sizes the tip of a wave as well; a curve's is its own.
    let straight: number | null = null;
    let tipDirection: Vec | undefined;
    /** How far a wave reaches from its straight line, which its label clears: null for any other way. */
    let waveReach: number | null = null;
    if (!curved) {
      const direction: [number, number, number] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const length = Math.hypot(...direction);
      if (length < 1e-9) throw new MarkupError('Arrow endpoints must have distinct positions; an arrow or a line from an element to itself needs loop=', element.line);
      // Each other end sits where the line between them leaves the element: on the outline of a
      // circle, a dot or an ellipse, on the box of anything else, where a direction that is
      // horizontal up to floating-point noise still meets the side, not a corner.
      const across: [number, number, number] = [(-direction[1] / length) * offset, (direction[0] / length) * offset, 0];
      if (source && !anchorOf(start)) a = boundaryPoint(source, direction, offset);
      else a = [a[0] + across[0], a[1] + across[1], a[2]];
      if (target && !anchorOf(end)) b = boundaryPoint(target, [-direction[0], -direction[1], -direction[2]], -offset);
      else b = [b[0] + across[0], b[1] + across[1], b[2]];
      const unit = direction.map((v) => v / length) as [number, number, number];
      const [from, to] = endGaps(element, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
      start3 = [a[0] + unit[0] * from, a[1] + unit[1] * from, a[2] + unit[2] * from];
      end3 = [b[0] - unit[0] * to, b[1] - unit[1] * to, b[2] - unit[2] * to];
      straight = Math.hypot(end3[0] - start3[0], end3[1] - start3[1], end3[2] - start3[2]);
      if ('wavy' in attrs && attrs.wavy !== 'false') {
        // A wave runs where the straight connection would, between the same ends, and settles on it
        // at the base of the tip: the tip is the straight arrow's, and points where that one points.
        const reach = tip === 'none' ? 0 : Math.min(tipSize(tip, width, straight, explicit('tip_length'), explicit('tip_width'))[0], 0.75 * straight);
        const last: Vec = [end3[0] - unit[0] * reach, end3[1] - unit[1] * reach];
        // wavy=true: waves of a fixed length, more of them on a longer line; wavy=N: N waves, longer on a longer line.
        const wave = attrs.wavy === 'true'
          ? waveCubics([start3[0], start3[1]], last, ...waveSize(numberValue(attrs, 'wavelength', element.line), numberValue(attrs, 'amplitude', element.line)))
          : sineCubics([start3[0], start3[1]], last, Number(attrs.wavy), numberValue(attrs, 'amplitude', element.line, WAVE_AMPLITUDE) as number);
        path = new Spline(reach > 0 ? [...wave, lineCubic(last, [end3[0], end3[1]])] : wave);
        tipDirection = [unit[0], unit[1]];
        waveReach = Math.max(0, ...new Spline(wave).polyline().map(([x, y]) => Math.abs((x - start3[0]) * unit[1] - (y - start3[1]) * unit[0])));
      } else if (isArrow && (tip !== 'triangle' || tipStart !== 'none')) path = new Spline([lineCubic([start3[0], start3[1]], [end3[0], end3[1]])]);
    } else {
      // A curve: the space at each end is measured along it.
      const curve = curvePath(element, source, target, [a[0], a[1]], [b[0], b[1]], !!anchorOf(start), !!anchorOf(end), frame);
      const [from, to] = endGaps(element, curve.length);
      path = from > 0 || to > 0 ? curve.part(from, curve.length - to) : curve;
    }
    const length = straight ?? (path as Spline).length;
    const [tipLength, tipWidth] = tipSize(tip, width, element.lifeline ?? length, explicit('tip_length'), explicit('tip_width'));
    let connection: Mobject;
    let strokes: BridgePath['strokes'];
    let shaftEnd: Point2;
    if (path) {
      // Any other tip or way: the stroke along the path, and the tip on its last stretch.
      const drawn = drawPath(path, { color, width, ...(dash ? { dash } : {}), sketch: sketchy, tip, tipStart, tipLength, tipWidth, ...(tipDirection ? { tipDirection } : {}) });
      connection = drawn.mobject;
      (connection as OutlineMobject).markupOutline = curveMobject([path.cubics]);
      const shaft = sketchy ? (connection as ShaftMobject).markupShaft : undefined;
      strokes = shaft ? shaft.flatMap(strokePolylines) : [path.part(0, drawn.tipBase).polyline()];
      shaftEnd = path.pointAt(drawn.tipBase);
      start3 = [path.start[0], path.start[1], 0];
      end3 = [path.end[0], path.end[1], 0];
    } else {
      if (sketchy) connection = isArrow ? sketch.arrow(start3, end3, sketchy, tipLength, tipWidth) : sketch.line(start3, end3, sketchy);
      else if (dash) connection = dashedConnection(start3, end3, color, width, dash, isArrow, tipLength, tipWidth);
      else if (isArrow) connection = new Arrow({ start: start3, end: end3, color, tipLength, tipWidth, ...(strokeWidth !== undefined ? { strokeWidth } : {}) });
      else connection = new Line({ start: start3, end: end3, color, strokeWidth: width });
      // The stroke as bridges see it: the shaft, which ends where an arrow's tip begins; the strokes
      // a hand-drawn line draws, sampled.
      const unit = [(end3[0] - start3[0]) / length, (end3[1] - start3[1]) / length];
      shaftEnd = isArrow ? [end3[0] - unit[0] * tipLength, end3[1] - unit[1] * tipLength] : [end3[0], end3[1]];
      const shaft = sketchy ? (connection as ShaftMobject).markupShaft : undefined;
      strokes = shaft ? shaft.flatMap(strokePolylines) : [[[start3[0], start3[1]], shaftEnd]];
    }
    const bridgePath: BridgePath = {
      strokes,
      width,
      ends: [[start3[0], start3[1]], [end3[0], end3[1]]],
      shaftEnds: [[start3[0], start3[1]], shaftEnd],
      joins: [Array.isArray(start) ? null : start.id, Array.isArray(end) ? null : end.id],
      bridge: this.bridge(element, width),
    };
    const label = attrs.label;
    let result: Mobject = connection;
    if (label) {
      const spans = this._parser.parseInlineSpans(label, element.line);
      const size = numberValue(attrs, 'font_size', element.line, this.layout.fontSize * 0.8) as number;
      // The label in label_color, else in the connection's color, which is the text color unless color= sets it.
      const labelColor = attrs.label_color ? parseColor(attrs.label_color) : color;
      // A label wraps at label_width, else not before it is as long as the connection (4 at least).
      const text = await this.text(spans, size, numberValue(attrs, 'label_width', element.line) ?? Math.max(4, length), labelColor, attrs.font);
      const along = numberValue(attrs, 'label_pos', element.line, 0.5) as number;
      const labelGap = numberValue(attrs, 'label_buff', element.line, 0.1) as number;
      const slanted = attrs.slanted === 'true';
      const side = attrs.label_side === 'below' ? 'below' : 'above';
      if (attrs.label_side === 'on') {
        // On the line, which it breaks: the label over a patch of the slide's background, at its point
        // and turned with it when slanted.
        let point: Vec;
        let direction: Vec;
        if (path !== null && waveReach === null) {
          const s = along * path.length;
          [point, direction] = [path.pointAt(s), path.directionAt(s)];
        } else {
          point = [start3[0] + (end3[0] - start3[0]) * along, start3[1] + (end3[1] - start3[1]) * along];
          direction = [end3[0] - start3[0], end3[1] - start3[1]];
        }
        result = new Group(connection, ...onLine(text, point, direction, slanted, labelGap, this.background));
      } else if (waveReach !== null) {
        // Beside a wave, the label goes by its straight line, as on a straight connection, clear of
        // the crests: a level one measures them with its box, a sloping one by the wave's reach.
        const level = Math.abs(end3[1] - start3[1]) < 1e-6 * Math.max(1, Math.abs(end3[0] - start3[0]));
        placeLabel(text, connection, start3, end3, slanted, side, along, labelGap + (level ? 0 : waveReach));
      } else if (curved || (path !== null && path.cubics.length > 1)) {
        // Along a curve, the label sits beside its point at `along` of its length, by its direction there.
        const s = along * (path as Spline).length;
        const [p, d] = [(path as Spline).pointAt(s), (path as Spline).directionAt(s)];
        placeLabel(text, connection, [p[0] - d[0], p[1] - d[1], 0], [p[0] + d[0], p[1] + d[1], 0], slanted, side, 0.5, labelGap, false);
      } else placeLabel(text, connection, start3, end3, slanted, side, along, labelGap);
      if (attrs.label_side !== 'on') result = new Group(connection, text);
      const outline = (connection as OutlineMobject).markupOutline;
      if (outline) (result as OutlineMobject).markupOutline = outline;
    }
    if ('opacity' in attrs) applyOpacity(result, Number(attrs.opacity));
    // dx and dy move the whole connection, as they move any element, in the units of its scope.
    const unit = frame.unit ?? 1;
    const dx = (numberValue(attrs, 'dx', element.line, 0) as number) * unit;
    const dy = (numberValue(attrs, 'dy', element.line, 0) as number) * unit;
    if (dx || dy) {
      result.shift([dx, -dy, 0]);
      for (const loose of looseOutlines(result)) loose.shift([dx, -dy, 0]);
      const move = (p: Point2): Point2 => [p[0] + dx, p[1] - dy];
      BRIDGE_PATHS.set(result, {
        ...bridgePath, strokes: bridgePath.strokes.map((stroke) => stroke.map(move)),
        ends: [move(bridgePath.ends[0]), move(bridgePath.ends[1])], shaftEnds: [move(bridgePath.shaftEnds[0]), move(bridgePath.shaftEnds[1])],
      });
      return result;
    }
    BRIDGE_PATHS.set(result, bridgePath);
    return result;
  }
}

/**
 * The dash and gap lengths, in logical units, of a stroke `width` engine units wide that
 * `dashed=true` or `dotted=true` breaks, `dash-length` and `dash-gap` setting them; undefined for a
 * solid stroke. A dot is a dash short against its width, which its round ends make round.
 */
export function strokeDashes(attrs: Attributes, width: number): [number, number] | undefined {
  const dotted = attrs.dotted === 'true';
  if (!dotted && attrs.dashed !== 'true') return undefined;
  const thickness = width / 100;
  const [dash, gap] = dotted ? [Math.max(thickness * 0.2, 1e-4), Math.max(0.05, thickness * 2.5)] : dashPattern(width);
  return [attrs.dash_length !== undefined ? Number(attrs.dash_length) : dash, attrs.dash_gap !== undefined ? Number(attrs.dash_gap) : gap];
}

/**
 * A shape whose outline is drawn in dashes: the shape, filled as it is but with no stroke, under
 * the pieces of its outline. `fill` is its fill color and opacity, null when a gradient fills it.
 */
function dashedOutline(shape: VMobject, dash: readonly [number, number], color: string, strokeWidth: number, fill: [string, number] | null): Mobject {
  const points = shape.getPoints().map(([x, y]) => [x, y] as Vec);
  // Each of its outlines (a blob may have several) dashed on its own.
  const lengths = shape.getSubpathLengths() ?? [points.length];
  const pieces: ReturnType<typeof dashPieces> = [];
  let start = 0;
  for (const length of lengths) {
    const run = points.slice(start, start + length);
    start += length;
    const cubics: [Vec, Vec, Vec, Vec][] = [];
    for (let i = 0; i + 3 < run.length; i += 3) cubics.push([run[i], run[i + 1], run[i + 2], run[i + 3]]);
    if (!cubics.length) continue;
    const path = new Spline(cubics);
    if (path.length > 1e-9) pieces.push(...dashPieces(path, path.length, dash[0], dash[1]));
  }
  if (!pieces.length) return shape;
  const outline = curveMobject(pieces);
  outline.setStyle({ strokeColor: color, strokeWidth, strokeOpacity: 1 });
  outline.setFill(color, 0);
  // Setting the stroke through setStyle resets the fill: the fill again after it.
  const fillColor = fill ? fill[0] : shape.fillColor;
  const fillOpacity = fill ? fill[1] : shape.fillOpacity;
  shape.setStyle({ strokeColor: color, strokeWidth: 0 });
  shape.setFill(fillColor, fillOpacity > 0 ? fillOpacity : UNSEEN_FILL);
  return new Group(shape, outline);
}

/** The fill opacity of a shape that draws nothing: something the engine draws, and measures, that no one sees. */
const UNSEEN_FILL = 1e-6;

/** How far a wavy connection reaches from its line unless `amplitude` says otherwise: a wave read as such, close to its line. */
export const WAVE_AMPLITUDE = 0.1;
/** The length of a wavy connection's waves, crest to crest, unless `wavelength` says otherwise. */
export const WAVE_LENGTH = 0.5;

/**
 * The wavelength and the amplitude of a connection with `wavy=true`: those given, the defaults when neither
 * is. When only one is given, the other keeps the default wave's shape (an amplitude a fifth of
 * the wavelength). A negative amplitude puts the first crest to the right.
 */
export function waveSize(wavelength: number | null, amplitude: number | null): [number, number] {
  const ratio = WAVE_AMPLITUDE / WAVE_LENGTH;
  if (wavelength !== null && amplitude !== null) return [wavelength, amplitude];
  if (wavelength !== null) return [wavelength, wavelength * ratio];
  if (amplitude !== null && amplitude !== 0) return [Math.abs(amplitude) / ratio, amplitude];
  return [WAVE_LENGTH, amplitude ?? WAVE_AMPLITUDE];
}

/** The space an arrow leaves at each end unless `buff` says otherwise, so that its tip does not touch what it reaches. */
export const ARROW_GAP = 0.08;

/**
 * The space a connection `length` long leaves at its start and its end, measured along its path:
 * `buff` for both, `buff-start` and `buff-end` for one, as TikZ's `shorten <` and `shorten >`. By
 * default an arrow leaves `ARROW_GAP` at each end, at most a third of its length so that a short
 * arrow keeps a shaft, and a line none. Spaces given that leave nothing of the path are an error.
 */
export function endGaps(element: ElementSpec, length: number): [number, number] {
  const attrs = element.attributes;
  const given = (key: string) => (key in attrs ? Number(attrs[key]) : undefined);
  const fallback = Math.min(element.kind === 'arrow' ? ARROW_GAP : 0, length / 3);
  const gaps: [number, number] = [given('buff_start') ?? given('buff') ?? fallback, given('buff_end') ?? given('buff') ?? fallback];
  if (gaps[0] + gaps[1] >= length - 1e-9) {
    throw new MarkupError(`The spaces at the ends (${gaps[0]} and ${gaps[1]}) leave nothing of the ${element.kind}, which runs ${length.toFixed(2)} between its ends; lower buff, buff_start or buff_end`, element.line);
  }
  return gaps;
}

/** Whether `p` lies inside `obj`: in the outline of a circle, a dot or an ellipse, in the box of anything else, turned with it by `angle=`. */
export function insideShape(obj: Mobject, p: Vec): boolean {
  const { center, half: [rx, ry], angle } = shapeFrame(obj);
  const [ox, oy] = [p[0] - center[0], p[1] - center[1]];
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [dx, dy] = [cos * ox + sin * oy, -sin * ox + cos * oy];
  if ((obj as RoundMobject).markupRound) return rx > 0 && ry > 0 && (dx / rx) ** 2 + (dy / ry) ** 2 < 1;
  return Math.abs(dx) < rx && Math.abs(dy) < ry;
}

/** The sides a loop may stand on, as angles in degrees. */
const LOOP_SIDES: Record<string, number> = { right: 0, above: 90, left: 180, below: 270 };
/** How far a loop's sides open from the side it stands on. */
const LOOP_SPREAD = (35 * Math.PI) / 180;
/** How far a loop's control points lie from its ends at least, at looseness 1. */
const LOOP_REACH = 1;

/**
 * The curved path of a connection, from `a` to `b` (an element's center or anchor, or a point),
 * between the borders of its elements: a bend leaves and arrives at its angle to the line between
 * them; a loop leaves its element on one side of the side it stands on and comes back on the
 * other; a curve through points is cut where it leaves the first element and where it last
 * enters the second.
 */
function curvePath(element: ElementSpec, source: Mobject | null, target: Mobject | null, a: Vec, b: Vec, anchoredStart: boolean, anchoredEnd: boolean, frame: Frame): Spline {
  const attrs = element.attributes;
  const looseness = numberValue(attrs, 'looseness', element.line, 1) as number;
  const border = (obj: Mobject | null, anchored: boolean, from: Vec, angle: number): Vec => {
    if (!obj || anchored) return from;
    const point = boundaryPoint(obj, [Math.cos(angle), Math.sin(angle), 0]);
    return [point[0], point[1]];
  };
  if ('bend' in attrs) {
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-9) throw new MarkupError('Arrow endpoints must have distinct positions; an arrow or a line from an element to itself needs loop=', element.line);
    const chord = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const bend = (Number(attrs.bend) * Math.PI) / 180;
    const [out, into] = [chord + bend, chord + Math.PI - bend];
    return new Spline([bendCubic(border(source, anchoredStart, a, out), border(target, anchoredEnd, b, into), out, into, looseness)]);
  }
  if ('loop' in attrs) {
    if (!source || source !== target) throw new MarkupError('loop= needs the same element at both ends', element.line);
    const side = ((LOOP_SIDES[attrs.loop] ?? Number(attrs.loop)) * Math.PI) / 180;
    const [out, into] = [side + LOOP_SPREAD, side - LOOP_SPREAD];
    const [from, to] = [border(source, anchoredStart, a, out), border(target, anchoredEnd, b, into)];
    // A loop on a larger element opens wider, and reaches farther in proportion.
    const reach = Math.max(LOOP_REACH, 1.6 * Math.hypot(to[0] - from[0], to[1] - from[1])) * looseness;
    return new Spline([loopCubic(from, to, out, into, reach)]);
  }
  // The points of via= are the scope's, y downward, as a step from the point before is.
  const curve = new Spline(throughPoints([a, ...viaPoints(attrs.via, a, [frame.x, frame.y], -1, frame.unit ?? 1), b]));
  let from = 0;
  let to = curve.length;
  if (source && !anchoredStart) {
    const exit = curve.exit((p) => insideShape(source, p));
    if (exit === null) throw new MarkupError('The curve through via= never leaves the element it starts from', element.line);
    from = exit;
  }
  if (target && !anchoredEnd) {
    const entry = curve.entry((p) => insideShape(target, p));
    if (entry === null) throw new MarkupError('The curve through via= never leaves the element it ends at', element.line);
    to = entry;
  }
  if (to - from < 1e-6) throw new MarkupError('The curve through via= runs inside its elements', element.line);
  return curve.part(from, to);
}

/**
 * The box a label takes as lines of type: its ink across, and from the top of its first line to
 * the bottom of its last as its font measures them; its ink box when it is not text.
 */
function lineBox(text: Mobject): { x: number; y: number; width: number; height: number } {
  const [x, y] = text.getCenter();
  const lines = textLines(text);
  if (!lines) return { x, y, width: text.getWidth(), height: text.getHeight() };
  const top = lines.first + lines.ascent;
  const bottom = lines.last - lines.descent;
  return { x, y: (top + bottom) / 2, width: text.getWidth(), height: top - bottom };
}

/**
 * Put a label `gap` beyond `reference` in `direction`, measured by its lines: below, the top of its
 * first line; above, the bottom of its last; beside, its lines centered across. Labels with and
 * without descenders so share a baseline.
 */
export function placeBeside(text: Mobject, reference: Mobject, direction: [number, number, number], gap: number): void {
  text.nextTo(reference, direction, gap);
  const box = lineBox(text);
  if (direction[1] < 0) text.shift([0, reference.getBottom()[1] - gap - (box.y + box.height / 2), 0]);
  else if (direction[1] > 0) text.shift([0, reference.getTop()[1] + gap - (box.y - box.height / 2), 0]);
  else text.shift([0, reference.getCenter()[1] - box.y, 0]);
}

/**
 * A table's padding: `padding` one value for all four sides, or two, vertical first as in CSS;
 * `padding-x` and `padding-y` override a direction.
 */
export function tablePadding(attrs: Record<string, string>): { paddingX?: number; paddingY?: number } {
  const both = attrs.padding === undefined ? [] : attrs.padding.trim().split(/[\s,]+/).map(Number);
  const [y, x] = both.length === 1 ? [both[0], both[0]] : both;
  const paddingX = attrs.padding_x !== undefined ? Number(attrs.padding_x) : x;
  const paddingY = attrs.padding_y !== undefined ? Number(attrs.padding_y) : y;
  return { ...(paddingX !== undefined ? { paddingX } : {}), ...(paddingY !== undefined ? { paddingY } : {}) };
}

/** The column widths of `col-width`: one for every column, or one per column, `auto` for a natural width. */
export function columnWidths(value: string): Array<number | null> {
  return value.trim().split(/[\s,]+/).map((word) => (word === 'auto' ? null : Number(word)));
}

/**
 * The length of an arrow's tip and its half-width, for a stroke of `strokeWidth` engine units on
 * an arrow `length` long: 0.3 by 0.1 at the default width 4, growing and shrinking with the
 * square root of the width, and at most a quarter of the arrow, so that a short thin arrow keeps
 * a small tip and a visible shaft.
 */
export function arrowTip(strokeWidth: number, length: number): [number, number] {
  const tip = Math.min(0.3 * Math.sqrt(Math.max(strokeWidth, 0.5) / 4), 0.25 * length);
  return [tip, tip / 3];
}

/**
 * The length and half-width of a tip of `kind` on an arrow `length` long: a triangle as
 * `arrowTip` sizes it; an open tip 0.2 long at the default width 4, growing with the square root
 * of the width as well, its sides spreading 0.7 of its length on each side, and at most a
 * quarter of the arrow. A length or a width the author gives is kept as given, uncapped, and the
 * other follows it in the tip's proportions.
 */
export function tipSize(kind: TipKind, strokeWidth: number, length: number, givenLength?: number, givenWidth?: number): [number, number] {
  const ratio = kind === 'open' ? 0.7 : 1 / 3;
  if (givenLength !== undefined || givenWidth !== undefined) {
    const tip = givenLength ?? (givenWidth as number) / ratio;
    return [tip, givenWidth ?? tip * ratio];
  }
  if (kind !== 'open') return arrowTip(strokeWidth, length);
  const tip = Math.min(0.2 * Math.sqrt(Math.max(strokeWidth, 0.5) / 4), 0.25 * length);
  return [tip, tip * ratio];
}

/**
 * A dashed line, or a dashed arrow: the dashes of its shaft and the solid tip of a plain arrow,
 * whose base the shaft reaches.
 */
function dashedConnection(start: [number, number, number], end: [number, number, number], color: string, strokeWidth: number, dash: readonly [number, number], arrow: boolean, tipLength = 0.3, tipWidth = 0.1): Mobject {
  let shaftEnd = end;
  const parts: Mobject[] = [];
  if (arrow) {
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const unit = [(end[0] - start[0]) / length, (end[1] - start[1]) / length];
    const tip = Math.min(tipLength, length);
    const base = [end[0] - unit[0] * tip, end[1] - unit[1] * tip];
    const across = [-unit[1] * tipWidth, unit[0] * tipWidth];
    shaftEnd = [base[0], base[1], 0];
    parts.push(new Polygon({ vertices: [end, [base[0] + across[0], base[1] + across[1], 0], [base[0] - across[0], base[1] - across[1], 0]], color, fillOpacity: 1, strokeWidth: 0 }));
  }
  const dashes = dashSegments(start, shaftEnd, dash[0], dash[1]).map(([a, b]) => new Line({ start: a, end: b, color, strokeWidth }));
  return new VGroup(...dashes, ...parts);
}

/**
 * Place a connection's label beside the edge, at `along` of the way from its start (0) to its end
 * (1), the middle by default, on one side of it. The side is taken in the label's own frame along
 * the edge, the frame it reads in, from left to right (bottom to top on a vertical edge), so that
 * it is never upside down: `above` is the side its letters stand on (the left of a vertical edge),
 * `below` the other. On a level edge the label clears the connection's box (an arrow's tip
 * included), unless `clearBox` is false (a curve, whose box says nothing of the point); on any
 * other edge it sits beside that point, clear of the line: upright by default, or turned along
 * the edge with `slanted`.
 */
/**
 * A label on its line at `point`: centered there, turned along `direction` when `slanted` (read
 * from left to right), over a patch of `background` `gap` wider than its lines on every side, which
 * breaks the line under it. The patch and the label, to draw over the line.
 */
export function onLine(text: Mobject, point: Vec, direction: Vec, slanted: boolean, gap: number, background: string): [Mobject, Mobject] {
  const box = lineBox(text);
  text.shift([point[0] - box.x, point[1] - box.y, 0]);
  const patch = new Rectangle({ width: box.width + 2 * gap, height: box.height + 2 * gap });
  patch.setStyle({ strokeColor: background, strokeWidth: 0 });
  patch.setFill(background, 1);
  patch.moveTo([point[0], point[1], 0]);
  if (slanted) {
    let angle = Math.atan2(direction[1], direction[0]);
    if (angle > Math.PI / 2 + 1e-9) angle -= Math.PI;
    else if (angle <= -Math.PI / 2 + 1e-9) angle += Math.PI;
    for (const part of [patch, text]) part.rotate(angle, { aboutPoint: [point[0], point[1], 0] });
  }
  return [patch, text];
}

export function placeLabel(text: Mobject, connection: Mobject, start: [number, number, number], end: [number, number, number], slanted: boolean, side: 'above' | 'below' = 'above', along = 0.5, gap = 0.1, clearBox = true): void {
  let angle = Math.atan2(end[1] - start[1], end[0] - start[0]);
  // Read from left to right: an edge pointing leftwards is turned around.
  if (angle > Math.PI / 2 + 1e-9) angle -= Math.PI;
  else if (angle <= -Math.PI / 2 + 1e-9) angle += Math.PI;
  const sign = side === 'below' ? -1 : 1;
  const middle = [start[0] + (end[0] - start[0]) * along, start[1] + (end[1] - start[1]) * along];
  // The label is measured by its lines, so that labels with and without descenders sit alike.
  const box = lineBox(text);
  if (Math.abs(Math.sin(angle)) < 1e-6 && clearBox) {
    const edge = sign > 0 ? connection.getTop()[1] : connection.getBottom()[1];
    text.shift([middle[0] - box.x, edge + sign * (gap + box.height / 2) - box.y, 0]);
    return;
  }
  // The normal toward the label's side, in its frame: up from its letters (to the left of a vertical edge), or the other way.
  const normal = [-Math.sin(angle) * sign, Math.cos(angle) * sign];
  if (slanted) {
    // Turned along the edge, the height of its lines is what separates it from the line; the
    // center of its lines, off its ink center, turns with it.
    const reach = box.height / 2;
    const offset = box.y - text.getCenter()[1];
    text.rotate(angle);
    const turned = [-Math.sin(angle) * offset, Math.cos(angle) * offset];
    text.moveTo([middle[0] + normal[0] * (reach + gap) - turned[0], middle[1] + normal[1] * (reach + gap) - turned[1], 0]);
  } else {
    // Upright, its lines reach toward the edge by their half-extent across it.
    const reach = (Math.abs(normal[0]) * box.width) / 2 + (Math.abs(normal[1]) * box.height) / 2;
    text.shift([middle[0] + normal[0] * (reach + gap) - box.x, middle[1] + normal[1] * (reach + gap) - box.y, 0]);
  }
}

export { CONNECTIONS };
