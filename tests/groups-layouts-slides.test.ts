import { beforeAll, describe, expect, it } from 'vitest';
import type { Mobject } from 'manim-web';
import { MarkupParser } from '../src/markup/parser';
import { SlideBuilder, type MarkupSlide } from '../src/markup/slide';
import type { ElementSpec, SlideSpec } from '../src/markup/ast';
import { Presenter, PresenterConfig, type SlideContext } from '../src/runtime';
import { Slide } from '../src/slides';
import { element, installFakeCanvas, slide } from './helpers/slides';
import { textLines } from '../src/markup/text';

beforeAll(installFakeCanvas);

/** An element of the first slide of a parsed document, at any depth. */
function spec(document: { slides: SlideSpec[] }, id: string): ElementSpec {
  const find = (items: unknown[]): ElementSpec | undefined => {
    for (const item of items as Array<ElementSpec & { items?: unknown[]; members?: unknown[] }>) {
      if (item?.id === id) return item;
      const inner = (item?.items ? find(item.items) : undefined) ?? (item?.members ? find(item.members) : undefined);
      if (inner) return inner;
    }
    return undefined;
  };
  return find(document.slides[0].items) as ElementSpec;
}

const opacities = (obj: Mobject) => obj.getFamily().map((part) => part.opacity);

describe('a group draws its members in source order', () => {
  it('draws a filled box written before an element under it, as on the slide', async () => {
    for (const element_ of ['```python {#inner}\nprint("inside a group")\n```', 'Text inside a group {#inner}']) {
      const s = await slide('width=16 height=9', `::: group {#g x=8 y=3}\n[[box: #inner, #b, fill-color=GRAY fill-opacity=1 stroke-width=0]]\n\n${element_}\n:::`);
      const members = element(s, 'g').submobjects;
      expect(members.indexOf(element(s, 'b'))).toBeLessThan(members.indexOf(element(s, 'inner')));
    }
    // Written after it, the box draws over it, as on the slide.
    const s = await slide('width=16 height=9', '::: group {#g x=8 y=3}\nText {#inner}\n\n[[box: #inner, #b, fill-color=GRAY fill-opacity=1]]\n:::');
    const members = element(s, 'g').submobjects;
    expect(members.indexOf(element(s, 'b'))).toBeGreaterThan(members.indexOf(element(s, 'inner')));
  });
});

describe('a transform between members of a group', () => {
  const play = async (body: string) => {
    const s = new SlideBuilder().build(new MarkupParser().parse(`::: slide {#s}\n${body}\n:::`)) as MarkupSlide;
    const presenter = new Presenter({ config: new PresenterConfig({}) });
    await presenter.play(s);
    return { s, presenter, ctx: presenter.contexts.get(s) as SlideContext };
  };

  for (const [where, body] of [
    ['a group', '::: group {#g}\n[before]{#before}\n\n[after]{#after step=1}\n\n[[transform: #before -> #after, step=1]]\n:::'],
    ['a group in a grid', '::: grid {columns=2}\n::: group {#g}\n[before]{#before}\n\n[after]{#after step=1}\n\n[[transform: #before -> #after, step=1]]\n:::\n\nOther cell\n:::'],
  ] as const) {
    it(`shows the target in its place, in ${where}, and both stay in the group`, async () => {
      const { s, presenter, ctx } = await play(body);
      const group = element(s, 'g');
      const [before, after] = [element(s, 'before'), element(s, 'after')];
      // The end of the talk: the target shown, the source hidden, neither taken out of the group.
      presenter.history.restore(presenter.history.clips.length - 1);
      expect(group.submobjects).toContain(before);
      expect(group.submobjects).toContain(after);
      expect(ctx.mobjects).not.toContain(after);
      expect(Math.max(...opacities(after))).toBeGreaterThan(0);
      expect(Math.max(...opacities(before))).toBe(0);
      // Back at the first step: the source shown, the target waiting.
      presenter.history.restore(0);
      expect(Math.max(...opacities(before))).toBeGreaterThan(0);
      expect(Math.max(...opacities(after))).toBe(0);
    });
  }
});

