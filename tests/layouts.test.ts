import { beforeAll, describe, expect, it } from 'vitest';
import type { Mobject } from 'manim-web';
import { MarkupParser } from '../src/markup/parser';
import { ElementSpec, IncludeSpec, LayoutSpec, readLegacy, trackList, trackWidths, type SlideItem } from '../src/markup/ast';
import { migrateMarkup } from '../src/markup/migrate';
import { MarkupSlide } from '../src/markup/slide';
import { textLines } from '../src/markup/text';
import { built, element, installFakeCanvas } from './helpers/slides';

beforeAll(installFakeCanvas);

const parse = (body: string, more = '') => new MarkupParser().parse(`::: slide {#s}\n${body}\n:::${more}`);
const items = (body: string, more = '') => parse(body, more).slides[0].items;
const byId = (list: SlideItem[], id: string) => list.find((item): item is ElementSpec => item instanceof ElementSpec && item.id === id)!;
const left = (obj: Mobject) => obj.getLeft()[0];
const top = (obj: Mobject) => obj.getTop()[1];

describe('a layout container', () => {
  it('is written after what it holds, which keeps its own steps and takes the container\'s', () => {
    const list = items('::: grid {#g columns=2 step=2}\n::: group {#a}\nA\n:::\nB {#b step=3}\n\nC {#c span=2}\n:::\n\nAfter {#after below=#LAST}');
    const ids = list.map((item) => (item as ElementSpec).id);
    expect(ids.indexOf('g')).toBe(ids.indexOf('c') + 1);
    const grid = byId(list, 'g') as LayoutSpec;
    expect(grid.members.map((member) => (member as ElementSpec).id)).toEqual(['a', 'b', 'c']);
    expect(grid.attributes).toEqual({ id: 'g', columns: '2' });
    expect([byId(list, 'a').attributes.step, byId(list, 'b').attributes.step, byId(list, 'c').attributes.step]).toEqual(['2', '3', '2']);
    expect(grid.columnSpans.get(byId(list, 'c'))).toBe(2);
    // #LAST after it names the container; the container's own #LAST what comes before all of it.
    expect(byId(list, 'after').attributes.below).toBe('#g');
    const placed = items('Before {#before}\n\n::: stack {below=#LAST}\nA {#a}\n:::');
    expect((placed.find((item) => item instanceof LayoutSpec) as LayoutSpec).attributes.below).toBe('#before');
  });

  it('is named by its kind and line without an id, and leaves the elements\' numbers as they were', () => {
    const list = items('::: grid\nA\n:::\n\nB');
    expect(list.map((item) => (item as ElementSpec).id)).toEqual(['grid-2.element-1', 'grid-2', 'element-2']);
  });

  it('places what it holds, which takes no position of its own; a column goes in columns only', () => {
    expect(() => parse('::: stack\nA {x=1}\n:::')).toThrow(/A ::: stack places what it holds: give the position \(x=\) to the stack/);
    expect(() => parse('::: grid\nA {below=#b}\n:::\n\nB {#b}')).toThrow(/give the position \(below=\)/);
    expect(() => parse('::: column\nA\n:::')).toThrow(/A ::: column goes directly inside a ::: columns/);
    expect(() => parse(':::: columns\nA\n::::')).toThrow(/A ::: columns holds ::: column containers only/);
    expect(() => parse('::: stack\nA {span=2}\n:::')).toThrow(/span= is for what a ::: grid holds/);
    expect(() => parse('::: grid {#g}\nA\n:::\n\n[[show: #g, step=1]]')).toThrow(/#g is a ::: grid, which places what it holds and is not drawn itself/);
    expect(() => parse('::: grid {columns="2fr x"}\nA\n:::')).toThrow(/A column of a grid is a positive number of units, a percentage \(40%\), a fraction \(2fr\) or auto, not "x"/);
    expect(() => parse('::: grid {columns="1 2" column-width=2}\nA\n:::')).toThrow(/column-width goes with a count of columns/);
    expect(() => parse('::: stack {direction=sideways}\nA\n:::')).toThrow(/direction of a ::: stack is down, right, up or left/);
    expect(() => parse('::: multicol {columns=0}\nA\n:::')).toThrow(/columns of a ::: multicol is a whole number, at least 1/);
  });

  it('sizes its tracks in units, percentages, fractions of what remains and auto', () => {
    expect(trackList('3', 1)).toEqual([{ unit: 'fr', value: 1 }, { unit: 'fr', value: 1 }, { unit: 'fr', value: 1 }]);
    const tracks = trackList('2 25% 1fr 3fr auto', 1);
    expect(trackWidths(tracks, 20, 1, () => 1.5)).toEqual([2, 5, 1.875, 5.625, 1.5]);
  });
});

describe('a grid', () => {
  it('puts two groups side by side in equal columns, and the flow goes on under it', async () => {
    const root = await built('::: slide {#s}\n::: grid {#g columns=2 gap=1}\n::: group {#a}\n**Las Vegas**\n\n- always correct\n:::\n::: group {#b}\n**Monte Carlo**\n:::\n:::\n\nUnder {#u}\n:::');
    const [a, b] = [element(root, 'a'), element(root, 'b')];
    expect(top(a)).toBeCloseTo(top(b), 9);
    const width = root.width - 2 * root.renderer.layout.margin;
    expect(left(b) - left(a)).toBeCloseTo((width - 1) / 2 + 1, 6);
    expect(top(element(root, 'u'))).toBeLessThan(a.getBottom()[1]);
  });

  it('aligns its cells as justify and align say, and spans columns', async () => {
    const root = await built('::: slide {#s}\n::: grid {columns="4 4" gap=0 justify=center align=end x=4 y=1.5}\n[[rectangle: #tall width=1 height=2]]\n[[rectangle: #short width=1 height=1]]\n[[rectangle: #wide width=6 height=1 span=2]]\n:::\n:::');
    expect(element(root, 'tall').getCenter()[0]).toBeCloseTo(-2, 9);
    expect(element(root, 'short').getCenter()[0]).toBeCloseTo(2, 9);
    expect(element(root, 'short').getBottom()[1]).toBeCloseTo(element(root, 'tall').getBottom()[1], 9);
    expect(element(root, 'wide').getCenter()[0]).toBeCloseTo(0, 9);
    expect(top(element(root, 'wide'))).toBeCloseTo(1, 9);
  });

  it('makes an include as wide as its column, and is referenced as a whole', async () => {
    const root = await built('::: slide {#s}\n::: grid {#g columns=2 column-width=3 gap=0.5 x=2 y=1.5}\n[[include: #a]]\n[[include: #b]]\n:::\n\nBelow {#t below=#g left-aligned=#g}\n:::\n::: slide {#a}\nA\n:::\n::: slide {#b}\nB\n:::');
    const viewports = [...root.components.values()].map((child) => (child as MarkupSlide).viewport as unknown as Mobject);
    expect(viewports.map((viewport) => viewport.getWidth())).toEqual([3, 3]);
    expect(left(viewports[1]) - left(viewports[0])).toBeCloseTo(3.5, 9);
    expect(left(element(root, 't'))).toBeCloseTo(-6, 9);
    expect(top(element(root, 't'))).toBeLessThan(viewports[0].getBottom()[1]);
  });
});

describe('a stack', () => {
  it('goes down, up, right or left, gap apart, aligned across', async () => {
    const shapes = '[[rectangle: #p width=1 height=1]]\n[[rectangle: #q width=2 height=0.5]]';
    const down = await built(`::: slide {#s}\n::: stack {gap=0.5 align=center x=8 y=4.5}\n${shapes}\n:::\n:::`);
    expect(top(element(down, 'q'))).toBeCloseTo(-1.5, 9);
    expect(element(down, 'p').getCenter()[0]).toBeCloseTo(element(down, 'q').getCenter()[0], 9);
    const right = await built(`::: slide {#s}\n::: stack {direction=right gap=0.5 align=end x=8 y=4.5}\n${shapes}\n:::\n:::`);
    expect(left(element(right, 'q'))).toBeCloseTo(1.5, 9);
    expect(element(right, 'q').getBottom()[1]).toBeCloseTo(element(right, 'p').getBottom()[1], 9);
    const leftward = await built(`::: slide {#s}\n::: stack {direction=left gap=0.5 x=8 y=4.5}\n${shapes}\n:::\n:::`);
    expect(left(element(leftward, 'p'))).toBeCloseTo(2.5, 9);
  });

  it('wraps a row at its width, and takes a member\'s buff as the space before it', async () => {
    const root = await built('::: slide {#s}\n::: stack {direction=right wrap width=3 gap=0.2 x=8 y=4.5}\n[[rectangle: #a width=1.4 height=1]]\n[[rectangle: #b width=1.4 height=1]]\n[[rectangle: #c width=1.4 height=1]]\n:::\n\n::: stack {x=13 y=4.5}\n[[rectangle: #d width=1 height=1]]\n[[rectangle: #e width=1 height=1 buff=1]]\n:::\n:::');
    expect(left(element(root, 'c'))).toBeCloseTo(0, 9);
    expect(top(element(root, 'c'))).toBeCloseTo(-1.2, 9);
    expect(top(element(root, 'e'))).toBeCloseTo(-2, 9);
  });

  it('going right without wrapping, shares its width: what a member gives stays, the others take equal parts', async () => {
    const root = await built('::: slide {#s}\n::: stack {direction=right width=10 gap=0.5 x=3 y=1.5}\n[[rectangle: #box width=2 height=1]]\n\nHi {#hi}\n\n[[include: #a]]\n[[include: #b]]\n:::\n:::\n::: slide {#a}\nA\n:::\n::: slide {#b}\nB\n:::');
    const [a, b] = [...root.components.values()].map((child) => (child as MarkupSlide).viewport as unknown as Mobject);
    // 10 less three gaps and the box: the short text keeps its own width, the tiles share the rest.
    const part = (10 - 1.5 - 2 - element(root, 'hi').getWidth()) / 2;
    expect(a.getWidth()).toBeCloseTo(part, 9);
    expect(b.getWidth()).toBeCloseTo(part, 9);
    expect(b.getRight()[0] - element(root, 'box').getLeft()[0]).toBeCloseTo(10, 9);
    // Paragraphs wrap at their parts; a row that fits is left as it was.
    const words = 'one two three four five six seven eight nine ten eleven twelve';
    const texts = await built(`::: slide {#s}\n::: stack {direction=right width=10 gap=1 x=3 y=1.5}\n${words} {#p}\n\n${words} {#q}\n:::\n\n::: stack {direction=right gap=1 x=3 y=6}\nshort {#u}\n\nwords {#v}\n:::\n:::`);
    expect(element(texts, 'p').getWidth()).toBeLessThanOrEqual(4.5 + 1e-9);
    expect(element(texts, 'q').getRight()[0] - element(texts, 'p').getLeft()[0]).toBeLessThanOrEqual(10 + 1e-9);
    expect(left(element(texts, 'v')) - element(texts, 'u').getRight()[0]).toBeCloseTo(1, 9);
  });
});

describe('columns', () => {
  it('share the width by their own widths, each a flow of its own', async () => {
    const root = await built('::: slide {#s}\n:::: columns {gap=1 width=10 x=3 y=1.5}\n::: column {width=2fr}\nOne {#one}\n\nTwo {#two}\n:::\n::: column {width=30%}\nThree {#three}\n:::\n::: column\nFour {#four}\n:::\n::::\n:::');
    // 10 wide, 2 gaps: 30% is 3, and the 5 that remain go 2fr to 1fr.
    expect(left(element(root, 'one'))).toBeCloseTo(-5, 6);
    expect(left(element(root, 'three'))).toBeCloseTo(-5 + 10 / 3 + 1, 6);
    expect(left(element(root, 'four'))).toBeCloseTo(-5 + 10 / 3 + 1 + 3 + 1, 6);
    expect(top(element(root, 'three'))).toBeCloseTo(top(element(root, 'one')), 9);
    expect(top(element(root, 'two'))).toBeLessThan(element(root, 'one').getBottom()[1]);
  });
});

describe('multicol', () => {
  it('cuts a flow into balanced columns, the first ones the fuller', async () => {
    const list = ['reflexive', 'symmetric', 'transitive', 'total', 'antisymmetric', 'well-founded', 'dense'];
    const root = await built(`::: slide {#s}\n::: multicol {columns=3 gap=0.5 width=12 x=2 y=1.5}\n${list.map((word, i) => `- ${word} {#w${i}}`).join('\n')}\n:::\n:::`);
    const lefts = list.map((_, i) => left(element(root, `w${i}`)));
    const columns = [...new Set(lefts.map((x) => x.toFixed(3)))];
    expect(columns).toHaveLength(3);
    expect(lefts.map((x) => columns.indexOf(x.toFixed(3)))).toEqual([0, 0, 0, 1, 1, 1, 2]);
    const first = textLines(element(root, 'w0'))!;
    expect(textLines(element(root, 'w3'))!.first).toBeCloseTo(first.first, 9);
  });
});

describe('the former tiles', () => {
  it('migrate to a grid, classes written out, and read as that grid before', () => {
    const styles = { medskip: { buff: '0.4' } };
    const deck = '::: slide {#s}\n::: tiles {x=-7 y=3 anchor=top-left width=2.6 .medskip}\n[[include: #a]]\n[[include: #b]]\n:::\n\n::: tiles {height=2 buff=0.3}\n[[include: #c]]\n:::\n:::';
    const { text, changes } = migrateMarkup(deck, { styles });
    expect(text).toContain('::: grid {x=-7 y=3 anchor=top-left columns=2 column-width=2.6 gap=0.4}');
    expect(text).toContain('::: grid {columns="auto" gap=0.3}\n[[include: #c height=2]]');
    expect(changes['tiles is a grid']).toBe(2);
    const children = '\n::: slide {#a}\nA\n:::\n::: slide {#b}\nB\n:::\n::: slide {#c}\nC\n:::';
    const before = readLegacy(() => new MarkupParser().parse(deck + children, { styles })).slides[0].items;
    const after = new MarkupParser().parse(text + children, { styles }).slides[0].items;
    const grids = (list: SlideItem[]) => list.filter((item): item is LayoutSpec => item instanceof LayoutSpec).map((grid) => [grid.id, grid.attributes]);
    expect(grids(before)).toEqual(grids(after));
    expect((before.find((item) => item instanceof IncludeSpec && item.target === 'c') as IncludeSpec).attributes.height).toBe('2');
  });
});

describe('an include', () => {
  const deck = (include: string) => `::: slide {#s}\n${include}\n:::\n::: slide {#c}\nC\n:::`;
  const view = async (include: string) => ((await built(deck(include))).components.values().next().value as MarkupSlide).viewport as unknown as Mobject;

  it('stands by its top-left corner unless it names an anchor, as at= a point does', async () => {
    const corner = await view('[[include: #c x=6 y=1.5 width=4]]');
    expect([left(corner), top(corner)]).toEqual([expect.closeTo(-2, 9), expect.closeTo(3, 9)]);
    const point = await view('[[include: #c at=(6,1.5) width=4]]');
    expect([left(point), top(point)]).toEqual([expect.closeTo(-2, 9), expect.closeTo(3, 9)]);
    const centered = await view('[[include: #c at=center:(6,1.5) width=4]]');
    expect(centered.getCenter()[0]).toBeCloseTo(-2, 9);
    expect(centered.getCenter()[1]).toBeCloseTo(3, 9);
    expect((await view('[[include: #c x=6 y=1.5 width=4 anchor=center]]')).getCenter()[1]).toBeCloseTo(3, 9);
  });

  it('that stood by its center migrates to say so, and reads so before', () => {
    // Written for 0.8.21: by its center, in coordinates from the slide's center (16 × 9), y upward.
    const old = deck('[[include: #c x=-2 y=3 width=4]]\n[[include: #d below=#LAST x=1 width=2]]\n[[include: #e at=(1,2) width=2]]\n[[include: #f at=#TOPLEFT width=2]]\n[[animate: #c, step=1, x=2, y=1]]');
    const text = migrateMarkup(old, { from: '0.8.21' }).text;
    expect(text).toContain('[[include: #c at=center:(6,1.5) width=4]]');
    expect(text).toContain('[[include: #d below=#LAST x=9 width=2 anchor=center]]');
    expect(text).toContain('[[include: #e at=center:(9,2.5) width=2]]');
    expect(text).toContain('[[include: #f at=#TOPLEFT width=2]]');
    expect(text).toContain('[[animate: #c, step=1, at=center:(10,3.5)]]');
    // Written for 0.8.22, it stood by its corner already: only its coordinates move.
    expect(migrateMarkup(old, { from: '0.8.22' }).text).toContain('[[include: #c x=6 y=1.5 width=4]]');
    // Without the release, nothing that changed meaning is rewritten.
    expect(migrateMarkup(old).text).toContain('[[include: #c x=-2 y=3 width=4]]');
    const legacy = readLegacy(() => new MarkupParser().parse(deck('[[include: #c x=-2 y=3 width=4]]')), '0.8.21').slides[0].items[0] as IncludeSpec;
    expect(legacy.attributes).toMatchObject({ at: 'center:(-2,3)', width: '4' });
  });
});
