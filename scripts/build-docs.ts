/**
 * Build the documentation site: every `docs/site/*.md` page and `docs/site/*.ipynb` notebook
 * becomes `docs/html/<name>.html` with a shared layout, navigation, previous/next links and
 * code listings highlighted by the same tokenizer the slides use. A ```zoomdown fence in a
 * page is a live deck, played in the page by the self-contained player (`npm run
 * build:standalone`, copied to docs/html/zoomdown/), next to its markup; a notebook's cells
 * keep the decks their outputs hold, and open live in JupyterLite (`npm run docs:lite`).
 *
 *   npm run docs
 */
import MarkdownIt from 'markdown-it';
import { apiMarkdown } from './api-reference';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { languageFor, tokenizeCode } from '../src/markup/tokens';
import { packTour } from '../desktop/tour.mjs';
import { packSkill } from '../editing/skills/install.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const sourceDir = join(root, 'docs', 'site');
const outDir = join(root, 'docs', 'html');
const standaloneDir = join(root, 'dist', 'standalone');

/**
 * Navigation: sections and their pages in reading order, from the overview of what ZoomDown
 * does to the reference. The sidebar, the pager and the map on the index page all follow it; a
 * page's `##` headings are its subsections.
 */
const NAV: Array<{ title: string; blurb: string; pages: string[] }> = [
  { title: 'Introduction', blurb: 'What ZoomDown is, and a gallery of what it can do, each shown by a live presentation.', pages: ['index', 'features'] },
  { title: 'Getting started', blurb: 'Install the desktop app or a full copy of ZoomDown, open a PDF or a deck, write a first slide, set up your editor, have an AI assistant write or revise decks, and present slides you already have: a PDF, several PDFs as the chapters of one talk, Slajdomat.', pages: ['getting-started', 'editors', 'ai-assistants', 'desktop', 'existing-slides'] },
  { title: 'Presenting', blurb: 'The ideas behind a presentation (slides, slides inside slides, clicks), the tools of the player (laser, pen, whiteboard, camera, tablet), recording a talk, popups that show more while the pointer rests on an element, and what a deck can become: a PDF, a web page, a video.', pages: ['concepts', 'player', 'recording', 'popups', 'exporting'] },
  { title: 'Writing slides', blurb: 'A first deck step by step; then slides and child slides, text, formulas, images and videos, code, tables and charts, web pages, and a notebook to try them.', pages: ['first-deck', 'slides', 'text', 'math', 'images', 'code', 'tables-charts', 'live-pages', 'content'] },
  { title: 'Placing elements', blurb: 'Where elements go and how they look: placing them, rows, columns and grids, groups, styles, the settings of a deck, and a notebook to try them.', pages: ['positioning', 'layouts', 'groups', 'styles', 'configuration', 'layout'] },
  { title: 'Diagrams', blurb: 'Shapes, arrows and lines, graphs and timelines, icons, boxes, braces and blobs, the hand-drawn style, and a notebook to try them.', pages: ['shapes', 'arrows', 'graphs', 'icons', 'enclosures', 'sketch', 'diagrams'] },
  { title: 'Steps and animation', blurb: 'What happens at each click: showing things one at a time, animations, moving the view along a long slide, and a notebook to try them.', pages: ['fragments', 'animations', 'motion'] },
  { title: 'Going further', blurb: 'Reusing markup and extending a deck, slides written in TypeScript, and a deck inside a web page or a notebook.', pages: ['extending', 'code-slides', 'embedding'] },
  { title: 'Reference manuals', blurb: 'For looking things up with the search box: every construct of the markup, the markup on one page, every tool of the player, every command, the API, and an index.', pages: ['manual-markup', 'reference', 'manual-player', 'manual-command', 'api', 'manual-index'] },
];

/** Pages the build writes itself rather than reading from docs/site/: the API manual's body and the index of constructs. */
const GENERATED = new Set(['manual-index']);