describe('a layout container passes the text attributes down, as a group does', () => {
  it('gives its members font-size, font, color and line-height they do not set', () => {
    const document = new MarkupParser().parse([
      '::: slide {#s}',
      '::: stack {direction=right font-size=20 color=GRAY}',
      'small one {#a}',
      '',
      'large {#b font-size=40}',
      '',
      '::: stack {font-size=16}',
      'inner {#c}',
      ':::',
      '',
      '::: group {#g}',
      'in a group {#d}',
      ':::',
      ':::',
      ':::',
    ].join('\n'));
    expect(spec(document, 'a').attributes).toMatchObject({ font_size: '20', color: 'GRAY' });
    expect(spec(document, 'b').attributes.font_size).toBe('40');
    // The innermost container's own size wins; what it does not set comes from the outer one.
    expect(spec(document, 'c').attributes).toMatchObject({ font_size: '16', color: 'GRAY' });
    expect(spec(document, 'd').attributes).toMatchObject({ font_size: '20', color: 'GRAY' });
  });

  it('is accepted on every layout container', () => {
    for (const open of ['::: grid {columns=2 font-size=18}', '::: stack {font-size=18}', ':::: columns {font-size=18}\n::: column {line-height=1.2}', '::: multicol {columns=2 font-size=18}']) {
      const close = open.startsWith('::::') ? ':::\n::::' : ':::';
      expect(() => new MarkupParser().parse(`::: slide {#s}\n${open}\nText\n${close}\n:::`)).not.toThrow();
    }
  });
});

describe('the label of a brace', () => {
  it('takes label-font-size, as it takes label-color and label-buff, and font-size as before', async () => {
    const height = async (size: string) => {
      const s = await slide('width=16 height=9', `$$a + b + c$${'$'}{#sum x=2 y=2}\n\n[[brace: #sum, #br, label="the sum", ${size}]]`);
      return (element(s, 'br').submobjects[1] as Mobject).getHeight();
    };
    const [small, large] = [await height('label-font-size=12'), await height('label-font-size=36')];
    expect(large).toBeGreaterThan(small * 2);
    expect(await height('font-size=12')).toBeCloseTo(small, 6);
  });
});

describe('a slide with a class', () => {
  const STYLES = '::: styles\nroomy: flow-top=2 font-size=99\nnarrow: width=8 height=9\nslide: flow-left=1 width=16 height=9\n:::\n\n';
  const attributes = (source: string) => new MarkupParser().parse(STYLES + source).slides[0].attributes;

  it('takes from its classes what the slide style may give, over the slide style and under its own', () => {
    expect(attributes('::: slide {#s .roomy}\nx\n:::')).toMatchObject({ flow_top: '2', flow_left: '1' });
    expect(attributes('::: slide {#s .roomy}\nx\n:::').font_size).toBeUndefined();
    expect(attributes('::: slide {#s .roomy flow-top=3}\nx\n:::').flow_top).toBe('3');
    expect(attributes('::: slide {#s}\nx\n:::').flow_top).toBeUndefined();
  });

  it('takes a size whole, from the last that gives one', () => {
    expect(attributes('::: slide {#s .narrow}\nx\n:::')).toMatchObject({ width: '8', height: '9' });
    expect(attributes('::: slide {#s}\nx\n:::')).toMatchObject({ width: '16', height: '9' });
    expect(attributes('::: slide {#s .narrow width=10}\nx\n:::')).toMatchObject({ width: '10' });
    expect(attributes('::: slide {#s .narrow width=10}\nx\n:::').height).toBeUndefined();
  });

  it('refuses a class the deck does not define', () => {
    expect(() => attributes('::: slide {#s .missing}\nx\n:::')).toThrow(/Unknown style class \.missing/);
  });
});

