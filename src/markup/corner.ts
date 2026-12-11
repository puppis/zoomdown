/**
 * Coordinates as decks wrote them before 0.9.0, from the slide's center with y upward, every
 * element but a text, an include and a layout standing by its center at a point, as they are
 * written now: from the slide's top-left corner with y downward, every element standing by its
 * top-left corner, an axis it does not give taken from the flow.
 *
 * One conversion of an element's attributes, applied two ways: to a document read as it was
 * written, which is what the migration compares the rewritten deck with, and to the text of the
 * deck, which is what it writes. Only an element's own attributes are rewritten with it; the
 * numbers a style gives are rewritten where the style is written, in the slide's coordinates.
 *
 * A graph and a timeline became containers in the same release: what their lines write stands in
 * their frame, from their origin (`x`, `y`, which they now always write) with `scale` to a unit,
 * where it stood in their slide's or group's coordinates before.
 */
import { resolveSize } from '../slides';
import {
  ActionSpec, ATTACHMENTS, CodeSlideSpec, CONNECTIONS, ElementSpec, GroupSpec, IncludeSpec, LayoutSpec, NEIGHBORS, POSITION_REFERENCES,
  SLIDE_CORNERS, TEXT_LIKE, holdsFrame, styledKeys, type Attributes, type MarkupDocument, type SlideItem,
} from './ast';

/** What an element is, as far as its placement goes. */
export type Placed =
  /** A text, a formula or a listing: by `text-anchor` at a point. */
  | 'text'
  /** A group: by its origin. */
  | 'group'
  /** An include or a layout container: by its top-left corner since 0.8.22. */
  | 'corner'
  /** A graph or a timeline: `x` and `y` are where its own coordinates start. */
  | 'origin'
  /** An arc: `x` and `y` are the center of its circle. */
  | 'arc'
  /** A polyline or a polygon: it stands at its points unless placed. */
  | 'points'
  /** An arrow or a line: its points only. */
  | 'connection'
  /** A decoration placed on elements: its offsets only. */
  | 'none'
  /** Anything else: a shape, an image, an icon, a table, a chart, a deck's own directive. */
  | 'other';

/**
 * Where an element's coordinates are measured: a slide of this size, the origin of a group (null),
 * or the frame of a graph or a timeline, its origin and unit given in the scope around it.
 */
export type Scope = readonly [number, number] | null | FrameScope;

/** The frame of a graph or a timeline: its origin as written now in `outer`, and its unit there. */
export interface FrameScope {
  readonly outer: readonly [number, number] | null;
  readonly origin: readonly [number, number];
  readonly unit: number;
}

const isFrame = (scope: Scope): scope is FrameScope => scope !== null && !Array.isArray(scope);

/** The anchor a text stood by at a point (`text-anchor`, `left-baseline` by default) and stands by now (`top-left` by default). */
export interface TextAnchors {
  before: string;
  now: string;
}

/** The text anchors of a deck whose layout sets `textAnchor` or not. */
export function textAnchors(layout: { textAnchor?: string } | undefined): TextAnchors {
  return { before: layout?.textAnchor ?? 'left-baseline', now: layout?.textAnchor ?? 'top-left' };
}

/** A number as the migration writes it. */
export function written(value: number): string {
  return String(Number(value.toFixed(9)));
}

const numeric = (value: string | undefined): value is string => value !== undefined && value.trim() !== '' && Number.isFinite(Number(value));
const toX = (scope: Scope, x: number): number => {
  if (isFrame(scope)) return (toX(scope.outer, x) - scope.origin[0]) / scope.unit;
  return scope ? x + (scope as readonly [number, number])[0] / 2 : x;
};
const toY = (scope: Scope, y: number): number => {
  if (isFrame(scope)) return (toY(scope.outer, y) - scope.origin[1]) / scope.unit;
  return scope ? (scope as readonly [number, number])[1] / 2 - y : -y;
};
/** A step of `via=` (`+(x,y)`), y downward now, in the scope's unit. */
const stepNow = (scope: Scope, x: number, y: number): [number, number] => {
  const unit = isFrame(scope) ? scope.unit : 1;
  return [x / unit, -y / unit];
};

/** A point `(x,y)` as written now, or null when it holds anything but two numbers. */
function pointNow(scope: Scope, text: string): string | null {
  const match = /^\(\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)$/.exec(text.trim());
  if (!match || !numeric(match[1]) || !numeric(match[2])) return null;
  return `(${written(toX(scope, Number(match[1])))},${written(toY(scope, Number(match[2])))})`;
}

/** An `at=` value: its anchor prefix, what it aims at, and the value written now. */
interface AtValue {
  anchor: string | null;
  /** A point, an element (`#id`), or a moment of a timeline (`p@2`, a point it computes). */
  kind: 'point' | 'element' | 'moment';
  id: string | null;
  now: string;
}

function atValue(scope: Scope, value: string): AtValue {
  let rest = value.trim();
  let anchor: string | null = null;
  const colon = rest.indexOf(':');
  if (colon > 0 && !rest.startsWith('(') && !rest.startsWith('#')) {
    anchor = rest.slice(0, colon);
    rest = rest.slice(colon + 1);
  }
  const prefix = anchor ? `${anchor}:` : '';
  if (rest.startsWith('(')) return { anchor, kind: 'point', id: null, now: `${prefix}${pointNow(scope, rest) ?? rest}` };
  if (rest.startsWith('#')) return { anchor, kind: 'element', id: rest.slice(1).split('.')[0], now: value };
  return { anchor, kind: 'moment', id: null, now: value };
}

/** The points of `points=`, each as written now. */
function pointsNow(scope: Scope, value: string): string {
  return (value.match(/\([^()]*\)/g) ?? []).map((point) => pointNow(scope, point) ?? point).join(' ');
}

