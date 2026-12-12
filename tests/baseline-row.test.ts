import { beforeAll, describe, expect, it } from 'vitest';
import type { Mobject } from 'manim-web';
import { MarkupParser } from '../src/markup/parser';
import { ElementSpec, type SlideItem } from '../src/markup/ast';
import { textLines } from '../src/markup/text';
import { built, element, installFakeCanvas } from './helpers/slides';

beforeAll(installFakeCanvas);

/** Three pictures in a row whose bottoms differ: a circle, a rectangle and an icon. */
const PICTURES = [
  '[[circle: #browser at=center:(3,5.6) radius=0.6]]',
  '[[rectangle: #dns at=center:(8,5.6) width=2 height=1]]',
  '[[icon: server #web at=center:(13,5.6) size=1.6]]',
].join('\n');
const STYLES = '::: styles\nsmall: font-size=20\n:::\n';
/** A deck whose slide holds the pictures and these labels, each a paragraph of its own. */
const deck = (labels: string[], styles = '') => `${STYLES.replace(':::\n', `${styles}\n:::\n`)}::: slide {#s width=16 height=9}\n${PICTURES}\n\n${labels.join('\n\n')}\n:::`;
const parse = (labels: string[], styles = '') => new MarkupParser().parse(deck(labels, styles));
const byId = (items: SlideItem[], id: string) => items.find((item): item is ElementSpec => item instanceof ElementSpec && item.id === id)!;
const baseline = (obj: Mobject) => textLines(obj)!.first;

const UNDER = [
  '[browser]{#first .small below=#browser buff=0.2}',
  '[name server]{#second .small below=#dns baseline-aligned=#first}',
  '[web server]{#third .small below=#web baseline-aligned=#first}',
];

describe('labels of a row share a baseline under pictures', () => {
  it('below= with baseline-aligned= centers each label under its picture on one baseline', async () => {
    const s = await built(deck(UNDER));
    for (const id of ['second', 'third']) expect(baseline(element(s, id))).toBeCloseTo(baseline(element(s, 'first')), 6);
    for (const [label, picture] of [['first', 'browser'], ['second', 'dns'], ['third', 'web']]) {
      expect(element(s, label).getCenter()[0]).toBeCloseTo(element(s, picture).getCenter()[0], 6);
    }
    // The first label stands buff below its picture, as a label placed by below= alone.
    expect(element(s, 'first').getTop()[1]).toBeLessThan(element(s, 'browser').getBottom()[1]);
    // The pictures' bottoms differ: by below= alone the labels would not share a baseline.
    const alone = await built(deck(UNDER.map((label) => label.replace(' baseline-aligned=#first', ''))));
    expect(Math.abs(baseline(element(alone, 'third')) - baseline(element(alone, 'first')))).toBeGreaterThan(0.05);
  });

  it('above= with baseline-aligned= does likewise over the pictures', async () => {
    const s = await built(deck([
      '[browser]{#first .small above=#browser buff=0.2}',
      '[name server]{#second .small above=#dns baseline-aligned=#first}',
      '[web server]{#third .small above=#web baseline-aligned=#first}',
    ]));
    for (const id of ['second', 'third']) expect(baseline(element(s, id))).toBeCloseTo(baseline(element(s, 'first')), 6);
    for (const [label, picture] of [['first', 'browser'], ['second', 'dns'], ['third', 'web']]) {
      expect(element(s, label).getCenter()[0]).toBeCloseTo(element(s, picture).getCenter()[0], 6);
    }
    expect(element(s, 'first').getBottom()[1]).toBeGreaterThan(element(s, 'browser').getTop()[1]);
  });

  it('waits for both the picture and the text it is aligned with', async () => {
    // The label is written before the text whose baseline it takes.
    const s = await built(deck([
      '[name server]{#second .small below=#dns baseline-aligned=#first}',
      '[browser]{#first .small below=#browser buff=0.2}',
    ]));
    expect(baseline(element(s, 'second'))).toBeCloseTo(baseline(element(s, 'first')), 6);
    expect(element(s, 'second').getCenter()[0]).toBeCloseTo(element(s, 'dns').getCenter()[0], 6);
  });

  it('refuses buff= with the pair, naming the line', () => {
    const labels = [UNDER[0], '[name server]{#second .small below=#dns baseline-aligned=#first buff=0.3}'];
    const line = deck(labels).split('\n').findIndex((text) => text.includes('#second')) + 1;
    expect(() => parse(labels)).toThrow(new RegExp(`^Line ${line}: buff= is the space that below= keeps from #dns, but baseline-aligned= sets the height of this element, so buff= has nothing to set: drop it \\(dy= moves the element down from where baseline-aligned= puts it\\)$`));
    expect(() => parse([UNDER[0], '[name server]{#second above=#dns baseline-aligned=#first buff=0.3}'])).toThrow(/buff= is the space that above= keeps from #dns, but baseline-aligned= sets the height/);
  });

  it('still refuses baseline-aligned= with the other vertical placements', () => {
    for (const other of ['top-aligned=#dns', 'bottom-aligned=#dns', 'y=6', 'below-right-of=#dns']) {
      expect(() => parse([UNDER[0], `[name server]{#second ${other} baseline-aligned=#first}`])).toThrow(/cannot be combined/);
    }
    expect(() => parse([UNDER[0], '[name server]{#second top-aligned=#dns baseline-aligned=#first}'])).toThrow(/top-aligned and baseline-aligned cannot be combined: each sets the vertical position\. Keep one of them$/);
    expect(() => parse([UNDER[0], '[name server]{#second below=#dns top-aligned=#dns baseline-aligned=#first}'])).toThrow(/cannot be combined: each sets the vertical position/);
    expect(() => parse([UNDER[0], '[name server]{#second at=center:#dns baseline-aligned=#first}'])).toThrow(/at= cannot be combined with baseline-aligned/);
  });

  it('takes a direction from a style to center a label whose own baseline-aligned= sets its height', async () => {
    const styles = 'under: below=#LAST buff=0.4 color=gray';
    const items = parse([UNDER[0], '[[circle: #dot at=center:(8,2) radius=0.3]]\n\n[name server]{#second .under baseline-aligned=#first}'], styles).slides[0].items;
    // The style's direction centers it, and its buff, with nothing to set, gives way.
    expect(byId(items, 'second').attributes).toEqual({ id: 'second', color: 'gray', below: '#dot', 'baseline-aligned': '#first' });
    // A direction of its own sets the height: a style's baseline-aligned= gives way to it.
    const own = parse([UNDER[0], '[name server]{#second .row below=#dns}'], 'row: baseline-aligned=#first').slides[0].items;
    expect(byId(own, 'second').attributes).toEqual({ id: 'second', below: '#dns' });
    // A style that gives the pair gives both, without its buff.
    const both = parse([UNDER[0], '[name server]{#second .row}'], 'row: below=#dns baseline-aligned=#first buff=0.2').slides[0].items;
    expect(byId(both, 'second').attributes).toEqual({ id: 'second', below: '#dns', 'baseline-aligned': '#first' });
    const s = await built(deck([UNDER[0], '[name server]{#second .small .row}'], 'row: below=#dns baseline-aligned=#first buff=0.2'));
    expect(baseline(element(s, 'second'))).toBeCloseTo(baseline(element(s, 'first')), 6);
    expect(element(s, 'second').getCenter()[0]).toBeCloseTo(element(s, 'dns').getCenter()[0], 6);
  });
});
