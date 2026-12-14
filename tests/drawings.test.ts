import { beforeAll, describe, expect, it } from 'vitest';
import type { Mobject } from 'manim-web';
import { MarkupParser } from '../src/markup/parser';
import { ElementSpec, GroupSpec, IncludeSpec, LayoutSpec, type SlideItem } from '../src/markup/ast';
import { built, element, installFakeCanvas, slide } from './helpers/slides';
import type { MarkupSlide } from '../src/markup/slide';

beforeAll(installFakeCanvas);

const parse = (body: string, options: { steps?: 'explicit' | 'sequential'; styles?: string } = {}) =>
  new MarkupParser().parse(`${options.styles ? `::: styles\n${options.styles}\n:::\n` : ''}::: slide {#s}\n${body}\n:::`, { steps: options.steps });
// The parts a block makes and the slide's elements, the containers aside.
const items = (body: string, options?: Parameters<typeof parse>[1]) => parse(body, options).slides[0].items.filter((item): item is ElementSpec => item instanceof ElementSpec && !(item instanceof LayoutSpec));
const byId = (list: SlideItem[], id: string) => list.find((item): item is ElementSpec => item instanceof ElementSpec && item.id === id)!;
// A node's attributes, its name (the id its directive sees) aside.
const own = (item: ElementSpec) => {
  const attrs = { ...item.attributes };
  if (item.part === 'node') delete attrs.id;
  return attrs;
};

const TIMELINE = [
  '::: timeline {#t processes="p q" x=-5 y=1 width=10 length=5 spacing=2}',
  'q: server',
  'p@1 -> q@3 "m1"',
  'q@2 "(0,1)" snap',
  'p@4 -- q@4.5 {color=RED}',
  '[x]{#cross at=center:p@2}',
  '[[line: p@0 -> p@2, #past]]',
  ':::',
].join('\n');

