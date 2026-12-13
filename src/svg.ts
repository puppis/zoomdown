/**
 * SVG artwork as vector mobjects.
 *
 * the engine's `SVGMobject` reads presentation attributes only from shape
 * elements and ignores `transform`, which the Figma-exported lecture artwork
 * relies on. This importer walks the document with a current transformation
 * matrix and inherited styles, converts every shape to cubic Bézier points and
 * keeps compound paths together so holes fill correctly. Clip paths and masks
 * are applied to the geometry they cover (see clip.ts).
 */
import { VGroup, VMobject, type Mobject } from 'manim-web';
import { parsePathData } from './pathdata';
import { parseCssColor } from './markup/ast';
import {
  alongBorder, cubicsOf, fillPlacement, flatten, intersectFill, intersectPolygons, makeRegion, offsetSubpath, polygonSubpaths, regionContains, strokeOutline,
  strokePlacement, subpathOf, visibleSide, type Region, type Subpath,
} from './clip';
import { splitCubic, type Cubic, type Vec } from './curves';
import { RasterImage, RasterSource } from './raster';
import { SvgPicture } from './svg-picture';

type Matrix = [number, number, number, number, number, number];

interface Style {
  fill: string | null;
  fillOpacity: number;
  /** The paint server a fill names (`url(#id)`): a pattern is drawn by its tiles, `fill` standing for anything else. */
  fillPaint: string | null;
  fillRule: 'nonzero' | 'evenodd';
  stroke: string | null;
  strokeWidth: number;
  strokeOpacity: number;
  /** `stroke-dasharray` in user units, an even number of them; null for a solid stroke. */
  dashes: number[] | null;
  dashOffset: number;
  cap: 'butt' | 'round' | 'square';
  opacity: number;
}

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

