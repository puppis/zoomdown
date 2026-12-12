/** A deck parsed ahead of time: what an export carries in place of its markup. */
import { beforeAll, describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Mobject } from 'manim-web';
import { ElementSpec, IncludeSpec, LayoutSpec, MarkupDocument, SPEC_TABLES, styledKeys } from '../src/markup/ast';
import { decodeDocument, decodeOrigins, encodeDocument, encodeOrigins, type CompiledDeck } from '../src/markup/compiled';
import { compileMarkupDeck, markupDeck } from '../src/markup/deck';
import { MarkupParser } from '../src/markup/parser';
import type { MarkupSlide } from '../src/markup/slide';
import { Presenter, PresenterConfig } from '../src/runtime';
import { deckSettings, FileNames } from '../bin/zoomdown.mjs';
import { installFakeCanvas } from './helpers/slides';

const ROOT = join(__dirname, '..');

const DECK = [
  '---',
  'title: Ahead',
  'colors:',
  "  ink: '#1f4e79'",
  '---',
  '<!-- PLAN: a comment for the author only -->',
  '::: styles',
  'note: color=BLUE',
  ':::',
  '',
  '::: slide {#root}',
  '# Ahead {.note}',
  '',
  '::: align',
  'one && two',
  'three && four',
  ':::',
  '',
  'first line',
  'second line',
  '',
  '::: columns',
  '::: column',
  'left',
  ':::',
  '::: column',
  'right {.note}',
  ':::',
  ':::',
  '',
  '[[include: #a]]',
  '[[include: #b]]',
  '',
  '::: graph {#g}',
  'A (0,0)',
  'B (2,0)',
  'A -> B',
  ':::',
  '',
  '::: notes',
  'Spoken, not shown.',
  ':::',
  ':::',
  '',
  '::: slide {#a}',
  '## A {step=-1}',
  'a',
  ':::',
  '',
  '::: slide {#b}',
  '## B {step=-1}',
  'b',
  ':::',
].join('\n');

/** The document through the data form and back, as an export carries it: JSON and all. */
function roundTrip(document: MarkupDocument): { data: CompiledDeck; decoded: MarkupDocument } {
  const data = JSON.parse(JSON.stringify({ format: 1, ...encodeDocument(document), origins: [], math: false })) as CompiledDeck;
  return { data, decoded: decodeDocument(data, document.basePath) };
}

/** Every element of a slide's items, at any depth of layouts and groups. */
function elements(document: MarkupDocument): ElementSpec[] {
  const found: ElementSpec[] = [];
  const visit = (items: readonly unknown[]) => {
    for (const item of items) {
      if (item instanceof ElementSpec) found.push(item);
      if (item instanceof LayoutSpec) visit(item.members);
      if (item instanceof ElementSpec && 'items' in item) visit((item as unknown as { items: unknown[] }).items);
    }
  };
  for (const slide of document.slides) visit(slide.items);
  return found;
}

/** A text file of the disk by its URL, as `fetch` would answer it. */
async function disk(url: string): Promise<Response> {
  try {
    return new Response(await fs.readFile(fileURLToPath(url)));
  } catch {
    return new Response(null, { status: 404 });
  }
}

/** A deck on disk parsed ahead of time, as `zoomdown build` does it (its front matter read from the disk). */
async function compileFile(path: string) {
  const { settings: config, body } = await deckSettings(path);
  return compileMarkupDeck({
    source: body, basePath: pathToFileURL(path).href, title: config.title, root: config.root, layout: config.layout as never, presenter: config.presenter as never,
    background: config.background, viewport: config.viewport, macros: config.macros as never, colors: config.colors, styles: config.styles as never,
    showOutline: config.showOutline, theme: config.theme, paths: config.paths, artworks: config.artworks, themes: config.themes, components: (config as { components?: string[] }).components,
  }, disk);
}

