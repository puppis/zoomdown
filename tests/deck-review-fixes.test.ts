// The engine bugs found in the third revision of the course decks (2026-12-12), each with its example.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Circle, type Mobject } from 'manim-web';
import { ElementSpec, setDeckColors } from '../src/markup/ast';
import { MarkupParser } from '../src/markup/parser';
import { settingsPath } from '../src/markup/deck';
import { MarkupRenderer } from '../src/markup/renderer';
import { MarkupSlide, SlideBuilder } from '../src/markup/slide';
import { baselineY, textLines } from '../src/markup/text';
import { cubicBox, snugCubics, type Cubic } from '../src/curves';
import { Presenter, PresenterConfig } from '../src/runtime';
import { built, element, installFakeCanvas } from './helpers/slides';

beforeAll(installFakeCanvas);
afterEach(() => setDeckColors(undefined));

/** A deck built with sequential steps, as the course decks are. */
const sequential = async (source: string) => {
  const root = new SlideBuilder({}).build(new MarkupParser().parse(source, { steps: 'sequential' })) as MarkupSlide;
  await new Presenter({ config: new PresenterConfig({}) }).play(root);
  return root;
};
const left = (m: Mobject) => m.getLeft()[0];
const top = (m: Mobject) => m.getTop()[1];
const bottom = (m: Mobject) => m.getBottom()[1];

describe('the flow passes over a block placed by its right end', () => {
  it('with left-of=#RIGHTMOST, as with an anchor on its right', async () => {
    const s = await built('::: slide {#a}\nFirst paragraph, in the flow. {#first width=8}\n\n[A text placed by its right end.]{#t left-of=#RIGHTMOST top-aligned=#first width=4}\n\nAfter the text. {#after}\n:::');
    expect(left(element(s, 'after'))).toBeCloseTo(left(element(s, 'first')), 6);
    expect(top(element(s, 'after'))).toBeLessThan(bottom(element(s, 'first')));
  });
});

describe('an align row with a width of its own', () => {
  it('wraps its last column within that width, at the body size, and the other rows keep theirs', async () => {
    const source = (width: string) => `::: slide {#a}\n::: align\n*name one* && a gloss long enough to need wrapping at six units of width${width}\n*name two* && a short gloss\n:::\n\nA paragraph after the block. {#p}\n:::`;
    const s = await built(source(' {width=6}'));
    const [first, second] = ['align-2-1.element-1', 'align-2-2.element-1'].map((id) => element(s, id));
    expect(first.getWidth()).toBeLessThanOrEqual(6 + 1e-6);
    // Lines of the body size, as tall as the paragraph's: none shrank.
    expect(second.getHeight()).toBeCloseTo(element(s, 'p').getHeight(), 6);
    expect(textLines(first)!.interline).toBeCloseTo(textLines(element(s, 'p'))!.interline, 6);
    expect(first.getHeight()).toBeGreaterThan(2 * element(s, 'p').getHeight());
  });
});

describe('an element that draws nothing', () => {
  it('&nbsp; alone is a blank line, as tall as a line of text, in the flow and in a grid', async () => {
    const s = await built('::: slide {#s}\nFirst. {#f}\n\n&nbsp; {#blank}\n\nSecond. {#g}\n:::');
    expect(element(s, 'blank').getHeight()).toBeCloseTo(element(s, 'f').getHeight(), 6);
    await expect(built('::: slide {#s}\n::: grid {columns=2 gap=0.5}\n&nbsp;\n\nattack\n\nactive\n\ndefend\n:::\n:::')).resolves.toBeDefined();
  });

  it('a formula of space alone is a blank line too', async () => {
    await expect(built('::: slide {#s}\n::: grid {columns=2 gap=0.5}\n$\\phantom{x}$\n\nattack\n:::\n:::')).resolves.toBeDefined();
  });

  it('an empty listing or text is refused with its line', async () => {
    await expect(built('::: slide {#s}\nFirst.\n\n```\n```\n:::')).rejects.toThrow(/Line 4: This listing has no lines/);
    await expect(built('::: slide {#s}\nFirst.\n\n[]{#x}\n:::')).rejects.toThrow(/Line 4: This element draws nothing/);
  });

  it('an align row with an empty first cell, indented, and a step is a row of text', async () => {
    const s = await sequential('::: slide {#s}\n\n::: align\nIdea: && forge random IDs and use previous\n      && leader election algorithm on rings\n{step=+}\n      && Same ID can be taken by multiple nodes,\n      && which may result in multiple leaders.\n{step=+}\n:::\n\n:::');
    const rows = [...s.elements.keys()].filter((id) => id.startsWith('align-'));
    expect(rows).toHaveLength(2);
    expect(textLines(element(s, rows[1]))).not.toBeNull();
  });
});

