import { beforeAll, describe, expect, it } from 'vitest';
import type { Mobject } from 'manim-web';
import { MarkupParser } from '../src/markup/parser';
import { MarkupSlide, SlideBuilder } from '../src/markup/slide';
import { FocusOp, Presenter, PresenterConfig } from '../src/runtime';
import { printPages } from '../src/player/print';
import { element, installFakeCanvas } from './helpers/slides';

beforeAll(installFakeCanvas);

/** A deck built and played, with sequential steps: its root slide and the presenter. */
async function deck(source: string): Promise<{ root: MarkupSlide; presenter: Presenter }> {
  const root = new SlideBuilder().build(new MarkupParser().parse(source, { steps: 'sequential' })) as MarkupSlide;
  const presenter = new Presenter({ config: new PresenterConfig({}) });
  await presenter.play(root);
  return { root, presenter };
}

const parse = (body: string) => new MarkupParser().parse(`::: slide {#s}\n${body}\n:::`, { steps: 'sequential' });

/** An element's box in its slide's coordinates, from the top-left corner, y downward. */
const box = (slide: MarkupSlide, obj: Mobject) => ({
  left: obj.getLeft()[0] + slide.width / 2,
  right: obj.getRight()[0] + slide.width / 2,
  top: slide.height / 2 - obj.getTop()[1],
  bottom: slide.height / 2 - obj.getBottom()[1],
});

/** A thread three views long: three blocks, each a little under a view tall, the viewport following them. */
const thread = [
  '[[rectangle: #a width=4 height=7]]',
  '',
  '[[rectangle: #b width=4 height=7 step=+]]',
  '[[move-viewport: below=#a]]',
  '',
  '[[rectangle: #c width=4 height=7 step=+]]',
  '[[move-viewport: top-aligned=#c]]',
].join('\n');

