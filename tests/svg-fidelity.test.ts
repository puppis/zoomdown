/** SVG pictures drawn as a browser draws them: frames, holes in clips, dashes, patterns, sizes, line ends. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { VMobject } from 'manim-web';
import { SVG_FRAMES, svgToMobject } from '../src/svg';
import { areaOf } from '../src/clip';
import { slide, element, installFakeCanvas } from './helpers/slides';

const svg = (viewBox: string, body: string, size = 'width="100" height="100"') => `<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="${viewBox}">${body}</svg>`;
/** The shapes a picture draws, its frame left out. */
const drawn = (group: VMobject) => (group.children as VMobject[]).filter((child) => !SVG_FRAMES.has(child));
const xs = (vmob: VMobject) => vmob.getPoints().map(([x]) => x);
const ys = (vmob: VMobject) => vmob.getPoints().map(([, y]) => y);
/** The subpaths of a shape, by their lengths in points. */
const pieces = (vmob: VMobject): number[][][] => {
  const points = vmob.getPoints();
  const lengths = (vmob as unknown as { _baseSubpathLengths?: number[] })._baseSubpathLengths ?? [points.length];
  const out: number[][][] = [];
  let at = 0;
  for (const length of lengths) {
    out.push(points.slice(at, at + length));
    at += length;
  }
  return out;
};