/** The points of `via=`: `(x,y)` a point of the scope, `+(x,y)` and `++(x,y)` steps, y downward now. */
function viaNow(scope: Scope, value: string): string {
  return value.replace(/(\+{0,2})\(\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)/g, (whole, steps: string, x: string, y: string) => {
    if (!numeric(x) || !numeric(y)) return whole;
    if (steps) {
      const [dx, dy] = stepNow(scope, Number(x), Number(y));
      return `${steps}(${written(dx)},${written(dy)})`;
    }
    return `(${written(toX(scope, Number(x)))},${written(toY(scope, Number(y)))})`;
  });
}

// The options that set an element's horizontal position (a direction sets both), and its vertical one.
const SETS_X = (key: string) => key in NEIGHBORS || key === 'left-aligned' || key === 'right-aligned';
const SETS_Y = (key: string) => key in NEIGHBORS || key === 'top-aligned' || key === 'bottom-aligned' || key === 'baseline-aligned';

/** The anchor an element stood by at `x`, `y` before: a text's `text-anchor`, a group's origin, an include's and a layout's top-left corner, anything else's center. */
function anchorBefore(placed: Placed, anchors: TextAnchors): string {
  if (placed === 'text') return anchors.before;
  if (placed === 'group') return 'origin';
  if (placed === 'corner') return 'top-left';
  return 'center';
}

/** The anchor an element stands by at a point now: its top-left corner, a text's `text-anchor`, a group's origin, an arc's center. */
function anchorNow(placed: Placed, anchors: TextAnchors): string {
  if (placed === 'text') return anchors.now;
  if (placed === 'group') return 'origin';
  if (placed === 'arc') return 'center';
  return 'top-left';
}

/** Whether two anchors stand at the same place along the axes given: x (0), y (1), or both. */
function sameAlong(a: string, b: string, axes: ReadonlyArray<0 | 1>): boolean {
  const along = (anchor: string, axis: 0 | 1): string => {
    if (anchor === 'origin') return 'origin';
    const sides = axis === 0 ? ['left', 'right'] : ['top', 'bottom', 'baseline'];
    return sides.find((side) => anchor.includes(side)) ?? 'center';
  };
  return axes.every((axis) => along(a, axis) === along(b, axis));
}

/** The changes to an element's own attributes: a new value, or null for one that goes. */
export type Changes = Record<string, string | null>;

/**
 * How an element written before 0.9.0 is written now: its own attributes `own`, those its styles
 * give `styled`, in `scope`. The numbers move to the top-left corner with y downward; an anchor that
 * was the element's default and is no more is written (`x=1 y=2` as `at=center:(9,2.5)`, one axis
 * with `anchor=center`), an axis an element left at zero is written, and a turned element keeps
 * turning about the anchor it turned about.
 */
export function formerPlacement(own: Attributes, styled: Attributes, placed: Placed, scope: Scope, anchors: TextAnchors): Changes {
  const changes: Changes = {};
  const all = { ...styled, ...own };
  const value = (key: string): string | undefined => (key in changes ? changes[key] ?? undefined : all[key]);
  // The numbers of its own.
  if (placed !== 'none' && placed !== 'connection') {
    if (numeric(own.x)) changes.x = written(toX(scope, Number(own.x)));
    if (numeric(own.y)) changes.y = written(toY(scope, Number(own.y)));
  }
  if (numeric(own.dy)) changes.dy = written(-Number(own.dy));
  if ('at' in own) {
    const at = atValue(scope, own.at);
    if (at.now !== own.at) changes.at = at.now;
  }
  if ('points' in own) changes.points = pointsNow(scope, own.points);
  for (const key of ['from', 'to']) if (key in own && own[key].trim().startsWith('(')) changes[key] = pointNow(scope, own[key]) ?? own[key];
  if ('via' in own) changes.via = viaNow(scope, own.via);
  if (placed === 'none' || placed === 'connection') return changes;
  const keys = Object.keys(all);
  const relations = keys.some((key) => POSITION_REFERENCES.has(key));
  // An arc placed by another anchor than its circle's center at x, y (made around that center,
  // then moved so that the anchor landed there) says so with at= now: its x and y are its center.
  if (placed === 'arc' && !('at' in all) && !relations && all.anchor && all.anchor !== 'center' && ('x' in own || 'y' in own)) {
    changes.at = `${all.anchor}:(${written(toX(scope, Number(all.x ?? 0)))},${written(toY(scope, Number(all.y ?? 0)))})`;
    changes.x = null;
    changes.y = null;
    if ('anchor' in own) changes.anchor = null;
    return changes;
  }
  // A graph or a timeline started its coordinates at the slide's center by default: what was 0 is
  // written, in a group too, since one without them flows now.
  if (placed === 'origin') {
    if (!('x' in all)) changes.x = written(toX(scope, 0));
    if (!('y' in all)) changes.y = written(toY(scope, 0));
    return changes;
  }
  // An arc stood there too: what was 0 is written (in a group 0 stays 0, the default still).
  if (placed === 'arc' && !('at' in all) && !relations) {
    if (!('x' in all) && toX(scope, 0) !== 0) changes.x = written(toX(scope, 0));
    if (!('y' in all) && toY(scope, 0) !== 0) changes.y = written(toY(scope, 0));
    return changes;
  }
  const anchor = all.anchor;
  const at = 'at' in all ? atValue(scope, all.at) : null;
  const ownAt = 'at' in own;
  const pivotBefore = (): string => {
    if (!at) return anchor ?? anchorBefore(placed, anchors);
    if (at.anchor) return at.anchor;
    if (at.kind !== 'element') return anchor ?? (placed === 'corner' ? 'top-left' : 'center');
    if (at.id !== null && at.id in SLIDE_CORNERS && !anchor) return SLIDE_CORNERS[at.id];
    return anchor ?? anchorBefore(placed, anchors);
  };
  const turnedAbout = pivotBefore();
  if (at && at.kind !== 'element') {
    // At a point: by its center before (an include and a layout by their top-left corner), by its
    // default anchor now.
    if (!at.anchor && !anchor && placed !== 'corner' && anchorNow(placed, anchors) !== 'center') {
      if (ownAt) changes.at = `center:${changes.at ?? own.at}`;
      else changes.anchor = 'center';
    }
  } else if (at) {
    // On an element: by its center, as before; a text by `text-anchor`, which may have changed.
    if (!at.anchor && !anchor && placed === 'text' && !(at.id !== null && at.id in SLIDE_CORNERS) && anchors.before !== anchors.now) {
      if (ownAt) changes.at = `${anchors.before}:${own.at}`;
      else changes.anchor = anchors.before;
    }
  } else if ('x' in all || 'y' in all) {
    const before = anchor ?? anchorBefore(placed, anchors);
    const now = anchor ?? anchorNow(placed, anchors);
    // Placed by a coordinate, anything but a text anchored off its center had an omitted axis at
    // zero, unless a relative placement set it; the flow sets it now.
    if (placed !== 'text' || before === 'center') {
      if (!('x' in all) && !keys.some(SETS_X)) changes.x = written(toX(scope, 0));
      if (!('y' in all) && !keys.some(SETS_Y)) changes.y = written(toY(scope, 0));
    }
    // Only the axes it gives matter: with x alone, left-baseline and top-left are both its left.
    const axes = ([0, 1] as const).filter((axis) => (axis === 0 ? 'x' : 'y') in all || (axis === 0 ? 'x' : 'y') in changes);
    if (!sameAlong(before, now, axes)) {
      const ownX = 'x' in own || 'x' in changes;
      const ownY = 'y' in own || 'y' in changes;
      if (ownX && ownY && !relations && !('x' in styled) && !('y' in styled)) {
        changes.at = `${before}:(${value('x')},${value('y')})`;
        changes.x = null;
        changes.y = null;
      } else changes.anchor = before;
    }
  }
  // A turn was about the anchor that landed; it is about the center now, or the anchor named.
  if (placed !== 'corner' && placed !== 'arc' && numeric(all.angle) && Number(all.angle) !== 0) {
    const atNow = value('at');
    const named = (atNow !== undefined ? atValue(scope, atNow).anchor : null) ?? value('anchor') ?? 'center';
    if (named !== turnedAbout) changes.anchor = turnedAbout;
  }
  return changes;
}