describe('a reference to a tile inside a stack placed by a relation', () => {
  it('sees the tile where the stack puts it, though written before the stack', async () => {
    const s = await sequential('::: slide {#root height=12}\n\n# Two tiles {#head at=top:#CENTER dy=0.4}\n\n[left name]{#before at=top-right:#left.top-right}\n\n::: stack {direction=right gap=2 below=#head buff=1.6}\n[[include: #left width=3.8]]\n[[include: #right width=3.8]]\n:::\n\n[after, left]{#after at=top-right:#left.top-right}\n\n:::\n\n::: slide {#left}\n# Left\n:::\n\n::: slide {#right}\n# Right\n:::');
    expect(element(s, 'before').getRight()[0]).toBeCloseTo(element(s, 'after').getRight()[0], 6);
    expect(top(element(s, 'before'))).toBeCloseTo(top(element(s, 'after')), 6);
  });
});

describe('an align block of list items placed against the bottom edge', () => {
  it('is placed as a whole', async () => {
    const s = await built('::: slide {#s height=12}\n\n# Align at the bottom\n\n::: align {above-right-of=#BOTTOMLEFT}\n- Message complexity && O(E + N log N)\n\n- Time complexity && O(N log N)\n:::\n\n:::');
    const rows = ['align-5-1.element-1', 'align-5-1.element-2'].map((id) => element(s, id));
    // The slide is 12 tall around its center: its bottom edge at -6, the margin above it.
    const margin = new SlideBuilder({}).layout.margin;
    expect(bottom(rows[1])).toBeCloseTo(-6 + margin, 6);
    expect(bottom(rows[0])).toBeGreaterThan(top(rows[1]));
    expect(left(rows[0])).toBeCloseTo(left(rows[1]), 6);
  });
});

describe('align=baseline', () => {
  const row = (container: string) => `::: slide {#s}\n${container}\n:::`;
  it('puts the first lines of a grid row on one baseline, a taller formula notwithstanding', async () => {
    const source = (align: string) => row(`::: grid {columns=2 column-gap=1${align}}\nProtocol for at least $2^\\ell$ ninjas {#a}\n\nPlain words only {#b}\n:::`);
    const plain = await built(source(''));
    expect(Math.abs(baselineY(element(plain, 'a')) - baselineY(element(plain, 'b')))).toBeGreaterThan(0.01);
    const lined = await built(source(' align=baseline'));
    expect(baselineY(element(lined, 'a'))).toBeCloseTo(baselineY(element(lined, 'b')), 6);
  });

  it('and of columns, and of a stack going right', async () => {
    const columns = await built(row(':::: columns {gap=1 align=baseline}\n::: column\nProtocol for at least $2^\\ell$ ninjas {#a}\n:::\n::: column\nPlain words only {#b}\n:::\n::::'));
    expect(baselineY(element(columns, 'a'))).toBeCloseTo(baselineY(element(columns, 'b')), 6);
    const stack = await built(row('::: stack {direction=right gap=1 align=baseline}\nProtocol for at least $2^\\ell$ ninjas {#a}\n\nPlain words only {#b}\n:::'));
    expect(baselineY(element(stack, 'a'))).toBeCloseTo(baselineY(element(stack, 'b')), 6);
  });

  it('is refused on a stack going down', () => {
    expect(() => new MarkupParser().parse(row('::: stack {align=baseline}\nA\n\nB\n:::'))).toThrow(/align=baseline lines up the cells of a row/);
  });
});