describe('an SVG picture', () => {
  beforeAll(() => installFakeCanvas());

  it('is its frame: placed and measured by its viewBox, what lies beyond it left out', () => {
    const group = svgToMobject(svg('0 0 100 100', '<rect x="10" y="10" width="80" height="80" fill="none" stroke="#000" stroke-width="2"/><rect x="150" y="150" width="80" height="80" fill="#c00"/>'), { width: 3 });
    expect(group.getWidth()).toBeCloseTo(3, 3);
    expect(group.getHeight()).toBeCloseTo(3, 3);
    expect(group.getCenter()[0]).toBeCloseTo(0, 6);
    // The red square beyond the frame is gone; the black one stays where the viewBox puts it.
    const shapes = drawn(group);
    expect(shapes).toHaveLength(1);
    expect(Math.min(...xs(shapes[0]))).toBeCloseTo(-1.2, 6);
    // Two pictures of one frame line up whatever they draw.
    const other = svgToMobject(svg('0 0 100 100', '<circle cx="80" cy="80" r="5"/>'), { width: 3 });
    expect(other.getWidth()).toBeCloseTo(3, 3);
    expect(other.getCenter()[0]).toBeCloseTo(0, 6);
  });

  it('cuts what crosses its frame, and needs no frame of its own where what it draws fills it', () => {
    const group = svgToMobject(svg('0 0 100 100', '<path d="M-300 -200H400V300H-300Z" fill="#ffffff"/><rect x="0" y="0" width="100" height="100" fill="none" stroke="none"/>'), { width: 2 });
    const [page] = drawn(group);
    expect(Math.min(...xs(page))).toBeCloseTo(-1, 6);
    expect(Math.max(...xs(page))).toBeCloseTo(1, 6);
    expect(group.children.some((child) => SVG_FRAMES.has(child))).toBe(false);
    expect(group.getWidth()).toBeCloseTo(2, 3);
  });

  it('is centered on what it draws when its document gives no frame', () => {
    const group = svgToMobject('<svg xmlns="http://www.w3.org/2000/svg"><rect x="200" y="200" width="50" height="50"/></svg>', { width: 1 });
    expect(group.children.some((child) => SVG_FRAMES.has(child))).toBe(false);
    expect(group.getCenter()[0]).toBeCloseTo(0, 6);
  });

  it('keeps the holes of a clip path, by even-odd and by nonzero with a ring turning the other way', () => {
    for (const hole of ['clip-rule="evenodd" d="M0 0H200V100H0Z M90 40H110V60H90Z"', 'd="M0 0H200V100H0Z M90 40V60H110V40Z"']) {
      const group = svgToMobject(svg('0 0 200 100', `<defs><clipPath id="c"><path ${hole}/></clipPath></defs><path d="M10 50H190" stroke="#000" stroke-width="4" fill="none" clip-path="url(#c)"/>`, 'width="200" height="100"'), { width: 8 });
      const parts = pieces(drawn(group)[0]);
      expect(parts).toHaveLength(2);
      // The two halves end on the hole's sides, x = 90 and 110 of 200, at 8 units wide.
      const ends = parts.map((part) => [Math.min(...part.map(([x]) => x)), Math.max(...part.map(([x]) => x))]).sort((a, b) => a[0] - b[0]);
      expect(ends[0][1]).toBeCloseTo(-0.4, 6);
      expect(ends[1][0]).toBeCloseTo(0.4, 6);
    }
  });

  it('reads the area of rings by their fill rule', () => {
    const square = (x0: number, y0: number, x1: number, y1: number, clockwise = false) => {
      const ring: Array<[number, number]> = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      return clockwise ? ring.reverse() : ring;
    };
    const size = (area: ReturnType<typeof areaOf>) => area.reduce((sum, polygon) => sum + polygon.reduce((inner, ring, k) => {
      let twice = 0;
      for (let i = 0; i < ring.length - 1; i++) twice += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
      return inner + (k === 0 ? 1 : -1) * Math.abs(twice / 2);
    }, 0), 0);
    // Two rings one in the other: a hole by even-odd, or by nonzero when they turn opposite ways.
    expect(size(areaOf([square(0, 0, 4, 4), square(1, 1, 3, 3)], 'evenodd'))).toBeCloseTo(12, 9);
    expect(size(areaOf([square(0, 0, 4, 4), square(1, 1, 3, 3, true)], 'nonzero'))).toBeCloseTo(12, 9);
    expect(size(areaOf([square(0, 0, 4, 4), square(1, 1, 3, 3)], 'nonzero'))).toBeCloseTo(16, 9);
    // Two rings apart, turning opposite ways, both cover.
    expect(size(areaOf([square(0, 0, 1, 1), square(2, 0, 3, 1, true)], 'nonzero'))).toBeCloseTo(2, 9);
  });

  it('draws dashes and dots, each one piece of a single shape', () => {
    const group = svgToMobject(svg('0 0 200 100', '<path d="M10 30H190" stroke="#000" stroke-width="3" fill="none" stroke-dasharray="1 6" stroke-linecap="round"/><path d="M10 70H190" stroke="#000" stroke-width="3" fill="none" stroke-dasharray="12 8"/>', 'width="200" height="100"'), { width: 8 });
    const [dots, dashes] = drawn(group);
    // 180 long: 26 dots 7 apart, and 9 dashes 20 apart; each a filled outline.
    expect(pieces(dots)).toHaveLength(26);
    expect(pieces(dashes)).toHaveLength(9);
    expect(dashes.strokeWidth).toBe(0);
    expect(dashes.fillOpacity).toBe(1);
    // A butt dash is 12 long, as written: 0.48 units at 8 wide.
    const first = pieces(dashes)[0].map(([x]) => x);
    expect(Math.max(...first) - Math.min(...first)).toBeCloseTo(0.48, 6);
  });

  it('fills a shape with its pattern, tiles cut to the shape, all of them one shape', () => {
    const group = svgToMobject(svg('0 0 200 100', '<defs><pattern id="h" patternUnits="userSpaceOnUse" width="6" height="6"><path d="M0 6L6 0" stroke="#000" stroke-width="0.8"/></pattern></defs><rect x="10" y="10" width="180" height="80" fill="url(#h)" stroke="#000"/>', 'width="200" height="100"'), { width: 8 });
    const shapes = drawn(group);
    // The hatching, then the rectangle's stroke; nothing filled flat.
    expect(shapes).toHaveLength(2);
    const [hatching, border] = shapes;
    expect(pieces(hatching).length).toBeGreaterThan(300);
    expect(Math.min(...xs(hatching))).toBeGreaterThanOrEqual(-3.6 - 1e-9);
    expect(Math.max(...xs(hatching))).toBeLessThanOrEqual(3.6 + 1e-9);
    expect(Math.min(...ys(hatching))).toBeGreaterThanOrEqual(-1.6 - 1e-9);
    expect(border.fillOpacity).toBe(0);
  });

  it('draws its strokes as wide at any size it is asked for, by width or by height', () => {
    const thin = svg('0 0 100 100', '<g transform="matrix(.1,0,0,.1,0,0)"><circle cx="500" cy="500" r="400" fill="none" stroke="#000" stroke-width="10"/></g>');
    const [byWidth] = drawn(svgToMobject(thin, { width: 3 }));
    const [byHeight] = drawn(svgToMobject(thin, { height: 3 }));
    expect(byHeight.strokeWidth).toBeCloseTo(byWidth.strokeWidth, 9);
  });

  it('ends a butt line where it ends, and leaves round and square ends, and closed lines, as they are', () => {
    const line = (cap: string) => drawn(svgToMobject(svg('0 0 200 100', `<path d="M10 50H190" stroke="#000" stroke-width="10" stroke-linecap="${cap}" fill="none"/>`, 'width="200" height="100"'), { width: 8 }))[0];
    const span = (vmob: VMobject) => Math.max(...xs(vmob)) - Math.min(...xs(vmob));
    // 180 long, 10 wide: the engine's round ends reach 5 beyond the points, so the points stop 5 short at each end.
    expect(span(line('butt'))).toBeCloseTo(((180 - 10) * 8) / 200, 6);
    expect(span(line('round'))).toBeCloseTo((180 * 8) / 200, 6);
    expect(span(line('square'))).toBeCloseTo((180 * 8) / 200, 6);
    const ring = drawn(svgToMobject(svg('0 0 200 100', '<path d="M10 10H190V90H10Z" stroke="#000" stroke-width="10" fill="none"/>', 'width="200" height="100"'), { width: 8 }))[0];
    expect(span(ring)).toBeCloseTo((180 * 8) / 200, 6);
  });

  it('splits a long curve, which the engine draws through a few points only', () => {
    const [arc] = drawn(svgToMobject(svg('0 0 100 100', '<path d="M5 50 C5 -10 95 -10 95 50" stroke="#000" fill="none"/>'), { width: 10 }));
    expect((arc.getPoints().length - 1) / 3).toBeGreaterThan(10);
    const [short] = drawn(svgToMobject(svg('0 0 100 100', '<path d="M5 50 C5 -10 95 -10 95 50" stroke="#000" fill="none"/>'), { width: 0.3 }));
    expect((short.getPoints().length - 1) / 3).toBe(1);
  });
});

describe('a shape that draws nothing', () => {
  beforeAll(() => installFakeCanvas());

  it('is as large as its points, so that its anchors are where they look', async () => {
    const built = await slide('', '[[circle: #a at=center:(3,3) radius=0.5 stroke-width=0 opacity=0]]\n\n[[circle: #b at=center:(6,3) radius=0.5 opacity=0]]');
    expect(element(built, 'a').getWidth()).toBeCloseTo(1, 6);
    expect(element(built, 'a').getBottom()[1]).toBeCloseTo(element(built, 'b').getBottom()[1], 6);
  });
});