describe('a deck parsed ahead of time', () => {
  beforeAll(() => installFakeCanvas());

  it('carries the parsed records as data and back, shared where they were, the parser\'s tables filled again', () => {
    const document = new MarkupParser().parse(DECK.split('---\n').slice(2).join('---\n'), { styles: { note: { color: 'BLUE' } } });
    const { data, decoded } = roundTrip(document);
    // The same data again from the decoded records: nothing was lost or added.
    expect(JSON.stringify(encodeDocument(decoded))).toBe(JSON.stringify({ objects: data.objects, tables: data.tables }));
    expect(decoded).toBeInstanceOf(MarkupDocument);
    expect(decoded.slides.map((slide) => slide.id)).toEqual(document.slides.map((slide) => slide.id));
    expect(decoded.slides[0].notesFor(null)).toBe('Spoken, not shown.');
    const before = elements(document);
    const after = elements(decoded);
    expect(after.map((item) => [item.constructor.name, item.id, item.kind])).toEqual(before.map((item) => [item.constructor.name, item.id, item.kind]));
    // What texts share (a run of lines, an align block) is shared again, by the same texts.
    const sharing = (list: ElementSpec[], key: 'run' | 'align') => list.map((item) => (item[key] ? list.findIndex((other) => other[key] === item[key]) : -1));
    expect(sharing(after, 'run')).toEqual(sharing(before, 'run'));
    expect(sharing(after, 'align')).toEqual(sharing(before, 'align'));
    // The tables kept by identity: the styled keys, the layout holding an item, the include before on a row.
    expect(after.map((item) => [...styledKeys(item)])).toEqual(before.map((item) => [...styledKeys(item)]));
    const holders = (list: ElementSpec[]) => list.map((item) => (SPEC_TABLES.holder.get(item) as ElementSpec | undefined)?.id ?? null);
    expect(holders(after)).toEqual(holders(before));
    expect(holders(before).filter(Boolean).length).toBeGreaterThan(0);
    const includes = (doc: MarkupDocument) => doc.slides[0].items.filter((item): item is IncludeSpec => item instanceof IncludeSpec);
    expect(includes(decoded).map((item) => (SPEC_TABLES.row.get(item) as IncludeSpec | undefined)?.target ?? null))
      .toEqual(includes(document).map((item) => (SPEC_TABLES.row.get(item) as IncludeSpec | undefined)?.target ?? null));
  });

  it('refuses what it cannot carry, rather than lose it', () => {
    const document = new MarkupParser().parse('::: slide {#s}\nx\n:::');
    (document.slides[0].attributes as Record<string, unknown>).hook = () => undefined;
    expect(() => encodeDocument(document)).toThrow(/function/);
    const other = new MarkupParser().parse('::: slide {#s}\nx\n:::');
    (other.slides[0].items as unknown as Record<string, unknown>).extra = 1;
    expect(() => encodeDocument(other)).toThrow(/list with properties/);
    expect(() => decodeDocument({ format: 2 } as unknown as CompiledDeck)).toThrow(/export it again/);
  });

  it('keeps the file and line of every line in runs', () => {
    const origins = [{ file: '', line: 1 }, { file: '', line: 2 }, { file: 'parts/a.zd', line: 1 }, { file: 'parts/a.zd', line: 2 }, { file: '', line: 5 }];
    expect(encodeOrigins(origins)).toEqual([['', 1, 2], ['parts/a.zd', 1, 2], ['', 5, 1]]);
    expect(decodeOrigins(encodeOrigins(origins))).toEqual(origins);
  });

  it('holds neither the markup nor its comments, and builds the slides its markup builds', async () => {
    const { settings, compiled } = await compileMarkupDeck({ source: DECK });
    const data = JSON.stringify(compiled);
    expect(data).not.toContain('PLAN');
    expect(data).not.toContain('::: ');
    expect(data).not.toContain('{.note}');
    expect(settings).toMatchObject({ title: 'Ahead', colors: { ink: '#1f4e79' } });
    const boxes = async (deck: ReturnType<typeof markupDeck>) => {
      const root = (await deck.deck()) as MarkupSlide;
      await new Presenter({ config: new PresenterConfig({}) }).play(root);
      const box = (obj: Mobject) => [obj.getLeft()[0], obj.getBottom()[1], obj.getRight()[0], obj.getTop()[1]].map((value) => Math.round(value * 1000) / 1000);
      return {
        title: deck.title,
        elements: [...root.elements].map(([id, obj]) => [id, box(obj)]),
        steps: root.animationSteps,
        children: root.children.map((child) => child.name),
        source: root.source,
      };
    };
    const fromMarkup = await boxes(markupDeck({ source: DECK }));
    const fromData = await boxes(markupDeck({ compiled: JSON.parse(data), ...settings }));
    expect(fromData).toEqual(fromMarkup);
    expect(fromMarkup.elements.length).toBeGreaterThan(5);
  });

  it('parses the tour, the pattern gallery and the Euclid example, their imports, themes and components with them', async () => {
    for (const path of ['examples/tour/slides.zd', 'editing/skills/zoomdown-slide-design/assets/gallery.zd', 'editing/skills/zoomdown-slide-design/examples/euclid/slides.zd']) {
      const { compiled } = await compileFile(join(ROOT, path));
      const decoded = decodeDocument(JSON.parse(JSON.stringify(compiled)));
      expect(JSON.stringify(encodeDocument(decoded)), path).toBe(JSON.stringify({ objects: compiled.objects, tables: compiled.tables }));
      // No folder of this computer travels.
      expect(JSON.stringify(compiled), path).not.toContain(ROOT.split('/').filter(Boolean)[0]);
      expect(decoded.slides.length, path).toBeGreaterThan(2);
      // Lines imported from other files keep their file.
      if (path.startsWith('examples/tour')) expect(compiled.origins.some(([file]) => file.startsWith('parts/'))).toBe(true);
    }
  }, 60_000);
});

describe('the files an export takes along', () => {
  const file = (key: string, inside = key) => ({ key, inside });

  it('are those the deck names, by path or by name', () => {
    const names = new FileNames();
    names.addValue({ source: 'pics/My%20Photo.PNG', attrs: { font: 'Inter', icon: 'server', src: './data/sales.csv' } });
    expect(names.mentions(file('pics/my photo.png'))).toBe(true);
    expect(names.mentions(file('data/sales.csv'))).toBe(true);
    expect(names.mentions(file('artworks/0/server.svg', 'server.svg'))).toBe(true);
    expect(names.mentions(file('fonts/0/Inter-BoldItalic.woff2', 'Inter-BoldItalic.woff2'))).toBe(true);
    expect(names.mentions(file('README.md'))).toBe(false);
    expect(names.mentions(file('pdf/lecture.pdf'))).toBe(false);
    expect(names.mentions(file('pics/other.png'))).toBe(false);
  });

  it('take a whole folder only where code writes it in a path', () => {
    const names = new FileNames();
    names.addValue({ source: 'frames/one.png' });
    expect(names.mentions(file('frames/two.png'))).toBe(false);
    names.addText("const url = `frames/frame${i}.png`; fetch('../data/' + name)", true);
    expect(names.mentions(file('frames/two.png'))).toBe(true);
    expect(names.mentions(file('data/any.json'))).toBe(true);
    expect(names.mentions(file('other/any.json'))).toBe(false);
  });
});