describe('a timeline', () => {
  it('draws a lifeline for each process, its name at its left, in its frame', () => {
    const list = items(TIMELINE, { styles: 'snap: color=#c0392b' });
    expect(own(byId(list, 't.p'))).toEqual({ from: '(0,0)', to: '(10,0)' });
    expect(own(byId(list, 't.q'))).toEqual({ from: '(0,2)', to: '(10,2)' });
    expect(byId(list, 't.p-name').spans.map((s) => s.content)).toEqual(['p']);
    expect(byId(list, 't.p-name').spans[0].kind).toBe('math');
    expect(byId(list, 't.q-name').spans.map((s) => s.content)).toEqual(['server']);
    expect(own(byId(list, 't.q-name'))).toEqual({ at: 'right:(-0.2,2)' });
    expect([byId(list, 't.p').role, byId(list, 't.p-name').role]).toEqual(['lifeline', 'process']);
  });

  it('turns messages and events into arrows, lines and dots at the points of the processes', () => {
    const list = items(TIMELINE, { styles: 'snap: color=#c0392b' });
    // Line 3 of the block's source: the message.
    const sent = list.find((item) => item.role === 'message' && item.kind === 'arrow')!;
    expect(own(sent)).toEqual({ from: '(2,0)', to: '(6,2)', label: 'm1' });
    const line = list.find((item) => item.role === 'message' && item.kind === 'line')!;
    expect(own(line)).toEqual({ from: '(8,0)', to: '(9,2)', color: 'RED' });
    const dot = list.find((item) => item.role === 'event')!;
    // A dot stands by its center on its point.
    expect(own(dot)).toEqual({ anchor: 'center', x: '4', y: '2', sublabel: '(0,1)', color: '#c0392b' });
  });

  it('lets any element name the point of a process at a time', () => {
    const list = items(TIMELINE, { styles: 'snap: color=#c0392b' });
    expect(byId(list, 't.cross').attributes.at).toBe('center:(4,0)');
    expect(own(byId(list, 't.past'))).toMatchObject({ from: '(0,0)', to: '(4,0)' });
  });

  it('takes the deck\'s styles of its parts', () => {
    const list = items(TIMELINE, { styles: 'snap: color=#c0392b\nlifeline: stroke-width=1 color=#9a9a9a\nmessage: tip-length=0.16\nprocess: font-size=20' });
    expect(byId(list, 't.p').attributes).toMatchObject({ stroke_width: '1', color: '#9a9a9a' });
    expect(list.find((item) => item.role === 'message' && item.kind === 'arrow')!.attributes.tip_length).toBe('0.16');
    expect(byId(list, 't.q-name').attributes.font_size).toBe('20');
  });

  it('follows the steps of the source, line by line', () => {
    const body = '::: timeline {#t processes="p q" length=4 step=+}\np@1 -> q@2 "a"\np@2 -> q@3 "b" {step=+}\nq@3\n:::';
    const list = items(body, { steps: 'sequential' });
    expect(list.map((item) => item.attributes.step ?? '0')).toEqual(['1', '1', '1', '1', '1', '2', '2']);
    // Numbered steps: the block's step for every part without its own.
    const numbered = items('::: timeline {processes="p" length=4 step=2}\np@1 -> p@2 {step=3}\np@3\n:::');
    expect(numbered.map((item) => item.attributes.step)).toEqual(['2', '2', '3', '2']);
  });

  it('is drawn where it says', async () => {
    const built = await slide('', '::: timeline {#t processes="p q" x=4 y=3.5 length=8 spacing=2}\np@2 -> q@6 {#m buff=0}\nq@6 {#e}\n:::');
    const lifeline = element(built, 't.q') as Mobject;
    expect(lifeline.getLeft()[0]).toBeCloseTo(-4, 6);
    expect(lifeline.getRight()[0]).toBeCloseTo(4, 6);
    expect(lifeline.getCenter()[1]).toBeCloseTo(-1, 6);
    expect(element(built, 't.e').getCenter()).toEqual(expect.arrayContaining([expect.closeTo(2, 6), expect.closeTo(-1, 6)]));
    expect(element(built, 't.p-name').getRight()[0]).toBeCloseTo(-4.2, 6);
  });

  it('draws an event as a square of the dot\'s area with shape=square, a message meeting its side', async () => {
    const timeline = '::: timeline {#t processes="p q" x=4 y=3.5 length=8 spacing=2}\np@6 -> q@6 {#m buff=0}\nq@6 control {#e radius=0.1}\np@2 {#r radius=0.1}\n:::';
    const deck = await built(`::: styles\ncontrol: shape=square\n:::\n::: slide {#s}\n${timeline}\n:::`);
    const square = element(deck, 't.e') as Mobject;
    expect(square.getWidth()).toBeCloseTo(0.1 * Math.sqrt(Math.PI), 4);
    expect(square.getHeight()).toBeCloseTo(0.1 * Math.sqrt(Math.PI), 4);
    expect(element(deck, 't.r').getWidth()).toBeCloseTo(0.2, 4);
    // The message ends on the square's top side, not on a circle round it.
    expect((element(deck, 't.m') as Mobject).getBottom()[1]).toBeCloseTo(square.getTop()[1], 2);
    await expect(built('::: slide {#s}\n::: timeline {processes="p" length=3}\np@1 {shape=star}\n:::\n:::')).rejects.toThrow(/round or square, not star/);
  });

  it('is checked', () => {
    expect(() => parse('::: timeline {length=3}\n:::')).toThrow(/needs its processes/);
    expect(() => parse('::: timeline {processes="p p" length=3}\n:::')).toThrow(/named twice/);
    expect(() => parse('::: timeline {processes="p"}\n:::')).toThrow(/length \(in units of time\) or its width/);
    expect(() => parse('::: timeline {processes="p" length=3 color=RED}\n:::')).toThrow(/A timeline takes .*not color=/);
    expect(() => parse('::: timeline {processes="p" length=3}\np@1 -> p@2 "x" 3rd\n:::')).toThrow(/Unexpected "3rd"/);
    expect(() => parse('::: timeline {processes="p" length=3 hide=+}\n:::')).toThrow(/give the timeline hide=N/);
  });

  it('may stand in a group, its parts the group\'s members', () => {
    const group = parse('::: group {#g x=1 y=1 step=2}\n::: timeline {#t processes="p" length=3}\np@1\n:::\n:::').slides[0].items[0] as GroupSpec;
    expect((group.items as ElementSpec[]).map((member) => member.id)).toEqual(['g.t.p', 'g.t.p-name', 'g.t.1', 'g.t']);
    // A timeline shown at one click, or as a caption, takes its dashed part along, the plain
    // stretch under the part never seen.
    for (const step of ['+', '-1']) {
      const shown = items(`::: timeline {#w processes="p q" length=6 step=${step}}\np@1 -> q@2 "m"\nq@2.5 .. q@3.6 {dashed=true}\n:::`, { steps: 'sequential' });
      const at = step === '+' ? '1' : '-1';
      expect(new Set(shown.map((member) => member.attributes.step))).toEqual(new Set([at]));
      expect(byId(shown, 'w.q-2-before').attributes.opacity).toBe('0');
    }
    // A process's line colors its name; an arrow or a line takes dx and dy.
    const named = parse('::: timeline {#t processes="p" length=3}\np: Alice {color=RED}\n:::\n[[line: (0,0) -> (1,0), #l, dx=0.5 dy=0.2]]').slides[0].items as ElementSpec[];
    expect(named.find((member) => member.id === 't.p-name')?.attributes.color).toBe('RED');
    expect(named.find((member) => member.id === 'l')?.attributes.dx).toBe('0.5');
    expect(() => parse('::: timeline {processes="p" length=3}\np: Alice {width=2}\n:::')).toThrow(/takes its name, length= and color=/);
    // Inside its group, a graph or a timeline is named by its own id, as a text of the group is.
    const boxed = parse('::: group {#p}\n::: graph {#k}\na (0,0)\nb (1,0)\na -- b\n:::\nNo crossing. {#note below=#k}\n[[box: #k #note]]\n:::').slides[0].items[0] as GroupSpec;
    const members = boxed.items as ElementSpec[];
    expect(members.find((member) => member.id === 'note')?.attributes.below).toBe('#p.k');
    expect(members.find((member) => member.kind === 'box')?.attributes.target).toBe('p.k note');
  });
});