/** An element an animation moves, as far as its anchor goes: how it is placed, its anchor before and now, and whether it is written in the slide itself (not in a group). */
export interface AnimatedTarget {
  placed: Placed;
  anchorBefore: string | undefined;
  anchorNow: string | undefined;
  topLevel: boolean;
}

/**
 * How an animation's attributes written before 0.9.0 are written now: its coordinates the slide's,
 * moved to the top-left corner with y downward, and the anchor it moved its element by written
 * where that was a default that is no more.
 */
export function formerAnimation(own: Attributes, target: AnimatedTarget | null, size: readonly [number, number], anchors: TextAnchors): Changes {
  const changes: Changes = {};
  if (numeric(own.x)) changes.x = written(toX(size, Number(own.x)));
  if (numeric(own.y)) changes.y = written(toY(size, Number(own.y)));
  if (numeric(own.dy)) changes.dy = written(-Number(own.dy));
  const spec = target?.topLevel ? target : null;
  // By the element's own anchor, else its default; an element of a group by its center before, its top-left corner now.
  const before = own.anchor ?? (spec ? spec.anchorBefore ?? anchorBefore(spec.placed, anchors) : 'center');
  const now = own.anchor ?? (spec ? spec.anchorNow ?? anchorNow(spec.placed, anchors) : 'top-left');
  if ('at' in own) {
    const at = atValue(size, own.at);
    if (at.now !== own.at) changes.at = at.now;
    if (!at.anchor) {
      if (at.kind !== 'element') {
        const was = own.anchor ? before : spec && spec.placed === 'corner' ? before : 'center';
        if (was !== now) changes.at = `${was}:${changes.at ?? own.at}`;
      } else {
        const onto = own.anchor ?? (spec ? spec.anchorNow ?? (spec.placed === 'text' ? anchors.now : anchorBefore(spec.placed, anchors)) : 'center');
        if (before !== onto) changes.at = `${before}:${own.at}`;
      }
    }
  } else if (('x' in own || 'y' in own) && !sameAlong(before, now, ([0, 1] as const).filter((axis) => (axis === 0 ? 'x' : 'y') in own))) {
    if ('x' in own && 'y' in own) {
      changes.at = `${before}:(${changes.x ?? own.x},${changes.y ?? own.y})`;
      changes.x = null;
      changes.y = null;
    } else changes.anchor = before;
  }
  return changes;
}

/** How an element of a parsed document is placed. */
export function placedOf(item: ElementSpec | IncludeSpec | CodeSlideSpec): Placed {
  if (holdsFrame(item)) return 'origin';
  if (item instanceof IncludeSpec || item instanceof CodeSlideSpec || item instanceof LayoutSpec) return 'corner';
  if (item instanceof GroupSpec) return 'group';
  return placedByKind(item.kind);
}

/** How an element of a kind is placed. */
export function placedByKind(kind: string): Placed {
  if (TEXT_LIKE.has(kind)) return 'text';
  if (kind === 'arc') return 'arc';
  if (kind === 'polyline' || kind === 'polygon') return 'points';
  if (CONNECTIONS.has(kind)) return 'connection';
  if (ATTACHMENTS.has(kind)) return 'none';
  return 'other';
}

/** `changes` applied to `attributes`. */
export function applyChanges(attributes: Attributes, changes: Changes): void {
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) delete attributes[key];
    else attributes[key] = value;
  }
}

/**
 * The numbers of attributes as a style written before 0.9.0 is written now, in `scope`: the
 * migration rewrites a style in the coordinates of a slide of the deck's default size, so an
 * element elsewhere that takes coordinates from a style reads otherwise, and the migration says so.
 */
