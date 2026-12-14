import { beforeAll, describe, expect, it } from 'vitest';
import { MarkupParser, ASTTransformer } from '../src/markup/parser';
import { ElementSpec, LayoutSpec, alignBlocks } from '../src/markup/ast';
import { preprocessLatex } from '../src/markup/latex';
import { expandImports } from '../src/markup/imports';
import { buildChart } from '../src/charts';
import { Presenter, PresenterConfig } from '../src/runtime';
import { SlideBuilder, type MarkupSlide } from '../src/markup/slide';
import { TileRectangle, tileShare } from '../src/slides';
import { Rectangle, type Mobject } from 'manim-web';
import { built, element, installFakeCanvas, slide } from './helpers/slides';

beforeAll(installFakeCanvas);

const parse = (source: string) => new MarkupParser().parse(source);
const body = (text: string) => parse(`::: slide {#s}\n${text}\n:::`).slides[0];
const plan = (text: string) => new ASTTransformer().plan(body(text));

describe('a column and the edges of the slide', () => {
  it('refuses a placement against an edge, naming the line', () => {
    const columns = (inner: string) => `::: slide {#root}\n:::: columns\n::: column\nLeft.\n:::\n::: column\n${inner}\n:::\n::::\n:::\n::: slide {#child}\n# Child\n:::`;
    expect(() => parse(columns('[[include: #child width=6 left-of=#RIGHTMOST]]'))).toThrow(/Line 7: the tile of #child is in a ::: column and placed against #RIGHTMOST, the slide's right edge/);
    expect(() => parse(columns('[Right]{#r at=right:#RIGHTMOST}'))).toThrow(/#r is in a ::: column/);
  });
});

describe('containers in a drawing', () => {
  it('stand in a timeline, placed against an event', () => {
    const items = body('::: timeline {#run processes="P A" width=10}\nP@1 -> A@2\nA@2 {#got}\n::: stack {direction=right gap=0 at=left:A@2.right}\n[propose(]\n\n[5]\n:::\n:::').items;
    const stack = items.find((item): item is LayoutSpec => item instanceof LayoutSpec && item.kind === 'stack') as LayoutSpec;
    expect(stack.attributes.at).toBe('left:#run.got.right');
    expect(stack.members).toHaveLength(2);
    const frame = items.find((item): item is LayoutSpec => item instanceof LayoutSpec && item.kind === 'timeline') as LayoutSpec;
    // The timeline holds the stack, the stack its own members.
    expect(frame.members).toContain(stack);
    expect(frame.members.some((member) => stack.members.includes(member))).toBe(false);
  });

  it('stand in a graph, and report their own lines', () => {
    expect(() => body('::: graph\na (0,0)\n::: group {at=top:#a.bottom}\n[x]\n:::\n:::')).not.toThrow();
    expect(() => body('::: graph\na (0,0)\n::: stack {bogus=1}\n[x]\n:::\n:::')).toThrow(/Line 4: /);
  });
});

describe('animations', () => {
  it('bring an element from opacity 0 to full opacity', async () => {
    const s = await slide('', '[[rectangle: #a at=top-left:(1,3) width=4 height=0.8 fill-color=RED fill-opacity=0.5 opacity=0 step=1]]\n\n[[animate: #a, opacity=1, step=2]]');
    const a = element(s, 'a');
    expect(a.opacity).toBeCloseTo(1);
    expect(a.getFamily().some((member) => member.fillOpacity > 0.4)).toBe(true);
  });

  it('scale and turn about the anchor they place', async () => {
    const s = await slide('', '[[rectangle: #box width=6 height=4 at=top-right:(15,2)]]\n\n[[animate: #box, step=1, scale=0.5, anchor=top-right, at=top-right:(15,2)]]');
    // The slide's (15, 2) is the canvas's (7, 2.5): the box's center, (4, 0.5) before, comes half
    // way to that corner (a rectangle's own width does not see the scale it is drawn at).
    const center = element(s, 'box').getCenter();
    expect(center[0]).toBeCloseTo(5.5);
    expect(center[1]).toBeCloseTo(1.5);
  });

  it('let an element move as it fades in or out, a fade and a move at one click', () => {
    const steps = plan('[[rectangle: #box at=top-left:(2,4) width=3 height=1 step=1]]\n\n[[animate: #box, dx=6, step=1]]');
    expect(steps.find((step) => step.number === 1)?.changes.map((change) => change.action)).toEqual(['show', 'animate']);
    expect(() => plan('[[rectangle: #box width=3 height=1 hide=1]]\n\n[[animate: #box, dx=6, step=1]]')).not.toThrow();
    expect(() => plan('[[rectangle: #box width=3 height=1 step=1 enter=grow]]\n\n[[animate: #box, dx=6, step=1]]')).toThrow(/appears at step 1 with enter=grow/);
    expect(() => plan('[[rectangle: #box width=3 height=1 step=1]]\n\n[[animate: #box, opacity=0.5, step=1]]')).toThrow(/fades in or out at step 1/);
    expect(() => plan('[[rectangle: #box width=3 height=1 step=1]]\n\n[[animate: #box, dx=1, step=1]]\n\n[[animate: #box, dx=1, step=1]]')).toThrow(/changed twice/);
  });
});

describe('a component', () => {
  it('names its members under each use, anchors included', async () => {
    const main = '::: component bars\n[[rectangle: #bar width=4 height=0.4]]\n\n[value]{at=left:#bar.right dx=0.2}\n:::\n::: slide {#s}\n[[bars: #one x=1 y=1]]\n\n[[bars: #two x=1 y=4]]\n:::';
    const { source } = await expandImports(main, { load: async () => '' });
    expect(source).toContain('[value]{at=left:#one.bar.right dx=0.2}');
    expect(source).toContain('[value]{at=left:#two.bar.right dx=0.2}');
    expect(() => parse(source)).not.toThrow();
  });
});

describe('boxes in formulas', () => {
  it('are frames MathJax draws, in a class that says how', () => {
    expect(preprocessLatex('\\colorbox{yellow}{5}')).toMatch(/^\\class\{zdb-[0-9a-z]+x1-FFFF00-x\}\{\\fbox\{5\}\}$/);
    expect(preprocessLatex('\\fcolorbox{red}{yellow}{x}')).toMatch(/\\class\{zdb-[0-9a-z]+x1-FFFF00-FF0000\}\{\\fbox\{x\}\}/);
    expect(preprocessLatex('a + \\fbox{b}')).toMatch(/\\class\{zdb-[0-9a-z]+x1-x-c\}\{\\fbox\{b\}\}/);
    // Two of one formula differ; a box in a colored part stays inside the color's class.
    const two = preprocessLatex('\\colorbox{yellow}{1} + \\colorbox{cyan}{2}');
    expect(two).toMatch(/x1-FFFF00-x/);
    expect(two).toMatch(/x2-00FFFF-x/);
    expect(preprocessLatex('\\textcolor{blue}{\\colorbox{yellow}{b}}')).toMatch(/^\\class\{zdc-0000FF\}\{\\class\{zdb-/);
  });
});

describe('chart axis titles', () => {
  it('are the deck\'s markup, the data plain', async () => {
    const calls: Array<[string, boolean]> = [];
    await buildChart({ categories: ['$1'], series: [{ name: 'a', values: [2] }] }, { type: 'bar', xTitle: '$n$ agents', yTitle: '$\\log_{10}$ of steps' }, async (text, _size, _color, markup = false) => {
      calls.push([text, markup]);
      return new Rectangle({ width: 1, height: 0.2 });
    });
    expect(calls).toContainEqual(['$n$ agents', true]);
    expect(calls).toContainEqual(['$\\log_{10}$ of steps', true]);
    expect(calls).toContainEqual(['$1', false]);
  });
});

describe('a tile', () => {
  const deck = (directives: string) => `::: slide {#root}\n# Root\n\n[[include: #child width=4 at=center:(4,6) step=1]]\n\n${directives}\n:::\n::: slide {#child}\n# Child\n:::`;

  it('is hidden and shown again at a click, but never visited hidden', () => {
    const steps = new ASTTransformer().plan(parse(deck('[[hide: #child step=2]]\n\n[[show: #child step=3]]')).slides[0]);
    expect(steps.find((step) => step.number === 2)?.changes).toMatchObject([{ action: 'hide', target: 'child' }]);
    expect(() => new ASTTransformer().plan(parse(deck('[[show: #child step=2]]')).slides[0])).toThrow(/Inconsistent show of #child/);
    const before = deck('[[hide: #child step=2]]').replace('step=1]]', 'step=3]]');
    expect(() => parse(before)).toThrow(/The tile of #child is visited at step 3, when it is hidden/);
  });

  it('fades out what the child draws there, and the slides inside it', async () => {
    const root = await built(deck('[[hide: #child step=2]]'));
    const child = root.components.get('child') as MarkupSlide;
    expect(child.viewport).toBeInstanceOf(TileRectangle);
    expect((child.viewport as TileRectangle).tileOpacity).toBe(0);
    expect(tileShare(child)).toBe(0);
    expect(tileShare(root)).toBe(1);
  });
});

describe('an align block with an id', () => {
  const rows = '::: align {#rows}\n$a$ && $= b + c$\n\n$d$ && $= e$\n:::';

  it('names its rows together, for placements, attachments and show and hide', () => {
    const s = body(`${rows}\n\n[Under]{#under below=#rows}\n\n[[box: #rows, #frame]]\n\n[[hide: #rows step=1]]`);
    expect([...alignBlocks(s.items).get('rows') ?? []].map((row) => row.id)).toHaveLength(2);
    const step = new ASTTransformer().plan(s).find((entry) => entry.number === 1);
    expect(step?.changes.map((change) => change.action)).toEqual(['hide', 'hide']);
    expect(() => body(`${rows}\n\n[[animate: #rows, dx=1, step=1]]`)).toThrow(/#rows is a ::: align block/);
    expect(() => body(`${rows}\n\n[Other]{#rows}`)).toThrow(/Two elements of s have the ID #rows: an align block and the element of line/);
  });

  it('stands where its rows stand', async () => {
    const s = await slide('', `${rows}\n\n[Under]{#under below=#rows}`);
    const under = element(s, 'under');
    const lowest = Math.min(...(s.spec.items.filter((item): item is ElementSpec => item instanceof ElementSpec && alignBlocks([item]).has('rows')).map((item) => (element(s, item.id) as Mobject).getBottom()[1])));
    expect(under.getTop()[1]).toBeLessThan(lowest);
  });
});

describe('a letterbox', () => {
  it('is the presenter\'s, or a slide\'s own, and covers around the slide the camera rests on', async () => {
    expect(new PresenterConfig({}).letterbox).toBe(false);
    expect(() => parse('::: slide {#s letterbox=maybe}\n:::')).toThrow(/letterbox must be true or false/);
    const root = new SlideBuilder().build(parse('::: slide {#s letterbox=true}\n# S\n:::')) as MarkupSlide;
    expect(root.letterbox).toBe(true);
    const presenter = new Presenter({ config: new PresenterConfig({}) });
    await presenter.play(root);
    presenter.camera = presenter.cameraTarget(presenter.contexts.get(root) as never);
    const frame = presenter.letterbox();
    expect(frame?.opacity).toBe(1);
    expect(frame?.corners.map((corner) => corner.slice(0, 2))).toEqual([[-8, -4.5], [8, -4.5], [8, 4.5], [-8, 4.5]]);
    // Away from it, nothing.
    presenter.camera = { center: [0, 0, 0], width: 40 };
    expect(presenter.letterbox()).toBeNull();
  });
});
