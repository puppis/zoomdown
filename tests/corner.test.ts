import { beforeAll, describe, expect, it } from 'vitest';
import type { Mobject } from 'manim-web';
import { designPoints } from '../src/guides';
import { migrateFiles, migrateMarkup } from '../src/markup/migrate';
import { textLines } from '../src/markup/text';
import { element, installFakeCanvas, slide } from './helpers/slides';

beforeAll(installFakeCanvas);

// Boxes on the canvas, which is manim-web's: centered, y upward. A 16 × 9 slide spans x from -8 to
// 8 and y from 4.5 (its top) to -4.5 there; its own coordinates run from (0,0) to (16,9).
const left = (obj: Mobject) => obj.getLeft()[0];
const right = (obj: Mobject) => obj.getRight()[0];
const top = (obj: Mobject) => obj.getTop()[1];
const bottom = (obj: Mobject) => obj.getBottom()[1];
const center = (obj: Mobject) => obj.getCenter().slice(0, 2);
const near = (actual: readonly number[], expected: readonly number[]) => expected.forEach((value, axis) => expect(actual[axis]).toBeCloseTo(value, 9));
const RECT = 'width=2 height=1';

describe('a slide\'s coordinates', () => {
  it('start at its top-left corner, y downward', async () => {
    const s = await slide('', `[[rectangle: #a x=0 y=0 ${RECT}]]\n\n[[rectangle: #b x=14 y=8 ${RECT}]]\n\n[[rectangle: #c at=(3,2) ${RECT}]]`);
    near([left(element(s, 'a')), top(element(s, 'a'))], [-8, 4.5]);
    near([right(element(s, 'b')), bottom(element(s, 'b'))], [8, -4.5]);
    near([left(element(s, 'c')), top(element(s, 'c'))], [-5, 2.5]);
  });

  it('are the slide\'s own, of any size', async () => {
    const s = await slide('width=20 height=10', `[[rectangle: #a x=19 y=0 width=1 height=1]]`);
    near([right(element(s, 'a')), top(element(s, 'a'))], [10, 5]);
  });

  it('go down with dy, and points with them', async () => {
    const s = await slide('', [
      `[[rectangle: #a x=1 y=1 dx=1 dy=2 ${RECT}]]`,
      '[[polyline: #p points="(0,0) (2,1)"]]',
      '[[arrow: (0,9) -> (16,9), #ar]]',
      '[[line: (0,0) -> (16,0), #l, via="(8,2) ++(1,1)"]]',
    ].join('\n\n'));
    near([left(element(s, 'a')), top(element(s, 'a'))], [-6, 1.5]);
    near([left(element(s, 'p')), top(element(s, 'p')), bottom(element(s, 'p'))], [-8, 4.5, 3.5]);
    expect(bottom(element(s, 'ar'))).toBeLessThan(-4.3);
    expect(bottom(element(s, 'l'))).toBeLessThan(2.5 + 1e-6);
  });

  it('go down in a group too, from where its flow starts', async () => {
    const s = await slide('', `::: group {#g x=2 y=1}\n[[rectangle: #a x=0 y=0 ${RECT}]]\n[[rectangle: #b x=0 y=2 ${RECT}]]\n:::`);
    near([left(element(s, 'a')), top(element(s, 'a'))], [-6, 3.5]);
    near([left(element(s, 'b')), top(element(s, 'b'))], [-6, 1.5]);
  });

  it('put an arc\'s circle around x, y, the top-left corner without them', async () => {
    const s = await slide('', '[[arc: #a x=8 y=4.5 radius=1 angle=1]]\n\n[[arc: #b radius=1 angle=1]]');
    expect(Math.hypot(...((element(s, 'a') as unknown as { getPoints(): number[][] }).getPoints()[0].slice(0, 2) as [number, number]))).toBeCloseTo(1, 6);
    const start = (element(s, 'b') as unknown as { getPoints(): number[][] }).getPoints()[0];
    near([start[0], start[1]], [-7, 4.5]);
  });
});

