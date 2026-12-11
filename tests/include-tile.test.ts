import { beforeAll, describe, expect, it } from 'vitest';
import type { Mobject } from 'manim-web';
import { ASTTransformer, MarkupParser } from '../src/markup/parser';
import { SlideBuilder } from '../src/markup/slide';
import { Presenter, PresenterConfig, type SlideContext } from '../src/runtime';
import { LINKED_OBJECTS } from '../src/links';
import type { MarkupSlide } from '../src/markup/slide';
import { built, element, installFakeCanvas, slide } from './helpers/slides';

beforeAll(installFakeCanvas);

/** The frame of the slide's only include. */
const tile = (from: MarkupSlide) => [...from.components.values()][0].viewport as unknown as Mobject & { _style: { strokeOpacity?: number } };
const bounds = (obj: Mobject) => ({ left: obj.getLeft()[0], right: obj.getRight()[0], top: obj.getTop()[1], bottom: obj.getBottom()[1] });
const parse = (body: string) => new MarkupParser().parse(`::: slide {#s}\n${body}\n:::\n\n::: slide {#c}\n:::`);

describe('the tile of an include', () => {
  it('takes a name of its own after the slide it shows, which stands for its frame', async () => {
    // As a box names itself: the slide shown, then the tile's own name. This one spans (0,0) to (4,-2.25).
    for (const include of ['[[include: #c, #tile, x=8 y=4.5 width=4]]', '[[include: #c #tile x=8 y=4.5 width=4]]']) {
      const s = await slide('width=16 height=9', `${include}\n\n[[rectangle: #r width=2 height=1 below-right-of=#tile buff=0]]\n\n[[circle: #o radius=0.5 at=center:#tile.center]]`);
      expect(bounds(element(s, 'r'))).toMatchObject({ left: expect.closeTo(4, 6), top: expect.closeTo(-2.25, 6) });
      expect(element(s, 'o').getCenter()[0]).toBeCloseTo(2, 6);
      expect(element(s, 'o').getCenter()[1]).toBeCloseTo(-1.125, 6);
    }
    // The child's id still names it as well.
    const s = await slide('width=16 height=9', '[[include: #c, #tile, x=8 y=4.5 width=4]]\n\n[[rectangle: #r width=2 height=1 below-right-of=#c buff=0]]');
    expect(bounds(element(s, 'r')).left).toBeCloseTo(4, 6);
  });

  it('places by its name whatever refers to it, written before or after it, in a group or in a grid', async () => {
    // Written before the include, beside it and aligned with it, and inside a group.
    const s = await slide('width=16 height=9', [
      '[Above]{#above above=#tile left-aligned=#tile buff=0.2}',
      '[[include: #c, #tile, x=4 y=3 width=4]]',
      '[Beside]{#beside right-of=#tile top-aligned=#tile buff=0.3}',
      '::: group {#g x=1 y=7}',
      '[[rectangle: #member width=1 height=1 below=#tile right-aligned=#tile buff=0]]',
      ':::',
    ].join('\n\n'));
    // The tile spans x 4 to 8 and y 3 to 5.25 of the slide, (-4,1.5) to (0,-0.75) from its center.
    const t = bounds(tile(s));
    expect([t.left, t.right, t.top, t.bottom]).toEqual([expect.closeTo(-4, 6), expect.closeTo(0, 6), expect.closeTo(1.5, 6), expect.closeTo(-0.75, 6)]);
    expect(bounds(element(s, 'above')).left).toBeCloseTo(t.left, 6);
    expect(bounds(element(s, 'above')).bottom).toBeGreaterThan(t.top);
    expect(bounds(element(s, 'beside')).left).toBeCloseTo(t.right + 0.3, 6);
    expect(bounds(element(s, 'beside')).top).toBeCloseTo(t.top, 6);
    expect(bounds(element(s, 'member')).right).toBeCloseTo(t.right, 6);
    expect(bounds(element(s, 'member')).top).toBeCloseTo(t.bottom, 6);
    // A tile of a grid, by its name.
    const grid = await slide('width=16 height=9', '::: grid {#g columns=2 column-width=3 gap=0.5 x=2 y=1.5}\n[[include: #c, #first]]\n[[include: #d]]\n:::\n\n[Under the first]{#under below=#first left-aligned=#first buff=0.2}');
    const first = [...grid.components.values()][0].viewport as unknown as Mobject;
    expect(bounds(element(grid, 'under')).left).toBeCloseTo(bounds(first).left, 6);
    expect(bounds(element(grid, 'under')).top).toBeLessThan(bounds(first).bottom);
  });

  it('is what an animation names by the tile name; an arrow ends on no tile, by either name', () => {
    const document = new MarkupParser().parse('::: slide {#r}\n[[include: #c, #tile, x=0 y=0 width=4]]\n[[animate: #tile, step=1, x=3]]\n:::\n::: slide {#c}\nx\n:::');
    expect(new ASTTransformer().plan(document.slides[0])[0].changes[0]).toMatchObject({ action: 'animate', target: 'c' });
    for (const end of ['#tile', '#c']) {
      expect(() => new MarkupParser().parse(`::: slide {#r}\n[A]{#a x=1 y=1}\n\n[[include: #c, #tile, x=8 y=4 width=4]]\n\n[[arrow: #a -> ${end}]]\n:::\n::: slide {#c}\nx\n:::`)).toThrow(/Unknown arrow endpoint/);
    }
  });

  it('is named once, by a name no element or other include of the slide has', () => {
    expect(() => parse('[[include: #c, #tile]]\n\n[[rectangle: #tile width=1 height=1]]')).toThrow(/#tile names both an element and the tile of #c/);
    expect(() => new MarkupParser().parse('::: slide {#s}\n[[include: #c, #t]]\n[[include: #d, #t]]\n:::\n::: slide {#c}\n:::\n::: slide {#d}\n:::')).toThrow(/duplicate tile name "t"/);
    expect(() => new MarkupParser().parse('::: slide {#s}\n[[include: #c, #d]]\n[[include: #d]]\n:::\n::: slide {#c}\n:::\n::: slide {#d}\n:::')).toThrow(/names the tile of #c and the included slide #d/);
    // A child written in code is referenced by nothing, so its tile takes no name.
    expect(() => parse('[[include: Orbit, #tile]]')).toThrow(/only an include of a slide of the deck names its tile/);
  });

  it('is a link with href=', async () => {
    const s = await slide('width=16 height=9', '[[include: #c, #tile, x=8 y=4.5 width=4 href=#slide=c]]');
    expect(LINKED_OBJECTS.get(tile(s))).toBe('#slide=c');
    const plain = await slide('width=16 height=9', '[[include: #c x=8 y=4.5 width=4]]');
    expect(LINKED_OBJECTS.has(tile(plain))).toBe(false);
    expect(() => parse('[[include: #c href=javascript:alert(1)]]')).toThrow(/Unsupported link target/);
  });

  it('shows its frame in the color it is given, two units wide unless stroke-width says otherwise', async () => {
    const hidden = await slide('width=16 height=9', '[[include: #c x=8 y=4.5 width=4]]');
    expect(tile(hidden)._style.strokeOpacity).toBe(0);
    const shown = await slide('width=16 height=9', '[[include: #c x=8 y=4.5 width=4 color=RED]]');
    expect(tile(shown)._style.strokeOpacity).toBe(1);
    expect(tile(shown).strokeWidth).toBe(2);
    expect(tile(shown).color.toLowerCase()).toBe('#fc6255');
    const thin = await slide('width=16 height=9', '[[include: #c x=8 y=4.5 width=4 color=GRAY stroke-width=1]]');
    expect(tile(thin).strokeWidth).toBe(1);
    // The include style frames every tile; an include's own color wins.
    const styled = await built('::: styles\ninclude: color=GRAY stroke-width=1\n:::\n::: slide {#s width=16 height=9}\n[[include: #c x=8 y=4.5 width=4]]\n:::');
    expect(tile(styled)._style.strokeOpacity).toBe(1);
    expect(tile(styled).strokeWidth).toBe(1);
    expect(() => parse('[[include: #c color=nocolor]]')).toThrow();
    expect(() => parse('[[include: #c color=RED stroke-width=-1]]')).toThrow(/stroke-width must be nonnegative/);
  });

  it('draws its frame over the pages of the children inside its parent, an unframed tile staying under them', async () => {
    const page = (id: string) => `::: slide {#${id}}\n[[rectangle: #sheet-${id} at=center:(8,4.5) width=16 height=9 color=WHITE fill-color=WHITE fill-opacity=1]]\n:::`;
    const document = new MarkupParser().parse(`::: slide {#a}\n[[include: #b at=center:(8,4.5) width=4 color=RED preview]]\n[[include: #c at=center:(8,4.5) width=4 preview]]\n:::\n${page('b')}\n${page('c')}`);
    const root = new SlideBuilder().build(document);
    const presenter = new Presenter({ config: new PresenterConfig({}) });
    await presenter.prepare(root);
    presenter.prepareRender(800, 450, { min: [-100, -100, 0], max: [100, 100, 0] }, 16);
    // The orders of what draws (meshes and lines; the groups that hold them draw nothing).
    const orders = (object: { traverse: (visit: (node: { renderOrder: number; geometry?: unknown }) => void) => void }) => {
      const found: number[] = [];
      object.traverse((node) => {
        if (node.geometry) found.push(node.renderOrder);
      });
      return found;
    };
    const [b, c] = root.children;
    const inside = [b, c].flatMap((child) => orders((presenter.contexts.get(child) as SlideContext).display.group));
    const framed = orders((b.viewport as unknown as Mobject).getThreeObject());
    const plain = orders((c.viewport as unknown as Mobject).getThreeObject());
    expect(Math.min(...framed)).toBeGreaterThan(Math.max(...inside));
    expect(Math.max(...plain)).toBeLessThan(Math.min(...inside));
  });
});
