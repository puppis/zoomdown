import { beforeAll, describe, expect, it } from 'vitest';
import type { Mobject } from 'manim-web';
import { MarkupParser } from '../src/markup/parser';
import { ElementSpec, LayoutSpec } from '../src/markup/ast';
import { element, installFakeCanvas, slide } from './helpers/slides';

beforeAll(installFakeCanvas);

// Boxes on the canvas, manim-web's: a 16 × 9 slide spans x from -8 to 8 and y from 4.5 down to -4.5.
const left = (obj: Mobject) => obj.getLeft()[0];
const right = (obj: Mobject) => obj.getRight()[0];
const top = (obj: Mobject) => obj.getTop()[1];
const bottom = (obj: Mobject) => obj.getBottom()[1];
const center = (obj: Mobject) => obj.getCenter().slice(0, 2);
const near = (actual: readonly number[], expected: readonly number[]) => expected.forEach((value, axis) => expect(actual[axis]).toBeCloseTo(value, 6));
const parse = (body: string) => new MarkupParser().parse(`::: slide {#s}\n${body}\n:::`).slides[0].items;

describe('a graph, a container', () => {
  it('stands by its origin at x, y, its nodes in its frame', async () => {
    const s = await slide('', '::: graph {#g x=4 y=2}\nA (0,0)\nB (2,1)\n:::');
    near(center(element(s, 'g.A')), [-4, 2.5]);
    near(center(element(s, 'g.B')), [-2, 1.5]);
  });

  it('flows as any element when it gives no position, and the flow goes on under it', async () => {
    const s = await slide('', 'First paragraph {#p}\n\n::: graph {#g}\nA (0,0)\nB (2,1)\n:::\n\nNext paragraph {#n}');
    // Its box (its nodes) starts under the paragraph, at the flow's left edge.
    expect(top(element(s, 'g.A'))).toBeLessThan(bottom(element(s, 'p')));
    expect(left(element(s, 'g.A'))).toBeCloseTo(left(element(s, 'p')), 6);
    expect(top(element(s, 'n'))).toBeLessThan(bottom(element(s, 'g.B')));
  });

  it('is placed against an element, and others against it', async () => {
    const s = await slide('', '[[rectangle: #r x=1 y=1 width=2 height=1]]\n\n::: graph {#g right-of=#r top-aligned=#r}\nA (0,0)\nB (1,1)\n:::\n\n[under]{#u below=#g}');
    expect(left(element(s, 'g.A'))).toBeGreaterThan(right(element(s, 'r')));
    expect(top(element(s, 'g.A'))).toBeCloseTo(top(element(s, 'r')), 6);
    expect(top(element(s, 'u'))).toBeLessThan(bottom(element(s, 'g.B')));
  });

  it('centers its box at=center:(x,y)', async () => {
    const s = await slide('', '::: graph {#g at=center:(8,4.5)}\nA (0,0)\nB (2,0)\n:::');
    near([(center(element(s, 'g.A'))[0] + center(element(s, 'g.B'))[0]) / 2, center(element(s, 'g.A'))[1]], [0, 0]);
  });

  it('takes scale as its unit, for whatever its lines write, sizes aside', async () => {
    const s = await slide('', '::: graph {#g x=2 y=2 scale=2}\nA (1,1)\n[[dot: #d at=center:(2,0)]]\n[[line: (0,0) -> (1,0), #l]]\n:::');
    near(center(element(s, 'g.A')), [-4, 0.5]);
    expect(element(s, 'g.A').getWidth()).toBeCloseTo(0.6, 6);
    near(center(element(s, 'g.d')), [-2, 2.5]);
    expect(left(element(s, 'g.l'))).toBeCloseTo(-6, 6);
    expect(right(element(s, 'g.l'))).toBeCloseTo(-4, 6);
  });

  it('holds its lines in its frame wherever it stands, in a group too', async () => {
    const s = await slide('', '::: group {#G x=2 y=2}\n::: graph {#g x=1 y=1}\nA (0,0)\nB (2,0)\nA -- B\n[[line: (0,1) -> (2,1), #under]]\n:::\n:::');
    near(center(element(s, 'G.g.A')), [-5, 1.5]);
    expect(left(element(s, 'G.g.under'))).toBeCloseTo(-5, 6);
    expect(top(element(s, 'G.g.under'))).toBeCloseTo(0.5, 6);
  });

  it('makes a reference to what it holds wait for it', async () => {
    const s = await slide('', '[[rectangle: #r x=1 y=1 width=2 height=1]]\n\n[m]{#m below=#g.A}\n\n::: graph {#g right-of=#r}\nA (0,0)\n:::');
    expect(top(element(s, 'm'))).toBeLessThan(bottom(element(s, 'g.A')));
    expect(center(element(s, 'm'))[0]).toBeCloseTo(center(element(s, 'g.A'))[0], 6);
  });

  it('keeps its own id inside a layout, where an arrow written anywhere reaches its nodes', async () => {
    const graph = '::: graph {#run labels=true}\ni (0,0)\np (2,0)\n:::';
    const inside = await slide('', `:::: columns\n::: column\nLeft\n:::\n::: column\n${graph}\n[[arrow: #run.i -> #run.p, #a]]\n:::\n::::`);
    expect(element(inside, 'run.i')).toBeDefined();
    // The arrow starts just right of i, a small gap away.
    expect(left(element(inside, 'a')) - right(element(inside, 'run.i'))).toBeGreaterThanOrEqual(0);
    expect(left(element(inside, 'a')) - right(element(inside, 'run.i'))).toBeLessThan(0.2);
    const after = await slide('', `:::: columns\n::: column\nLeft\n:::\n::: column\n${graph}\n:::\n::::\n[[arrow: #run.i -> #run.p, #a]]\n\n[under]{#u below=#run}`);
    expect(top(element(after, 'u'))).toBeLessThan(bottom(element(after, 'run.i')));
    // One without an id is named by its line under the layout's name, as before.
    const items = parse(':::: columns\n::: column\n::: graph\nA (0,0)\n:::\n:::\n::::');
    expect(items.some((item) => item instanceof LayoutSpec && item.kind === 'graph' && item.id === 'columns-2.column-3.graph-4')).toBe(true);
  });

  it('is what #LAST names after it, and is not numbered among the elements', () => {
    const items = parse('::: graph {#g x=1 y=1}\nA (0,0)\n:::\n\n[after]{#a below=#LAST}\n\nText');
    const after = items.find((item): item is ElementSpec => item instanceof ElementSpec && item.id === 'a')!;
    expect(after.attributes.below).toBe('#g');
    expect(items.some((item) => item instanceof LayoutSpec && item.id === 'g' && item.kind === 'graph')).toBe(true);
    const numbered = parse('::: graph {x=1 y=1}\nA (0,0)\n:::\n\nText');
    expect(numbered.filter((item): item is ElementSpec => item instanceof ElementSpec && item.kind === 'text').map((item) => item.id)).toEqual(['element-2']);
  });

  it('is not drawn itself: a directive names what it holds, its step reaches every line', () => {
    expect(() => parse('::: graph {#g x=1 y=1}\nA (0,0)\n:::\n\n[[effect: flash #g step=1]]')).toThrow(/#g is a ::: graph layout\. Target an element inside it/);
    expect(() => parse('::: graph {#g x=1 y=1 color=RED}\nA (0,0)\n:::')).toThrow(/A graph takes a position .*not color=/);
    expect(() => parse('::: graph {#g scale=0}\nA (0,0)\n:::')).toThrow(/scale must be positive/);
  });
});

describe('a timeline, a container', () => {
  it('flows as any element, its lifelines and events in its frame', async () => {
    const s = await slide('', 'Intro {#i}\n\n::: timeline {#t processes="p q" length=4 spacing=1}\np@1 {#e}\np@1 -> q@3 {#m}\n:::');
    const lifeline = element(s, 't.p');
    expect(top(lifeline)).toBeLessThan(bottom(element(s, 'i')));
    // The event on its lifeline, one unit of time along.
    expect(center(element(s, 't.e'))[1]).toBeCloseTo(center(lifeline)[1], 6);
    expect(center(element(s, 't.e'))[0]).toBeCloseTo(left(lifeline) + 1, 6);
    // Its name stands left of it, in the box the flow placed.
    expect(right(element(s, 't.p-name'))).toBeCloseTo(left(lifeline) - 0.2, 6);
    expect(left(element(s, 't.p-name'))).toBeCloseTo(left(element(s, 'i')), 6);
    expect(center(element(s, 't.q'))[1]).toBeCloseTo(center(lifeline)[1] - 1, 6);
  });
});
