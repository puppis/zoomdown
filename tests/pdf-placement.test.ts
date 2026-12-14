import { beforeAll, describe, expect, it } from 'vitest';
import type { Rectangle } from 'manim-web';
import { MarkupParser } from '../src/markup/parser';
import { MarkupSlide, SlideBuilder } from '../src/markup/slide';
import { ElementSpec, idProblem } from '../src/markup/ast';
import { Presenter, PresenterConfig } from '../src/runtime';
import { Slide, pageSequence } from '../src/slides';
import { DensityImage, PAGE_IMAGES, PictureStack } from '../src/density';
import { migrateFiles, migrateMarkup } from '../src/markup/migrate';
import { element, installFakeCanvas } from './helpers/slides';

beforeAll(installFakeCanvas);

const parse = (source: string) => new MarkupParser().parse(source);

describe('an ID that cannot be one', () => {
  it('says why and what to write instead', () => {
    expect(idProblem('step1')).toBeNull();
    expect(idProblem('1step')).toBe('an ID starts with a letter or an underscore, not a digit; write #step1 or #_1step');
    expect(idProblem('2-phase')).toContain('write #phase-2 or #_2-phase');
    // An ordinal keeps its digits.
    expect(idProblem('2nd-part')).toContain('write #_2nd-part');
    expect(idProblem('a b')).toBe('an ID holds only letters, digits, _, - and ., not " "; write #a-b');
  });

  it('is refused on a slide, an element, a PDF and a reference, with the suggestion', () => {
    expect(() => parse('::: slide {#1step}\n# A\n:::')).toThrow(/Line 1: #1step cannot be the ID of a slide: .*write #step1 or #_1step/);
    expect(() => parse('::: slide {#s}\n[x]{#1step}\n:::')).toThrow(/Line 2: #1step cannot be an ID: .*write #step1/);
    expect(() => parse('::: slide {#s}\n[[pdf: a.pdf #1doc]]\n:::')).toThrow(/#1doc cannot be the ID of a PDF: .*write #doc1/);
    expect(() => parse('::: slide {#s}\n[x]{#a}\n\n[y]{below=#1a}\n:::')).toThrow(/below= names #1a, which cannot be an ID/);
  });

  it('tells a duplicate from an invalid one, naming the first', () => {
    expect(() => parse('::: slide {#s}\n# A\n:::\n::: slide {#s}\n# B\n:::')).toThrow(/Line 4: Two slides have the ID #s: this one and the one of line 1/);
    expect(() => parse('::: slide {#s}\n[x]{#a}\n\n[y]{#a}\n:::')).toThrow(/Two elements of s have the ID #a: this one and the one of line 2/);
  });
});

describe('a PDF and preview', () => {
  it('is refused: the first page always shows', () => {
    expect(() => parse('::: slide {#s}\n[[pdf: a.pdf #doc preview]]\n:::')).toThrow(/Line 2: A PDF always shows its first page: drop preview/);
    expect(() => parse('::: slide {#s}\n[[pdf: a.pdf #doc, width=4, preview=false]]\n:::')).toThrow(/drop preview/);
    // A slide's include keeps it.
    expect(() => parse('::: slide {#s}\n[[include: #c preview]]\n:::\n::: slide {#c}\n# C\n:::')).not.toThrow();
  });

  it('is dropped by the migration, which reads the deck as before', async () => {
    const old = '::: slide {#s}\n[[pdf: a.pdf #a preview]]\n\n[[pdf: b.pdf #b, preview=true, width=4]]\n\n`[[pdf: c.pdf #c preview]]`\n:::\n';
    const { text, changes } = migrateMarkup(old);
    expect(text).toContain('[[pdf: a.pdf #a]]');
    expect(text).toContain('[[pdf: b.pdf #b, width=4]]');
    // Code shown on the slide stays as written.
    expect(text).toContain('`[[pdf: c.pdf #c preview]]`');
    expect(changes['no preview on a PDF']).toBe(2);
    const disk = new Map<string, string>([['/d/slides.zd', old]]);
    const files = {
      read: async (path: string) => disk.get(path) as string,
      write: async (path: string, written: string) => { disk.set(path, written); },
      join: (base: string, path: string) => `${base}/${path}`,
      dirname: (path: string) => path.slice(0, path.lastIndexOf('/')),
    };
    const report = await migrateFiles(['/d/slides.zd'], files);
    expect(report.decks).toEqual([{ path: '/d/slides.zd', error: null }]);
    expect(disk.get('/d/slides.zd')).toBe(text);
  });
});

describe('a link to a slide or a PDF', () => {
  it('is written #slide=id; a bare #id naming one is refused', () => {
    expect(() => parse('::: slide {#s}\n[[pdf: a.pdf #doc]]\n\n[go]{href=#slide=doc}\n:::')).not.toThrow();
    expect(() => parse('::: slide {#s}\n[[pdf: a.pdf #doc]]\n\n[go]{href=#doc}\n:::')).toThrow(/A link to the PDF #doc is written #slide=doc/);
    expect(() => parse('::: slide {#s}\nSee [the end](#e).\n\n[[include: #e]]\n:::\n::: slide {#e}\n# E\n:::')).toThrow(/A link to the slide #e is written #slide=e/);
    // A bare # naming nothing of the deck is left alone.
    expect(() => parse('::: slide {#s}\n[go]{href=#top}\n:::')).not.toThrow();
  });
});

/** A document of `count` pages `width` by `height`, stacked as `[[pdf: file]]` places one. */
const documentOf = (width: number, height: number, count = 3) =>
  pageSequence(Array.from({ length: count }, (_, index) => new Slide(`Page ${index + 1}`, { width, height })), { name: 'paper.pdf', stack: true });

/** A deck whose PDFs (`documents`: their IDs and page sizes) are loaded, built and played. */
async function deck(source: string, documents: Record<string, [number, number]>) {
  const loaded = new Map(Object.entries(documents).map(([id, [width, height]]) => [id, documentOf(width, height)]));
  const root = new SlideBuilder().build(parse(source), { documents: loaded }) as MarkupSlide;
  const presenter = new Presenter({ config: new PresenterConfig({}) });
  await presenter.play(root);
  const tile = (id: string) => (loaded.get(id) as Slide).viewport as unknown as Rectangle;
  return { root, presenter, tile, loaded };
}

describe('a PDF placed in a slide without a size', () => {
  it('fills the width of the flow when the height allows it', async () => {
    const { root, tile } = await deck('::: slide {#s}\n[[pdf: wide.pdf #doc]]\n:::', { doc: [16, 4] });
    expect(tile('doc').getWidth()).toBeCloseTo(root.width - root.flowLeft - root.flowLeft, 6);
  });

  it('is made smaller to end a margin above the bottom edge, below what comes first', async () => {
    const { root, tile } = await deck('::: slide {#s}\n# A title\n\n[[pdf: slides.pdf #doc]]\n:::', { doc: [16, 12] });
    const view = tile('doc');
    expect(view.getBottom()[1]).toBeCloseTo(-root.height / 2 + root.flowLeft, 6);
    expect(view.getTop()[1]).toBeLessThan(element(root, (root.spec.items[0] as ElementSpec).id).getBottom()[1]);
    expect(view.getWidth() / view.getHeight()).toBeCloseTo(16 / 12, 6);
  });

  it('shares the width with the PDFs written after it, their heights alike', async () => {
    const { root, tile } = await deck('::: slide {#s}\n[[pdf: a.pdf #a]]\n[[pdf: b.pdf #b]]\n:::', { a: [16, 9], b: [16, 9] });
    const gap = tile('b').getLeft()[0] - tile('a').getRight()[0];
    expect(tile('a').getWidth()).toBeCloseTo((root.width - 2 * root.flowLeft - gap) / 2, 6);
    expect(tile('b').getWidth()).toBeCloseTo(tile('a').getWidth(), 6);
    expect(tile('b').getTop()[1]).toBeCloseTo(tile('a').getTop()[1], 6);
  });

  it('keeps a size it is given, and leaves a slide included alone at its own width', async () => {
    const { tile } = await deck('::: slide {#s}\n[[pdf: a.pdf #a width=5]]\n:::', { a: [16, 9] });
    expect(tile('a').getWidth()).toBeCloseTo(5, 6);
    const root = new SlideBuilder().build(parse('::: slide {#s}\n[[include: #c]]\n:::\n::: slide {#c}\n# C\n:::')) as MarkupSlide;
    await new Presenter({ config: new PresenterConfig({}) }).play(root);
    expect((root.children[0].viewport as unknown as Rectangle).getWidth()).toBeCloseTo(6, 6);
  });

  it('is named by its ID in the navigation, for links to its first page', async () => {
    const { presenter, loaded } = await deck('::: slide {#s}\n[[pdf: a.pdf #doc]]\n\n[go]{href=#slide=doc}\n:::', { doc: [16, 9] });
    const navigation = presenter.navigation();
    const first = navigation.slides.find((slide) => slide.id === navigation.targets?.doc);
    expect(first?.name).toBe('Page 1');
    expect((loaded.get('doc') as Slide).linkId).toBe('doc');
  });
});

describe('the move into a PDF', () => {
  /** The camera's moves while a deck with the PDF #doc plays, as `from>to:seconds`. */
  async function moves(source: string, config: ConstructorParameters<typeof PresenterConfig>[0] = {}) {
    const loaded = new Map([['doc', documentOf(16, 9)]]);
    const root = new SlideBuilder().build(parse(source), { documents: loaded }) as MarkupSlide;
    const presenter = new Presenter({ config: new PresenterConfig(config) });
    const seen: string[] = [];
    const time = presenter.transitionTime.bind(presenter);
    presenter.transitionTime = (from: Slide, to: Slide) => {
      const seconds = time(from, to);
      seen.push(`${from.name}>${to.name}:${seconds}`);
      return seconds;
    };
    await presenter.play(root);
    return { seen, zoom: presenter.config.transitionTime };
  }

  it('zooms from the slide into its first page and cuts between its pages, as written in the docs', async () => {
    const { seen, zoom } = await moves('::: slide {#s}\n[[pdf: a.pdf #doc]]\n:::');
    expect(seen).toEqual([`s>Page 1:${zoom}`, 'Page 1>Page 2:0', 'Page 2>Page 3:0', `Page 3>s:${zoom}`]);
  });

  it('follows its transition=, as an include does', async () => {
    expect((await moves('::: slide {#s}\n[[pdf: a.pdf #doc transition=cut]]\n:::')).seen.slice(0, 2)).toEqual(['s>Page 1:0', 'Page 1>Page 2:0']);
    // A zoom in a deck that cuts.
    const { seen, zoom } = await moves('::: slide {#s}\n[[pdf: a.pdf #doc transition=zoom]]\n:::', { transition: 'cut' });
    expect(seen.slice(0, 2)).toEqual([`s>Page 1:${zoom}`, 'Page 1>Page 2:0']);
  });
});

/** A picture that draws a canvas of the size asked, and counts its drawings. */
class Counted extends DensityImage {
  drawings = 0;

  constructor(stack?: { stack: PictureStack; index: number }) {
    super([4, 3], { width: 4, stack });
    this._start();
  }

  override copy(): Counted {
    return new Counted();
  }

  protected async _draw(pixels: number): Promise<HTMLCanvasElement | null> {
    this.drawings += 1;
    const canvas = document.createElement('canvas');
    canvas.width = pixels;
    canvas.height = Math.round((pixels * 3) / 4);
    return canvas;
  }
}

describe('the pictures of a stack', () => {
  it('wait to be asked, while a picture on its own asks for its small picture at once', async () => {
    const stack = new PictureStack();
    const pages = [0, 1, 2].map((index) => new Counted({ stack, index }));
    const alone = new Counted();
    await DensityImage.settle();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(stack.members).toEqual(pages);
    expect(pages.map((page) => page.wantedPixels)).toEqual([0, 0, 0]);
    expect(pages.every((page) => page.drawings === 0)).toBe(true);
    expect(alone.wantedPixels).toBe(alone.basePixels);
    for (const picture of [...pages, alone]) picture.dispose();
  });

  it('give their pictures back when released, and draw again when asked', async () => {
    const stack = new PictureStack();
    const page = new Counted({ stack, index: 0 });
    page.request(600, 0, true);
    await DensityImage.settle();
    expect(page.shownPixels).toBe(600);
    page.release();
    expect(page.shownPixels).toBe(0);
    expect(page.wantedPixels).toBe(0);
    // Drawn ahead, a picture is waited for by a capture.
    page.request(600, 0.5, false, true);
    await DensityImage.settle();
    expect(page.shownPixels).toBe(600);
    expect(page.drawings).toBe(2);
    page.dispose();
    expect(PAGE_IMAGES.has(page)).toBe(false);
    expect(stack.members[0]).toBeUndefined();
  });
});