export function styledNumbers(attributes: Attributes, keys: Iterable<string>, scope: Scope): Changes {
  const own: Attributes = {};
  for (const key of keys) if (key in attributes) own[key] = attributes[key];
  const changes = formerPlacement(own, {}, 'none', scope, { before: '', now: '' });
  for (const key of ['x', 'y']) if (numeric(own[key])) changes[key] = written(key === 'x' ? toX(scope, Number(own[key])) : toY(scope, Number(own[key])));
  return changes;
}

/**
 * A document read as it was written before 0.9.0, rewritten as it would be read now: what the
 * migration's rewritten deck must read as. `defaultSize` is the deck's `default-slide-size`.
 */
export function formerDocument(document: MarkupDocument, defaultSize: readonly [number, number], anchors: TextAnchors): void {
  for (const slide of document.slides) {
    const size = resolveSize(
      'width' in slide.attributes ? Number(slide.attributes.width) : null,
      'height' in slide.attributes ? Number(slide.attributes.height) : null,
      defaultSize,
    );
    // The elements an animation may move by their id (an include by the slide it shows), with their anchors before.
    const targets = new Map<string, AnimatedTarget>();
    const visit = (items: readonly SlideItem[], scope: Scope, topLevel: boolean): void => {
      for (const item of items) {
        if (!(item instanceof ElementSpec || item instanceof IncludeSpec || item instanceof CodeSlideSpec)) continue;
        const styledSet = styledKeys(item);
        const own: Attributes = {};
        const styled: Attributes = {};
        for (const [key, value] of Object.entries(item.attributes)) (styledSet.has(key) ? styled : own)[key] = value;
        const placed = placedOf(item);
        const anchorBefore = item.attributes.anchor;
        applyChanges(item.attributes, formerPlacement(own, styled, placed, scope, anchors));
        applyChanges(item.attributes, styledNumbers(styled, Object.keys(styled), scope));
        const name = item instanceof IncludeSpec ? item.target : item instanceof ElementSpec ? item.id : null;
        if (name !== null && !targets.has(name)) targets.set(name, { placed, anchorBefore, anchorNow: item.attributes.anchor, topLevel });
        if (item instanceof GroupSpec) visit(item.items, null, false);
      }
    };
    visit(slide.items, size, true);
    // What a graph or a timeline made, read in the slide's (or the group's) coordinates, stands in its frame now.
    const framed = (items: readonly SlideItem[]): void => {
      for (const item of items) {
        if (item instanceof GroupSpec) framed(item.items);
        if (!holdsFrame(item)) continue;
        const container = item as LayoutSpec;
        const frame: FrameScope = {
          outer: null,
          origin: [Number(container.attributes.x ?? 0), Number(container.attributes.y ?? 0)],
          unit: Number(container.attributes.scale ?? 1),
        };
        for (const member of container.members) if (member instanceof ElementSpec) applyChanges(member.attributes, inFrame(member.attributes, frame));
      }
    };
    framed(slide.items);
    for (const item of slide.items) {
      if (item instanceof ActionSpec && item.action === 'animate') applyChanges(item.attributes, formerAnimation({ ...item.attributes }, targets.get(item.target) ?? null, size, anchors));
    }
  }
}

/**
 * The numbers of an element written in a scope's coordinates as now (its slide's or its group's), in
 * a frame of that scope: its points less the frame's origin, over its unit.
 */
function inFrame(attributes: Attributes, frame: FrameScope): Changes {
  const changes: Changes = {};
  const local = (x: number, y: number): [number, number] => [(x - frame.origin[0]) / frame.unit, (y - frame.origin[1]) / frame.unit];
  const point = (text: string): string => text.replace(/(\+{0,2})\(\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)/g, (whole, steps: string, x: string, y: string) => {
    if (!numeric(x) || !numeric(y)) return whole;
    const [a, b] = steps ? [Number(x) / frame.unit, Number(y) / frame.unit] : local(Number(x), Number(y));
    return `${steps}(${written(a)},${written(b)})`;
  });
  if (numeric(attributes.x)) changes.x = written(local(Number(attributes.x), 0)[0]);
  if (numeric(attributes.y)) changes.y = written(local(0, Number(attributes.y))[1]);
  for (const key of ['at', 'from', 'to', 'points', 'via']) {
    if (!(key in attributes)) continue;
    const now = point(attributes[key]);
    if (now !== attributes[key]) changes[key] = now;
  }
  return changes;
}

// The text of a deck.

/** A token of an attribute list: where it stands in the list, its key and its value (unquoted). */
interface Token {
  start: number;
  end: number;
  key: string | null;
  value: string | null;
}

/** The tokens of an attribute list, separated by spaces or commas outside quotes and parentheses. */
function listTokens(list: string): Token[] {
  const found: Token[] = [];
  let at = 0;
  while (at < list.length) {
    while (at < list.length && /[\s,]/.test(list[at])) at += 1;
    if (at >= list.length) break;
    const start = at;
    let depth = 0;
    let quote: string | null = null;
    while (at < list.length) {
      const char = list[at];
      if (quote) {
        if (char === '\\') at += 1;
        else if (char === quote) quote = null;
      } else if (char === '"') quote = char;
      else if (char === '(') depth += 1;
      else if (char === ')') depth = Math.max(0, depth - 1);
      else if (depth === 0 && /[\s,]/.test(char)) break;
      at += 1;
    }
    const text = list.slice(start, at);
    const equals = /^([A-Za-z][\w-]*)=/.exec(text);
    const raw = equals ? text.slice(equals[0].length) : null;
    found.push({ start, end: at, key: equals ? equals[1].replace(/_/g, '-') : null, value: raw === null ? null : raw.replace(/^"([\s\S]*)"$/, '$1') });
  }
  return found;
}