function multiply(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function parseTransform(value: string | null): Matrix {
  let matrix: Matrix = IDENTITY;
  if (!value) return matrix;
  const pattern = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
  for (const match of value.matchAll(pattern)) {
    const args = match[2].split(/[\s,]+/).filter(Boolean).map(Number);
    let m: Matrix = IDENTITY;
    switch (match[1]) {
      case 'matrix':
        if (args.length === 6) m = args as Matrix;
        break;
      case 'translate':
        m = [1, 0, 0, 1, args[0] ?? 0, args[1] ?? 0];
        break;
      case 'scale':
        m = [args[0] ?? 1, 0, 0, args[1] ?? args[0] ?? 1, 0, 0];
        break;
      case 'rotate': {
        const angle = ((args[0] ?? 0) * Math.PI) / 180;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        m = [cos, sin, -sin, cos, 0, 0];
        if (args.length >= 3) {
          m = multiply(multiply([1, 0, 0, 1, args[1], args[2]], m), [1, 0, 0, 1, -args[1], -args[2]]);
        }
        break;
      }
      case 'skewX':
        m = [1, 0, Math.tan(((args[0] ?? 0) * Math.PI) / 180), 1, 0, 0];
        break;
      case 'skewY':
        m = [1, Math.tan(((args[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0];
        break;
    }
    matrix = multiply(matrix, m);
  }
  return matrix;
}

function styleOf(element: Element, parent: Style, defaultColor: string): Style {
  const declared: Record<string, string> = {};
  const inline = element.getAttribute('style');
  if (inline) {
    for (const declaration of inline.split(';')) {
      const index = declaration.indexOf(':');
      if (index > 0) declared[declaration.slice(0, index).trim()] = declaration.slice(index + 1).trim();
    }
  }
  const read = (name: string) => declared[name] ?? element.getAttribute(name);
  const color = (value: string | null, fallback: string | null): string | null => {
    if (value === null || value === undefined) return fallback;
    const trimmed = value.trim();
    if (trimmed === 'none' || trimmed === 'transparent') return null;
    if (trimmed === 'currentColor' || trimmed === 'inherit') return trimmed === 'inherit' ? fallback : defaultColor;
    if (trimmed.startsWith('url(')) return fallback ?? defaultColor;
    try {
      return parseCssColor(trimmed);
    } catch {
      return fallback;
    }
  };
  const number = (value: string | null, fallback: number) => {
    if (value === null || value === undefined) return fallback;
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const fill = read('fill');
  const rule = read('fill-rule')?.trim();
  const cap = read('stroke-linecap')?.trim();
  return {
    fill: color(fill, parent.fill),
    fillOpacity: parent.fillOpacity * number(read('fill-opacity'), 1),
    fillPaint: fill === null || fill === undefined ? parent.fillPaint : (fill.trim().match(/^url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/)?.[1] ?? null),
    fillRule: rule === 'evenodd' || rule === 'nonzero' ? rule : parent.fillRule,
    stroke: color(read('stroke'), parent.stroke),
    strokeWidth: number(read('stroke-width'), parent.strokeWidth),
    strokeOpacity: parent.strokeOpacity * number(read('stroke-opacity'), 1),
    dashes: dashArray(read('stroke-dasharray'), parent.dashes),
    dashOffset: number(read('stroke-dashoffset'), parent.dashOffset),
    cap: cap === 'butt' || cap === 'round' || cap === 'square' ? cap : parent.cap,
    opacity: parent.opacity * number(read('opacity'), 1),
  };
}

/** A `stroke-dasharray`: its lengths, repeated once when there is an odd number of them; null for none or one a browser ignores. */
function dashArray(value: string | null, inherited: number[] | null): number[] | null {
  if (value === null || value === undefined) return inherited;
  const trimmed = value.trim();
  if (trimmed === 'inherit') return inherited;
  if (!trimmed || trimmed === 'none') return null;
  const lengths = trimmed.split(/[\s,]+/).filter(Boolean).map(Number);
  if (!lengths.length || lengths.some((length) => !Number.isFinite(length) || length < 0) || lengths.every((length) => length === 0)) return null;
  return lengths.length % 2 ? [...lengths, ...lengths] : lengths;
}

function shapePath(element: Element): string | null {
  const attr = (name: string, fallback = '0') => parseFloat(element.getAttribute(name) || fallback);
  switch (element.tagName.toLowerCase()) {
    case 'path':
      return element.getAttribute('d');
    case 'rect': {
      const x = attr('x');
      const y = attr('y');
      const w = attr('width');
      const h = attr('height');
      let rx = attr('rx', 'NaN');
      let ry = attr('ry', 'NaN');
      if (Number.isNaN(rx) && Number.isNaN(ry)) return `M${x},${y} H${x + w} V${y + h} H${x} Z`;
      if (Number.isNaN(rx)) rx = ry;
      if (Number.isNaN(ry)) ry = rx;
      rx = Math.min(rx, w / 2);
      ry = Math.min(ry, h / 2);
      return `M${x + rx},${y} H${x + w - rx} A${rx},${ry} 0 0 1 ${x + w},${y + ry} V${y + h - ry} A${rx},${ry} 0 0 1 ${x + w - rx},${y + h} H${x + rx} A${rx},${ry} 0 0 1 ${x},${y + h - ry} V${y + ry} A${rx},${ry} 0 0 1 ${x + rx},${y} Z`;
    }
    case 'circle':
    case 'ellipse': {
      const cx = attr('cx');
      const cy = attr('cy');
      const rx = element.tagName.toLowerCase() === 'circle' ? attr('r') : attr('rx');
      const ry = element.tagName.toLowerCase() === 'circle' ? attr('r') : attr('ry');
      return `M${cx + rx},${cy} A${rx},${ry} 0 1 0 ${cx - rx},${cy} A${rx},${ry} 0 1 0 ${cx + rx},${cy} Z`;
    }
    case 'line':
      return `M${attr('x1')},${attr('y1')} L${attr('x2')},${attr('y2')}`;
    case 'polyline':
    case 'polygon': {
      const coordinates = (element.getAttribute('points') ?? '').split(/[\s,]+/).filter(Boolean).map(Number);
      if (coordinates.length < 4) return null;
      let d = `M${coordinates[0]},${coordinates[1]}`;
      for (let i = 2; i + 1 < coordinates.length; i += 2) d += ` L${coordinates[i]},${coordinates[i + 1]}`;
      return element.tagName.toLowerCase() === 'polygon' ? d + ' Z' : d;
    }
    default:
      return null;
  }
}

export interface SvgImportOptions {
  /** Target width in world units; defaults to a height of two units. */
  width?: number;
  height?: number;
  /** Color used for `currentColor`. */
  defaultColor?: string;
}

/**
 * A picture an SVG places (an `<image>`, or a rectangle filled with a pattern that holds one):
 * its file, often a `data:` URL, and where it lands in world coordinates. The picture is
 * `width` by `height`, mirrored left to right first when `mirrored`, then turned by `angle`
 * (radians, counterclockwise) and centered on `center`.
 */
export interface SvgImage {
  href: string;
  center: Vec;
  width: number;
  height: number;
  angle: number;
  mirrored: boolean;
  opacity: number;
  /**
   * How the picture fills its box, as its `preserveAspectRatio` says: stretched over it, or fitted
   * inside it at an alignment, 0, 0.5 or 1 of the room left along each side.
   */
  fit: { stretch: boolean; x: number; y: number };
  /** The world directions of the box's sides: right along its top edge, and down along its left one. */
  axes: [Vec, Vec];
  /**
   * A picture under a mask or a clip path, which the browser draws: the document's markup cut down
   * to it (its definitions, and the elements that hold it), and the region shown, in the document's units.
   */
  drawn?: { body: string; viewBox: [number, number, number, number] };
}

/** How an `<image>` fills its box, from its `preserveAspectRatio` (`xMidYMid meet` when it has none). */
function aspectOf(element: Element): { stretch: boolean; x: number; y: number; slice: boolean } {
  const words = (element.getAttribute('preserveAspectRatio') ?? '').trim().split(/\s+/).filter((word) => word && word !== 'defer');
  const align = words[0] ?? 'xMidYMid';
  if (align === 'none') return { stretch: true, x: 0.5, y: 0.5, slice: false };
  const at = (name: string) => (name === 'Min' ? 0 : name === 'Max' ? 1 : 0.5);
  const parts = /^x(Min|Mid|Max)Y(Min|Mid|Max)$/.exec(align);
  return { stretch: false, x: parts ? at(parts[1]) : 0.5, y: parts ? at(parts[2]) : 0.5, slice: words[1] === 'slice' };
}

/** The ids an element and everything under it refer to: `url(#id)` in its attributes and styles, and `#id` links. */
function referencedIds(element: Element): Set<string> {
  const ids = new Set<string>();
  for (const node of [element, ...Array.from(element.querySelectorAll('*'))]) {
    for (const attribute of Array.from(node.attributes)) {
      for (const match of attribute.value.matchAll(/url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/g)) ids.add(match[1]);
      if (attribute.localName === 'href' && attribute.value.startsWith('#')) ids.add(attribute.value.slice(1));
    }
  }
  return ids;
}

/** Where the importer puts what it draws: shapes, and pictures when the caller takes them. */
interface SvgSink {
  shape(vmob: VMobject): void;
  /** Without it, pictures are left out as before: `<image>` is skipped, a pattern fill drawn flat. */
  image?(image: SvgImage): void;
}

/** A shape's style as the importer draws it, for shapes merged into one (a pattern's tiles). */
function styleKey(style: Style, stroke: number, fill: boolean): string {
  return JSON.stringify([style.fill, style.fillOpacity, style.stroke, style.strokeOpacity, style.opacity, Math.round(stroke * 1e7), fill]);
}

/** The most tiles a pattern fill is drawn with; a larger one is filled flat, in the color of the pattern's first shape. */
const MOST_TILES = 4000;

/** The fill opacity of a picture's frame: something the engine draws, and measures, that no one sees. */
const FRAME_OPACITY = 1e-6;

/** The shapes that are the frames of SVG pictures (see `svgToMobject`), which draw nothing anyone sees. */
export const SVG_FRAMES = new WeakSet<object>();

/**
 * One SVG document read for conversion: its frame and the walk that converts an element. With
 * `framed`, what crosses the frame (the `viewBox`, else the `width` and `height`) is cut to it and
 * what lies beyond it is left out, as a browser shows the picture.
 */
function svgImporter(svgText: string, options: SvgImportOptions, framed = false) {
  // Fragments cut out of a larger export often use `xlink:href` without declaring the prefix,
  // which a browser's XML parser rejects at the first use, dropping everything after it.
  const declared = /xlink:/.test(svgText) && !/xmlns:xlink\s*=/.test(svgText) ? svgText.replace(/<svg\b/, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"') : svgText;
  const document = new DOMParser().parseFromString(declared, 'image/svg+xml');
  const error = document.querySelector('parsererror');
  if (error) console.warn(`[zoomdown] SVG not well formed; parts may be missing: ${(error.textContent ?? '').trim().split('\n')[0]}`);
  const root = document.querySelector('svg');
  if (!root) throw new Error('No <svg> element found');
  const viewBox = (root.getAttribute('viewBox') ?? '').split(/[\s,]+/).filter(Boolean).map(Number);
  const widthAttr = parseFloat(root.getAttribute('width') ?? '');
  const heightAttr = parseFloat(root.getAttribute('height') ?? '');
  const hasViewBox = viewBox.length === 4 && viewBox.every(Number.isFinite) && viewBox[2] > 0 && viewBox[3] > 0;
  const box = hasViewBox
    ? { x: viewBox[0], y: viewBox[1], width: viewBox[2], height: viewBox[3] }
    : { x: 0, y: 0, width: Number.isFinite(widthAttr) ? widthAttr : 100, height: Number.isFinite(heightAttr) ? heightAttr : 100 };
  // Without a viewBox, width and height, the document says nothing of its frame: it is as large as what it draws.
  const bounded = hasViewBox || (Number.isFinite(widthAttr) && Number.isFinite(heightAttr) && widthAttr > 0 && heightAttr > 0);
  let scale: number;
  if (options.width !== undefined && options.height !== undefined) {
    scale = Math.min(options.width / box.width, options.height / box.height);
  } else if (options.width !== undefined) scale = options.width / box.width;
  else if (options.height !== undefined) scale = options.height / box.height;
  else scale = 2 / box.height;
  const defaultColor = options.defaultColor ?? '#000000';
  let sink: SvgSink = { shape: () => undefined };
  const rootStyle: Style = {
    fill: '#000000', fillOpacity: 1, fillPaint: null, fillRule: 'nonzero', stroke: null, strokeWidth: 1, strokeOpacity: 1, dashes: null, dashOffset: 0, cap: 'butt', opacity: 1,
  };
  // The frame in world coordinates, centered on the origin, when what crosses it is cut.
  const frameWidth = box.width * scale;
  const frameHeight = box.height * scale;
  const frame = framed && bounded ? { minX: -frameWidth / 2, maxX: frameWidth / 2, minY: -frameHeight / 2, maxY: frameHeight / 2 } : null;
  let frameArea: Region | null = null;
  const frameRegion = (): Region => {
    if (!frame) throw new Error('no frame');
    frameArea ??= makeRegion([{ subpaths: [polylineSubpath([[frame.minX, frame.maxY], [frame.maxX, frame.maxY], [frame.maxX, frame.minY], [frame.minX, frame.minY], [frame.minX, frame.maxY]])], rule: 'nonzero' }]) as Region;
    return frameArea;
  };
  const skip = new Set(['defs', 'clippath', 'mask', 'symbol', 'marker', 'lineargradient', 'radialgradient', 'pattern', 'metadata', 'title', 'desc', 'style']);
  const toWorld = (m: Matrix, x: number, y: number): Vec => {
    const px = m[0] * x + m[2] * y + m[4];
    const py = m[1] * x + m[3] * y + m[5];
    return [(px - box.x - box.width / 2) * scale, -(py - box.y - box.height / 2) * scale];
  };
  /** The subpaths of a shape element in world coordinates, as cubic curves; null for anything else. */
  const worldSubpaths = (element: Element, matrix: Matrix): Subpath[] | null => {
    const d = shapePath(element);
    if (!d) return null;
    return parsePathData(d).filter((subpath) => subpath.length >= 2).map((subpath) => finer(subpath.map(([x, y]) => toWorld(matrix, x, y))));
  };
  /** Visit the shapes under `element`, with their matrices and styles, following `<use>`. */
  const walk = (element: Element, parentMatrix: Matrix, parentStyle: Style, depth: number, clips: readonly Region[], emit: (element: Element, subpaths: Subpath[], matrix: Matrix, style: Style, clips: readonly Region[]) => void): void => {
    const tag = element.tagName.toLowerCase();
    if (skip.has(tag) || depth > 64) return;
    const matrix = multiply(parentMatrix, parseTransform(element.getAttribute('transform')));
    const style = styleOf(element, parentStyle, defaultColor);
    // Under a mask that holds a picture (a PDF's stencil mask, say), the browser draws the element:
    // a picture's light cannot be read here as shapes.
    if (sink.image && emit === draw) {
      const corners = maskPictureCorners(element, matrix);
      if (corners && emitDrawn(element, corners)) return;
    }
    // A clip path or a mask of this element, in its own user space, applies to it and all it holds.
    const own = [...clips];
    for (const kind of ['clip-path', 'mask'] as const) {
      const region = regionOf(element, kind, matrix);
      if (region) own.push(region);
    }
    if (tag === 'use') {
      const href = element.getAttribute('href') ?? element.getAttribute('xlink:href') ?? '';
      const target = href.startsWith('#') ? document.getElementById(href.slice(1)) : null;
      if (!target) return;
      const offset: Matrix = [1, 0, 0, 1, parseFloat(element.getAttribute('x') ?? '0') || 0, parseFloat(element.getAttribute('y') ?? '0') || 0];
      walk(target, multiply(matrix, offset), style, depth + 1, own, emit);
      return;
    }
    if (sink.image && emit === draw) {
      // A picture: an <image>, or a rectangle filled with a pattern that shows one, stretched over it.
      const picture = tag === 'image' ? hrefOf(element) : tag === 'rect' ? patternPicture(element) : null;
      if (picture) {
        const attr = (name: string, fallback = '0') => parseFloat(element.getAttribute(name) || fallback) || 0;
        const fit = tag === 'image' ? aspectOf(element) : { stretch: false, x: 0.5, y: 0.5, slice: false };
        // Under a mask or a clip path, or cut to its box (slice), the browser draws it, as it would.
        if ((own.length || masked(element) || fit.slice) && emitDrawn(element, cornersOf(attr('x'), attr('y'), attr('width'), attr('height'), matrix))) return;
        emitImage(picture, attr('x'), attr('y'), attr('width'), attr('height'), matrix, style, fit);
        return;
      }
    }
    const subpaths = worldSubpaths(element, matrix);
    if (subpaths) {
      if (subpaths.length) emit(element, subpaths, matrix, style, own);
      return;
    }
    if (tag === 'text') console.warn('[zoomdown] SVG <text> elements are not supported; convert text to paths');
    for (const child of Array.from(element.children)) walk(child, matrix, style, depth + 1, own, emit);
  };
  /** The file an `<image>` or `<use>` names. */
  const hrefOf = (element: Element): string | null => element.getAttribute('href') ?? element.getAttribute('xlink:href');
  /** The picture a rectangle's pattern fill shows (Figma exports picture fills so), or null. */
  const patternPicture = (element: Element): string | null => {
    const id = declaredStyle(element, 'fill')?.match(/url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/)?.[1];
    const pattern = id ? document.getElementById(id) : null;
    if (!pattern || pattern.tagName.toLowerCase() !== 'pattern') return null;
    for (const child of Array.from(pattern.children)) {
      const tag = child.tagName.toLowerCase();
      const target = tag === 'image' ? child : tag === 'use' ? document.getElementById((hrefOf(child) ?? '').replace(/^#/, '')) : null;
      if (target && target.tagName.toLowerCase() === 'image') return hrefOf(target);
    }
    return null;
  };
  /** The corners of the box `x`, `y`, `w` × `h` under `matrix`, in the document's units; none for an empty box. */
  const cornersOf = (x: number, y: number, w: number, h: number, matrix: Matrix): Vec[] => {
    if (!(w > 0 && h > 0)) return [];
    return [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([u, v]) => [matrix[0] * u + matrix[2] * v + matrix[4], matrix[1] * u + matrix[3] * v + matrix[5]]);
  };
  /**
   * The corners of the pictures in the mask of an element (under `matrix`, its user space), in the
   * document's units, which bound what the mask lets through; null when its mask holds no picture.
   * A mask measured by the element's box shows anywhere in the frame.
   */
  const maskPictureCorners = (element: Element, matrix: Matrix): Vec[] | null => {
    const id = declaredStyle(element, 'mask')?.match(/url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/)?.[1];
    const source = id ? document.getElementById(id) : null;
    if (!source || source.tagName.toLowerCase() !== 'mask') return null;
    const pictures = Array.from(source.querySelectorAll('image'));
    if (!pictures.length) return null;
    if ((source.getAttribute('maskContentUnits') ?? 'userSpaceOnUse') !== 'userSpaceOnUse') return cornersOf(box.x, box.y, box.width, box.height, IDENTITY);
    return pictures.flatMap((picture) => {
      const to = transformBetween(source, picture);
      const attr = (name: string) => parseFloat(picture.getAttribute(name) || '0') || 0;
      const [x, y, w, h] = [attr('x'), attr('y'), attr('width'), attr('height')];
      if (!(w > 0 && h > 0)) return [];
      return [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([u, v]) => {
        const [mx, my] = to(u, v);
        return [matrix[0] * mx + matrix[2] * my + matrix[4], matrix[1] * mx + matrix[3] * my + matrix[5]] as Vec;
      });
    });
  };
  /** Whether a mask or a clip path applies to an element, its own or one of the elements that hold it. */
  const masked = (element: Element): boolean => {
    for (let node: Element | null = element; node && node !== root; node = node.parentElement) {
      for (const kind of ['mask', 'clip-path']) {
        const value = declaredStyle(node, kind);
        if (value && value.trim() !== 'none') return true;
      }
    }
    return false;
  };
  /**
   * Report an element as the browser draws it, with the masks and clip paths over it: the document
   * cut down to the element, the elements that hold it and its definitions, shown over the box of
   * `corners` (points in the document's units, within the frame). False when the element is not
   * drawn where it stands (inside a definition, reached by a `<use>`).
   */
  const emitDrawn = (element: Element, corners: Vec[]): boolean => {
    const holders: Element[] = [];
    let node: Element | null = element.parentElement;
    for (; node && node !== root; node = node.parentElement) {
      if (skip.has(node.tagName.toLowerCase())) return false;
      holders.push(node);
    }
    if (node !== root) return false;
    if (!corners.length) return true;
    let minX = Math.min(...corners.map((c) => c[0]));
    let maxX = Math.max(...corners.map((c) => c[0]));
    let minY = Math.min(...corners.map((c) => c[1]));
    let maxY = Math.max(...corners.map((c) => c[1]));
    if (!(maxX > minX && maxY > minY)) return true;
    if (frame) {
      [minX, maxX, minY, maxY] = [Math.max(minX, box.x), Math.min(maxX, box.x + box.width), Math.max(minY, box.y), Math.min(maxY, box.y + box.height)];
      if (!(maxX > minX && maxY > minY)) return true;
    }
    const serializer = new XMLSerializer();
    let held: Node = element.cloneNode(true);
    for (const holder of holders) {
      const shell = holder.cloneNode(false);
      shell.appendChild(held);
      held = shell;
    }
    // The definitions: what the root holds that draws nothing, and whatever else is named from them.
    const definitions = Array.from(root.children).filter((child) => skip.has(child.tagName.toLowerCase()));
    const inside = (target: Element) => definitions.some((definition) => definition.contains(target)) || target.contains(element) || element.contains(target);
    const extra: Element[] = [];
    const pending = [element, ...holders, ...definitions];
    const seen = new Set<string>();
    while (pending.length) {
      for (const id of referencedIds(pending.pop() as Element)) {
        if (seen.has(id)) continue;
        seen.add(id);
        const target = document.getElementById(id);
        if (target && !inside(target)) {
          extra.push(target);
          pending.push(target);
        }
      }
    }
    // The root's own presentation attributes, on a group around the picture.
    const own = Array.from(root.attributes).filter((attribute) => !/^(width|height|viewBox|x|y|preserveAspectRatio|version|xmlns(:.*)?)$/.test(attribute.name));
    const open = own.map((attribute) => ` ${attribute.name}="${attribute.value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('');
    const body = `${definitions.map((definition) => serializer.serializeToString(definition)).join('')}${extra.length ? `<defs>${extra.map((target) => serializer.serializeToString(target)).join('')}</defs>` : ''}<g${open}>${serializer.serializeToString(held)}</g>`;
    (sink.image as (image: SvgImage) => void)({
      href: '',
      center: toWorld(IDENTITY, (minX + maxX) / 2, (minY + maxY) / 2),
      width: (maxX - minX) * scale,
      height: (maxY - minY) * scale,
      angle: 0,
      mirrored: false,
      // The browser applies the opacity of the element and its holders.
      opacity: 1,
      fit: { stretch: true, x: 0.5, y: 0.5 },
      axes: [[1, 0], [0, -1]],
      drawn: { body, viewBox: [minX, minY, maxX - minX, maxY - minY] },
    });
    return true;
  };
  /** Report the picture `href` covering the box at `x`, `y` of size `w` × `h` under `matrix`, filling it as `fit` says. */
  const emitImage = (href: string, x: number, y: number, w: number, h: number, matrix: Matrix, style: Style, fit: SvgImage['fit']): void => {
    if (!(w > 0 && h > 0)) return;
    const origin = toWorld(matrix, x, y);
    const right = toWorld(matrix, x + w, y);
    const down = toWorld(matrix, x, y + h);
    const across: Vec = [right[0] - origin[0], right[1] - origin[1]];
    const along: Vec = [down[0] - origin[0], down[1] - origin[1]];
    // Unmirrored, the picture's top edge runs to the right of its left edge, which runs down.
    const mirrored = across[0] * along[1] - across[1] * along[0] > 0;
    const angle = Math.atan2(across[1], across[0]) - (mirrored ? Math.PI : 0);
    const center = toWorld(matrix, x + w / 2, y + h / 2);
    // A picture wholly beyond the frame is not shown; one across it is shown whole.
    const reach = (Math.hypot(across[0], across[1]) + Math.hypot(along[0], along[1])) / 2;
    if (frame && (center[0] - reach > frame.maxX || center[0] + reach < frame.minX || center[1] - reach > frame.maxY || center[1] + reach < frame.minY)) return;
    const [width, height] = [Math.hypot(across[0], across[1]), Math.hypot(along[0], along[1])];
    (sink.image as (image: SvgImage) => void)({
      href,
      center,
      width,
      height,
      angle,
      mirrored,
      opacity: style.opacity,
      fit: { stretch: fit.stretch, x: fit.x, y: fit.y },
      axes: [[across[0] / width, across[1] / width], [along[0] / height, along[1] / height]],
    });
  };
  const regions = new Map<string, Region | null>();
  /** The region of the clip path or mask an element names, in the user space of `matrix`; null without one, or one that cannot be applied. */
  const regionOf = (element: Element, kind: 'clip-path' | 'mask', matrix: Matrix): Region | null => {
    const value = declaredStyle(element, kind);
    const id = value?.match(/url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/)?.[1];
    if (!id) return null;
    const key = `${kind}#${id}#${matrix.join(',')}`;
    if (regions.has(key)) return regions.get(key) as Region | null;
    const source = document.getElementById(id);
    let region: Region | null = null;
    const expected = kind === 'mask' ? 'mask' : 'clippath';
    if (!source || source.tagName.toLowerCase() !== expected) console.warn(`[zoomdown] SVG ${kind} #${id} not found; drawn in full`);
    else if ((source.getAttribute(kind === 'mask' ? 'maskContentUnits' : 'clipPathUnits') ?? 'userSpaceOnUse') !== 'userSpaceOnUse') {
      console.warn(`[zoomdown] SVG ${kind} #${id} in objectBoundingBox units is not supported; drawn in full`);
    } else {
      // A mask lets through its light (or, with mask-type alpha, its opaque) shapes, less its dark ones; a clip path all its shapes.
      const alpha = kind === 'mask' && (declaredStyle(source, 'mask-type') ?? '').trim() === 'alpha';
      const shows: Array<{ subpaths: Subpath[]; rule: 'nonzero' | 'evenodd' }> = [];
      const hides: typeof shows = [];
      const contentMatrix = kind === 'mask' ? matrix : multiply(matrix, parseTransform(source.getAttribute('transform')));
      const sourceStyle = styleOf(source, styleOf(root, rootStyle, defaultColor), defaultColor);
      for (const child of Array.from(source.children)) {
        walk(child, contentMatrix, sourceStyle, 1, [], (shape, subpaths, _matrix, style) => {
          const rule = (declaredStyle(shape, kind === 'mask' ? 'fill-rule' : 'clip-rule') ?? '').trim() === 'evenodd' ? 'evenodd' : 'nonzero';
          const closed = subpaths.map((subpath) => close(subpath));
          if (kind === 'clip-path') shows.push({ subpaths: closed, rule });
          else if (style.fill) {
            const coverage = style.fillOpacity * style.opacity * (alpha ? 1 : luminance(style.fill));
            (coverage >= 0.5 ? shows : hides).push({ subpaths: closed, rule });
          }
        });
      }
      region = makeRegion(shows, hides);
      // A mask or a clip path with nothing in it hides everything.
      if (!region) region = { shows: [], hides: [], box: { minX: 0, minY: 0, maxX: -1, maxY: -1 } };
    }
    regions.set(key, region);
    return region;
  };
  /** A shape as the engine draws it, from world subpaths; `subpaths` already cut by its clips. */
  const shapeMobject = (subpaths: Subpath[]): VMobject => {
    const vmob = new VMobject();
    vmob.setPoints(subpaths.flatMap((subpath) => subpath.map(([x, y]) => [x, y, 0])));
    if (subpaths.length > 1) vmob.setBaseSubpathLengths(subpaths.map((subpath) => subpath.length));
    return vmob;
  };
  const styled = (vmob: VMobject, style: Style, stroke: number, fill: boolean): VMobject => {
    // A shape without a stroke keeps its opacity: the stroke opacity is the mobject's own
    // opacity in the engine, and zeroing it would hide the fill as well; a zero width is enough.
    vmob.setStyle({
      strokeColor: style.stroke ?? style.fill ?? defaultColor,
      strokeWidth: style.stroke ? stroke * 100 : 0,
      strokeOpacity: style.opacity * (style.stroke ? style.strokeOpacity : 1),
    });
    // The stroke color assignment above also resets the fill color, so the fill comes last.
    vmob.setFill(style.fill ?? defaultColor, fill && style.fill ? style.fillOpacity * style.opacity : 0);
    return vmob;
  };
  /** Shapes of one style gathered while a pattern's tiles are drawn, to be drawn as one shape each. */
  let gathered: Map<string, { subpaths: Subpath[]; style: Style; stroke: number; fill: boolean }> | null = null;
  const emit = (subpaths: Subpath[], style: Style, stroke: number, fill: boolean): void => {
    if (!subpaths.length) return;
    if (gathered) {
      const key = styleKey(style, stroke, fill);
      const entry = gathered.get(key);
      if (entry) entry.subpaths.push(...subpaths);
      else gathered.set(key, { subpaths: [...subpaths], style, stroke, fill });
      return;
    }
    sink.shape(styled(shapeMobject(subpaths), style, stroke, fill));
  };
  /** The fill of a stroke drawn as its outline: the stroke's color and opacity. */
  const outlineStyle = (style: Style): Style => ({ ...style, stroke: null, fill: style.stroke, fillOpacity: style.strokeOpacity });
  /**
   * A shape filled with a pattern: the pattern's tiles over the shape, cut to it, drawn as one shape
   * per style. False when the fill names no pattern this can draw (it is then filled flat).
   */
  const patternFill = (element: Element, subpaths: Subpath[], matrix: Matrix, style: Style, clips: readonly Region[]): boolean => {
    const pattern = document.getElementById(style.fillPaint ?? '');
    if (!pattern || pattern.tagName.toLowerCase() !== 'pattern' || gathered) return false;
    // A pattern may take its tiles' content from another one it names.
    let content: Element = pattern;
    for (let depth = 0; depth < 8 && !content.children.length; depth++) {
      const next = document.getElementById((hrefOf(content) ?? '').replace(/^#/, ''));
      if (!next || next.tagName.toLowerCase() !== 'pattern') break;
      content = next;
    }
    if (!content.children.length) return true;
    // The shape's box in its own user space, which patterns in objectBoundingBox units measure by.
    const d = shapePath(element);
    const own = d ? parsePathData(d).flat() : [];
    if (!own.length) return false;
    const bx = Math.min(...own.map((p) => p[0]));
    const by = Math.min(...own.map((p) => p[1]));
    const bw = Math.max(...own.map((p) => p[0])) - bx;
    const bh = Math.max(...own.map((p) => p[1])) - by;
    const attr = (name: string) => {
      const value = pattern.getAttribute(name) ?? '0';
      return value.trim().endsWith('%') ? parseFloat(value) / 100 : parseFloat(value) || 0;
    };
    let [px, py, pw, ph] = [attr('x'), attr('y'), attr('width'), attr('height')];
    if ((pattern.getAttribute('patternUnits') ?? 'objectBoundingBox') === 'objectBoundingBox') [px, py, pw, ph] = [bx + px * bw, by + py * bh, pw * bw, ph * bh];
    if (!(pw > 0 && ph > 0)) return true;
    const transform = parseTransform(pattern.getAttribute('patternTransform'));
    const inverse = invert(transform);
    if (!inverse) return true;
    // The tiles that cover the shape's box, counted in the pattern's own space.
    const corners = [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]].map(([x, y]) => [inverse[0] * x + inverse[2] * y + inverse[4], inverse[1] * x + inverse[3] * y + inverse[5]]);
    const i0 = Math.floor((Math.min(...corners.map((c) => c[0])) - px) / pw);
    const i1 = Math.ceil((Math.max(...corners.map((c) => c[0])) - px) / pw);
    const j0 = Math.floor((Math.min(...corners.map((c) => c[1])) - py) / ph);
    const j1 = Math.ceil((Math.max(...corners.map((c) => c[1])) - py) / ph);
    const patternStyle = styleOf(pattern, styleOf(root, rootStyle, defaultColor), defaultColor);
    if ((i1 - i0) * (j1 - j0) > MOST_TILES) {
      console.warn(`[zoomdown] SVG pattern #${pattern.id} needs too many tiles; filled flat`);
      return false;
    }
    let units: Matrix = IDENTITY;
    if ((pattern.getAttribute('patternContentUnits') ?? 'userSpaceOnUse') === 'objectBoundingBox') units = [bw, 0, 0, bh, 0, 0];
    const viewBox = (pattern.getAttribute('viewBox') ?? '').split(/[\s,]+/).filter(Boolean).map(Number);
    if (viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0) units = [pw / viewBox[2], 0, 0, ph / viewBox[3], -viewBox[0] * (pw / viewBox[2]), -viewBox[1] * (ph / viewBox[3])];
    const shape = makeRegion([{ subpaths: subpaths.map((subpath) => close(subpath)), rule: style.fillRule }]);
    if (!shape) return true;
    const within = [...clips, shape];
    const tileStyle = { ...patternStyle, opacity: patternStyle.opacity * style.opacity * style.fillOpacity };
    gathered = new Map();
    try {
      for (let i = i0; i < i1; i++) {
        for (let j = j0; j < j1; j++) {
          const tile = multiply(multiply(multiply(matrix, transform), [1, 0, 0, 1, px + i * pw, py + j * ph]), units);
          for (const child of Array.from(content.children)) walk(child, tile, tileStyle, 1, within, draw);
        }
      }
      for (const entry of gathered.values()) sink.shape(styled(shapeMobject(entry.subpaths), entry.style, entry.stroke, entry.fill));
    } finally {
      gathered = null;
    }
    return true;
  };
  const draw = (element: Element, subpaths: Subpath[], matrix: Matrix, style: Style, clips: readonly Region[]): void => {
    const unit = Math.sqrt(Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2])) * scale;
    const strokeWorld = style.stroke ? style.strokeWidth * unit : 0;
    // The frame: what lies beyond it is left out, what crosses it is cut to it.
    if (frame) {
      let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const subpath of subpaths) {
        for (const [x, y] of subpath) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
      const reach = strokeWorld / 2;
      if (minX - reach > frame.maxX || maxX + reach < frame.minX || minY - reach > frame.maxY || maxY + reach < frame.minY) return;
      if (minX - reach < frame.minX || maxX + reach > frame.maxX || minY - reach < frame.minY || maxY + reach > frame.maxY) clips = [...clips, frameRegion()];
    }
    // A pattern fills the shape with its tiles; the shape keeps its stroke.
    if (style.fillPaint && style.fill && style.fillOpacity * style.opacity > 0 && patternFill(element, subpaths, matrix, style, clips)) style = { ...style, fill: null };
    const filled = !!style.fill && style.fillOpacity * style.opacity > 0;
    // A dashed stroke is drawn as its dashes, and a stroke in a pattern's tile as its outline: each
    // as filled outlines, all of them one shape, which the engine draws faster than many strokes.
    const lines = strokeWorld > 0 && style.dashes ? dashesOf(subpaths, style.dashes.map((length) => length * unit), style.dashOffset * unit) : subpaths;
    const outlined = lines !== subpaths || gathered !== null;
    // An open line with butt ends stops short by half its width, where the engine's round end then ends.
    const trimmed = strokeWorld > 0 && !outlined && style.cap === 'butt' && subpaths.some((subpath) => !isClosed(subpath));
    const engineLine = (line: Subpath): Subpath => (trimmed && !isClosed(line) ? trimEnds(line, strokeWorld / 2) : line);
    if (!clips.length) {
      if (!outlined && !trimmed) {
        emit(subpaths, style, strokeWorld, true);
        return;
      }
      // Drawn apart from its stroke, a fill that encloses nothing (a straight line's) is left out.
      if (filled && encloses(subpaths)) emit(subpaths, { ...style, stroke: null }, 0, true);
      if (strokeWorld <= 0) return;
      if (outlined) emit(polygonSubpaths(lines.flatMap((line) => strokeOutline(line, strokeWorld / 2, style.cap))), outlineStyle(style), 0, true);
      else emit(lines.map(engineLine), style, strokeWorld, false);
      return;
    }
    const inside = (p: Vec) => clips.every((region) => regionContains(region, p));
    // The fill: whole, gone, or cut to the regions.
    const placement = filled && encloses(subpaths) ? fillPlacement(subpaths, inside, clips) : 'outside';
    // The stroke: one along a region's border keeps the half on the visible side; one clear of
    // every border stays whole or goes; one nearer a border than half its width is filled as its
    // outline cut to the regions.
    const whole: Subpath[] = [];
    const outlines: Subpath[] = [];
    let strokeWidth = strokeWorld;
    let strokeIntact = strokeWorld <= 0;
    if (strokeWorld > 0) {
      const border = outlined ? undefined : clips.find((region) => alongBorder(subpaths, region, Math.max(strokeWorld * 0.1, 1e-9)));
      let strokes = lines;
      let cutBy = clips;
      if (border) {
        strokes = subpaths.map((subpath) => offsetSubpath(subpath, (visibleSide(subpath, border, strokeWorld / 4) * strokeWorld) / 4));
        strokeWidth = strokeWorld / 2;
        cutBy = clips.filter((region) => region !== border);
      }
      for (const line of strokes) {
        const where = cutBy.length ? strokePlacement(line, strokeWidth / 2, cutBy) : 'inside';
        if (where === 'outside') continue;
        if (where === 'inside' && !outlined) whole.push(border ? line : engineLine(line));
        else {
          const outline = strokeOutline(line, strokeWidth / 2, style.cap);
          outlines.push(...(where === 'inside' ? polygonSubpaths(outline) : intersectPolygons(outline, cutBy, true)));
        }
      }
      strokeIntact = !border && !outlined && !trimmed && whole.length === lines.length;
    }
    if (placement === 'inside' && strokeIntact) {
      emit(subpaths, style, strokeWorld, true);
      return;
    }
    if (placement !== 'outside') emit(placement === 'inside' ? subpaths : intersectFill(subpaths, clips, style.fillRule), { ...style, stroke: null }, 0, true);
    emit(whole, style, strokeWidth, false);
    // The cut outline of a stroke, filled in the stroke's color and opacity.
    emit(outlines, outlineStyle(style), 0, true);
  };
  // Presentation attributes on the <svg> element itself (a stroke, a fill, an opacity) are inherited like a group's.
  const inherited = styleOf(root, rootStyle, defaultColor);
  return {
    root,
    box,
    scale,
    toWorld,
    /** Whether the document gives its frame: a viewBox, or a width and a height. */
    bounded,
    /**
     * The picture's frame as a shape the engine draws and measures but no one sees, so that the
     * picture is placed and sized by its frame; null without a frame, or when what it draws
     * already reaches every side of it (`ink`, its box in world coordinates).
     */
    frameMobject(ink: { minX: number; minY: number; maxX: number; maxY: number } | null): VMobject | null {
      if (!frame) return null;
      const tolerance = 1e-6 * Math.max(frameWidth, frameHeight);
      if (ink && ink.minX <= frame.minX + tolerance && ink.maxX >= frame.maxX - tolerance && ink.minY <= frame.minY + tolerance && ink.maxY >= frame.maxY - tolerance) return null;
      const vmob = new VMobject();
      vmob.setPointsAsCorners([[frame.minX, frame.maxY, 0], [frame.maxX, frame.maxY, 0], [frame.maxX, frame.minY, 0], [frame.minX, frame.minY, 0], [frame.minX, frame.maxY, 0]]);
      vmob.setStyle({ strokeWidth: 0 });
      vmob.setFill('#000000', FRAME_OPACITY);
      SVG_FRAMES.add(vmob);
      return vmob;
    },
    /** The style an element passes on to its children, from the root down. */
    styleOf: (element: Element, parent: Style) => styleOf(element, parent, defaultColor),
    inherited,
    /** Convert `element` under `matrix` and `style` into `into`. */
    convert(element: Element, matrix: Matrix, style: Style, into: SvgSink): void {
      sink = into;
      try {
        walk(element, matrix, style, 0, [], draw);
      } finally {
        sink = { shape: () => undefined };
      }
    },
  };
}

/**
 * What an SVG document draws, in document order: its shapes, and the pictures it places; with
 * the shape of its frame, when it has one (see `svgToMobject`).
 */
function svgItems(svgText: string, options: SvgImportOptions): { items: Array<VMobject | SvgImage>; frame: VMobject | null; bounded: boolean } {
  const importer = svgImporter(svgText, options, true);
  const items: Array<VMobject | SvgImage> = [];
  const into: SvgSink = { shape: (vmob) => items.push(vmob), image: (image) => items.push(image) };
  for (const child of Array.from(importer.root.children)) importer.convert(child, IDENTITY, importer.inherited, into);
  // The box of what it draws, to tell whether its frame needs a shape of its own.
  let ink: { minX: number; minY: number; maxX: number; maxY: number } | null = null;
  for (const item of items) {
    // A picture under a mask may show nothing and be left out, and one fitted inside its box may not
    // fill it: neither stands for the frame.
    if (!(item instanceof VMobject) && (item.drawn || !item.fit.stretch)) continue;
    const points = item instanceof VMobject ? item.getAllPoints() : [[item.center[0] - item.width / 2, item.center[1] - item.height / 2], [item.center[0] + item.width / 2, item.center[1] + item.height / 2]];
    for (const [x, y] of points) {
      ink ??= { minX: x, minY: y, maxX: x, maxY: y };
      ink = { minX: Math.min(ink.minX, x), minY: Math.min(ink.minY, y), maxX: Math.max(ink.maxX, x), maxY: Math.max(ink.maxY, y) };
    }
  }
  return { items, frame: importer.frameMobject(ink), bounded: importer.bounded };
}

/**
 * Convert SVG text into a group of vector mobjects. The picture is its frame, the `viewBox` (or
 * `width` and `height`), as a browser shows it: centered on the origin, placed and measured by the
 * frame; what crosses the frame is cut to it, and what lies beyond it left out. A document without
 * a frame is centered on what it draws. Pictures it places (`<image>`) are left out here;
 * `loadSvgMobject` draws them.
 */
export function svgToMobject(svgText: string, options: SvgImportOptions = {}): VGroup {
  const { items, frame, bounded } = svgItems(svgText, options);
  return framedGroup(bounded, frame, items.filter((item): item is VMobject => item instanceof VMobject));
}

/** The group of a document's members, centered by its frame when it has one, else by what it draws. */
function framedGroup(bounded: boolean, frame: VMobject | null, members: Mobject[]): VGroup {
  const group = new VGroup();
  if (frame) group.add(frame);
  for (const member of members) group.add(member);
  if (!bounded && !group.isEmpty()) group.moveTo([0, 0, 0]);
  return group;
}

/**
 * The markup of a picture the browser draws, with the files it names read in as `data:` URLs: a
 * browser shows an SVG as an image only with what it holds.
 */
async function inlined(body: string, base: string): Promise<string> {
  const named = new Set([...body.matchAll(/\bhref="([^"#][^"]*)"/g)].map((match) => match[1]).filter((href) => !href.startsWith('data:')));
  for (const href of named) {
    try {
      const response = await fetch(new URL(href.replace(/&amp;/g, '&'), base).href);
      if (!response.ok) continue;
      const blob = await response.blob();
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
      body = body.split(`href="${href}"`).join(`href="${data}"`);
    } catch {
      /* left as written: the browser shows nothing there */
    }
  }
  return body;
}

/** Whether markup a browser draws shows anything over `viewBox`: drawn small, some pixel not transparent. */
async function showsAnything(body: string, viewBox: [number, number, number, number]): Promise<boolean> {
  const side = 32;
  const [width, height] = viewBox[2] >= viewBox[3] ? [side, Math.max(1, Math.round((side * viewBox[3]) / viewBox[2]))] : [Math.max(1, Math.round((side * viewBox[2]) / viewBox[3])), side];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="${viewBox.join(' ')}" preserveAspectRatio="none">${body}</svg>`;
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [width, height];
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return true;
    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height).data;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) return true;
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A picture an SVG places, as a raster image where the document puts it; null, with a warning, when it cannot be read. */
async function svgPicture(image: SvgImage, base: string): Promise<Mobject | null> {
  if (image.drawn) {
    // Under a mask or a clip path: drawn by the browser, or left out when it shows nothing at all
    // (a picture a mask hides, as PDF exports often hold).
    try {
      const body = await inlined(image.drawn.body, base);
      if (!(await showsAnything(body, image.drawn.viewBox))) return null;
      const picture = new SvgPicture(body, image.drawn.viewBox, { width: image.width, height: image.height });
      picture.moveTo([image.center[0], image.center[1], 0]);
      return picture;
    } catch (error) {
      console.warn(`[zoomdown] a masked picture in an SVG could not be shown (${(error as Error).message})`);
      return null;
    }
  }
  let url = image.href;
  try {
    url = new URL(image.href, base).href;
  } catch {
    /* a data: URL, or a document read from one: the address as written */
  }
  try {
    const source = await RasterSource.load(url);
    // Stretched over its box, or fitted inside it at its alignment.
    let [width, height] = [image.width, image.height];
    if (!image.fit.stretch) {
      const ratio = Math.min(image.width / source.width, image.height / source.height);
      [width, height] = [source.width * ratio, source.height * ratio];
    }
    const picture = new RasterImage(source, { width, height, stretch: true });
    await picture.waitForLoad();
    if (image.mirrored) picture.flip([1, 0, 0]);
    if (image.angle) picture.rotate(image.angle);
    const [dx, dy] = [(image.width - width) * (image.fit.x - 0.5), (image.height - height) * (image.fit.y - 0.5)];
    const [right, down] = image.axes;
    picture.moveTo([image.center[0] + dx * right[0] + dy * down[0], image.center[1] + dx * right[1] + dy * down[1], 0]);
    if (image.opacity < 1) picture.opacity = image.opacity;
    return picture;
  } catch (error) {
    console.warn(`[zoomdown] a picture in an SVG could not be shown (${(error as Error).message})`);
    return null;
  }
}

/** One part of a drawing: an element of its top group, and what it draws in document order. */
export interface SvgPart {
  id: string;
  element: Element;
  items: Array<VMobject | SvgImage>;
}

/**
 * An SVG drawing taken apart, with every part where the drawing puts it: the world origin is the
 * center of its frame (the `viewBox`), `width` (or `height`) its world size. The parts are the
 * children of the root's first `<g>`, the frame group of a Figma export, or of the root without
 * one; `skip` leaves elements out before they are converted. Pictures come back as `SvgImage`s
 * for the caller to load.
 */
export interface SvgDrawing {
  /** The frame in the drawing's own units. */
  frame: { x: number; y: number; width: number; height: number };
  /** The element whose children are the parts. */
  container: Element;
  parts: SvgPart[];
  /** World coordinates of a point given in the container's units. */
  toWorld(x: number, y: number): Vec;
  /** World coordinates of a point given in the units of `element`'s content (its own transform and its ancestors' applied). */
  toWorldIn(element: Element, x: number, y: number): Vec;
}

/** The transform from the content of `element` to the content of its ancestor `ancestor`: the transforms in between, `element`'s included. */
export function transformBetween(ancestor: Element, element: Element): (x: number, y: number) => Vec {
  const chain: Element[] = [];
  for (let node: Element | null = element; node && node !== ancestor; node = node.parentElement) chain.unshift(node);
  const m = chain.reduce<Matrix>((matrix, node) => multiply(matrix, parseTransform(node.getAttribute('transform'))), IDENTITY);
  return (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

export function svgDrawing(svgText: string, options: SvgImportOptions & { skip?: (element: Element) => boolean } = {}): SvgDrawing {
  const importer = svgImporter(svgText, options);
  const root = importer.root;
  const container = Array.from(root.children).find((child) => child.tagName.toLowerCase() === 'g') ?? root;
  // The frame group's transform and style reach its parts; its clip, the slide's edge, does not.
  const matrix = container === root ? IDENTITY : parseTransform(container.getAttribute('transform'));
  const style = container === root ? importer.inherited : importer.styleOf(container, importer.inherited);
  const parts: SvgPart[] = [];
  for (const element of Array.from(container.children)) {
    if (options.skip?.(element)) continue;
    const items: SvgPart['items'] = [];
    importer.convert(element, matrix, style, { shape: (vmob) => items.push(vmob), image: (image) => items.push(image) });
    parts.push({ id: element.id, element, items });
  }
  const toWorldIn = (element: Element, x: number, y: number): Vec => {
    const [px, py] = transformBetween(root, element)(x, y);
    return importer.toWorld(IDENTITY, px, py);
  };
  return { frame: importer.box, container, parts, toWorld: (x, y) => importer.toWorld(matrix, x, y), toWorldIn };
}

/** A property of an element, from its style attribute or its own attribute. */
function declaredStyle(element: Element, name: string): string | null {
  const inline = element.getAttribute('style');
  if (inline) {
    for (const declaration of inline.split(';')) {
      const index = declaration.indexOf(':');
      if (index > 0 && declaration.slice(0, index).trim() === name) return declaration.slice(index + 1).trim();
    }
  }
  return element.getAttribute(name);
}

/** The relative luminance of a `#rrggbb` color, from 0 (black) to 1 (white), as a luminance mask reads it. */
function luminance(color: string): number {
  const hex = color.replace('#', '');
  const channel = (i: number) => parseInt(hex.slice(i, i + 2), 16) / 255;
  return 0.2125 * channel(0) + 0.7154 * channel(2) + 0.0721 * channel(4);
}

/** A subpath closed back to its start, as a region's outline is. */
function close(subpath: Subpath): Subpath {
  const [first, last] = [subpath[0], subpath[subpath.length - 1]];
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-12) return subpath;
  return [...subpath, [last[0] + (first[0] - last[0]) / 3, last[1] + (first[1] - last[1]) / 3], [last[0] + (2 * (first[0] - last[0])) / 3, last[1] + (2 * (first[1] - last[1])) / 3], first];
}

/** Whether subpaths enclose any area, read from their points (control points included). */
function encloses(subpaths: readonly Subpath[]): boolean {
  let extent = 0;
  let area = 0;
  for (const subpath of subpaths) {
    for (let i = 0, j = subpath.length - 1; i < subpath.length; j = i++) {
      area += (subpath[j][0] - subpath[i][0]) * (subpath[j][1] + subpath[i][1]);
      extent = Math.max(extent, Math.abs(subpath[i][0] - subpath[0][0]), Math.abs(subpath[i][1] - subpath[0][1]));
    }
  }
  return Math.abs(area) > 1e-9 * extent * extent;
}

/** Whether a subpath ends where it starts. */
function isClosed(subpath: Subpath): boolean {
  const [first, last] = [subpath[0], subpath[subpath.length - 1]];
  return Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-9;
}

/** The length of a cubic curve, from its points at eight steps. */
function cubicLength(c: Cubic): number {
  let length = 0;
  let previous = c[0];
  for (let k = 1; k <= 8; k++) {
    const t = k / 8;
    const u = 1 - t;
    const point: Vec = [
      u * u * u * c[0][0] + 3 * u * u * t * c[1][0] + 3 * u * t * t * c[2][0] + t * t * t * c[3][0],
      u * u * u * c[0][1] + 3 * u * u * t * c[1][1] + 3 * u * t * t * c[2][1] + t * t * t * c[3][1],
    ];
    length += Math.hypot(point[0] - previous[0], point[1] - previous[1]);
    previous = point;
  }
  return length;
}

/** The cubic curves of a subpath less `cut` of its length at its start. */
function trimStart(cubics: Cubic[], cut: number): Cubic[] {
  let left = cut;
  for (let i = 0; i < cubics.length; i++) {
    const length = cubicLength(cubics[i]);
    if (length > left) return [splitCubic(cubics[i], left / length)[1], ...cubics.slice(i + 1)];
    left -= length;
  }
  return [];
}

/** A curve run the other way. */
const reversed = (c: Cubic): Cubic => [c[3], c[2], c[1], c[0]];

/**
 * An open subpath shortened by `cut` at each end. The engine ends every stroke with a round cap
 * reaching half the stroke's width beyond its end; a butt end stops at it: shortened so, the
 * stroke reaches as far as the butt end does. A subpath too short for it is left as it is.
 */
function trimEnds(subpath: Subpath, cut: number): Subpath {
  const cubics = cubicsOf(subpath);
  if (!cubics.length || cubics.reduce((sum, c) => sum + cubicLength(c), 0) <= 2 * cut) return subpath;
  const front = trimStart(cubics, cut);
  const both = trimStart(front.reverse().map(reversed), cut).reverse().map(reversed);
  return both.length ? subpathOf(both) : subpath;
}

/** An open path along points, as straight cubic curves. */
function polylineSubpath(points: readonly Vec[]): Subpath {
  const subpath: Vec[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    subpath.push([a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3], [a[0] + (2 * (b[0] - a[0])) / 3, a[1] + (2 * (b[1] - a[1])) / 3], b);
  }
  return subpath;
}

/**
 * The dashes of a stroke along subpaths: `pattern` lengths in turn drawn and skipped, starting
 * `offset` into the pattern, each dash an open subpath. A dash of length zero is a point the
 * stroke's cap draws (a dot with round caps).
 */
function dashesOf(subpaths: readonly Subpath[], pattern: readonly number[], offset: number): Subpath[] {
  const period = pattern.reduce((sum, length) => sum + length, 0);
  if (!(period > 0)) return [...subpaths];
  const dashes: Subpath[] = [];
  for (const subpath of subpaths) {
    const points = flatten(subpath);
    let index = 0;
    let phase = ((offset % period) + period) % period;
    while (phase >= pattern[index]) {
      phase -= pattern[index];
      index = (index + 1) % pattern.length;
    }
    let left = pattern[index] - phase;
    let current: Vec[] | null = index % 2 === 0 ? [points[0]] : null;
    const finish = (dash: Vec[], direction: Vec) => {
      if (dash.length === 1) dash.push([dash[0][0] + direction[0] * 1e-6, dash[0][1] + direction[1] * 1e-6]);
      dashes.push(polylineSubpath(dash));
    };
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 1e-12) continue;
      const direction: Vec = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      let along = 0;
      while (length - along >= left) {
        along += left;
        const point: Vec = [a[0] + direction[0] * along, a[1] + direction[1] * along];
        if (current) {
          current.push(point);
          finish(current, direction);
          current = null;
        } else current = [point];
        index = (index + 1) % pattern.length;
        left = pattern[index];
        // A dash of length zero ends where it starts.
        if (current && left === 0) {
          finish(current, direction);
          current = null;
          index = (index + 1) % pattern.length;
          left = pattern[index];
        }
      }
      left -= length - along;
      if (current) current.push(b);
    }
    if (current && current.length >= 2) dashes.push(polylineSubpath(current));
  }
  return dashes;
}

/**
 * The world length a cubic curve may have before it is split: the engine draws each curve's
 * stroke through sixteen points, which shows as corners on a long one.
 */
const LONGEST_CURVE = 0.8;

/** A subpath whose long curved pieces are split into pieces no longer than `LONGEST_CURVE`; straight ones stay whole. */
function finer(subpath: Subpath): Subpath {
  let split = false;
  const out: Vec[] = [subpath[0]];
  for (const c of cubicsOf(subpath)) {
    const reach = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]) + Math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1]) + Math.hypot(c[3][0] - c[2][0], c[3][1] - c[2][1]);
    const [dx, dy] = [c[3][0] - c[0][0], c[3][1] - c[0][1]];
    const chord = Math.hypot(dx, dy);
    const off = (p: Vec) => (chord > 0 ? Math.abs((p[0] - c[0][0]) * dy - (p[1] - c[0][1]) * dx) / chord : Math.hypot(p[0] - c[0][0], p[1] - c[0][1]));
    const pieces = reach > LONGEST_CURVE && Math.max(off(c[1]), off(c[2])) > 1e-9 * (1 + reach) ? Math.ceil(reach / LONGEST_CURVE) : 1;
    let rest: Cubic = c;
    for (let k = pieces; k > 1; k--) {
      const [head, tail] = splitCubic(rest, 1 / k);
      out.push(head[1], head[2], head[3]);
      rest = tail;
      split = true;
    }
    out.push(rest[1], rest[2], rest[3]);
  }
  return split ? out : subpath;
}

/** The inverse of an affine matrix, or null when it has none. */
function invert(m: Matrix): Matrix | null {
  const det = m[0] * m[3] - m[1] * m[2];
  if (Math.abs(det) < 1e-12) return null;
  return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
}

/** Fetch an SVG file and convert it, as `svgToMobject` does, with the pictures it places, read relative to the file. */
export async function loadSvgMobject(url: string, options: SvgImportOptions = {}): Promise<VGroup> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Image not found: ${url} (${response.status})`);
  const text = await response.text();
  const { items, frame, bounded } = svgItems(text, options);
  const pictures = await Promise.all(items.map((item) => (item instanceof VMobject ? null : svgPicture(item, url))));
  const members = items.map((item, index) => (item instanceof VMobject ? item : pictures[index])).filter((member): member is Mobject => member !== null);
  return framedGroup(bounded, frame, members);
}