describe('a block stepped as a whole, line by line (rule B)', () => {
  const steps = (body: string, mode: 'explicit' | 'sequential') => Object.fromEntries(items(body, { steps: mode })
    .map((item) => [item.id, `${item.attributes.step ?? ''}/${item.attributes.hide ?? ''}`]));

  it('gives every line its step and hide with numbered steps, a plain element as a node', () => {
    const got = steps('Start {#start}\n\n::: graph {#g step=1 hide=2}\nA (0,0)\nB (2,0)\nA -> B\n[x]{#x at=(1,1)}\n:::', 'explicit');
    expect(got).toMatchObject({ start: '/', 'g.A': '1/2', 'g.B': '1/2', 'g.3': '1/2', 'g.x': '1/2' });
  });

  it('starts its first line at its step with sequential steps, whatever that line is, and hides every line', () => {
    const last = steps('Start {#start}\n\n::: graph {#g step=1 hide=2}\nA (0,0)\nB (2,0)\nA -> B\n[x]{#x at=(1,1)}\n:::', 'sequential');
    expect(last).toMatchObject({ start: '/', 'g.A': '1/2', 'g.B': '1/2', 'g.3': '1/2', 'g.x': '1/2' });
    const first = steps('Start {#start}\n\n::: graph {#g step=1 hide=2}\n[x]{#x at=(1,1)}\nA (0,0)\nB (2,0)\nA -> B\n:::', 'sequential');
    expect(first).toMatchObject({ start: '/', 'g.x': '1/2', 'g.A': '1/2', 'g.B': '1/2', 'g.4': '1/2' });
    // A first line with a step of its own keeps it; the lines after follow it.
    const own = steps('::: timeline {#t processes="p" length=4 step=+}\n[note]{#n at=p@1 step=3}\np@2\n:::', 'sequential');
    expect(own).toMatchObject({ 't.p': '1/', 't.p-name': '1/', 't.n': '3/', 't.2': '3/' });
  });

  it('steps a grid of tiles as other blocks', () => {
    const document = new MarkupParser().parse('::: slide {#r}\n[t]{#t step=+}\n\n::: grid {columns=2 step=4 hide=6}\n[[include: #a verdict="x"]]\n[[include: #b]]\n:::\n:::\n::: slide {#a}\nA\n:::\n::: slide {#b}\nB\n:::', { steps: 'sequential' });
    const r = document.slides.find((s) => s.id === 'r')!.items;
    const visit = (target: string) => (r.find((item) => item instanceof IncludeSpec && item.target === target) as IncludeSpec).attributes.step;
    expect([visit('a'), visit('b')]).toEqual(['4', '5']);
    // The verdict comes the click after its tile's visit, and goes with the block.
    expect(byId(r, 'a-verdict').attributes).toMatchObject({ step: '5', hide: '6' });
    expect(() => new MarkupParser().parse('::: slide {#r}\n::: grid {step=+}\n[[include: #a]]\n:::\n:::\n::: slide {#a}\nA\n:::')).toThrow(/steps: sequential/);
  });
});

