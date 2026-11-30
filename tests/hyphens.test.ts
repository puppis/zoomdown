import { describe, expect, it } from 'vitest';
import { MarkupParser } from '../src/markup/parser';
import { ElementSpec, hyphenatedNames, normalizeStyles, readLegacy, type SlideItem } from '../src/markup/ast';

const parse = (body: string, styles = '') => new MarkupParser().parse(`${styles ? `::: styles\n${styles}\n:::\n` : ''}::: slide {#s}\n${body}\n:::`);
const byId = (items: SlideItem[], id: string) => items.find((item): item is ElementSpec => item instanceof ElementSpec && item.id === id)!;

describe('attribute names with hyphens', () => {
  it('are refused with underscores, and read so only to migrate, as the same names', () => {
    const body = (name: (words: string) => string) => [
      `[[circle: #c x=0 y=0 radius=1 ${name('fill_color')}=RED ${name('fill_opacity')}=0.5 ${name('stroke_width')}=2]]`,
      `[[arrow: #c -> #t, label="x", ${name('label_pos')}=0.3, ${name('tip_length')}=0.2]]`,
      `Text {#t ${name('font_size')}=20 ${name('line_height')}=1.2 right-of=#c}`,
    ].join('\n\n');
    const hyphens = parse(body((words) => words.replace(/_/g, '-')));
    expect(() => parse(body((words) => words))).toThrow(/"fill_color" is now written fill-color/);
    const underscores = readLegacy(() => parse(body((words) => words)));
    expect(JSON.stringify(hyphens)).toBe(JSON.stringify(underscores));
    expect(byId(hyphens.slides[0].items, 'c').attributes).toMatchObject({ fill_color: 'RED', fill_opacity: '0.5', stroke_width: '2' });
    // The relative placements keep their hyphens.
    expect(byId(hyphens.slides[0].items, 't').attributes).toMatchObject({ font_size: '20', 'right-of': '#c' });
  });

  it('in styles, written in the deck or in YAML, and for the deck\'s own directives', () => {
    const styled = parse('[[circle: #c x=0 y=0 radius=1 .ring]]', 'ring: stroke-width=3 fill-color=BLUE');
    expect(byId(styled.slides[0].items, 'c').attributes).toMatchObject({ stroke_width: '3', fill_color: 'BLUE' });
    expect(normalizeStyles({ ring: { 'stroke-width': 3, 'fill-opacity': 0.4 } })).toEqual({ ring: { stroke_width: '3', fill_opacity: '0.4' } });
    // A directive module reads its attributes with underscores.
    expect(byId(parse('[[gauge: #g, fill-color=RED, max-level=3]]').slides[0].items, 'g').attributes).toMatchObject({ fill_color: 'RED', max_level: '3' });
  });

  it('are what messages write; values and what a message quotes keep their underscores', () => {
    expect(() => parse('[[circle: #c x=0 y=0 radius=1 fill-style=plaid]]')).toThrow(/fill-style must be one of/);
    expect(() => parse('Text {font-size=2 font-size=3}')).toThrow(/Duplicate attribute "font-size"/);
    expect(() => parse('Text {font-sise=2}')).toThrow(/Unknown attributes: font-sise/);
    expect(hyphenatedNames('fill_color, then rate=rush-into or [[move-along: …]]; not "my_text", #my_id, .my_class, \\my_macro or images/my_pic.png'))
      .toBe('fill-color, then rate=rush-into or [[move-along: …]]; not "my_text", #my_id, .my_class, \\my_macro or images/my_pic.png');
  });
});

describe('the group and element containers', () => {
  const parse = (body: string) => () => new MarkupParser().parse(`::: slide {#s}\n${body}\n:::`);

  it('are written ::: group {…} and ::: element {…}, with attributes or without', () => {
    const items = new MarkupParser().parse('::: slide {#s}\n::: group {#g x=1 y=2}\n[[circle: #c x=0 y=0 radius=1]]\n:::\n\n::: group\nPlain {#p}\n:::\n\n\n$$ x^2 $$ {#e x=0 y=-2}\n\n:::').slides[0].items;
    expect(items.map((item) => ('id' in item ? item.id : null))).toEqual(['g', 'element-2', 'e']);
    expect(items[0].attributes).toMatchObject({ id: 'g', x: '1', y: '2' });
  });

  it('refuse the former {.group} and {.element} forms, naming the line as it is written now', () => {
    expect(parse('::: {.group #g x=1}\nText\n:::')).toThrow(/^Line 2: ::: \{\.group …\} is now written ::: group \{…\}, like every other container: ::: group \{#g x=1\}$/);
    expect(parse('::: {.element}\nText\n:::')).toThrow(/::: \{\.element …\} is now written ::: element \{…\}, like every other container: ::: element$/);
  });
});