describe('an element placed by a point', () => {
  it('stands by its top-left corner, a text too, unless it names another anchor', async () => {
    const s = await slide('', [
      `[[rectangle: #r x=4 y=2 ${RECT}]]`,
      '[[circle: #c at=(4,2) radius=1]]',
      `[[rectangle: #m at=center:(8,4.5) ${RECT}]]`,
      '[A text]{#t x=4 y=6}',
      '[Its baseline]{#b x=4 y=7 anchor=left-baseline}',
    ].join('\n\n'));
    near([left(element(s, 'r')), top(element(s, 'r'))], [-4, 2.5]);
    near([left(element(s, 'c')), top(element(s, 'c'))], [-4, 2.5]);
    near(center(element(s, 'm')), [0, 0]);
    expect(top(element(s, 't'))).toBeLessThan(-1.5 + 1e-6);
    expect(left(element(s, 't'))).toBeCloseTo(-4, 1);
    const lines = textLines(element(s, 'b'));
    expect(lines?.first).toBeCloseTo(-2.5, 6);
  });

  it('on another element is centered on it, as before', async () => {
    const s = await slide('', `[[rectangle: #a x=2 y=2 width=4 height=2]]\n\n[[circle: #c at=#a radius=0.5]]`);
    near(center(element(s, 'c')), center(element(s, 'a')));
  });

  it('takes from the flow each axis it does not give, whatever its kind', async () => {
    const s = await slide('', `First paragraph {#p}\n\n[[rectangle: #r x=6 ${RECT}]]\n\nNext paragraph {#n}`);
    // Below the paragraph, at x = 6.
    expect(top(element(s, 'r'))).toBeLessThan(bottom(element(s, 'p')));
    expect(left(element(s, 'r'))).toBeCloseTo(-2, 9);
    // And the flow goes on under it.
    expect(top(element(s, 'n'))).toBeLessThan(bottom(element(s, 'r')));
  });

  it('turns about its center unless it names an anchor', async () => {
    const s = await slide('', `[[rectangle: #a x=4 y=2 width=4 height=1 angle=1.5707963267948966]]\n\n[[rectangle: #b at=top-left:(10,2) width=4 height=1 angle=1.5707963267948966]]`);
    // Upright, #a would have its center at (6, 2.5), canvas (-2, 2).
    near(center(element(s, 'a')), [-2, 2]);
    // #b turns about its top-left corner, canvas (2, 2.5), which stays.
    near([left(element(s, 'b')), top(element(s, 'b'))], [2, 2.5 + 4]);
  });
});

describe('the design dots of a deck\'s slide', () => {
  it('stand at its whole coordinates from its top-left corner', () => {
    const points = designPoints(16, 9, true);
    expect(points.length).toBe(17 * 10);
    const size = (x: number, y: number) => points.find((point) => point.x === x - 8 && point.y === 4.5 - y)?.size;
    expect([size(0, 0), size(5, 5), size(5, 1), size(3, 2), size(16, 9)]).toEqual([2, 2, 1, 1, 1]);
  });
});

