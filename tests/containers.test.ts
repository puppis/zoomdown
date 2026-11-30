import { beforeAll, describe, expect, it } from 'vitest';
import type { Mobject } from 'manim-web';
import { MarkupParser } from '../src/markup/parser';
import { SlideBuilder, type MarkupSlide } from '../src/markup/slide';
import { PlayOp, Presenter, PresenterConfig } from '../src/runtime';
import { element, installFakeCanvas } from './helpers/slides';

beforeAll(installFakeCanvas);

/** A deck of one slide with this body, recorded to its last step. */
async function recorded(body: string, steps?: 'sequential'): Promise<{ s: MarkupSlide; presenter: Presenter }> {
  const s = new SlideBuilder().build(new MarkupParser().parse(`::: slide {#s}\n${body}\n:::`, steps ? { steps } : {})) as MarkupSlide;
  const presenter = new Presenter({ config: new PresenterConfig({}) });
  await presenter.play(s);
  return { s, presenter };
}

/** The changes of each step of a slide, as `action#target`. */
const plan = (body: string, steps?: 'sequential') => {
  const slide = new MarkupParser().parse(`::: slide {#s}\n${body}\n:::`, steps ? { steps } : {}).slides[0];
  const s = new SlideBuilder().build(new MarkupParser().parse(`::: slide {#s}\n${body}\n:::`, steps ? { steps } : {})) as MarkupSlide;
  void slide;
  return s.animationSteps.filter((step) => step.number > 0).map((step) => `${step.number}: ${step.changes.map((c) => `${c.action}#${c.target}`).join(' ')}`);
};

/** The opacity of every part of an object. */
const opacity = (obj: Mobject) => Math.max(...obj.getFamily().map((part) => part.opacity));

/** The state of the slide just before the clip whose play first changes `obj`. */
const before = (presenter: Presenter, obj: Mobject) => {
  const index = presenter.history.clips.findIndex((clip) => clip.ops.some((op) => op instanceof PlayOp && op.touched().includes(obj)));
  presenter.history.restore(index - 1);
};

const NETWORK = [
  '::: group {#net x=2 y=2}',
  '[[circle: #a x=0 y=0 radius=0.4]]',
  '[[circle: #b x=3 y=0 radius=0.4 step=2]]',
  '[[arrow: #a -> #b, #ab, step=3]]',
  ':::',
].join('\n');

describe('a group\'s members', () => {
  it('take steps of their own, on the slide\'s timeline', () => {
    expect(plan(NETWORK)).toEqual(['2: show#b', '3: show#ab']);
    // One shown with its group, or before it, changes nothing of its own.
    expect(plan('::: group {#g step=2}\nA {#a step=1}\n\nB {#b step=2}\n:::')).toEqual(['2: show#g']);
    // Hidden before the group is, a member hides on its own; after, with the group.
    expect(plan('::: group {#g step=1 hide=4}\nA {#a hide=2}\n\nB {#b hide=5}\n:::')).toEqual(['1: show#g', '2: hide#a', '4: hide#g']);
  });

  it('count on the slide\'s steps in sequence, the items after the group going on from them', () => {
    expect(plan('First {step=+}\n\n::: group {#g}\nA {#a}\n\nB {#b step=+}\n:::\n\nAfter {#after step=+}', 'sequential'))
      .toEqual(['1: show#element-1 show#g', '2: show#b', '3: show#after']);
  });

  it('wait in their group, which is drawn as a whole, until their step', async () => {
    const { s, presenter } = await recorded(NETWORK);
    const ctx = presenter.contexts.get(s);
    const b = element(s, 'b');
    expect(opacity(b)).toBe(1);
    before(presenter, b);
    expect(opacity(b)).toBe(0);
    // The group stays one object of the slide, its member in it.
    expect(ctx?.mobjects.includes(element(s, 'net'))).toBe(true);
    expect(ctx?.mobjects.includes(b)).toBe(false);
    expect(opacity(element(s, 'a'))).toBe(1);
  });

  it('are shown and hidden by directives, as any element', async () => {
    const { s } = await recorded('::: group {#g}\nA {#a}\n\nB {#b}\n:::\n\n[[hide: #b step=1]]\n[[show: #b step=2]]\n[[hide: #a step=3]]');
    expect(opacity(element(s, 'b'))).toBe(1);
    expect(opacity(element(s, 'a'))).toBe(0);
  });

  it('are refused focus-only, which is the slide\'s', () => {
    expect(() => new MarkupParser().parse('::: slide {#s}\n::: group\nA {#a focus-only}\n:::\n:::')).toThrow(/Group members cannot use focus-only/);
    expect(() => new MarkupParser().parse('::: slide {#s}\n::: group {hide=2}\nA {step=3}\n:::\n:::')).toThrow(/would appear at step 3, when its group is hidden/);
  });
});

describe('a group\'s includes and directives', () => {
  const DECK = [
    '::: group {#net x=2 y=2}',
    '[[circle: #a x=0 y=0 radius=0.4]]',
    '[[include: #child x=4 y=0 width=4]]',
    '[[animate: #a, step=2, dx=1]]',
    ':::',
    '[[animate: #net, step=3, dx=2]]',
  ].join('\n');
  const build = async (body: string) => {
    const s = new SlideBuilder().build(new MarkupParser().parse(`::: slide {#s}\n${body}\n:::\n::: slide {#child}\nC\n:::`)) as MarkupSlide;
    const presenter = new Presenter({ config: new PresenterConfig({}) });
    await presenter.play(s);
    return { s, presenter };
  };

  it('stand in its frame: an include is visited, the directives play on the slide\'s timeline', async () => {
    const parsed = new MarkupParser().parse(`::: slide {#s}\n${DECK}\n:::\n::: slide {#child}\nC\n:::`).slides[0];
    // The directive went to the slide's items, after the group.
    expect(parsed.items.map((item) => item.constructor.name)).toEqual(['GroupSpec', 'ActionSpec', 'ActionSpec']);
    const { s } = await build(DECK);
    expect(s.animationSteps.map((step) => `${step.number}: ${step.changes.map((c) => `${c.action}#${c.target}`).join(' ')}|${step.visits.join(',')}`))
      .toEqual(['2: animate#a|', '3: animate#net|', '4: |child']);
  });

  it('moves its child with it, which the camera finds where it is', async () => {
    const { s } = await build(DECK);
    const child = [...s.components.values()][0];
    const viewport = child.viewport as unknown as Mobject;
    // Placed at (6, 2) of the slide, its top-left corner, then moved 2 to the right with the group.
    expect(viewport.getLeft()[0]).toBeCloseTo(-8 + 6 + 2, 6);
    expect(viewport.getTop()[1]).toBeCloseTo(4.5 - 2, 6);
  });

  it('are refused a slide written in code, and a preview or a visit before the group shows', () => {
    const parse = (body: string) => new MarkupParser().parse(`::: slide {#s}\n${body}\n:::\n::: slide {#child}\nC\n:::`);
    expect(() => parse('::: group\n[[include: Orbit]]\n:::')).toThrow(/stands at its slide's top level/);
    expect(() => parse('::: group {step=2}\n[[include: #child preview=true]]\n:::')).toThrow(/shows a preview from the start/);
    expect(() => parse('::: group {step=2}\n[[include: #child step=1]]\n:::')).toThrow(/visited at step 1, before its group appears at step 2/);
  });
});

describe('a group\'s frame', () => {
  const build = async (body: string) => {
    const s = new SlideBuilder().build(new MarkupParser().parse(`::: slide {#s}\n${body}\n:::`)) as MarkupSlide;
    await new Presenter({ config: new PresenterConfig({}) }).play(s);
    return s;
  };

  it('has edges, corners and a center of its own, which its members are placed against', async () => {
    const s = await build('::: group {#g x=2 y=1 width=6 height=4}\n[[rectangle: #tr at=#TOPRIGHT width=1 height=1]]\n[[dot: #c at=#CENTER]]\n[[rectangle: #b above=#BOTTOM width=1 height=1 buff=0]]\n:::');
    // The group's frame spans (2,1) to (8,5) on the slide, the canvas (-6,3.5) to (0,-0.5).
    expect(element(s, 'tr').getRight()[0]).toBeCloseTo(0, 6);
    expect(element(s, 'tr').getTop()[1]).toBeCloseTo(3.5, 6);
    expect(element(s, 'c').getCenter()[0]).toBeCloseTo(-3, 6);
    expect(element(s, 'c').getCenter()[1]).toBeCloseTo(1.5, 6);
    expect(element(s, 'b').getBottom()[1]).toBeCloseTo(-0.5, 6);
  });

  it('needs a height for its bottom, its sides and its center', () => {
    expect(() => new MarkupParser().parse('::: slide {#s}\n::: group {#g}\n[[dot: #d at=#BOTTOM]]\n:::\n:::')).toThrow(/bottom edge of the group #g, whose frame needs a height/);
    expect(() => new MarkupParser().parse('::: slide {#s}\n::: group {#g}\n[[dot: #d at=#TOPRIGHT]]\n:::\n:::')).not.toThrow();
  });

  it('is in units of its own, scale of the slide\'s each, about its origin', async () => {
    const s = await build('::: group {#g x=2 y=1 scale=0.5}\n[[rectangle: #r x=2 y=2 width=4 height=2]]\n:::');
    const r = element(s, 'r');
    // Its top-left corner at (2,2) of the group: (3,2) of the slide; half as large.
    expect(r.getLeft()[0]).toBeCloseTo(-8 + 3, 6);
    expect(r.getTop()[1]).toBeCloseTo(4.5 - 2, 6);
    expect(r.getRight()[0] - r.getLeft()[0]).toBeCloseTo(2, 6);
    expect(() => new MarkupParser().parse('::: slide {#s}\n::: group {scale=0}\nA\n:::\n:::')).toThrow(/scale must be positive/);
  });
});

describe('a group\'s members referencing what is outside it', () => {
  const build = async (body: string) => {
    const s = new SlideBuilder().build(new MarkupParser().parse(`::: slide {#s}\n${body}\n:::`)) as MarkupSlide;
    await new Presenter({ config: new PresenterConfig({}) }).play(s);
    return s;
  };
  const OUTER = '[[rectangle: #box x=1 y=1 width=2 height=1]]';

  it('are placed against it, the group standing by its origin at its point', async () => {
    const s = await build(`${OUTER}\n\n::: group {#g x=6 y=1}\n[[circle: #c x=0 y=0 radius=0.5]]\n[Under the box]{#u below=#box left-aligned=#box}\n[[arrow: #c -> #box, #a]]\n:::`);
    const box = element(s, 'box');
    // #c at the group's origin, (6,1) of the slide; #u under #box, wherever the group is.
    expect(element(s, 'c').getLeft()[0]).toBeCloseTo(-8 + 6, 6);
    expect(element(s, 'c').getTop()[1]).toBeCloseTo(4.5 - 1, 6);
    expect(element(s, 'u').getLeft()[0]).toBeCloseTo(box.getLeft()[0], 6);
    expect(element(s, 'u').getTop()[1]).toBeLessThan(box.getBottom()[1]);
    // The arrow reaches the box.
    expect(element(s, 'a').getLeft()[0]).toBeLessThan(box.getRight()[0] + 0.2);
  });

  it('wait for what they reference, even placed after the group, which an at= may name', async () => {
    const s = await build(`::: group {#g at=#box.top-right dx=1}\n[Beside]{#b right-of=#late}\n:::\n\n${OUTER}\n\n[[dot: #late x=12 y=4]]`);
    expect(element(s, 'b').getLeft()[0]).toBeGreaterThan(element(s, 'late').getRight()[0]);
  });

  it('need the group placed by its origin at a point', () => {
    const parse = (body: string) => () => new MarkupParser().parse(`::: slide {#s}\n${OUTER}\n\n${body}\n:::`);
    expect(parse('::: group {#g}\n[x]{below=#box}\n:::')).toThrow(/outside the group #g, which must then stand by its origin at a point/);
    expect(parse('::: group {#g x=1 y=1 scale=2}\n[x]{below=#box}\n:::')).toThrow(/outside the group #g/);
    expect(parse('::: group {#g below=#box}\n[x]{below=#box}\n:::')).toThrow(/outside the group #g/);
    expect(parse('::: group {#g x=1 y=1}\n[x]{below=#box}\n:::')).not.toThrow();
    expect(parse('::: group {#g at=(1,1)}\n::: group {#h x=0 y=1}\n[x]{below=#box}\n:::\n:::')).not.toThrow();
    expect(parse('::: group {#g at=(1,1)}\n::: group {#h}\n[x]{below=#box}\n:::\n:::')).toThrow(/outside the group #h/);
  });
});
