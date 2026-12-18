import { describe, expect, it } from 'vitest';
import { MarkupParser } from '../src/markup/parser';
import { ElementSpec, CodeSlideSpec, GroupSpec, IncludeSpec, parseAttributes, readLegacy, type SlideItem } from '../src/markup/ast';
import { expandImports } from '../src/markup/imports';
import { parseSettings } from '../src/markup/frontmatter.mjs';
import { migrateFiles, migrateMarkup, migrateSettings } from '../src/markup/migrate';

const parse = (body: string, more = '') => new MarkupParser().parse(`::: slide {#s}\n${body}\n:::${more}`);
const items = (body: string) => parse(body).slides[0].items;
const byId = (list: SlideItem[], id: string) => list.find((item): item is ElementSpec => item instanceof ElementSpec && item.id === id)!;

describe('the former spellings', () => {
  it('are refused with the new spelling, and read as it in legacy mode', () => {
    const cases: Array<[string, RegExp]> = [
      ['Text {#t below:#a}', /"below:#a" is now written below=#a/],
      ['Text {#t font_size=20}', /"font_size" is now written font-size/],
      ['Text {#t start_here}', /"start_here" is now written start-here/],
      ['[[animate: #a, step=1, x=1, rate=ease_in_out]]', /"rate=ease_in_out" is now written rate=ease-in-out/],
      ['[[move_along: #a, step=1, path=#p]]', /"\[\[move_along: …\]\]" is now written \[\[move-along: …\]\]/],
      ['[[skip_next: step=1]]', /"\[\[skip_next: …\]\]" is now written \[\[skip-next: …\]\]/],
      ['[[show: a, step=1]]', /"\[\[show: a …\]\]" is now written \[\[show: #a …\]\]/],
      ['[x]{#t style="color: red"}', /is now written color=red/],
    ];
    for (const [body, message] of cases) expect(() => items(`[[circle: #a x=0 y=0 radius=1]]\n\n[[circle: #p x=2 y=0 radius=1]]\n\n${body}`)).toThrow(message);
    expect(readLegacy(() => parseAttributes('{#t below:#a font_size=20 start_here}', 1))).toEqual({ id: 't', below: '#a', font_size: '20', start_here: 'true' });
    expect(readLegacy(() => parseAttributes('{return-to-parent=false}', 1))).toEqual({ skip_return: 'true' });
  });

  it('include a slide by #id and a class by its name, and say which when a class is named like a slide', () => {
    const list = parse('[[include: #c x=1 width=2]]\n\n[[include: Orbit x=3 width=2]]', '\n::: slide {#c}\nx\n:::').slides[0].items;
    expect(list[0]).toBeInstanceOf(IncludeSpec);
    expect((list[1] as CodeSlideSpec).className).toBe('Orbit');
    expect(() => parse('[[include: c x=1 width=2]]', '\n::: slide {#c}\nx\n:::')).toThrow(/names a class written in code: to include the slide c, write \[\[include: #c\]\]/);
    expect(() => parse('[[subslide: #c]]', '\n::: slide {#c}\nx\n:::')).toThrow(/"\[\[subslide: #c …\]\]" is now written \[\[include: #c …\]\]/);
  });
});

describe('fences', () => {
  it('may be longer than three colons, a container closing with a fence as long as its own', () => {
    const list = items(':::: group {#outer x=1}\n::: group {#inner}\nText {#t}\n:::\n::::');
    expect('id' in list[0] && list[0].id).toBe('outer');
    expect(() => items(':::: group {#outer}\nText\n:::')).toThrow(/This fence of 3 colons closes the container opened on line 2 with 4/);
  });

  it('read what they hold relative to the opening fence, an indented container as one written flush', () => {
    const group = items('  ::: group {#g}\n    **Las Vegas**\n\n    - always correct\n\n    ```python\n    x = 1\n    ```\n  :::')[0] as GroupSpec;
    expect((group.items as ElementSpec[]).map((item) => item.kind)).toEqual(['text', 'text', 'code']);
    expect((group.items[2] as ElementSpec).source).toBe('x = 1');
    // Four spaces further in than the fence is code, as in Markdown; so is it under a fence at the margin.
    expect(((items('  ::: group {#h}\n      x = 1\n  :::')[0] as GroupSpec).items[0] as ElementSpec).kind).toBe('code');
    expect(byId(items('    x = 1'), 'element-1').kind).toBe('code');
    // Each container counts from its own fence.
    const outer = items('  :::: group {#outer}\n    ::: group {#inner}\n      Text\n    :::\n  ::::')[0] as GroupSpec;
    expect(((outer.items[0] as GroupSpec).items[0] as ElementSpec).kind).toBe('text');
    // The lines keep their numbers.
    expect(group.items[1].line).toBe(5);
  });

  it('of notes and components are read relative to their fence as well', async () => {
    const slide = new MarkupParser().parse('::: slide {#s}\nText\n\n  ::: notes\n    Say *twelve*.\n  :::\n:::').slides[0];
    expect(slide.notes[0].markdown).toBe('  Say *twelve*.');
    const { source } = await expandImports('  ::: component card\n    ::: slide {#{{id}}}\n    Text\n    :::\n  :::\n[[card: id=one]]', { load: async () => '' });
    expect(new MarkupParser().parse(source).slides[0].items[0]).toMatchObject({ kind: 'text' });
  });
});

describe('a span', () => {
  it('inside text is inline; a whole paragraph, or braces after the text, are the block\'s', () => {
    expect(byId(items('[Caption]{#c x=2 color=RED}'), 'c').attributes).toMatchObject({ x: '2', color: 'RED' });
    expect(byId(items('Some text {#t x=2}'), 't').attributes).toMatchObject({ x: '2' });
    const inline = items('Some [red]{color=RED} words {#w}');
    expect(byId(inline, 'w').spans.some((span) => span.color === 'RED')).toBe(true);
    expect(() => items('Some text [more]{x=1}')).toThrow(/Inline text supports only color, underline and hover\. Move x=/);
    // As it was read before: the block's attributes, the brackets kept.
    const legacy = readLegacy(() => parse('Some text [more]{#m x=1}')).slides[0].items;
    expect(byId(legacy, 'm').attributes).toMatchObject({ x: '1' });
  });
});

describe('blocks that take their attributes themselves', () => {
  it('a formula after its closing $$, on one line or on the closing line', () => {
    expect(byId(items('$$ x^2 $$ {#f x=1 step=2}'), 'f').attributes).toMatchObject({ x: '1', step: '2' });
    expect(byId(items('$$\n\\int_0^1 f\n$$ {#g y=-1}'), 'g').source).toBe('\\int_0^1 f');
  });

  it('an element container around a table only', () => {
    expect(byId(items('::: element {#tab x=1}\n| a | b |\n| --- | --- |\n| 1 | 2 |\n:::'), 'tab').attributes).toMatchObject({ x: '1' });
    expect(() => items('::: element {#f x=1}\n$$ x $$\n:::')).toThrow(/a formula takes them after its closing \$\$/);
    expect(() => items('::: element {#p x=1}\nSome text\n:::')).toThrow(/a block takes them at its end/);
  });
});

describe('settings', () => {
  it('are written with hyphens and read in camelCase; camelCase is a former spelling', () => {
    expect(parseSettings('show-outline: true\nlayout: { font-size: 24, text-anchor: top-left }\npresenter: { transition-time: 1 }', 'x'))
      .toEqual({ showOutline: true, layout: { fontSize: 24, textAnchor: 'top-left' }, presenter: { transitionTime: 1 } });
    expect(() => parseSettings('layout: { fontSize: 24 }', 'x')).toThrow(/"fontSize" under layout: is now written font-size/);
    expect(parseSettings('layout: { fontSize: 24 }', 'x', { legacy: true })).toEqual({ layout: { fontSize: 24 } });
  });
});

describe('the migration', () => {
  it('rewrites each former spelling, leaving code, formulas and quoted values alone', () => {
    const deck = [
      '---', 'layout:', '  fontSize: 24', '---',
      '::: slide {#a}',
      'Text {#t below:#x font_size=20 start_here}',
      '[[move_along: x, step=1, path=#p, rate=ease_in]]',
      '[[subslide: Orbit x=1]]',
      'Some text [more]{x=1}',
      '`below:#code` and $a_b=1$ and label="x_y=2"',
      '```python {#l font_size=12}', 'k_v=1', '```',
      '::: element {#f x=1}', '$$ x $$', ':::',
      ':::',
    ].join('\n');
    const { text, changes } = migrateMarkup(deck);
    expect(text).toContain('  font-size: 24');
    expect(text).toContain('Text {#t below=#x font-size=20 start-here}');
    expect(text).toContain('[[move-along: #x, step=1, path=#p, rate=ease-in]]');
    // What changed meaning is left alone unless the release the deck was written for is known.
    expect(text).toContain('[[include: Orbit x=1]]');
    expect(text).toContain('Some text [more] {x=1}');
    expect(text).toContain('`below:#code` and $a_b=1$ and label="x_y=2"');
    expect(text).toContain('```python {#l font-size=12}\nk_v=1');
    expect(text).toContain('$$ x $$ {#f x=1}');
    expect(text.split('\n')).toHaveLength(deck.split('\n').length);
    expect(changes['below:#a is below=#a']).toBe(1);
    // Written for 0.8.21: an include stood by its center, and coordinates started at the slide's
    // center (16 × 9), y upward; an omitted axis of an include was 0.
    const former = migrateMarkup(deck, { from: '0.8.21' }).text;
    expect(former).toContain('[[include: Orbit x=9 anchor=center y=4.5]]');
    expect(former).toContain('Some text [more] {x=9}');
    expect(former).toContain('$$ x $$ {#f x=9}');
    expect(migrateSettings('styles:\n  big: \'font_size=40\'\nlayout:\n  codeFont: Mono').text).toBe('styles:\n  big: \'font-size=40\'\nlayout:\n  code-font: Mono');
  });

  it('writes the files only when every deck reads the same before and after', async () => {
    const disk = new Map<string, string>([
      ['/d/course.yaml', 'layout:\n  fontSize: 24\nstyles:\n  note: \'font_size=20\'\n'],
      ['/d/talk/slides.zd', '---\nextends: ../course.yaml\n---\n::: slide {#a}\n# Title {#h}\n\nText {.note below:#h}\n\n[[include: b x=4 width=3]]\n:::\n\n::: slide {#b}\nB\n:::\n'],
    ]);
    const files = {
      read: async (path: string) => { if (!disk.has(path)) throw new Error(`no ${path}`); return disk.get(path) as string; },
      write: async (path: string, text: string) => { disk.set(path, text); },
      join: (base: string, path: string) => (path.startsWith('/') ? path : `${base}/${path}`.replace(/\/[^/]+\/\.\.\//g, '/')),
      dirname: (path: string) => path.slice(0, path.lastIndexOf('/')),
    };
    const report = await migrateFiles(['/d/course.yaml', '/d/talk/slides.zd'], files);
    expect(report.decks).toEqual([{ path: '/d/talk/slides.zd', error: null }]);
    expect(disk.get('/d/talk/slides.zd')).toContain('Text {.note below=#h}');
    expect(disk.get('/d/talk/slides.zd')).toContain('[[include: #b x=4 width=3]]');
    expect(disk.get('/d/course.yaml')).toContain('font-size: 24');
    // A deck that would read differently is left as it was.
    disk.set('/d/talk/other.zd', '::: slide {#o}\nA [span]{color=RED x=1} inside\n:::\n');
    const refused = await migrateFiles(['/d/talk/other.zd'], files);
    expect(refused.decks[0].error).not.toBeNull();
    expect(disk.get('/d/talk/other.zd')).toContain('[span]{color=RED x=1}');
  });

  it('turns a count of waves into wavy=true, in a style and on an arrow', async () => {
    const disk = new Map<string, string>([
      ['/d/waves.zd', "---\nstyles:\n  run: 'stroke-width=1.5 wavy=4 amplitude=0.07'\n---\n::: slide {#a}\n[[arrow: (1,1) -> (3,1), wavy=1.2, amplitude=0.18]]\n\n[[arrow: (1,2) -> (3,2) .run]]\n:::\n"],
    ]);
    const files = {
      read: async (path: string) => disk.get(path) as string,
      write: async (path: string, text: string) => { disk.set(path, text); },
      join: (base: string, path: string) => (path.startsWith('/') ? path : `${base}/${path}`),
      dirname: (path: string) => path.slice(0, path.lastIndexOf('/')),
    };
    const report = await migrateFiles(['/d/waves.zd'], files);
    expect(report.decks).toEqual([{ path: '/d/waves.zd', error: null }]);
    expect(disk.get('/d/waves.zd')).toContain("run: 'stroke-width=1.5 wavy=true amplitude=0.07'");
    expect(disk.get('/d/waves.zd')).toContain('[[arrow: (1,1) -> (3,1), wavy=true, amplitude=0.18]]');
  });
});
