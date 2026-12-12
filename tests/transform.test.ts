import { beforeAll, describe, expect, it } from 'vitest';
import type { Mobject } from 'manim-web';
import { MarkupParser } from '../src/markup/parser';
import { SlideBuilder, type MarkupSlide } from '../src/markup/slide';
import { PlayOp, Presenter, PresenterConfig } from '../src/runtime';
import { element, installFakeCanvas } from './helpers/slides';

beforeAll(installFakeCanvas);

/** Two groups of shapes, the second shown by a transform of the first at step 2. */
const DECK = [
  '::: slide {#s}',
  '::: group {#runs x=0 y=1 step=1}',
  '[[rectangle: x=0 y=0 width=1 height=0.5]]',
  '[[rectangle: x=1.2 y=0 width=1 height=0.5]]',
  ':::',
  '::: group {#runs-case1 x=-6 y=1 step=2}',
  '[[rectangle: x=0 y=0 width=1 height=0.5]]',
  '[[rectangle: x=1.2 y=0 width=1 height=0.5]]',
  ':::',
  '[[transform: #runs -> #runs-case1, step=2]]',
  ':::',
].join('\n');

describe('a transform into an element not shown yet', () => {
  it('reports its target among the objects it changes', async () => {
    const s = new SlideBuilder().build(new MarkupParser().parse(DECK)) as MarkupSlide;
    const presenter = new Presenter({ config: new PresenterConfig({}) });
    await presenter.play(s);
    const target = element(s, 'runs-case1');
    expect(presenter.history.clips.some((clip) => clip.ops.some((op) => op instanceof PlayOp && op.touched().includes(target)))).toBe(true);
  });

  it('moves the same way when played again after being played backwards', async () => {
    const s = new SlideBuilder().build(new MarkupParser().parse(DECK)) as MarkupSlide;
    const presenter = new Presenter({ config: new PresenterConfig({}) });
    await presenter.play(s);
    const source = element(s, 'runs');
    // The clip of step 2: the last one whose play changes the source.
    const touches = (clip: (typeof presenter.history.clips)[number]) => clip.ops.some((op) => op instanceof PlayOp && op.touched().includes(source));
    const index = presenter.history.clips.map(touches).lastIndexOf(true);
    const op = presenter.history.clips[index].ops.find((candidate) => candidate instanceof PlayOp && candidate.touched().includes(source)) as PlayOp;
    const halfway = (): number => {
      presenter.history.restore(index - 1);
      op.reset();
      op.begin();
      op.interpolate(0.5);
      return source.position.x;
    };
    const first = halfway();
    // Backwards, as the player does: from the clip's start, driven from 1 down to 0, then settled there.
    presenter.history.restore(index - 1);
    op.reset();
    op.begin();
    op.interpolate(1);
    op.interpolate(0);
    presenter.history.restore(index - 1);
    // Forwards again: the source is half way to the target, as the first time.
    const again = halfway();
    expect(again).toBeCloseTo(first, 6);
    presenter.history.restore(index - 1);
    const start = source.position.x;
    presenter.history.restore(index);
    expect(Math.abs(first - start)).toBeGreaterThan(1);
  });

  it('leaves its source at its own place at a stop before it is shown, right after recording', async () => {
    // The first stop restored once the deck is recorded: the source, hidden there, is where it is first shown, not morphed into the target.
    const corner = async (stop: number) => {
      const s = new SlideBuilder().build(new MarkupParser().parse(DECK)) as MarkupSlide;
      const presenter = new Presenter({ config: new PresenterConfig({}) });
      await presenter.play(s);
      presenter.history.restore(stop);
      const source = element(s, 'runs');
      return [source.getLeft()[0], source.getTop()[1]];
    };
    const shown = await corner(1);
    const before = await corner(0);
    expect(before[0]).toBeCloseTo(shown[0], 6);
    expect(before[1]).toBeCloseTo(shown[1], 6);
  });

  it('shows its target while fading it in, not only at the end', async () => {
    const s = new SlideBuilder().build(new MarkupParser().parse(DECK)) as MarkupSlide;
    const presenter = new Presenter({ config: new PresenterConfig({}) });
    await presenter.play(s);
    const source = element(s, 'runs');
    const target = element(s, 'runs-case1');
    const touches = (clip: (typeof presenter.history.clips)[number]) => clip.ops.some((op) => op instanceof PlayOp && op.touched().includes(source));
    const index = presenter.history.clips.map(touches).lastIndexOf(true);
    const op = presenter.history.clips[index].ops.find((candidate) => candidate instanceof PlayOp && candidate.touched().includes(source)) as PlayOp;
    const ctx = presenter.contexts.get(s);
    presenter.history.restore(index - 1);
    expect(ctx?.mobjects.includes(target)).toBe(false);
    op.reset();
    op.begin();
    op.interpolate(0.5);
    expect(ctx?.mobjects.includes(source)).toBe(true);
    expect(ctx?.mobjects.includes(target)).toBe(true);
  });
});

