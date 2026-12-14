import { beforeAll, describe, expect, it } from 'vitest';
import type { Mobject } from 'manim-web';
import { MarkupParser, ASTTransformer } from '../src/markup/parser';
import { MarkupSlide } from '../src/markup/slide';
import { LayoutConfig } from '../src/markup/renderer';
import { ElementSpec, IncludeSpec, type SlideItem } from '../src/markup/ast';
import { textLines } from '../src/markup/text';
import { built, element, installFakeCanvas } from './helpers/slides';

beforeAll(installFakeCanvas);

const children = (ids: string[]) => ids.map((id) => `::: slide {#${id}}\n# ${id.toUpperCase()} {#${id}-cap step=-1}\n\nbody {#${id}-body}\n:::`).join('\n');
const CHILDREN = children(['a', 'b', 'c', 'd']);
const parse = (body: string, options: { steps?: 'explicit' | 'sequential'; styles?: string } = {}) =>
  new MarkupParser().parse(`${options.styles ? `::: styles\n${options.styles}\n:::\n` : ''}::: slide {#r}\n${body}\n:::\n${CHILDREN}`, { steps: options.steps });
const items = (body: string, options?: Parameters<typeof parse>[1]) => parse(body, options).slides.find((s) => s.id === 'r')!.items;
const include = (list: SlideItem[], target: string) => list.find((item): item is IncludeSpec => item instanceof IncludeSpec && item.target === target)!;
const verdict = (list: SlideItem[], target: string) => list.find((item): item is ElementSpec => item instanceof ElementSpec && item.verdictOf === target)!;
const placement = (item: IncludeSpec | ElementSpec) => {
  const { step, ...rest } = item.attributes;
  void step;
  return rest;
};