describe('a viewport that moves', () => {
  it('goes where its relation says, the other axis kept, and makes the canvas the union of its views', async () => {
    const { root } = await deck(`::: slide {#s}\n${thread}\n:::`);
    const [a, c] = ['a', 'c'].map((id) => box(root, element(root, id)));
    expect(root.views.map((view) => view.step)).toEqual([0, 1, 2]);
    expect(root.views[1].x).toBeCloseTo(0, 6);
    expect(root.views[1].y).toBeCloseTo(a.bottom, 6);
    expect(root.views[2].y).toBeCloseTo(c.top, 6);
    // The first view keeps its size; the canvas grows to the last view's bottom.
    expect(root.viewSize).toEqual([16, 9]);
    expect(root.width).toBeCloseTo(16, 6);
    expect(root.height).toBeCloseTo(c.top + 9, 6);
    // The coordinates do not change: the first block is still a margin from the top-left corner.
    expect(a.top).toBeCloseTo(0.65, 6);
    expect(a.left).toBeCloseTo(0.65, 6);
  });

  it('takes at=, dx and dy, and buff only with a direction', async () => {
    const { root } = await deck(`::: slide {#s}\n[[rectangle: #a width=4 height=7]]\n\n[[move-viewport: at=top-left:#VIEWPORT.left step=+]]\n\n[[move-viewport: dy=2 step=+]]\n:::`);
    expect(root.views.map((view) => view.y)).toEqual([0, 4.5, 6.5]);
    expect(() => parse('[[move-viewport: buff=1 dy=2 step=1]]')).toThrow(/buff requires a direction/);
    expect(() => parse('A {#a}\n\n[[move-viewport: below=#a above=#a step=1]]')).toThrow(/below and above cannot be combined/);
  });

  it('refuses a move without a placement, two moves at one step, and a view above or left of the first', async () => {
    expect(() => parse('[[move-viewport: step=+]]')).toThrow(/needs a placement/);
    expect(() => parse('A {#a}\n\n[[move-viewport: below=#a step=+]]\n[[move-viewport: dy=1]]')).toThrow(/Two viewport moves at step 1/);
    expect(() => parse('[[move-viewport: below=#nothing step=+]]')).toThrow(/Unknown move-viewport reference #nothing/);
    expect(() => parse('A {#a}\n\n[[move-viewport: baseline-aligned=#a step=+]]')).toThrow(/a viewport has no baseline/);
    await expect(deck('::: slide {#s}\n[[move-viewport: dy=-1 step=+]]\n:::')).rejects.toThrow(/above the slide's first view/);
  });

  it('gives #BOTTOM and the other names of the slide the view of each element\'s step', async () => {
    const { root } = await deck(`::: slide {#s}\n${thread}\n\n[note]{#n .x above-left-of=#BOTTOMRIGHT step=+}\n:::`.replace(' .x', ''));
    const note = box(root, element(root, 'n'));
    // The note comes at step 3, with the third view: at its bottom-right corner, a margin in.
    const view = root.views[2];
    expect(note.bottom).toBeCloseTo(view.y + 9 - 0.65, 6);
    expect(note.right).toBeCloseTo(16 - 0.65, 6);
  });

  it('makes an element placed against the viewport of a step wait for what its moves name', async () => {
    // The note is written before #c, which the move of its step is placed against.
    const source = `::: slide {#s}\n[[rectangle: #a width=4 height=7]]\n\n[note]{#n below=#TOP step=2}\n\n[[rectangle: #c width=4 height=7 step=2]]\n[[move-viewport: top-aligned=#c step=2]]\n:::`;
    const { root } = await deck(source);
    expect(box(root, element(root, 'n')).top).toBeCloseTo(root.views[1].y + 0.65, 6);
    // Placed against the viewport its own move is placed against: a cycle.
    await expect(deck('::: slide {#s}\n[note]{#n above=#BOTTOM step=+}\n[[move-viewport: below=#n]]\n:::')).rejects.toThrow(/placed against the viewport of that step/);
  });

  it('shows its whole extent on the parent, at the scale the include gives its first view', async () => {
    const { root } = await deck(`::: slide {#p}\n[[include: #s width=8]]\n\n[under]{#u below=#s}\n:::\n::: slide {#s}\n${thread}\n:::`);
    const child = root.children[0] as MarkupSlide;
    const tile = child.viewport as unknown as Mobject;
    expect(tile.getWidth()).toBeCloseTo(8, 6);
    expect(tile.getHeight()).toBeCloseTo((8 * child.height) / 16, 6);
    // What follows the tile goes under the whole thread.
    expect(box(root, element(root, 'u')).top).toBeGreaterThan(box(root, tile).bottom);
  });

  it('pans the camera at its step, back to its view on a return, and prints a page per view', async () => {
    const { root, presenter } = await deck(`::: slide {#s}\n${thread}\n:::`);
    const clips = presenter.history.clips;
    const pans = clips.filter((clip) => clip.ops.some((op) => op instanceof FocusOp && op.source === op.destination));
    expect(pans).toHaveLength(2);
    // The camera at each stop: its center moves down by the views' offsets.
    const centers = clips.map((_, index) => presenter.history.cameraAt(index)?.center[1] as number);
    const first = centers[0];
    expect(centers[clips.length - 1]).toBeCloseTo(first - root.views[2].y, 6);
    expect(clips.map((clip) => clip.view)).toEqual([0, 1, 2]);
    // Played back, the slide's camera target is the view of the stop the scene shows.
    const ctx = presenter.contexts.get(root)!;
    for (const index of [0, 1, 2]) {
      presenter.history.restore(index);
      expect(presenter.cameraTarget(ctx).center[1]).toBeCloseTo(presenter.history.cameraAt(index)!.center[1], 6);
    }
    const navigation = presenter.navigation();
    expect(printPages(navigation, 'stages')).toHaveLength(3);
    expect(printPages(navigation, 'slides')).toHaveLength(3);
  });

  it('comes back from a child to the view it was visited from, its tile in the corner of that view', async () => {
    const source = `::: slide {#s}\n${thread}\n\n[[include: #aside width=3 above-left-of=#BOTTOMRIGHT]]\n:::\n::: slide {#aside}\nAside\n:::`;
    const { root, presenter } = await deck(source);
    const clips = presenter.history.clips;
    const back = clips.findIndex((clip) => clip.kind === 'return');
    expect(back).toBeGreaterThan(0);
    // The camera on return is the one of the last pan's stop, on the third view.
    const panned = presenter.history.cameraAt(back - 2) as { center: number[]; width: number };
    const returned = presenter.history.cameraAt(back) as { center: number[]; width: number };
    expect(returned.center[1]).toBeCloseTo(panned.center[1], 6);
    expect(returned.width).toBeCloseTo(panned.width, 6);
    // The tile stands in the bottom-right corner of the view of its visit.
    const tile = box(root, root.children[0].viewport as unknown as Mobject);
    expect(tile.bottom).toBeCloseTo(root.views[2].y + 9 - 0.65, 6);
  });

  it('leaves a slide that never moves its viewport as it was', async () => {
    const { root, presenter } = await deck('::: slide {#s}\nText {#t}\n\n[note]{#n above-left-of=#BOTTOMRIGHT step=+}\n:::');
    expect([root.width, root.height]).toEqual([16, 9]);
    expect(root.cameraView(0)).toBeNull();
    expect(root.viewCount).toBe(1);
    expect(box(root, element(root, 'n')).bottom).toBeCloseTo(9 - 0.65, 6);
    expect(printPages(presenter.navigation(), 'slides')).toHaveLength(1);
  });
});