describe('the tile of a slide written in TypeScript', () => {
  class Orbit extends Slide {}

  it('takes a name, which the slide\'s elements are placed against', async () => {
    const document = new MarkupParser().parse('::: slide {#s width=16 height=9}\n[[include: Orbit, #orbit-tile, x=1 y=1 width=6]]\n\n[Next to the tile]{#beside right-of=#orbit-tile top-aligned=#orbit-tile buff=0.5}\n:::');
    const s = new SlideBuilder().build(document, { namespace: { Orbit } as never }) as MarkupSlide;
    await new Presenter({ config: new PresenterConfig({}) }).play(s);
    const tile = [...s.components.values()][0].viewport as unknown as Mobject;
    expect(element(s, 'beside').getLeft()[0]).toBeCloseTo(tile.getRight()[0] + 0.5, 6);
    expect(element(s, 'beside').getTop()[1]).toBeCloseTo(tile.getTop()[1], 6);
  });

  it('is named once, by a name no element or other tile of the slide has', () => {
    const parse = (body: string) => new MarkupParser().parse(`::: slide {#s}\n${body}\n:::\n\n::: slide {#c}\n:::`);
    expect(() => parse('[[include: Orbit, #t]]\n\n[[rectangle: #t width=1 height=1]]')).toThrow(/#t names both an element and the tile of Orbit/);
    expect(() => parse('[[include: Orbit, #t]]\n\n[[include: #c, #t]]')).toThrow(/Two tiles of s are named #t/);
    expect(() => parse('[[include: Orbit, #c]]\n\n[[include: #c]]')).toThrow(/names the tile of Orbit and the included slide #c/);
  });
});

describe('a position in a column', () => {
  const COLUMNS = (left: string, right: string, after = '') => `::: slide {#s width=16 height=9}\n:::: columns\n::: column\nFirst paragraph.\n\n[The left one]{#a}\n:::\n::: column\n${right}\n:::\n::::\n${after}\n:::`.replace('First paragraph.', left);

  it('against what another column holds is refused with its line, saying how to line them up', () => {
    let thrown: unknown = null;
    try {
      new MarkupParser().parse(COLUMNS('First paragraph.', '[The right one]{#b top-aligned=#a}'));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toMatch(/^Line 9: #b is in a ::: column and placed against #a, which that column does not hold/);
    expect((thrown as Error).message).toMatch(/write it after the ::: columns/);
    // at= too, and from inside a group in the column.
    expect(() => new MarkupParser().parse(COLUMNS('First paragraph.', '[The right one]{#b at=left:#a.right}'))).toThrow(/#b is in a ::: column and placed against #a/);
    // A group's own rule speaks first; a group pinned at a point passes it, and the column's then speaks.
    expect(() => new MarkupParser().parse(COLUMNS('First paragraph.', '::: group {#g}\n[The right one]{#b top-aligned=#a}\n:::'))).toThrow(/Line 10: #a is outside the group #g/);
    expect(() => new MarkupParser().parse(COLUMNS('First paragraph.', '::: group {#g x=0 y=0}\n[The right one]{#b top-aligned=#a}\n:::'))).toThrow(/Line 10: #b is in a ::: column and placed against #a/);
  });

  it('against what the same column holds, at any depth, is placed as before', async () => {
    const s = await slide('width=16 height=9', ':::: columns\n::: column\n[One]{#one}\n\n::: group {#g}\n[Two]{#two}\n:::\n\n[Three]{#three right-of=#two}\n:::\n::: column\nRight\n:::\n::::');
    expect(element(s, 'three').getLeft()[0]).toBeGreaterThan(element(s, 'two').getRight()[0]);
  });

  it('written after the columns, lines up with what any column holds', async () => {
    const s = new SlideBuilder().build(new MarkupParser().parse(COLUMNS('First paragraph.', '[Top of the right column]{#c}', '\n[The right one]{#b top-aligned=#a left-aligned=#c}'))) as MarkupSlide;
    await new Presenter({ config: new PresenterConfig({}) }).play(s);
    expect(element(s, 'b').getTop()[1]).toBeCloseTo(element(s, 'a').getTop()[1], 6);
    expect(element(s, 'b').getLeft()[0]).toBeCloseTo(element(s, 'c').getLeft()[0], 6);
  });
});

describe('a position against a brace, a box or a blob', () => {
  const box = (source: string) => slide('width=16 height=9', source);

  it('lines up with the box itself, its margin included, though the box is written after', async () => {
    const s = await box('[Above]{#b above=#panel left-aligned=#panel}\n\n```python {#listing x=4 y=4}\nprint(1)\n```\n\n[[box: #listing, #panel]]\n\n[Beside]{#c right-of=#panel top-aligned=#panel}');
    const [panel, listing] = [element(s, 'panel'), element(s, 'listing')];
    expect(panel.getTop()[1]).toBeGreaterThan(listing.getTop()[1] + 0.1);
    expect(element(s, 'c').getTop()[1]).toBeCloseTo(panel.getTop()[1], 6);
    expect(element(s, 'c').getLeft()[0]).toBeGreaterThan(panel.getRight()[0]);
    expect(element(s, 'b').getBottom()[1]).toBeGreaterThan(panel.getTop()[1]);
    expect(element(s, 'b').getLeft()[0]).toBeCloseTo(panel.getLeft()[0], 6);
  });

  it('with at=, and against a brace, whose label it clears', async () => {
    const s = await box('[One]{#one x=3 y=3}\n\n[[brace: #one, #br, side=bottom label="a label"]]\n\n[Under]{#u below=#br left-aligned=#br}\n\n[[box: #one, #frame]]\n\n[Corner]{#k at=top-left:#frame.top-right}');
    expect(element(s, 'u').getTop()[1]).toBeLessThan(element(s, 'br').getBottom()[1]);
    expect(element(s, 'k').getLeft()[0]).toBeCloseTo(element(s, 'frame').getRight()[0], 6);
    expect(element(s, 'k').getTop()[1]).toBeCloseTo(element(s, 'frame').getTop()[1], 6);
  });

  it('written after the columns, against a box around what a column holds', async () => {
    const s = await box(':::: columns\n::: column\n```python {#listing}\nprint(1)\n```\n:::\n::: column\n[Top of the right column]{#c}\n:::\n::::\n\n[[box: #listing, #panel]]\n\n[[rectangle: #frame width=3 height=1 top-aligned=#panel left-aligned=#c]]');
    expect(element(s, 'frame').getTop()[1]).toBeCloseTo(element(s, 'panel').getTop()[1], 6);
  });

  it('that surrounds the element itself is refused with its line', () => {
    expect(() => new MarkupParser().parse('::: slide {#s}\n[A]{#a below=#panel}\n\n[[box: #a, #panel]]\n:::')).not.toThrow();
    let thrown: unknown = null;
    return box('[A]{#a below=#panel}\n\n[[box: #a, #panel]]').catch((error) => { thrown = error; }).then(() => {
      expect((thrown as Error).message).toMatch(/Line 2: #a is placed against #panel, which surrounds it/);
    });
  });

  it('arrows and lines stay out of reach', () => {
    expect(() => new MarkupParser().parse('::: slide {#s}\n[A]{#a}\n\n[B]{#b x=4}\n\n[[arrow: #a -> #b, #ar]]\n\n[C]{#c below=#ar}\n:::')).toThrow(/cannot target an arrow or a line/);
  });
});

describe('buff with a vertical position', () => {
  it('is refused, naming what sets the height', () => {
    expect(() => new MarkupParser().parse('::: slide {#s}\n[A]{#a}\n\n[B]{#b top-aligned=#a buff=0.2}\n:::')).toThrow(/Line 4: buff= is the space after the block before, but top-aligned= sets the height of this element/);
    expect(() => new MarkupParser().parse('::: slide {#s}\n[A]{#a}\n\n[B]{#b y=3 buff=0.2}\n:::')).toThrow(/but y= sets the height/);
  });
});

describe('a box around one text spaces like that text', () => {
  const LISTING = '```bash {#code x=1 y=1}\ncode line\n```\n\n[[box: #code, #panel, buff=0.25]]';

  it('a text below it stands where it would below the text with buff grown by the margin', async () => {
    const s = await slide('width=16 height=9', `${LISTING}\n\n[Hm, below the listing]{#a x=1 below=#code buff=0.5}\n\n[Hm, below the panel]{#b x=6 below=#panel buff=0.25}`);
    expect(element(s, 'b').getTop()[1]).toBeCloseTo(element(s, 'a').getTop()[1], 6);
    // The line rule, not the drawn edge: farther than the panel's bottom less buff.
    expect(element(s, 'b').getTop()[1]).toBeLessThan(element(s, 'panel').getBottom()[1] - 0.25 - 0.01);
  });

  it('a text beside it shares the first baseline of the text inside', async () => {
    const s = await slide('width=16 height=9', `${LISTING}\n\n[Beside the panel]{#r right-of=#panel buff=0.3}`);
    expect(textLines(element(s, 'r'))!.first).toBeCloseTo(textLines(element(s, 'code'))!.first, 6);
    expect(element(s, 'r').getLeft()[0]).toBeCloseTo(element(s, 'panel').getRight()[0] + 0.3, 6);
  });

  it('a rectangle below it keeps the drawn edge, as below the text with buff grown by the margin', async () => {
    const s = await slide('width=16 height=9', `${LISTING}\n\n[[rectangle: #under-panel x=1 width=2 height=1 below=#panel buff=0.25]]\n\n[[rectangle: #under-code x=6 width=2 height=1 below=#code buff=0.5]]`);
    expect(element(s, 'under-panel').getTop()[1]).toBeCloseTo(element(s, 'panel').getBottom()[1] - 0.25, 6);
    expect(element(s, 'under-panel').getTop()[1]).toBeCloseTo(element(s, 'under-code').getTop()[1], 6);
  });

  it('a box around two paragraphs keeps its drawn edge', async () => {
    const s = await slide('width=16 height=9', '[First paragraph]{#p1 x=1 y=1}\n\n[Second paragraph]{#p2 x=1 below=#p1}\n\n[[box: #p1 #p2, #two, buff=0.25]]\n\n[Under both]{#u x=1 below=#two buff=0.25}');
    expect(element(s, 'u').getTop()[1]).toBeCloseTo(element(s, 'two').getBottom()[1] - 0.25, 6);
  });
});

describe('a position in a column against a box of the same column', () => {
  const COLUMN = (under: string) => `:::: columns\n::: column\n\`\`\`bash {#code}\necho 1\n\`\`\`\n\n[[box: #code, #frame, buff=0.25]]\n${under}\n:::\n::: column\nRight\n:::\n::::`;

  it('places the element against the frame, and measures the column as before', async () => {
    const s = await slide('width=16 height=9', COLUMN('\n[Under the frame]{#under below=#frame left-aligned=#frame buff=0.4}'));
    expect(element(s, 'under').getLeft()[0]).toBeCloseTo(element(s, 'frame').getLeft()[0], 6);
    expect(element(s, 'under').getTop()[1]).toBeLessThan(element(s, 'frame').getBottom()[1] - 0.4);
    // The frame is the one the slide draws, around the listing where it stands.
    expect(element(s, 'frame').getLeft()[0]).toBeCloseTo(element(s, 'code').getLeft()[0] - 0.25, 6);
    const plain = await slide('width=16 height=9', COLUMN(''));
    expect(element(s, 'code').getLeft()[0]).toBeCloseTo(element(plain, 'code').getLeft()[0], 6);
    expect(element(s, 'code').getTop()[1]).toBeCloseTo(element(plain, 'code').getTop()[1], 6);
  });
});