describe('a transform with copy=true', () => {
  const COPY_DECK = DECK.replace('[[transform: #runs -> #runs-case1, step=2]]', '[[transform: #runs -> #runs-case1, step=2, copy=true]]');

  async function played() {
    const s = new SlideBuilder().build(new MarkupParser().parse(COPY_DECK)) as MarkupSlide;
    const presenter = new Presenter({ config: new PresenterConfig({}) });
    await presenter.play(s);
    const source = element(s, 'runs');
    const target = element(s, 'runs-case1');
    const index = presenter.history.clips.findIndex((clip) => clip.ops.some((op) => op instanceof PlayOp && op.offstage().includes(target)));
    const op = presenter.history.clips[index].ops.find((candidate) => candidate instanceof PlayOp && candidate.offstage().includes(target)) as PlayOp;
    const copy = op.offstage().find((mob) => mob !== target) as Mobject;
    return { s, presenter, source, target, index, op, copy, ctx: presenter.contexts.get(s) };
  }

  it('leaves the element shown where it was, and shows the target', async () => {
    const { presenter, source, target, index, copy, ctx } = await played();
    presenter.history.restore(index - 1);
    const before = source.getCenter()[0];
    presenter.history.restore(index);
    expect(ctx?.mobjects.includes(source)).toBe(true);
    expect(ctx?.mobjects.includes(target)).toBe(true);
    expect(ctx?.mobjects.includes(copy)).toBe(false);
    expect(source.getCenter()[0]).toBeCloseTo(before, 6);
  });

  it('moves the copy, not the element, the same way after a backward replay', async () => {
    const { presenter, source, index, op, copy } = await played();
    const halfway = (): [number, number] => {
      presenter.history.restore(index - 1);
      op.reset();
      op.begin();
      op.interpolate(0.5);
      return [copy.position.x, source.position.x];
    };
    const [first, sourceFirst] = halfway();
    presenter.history.restore(index - 1);
    op.reset();
    op.begin();
    op.interpolate(1);
    op.interpolate(0);
    presenter.history.restore(index - 1);
    const [again, sourceAgain] = halfway();
    expect(again).toBeCloseTo(first, 6);
    expect(sourceAgain).toBeCloseTo(sourceFirst, 6);
    presenter.history.restore(index - 1);
    expect(Math.abs(first - source.position.x)).toBeGreaterThan(1);
  });

  it('takes only true or false', () => {
    expect(() => new SlideBuilder().build(new MarkupParser().parse(COPY_DECK.replace('copy=true', 'copy=yes')))).toThrow(/copy must be true or false/);
  });
});

describe('copies and a transform of one element at one step', () => {
  const SPLIT = (first: string, second: string) => [
    '::: slide {#s}',
    '[[rectangle: #a x=0 y=0 width=1 height=0.5]]',
    '[[rectangle: #b x=-4 y=0 width=1 height=0.5 step=1]]',
    '[[rectangle: #c x=4 y=0 width=1 height=0.5 step=1]]',
    first,
    second,
    ':::',
  ].join('\n');
  const COPY = '[[transform: #a -> #b, step=1, copy=true]]';
  const MOVE = '[[transform: #a -> #c, step=1]]';

  it('copies the element to one target and transforms it into another, in either order', async () => {
    for (const [first, second] of [[COPY, MOVE], [MOVE, COPY]]) {
      const s = new SlideBuilder().build(new MarkupParser().parse(SPLIT(first, second))) as MarkupSlide;
      const presenter = new Presenter({ config: new PresenterConfig({}) });
      await presenter.play(s);
      const ctx = presenter.contexts.get(s);
      presenter.history.restore(presenter.history.clips.length - 1);
      expect(ctx?.mobjects.includes(element(s, 'a'))).toBe(false);
      expect(ctx?.mobjects.includes(element(s, 'b'))).toBe(true);
      expect(ctx?.mobjects.includes(element(s, 'c'))).toBe(true);
    }
  });

  it('may copy one element twice', () => {
    expect(() => new SlideBuilder().build(new MarkupParser().parse(SPLIT(COPY, '[[transform: #a -> #c, step=1, copy=true]]')))).not.toThrow();
  });

  it('still refuses two transforms that replace the element', () => {
    expect(() => new SlideBuilder().build(new MarkupParser().parse(SPLIT(MOVE, '[[transform: #a -> #b, step=1]]')))).toThrow(/changed twice|must be visible/);
  });
});