describe('a row of tiles', () => {
  it('puts an include without a position right of the include before it, top-aligned and as wide', () => {
    const list = items('[[include: #a x=-6 y=2 width=3]]\n\n[[include: #b]]\n\n[[include: #c buff=0.8]]\n\n[[include: #d height=2]]');
    expect(placement(include(list, 'b'))).toEqual({ 'right-of': '#a', 'top-aligned': '#a', width: '3' });
    expect(placement(include(list, 'c'))).toEqual({ 'right-of': '#b', 'top-aligned': '#b', width: '3', buff: '0.8' });
    // A size of its own stays.
    expect(placement(include(list, 'd'))).toEqual({ 'right-of': '#c', 'top-aligned': '#c', height: '2' });
  });

  it('starts no row after text, nor for an include placed by itself', () => {
    const list = items('[[include: #a x=-6 y=2 width=3]]\n\nbetween\n\n[[include: #b]]\n\n[[include: #c y=-2]]\n\n[[include: #d below=#b]]');
    expect(placement(include(list, 'b'))).toEqual({});
    expect(placement(include(list, 'c'))).toEqual({ y: '-2' });
    expect(placement(include(list, 'd'))).toEqual({ below: '#b' });
    // Directives and arrows between two includes do not break the row.
    const kept = items('[[include: #a x=-6 y=2 width=3 step=1]]\n\n[[arrow: (0,0) -> (1,1)]]\n\n[[next: step=1]]\n\n[[include: #b]]');
    expect(include(kept, 'b').attributes['right-of']).toBe('#a');
  });

  it('passes over what does not flow, as a label placed over the tiles (rule E)', () => {
    const list = items('[[include: #a x=-6 y=2 width=3]]\n\n[Phase 1]{#p1 x=-6 y=3}\n\n[[circle: #c x=0 y=0 radius=0.2]]\n\n[mark]{#m at=bottom:#a.top}\n\n[[include: #b]]\n\n::: graph {x=0 y=0}\nA (5,5)\n:::\n\n[[include: #c]]');
    expect(include(list, 'b').attributes['right-of']).toBe('#a');
    expect(include(list, 'c').attributes['right-of']).toBe('#b');
  });

  it('places the tiles side by side, layout.gap apart unless buff says otherwise', async () => {
    const root = await built(`::: slide {#r}\n[[include: #a x=4 y=2.5 width=3]]\n\n[[include: #b]]\n\n[[include: #c buff=1]]\n:::\n${children(['a', 'b', 'c'])}`);
    const tile = (id: string) => (root.components.get([...root.components.keys()].find((key) => key.endsWith(id))!) as MarkupSlide).viewport as Mobject;
    expect(tile('b').getWidth()).toBeCloseTo(3, 9);
    expect(tile('b').getLeft()[0] - tile('a').getRight()[0]).toBeCloseTo(0.35, 9);
    expect(tile('c').getLeft()[0] - tile('b').getRight()[0]).toBeCloseTo(1, 9);
    expect(tile('c').getTop()[1]).toBeCloseTo(tile('a').getTop()[1], 9);
  });

  it('shares the flow\'s width among the tiles without a size, none wider than a tile alone', async () => {
    const row = async (body: string) => {
      const root = await built(`::: slide {#r}\n${body}\n:::\n${children(['a', 'b', 'c'].filter((id) => body.includes(`#${id}`)))}`);
      const tile = (id: string) => (root.components.get([...root.components.keys()].find((key) => key.endsWith(id))!) as MarkupSlide).viewport as Mobject;
      return { flow: root.width - 2 * root.renderer.layout.margin, tile };
    };
    // Three in 14.7 units: each takes a third of what the spaces leave, and the row fits.
    const three = await row('[[include: #a]]\n\n[[include: #b]]\n\n[[include: #c]]');
    const part = (three.flow - 2 * 0.35) / 3;
    for (const id of ['a', 'b', 'c']) expect(three.tile(id).getWidth()).toBeCloseTo(part, 9);
    expect(three.tile('c').getRight()[0] - three.tile('a').getLeft()[0]).toBeCloseTo(three.flow, 5);
    expect(three.tile('a').getHeight() / three.tile('a').getWidth()).toBeCloseTo(9 / 16, 9);
    // Two would each have more than a tile alone: they stay 6 wide.
    const two = await row('[[include: #a]]\n\n[[include: #b]]');
    expect([two.tile('a').getWidth(), two.tile('b').getWidth()]).toEqual([6, 6]);
    // A size of its own, which the tiles after it take too, comes off first.
    const mixed = await row('[[include: #a]]\n\n[[include: #b width=5]]\n\n[[include: #c]]');
    expect(mixed.tile('c').getWidth()).toBeCloseTo(5, 9);
    expect(mixed.tile('a').getWidth()).toBeCloseTo(Math.min(6, mixed.flow - 10 - 0.7), 9);
  });
});

describe('a grid of tiles', () => {
  const tile = (root: MarkupSlide, id: string) => (root.components.get([...root.components.keys()].find((key) => key.endsWith(id))!) as MarkupSlide).viewport as Mobject;

  it('fills rows of its columns, each row under the tallest tile of the row before, verdicts included', async () => {
    const root = await built(`::: slide {#r}\n::: grid {columns=2 column-width=3 gap=0.5 x=2 y=1.5}\n[[include: #a verdict="first"]]\n[[include: #b]]\n[[include: #c]]\n[[include: #d width=2]]\n:::\n:::\n${children(['a', 'b', 'c', 'd'])}`);
    expect(tile(root, 'a').getLeft()[0]).toBeCloseTo(-6, 9);
    expect(tile(root, 'a').getTop()[1]).toBeCloseTo(3, 9);
    expect(tile(root, 'a').getWidth()).toBeCloseTo(3, 9);
    expect(tile(root, 'b').getLeft()[0] - tile(root, 'a').getRight()[0]).toBeCloseTo(0.5, 9);
    // Below the first tile's verdict, at the first tile's left edge.
    expect(tile(root, 'c').getLeft()[0]).toBeCloseTo(-6, 9);
    expect(tile(root, 'c').getTop()[1]).toBeCloseTo(element(root, 'a-verdict').getBottom()[1] - 0.5, 9);
    // A size of its own stays, in its cell.
    expect(tile(root, 'd').getWidth()).toBeCloseTo(2, 9);
    expect(tile(root, 'd').getLeft()[0]).toBeCloseTo(tile(root, 'b').getLeft()[0], 9);
  });

  it('places what it holds: a position of their own is refused, and ::: tiles is a former spelling', () => {
    expect(() => parse('::: grid {columns=2}\n[[include: #a x=1]]\n:::')).toThrow(/Set the position \(x=\) on the ::: grid block\. It positions its own contents/);
    expect(() => parse('::: grid {columns=0}\n[[include: #a]]\n:::')).toThrow(/columns must be at least 1/);
    // A grid passes color down to what it holds (as a group does); what it neither takes nor passes is refused.
    expect(() => parse('::: grid {fill-color=RED}\n[[include: #a]]\n:::')).toThrow(/Unknown attributes: fill-color/);
    expect(() => parse('::: grid\n:::')).toThrow(/needs at least one element/);
    expect(() => parse('::: tiles {cols=2 width=3}\n[[include: #a]]\n:::')).toThrow(/"::: tiles \{cols=3 width=3.2 buff=0.5\}" is now written ::: grid \{columns=3 column-width=3.2 gap=0.5\}/);
  });
});

describe('a column of tiles', () => {
  it('steps evenly whatever the verdicts\' letters reach (bug 5)', async () => {
    const root = await built(`::: slide {#r}\n::: grid {columns=1 column-width=4 gap=0.3 x=4 y=-1}\n[[include: #a verdict="not the actual run"]]\n[[include: #b verdict="no money lost"]]\n[[include: #c verdict="none"]]\n[[include: #d verdict="x"]]\n:::\n:::\n${children(['a', 'b', 'c', 'd'])}`);
    const tops = ['a', 'b', 'c', 'd'].map((id) => ((root.components.get([...root.components.keys()].find((key) => key.endsWith(id))!) as MarkupSlide).viewport as Mobject).getTop()[1]);
    const steps = tops.slice(1).map((top, i) => tops[i] - top);
    for (const step of steps) expect(step).toBeCloseTo(steps[0], 9);
    // The rule itself: a tile's top is buff under the text's line box (last baseline less descent).
    const placed = await built(`::: slide {#r}\n[money]{#t at=left-baseline:(4,1.5)}\n\n[[include: #a below=#t buff=0.3 width=4]]\n:::\n${children(['a'])}`);
    const lines = textLines(element(placed, 't'))!;
    const tile = ((placed.components.values().next().value as MarkupSlide).viewport as Mobject);
    expect(tile.getTop()[1]).toBeCloseTo(lines.last - lines.descent - 0.3, 9);
  });
});

describe('the verdict of a tile', () => {
  it('is a text under the tile, shown at the click after its visit', () => {
    const list = items('[[include: #a x=0 y=0 width=3 step=1 verdict="a *public* ledger"]]');
    const line = verdict(list, 'a');
    expect(line.id).toBe('a-verdict');
    expect(line.spans.map((s) => [s.content, s.italic])).toEqual([['a ', false], ['public', true], [' ledger', false]]);
    expect(line.attributes).toEqual({ below: '#a', step: '2' });
    expect('verdict' in include(list, 'a').attributes).toBe(false);
  });

  it('numbers the visits without a step first, as the plan does, so the verdicts do not move them', () => {
    const slide = parse('[t]{#t step=1}\n\n[[include: #a x=-4 y=0 width=3 verdict="x"]]\n\n[[include: #b verdict="y"]]').slides.find((s) => s.id === 'r')!;
    expect(include(slide.items, 'a').attributes.step).toBe('2');
    expect(include(slide.items, 'b').attributes.step).toBe('3');
    expect(verdict(slide.items, 'a').attributes.step).toBe('3');
    expect(verdict(slide.items, 'b').attributes.step).toBe('4');
    const plan = new ASTTransformer().plan(slide);
    expect(plan.map((step) => [step.number, step.visits.length, step.changes.map((change) => change.target)])).toEqual([
      [1, 0, ['t']], [2, 1, []], [3, 1, ['a-verdict']], [4, 0, ['b-verdict']],
    ]);
  });

  it('stands outside the count of sequential steps and of #LAST', () => {
    const list = items('[[include: #a x=-4 y=0 width=3 verdict="x"]]\n\n[[include: #b verdict="y"]]\n\n[after]{#after step=+ below=#LAST}', { steps: 'sequential' });
    expect([include(list, 'a').attributes.step, include(list, 'b').attributes.step]).toEqual(['1', '2']);
    expect([verdict(list, 'a').attributes.step, verdict(list, 'b').attributes.step]).toEqual(['2', '3']);
    const after = list.find((item): item is ElementSpec => item instanceof ElementSpec && item.id === 'after')!;
    expect(after.attributes.step).toBe('3');
    expect(after.attributes.below).toBe('#b');
  });

  it('takes the verdict style, which may place it', () => {
    const styled = items('[[include: #a x=0 y=0 width=3 verdict="x"]]', { styles: 'verdict: color=#1e7d32 font-size=20' });
    expect(verdict(styled, 'a').attributes).toEqual({ below: '#a', color: '#1e7d32', font_size: '20', step: '2' });
    const placed = items('[[include: #a x=0 y=0 width=3 verdict="x"]]', { styles: 'verdict: at=top:#LAST.bottom dy=-0.2' });
    expect(verdict(placed, 'a').attributes).toEqual({ at: 'top:#a.bottom', dy: '-0.2', step: '2' });
  });

  it('is for includes only', () => {
    expect(() => parse('[[include: Orbit verdict="x"]]')).toThrow(/verdict/);
  });

  it('wraps at the tile\'s width, centered under it', async () => {
    const root = await built(`::: slide {#r}\n[[include: #a x=8 y=3.5 width=2 verdict="a line long enough to wrap under the tile"]]\n:::\n${children(['a'])}`);
    const tile = (root.components.values().next().value as MarkupSlide).viewport as Mobject;
    const line = element(root, 'a-verdict');
    expect(line.getWidth()).toBeLessThanOrEqual(2 + 1e-9);
    expect((textLines(line)!.first - textLines(line)!.last) / textLines(line)!.interline).toBeGreaterThanOrEqual(1);
    expect(line.getCenter()[0]).toBeCloseTo(tile.getCenter()[0], 9);
    expect(line.getTop()[1]).toBeLessThan(tile.getBottom()[1]);
  });
});

describe('the size of a caption', () => {
  const deck = (caption: string, styles = '') => `${styles ? `::: styles\n${styles}\n:::\n` : ''}::: slide {#r}\n[[include: #a x=4 y=4.5 width=4]]\n\n[[include: #b x=12 y=4.5 width=2]]\n:::\n`
    + `::: slide {#a}\n${caption.replace('ID', 'a')}\n:::\n::: slide {#b}\n${caption.replace('ID', 'b')}\n:::`;
  // The reach of the caption's font above its baseline: its size, measured exactly.
  const height = (root: MarkupSlide, id: string) => {
    for (const child of root.components.values()) {
      const found = (child as MarkupSlide).elements.get(id);
      if (found) return textLines(found)!.ascent;
    }
    throw new Error(id);
  };

  it('is the size of the same text at any other step, whatever the tile\'s width', async () => {
    const early = await built(deck('# Caption {#ID-cap step=-1}'));
    expect(height(early, 'b-cap') / height(early, 'a-cap')).toBeCloseTo(1, 9);
    for (const step of ['', ' step=1', ' step=2']) {
      const later = await built(deck(`# Caption {#ID-cap${step}}`));
      expect(height(later, 'a-cap')).toBeCloseTo(height(early, 'a-cap'), 9);
    }
    const body = await built(deck('Some text {#ID-cap step=-1}'));
    const plain = await built(deck('Some text {#ID-cap}'));
    expect(height(body, 'b-cap')).toBeCloseTo(height(plain, 'b-cap'), 9);
  });

  it('takes its own font_size or a class, as at any other step; captionSize is refused', async () => {
    const own = await built(deck('# Caption {#ID-cap step=-1 font-size=50}'));
    const later = await built(deck('# Caption {#ID-cap step=1 font-size=50}'));
    expect(height(own, 'a-cap')).toBeCloseTo(height(later, 'a-cap'), 9);
    expect(() => new LayoutConfig({ captionSize: 26 } as never)).toThrow(/captionSize is no longer a layout setting: a caption of a tile \(step=-1\) has the size of the same text at any other step/);
  });
});