describe('a point where an event stands', () => {
  const styled = (body: string) => built(`::: styles\nevent: radius=0.15\n:::\n::: slide {#s}\n${body}\n:::`);

  it('names the event, so that a message stops at its border as an arrow between circles does', async () => {
    const timeline = await styled('::: timeline {#t processes="p q" length=4 x=4 y=3.5 width=8}\np@1 "e"\nq@3 "f"\np@1 -> q@3 {#m}\n:::');
    const m = 't.m';
    const circles = await styled('[[circle: #c1 at=center:(6,3.5) radius=0.15]]\n\n[[circle: #c2 at=center:(10,4.5) radius=0.15]]\n\n[[arrow: #c1 -> #c2, #m]]');
    const box = (slide: MarkupSlide, id: string) => [element(slide, id).getLeft()[0], element(slide, id).getRight()[0], element(slide, id).getTop()[1], element(slide, id).getBottom()[1]];
    box(timeline, m).forEach((value, i) => expect(value).toBeCloseTo(box(circles, 'm')[i], 6));
    expect(element(timeline, m).getLeft()[0]).toBeGreaterThan(-2 + 0.15);
  });

  it('is named with an anchor, and stays a point without an event', () => {
    const list = items('::: timeline {#t processes="p q" length=4}\np@1\n[a]{#a at=bottom:p@1.top}\n[b]{#b at=center:q@2}\np@1 -> q@2\n:::');
    expect(byId(list, 't.a').attributes.at).toBe('bottom:#t.1.top');
    expect(byId(list, 't.b').attributes.at).toBe('center:(2,1)');
    expect(list.find((item) => item.role === 'message')!.attributes).toMatchObject({ from: '#t.1', to: '(2,1)' });
    expect(() => items('::: timeline {processes="p" length=4}\n[a]{at=p@2.top}\n:::')).toThrow(/p@2 names no event, so it has no .top/);
  });

  it('is reached at its border in a graph too', async () => {
    const graph = await styled('::: graph {#g x=8 y=4.5}\nA (-2,-1) {radius=0.15}\nB (2,0) {radius=0.15}\nA -> B {#m}\n:::');
    const circles = await styled('[[circle: #c1 at=center:(6,3.5) radius=0.15]]\n\n[[circle: #c2 at=center:(10,4.5) radius=0.15]]\n\n[[arrow: #c1 -> #c2, #m]]');
    expect(element(graph, 'g.m').getLeft()[0]).toBeCloseTo(element(circles, 'm').getLeft()[0], 6);
  });
});

