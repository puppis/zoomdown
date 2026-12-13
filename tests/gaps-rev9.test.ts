import { beforeAll, describe, expect, it } from 'vitest';
import { Dot, Group } from 'manim-web';
import { MarkupParser } from '../src/markup/parser';
import { ElementSpec, TableSpec } from '../src/markup/ast';
import { strokeDashes } from '../src/markup/renderer';
import { buildChart } from '../src/charts';
import { element, installFakeCanvas, slide } from './helpers/slides';

beforeAll(installFakeCanvas);

const parse = (body: string) => new MarkupParser().parse(`::: slide {#s}\n${body}\n:::`).slides[0].items.filter((item): item is ElementSpec => item instanceof ElementSpec);
const byId = (items: ElementSpec[], id: string) => items.find((item) => item.id === id) as ElementSpec;

describe('dashes and dots', () => {
  it('break shapes, boxes and connections, and refuse both at once', () => {
    expect(() => parse('[[rectangle: at=top-left:(1,1) width=3 height=2 dashed=true]]\n[[polyline: points="(0,0) (1,1)" dotted=true]]\n[[line: (1,1) -> (5,1), dotted=true dash-gap=0.1]]')).not.toThrow();
    expect(() => parse('[[line: (1,1) -> (5,1), dashed=true dotted=true]]')).toThrow(/dashed or dotted, not both/);
    expect(() => parse('[[line: (1,1) -> (5,1), dashed=true dash-length=0]]')).toThrow(/dash-length must be a positive length/);
    expect(() => parse('[[dot: at=center:(1,1) dashed=true]]')).toThrow(/Unknown attributes: dashed/);
    // Dots are short dashes, round at their ends; lengths given win.
    expect(strokeDashes({ dashed: 'true', dash_length: '0.05', dash_gap: '0.1' }, 2)).toEqual([0.05, 0.1]);
    const [dot, gap] = strokeDashes({ dotted: 'true' }, 4) as [number, number];
    expect(dot).toBeLessThan(0.04);
    expect(gap).toBeGreaterThan(0.04);
    expect(strokeDashes({}, 2)).toBeUndefined();
  });

  it("keep a dashed shape's fill whole and draw its outline in pieces", async () => {
    const built = await slide('', '[[rectangle: #r at=top-left:(1,1) width=3 height=2 dashed=true fill-color=RED fill-opacity=0.5]]');
    const shape = element(built, 'r');
    expect(shape).toBeInstanceOf(Group);
    expect(shape.getWidth()).toBeCloseTo(3, 1);
  });
});

describe('arrows both ways', () => {
  it('take a tip at the start with <->, in directives and graphs', () => {
    expect(byId(parse('[[arrow: (0,0) <-> (3,0), #a]]'), 'a').attributes.tip_start).toBe('triangle');
    expect(byId(parse('[[arrow: (0,0) <-> (3,0), #a, tip=open]]'), 'a').attributes.tip_start).toBe('open');
    expect(() => parse('[[line: (0,0) <-> (3,0)]]')).toThrow(/A line has no tips/);
    const graph = parse('::: graph {#g}\na (0,0)\nb (3,0)\na <-> b\n:::');
    expect(graph.find((item) => item.part === 'edge')?.attributes.tip_start).toBe('triangle');
    expect(() => parse('[[arrow: (0,0) -> (3,0), tip-start=round]]')).toThrow(/tip-start must be triangle, open or none/);
  });
});

describe('labels on their line', () => {
  it('are accepted as label-side=on and drawn over a patch', async () => {
    expect(() => parse('[[line: (0,0) -> (3,0), label="5", label-side=on]]')).not.toThrow();
    expect(() => parse('[[line: (0,0) -> (3,0), label="5", label-side=left]]')).toThrow(/above, below or on/);
    const built = await slide('', '[[line: (1,1) -> (5,1), #l, label="5", label-side=on]]');
    // The line, the patch and the label.
    expect(element(built, 'l').getFamily().length).toBeGreaterThanOrEqual(3);
  });
});

describe('a table cell', () => {
  it("gives itself a fill and a text color, braces after a ] staying the span's", () => {
    const table = parse('| a | b |\n| --- | --- |\n| 1 {fill-color=GRAY fill-opacity=0.3} | [x]{color=BLUE} |\n| 2 {color=RED} | 3 |')[0] as TableSpec;
    expect(table.cells[1][0]).toEqual({ fill_color: 'GRAY', fill_opacity: '0.3' });
    expect(table.cells[1][1]).toBeNull();
    expect(table.rows[1][0].map((piece) => piece.content).join('')).toBe('1');
    expect(table.rows[2][0][0].color).toBe('RED');
    expect(() => parse('| a |\n| --- |\n| 1 {width=2} |')).toThrow(/A cell takes fill-color, fill-opacity and color/);
  });
});

describe('charts', () => {
  it('take a logarithmic value axis and titles for the axes', async () => {
    expect(() => parse('```chart {scale=log x-title="n" y-title="messages"}\nn, m\n10, 45\n100, 4950\n```')).not.toThrow();
    expect(() => parse('```chart {scale=square}\nn, m\n10, 45\n```')).toThrow(/A chart's scale is linear or log/);
    const labels: string[] = [];
    const label = async (text: string) => {
      labels.push(text);
      return new Dot();
    };
    await buildChart({ categories: ['10', '100', '1000'], series: [{ name: 'm', values: [45, 4950, 499500] }] }, { scale: 'log', xTitle: 'Size', yTitle: 'Messages' }, label);
    expect(labels).toEqual(expect.arrayContaining(['10', '100', '1000', '10000', '100000', '1000000', 'Size', 'Messages']));
    await expect(buildChart({ categories: ['a'], series: [{ name: 'm', values: [0] }] }, { scale: 'log' }, label)).rejects.toThrow(/above zero/);
  });
});

describe('braces and text', () => {
  it('lets a brace run along a line, and a text center its lines', () => {
    expect(() => parse('[[line: #l (1,1) -> (1,4)]]\n[[brace: #l, side=right label="CS"]]')).not.toThrow();
    expect(byId(parse('[[line: #m (1,1) -> (1,4), color=RED]]'), 'm').attributes.from).toBe('(1,1)');
    expect(() => parse('[[line: #l (1,1) -> (1,4)]]\n[[box: #l]]')).toThrow(/A box must attach to/);
    expect(byId(parse('First\\\nsecond line {#t text-align=center}'), 't').attributes.text_align).toBe('center');
    expect(() => parse('First {text-align=middle}')).toThrow(/text-align must be left, center or right/);
  });
});