describe('migrating coordinates', () => {
  const OLD = [
    '::: slide {#s}',
    '[[rectangle: #r x=-4 y=2 width=2 height=1]]',
    '[A text]{#t x=-4 y=-1}',
    '[[circle: #c x=1 radius=0.5]]',
    '::: group {#g y=-1}',
    '[[dot: #d x=0 y=1]]',
    ':::',
    '[[arrow: (-8,0) -> (8,0), #a, via="(0,1) +(1,1)"]]',
    'Label {#l at=#r dy=0.2}',
    '[[animate: #r, step=1, x=2, y=0]]',
    ':::',
  ].join('\n');

  it('is done only for a deck written for an earlier release', () => {
    expect(migrateMarkup(OLD).text).toBe(OLD);
  });

  it('moves numbers to the corner, writes the anchors that were defaults, and an axis that was 0', () => {
    const { text } = migrateMarkup(OLD, { from: '0.8.22' });
    expect(text).toContain('[[rectangle: #r at=center:(4,2.5) width=2 height=1]]');
    // A text stood by its left baseline (the default then): at y it says so.
    expect(text).toContain('[A text]{#t at=left-baseline:(4,5.5)}');
    // An axis left out was 0: the slide's middle.
    expect(text).toContain('[[circle: #c at=center:(9,4.5) radius=0.5]]');
    // In a group, y alone turns downward.
    expect(text).toContain('::: group {#g y=5.5 x=8}');
    expect(text).toContain('[[dot: #d at=center:(0,-1)]]');
    expect(text).toContain('[[arrow: (0,4.5) -> (16,4.5), #a, via="(8,3.5) +(1,-1)"]]');
    // On an element, a text stood by its text anchor, which was the left baseline.
    expect(text).toContain('Label {#l at=left-baseline:#r dy=-0.2}');
    expect(text).toContain('[[animate: #r, step=1, at=center:(10,4.5)]]');
  });

  it('writes the files when the deck reads as it read before, in the slide\'s coordinates', async () => {
    const disk = new Map<string, string>([['/d/slides.zd', OLD]]);
    const files = {
      read: async (path: string) => disk.get(path) as string,
      write: async (path: string, text: string) => { disk.set(path, text); },
      join: (base: string, path: string) => `${base}/${path}`,
      dirname: (path: string) => path.slice(0, path.lastIndexOf('/')),
    };
    const report = await migrateFiles(['/d/slides.zd'], files, true, '0.8.22');
    expect(report.decks).toEqual([{ path: '/d/slides.zd', error: null }]);
    expect(disk.get('/d/slides.zd')).toContain('at=center:(4,2.5)');
  });

  it('renders a migrated deck as the deck rendered before', async () => {
    const still = OLD.replace(/\n\[\[animate:[^\n]*/, '');
    const now = await slide('', migrateMarkup(still, { from: '0.8.22' }).text.split('\n').slice(1, -1).join('\n'));
    // As the old engine placed them: #r centered on (-4, 2), #c on (1, 0), #d at (0, 1) below the group's origin, 1 down.
    near(center(element(now, 'r')), [-4, 2]);
    near(center(element(now, 'c')), [1, 0]);
    near(center(element(now, 'd')), [0, 0]);
  });
});

describe('migrating a graph and a timeline, containers since', () => {
  const OLD = [
    '::: slide {#s}',
    '::: graph {#g x=-4 y=1 scale=2}',
    'A (0,0)',
    'B (1,1)',
    'A -> B {via="(-3,2) +(1,1)"}',
    '[[line: (-4,1) -> (-2,1), #l]]',
    '[label]{#t at=center:(0,3)}',
    ':::',
    '::: group {#G x=1 y=0}',
    '::: graph {#h}',
    'C (0,0)',
    ':::',
    '::: timeline {#tl processes="p" length=4 x=-1 y=-2}',
    'p@1',
    '[[line: (0,-2) -> (2,-2), #mark]]',
    ':::',
    ':::',
    ':::',
  ].join('\n');

  it('writes the lines\' coordinates in the frame, from its origin and over its scale', () => {
    const { text } = migrateMarkup(OLD, { from: '0.8.22' });
    expect(text).toContain('::: graph {#g x=4 y=3.5 scale=2}');
    expect(text).toContain('B (1,-1)');
    // A point of the slide now one of the frame; a step only turns downward, in the frame's unit.
    expect(text).toContain('A -> B {via="(0.5,-0.5) +(0.5,-0.5)"}');
    expect(text).toContain('[[line: (0,0) -> (1,0), #l]]');
    expect(text).toContain('[label]{#t at=center:(2,-1)}');
    // In a group as at the top level, a graph writes its origin, since it would flow without one.
    expect(text).toContain('::: graph {#h x=0 y=0}');
    expect(text).toContain('::: timeline {#tl processes="p" length=4 x=-1 y=2}');
    expect(text).toContain('[[line: (1,0) -> (3,0), #mark]]');
  });

  it('reads as the deck read before', async () => {
    const disk = new Map<string, string>([['/d/slides.zd', OLD]]);
    const files = {
      read: async (path: string) => disk.get(path) as string,
      write: async (path: string, text: string) => { disk.set(path, text); },
      join: (base: string, path: string) => `${base}/${path}`,
      dirname: (path: string) => path.slice(0, path.lastIndexOf('/')),
    };
    const report = await migrateFiles(['/d/slides.zd'], files, true, '0.8.22');
    expect(report.decks).toEqual([{ path: '/d/slides.zd', error: null }]);
  });

  it('renders the migrated deck where the old one drew it', async () => {
    const now = await slide('', migrateMarkup(OLD, { from: '0.8.22' }).text.split('\n').slice(1, -1).join('\n'));
    // The old engine: A at (-4, 1), B at (-2, 3); the line from (-4, 1) to (-2, 1).
    near(center(element(now, 'g.A')), [-4, 1]);
    near(center(element(now, 'g.B')), [-2, 3]);
    near([left(element(now, 'g.l')), right(element(now, 'g.l')), top(element(now, 'g.l'))], [-4, -2, 1]);
    // C at the group's origin, (1, 0); the mark from (1, -2) to (3, -2) as the group drew it.
    near(center(element(now, 'G.h.C')), [1, 0]);
    near([left(element(now, 'G.tl.mark')), top(element(now, 'G.tl.mark'))], [1, -2]);
  });
});