/** Features a deck in the documentation has no use for unless a fence asks for them. */
const DOCS_WITHOUT = 'camera record screen';

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function highlight(code: string, language: string): string {
  const lines = tokenizeCode(code.replace(/\n$/, ''), language);
  return lines
    .map((tokens) => tokens.map((token) => {
      const text = escapeHtml(token.text);
      if (token.cls === 'plain' && !token.bold) return text;
      const classes = [token.cls !== 'plain' ? `tk-${token.cls}` : '', token.bold ? 'tk-bold' : ''].filter(Boolean).join(' ');
      return `<span class="${classes}">${text}</span>`;
    }).join(''))
    .join('\n');
}

interface Page {
  name: string;
  title: string;
  description: string;
  html: string;
  headings: Array<{ id: string; text: string }>;
  /** The `###` headings, for the index of constructs. */
  entries: Array<{ id: string; text: string }>;
  /** The tour chapter the page's first "Open in the tour" badge points at, if any. */
  tour: string | null;
}

function slug(text: string): string {
  return text.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** The attributes of a ```zoomdown fence: `key=value`, `key="a value"` or a bare flag. */
function fenceAttributes(info: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const pattern = /([a-z-]+)(?:=(?:"([^"]*)"|(\S+)))?/g;
  for (const match of info.matchAll(pattern)) attributes[match[1]] = match[2] ?? match[3] ?? 'true';
  return attributes;
}

/**
 * A live deck for a ```zoomdown fence: the player in the page, its markup beside it. The fence
 * takes `src=path` (a PDF or a Markdown file instead of the fence's own text),
 * `without="…"` (features to leave out; the camera, the recorder and the screen unless said
 * otherwise, `without=none` keeps them all), `height=…`, `start=…`, `title=…`, `code=hidden`
 * or `code=closed` (the markup folded under the deck) and `caption="…"`.
 */
function liveDeck(info: string, source: string): string {
  const attrs = fenceAttributes(info.replace(/^zoomdown\s*/, ''));
  const without = attrs.without === 'none' ? '' : attrs.without ?? DOCS_WITHOUT;
  const element: string[] = [];
  if (attrs.src) element.push(`src="${escapeHtml(attrs.src)}"`);
  if (without) element.push(`without="${escapeHtml(without)}"`);
  if (attrs.start) element.push(`start="${escapeHtml(attrs.start)}"`);
  if (attrs.title) element.push(`title="${escapeHtml(attrs.title)}"`);
  if (attrs.outline) element.push('outline');
  if (attrs.height) element.push(`style="height: ${escapeHtml(attrs.height)}; aspect-ratio: auto"`);
  const markup = source.replace(/\n$/, '');
  const inline = attrs.src ? '' : `<script type="text/markdown">\n${shapedDeck(markup).replace(/<\/script/gi, '<\\/script')}\n</script>`;
  const showCode = !attrs.src && attrs.code !== 'hidden';
  // The markup follows the deck, folded away on request, never beside it: the deck keeps the whole width.
  const code = showCode ? `<details class="markup"${attrs.code === 'closed' ? '' : ' open'}><summary>The markup</summary><pre><code>${highlight(markup, 'markdown')}</code></pre></details>` : '';
  // A line under the deck says what it shows, for whoever cannot see the canvas; the deck reads it out as its label.
  if (attrs.caption) element.push(`aria-label="${escapeHtml(attrs.caption)}"`);
  const caption = attrs.caption ? `<figcaption>${escapeHtml(attrs.caption)}</figcaption>` : '';
  return `<figure class="live">\n<zoom-down ${element.join(' ')}>${inline}</zoom-down>\n${caption}${code}\n</figure>\n`;
}

/**
 * A deck of a single slide, of a size of its own and without settings, shown in a player of the
 * slide's shape: a short example then takes a short box rather than a 16:9 one with room around
 * it. The settings go to the copy the player reads; the markup shown keeps them out.
 */
function shapedDeck(markup: string): string {
  if (/^---\s*$/m.test(markup.split('\n')[0] ?? '') || /\[\[(include|pdf|subslide)\b/.test(markup)) return markup;
  const slides = [...markup.matchAll(/^\s*:::\s*slide\s*\{([^}]*)\}/gm)];
  if (slides.length !== 1) return markup;
  const width = /(?:^|\s)width=([\d.]+)/.exec(slides[0][1])?.[1];
  const height = /(?:^|\s)height=([\d.]+)/.exec(slides[0][1])?.[1];
  if (!width || !height || Math.abs(Number(width) / Number(height) - 16 / 9) < 0.01) return markup;
  return `---\nviewport: ${width}x${height}\n---\n${markup}`;
}

/** A Markdown renderer with heading anchors (collected into `headings`), admonitions and live decks. */
function makeMarkdown(headings: Page['headings'], entries: Page['entries'] = []): MarkdownIt {
  const md = new MarkdownIt({ html: true, linkify: false, typographer: false, highlight: (code, lang) => highlight(code, languageFor(lang)) });
  // Anchors are unique on a page: a heading whose anchor is taken (svgDrawing after SvgDrawing) gets -2, -3, …
  const used = new Set<string>();
  const anchorOf = (text: string) => {
    let id = slug(text);
    for (let n = 2; used.has(id); n++) id = `${slug(text)}-${n}`;
    used.add(id);
    return id;
  };
  md.renderer.rules.heading_open = (tokens, index) => {
    const token = tokens[index];
    const inline = tokens[index + 1];
    const text = inline.children?.map((child) => child.content).join('') ?? '';
    const id = anchorOf(text);
    token.meta = { ...(token.meta ?? {}), id };
    if (token.tag === 'h2') headings.push({ id, text });
    if (token.tag === 'h3') entries.push({ id, text });
    return `<${token.tag} id="${id}">`;
  };
  md.renderer.rules.heading_close = (tokens, index) => {
    const token = tokens[index];
    const id = (tokens[index - 2]?.meta as { id?: string } | undefined)?.id ?? slug(tokens[index - 1].children?.map((child) => child.content).join('') ?? '');
    return token.tag === 'h2' || token.tag === 'h3' ? `<a class="anchor" href="#${id}" aria-label="Link to this section">#</a></${token.tag}>` : `</${token.tag}>`;
  };
  // Admonitions: a blockquote starting with **Note**, **Tip** or **Warning**.
  const defaultBlockquote = md.renderer.rules.blockquote_open ?? ((tokens, index, options, _env, self) => self.renderToken(tokens, index, options));
  md.renderer.rules.blockquote_open = (tokens, index, options, env, self) => {
    const inline = tokens[index + 2];
    const first = inline?.children?.[1];
    const label = inline?.children?.[0]?.type === 'strong_open' && first ? first.content : '';
    if (['Note', 'Tip', 'Warning'].includes(label)) return `<blockquote class="admonition ${label.toLowerCase()}">`;
    return defaultBlockquote(tokens, index, options, env, self);
  };
  // ```zoomdown fences become live decks.
  md.core.ruler.push('zoomdown', (state) => {
    for (const token of state.tokens) {
      if (token.type !== 'fence' || !/^zoomdown(\s|$)/.test(token.info.trim())) continue;
      token.type = 'html_block';
      token.content = liveDeck(token.info.trim(), token.content);
    }
  });
  return md;
}

function parsePage(name: string, source: string): Page {
  const front = /^---\n([\s\S]*?)\n---\n/.exec(source);
  const meta: Record<string, string> = {};
  if (front) {
    for (const line of front[1].split('\n')) {
      const index = line.indexOf(':');
      if (index > 0) meta[line.slice(0, index).trim()] = line.slice(index + 1).trim();
    }
    source = source.slice(front[0].length);
  }
  const headings: Page['headings'] = [];
  const entries: Page['entries'] = [];
  const html = makeMarkdown(headings, entries).render(source);
  const tour = /class="try" href="(tour\.html#slide=[^"]+)"/.exec(source)?.[1] ?? null;
  return { name, title: meta.title ?? name, description: meta.description ?? '', html, headings, entries, tour };
}

/**
 * The alphabetical index of the manuals, by first letter: every `###` entry of the markup and API
 * manuals, and every `##` and `###` heading of the player and command line manuals.
 */
function indexPage(pages: Map<string, Page>): Page {
  const items: Array<{ text: string; key: string; href: string; where: string }> = [];
  for (const [name, where] of [['manual-markup', 'markup'], ['api', 'API'], ['manual-player', 'player'], ['manual-command', 'command']] as const) {
    const page = pages.get(name);
    if (!page) continue;
    const entries = name === 'manual-player' || name === 'manual-command' ? [...page.headings, ...page.entries] : page.entries;
    for (const entry of entries) {
      const key = name === 'manual-player' || name === 'manual-command'
        ? entry.text.replace(/^(zoomdown\s+|the\s+|a\s+)/i, '').toLowerCase()
        : entry.text.replace(/^(\[\[|:::\s*\{?\.?|\.)/, '').replace(/[^A-Za-z0-9].*$/, '').toLowerCase() || entry.text.toLowerCase();
      items.push({ text: entry.text, key, href: `${name}.html#${entry.id}`, where });
    }
  }
  // Every attribute the markup manual's tables name, under each section that lists it.
  const manual = pages.get('manual-markup');
  if (manual) {
    const titles = new Map(manual.entries.map((entry) => [entry.id, entry.text]));
    const seen = new Set<string>();
    for (const part of manual.html.split(/(?=<h3 id=")/)) {
      const id = /^<h3 id="([^"]+)"/.exec(part)?.[1];
      if (!id) continue;
      for (const row of part.matchAll(/<tr>\s*<td>(.*?)<\/td>/gs)) {
        for (const code of row[1].matchAll(/<code>([a-z][a-z0-9-]*)<\/code>/g)) {
          const name = code[1];
          if (seen.has(`${name} ${id}`)) continue;
          seen.add(`${name} ${id}`);
          items.push({ text: `${name} (${titles.get(id) ?? id})`, key: name, href: `manual-markup.html#${id}`, where: 'attribute' });
        }
      }
    }
  }
  items.sort((a, b) => a.key.localeCompare(b.key) || a.text.localeCompare(b.text));
  const letters = new Map<string, typeof items>();
  for (const item of items) {
    const letter = /^[a-z]/.test(item.key) ? item.key[0].toUpperCase() : '#';
    if (!letters.has(letter)) letters.set(letter, []);
    (letters.get(letter) as typeof items).push(item);
  }
  const html = [...letters.entries()].map(([letter, list]) => `<section class="index-letter"><h2 id="letter-${letter === '#' ? 'other' : letter.toLowerCase()}">${letter}</h2><ul>${list.map((item) => `<li><a href="${item.href}">${escapeHtml(item.text)}</a> <span class="index-where">${item.where}</span></li>`).join('')}</ul></section>`).join('\n');
  const headings = [...letters.keys()].map((letter) => ({ id: `letter-${letter === '#' ? 'other' : letter.toLowerCase()}`, text: letter }));
  return { name: 'manual-index', title: 'Index of constructs', description: 'Every construct of the markup manual and every attribute its tables list, every tool of the player, every command and every export of the API, alphabetically, with a link to its entry. The search box finds any other word.', html, headings, entries: [], tour: null };
}

/** The search index: every section of every page (an h2 or h3 with the text under it), as the page's script searches it. */
function searchIndex(pages: Map<string, Page>): Array<{ u: string; p: string; h: string; t: string }> {
  const index: Array<{ u: string; p: string; h: string; t: string }> = [];
  const plain = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
  for (const page of pages.values()) {
    const parts = page.html.split(/(?=<h[23] id=")/);
    for (const part of parts) {
      const heading = /^<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/.exec(part);
      const id = heading ? heading[2] : '';
      const title = heading ? plain(heading[3]).replace(/\s*#$/, '') : page.title;
      const text = plain(heading ? part.slice(heading[0].length) : part).slice(0, 2500);
      if (!text && !heading) continue;
      index.push({ u: `${page.name}.html${id ? `#${id}` : ''}`, p: page.title, h: title, t: text });
    }
  }
  return index;
}

interface NotebookCell {
  cell_type: 'markdown' | 'code' | 'raw';
  source: string | string[];
  outputs?: Array<{
    output_type: 'stream' | 'display_data' | 'execute_result' | 'error';
    text?: string | string[];
    data?: Record<string, string | string[]>;
    ename?: string;
    evalue?: string;
  }>;
}

interface Notebook {
  cells: NotebookCell[];
  metadata?: { zoomdown?: { title?: string; description?: string } };
}

const text = (value: string | string[] | undefined): string => (Array.isArray(value) ? value.join('') : value ?? '');

/**
 * A notebook as a page: Markdown cells as prose, code cells as listings followed by their
 * outputs (HTML outputs verbatim, so the decks they hold play in the page), and a badge that
 * opens the notebook live in JupyterLite. The title comes from the notebook's `zoomdown`
 * metadata or from a leading `#` heading, which the layout prints itself.
 */
function parseNotebook(name: string, json: string): Page {
  const notebook = JSON.parse(json) as Notebook;
  const meta = notebook.metadata?.zoomdown ?? {};
  const headings: Page['headings'] = [];
  const md = makeMarkdown(headings);
  let title = meta.title;
  const parts: string[] = [`<a class="try" href="lite/lab/index.html?path=${name}.ipynb">Open in JupyterLite ↗</a>`];
  notebook.cells.forEach((cell, index) => {
    let source = text(cell.source);
    if (cell.cell_type === 'markdown') {
      if (index === 0) {
        const heading = /^#\s+(.+)\n?/.exec(source);
        if (heading) {
          title ??= heading[1].trim();
          source = source.slice(heading[0].length);
        }
      }
      parts.push(md.render(source));
      return;
    }
    if (cell.cell_type !== 'code') return;
    const outputs = (cell.outputs ?? []).map((output) => {
      if (output.output_type === 'stream') return `<pre class="cell-stream">${escapeHtml(text(output.text))}</pre>`;
      if (output.output_type === 'error') return `<pre class="cell-error">${escapeHtml(`${output.ename ?? 'Error'}: ${output.evalue ?? ''}`)}</pre>`;
      const data = output.data ?? {};
      if (data['text/html']) {
        // The helper's own loader tag goes: the page loads the player once, under its version.
        const html = text(data['text/html']).replace(/<script type="module" src="[^"]*zoomdown\.js"><\/script>\s*/g, '');
        return `<div class="cell-output">${html}</div>`;
      }
      if (data['image/png']) return `<div class="cell-output"><img alt="" src="data:image/png;base64,${text(data['image/png']).replace(/\n/g, '')}"></div>`;
      if (data['text/plain']) return `<pre class="cell-output">${escapeHtml(text(data['text/plain']))}</pre>`;
      return '';
    }).join('');
    // A %%deck cell is the Markdown of a deck: shown as such, with the magic line kept as is.
    const magic = /^(%%deck[^\n]*\n)([\s\S]*)$/.exec(source);
    const input = magic
      ? `<span class="cell-magic">${escapeHtml(magic[1])}</span>${highlight(magic[2], 'markdown')}`
      : highlight(source, source.startsWith('%') ? 'bash' : 'python');
    parts.push(`<div class="cell"><pre class="cell-input"><code>${input}</code></pre>${outputs}</div>`);
  });
  return { name, title: title ?? name, description: meta.description ?? '', html: parts.join('\n'), headings, entries: [], tour: null };
}

/** The documentation map for the index page: every section with its pages and their tour chapters. */
function navMap(pages: Map<string, Page>): string {
  return NAV.map((section) => {
    const items = section.pages.filter((name) => name !== 'index').map((name) => {
      const target = pages.get(name) as Page;
      const tour = target.tour ? ` <a class="tour-link" href="${target.tour}" title="This topic in the tour deck">tour ↗</a>` : '';
      return `<li><a href="${name}.html">${escapeHtml(target.title)}</a>${tour}<span>${escapeHtml(target.description)}</span></li>`;
    }).join('');
    return `<section class="map-section"><h3>${escapeHtml(section.title)}</h3><p>${escapeHtml(section.blurb)}</p><ul>${items}</ul></section>`;
  }).join('\n');
}

/**
 * A version for the player's entry: the name of its main chunk, a content hash, so that the
 * `?v=` on the entry changes with every build and a browser's cached copy (GitHub Pages keeps
 * it ten minutes) never points at a chunk that the next deployment has replaced.
 */
let playerVersion = '';

function layout(page: Page, pages: Map<string, Page>, order: string[]): string {
  const position = order.indexOf(page.name);
  const previous = position > 0 ? pages.get(order[position - 1]) : null;
  const next = position < order.length - 1 ? pages.get(order[position + 1]) : null;
  const nav = NAV.map((section) => `
      <section>
        <h4>${escapeHtml(section.title)}</h4>
        <ul>${section.pages.map((name) => {
          const target = pages.get(name);
          if (!target) return '';
          const current = name === page.name;
          // The current page unfolds its subsections in place.
          const subsections = current && target.headings.length
            ? `<ul class="subsections">${target.headings.map((h) => `<li><a href="#${h.id}">${escapeHtml(h.text)}</a></li>`).join('')}</ul>`
            : '';
          return `<li><a href="${name}.html"${current ? ' aria-current="page"' : ''}>${escapeHtml(target.title)}</a>${subsections}</li>`;
        }).join('')}</ul>
      </section>`).join('');
  const body = page.html.replace('<!-- nav-map -->', () => navMap(pages));
  const outline = page.headings.length
    ? `<nav class="outline" aria-label="On this page"><h4>On this page</h4><ul>${page.headings.map((h) => `<li><a href="#${h.id}">${escapeHtml(h.text)}</a></li>`).join('')}</ul></nav>`
    : '';
  // Pages with live decks load the self-contained player; the chunks it needs follow on demand.
  const player = body.includes('<zoom-down') ? `\n<script type="module" src="zoomdown/zoomdown.js${playerVersion ? `?v=${playerVersion}` : ''}"></script>` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${page.name === 'index' ? 'ZoomDown' : `${escapeHtml(page.title)} · ZoomDown`}</title>
<meta name="description" content="${escapeHtml(page.description)}">${page.name === 'index' ? '\n<meta name="google-site-verification" content="ZT92z-j-tsILnRUOVjO5RiQeTtcr1Md-EprLzRNjEiw">' : ''}
<link rel="stylesheet" href="docs.css">${player}
<script>
// The side columns stay hidden or shown as the reader last left them, before the page paints.
try { for (const side of ['nav', 'outline']) if (localStorage.getItem('zoomdown-docs-' + side) === 'hidden') document.documentElement.classList.add(side + '-hidden'); } catch (e) {}
</script>
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
<header class="top">
  <button class="menu" aria-label="Toggle navigation" onclick="document.body.classList.toggle('nav-open')">☰</button>
  <a class="brand" href="index.html">ZoomDown</a>
  <span class="tagline">zooming presentations in the browser</span>
  <form class="search" role="search" onsubmit="return false">
    <input type="search" id="search" placeholder="Search the documentation" aria-label="Search the documentation" autocomplete="off" aria-controls="search-results" aria-expanded="false">
    <div id="search-results" class="search-results" hidden></div>
  </form>
  <span class="sides">
    <button class="side-toggle" data-side="nav" title="Show or hide the table of contents">Contents</button>
    <button class="side-toggle" data-side="outline" title="Show or hide the outline of this page">On this page</button>
  </span>
</header>
<script>
for (const button of document.querySelectorAll('.side-toggle')) {
  const side = button.dataset.side;
  const sync = () => button.setAttribute('aria-pressed', String(!document.documentElement.classList.contains(side + '-hidden')));
  button.addEventListener('click', () => {
    const hidden = document.documentElement.classList.toggle(side + '-hidden');
    try { localStorage.setItem('zoomdown-docs-' + side, hidden ? 'hidden' : 'shown'); } catch (e) {}
    sync();
  });
  sync();
}
// Search: the index of every section of the site loads on the first keystroke; results open the section.
(() => {
  const input = document.getElementById('search');
  const panel = document.getElementById('search-results');
  if (!input || !panel) return;
  let index = null, loading = null, active = -1;
  const load = () => loading ??= fetch('search.json').then((r) => r.json()).then((data) => { index = data; }).catch(() => { index = []; });
  const close = () => { panel.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };
  const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const snippet = (text, terms) => {
    const lower = text.toLowerCase();
    let at = -1;
    for (const term of terms) { const i = lower.indexOf(term); if (i >= 0 && (at < 0 || i < at)) at = i; }
    const start = Math.max(0, at - 60);
    let piece = text.slice(start, start + 180);
    if (start > 0) piece = '…' + piece;
    if (start + 180 < text.length) piece += '…';
    let html = escape(piece);
    for (const term of terms) html = html.replace(new RegExp('(' + term.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>');
    return html;
  };
  const render = (results, terms) => {
    panel.innerHTML = results.length
      ? results.map((r) => '<a href="' + r.u + '"><b>' + escape(r.h) + '</b><span class="search-page">' + escape(r.p) + '</span><small>' + snippet(r.t, terms) + '</small></a>').join('')
      : '<p class="search-empty">Nothing found</p>';
    panel.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    active = -1;
  };
  const search = () => {
    const terms = input.value.toLowerCase().split(/\s+/).filter((t) => t.length >= 2);
    if (!terms.length) { close(); return; }
    if (!index) { load().then(search); return; }
    const scored = [];
    for (const entry of index) {
      const h = entry.h.toLowerCase(), p = entry.p.toLowerCase(), t = entry.t.toLowerCase();
      let score = 0;
      for (const term of terms) {
        const inHeading = h.includes(term), inPage = p.includes(term), inText = t.includes(term);
        if (!inHeading && !inPage && !inText) { score = -1; break; }
        if (inHeading) score += h === term ? 12 : h.startsWith(term) ? 8 : 5;
        if (inPage) score += 1;
        if (inText) { let n = 0, i = -1; while (n < 4 && (i = t.indexOf(term, i + 1)) >= 0) n += 1; score += n; }
      }
      if (score > 0) scored.push([score, entry]);
    }
    scored.sort((a, b) => b[0] - a[0]);
    render(scored.slice(0, 14).map((s) => s[1]), terms);
  };
  input.addEventListener('focus', () => void load());
  input.addEventListener('input', search);
  input.addEventListener('keydown', (event) => {
    const links = [...panel.querySelectorAll('a')];
    if (event.key === 'Escape') { close(); input.blur(); }
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!links.length) return;
      event.preventDefault();
      active = (active + (event.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links.forEach((a, i) => a.classList.toggle('active', i === active));
      links[active].scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      const target = links[active >= 0 ? active : 0];
      if (target) location.href = target.getAttribute('href');
    }
  });
  document.addEventListener('click', (event) => { if (!panel.contains(event.target) && event.target !== input) close(); });
  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '') && !event.metaKey && !event.ctrlKey && !event.altKey) { event.preventDefault(); input.focus(); }
  });
})();
</script>
<div class="shell">
  <nav class="sidebar" aria-label="Documentation">${nav}
  </nav>
  <main id="content">
    <article>
      <h1>${escapeHtml(page.title)}</h1>
      ${page.description ? `<p class="lead">${escapeHtml(page.description)}</p>` : ''}
      ${body}
    </article>
    <footer class="pager">
      ${previous ? `<a class="prev" href="${previous.name}.html">← ${escapeHtml(previous.title)}</a>` : '<span></span>'}
      ${next ? `<a class="next" href="${next.name}.html">${escapeHtml(next.title)} →</a>` : '<span></span>'}
    </footer>
  </main>
  ${outline}
</div>
</body>
</html>
`;
}

async function copyDir(from: string, to: string): Promise<void> {
  await fs.mkdir(to, { recursive: true });
  for (const entry of await fs.readdir(from, { withFileTypes: true })) {
    const source = join(from, entry.name);
    const target = join(to, entry.name);
    if (entry.isDirectory()) await copyDir(source, target);
    else await fs.copyFile(source, target);
  }
}

async function exists(path: string): Promise<boolean> {
  return fs.stat(path).then(() => true, () => false);
}

async function main(): Promise<void> {
  const files = await fs.readdir(sourceDir);
  const sources = new Map<string, 'md' | 'ipynb'>();
  for (const file of files) {
    const match = /^(.+)\.(md|ipynb)$/.exec(file);
    if (!match) continue;
    if (sources.has(match[1])) throw new Error(`docs/site/${match[1]} exists both as a page and as a notebook`);
    sources.set(match[1], match[2] as 'md' | 'ipynb');
  }
  const order = NAV.flatMap((section) => section.pages);
  for (const name of sources.keys()) if (!order.includes(name)) throw new Error(`docs/site/${name}.${sources.get(name)} is not listed in NAV`);
  for (const name of order) if (!sources.has(name) && !GENERATED.has(name)) throw new Error(`NAV lists ${name} but docs/site/${name}.md (or .ipynb) is missing`);
  if (await exists(standaloneDir)) {
    const chunk = (await fs.readdir(standaloneDir)).find((file) => /^element-.*\.js$/.test(file));
    playerVersion = chunk ? chunk.replace(/^element-|\.js$/g, '') : '';
  }
  const pages = new Map<string, Page>();
  for (const name of order) {
    if (GENERATED.has(name)) continue;
    const kind = sources.get(name) as 'md' | 'ipynb';
    let source = await fs.readFile(join(sourceDir, `${name}.${kind}`), 'utf8');
    // The API manual's body comes from the sources.
    if (name === 'api' && source.includes('<!-- api-reference -->')) source = source.replace('<!-- api-reference -->', () => apiMarkdown());
    pages.set(name, kind === 'md' ? parsePage(name, source) : parseNotebook(name, source));
  }
  if (order.includes('manual-index')) pages.set('manual-index', indexPage(pages));
  await fs.mkdir(outDir, { recursive: true });
  for (const page of pages.values()) await fs.writeFile(join(outDir, `${page.name}.html`), layout(page, pages, order));
  await fs.writeFile(join(outDir, 'search.json'), JSON.stringify(searchIndex(pages)));
  await fs.copyFile(join(sourceDir, 'docs.css'), join(outDir, 'docs.css'));
  // The files live decks load (a sample PDF, images) and the self-contained player they run in.
  if (await exists(join(sourceDir, 'live'))) await copyDir(join(sourceDir, 'live'), join(outDir, 'live'));
  if (await exists(standaloneDir)) await copyDir(standaloneDir, join(outDir, 'zoomdown'));
  else console.warn('dist/standalone/ is missing: run `npm run build:standalone` first, or the live decks of the pages will not play');
  console.log(`Built ${pages.size} pages into docs/html/`);
  // The design skill as the zip that the Claude and ChatGPT apps upload, which the page on AI assistants offers.
  const skill = await packSkill(join(outDir, 'zoomdown-slide-design.zip'));
  console.log(`Packed the design skill into docs/html/zoomdown-slide-design.zip (${skill.files} files, ${Math.round(skill.bytes / 1024)} KB)`);
  if (!process.argv.includes('--no-tour')) {
    // The tour deck as one self-contained page, so the documentation can open it anywhere. Its
    // markup comes along, for readers to see how the tour does what it shows.
    const stage = await fs.mkdtemp(join(tmpdir(), 'zoomdown-tour-'));
    execFileSync(process.execPath, [join(root, 'bin', 'zoomdown.mjs'), 'build', join(root, 'examples', 'tour', 'slides.zd'), '-o', stage, '--one-file', '--with-source'], { stdio: 'inherit' });
    await fs.copyFile(join(stage, 'offline.html'), join(outDir, 'tour.html'));
    await fs.rm(stage, { recursive: true, force: true });
    console.log('Exported the tour deck to docs/html/tour.html');
    // The same tour as a folder to copy: the desktop app downloads tour.zip, after reading in
    // tour.json the version of ZoomDown it is written for and the zip's checksum.
    const { version } = JSON.parse(await fs.readFile(join(root, 'package.json'), 'utf8')) as { version: string };
    const info = await packTour(join(root, 'examples', 'tour'), join(outDir, 'tour.zip'), version);
    await fs.writeFile(join(outDir, 'tour.json'), `${JSON.stringify(info, null, 2)}\n`);
    console.log(`Packed the tour deck into docs/html/tour.zip (${info.files} files, ${Math.round(info.bytes / 1024)} KB)`);
    // The deck the design skill wrote, as one page, which the page on AI assistants opens.
    const example = await fs.mkdtemp(join(tmpdir(), 'zoomdown-euclid-'));
    execFileSync(process.execPath, [join(root, 'bin', 'zoomdown.mjs'), 'build', join(root, 'editing', 'skills', 'zoomdown-slide-design', 'examples', 'euclid', 'slides.zd'), '-o', example, '--one-file'], { stdio: 'inherit' });
    await fs.copyFile(join(example, 'offline.html'), join(outDir, 'euclid.html'));
    await fs.rm(example, { recursive: true, force: true });
    console.log('Exported the design skill\'s example deck to docs/html/euclid.html');
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