describe("a deck's own directive", () => {
  it('receives its colors resolved against the deck', async () => {
    setDeckColors({ leaf: '#009900' });
    let seen: Record<string, string> = {};
    let resolved = '';
    const renderer = new MarkupRenderer({
      directiveModules: {
        disc: { default: ({ attributes, resolveColor }) => { seen = attributes; resolved = resolveColor('leaf'); return new Circle(); } },
      },
    });
    const document = new MarkupParser().parse('::: slide {#s}\n[[disc: #b x=6 y=4 fill-color=leaf stroke-color=#123456 label=leaf]]\n:::');
    const item = document.slides[0].items.find((entry): entry is ElementSpec => entry instanceof ElementSpec && entry.kind === 'custom') as ElementSpec;
    await renderer.directive(item, 27, 10, '#000000');
    expect(seen.fill_color).toBe('#009900');
    expect(seen.stroke_color).toBe('#123456');
    // Only colors: other attributes arrive as written.
    expect(seen.label).toBe('leaf');
    expect(resolved).toBe('#009900');
  });
});

describe('a curve whose handles stand far outside it', () => {
  it('is cut until they stand within its box, drawing the same curve', () => {
    const loop: Cubic = [[0, 0], [-2, 3], [2, 3], [0.2, 0]];
    const pieces = snugCubics(loop);
    expect(pieces.length).toBeGreaterThan(1);
    const box = cubicBox(loop);
    for (const piece of pieces) {
      for (const handle of [piece[1], piece[2]]) {
        expect(handle[0]).toBeGreaterThanOrEqual(box.minX - 0.003);
        expect(handle[0]).toBeLessThanOrEqual(box.maxX + 0.003);
        expect(handle[1]).toBeLessThanOrEqual(box.maxY + 0.003);
      }
    }
    expect(pieces[0][0]).toEqual(loop[0]);
    expect(pieces[pieces.length - 1][3]).toEqual(loop[3]);
  });

  it('so a group holding loops contains its own label', async () => {
    const s = await built('::: slide {#main}\n\n::: group {#g1 x=5.4 y=3}\nround 1 {#label at=left:(-4.9,-0.05)}\n\n::: graph {x=0 y=0}\np (-1.2,-0.55) rectangle "p" {width=0.7 height=0.5}\nq (1.2,-0.55) rectangle "q" {width=0.7 height=0.5}\np -> p {loop=135}\nq -> q {loop=45}\n:::\n:::\n\n:::');
    const label = element(s, 'g1.label') ?? element(s, 'label');
    // Within the slack a handle keeps: the group's center is measured by points, its width by what it draws.
    expect(left(element(s, 'g1'))).toBeLessThanOrEqual(left(label) + 0.003);
  });
});

describe('a path the settings name', () => {
  it('absolute, on a page the development server reads from the disk, is that file of the disk', () => {
    expect(settingsPath('http://127.0.0.1:5173/@fs/Users/me/deck/slides.zd', '/Users/me/theme/theme.yaml')).toBe('http://127.0.0.1:5173/@fs/Users/me/theme/theme.yaml');
    expect(settingsPath('http://127.0.0.1:5173/@fs/Volumes/SSD 480GB/deck/slides.zd', '/Volumes/SSD 480GB/theme/theme.yaml')).toBe('http://127.0.0.1:5173/@fs/Volumes/SSD%20480GB/theme/theme.yaml');
    expect(settingsPath('http://127.0.0.1:5173/@fs/D:/talks/deck/slides.zd', 'D:\\talks\\theme.yaml')).toBe('http://127.0.0.1:5173/@fs/D:/talks/theme.yaml');
  });

  it('relative, is the neighbor of the file that names it; from the root on a site, the site\'s', () => {
    expect(settingsPath('http://127.0.0.1:5173/@fs/Users/me/deck/slides.zd', '../theme/theme.yaml')).toBe('http://127.0.0.1:5173/@fs/Users/me/theme/theme.yaml');
    expect(settingsPath('https://example.org/talk/slides.zd', '/themes/theme.yaml')).toBe('https://example.org/themes/theme.yaml');
  });
});
