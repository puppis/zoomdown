/** Popups: `hover=#id` and `hover="text"` on elements and words, shown while the pointer rests on them. */
import { beforeAll, describe, expect, it } from 'vitest';
import { ElementSpec, GroupSpec, type SlideItem } from '../src/markup/ast';
import { MarkupParser } from '../src/markup/parser';
import { stateAt, type TimelineEvent } from '../src/player/timeline';
import { PadTaps } from '../src/player/pad';
import { installFakeCanvas } from './helpers/slides';
import { SlideBuilder, type MarkupSlide } from '../src/markup/slide';
import { Presenter, PresenterConfig } from '../src/runtime';

const parse = (body: string, steps: 'explicit' | 'sequential' = 'sequential') => new MarkupParser().parse(`::: slide {#s}\n${body}\n:::`, { steps }).slides[0];
const byId = (items: readonly SlideItem[], id: string): ElementSpec => {
  for (const item of items) {
    if (!(item instanceof ElementSpec)) continue;
    if (item.id === id) return item;
    if (item instanceof GroupSpec) {
      try {
        return byId(item.items, id);
      } catch {
        /* not in this group */
      }
    }
  }
  throw new Error(`no #${id}`);
};

describe('popups in the markup', () => {
  it('marks what hover= names as a popup, kept out of the clicks and the flow', () => {
    const slide = parse('[Dijkstra]{#d hover=#code}\n\n::: group {#code}\npseudocode\n:::\n\nAfter {step=+}\n\n[a note]{#note right-of=#d}\n\n[A term]{hover=#note}');
    const code = byId(slide.items, 'code');
    expect(code.popup).toBe('follows');
    // Kept out of the flow: placed at a point until the player moves it by what opens it.
    expect(code.attributes.x).toBe('0');
    expect(code.attributes.step).toBeUndefined();
    expect(byId(slide.items, 'note').popup).toBe('placed');
    // The text after it counts its click from the element before the popup.
    expect(byId(slide.items, 'element-3').attributes.step).toBe('1');
  });

  it('makes a popup of a text, for an element and for a word', () => {
    const slide = parse('[[circle: #c x=1 y=1 radius=0.5 hover="a *circle*"]]\n\nThe [frontier]{hover="nodes reached"} grows.');
    const trigger = byId(slide.items, 'c');
    expect(trigger.attributes.hover).toBe('#c-popup-1');
    const popup = byId(slide.items, 'c-popup-1');
    expect(popup).toBeInstanceOf(GroupSpec);
    expect(popup.popup).toBe('follows');
    const [box, text] = (popup as GroupSpec).items as ElementSpec[];
    expect([box.kind, box.role, box.attributes.target]).toEqual(['box', 'hover-box', 'c-popup-1-text']);
    expect([text.kind, text.role, text.spans.map((span) => span.content).join('')]).toEqual(['text', 'hover', 'a circle']);
    // A word names its popup by its id alone.
    const paragraph = slide.items.find((item): item is ElementSpec => item instanceof ElementSpec && item.spans.some((span) => span.hover)) as ElementSpec;
    const word = paragraph.spans.find((span) => span.hover);
    expect(word?.content).toBe('frontier');
    expect(byId(slide.items, word?.hover as string).popup).toBe('follows');
  });

  it('says what is wrong with a popup', () => {
    expect(() => parse('Text {hover=#missing}')).toThrow(/names no element standing on the slide/);
    expect(() => parse('Text {hover=#inner}\n\n::: group {#g}\n[x]{#inner}\n:::')).toThrow(/outside groups and layouts/);
    expect(() => parse('Text {hover=#p}\n\n[popup]{#p step=+}')).toThrow(/no step= in it/);
    expect(() => parse('Text {hover=#p}\n\n::: group {#p}\n[x]{hide=2}\n:::')).toThrow(/is in the popup #p/);
    expect(() => parse('Text {hover=#p}\n\n[popup]{#p hover=#q}\n\n[q]{#q}')).toThrow(/opens a popup of its own/);
    // Without #, the value is the popup's text.
    expect(byId(parse('Text {#t hover=p}').items, 't-popup-1').popup).toBe('follows');
    expect(() => parse('A [word]{hover=""} here')).toThrow(/hover cannot be empty/);
    expect(() => parse('A [word]{hover=#p size=2} here')).toThrow(/only color, underline and hover/);
  });

  it('keeps a placement against #HOVERED for the player, and refuses #HOVERED elsewhere', () => {
    const slide = parse('[a]{#a hover=#p}\n\n[popup]{#p at=bottom-left:#HOVERED.top-right buff=0.2}');
    const popup = byId(slide.items, 'p');
    expect(popup.popup).toBe('follows');
    expect(popup.popupPlacement).toEqual({ at: 'bottom-left:#HOVERED.top-right', buff: '0.2' });
    expect(popup.attributes.at).toBeUndefined();
    expect(() => parse('[a]{#a below=#HOVERED}')).toThrow(/only a popup/);
    expect(() => parse('[a]{#HOVERED}')).toThrow(/reserved/);
  });

  it('takes hover where an element takes href, but on a live page', () => {
    expect(() => parse('[[arrow: (0,0) -> (1,1), hover=#p]]\n\n[popup]{#p}')).not.toThrow();
    expect(() => parse('[[iframe: page.html, width=4 height=3 hover=#p]]\n\n[popup]{#p}')).toThrow(/hover/);
  });
});

describe('popups on a slide', () => {
  beforeAll(() => installFakeCanvas());

  it('leave their popups off the slide, and know what opens them', async () => {
    const slide = new SlideBuilder({}).build(new MarkupParser().parse('::: slide {#s}\n[Dijkstra]{#d hover=#code}\n\nThe [frontier]{hover="reached"} grows.\n\n::: group {#code}\npseudocode\n:::\n:::')) as MarkupSlide;
    const presenter = new Presenter({ config: new PresenterConfig({}) });
    await presenter.play(slide);
    const ctx = presenter.contexts.get(slide);
    const code = slide.popup('code');
    expect(code?.markupPopup).toBe('follows');
    expect(ctx?.mobjects.includes(code as never)).toBe(false);
    expect(slide.hoverTriggers.map((trigger) => [trigger.key, trigger.popup])).toEqual([['d', 'code'], ['element-2~0', 'element-2-popup-1']]);
    // A word's trigger lies where the word is on its line.
    const word = slide.hoverTriggers[1];
    const box = word.line?.hovers[word.index as number];
    expect(box && box.right - box.left).toBeGreaterThan(0);
    expect(slide.popup('d')).toBeNull();
  });

  it('place a popup by what opens it: below it by default, or as its own placement says', async () => {
    const source = '::: slide {#s}\n[[rectangle: #a at=center:(4,4) width=2 height=1 hover=#p]]\n\n[[rectangle: #b at=center:(10,6) width=1 height=1 hover=#p]]\n\n'
      + '[[circle: #p radius=0.25]]\n\n[[rectangle: #c at=center:(4,8) width=2 height=1 hover=#q]]\n\n[[circle: #q radius=0.25 at=bottom-left:#HOVERED.top-right]]\n:::';
    const slide = new SlideBuilder({}).build(new MarkupParser().parse(source)) as MarkupSlide;
    await new Presenter({ config: new PresenterConfig({}) }).play(slide);
    const at = (id: string) => slide.elements.get(id) as never as { getLeft(): number[]; getRight(): number[]; getTop(): number[]; getBottom(): number[] };
    const trigger = (key: string) => slide.hoverTriggers.find((candidate) => candidate.key === key) as never;
    const box = (key: string) => ({ left: at(key).getLeft()[0], right: at(key).getRight()[0], top: at(key).getTop()[1], bottom: at(key).getBottom()[1] });
    // Below #a, left-aligned with it; then below #b, which shares it.
    expect(slide.placePopup(trigger('a'), box('a'))).toBe('default');
    expect(at('p').getLeft()[0]).toBeCloseTo(at('a').getLeft()[0], 6);
    expect(at('p').getTop()[1]).toBeLessThan(at('a').getBottom()[1]);
    slide.placePopup(trigger('b'), box('b'));
    expect(at('p').getLeft()[0]).toBeCloseTo(at('b').getLeft()[0], 6);
    // Its bottom-left corner on the top-right corner of what opens it.
    expect(slide.placePopup(trigger('c'), box('c'))).toBe('own');
    expect(at('q').getLeft()[0]).toBeCloseTo(at('c').getRight()[0], 6);
    expect(at('q').getBottom()[1]).toBeCloseTo(at('c').getTop()[1], 6);
  });
});

describe('popups in a talk', () => {
  const stop = { key: 's', step: 0 } as never;
  const events: TimelineEvent[] = [
    { t: 0, type: 'go', stop, autoplay: false },
    { t: 100, type: 'popup', slide: 's', trigger: 'd' },
    { t: 200, type: 'popup', slide: null, trigger: null },
    { t: 300, type: 'popup', slide: 's', trigger: 'e~0' },
    { t: 400, type: 'go', stop, autoplay: true },
  ];

  it('are part of the state a seek rebuilds, a navigation closing them', () => {
    expect(stateAt(events, 50).popup).toBeNull();
    expect(stateAt(events, 150).popup).toEqual({ slide: 's', trigger: 'd' });
    expect(stateAt(events, 250).popup).toBeNull();
    expect(stateAt(events, 350).popup).toEqual({ slide: 's', trigger: 'e~0' });
    expect(stateAt(events, 450).popup).toBeNull();
  });
});

describe('a tablet', () => {
  const stroke = (id: string, x: number, y: number) => ({ op: 'begin' as const, stroke: { id, tool: 'pen' as never, color: '#000', size: 2, pressure: false, samples: [{ x, y, p: 0.5 }] } });

  it('taps where its stroke has no length to speak of, quickly', () => {
    const taps = new PadTaps(8, 500);
    taps.follow(stroke('a', 100, 50), 0);
    taps.follow({ op: 'extend', id: 'a', samples: [{ x: 103, y: 52, p: 0.5 }] }, 50);
    expect(taps.follow({ op: 'end', id: 'a' }, 120)).toEqual({ x: 101.5, y: 51, id: 'a' });
  });

  it('draws whatever moves, or lasts, and never taps a stroke that began elsewhere', () => {
    const taps = new PadTaps(8, 500);
    taps.follow(stroke('b', 0, 0), 0);
    taps.follow({ op: 'extend', id: 'b', samples: [{ x: 40, y: 0, p: 0.5 }, { x: 100, y: 50, p: 0.5 }] }, 80);
    expect(taps.follow({ op: 'end', id: 'b' }, 150)).toBeNull();
    taps.follow(stroke('c', 10, 10), 0);
    expect(taps.follow({ op: 'end', id: 'c' }, 900)).toBeNull();
    expect(taps.follow({ op: 'end', id: 'unknown' }, 10)).toBeNull();
  });
});