describe('a graph', () => {
  const GRAPH = [
    '::: graph {#n x=1 y=-1 scale=2}',
    'A (0,0)',
    'B (1,0.5) "Bob" big',
    't (2,0) rectangle {width=0.2 height=0.8}',
    'A -> B "3" {bend=20}',
    'B -- t',
    '[[circle: #around at=center:#A radius=0.6]]',
    ':::',
  ].join('\n');

  it('places nodes, sized as their style says or by default, and joins them by edges', () => {
    const list = items(GRAPH, { styles: 'big: radius=0.5' });
    // Each by its center on its point, in the graph's frame, y downward as the slide's.
    expect([byId(list, 'n.A').kind, own(byId(list, 'n.A'))]).toEqual(['circle', { anchor: 'center', x: '0', y: '0', radius: '0.3' }]);
    expect(own(byId(list, 'n.B'))).toEqual({ anchor: 'center', x: '1', y: '0.5', label: 'Bob', radius: '0.5' });
    expect([byId(list, 'n.t').kind, own(byId(list, 'n.t'))]).toEqual(['rectangle', { anchor: 'center', x: '2', y: '0', width: '0.2', height: '0.8' }]);
    const edges = list.filter((item) => item.role === 'edge');
    expect(edges.map((item) => [item.kind, own(item)])).toEqual([
      ['arrow', { from: '#n.A', to: '#n.B', label: '3', bend: '20' }],
      ['line', { from: '#n.B', to: '#n.t' }],
    ]);
    expect(byId(list, 'n.around').attributes.at).toBe('center:#n.A');
  });

  it('labels its nodes by their names with labels=true, and takes the node and edge styles', () => {
    const list = items('::: graph {#g labels=true}\nA (0,0)\nB (1,0) ""\nA -> B\n:::', { styles: 'node: radius=0.4 fill-color=WHITE\nedge: stroke-width=3' });
    expect(byId(list, 'g.A').attributes).toMatchObject({ label: 'A', radius: '0.4', fill_color: 'WHITE' });
    expect('label' in byId(list, 'g.B').attributes).toBe(false);
    expect(list.find((item) => item.role === 'edge')!.attributes.stroke_width).toBe('3');
    // A node style made for circles gives a rectangle what it takes, and no radius.
    const mixed = items('::: graph {#g x=8 y=4.5}\nA (0,0)\nt (1,0) rectangle\n:::', { styles: 'node: radius=0.4 color=#111111' });
    expect(byId(mixed, 'g.t').attributes).toEqual({ id: 't', anchor: 'center', x: '1', y: '0', color: '#111111', width: '0.6', height: '0.6' });
    expect(byId(mixed, 'g.A').attributes.radius).toBe('0.4');
  });

  it('is checked', () => {
    expect(() => parse('::: graph {labels=yes}\n:::')).toThrow(/labels must be true or false/);
    expect(() => parse('::: graph\nA (0,0)\nA -> Z\n:::')).toThrow(/Unknown arrow endpoint #Z/);
    expect(() => parse('::: graph\nA (0,0)\nA (1,1)\n:::')).toThrow(/Two elements of s have the ID #graph-\d+\.A: this one and the one of line 3/);
  });
});

describe('names local to their blocks (rule D)', () => {
  const TWO = '::: graph {#g1}\nA (0,0)\nB (1,0)\nA -> B\n:::\n\n::: graph {#g2 x=4}\nA (0,0)\nB (1,0)\nA -> B\n:::';

  it('let two graphs of one slide use the same names, each edge joining its own block\'s nodes', () => {
    const list = items(TWO);
    expect(list.filter((item) => item.kind === 'circle').map((item) => item.id)).toEqual(['g1.A', 'g1.B', 'g2.A', 'g2.B']);
    expect(list.filter((item) => item.kind === 'arrow').map((item) => [item.attributes.from, item.attributes.to])).toEqual([['#g1.A', '#g1.B'], ['#g2.A', '#g2.B']]);
  });

  it('are written #block.name from outside, or bare when one block alone has the name', () => {
    const list = items(`${TWO}\n\n[a]{#a at=center:#g2.A}\n\n::: graph {#g3 x=8}\nC (0,0)\n:::\n\n[c]{#c below=#C}\n\n[[blob: #C, #ring]]\n\n[[effect: flash #C step=2]]`, { steps: 'explicit' });
    expect(byId(list, 'a').attributes.at).toBe('center:#g2.A');
    expect(byId(list, 'c').attributes.below).toBe('#g3.C');
    expect(byId(list, 'ring').attributes.target).toBe('g3.C');
    expect(parse(`${TWO}\n\n::: graph {#g3 x=8}\nC (0,0)\n:::\n\n[[effect: flash #C step=2]]`, { steps: 'explicit' }).slides[0].items.at(-1)).toMatchObject({ target: 'g3.C' });
    expect(() => items(`${TWO}\n\n[a]{at=center:#A}`)).toThrow(/#A names a part of several blocks: write #g1.A or #g2.A/);
    // An element of the slide named so wins over a block's part.
    expect(byId(items(`[[dot: #A x=9 y=9]]\n\n${TWO.split('\n\n')[0]}\n\n[a]{#a at=center:#A}`), 'a').attributes.at).toBe('center:#A');
  });

  it('take nodes without a name, an event or any line\'s #id, and edges between anchors', () => {
    const list = items('::: graph {#g x=8 y=4.5}\n(0,0) {radius=0.1}\n(1,0)\np (2,0)\nt (3,0) rectangle\np.right -> t.left\n[x]{#x at=center:#p}\n:::');
    expect(list.filter((item) => item.kind === 'circle').map((item) => item.id)).toEqual(['g.1', 'g.2', 'g.p']);
    expect(list.find((item) => item.kind === 'arrow')!.attributes).toMatchObject({ from: '#g.p.right', to: '#g.t.left' });
    expect(byId(list, 'g.x').attributes.at).toBe('center:#g.p');
    const timeline = items('::: timeline {#t processes="p q" length=4}\np@1 {#e1}\nq@2 {#e2}\np@1 -> q@2\n[x]{#x at=bottom:#e1.top}\n:::\n\n[y]{#y at=center:#t.e2}');
    expect(byId(timeline, 't.e1').kind).toBe('dot');
    expect(timeline.find((item) => item.kind === 'arrow')!.attributes).toMatchObject({ from: '#t.e1', to: '#t.e2' });
    expect(byId(timeline, 't.x').attributes.at).toBe('bottom:#t.e1.top');
    expect(byId(timeline, 'y').attributes.at).toBe('center:#t.e2');
    expect(() => items('::: graph\ntop (0,0)\n:::')).toThrow(/A node may not be named after an anchor: top/);
  });
});

describe('a timeline\'s direction and spacing', () => {
  const at = (body: string, id: string) => byId(items(body), id).attributes;

  it('lets time flow down, left or up, the names at the start of each lifeline', () => {
    expect(at('::: timeline {#t processes="p q" length=4 direction=down x=-2 y=3 spacing=2}\n:::', 't.q')).toMatchObject({ from: '(2,0)', to: '(2,4)' });
    expect(at('::: timeline {#t processes="p q" length=4 direction=down x=-2 y=3}\n:::', 't.p-name').at).toBe('bottom:(0,-0.2)');
    expect(at('::: timeline {#t processes="p" length=4 direction=left x=2 y=0}\n:::', 't.p')).toMatchObject({ from: '(0,0)', to: '(-4,0)' });
    expect(at('::: timeline {#t processes="p" length=4 direction=left x=2 y=0}\n:::', 't.p-name').at).toBe('left:(0.2,0)');
    expect(at('::: timeline {#t processes="p" length=4 direction=up}\n:::', 't.p-name').at).toBe('top:(0,0.2)');
    // Events and messages follow the direction.
    expect(at('::: timeline {#t processes="p q" length=4 direction=down}\np@1 {#e}\n:::', 't.e')).toMatchObject({ x: '0', y: '1' });
    expect(() => items('::: timeline {processes="p" length=4 direction=sideways}\n:::')).toThrow(/direction must be right, left, down or up/);
  });

  it('takes one spacing, or one gap between each two lifelines', () => {
    const list = items('::: timeline {#t processes="p q r" length=4 spacing="1.2 1.4"}\n:::');
    expect(['t.p', 't.q', 't.r'].map((id) => byId(list, id).attributes.from)).toEqual(['(0,0)', '(0,1.2)', '(0,2.6)']);
    expect(() => items('::: timeline {processes="p q r" length=4 spacing="1 2 3"}\n:::')).toThrow(/one between each two lifelines \(2 here\)/);
  });
});

describe('a graph\'s nodes of any kind, and its parallel edges', () => {
  it('draws a node with any directive, centered on its point, an edge reaching it', async () => {
    const list = items('::: graph {#g node-color=RED}\nA (0,0) [[icon: server size=1]] "api"\nB (3,0) [[process: value=1]] big\nC (6,0) [[circle: radius=0.5]]\nA -> B\nB -> C\n:::', { styles: 'big: size=2' });
    expect(byId(list, 'g.A')).toMatchObject({ kind: 'icon', source: 'server', localName: 'A', part: 'node' });
    expect(byId(list, 'g.A').attributes).toMatchObject({ at: 'center:(0,0)', size: '1', label: 'api', color: 'RED' });
    expect(byId(list, 'g.B')).toMatchObject({ kind: 'custom', source: 'process' });
    expect(byId(list, 'g.B').attributes).toMatchObject({ value: '1', size: '2', at: 'center:(3,0)' });
    expect(byId(list, 'g.C').attributes).toMatchObject({ radius: '0.5', at: 'center:(6,0)' });
    const built = await slide('', '::: graph {#g x=8 y=4.5}\nA (0,0) [[circle: radius=0.5]]\nB (3,0)\nA -> B {#e buff=0}\n:::');
    expect(element(built, 'g.e').getLeft()[0]).toBeCloseTo(0.5, 6);
    expect(() => items('::: graph\nA (0,0) [[arrow: (0,0) -> (1,1)]]\n:::')).toThrow(/A node is drawn by one directive that makes an element/);
  });

  it('gives a node drawn by a directive or a shape its name as id, and text() a clear refusal', async () => {
    const list = items('::: graph {#g x=8 y=4.5}\nA (0,0) [[node:]]\nB (2,0)\n(4,0)\n:::');
    expect([byId(list, 'g.A').attributes.id, byId(list, 'g.B').attributes.id, byId(list, 'g.3').attributes.id]).toEqual(['A', 'B', undefined]);
    const module = { default: (options: { text: (s: unknown) => Promise<unknown> }) => options.text(undefined) };
    const { SlideBuilder } = await import('../src/markup/slide');
    const { MarkupParser: Parser } = await import('../src/markup/parser');
    const { Presenter, PresenterConfig } = await import('../src/runtime');
    const root = new SlideBuilder({}).build(new Parser().parse('::: slide {#s}\n[[broken:]]\n:::'), { directiveModules: { broken: module as never } });
    await expect(new Presenter({ config: new PresenterConfig({}) }).play(root)).rejects.toThrow(/asked for the text of an undefined value: text\(\) takes a string/);
  });

  it('keeps a node\'s default size when the block names its class', () => {
    const list = items('::: graph {#g node=place}\nA (0,0)\nt (1,0) rectangle\n:::', { styles: 'place: color=BLUE' });
    expect(byId(list, 'g.A').attributes).toMatchObject({ radius: '0.3', color: 'BLUE' });
    expect(byId(list, 'g.t').attributes).toMatchObject({ width: '0.6', height: '0.6' });
  });

  it('bends two arrows between the same nodes apart, one each way, and leaves a highlight on its edge', () => {
    const list = items('::: graph {#g x=8 y=4.5}\np (0,0)\nt (2,0)\np -> t\nt -> p\nq (0,2)\nr (2,2)\nq -> r\nq -> r {color=RED step=1}\nq -- r\nr -> q {offset=0.1}\nq -> r {bend=30}\n:::', { steps: 'explicit' });
    const bends = list.filter((item) => item.part === 'edge').map((item) => item.attributes.bend ?? item.attributes.offset ?? '');
    // One each way: both to their own right, so on either side of the line between the nodes.
    expect(bends.slice(0, 2)).toEqual(['-20', '-20']);
    // q and r: the opposite arrow shifts by itself, so the others stay straight; the line stays.
    expect(bends.slice(2)).toEqual(['', '', '', '0.1', '30']);
    const same = items('::: graph\nq (0,2)\nr (2,2)\nq -> r\nq -> r {color=RED}\n:::');
    expect(same.filter((item) => item.kind === 'arrow').map((item) => item.attributes.bend)).toEqual([undefined, undefined]);
  });

  it('bends two opposite arrows only when they are on screen together', () => {
    const bends = (body: string) => items(body).filter((item) => item.kind === 'arrow').map((item) => item.attributes.bend ?? '');
    expect(bends('::: graph\nA (0,0)\nB (3,0)\nA -> B {hide=1}\nB -> A {step=1}\n:::')).toEqual(['', '']);
    expect(bends('::: graph\nA (0,0)\nB (3,0)\nA -> B {hide=2}\nB -> A {step=1}\n:::')).toEqual(['-20', '-20']);
    // One that curves by itself leaves the other straight, as the docs say.
    expect(bends('::: graph\na (0,0)\nb (2,0)\na -> b\nb -> a {bend=40}\n:::')).toEqual(['', '40']);
  });

  it('shifts a straight arrow or line sideways with offset=, still ending on the outlines', async () => {
    const built = await slide('', '[[circle: #a at=center:(8,4.5) radius=1]]\n\n[[circle: #b at=center:(12,4.5) radius=1]]\n\n[[line: #a -> #b, #l, offset=0.6]]');
    const line = element(built, 'l');
    expect(line.getTop()[1]).toBeCloseTo(0.6, 6);
    // On the outline of the left circle, 0.6 above its center: x = 0.8.
    expect(line.getLeft()[0]).toBeCloseTo(0.8, 6);
    expect(() => items('[[circle: #a at=center:(8,4.5) radius=1]]\n\n[[circle: #b at=center:(12,4.5) radius=1]]\n\n[[arrow: #a -> #b, offset=0.1, bend=20]]')).toThrow(/offset shifts a straight arrow or line/);
  });
});
