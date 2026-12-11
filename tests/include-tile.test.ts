import { beforeAll, describe, expect, it } from 'vitest';
import type { Mobject } from 'manim-web';
import { MarkupParser } from '../src/markup/parser';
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
});