/** The ends of an arrow or a line written as `(x,y) -> (x,y)`, as written now: each point that is a token of its own. */
function positionalEnds(list: string, scope: Scope): string {
  let result = list;
  for (const token of listTokens(list).reverse()) {
    if (token.key !== null) continue;
    const text = list.slice(token.start, token.end);
    const now = /^\(/.test(text) ? pointNow(scope, text) : null;
    if (now !== null) result = result.slice(0, token.start) + now + result.slice(token.end);
  }
  return result;
}

/** The attribute block at the end of a line, `{…}`, which may hold a snippet's {{placeholders}}: where its list starts and ends, or null. */
function trailingBlock(line: string): { start: number; end: number } | null {
  const end = line.replace(/\s+$/, '').length - 1;
  if (end < 0 || line[end] !== '}') return null;
  let depth = 0;
  for (let at = end; at >= 0; at -= 1) {
    if (line[at] === '}') depth += 1;
    else if (line[at] === '{') {
      depth -= 1;
      if (depth === 0) return line[at - 1] === '{' ? null : { start: at + 1, end };
    }
  }
  return null;
}

/** An attribute value as written in a list: quoted when it holds a space. */
const quoted = (value: string) => (/[\s"]/.test(value) ? `"${value.replace(/"/g, '\\"')}"` : value);

/** The own attributes of a list, by key, with its classes and its id. */
function listAttributes(list: string): { own: Attributes; classes: string[]; id: string | null } {
  const own: Attributes = {};
  const classes: string[] = [];
  let id: string | null = null;
  for (const token of listTokens(list)) {
    const text = list.slice(token.start, token.end);
    if (token.key !== null) own[token.key] = token.value as string;
    else if (text.startsWith('.')) classes.push(text.slice(1));
    else if (text.startsWith('#') && id === null) id = text.slice(1);
  }
  return { own, classes, id };
}

/** `list` with `changes`: values replaced where they stand, gone with the separator before them, new ones where the first gone one stood, else at the end. */
function editList(list: string, changes: Changes): string {
  const found = listTokens(list);
  const separator = /,\s*[A-Za-z][\w-]*=/.test(list) ? ', ' : ' ';
  const added = Object.entries(changes).filter(([key, value]) => value !== null && !found.some((token) => token.key === key)).map(([key, value]) => `${key}=${quoted(value as string)}`);
  if (!found.length) return `${list}${list && !/\s$/.test(list) && added.length ? separator : ''}${added.join(separator)}`;
  const lead = list.slice(0, found[0].start);
  const trail = list.slice(found[found.length - 1].end);
  const items: Array<{ separator: string; text: string }> = [];
  let firstGone: number | null = null;
  found.forEach((token, index) => {
    const before = index === 0 ? '' : list.slice(found[index - 1].end, token.start);
    const text = list.slice(token.start, token.end);
    if (token.key !== null && token.key in changes) {
      const value = changes[token.key];
      if (value === null) {
        firstGone ??= items.length;
        return;
      }
      items.push({ separator: before, text: `${text.slice(0, token.key.length + 1)}${quoted(value)}` });
      return;
    }
    items.push({ separator: before, text });
  });
  const fresh = added.map((text) => ({ separator, text }));
  items.splice(firstGone ?? items.length, 0, ...fresh);
  return lead + items.map((item, index) => (index === 0 ? '' : item.separator || separator) + item.text).join('') + trail;
}

/** What rewriting a deck's text needs: its default slide size, its text anchors, its styles, and a count of what it rewrote. */
export interface TextContext {
  defaultSize: readonly [number, number];
  anchors: TextAnchors;
  styles: Record<string, Attributes>;
  count(rule: string): void;
}

/** The style roles an element of a kind takes, most generic first, as the parser gives them. */
function rolesOf(kind: string, heading: number, source: string | null): string[] {
  if (kind === 'text') return heading ? ['heading', `h${heading}`] : ['body'];
  if (['rectangle', 'circle', 'polyline', 'dot', 'ellipse', 'polygon', 'arc'].includes(kind)) return ['shape', kind];
  if (kind === 'icon') return ['shape', 'icon', `icon-${source ?? ''}`];
  if (CONNECTIONS.has(kind)) return ['connection', kind];
  if (ATTACHMENTS.has(kind)) return ['attachment', kind];
  if (kind === 'include' || kind === 'pdf') return ['include'];
  return [kind];
}

/** The attributes an element's roles and classes give it, as the parser applies them. */
function styledOf(styles: Record<string, Attributes>, roles: string[], classes: string[]): Attributes {
  const styled: Attributes = {};
  for (const name of [...roles, ...classes]) {
    for (const [key, value] of Object.entries(styles[name] ?? {})) styled[key.replace(/_/g, '-')] = value;
  }
  return styled;
}

/** The directives that are no element: steps and actions, which place nothing (an animation aside). */
const ACTIONS = new Set(['show', 'hide', 'effect', 'transform', 'move-along', 'move-viewport', 'next', 'skip-next', 'snippet', 'import', 'focus', 'unfocus', 'wait', 'pause', 'play', 'stop']);

/** Each `[[kind: …]]` of a line: where its list starts and ends, its kind, and its list. */
function directives(line: string): Array<{ start: number; end: number; kind: string; list: string }> {
  const found: Array<{ start: number; end: number; kind: string; list: string }> = [];
  const pattern = /\[\[([a-z][\w-]*):/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(line))) {
    let at = match.index + match[0].length;
    let quote = false;
    while (at < line.length && !(line[at] === ']' && line[at + 1] === ']' && !quote)) {
      if (line[at] === '"') quote = !quote;
      at += 1;
    }
    if (at >= line.length) break;
    found.push({ start: match.index + match[0].length, end: at, kind: match[1], list: line.slice(match.index + match[0].length, at) });
    pattern.lastIndex = at + 2;
  }
  return found;
}

/** A scope of the text: a slide, a group, a graph, a timeline, the deck's styles, a snippet, notes, or any other container. */
interface Open {
  fence: number;
  kind: string;
  /** In a timeline: its events, p@t, which p@t names. */
  events: Set<string>;
  scope: Scope;
  /** The slide's size, where coordinates in its own scope are measured. */
  size: readonly [number, number];
  /** Inside a group: an animation does not find its elements. */
  nested: boolean;
  id: string | null;
}

/**
 * The uses `pattern` finds in a deck's lines (its first group names what is used), each with the
 * size of the slide it is written in ("16x9"), or "deck" outside slides; null for what is used in
 * two places of different sizes. Mentions in comments and listings are no uses.
 */
export function usesBySize(lines: readonly string[], defaultSize: readonly [number, number], pattern: RegExp): { uses: Map<string, string | null> } {
  const uses = new Map<string, string | null>();
  let size: string = 'deck';
  const fences: Array<{ length: number; slide: boolean }> = [];
  let fence: string | null = null;
  let inComment = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (inComment) {
      if (trimmed.includes('-->')) inComment = false;
      continue;
    }
    const listing = /^(`{3,}|~{3,})/.exec(trimmed);
    if (fence !== null) {
      if (listing && listing[1][0] === fence[0] && listing[1].length >= fence.length && trimmed === listing[1]) fence = null;
      continue;
    }
    if (listing) {
      fence = listing[1];
      continue;
    }
    if (trimmed.startsWith('<!--')) {
      if (!trimmed.includes('-->')) inComment = true;
      continue;
    }
    const opening = /^\s*(:{3,})\s*([A-Za-z][\w-]*)\b\s*(?:\{(.*)\})?/.exec(line);
    if (opening && !/^\s*:{3,}\s*$/.test(line)) {
      const slide = opening[2] === 'slide';
      if (slide) {
        const own = listAttributes(opening[3] ?? '').own;
        size = resolveSize(numeric(own.width) ? Number(own.width) : null, numeric(own.height) ? Number(own.height) : null, defaultSize).join('x');
      }
      fences.push({ length: opening[1].length, slide });
    }
    const closing = /^\s*(:{3,})\s*$/.exec(line);
    if (closing) {
      let at = fences.length - 1;
      while (at >= 0 && fences[at].length !== closing[1].length) at -= 1;
      if (at >= 0) {
        if (fences.slice(at).some((open) => open.slide)) size = 'deck';
        fences.length = at;
      }
    }
    for (const use of line.matchAll(pattern)) {
      uses.set(use[1], uses.has(use[1]) && uses.get(use[1]) !== size ? null : size);
    }
  }
  return { uses };
}

/**
 * The text of a deck written before 0.9.0 (its lines), as it is written now: every element's
 * coordinates, anchors and turns rewritten as `formerPlacement` says, and every animation's as
 * `formerAnimation` says.
 */
export function formerText(lines: string[], context: TextContext): string[] {
  const out = [...lines];
  const { anchors, styles } = context;
  const slideScope = (size: readonly [number, number]): Open => ({ fence: 0, kind: 'deck', events: new Set(), scope: size, size, nested: false, id: null });
  // The elements of the current slide an animation may name, and the animations, rewritten once the slide is read.
  let targets = new Map<string, AnimatedTarget>();
  let animations: Array<{ index: number; start: number; end: number; list: string; size: readonly [number, number] }> = [];
  const finishSlide = () => {
    for (const animation of animations.reverse()) {
      const { own, id } = listAttributes(animation.list);
      const changes = formerAnimation(own, targets.get(id ?? '') ?? null, animation.size, anchors);
      if (!Object.keys(changes).length) continue;
      const line = out[animation.index];
      out[animation.index] = line.slice(0, animation.start) + editList(animation.list, changes) + line.slice(animation.end);
      context.count('animation in the top-left coordinates');
    }
    targets = new Map();
    animations = [];
  };
  const stack: Open[] = [];
  const current = (): Open => stack[stack.length - 1] ?? slideScope(context.defaultSize);
  // The size of the slides that use each snippet of the text, when they share one: its body is
  // written in their coordinates (else in a slide's of the default size, and the check tells).
  const snippetSizes = usesBySize(out, context.defaultSize, /\[\[snippet:\s*([\w-]+)/g).uses;
  // Rewrites one element's list on line `index`, from `start` to `end`.
  const element = (index: number, start: number, end: number, placed: Placed, roles: string[]) => {
    const line = out[index];
    const list = line.slice(start, end);
    const { own, classes, id } = listAttributes(list);
    const open = current();
    const styled = styledOf(styles, roles, classes);
    // In a timeline, p@t names the event written there, if any, else its point.
    const moment = 'at' in own ? /^(?:[a-z-]+:)?([A-Za-z0-9_]+@-?\d+(?:\.\d+)?)(\.[a-z-]+)?$/.exec(own.at) : null;
    const named = moment !== null && open.kind === 'timeline' && (moment[2] !== undefined || open.events.has(moment[1].replace(/@(.*)$/, (_, t: string) => `@${Number(t)}`)));
    const changes = formerPlacement(named ? { ...own, at: own.at.replace(moment[1] + (moment[2] ?? ''), '#moment') } : own, styled, placed, open.scope, anchors);
    if (named && changes.at) changes.at = changes.at.replace('#moment', moment[1] + (moment[2] ?? ''));
    // A style's coordinates are rewritten in the slide's, of the deck's default size: an element
    // elsewhere (in a group, on a slide of another size) writes its own.
    const inStyle = styledNumbers(styled, Object.keys(styled), context.defaultSize);
    for (const [key, value] of Object.entries(styledNumbers(styled, Object.keys(styled), open.scope))) {
      if (!(key in own) && !(key in changes) && value !== inStyle[key]) changes[key] = value;
    }
    const anchorBefore = own.anchor ?? styled.anchor;
    const anchorNow = changes.anchor ?? anchorBefore;
    if (id !== null && !targets.has(id)) targets.set(id, { placed, anchorBefore, anchorNow, topLevel: !open.nested });
    let edited = Object.keys(changes).length ? editList(list, changes) : list;
    // An arrow or a line written between its ends, `(x,y) -> (x,y)`: its points.
    if (placed === 'connection') edited = positionalEnds(edited, open.scope);
    if (edited === list) return;
    out[index] = line.slice(0, start) + edited + line.slice(end);
    context.count('coordinates from the top-left corner');
  };
  // A list that only moves its offsets and its points (the tail of a timeline's or a graph's line).
  const offsets = (index: number, start: number, end: number, placed: Placed) => {
    const line = out[index];
    const list = line.slice(start, end);
    const changes = formerPlacement(listAttributes(list).own, {}, placed, current().scope, anchors);
    if (!Object.keys(changes).length) return;
    out[index] = line.slice(0, start) + editList(list, changes) + line.slice(end);
    context.count('coordinates from the top-left corner');
  };
  // A snippet's arguments that are coordinates (x, y, dx, dy), or attribute lists that hold some
  // ("x=1 y=2"): in the coordinates where it is used. What its body does with them, the check sees.
  const snippetCall = (index: number, start: number, end: number) => {
    const line = out[index];
    const list = line.slice(start, end);
    const { own } = listAttributes(list);
    const scope = current().scope;
    const changes: Changes = {};
    for (const [key, value] of Object.entries(own)) {
      if (key === 'x' || key === 'y' || key === 'dy') Object.assign(changes, styledNumbers({ [key]: value }, [key], scope));
      else if (/(?:^|\s)(?:x|y|dy)=/.test(value)) {
        const inner = listAttributes(value).own;
        const moved = styledNumbers(inner, Object.keys(inner), scope);
        if (Object.keys(moved).length) changes[key] = editList(value, moved);
      }
    }
    if (!Object.keys(changes).length) return;
    out[index] = line.slice(0, start) + editList(list, changes) + line.slice(end);
    context.count('snippet argument in the top-left coordinates');
  };
  // The directives of a line, then the attributes at its end (a block's).
  const elementsOf = (index: number, block: Placed | null, heading = 0, kind = 'image') => {
    for (const found of directives(out[index]).reverse()) {
      if (found.kind === 'snippet') {
        snippetCall(index, found.start, found.end);
        continue;
      }
      if (ACTIONS.has(found.kind)) continue;
      if (found.kind === 'animate') {
        animations.push({ index, start: found.start, end: found.end, list: found.list, size: current().size });
        continue;
      }
      const placed: Placed = found.kind === 'include' || found.kind === 'pdf' || found.kind === 'subslide' ? 'corner' : placedByKind(found.kind);
      const source = /^\s*([\w-]+)/.exec(found.list)?.[1] ?? null;
      // An include is named by the slide it shows, its first #.
      element(index, found.start, found.end, placed, rolesOf(found.kind === 'pdf' ? 'include' : found.kind, 0, source));
    }
    if (block === null) return;
    const line = out[index];
    const tail = trailingBlock(line);
    if (!tail || /^\s*\[\[.*\]\]\s*\{[^{}]*\}\s*$/.test(line)) return;
    element(index, tail.start, tail.end, block, block === 'text' ? rolesOf('text', heading, null) : rolesOf(kind, 0, null));
  };
  let code: string | null = null;
  let math = false;
  let comment = false;
  for (let index = 0; index < out.length; index += 1) {
    const line = out[index];
    const trimmed = line.trim();
    if (comment) {
      if (line.includes('-->')) comment = false;
      continue;
    }
    if (code !== null) {
      const close = /^(`{3,}|~{3,})\s*$/.exec(trimmed);
      if (close && close[1][0] === code[0] && close[1].length >= code.length) code = null;
      continue;
    }
    if (math) {
      if (/^\$\$/.test(trimmed)) {
        math = false;
        elementsOf(index, 'text');
      }
      continue;
    }
    if (trimmed.startsWith('<!--')) {
      if (!trimmed.includes('-->')) comment = true;
      continue;
    }
    const listing = /^(`{3,}|~{3,})\s*([\w-]*)/.exec(trimmed);
    if (listing) {
      code = listing[1];
      // A listing is a text; a chart fence is a chart.
      if (current().kind !== 'styles' && current().kind !== 'notes') elementsOf(index, listing[2] === 'chart' ? 'other' : 'text', 0, 'chart');
      continue;
    }
    if (/^\$\$/.test(trimmed) && !/^\$\$.*\$\$/.test(trimmed)) {
      math = true;
      continue;
    }
    const closing = /^\s*(:{3,})\s*$/.exec(line);
    if (closing) {
      const length = closing[1].length;
      let at = stack.length - 1;
      while (at >= 0 && stack[at].fence !== length) at -= 1;
      if (at >= 0) {
        if (stack[at].kind === 'slide') finishSlide();
        stack.length = at;
      }
      continue;
    }
    // Its attributes may hold a snippet's placeholders, {{name}}.
    const opening = /^(\s*)(:{3,})\s*([A-Za-z][\w-]*)(?:\s+([A-Za-z_][\w-]*))?\s*(?:\{(.*)\})?\s*$/.exec(line);
    if (opening) {
      const [, , colons, kind] = opening;
      const open = current();
      const listStart = opening[5] === undefined ? -1 : line.indexOf('{', opening[0].indexOf(kind) + kind.length) + 1;
      const listEnd = listStart < 0 ? -1 : listStart + (opening[5] as string).length;
      const id = opening[5] !== undefined ? listAttributes(opening[5]).id : null;
      const entry: Open = { fence: colons.length, kind, events: new Set(), scope: open.scope, size: open.size, nested: open.nested, id };
      if (kind === 'slide') {
        finishSlide();
        const own = listAttributes(opening[5] ?? '').own;
        entry.size = resolveSize(numeric(own.width) ? Number(own.width) : null, numeric(own.height) ? Number(own.height) : null, context.defaultSize);
        entry.scope = entry.size;
        entry.nested = false;
      } else if (kind === 'group') {
        if (listStart >= 0) element(index, listStart, listEnd, 'group', ['group']);
        entry.scope = null;
        entry.nested = true;
      } else if (['grid', 'stack', 'columns', 'multicol'].includes(kind)) {
        if (listStart >= 0) element(index, listStart, listEnd, 'corner', [kind]);
      } else if (kind === 'element') {
        if (listStart >= 0) element(index, listStart, listEnd, 'other', ['table']);
      } else if (kind === 'align') {
        // Its attributes are its texts'.
        if (listStart >= 0) element(index, listStart, listEnd, 'text', ['body']);
      } else if (kind === 'graph' || kind === 'timeline') {
        if (kind === 'timeline') {
          // Its events, which p@t names.
          for (let next = index + 1; next < out.length && !new RegExp(`^\\s*:{${colons.length}}\\s*$`).test(out[next]); next += 1) {
            const event = /^\s*([A-Za-z0-9_]+)@(-?\d+(?:\.\d+)?)(?![\w.@])(.*)$/.exec(out[next]);
            if (event && !/^\s*(?:->|--|\.\.)/.test(event[3])) entry.events.add(`${event[1]}@${Number(event[2])}`);
          }
        }
        if (listStart >= 0) element(index, listStart, listEnd, 'origin', [kind]);
        else {
          // Its coordinates started at the slide's center.
          const changes = formerPlacement({}, {}, 'origin', open.scope, anchors);
          if (Object.keys(changes).length) {
            out[index] = `${line.trimEnd()} {${editList('', changes).trim()}}`;
            context.count('coordinates from the top-left corner');
          }
        }
        // What its lines write stands in its frame now: from its origin as written now, `scale` to a unit.
        const list = /\{(.*)\}\s*$/.exec(out[index]);
        const { own, classes } = listAttributes(list ? list[1] : '');
        const styled = styledOf(styles, [kind], classes);
        const styledNow = styledNumbers(styled, Object.keys(styled), context.defaultSize);
        const value = (key: string): number | null => {
          if (numeric(own[key])) return Number(own[key]);
          const now = styledNow[key];
          if (typeof now === 'string' && numeric(now)) return Number(now);
          return numeric(styled[key]) ? Number(styled[key]) : null;
        };
        const outer = isFrame(open.scope) ? open.scope.outer : open.scope;
        entry.scope = {
          outer,
          origin: [value('x') ?? toX(outer, 0), value('y') ?? toY(outer, 0)],
          unit: kind === 'graph' ? value('scale') ?? 1 : 1,
        };
      } else if (kind === 'snippet') {
        const shared = snippetSizes.get(opening[4] ?? '');
        const size = shared && shared !== 'deck' ? (shared.split('x').map(Number) as [number, number]) : context.defaultSize;
        entry.scope = size;
        entry.size = size;
        entry.nested = false;
      }
      stack.push(entry);
      continue;
    }
    const open = current();
    if (open.kind === 'notes') continue;
    if (open.kind === 'styles') {
      // `name: attributes`, in the coordinates of a slide of the deck's default size.
      const style = /^(\s*[A-Za-z_][\w-]*\s*:\s*)(.*)$/.exec(line);
      if (!style) continue;
      const list = style[2];
      const { own } = listAttributes(list);
      const changes = styledNumbers(own, Object.keys(own), context.defaultSize);
      if (Object.keys(changes).length) {
        out[index] = style[1] + editList(list, changes);
        context.count('style in the top-left coordinates');
      }
      continue;
    }
    if (open.kind === 'graph') {
      // A node, `A (x,y) …`: its point in the graph's own coordinates, y downward now.
      const node = /^(\s*(?:[A-Za-z_][\w-]*\s*)?)\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)(.*)$/.exec(line);
      if (node) {
        out[index] = `${node[1]}(${node[2]},${written(-Number(node[3]))})${node[4]}`;
        if (Number(node[3]) !== 0) context.count('graph node with y downward');
        const tail = trailingBlock(out[index]);
        if (tail && !/\]\]\s*\{[^{}]*\}\s*$/.test(out[index])) offsets(index, tail.start, tail.end, 'none');
        for (const found of directives(out[index]).reverse()) offsets(index, found.start, found.end, 'none');
        if (open.id !== null) {
          const name = /^\s*([A-Za-z_][\w-]*)\s*\(/.exec(line)?.[1];
          if (name) targets.set(`${open.id}.${name}`, { placed: 'other', anchorBefore: 'center', anchorNow: 'center', topLevel: !open.nested });
        }
        continue;
      }
      // An edge, `A -> B …`: its tail as a connection's.
      if (/^\s*[A-Za-z_][\w-]*(?:\.[a-z-]+)?\s*(?:->|--)\s*[A-Za-z_][\w-]*/.test(line)) {
        const tail = trailingBlock(line);
        if (tail) offsets(index, tail.start, tail.end, 'connection');
        continue;
      }
    }
    if (open.kind === 'timeline') {
      // A message, a part of a lifeline or an event: its tail moves its offsets and points only.
      if (/^\s*[A-Za-z0-9_]+@-?\d/.test(line) && !/^\s*\[\[/.test(line)) {
        const tail = trailingBlock(line);
        const kind: Placed = /(->|--|\.\.)/.test(line) ? 'connection' : 'none';
        if (tail) offsets(index, tail.start, tail.end, kind);
        continue;
      }
      if (/^\s*[A-Za-z0-9_]+\s*:/.test(line)) continue;
    }
    const heading = /^\s*(#{1,6})\s/.exec(line)?.[1].length ?? 0;
    // A table's rows end with | and carry no block's attributes.
    elementsOf(index, trimmed.startsWith('![') ? 'other' : trimmed ? 'text' : null, heading);
  }
  finishSlide();
  return out;
}
