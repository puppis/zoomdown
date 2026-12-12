import { beforeAll, describe, expect, it } from 'vitest';
import type { Mobject } from 'manim-web';
import { StyledLine, baselineY, textLines, type LineMeasure } from '../src/markup/text';
import { element, installFakeCanvas, slide } from './helpers/slides';

// The fake canvas draws a line of dashes, plus and equals signs between 0.2 and 0.3 of the font
// size above the baseline, and any other text from 0.1 below it to 0.7 above, as tall and as
// deep as its plain characters reach: the two inks differ, their boxes must not.
beforeAll(installFakeCanvas);

const run = (text: string) => ({ text, bold: false, italic: false, color: '#000000', mono: false, href: null });
const line = (text: string, measure?: LineMeasure) => new StyledLine({ runs: [run(text)], fontSize: 27, fontFamily: 'serif', baseColor: '#000000', ...(measure ? { measure } : {}) });
/** How far a line's box reaches above and below its baseline. */
const reach = (obj: Mobject) => {
  const base = baselineY(obj);
  return { above: obj.getTop()[1] - base, below: base - obj.getBottom()[1] };
};

describe('a line of text is measured by its line box', () => {
  it('whatever characters it holds: dashes take the same box as letters', () => {
    const dashes = reach(line('---'));
    const letters = reach(line('Hdg'));
    expect(dashes.above).toBeCloseTo(letters.above, 6);
    expect(dashes.below).toBeCloseTo(letters.below, 6);
  });

  it('a line of a listing too, by every plain character', () => {
    const dashes = reach(line('---', 'characters'));
    const letters = reach(line('Hdg', 'characters'));
    expect(dashes.above).toBeCloseTo(letters.above, 6);
    expect(dashes.below).toBeCloseTo(letters.below, 6);
  });

  it('a line of spaces too', () => {
    const blank = reach(line(' '));
    const letters = reach(line('Hdg'));
    expect(blank.above).toBeCloseTo(letters.above, 6);
    expect(blank.below).toBeCloseTo(letters.below, 6);
  });

  it('a character drawn inside a formula keeps its ink', () => {
    const ink = reach(line('---', 'ink'));
    const box = reach(line('---'));
    expect(ink.above).toBeLessThan(box.above - 0.05);
    expect(ink.below).toBeLessThan(box.below - 0.02);
  });
});

describe('texts lined up by their boxes share their baselines', () => {
  const LISTINGS = [
    '```yaml {#a}',
    '---',
    'title: talk',
    '```',
    '',
    '```bash {#b top-aligned=#a left-aligned=#a dx=6}',
    '# show the deck',
    'zoomdown serve talk.zd',
    '```',
  ].join('\n');

  it('two listings with top-aligned=, whatever their first lines', async () => {
    const s = await slide('width=16 height=9', LISTINGS);
    const [a, b] = [element(s, 'a'), element(s, 'b')];
    expect(b.getTop()[1]).toBeCloseTo(a.getTop()[1], 6);
    expect(baselineY(b)).toBeCloseTo(baselineY(a), 6);
    expect(textLines(b)!.first).toBeCloseTo(textLines(a)!.first, 6);
  });

  it('their panels have the same height and margins when the listings have as many lines', async () => {
    const s = await slide('width=16 height=9', `[[box: #a, #pa]]\n\n[[box: #b, #pb]]\n\n${LISTINGS}`);
    const [pa, pb] = [element(s, 'pa'), element(s, 'pb')];
    expect(pb.getTop()[1]).toBeCloseTo(pa.getTop()[1], 6);
    expect(pb.getHeight()).toBeCloseTo(pa.getHeight(), 6);
    expect(pa.getTop()[1] - baselineY(element(s, 'a'))).toBeCloseTo(pb.getTop()[1] - baselineY(element(s, 'b')), 6);
  });

  it('two labels with top-aligned=, one of signs and one of letters', async () => {
    const s = await slide('width=16 height=9', '[=+=]{#a at=top-left:(1,1)}\n\n[Hdg]{#b top-aligned=#a left-aligned=#a dx=4}');
    expect(baselineY(element(s, 'b'))).toBeCloseTo(baselineY(element(s, 'a')), 6);
  });
});

describe("a paragraph's lines reach as far as its font", () => {
  it('a paragraph of inline code alone shares its first baseline with a paragraph of words', async () => {
    const s = await slide('width=16 height=9', [
      ':::: columns', '::: column', '# Text', '', '`2 * (3 + 4)` {#code}', ':::', '::: column', '# Words', '', 'two times seven {#words}', ':::', '::::',
    ].join('\n'));
    expect(baselineY(element(s, 'code'))).toBeCloseTo(baselineY(element(s, 'words')), 6);
    expect(textLines(element(s, 'code'))!.ascent).toBeCloseTo(textLines(element(s, 'words'))!.ascent, 6);
  });
});
