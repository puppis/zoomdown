import { beforeAll, describe, expect, it } from 'vitest';
import { MarkupParser } from '../src/markup/parser';
import { SlideBuilder, type MarkupSlide } from '../src/markup/slide';
import { PlayOp, Presenter, PresenterConfig } from '../src/runtime';
import { element, installFakeCanvas } from './helpers/slides';

beforeAll(installFakeCanvas);

/** Two groups of shapes, the second shown by a transform of the first at step 2. */
const DECK = [
  '::: slide {#s}',
  '::: {.group #runs x=0 y=1 step=1}',
  '[[rectangle: x=0 y=0 width=1 height=0.5]]',
  '[[rectangle: x=1.2 y=0 width=1 height=0.5]]',
  ':::',
  '::: {.group #runs-case1 x=-6 y=1 step=2}',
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
