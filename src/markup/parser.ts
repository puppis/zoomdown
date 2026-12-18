/**
 * Parse explicit slide containers and CommonMark blocks into a document AST,
 * then validate references and compile fragment state into animation steps.
 */
import MarkdownIt from 'markdown-it';
import { LINK_TARGET } from '../links';
import { TIP_KINDS, isViaList } from '../curves';
import type StateInline from 'markdown-it/lib/rules_inline/state_inline.mjs';
import type Token from 'markdown-it/lib/token.mjs';
import {
  type NotesSpec,
  ALIGNMENTS, ANIMATE_PROPS, ATTACHMENTS, BASELINE_ANCHORS, BRACE_SIDES, CONNECTIONS, CONTAINER, DIRECTIVE, EFFECT_NAMES, ELEMENT_ATTRS,
  CUSTOM_DIRECTIVE, LIBRARY_NAME,
  ENTER_STYLES, EXIT_STYLES, FILL_ATTRS, GEOMETRY, GROUP_ANCHORS, GROUP_ATTRS, HORIZONTAL_POSITION, ICON_KINDS, IDENTIFIER, idProblem,
  CELL_ATTRS, DASH_ATTRS, LABEL_SIDES, LAYOUT, SHAPE_LABEL_ATTRS, NEIGHBORS, POSITION_REFERENCES, RATE_NAMES, SHAPES, SKETCH_ATTRS, STROKE_ATTRS, TEXT_LIKE, TIMING_ATTRS, TREMBLE_ATTRS,
  VECTOR_KINDS, VERTICAL_POSITION, VIDEO_EXTENSIONS, FILL_STYLE_NAMES, CHART_ATTRS, CHART_TYPE_NAMES, DIAGONALS, TABLE_ATTRS, TABLE_RULE_NAMES,
  INHERITED_ATTRS, gradientColor,
  ActionSpec, AlignSpec, alignBlocks, AnimationStep, BARE_FLAGS, INCLUDE_ROW, LayoutSpec, placedChildren, trackList, trackSize, LAYOUT_ATTRS, LAYOUT_HOLDER, LIFELINE_BEFORE, ALIGN_BLOCK, LAYOUT_KINDS, FRAME_PLACEMENT, PLACED_BY_LAYOUT, RENAMED_ATTRIBUTES, MEANING_CHANGES, checkWavy, formerSpelling, readingLegacy, writtenBefore, fenceLength, insideFence, ElementSpec, EventSpec, GroupSpec, CodeSlideSpec, IncludeSpec, InlineSpan, MarkupDocument, MarkupError, TableSpec,
  type CellAlignment,
  type ListItem,
  NextSpec, SkipNextSpec, SlideItem, SlideSpec, StepChange, StyleSheet, Attributes, applyStyles, roleStyledKeys, attachmentTargets, checkClassName, childKey, connectionEnd, endpoint, styledKeys,
  RELATIVE_STEP, type StepMode,
  elementStep, hasSeparator, numberValue, parseAt, SLIDE_CORNERS, SLIDE_EDGES, BOX_ANCHORS, slidePart, parseAttributes, parseColor, parseTremble, polylinePoints, positionOrder, shownName, span, stepValue, textReference,
} from './ast';

type Env = { line?: number };

/** Markers of unordered list items by nesting depth (cycling when deeper). */
const BULLETS = ['•', '–', '◦'];

/** A line that opens a bullet or numbered list item. */
/** A line that is an image alone, with its attributes if any: `![A](a.png){width=1}`. */
const LONE_IMAGE = /^\s*!\[[^\]]*\]\([^)]*\)\s*(\{[^{}]*\})?\s*$/;
const LIST_START = /^\s*(?:[-*+]|\d+[.)])\s+\S/;

function bracketEnd(source: string, start = 0): number | null {
  let depth = 0;
  let escaped = false;
  for (let index = start; index < source.length; index++) {
    if (escaped) {
      escaped = false;
      continue;
    }
    const char = source[index];
    if (char === '\\') {
      escaped = true;
      continue;
    }
    if (char === '[') depth += 1;
    else if (char === ']') {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return null;
}

function dollarMath(state: StateInline, silent: boolean): boolean {
  if (state.src[state.pos] !== '$' || state.src.startsWith('$$', state.pos)) return false;
  let end = state.pos + 1;
  while (end < state.posMax) {
    if (state.src[end] === '\\') {
      end += 2;
      continue;
    }
    if (state.src[end] === '$') {
      if (end === state.pos + 1) return false;
      if (!silent) {
        const token = state.push('math_inline', 'math', 0);
        token.content = state.src.slice(state.pos + 1, end);
      }
      state.pos = end + 1;
      return true;
    }
    end += 1;
  }
  throw new MarkupError('Unclosed inline math delimiter', (state.env as Env).line ?? null);
}

/**
 * Treat a double backslash outside code/math as one explicit prose break. The spaces that start the
 * source line after it indent the line it starts, a tab to the next multiple of four.
 */
function hardLineBreak(state: StateInline, silent: boolean): boolean {
  if (!state.src.startsWith('\\\\', state.pos)) return false;
  state.pos += 2;
  let indent = 0;
  if (state.pos < state.posMax && state.src[state.pos] === '\n') {
    state.pos += 1;
    for (; state.pos < state.posMax && (state.src[state.pos] === ' ' || state.src[state.pos] === '\t'); state.pos += 1) {
      indent = state.src[state.pos] === '\t' ? (Math.floor(indent / 4) + 1) * 4 : indent + 1;
    }
  }
  if (!silent) {
    const token = state.push('hardbreak', 'br', 0);
    if (indent) token.meta = { indent };
  }
  return true;
}

/**
 * A subscript or superscript of text, `H~2~O` and `x^2^`, as in Pandoc. It holds no space but an
 * escaped one, `\ `, which is a no-break space, and no formula, code or bracket either: a `~` in a
 * link's text and another in its target never pair, nor do two `^` around a formula. Emphasis
 * works inside.
 */
function textScript(state: StateInline, silent: boolean): boolean {
  const marker = state.src[state.pos];
  if (marker !== '~' && marker !== '^') return false;
  let end = state.pos + 1;
  while (end < state.posMax && state.src[end] !== marker) {
    if (state.src[end] === '\\' && end + 1 < state.posMax && state.src[end + 1] !== '\n') {
      end += 2;
      continue;
    }
    if (/[\s$`[\]]/.test(state.src[end])) return false;
    end += 1;
  }
  if (end >= state.posMax || end === state.pos + 1) return false;
  if (!silent) {
    const token = state.push('text_script', marker === '~' ? 'sub' : 'sup', 0);
    token.meta = marker === '~' ? 'sub' : 'sup';
    token.children = [];
    state.md.inline.parse(state.src.slice(state.pos + 1, end).replace(/\\ /g, ' '), state.md, state.env, token.children);
  }
  state.pos = end + 1;
  return true;
}

function coloredSpan(state: StateInline, silent: boolean): boolean {
  if (state.src[state.pos] !== '[') return false;
  const end = bracketEnd(state.src, state.pos);
  if (end === null || !state.src.startsWith('{', end + 1)) return false;
  const close = state.src.indexOf('}', end + 2);
  const line = (state.env as Env).line ?? 1;
  if (close < 0) throw new MarkupError('Unclosed span attributes', line);
  const attrs = parseAttributes(state.src.slice(end + 1, close + 1), line);
  const inline = (key: string) => key === 'color' || key === 'underline' || key === 'hover';
  if (Object.keys(attrs).some((key) => !inline(key))) {
    const block = Object.keys(attrs).filter((key) => !inline(key)).map((key) => (key === 'id' ? '#id' : key === 'class' ? '.class' : `${key}=`));
    throw new MarkupError(`Inline text supports only color, underline and hover. Move ${block.join(', ')} to the end of the paragraph after a space (Some text {#id x=1}), or wrap the whole paragraph ([Some text]{#id x=1}). Separate paragraphs with a blank line`, line);
  }
  if ('underline' in attrs && !['true', 'false'].includes(attrs.underline)) throw new MarkupError('underline must be true or false', line);
  if ('hover' in attrs && !attrs.hover.trim()) throw new MarkupError('hover cannot be empty. Use hover=#id for a popup or hover="…" for text', line);
  if (!silent) {
    const token = state.push('styled_span', 'span', 0);
    token.meta = attrs;
    token.children = [];
    state.md.inline.parse(state.src.slice(state.pos + 1, end), state.md, state.env, token.children);
  }
  state.pos = close + 1;
  return true;
}

/** The style a span inherits from the spans around it. */
interface SpanStyle {
  bold: boolean;
  italic: boolean;
  color: string | null;
  href: string | null;
  strike: boolean;
  underline: boolean;
  script: 'sub' | 'sup' | null;
  /** The popup of the span, `hover=` on it or a span around it. */
  hover: string | null;
}

const PLAIN: SpanStyle = { bold: false, italic: false, color: null, href: null, strike: false, underline: false, script: null, hover: null };

function spans(tokens: Token[], outer: SpanStyle = PLAIN): InlineSpan[] {
  const result: InlineSpan[] = [];
  let strong = outer.bold ? 1 : 0;
  let emphasis = outer.italic ? 1 : 0;
  let struck = outer.strike ? 1 : 0;
  const links: Array<string | null> = [];
  const currentHref = () => (links.length ? links[links.length - 1] : outer.href);
  const style = (): SpanStyle => ({ bold: strong > 0, italic: emphasis > 0, color: outer.color, href: currentHref(), strike: struck > 0, underline: outer.underline, script: outer.script, hover: outer.hover });
  for (const token of tokens) {
    switch (token.type) {
      case 'strong_open': strong += 1; break;
      case 'strong_close': strong -= 1; break;
      case 'em_open': emphasis += 1; break;
      case 'em_close': emphasis -= 1; break;
      case 's_open': struck += 1; break;
      case 's_close': struck -= 1; break;
      case 'styled_span': {
        const attrs = token.meta as Attributes;
        const inner = style();
        if (attrs.color) inner.color = attrs.color;
        if (attrs.underline) inner.underline = attrs.underline === 'true';
        if (attrs.hover) inner.hover = attrs.hover.trim();
        result.push(...spans(token.children ?? [], inner));
        break;
      }
      case 'text_script':
        result.push(...spans(token.children ?? [], { ...style(), script: token.meta as 'sub' | 'sup' }));
        break;
      case 'text':
      case 'text_special':
      case 'code_inline':
      case 'math_inline':
      case 'softbreak':
      case 'hardbreak': {
        const kind = token.type === 'math_inline' ? 'math' : token.type === 'code_inline' ? 'code' : 'text';
        const content = token.type === 'softbreak' ? ' ' : token.type === 'hardbreak' ? '\n' : token.content;
        const now = style();
        const piece = span(content, kind, now.bold, now.italic, now.color, now.href);
        if (token.type === 'softbreak') piece.soft = true;
        if (token.type === 'hardbreak' && token.meta?.indent) piece.indent = token.meta.indent as number;
        if (now.strike) piece.strike = true;
        if (now.underline) piece.underline = true;
        if (now.script) piece.script = now.script;
        if (now.hover) piece.hover = now.hover;
        result.push(piece);
        break;
      }
      case 'link_open': {
        const target = token.attrGet('href');
        if (target && !LINK_TARGET.test(target)) {
          throw new MarkupError(`Unsupported link target ${JSON.stringify(target)}`);
        }
        links.push(target || null);
        break;
      }
      case 'link_close':
        links.pop();
        break;
      default:
        throw new MarkupError(`Unsupported inline Markdown token: ${token.type}`);
    }
  }
  return result;
}

/** Parse component slides, directives and CommonMark blocks into a document AST. */
export class MarkupParser {
  readonly blockMarkdown: MarkdownIt;
  readonly markdown: MarkdownIt;
  /** How the document being parsed numbers its steps (`layout.steps`). */
  private _steps: StepMode = 'explicit';
  /** The anonymous classes blocks make of what they pass to their parts (`node-radius=0.3`, keyed `node_radius` once parsed), by name. */
  private _passed: StyleSheet = {};
  /** The styles known so far in the document being parsed (a container's classes). */
  private _styles: StyleSheet = {};

  constructor() {
    this.blockMarkdown = new MarkdownIt('commonmark', { html: false });
    this.blockMarkdown.enable('table');
    this.markdown = new MarkdownIt('commonmark', { html: false });
    // ~~text~~ strikes text through, as in GitHub's Markdown.
    this.markdown.enable('strikethrough');
    // An escaped character stays a token of its own, so that `\&&` never reads as a column separator.
    this.markdown.core.ruler.disable('text_join');
    this.markdown.inline.ruler.before('escape', 'dollar_math', dollarMath);
    this.markdown.inline.ruler.before('escape', 'hard_line_break', hardLineBreak);
    this.markdown.inline.ruler.before('link', 'colored_span', coloredSpan);
    // After ~~strikethrough~~, which takes two tildes or more.
    this.markdown.inline.ruler.after('emphasis', 'text_script', textScript);
  }

  /** Parse inline markup (used for connection labels). */
  parseInlineSpans(source: string, line: number): InlineSpan[] {
    const tokens = this.markdown.parseInline(source, { line });
    return spans(tokens[0]?.children ?? []);
  }

  /**
   * Parse a deck's markup, its imports and components expanded already (`expandImports`, or
   * `markupDeck`, which does both), into a validated document. The top-level slides are the
   * slides no `[[include: #id]]` names, in the order written. One of them is the root of the deck's
   * one tree (`root`); several are the pages of a deck shown one after another (`roots`, with
   * `root` the first of them); none means the includes form a cycle, an error. `options.root`,
   * when given, must be the one top-level slide: naming another slide, or a deck with several
   * top-level slides, is an error.
   */
  parse(source: string, options: { root?: string | null; basePath?: string; styles?: StyleSheet; steps?: StepMode } = {}): MarkupDocument {
    this._steps = options.steps ?? 'explicit';
    this._passed = {};
    // Keep source line numbers intact when discarding author comments.
    source = source.replace(/<!--[\s\S]*?-->/g, (match) => '\n'.repeat((match.match(/\n/g) ?? []).length));
    const lines = source.split(/\r?\n/);
    const slides: SlideSpec[] = [];
    const styles: StyleSheet = {};
    // A style may build on others, `.name` among its attributes: their attributes first, its own over them.
    for (const [name, attrs] of Object.entries(options.styles ?? {})) styles[name] = MarkupParser._compose(name, attrs, options.styles ?? {}, undefined);
    this._styles = styles;
    let index = 0;
    while (index < lines.length) {
      if (!lines[index].trim()) {
        index += 1;
        continue;
      }
      const opening = CONTAINER.exec(lines[index]);
      if (opening && /^styles\s*$/.test(opening[1])) {
        const end = MarkupParser._containerEnd(lines, index);
        // A style of the block builds on the classes it names; naming itself, on its definition so far (the theme's).
        for (const [name, attrs] of Object.entries(MarkupParser._styles(insideFence(lines, index, end), index + 2))) {
          styles[name] = MarkupParser._compose(name, attrs, styles, styles[name]);
        }
        index = end + 1;
        continue;
      }
      if (/^\s*\[\[import:/.test(lines[index])) {
        throw new MarkupError('File imports are resolved before parsing: load the document through markupDeck or expandImports', index + 1);
      }
      if (!opening || !opening[1].startsWith('slide ')) throw new MarkupError('Expected ::: slide {#slide-id} or ::: styles', index + 1);
      const attrs = parseAttributes(opening[1].slice(6), index + 1);
      if (!('id' in attrs)) throw new MarkupError('Every slide requires an explicit #id', index + 1);
      const end = MarkupParser._containerEnd(lines, index);
      const body = MarkupParser._takeNotes(insideFence(lines, index, end), index + 2);
      const items = this._body(body.lines, index + 2);
      slides.push(new SlideSpec(attrs.id, items, attrs, index + 1, false, body.notes));
      index = end + 1;
    }
    if (!slides.length) throw new MarkupError('The document contains no slides');
    Object.assign(styles, this._passed);
    this._textPopups(slides, styles);
    const document = new MarkupDocument(slides, (options.root ?? '').replace(/^#/, ''), options.basePath ?? '', styles);
    return new ASTTransformer({ steps: this._steps }).validate(document);
  }

  /**
   * The popups written as their text, `hover="…"` on an element or a span: each becomes a group
   * of the slide, the text (in the deck's `hover` style) on a box (in its `hover-box` style), and
   * what opens it names the group (`hover=#…`), as a popup written in full is named.
   */
  private _textPopups(slides: SlideSpec[], styles: StyleSheet): void {
    for (const slide of slides) {
      const made: GroupSpec[] = [];
      const popupFor = (text: string, line: number, near: string): string => {
        const id = `${near}-popup-${made.length + 1}`;
        const content = new ElementSpec(`${id}-text`, 'text', this.parseInlineSpans(text, line), {}, '', line);
        content.role = 'hover';
        const box = new ElementSpec(`${id}-box`, 'box', [], { target: `${id}-text` }, '', line);
        box.role = 'hover-box';
        made.push(new GroupSpec(id, [box, content], {}, line));
        return `#${id}`;
      };
      const isText = (value: string | undefined): boolean => value !== undefined && !value.trim().startsWith('#');
      const scan = (items: readonly SlideItem[]): void => {
        for (const item of items) {
          if (!(item instanceof ElementSpec)) continue;
          if (isText(item.attributes.hover)) item.attributes.hover = popupFor(item.attributes.hover, item.line, item.id);
          // A span names its popup by its id alone.
          // The pieces of one span (a word in bold inside it) open one popup.
          const texts = item instanceof TableSpec ? item.rows.flat(2) : item.spans;
          const opened = new Map<string, string>();
          for (const span of texts) {
            const value = span.hover;
            if (value === undefined) continue;
            if (!isText(value)) {
              span.hover = value.trim().slice(1);
              continue;
            }
            if (!opened.has(value)) opened.set(value, popupFor(value, item.line, item.id).slice(1));
            span.hover = opened.get(value);
          }
          if (item instanceof GroupSpec) scan(item.items);
        }
      };
      scan(slide.items);
      if (!made.length) continue;
      slide.items.push(...made);
      // The box of a popup written as its text: a thin frame filled with the slide's background (see the renderer).
      styles['hover-box'] ??= { buff: '0.15', corner_radius: '0.1', fill_opacity: '1', stroke_width: '1.5', color: 'GRAY' };
    }
  }

  /**
   * Take the `::: notes` blocks out of a slide's lines: the presenter's notes, for the slide
   * (`::: notes`) or for one step (`::: notes {step=2}`), kept apart from the content. Their
   * lines stay blank, so the lines after them keep their numbers.
   */
  private static _takeNotes(lines: string[], firstLine: number): { lines: string[]; notes: NotesSpec[] } {
    const notes: NotesSpec[] = [];
    const kept = [...lines];
    let fence: string | null = null;
    for (let index = 0; index < kept.length; index += 1) {
      const code = /^\s*(`{3,}|~{3,})/.exec(kept[index]);
      if (code) {
        if (fence === null) fence = code[1];
        else if (code[1][0] === fence[0] && code[1].length >= fence.length) fence = null;
        continue;
      }
      if (fence !== null) continue;
      const opening = CONTAINER.exec(kept[index]);
      const block = opening ? /^notes(?:\s+(\{.*\}))?\s*$/.exec(opening[1]) : null;
      if (!block) continue;
      const line = firstLine + index;
      const attrs = block[1] ? parseAttributes(block[1], line) : {};
      for (const key of Object.keys(attrs)) if (key !== 'step') throw new MarkupError(`Notes take step=N and nothing else, not ${shownName(key)}=`, line);
      const step = 'step' in attrs ? stepValue(attrs, 'step', line) : null;
      const end = MarkupParser._containerEnd(kept, index, firstLine);
      notes.push({ step, markdown: insideFence(kept, index, end).join('\n'), line });
      for (let blank = index; blank <= end; blank += 1) kept[blank] = '';
      index = end;
    }
    return { lines: kept, notes };
  }

  /** Parse `name: attributes` lines of a `::: styles` block. */
  /**
   * The styles of a theme file: its `::: styles` blocks, or, when it has none, every line of it
   * as a style line (`heading: color=BLUE_E`). Comments between the blocks are ignored.
   */
  static parseStyles(source: string): StyleSheet {
    const lines = source.replace(/<!--[\s\S]*?-->/g, (match) => '\n'.repeat((match.match(/\n/g) ?? []).length)).split(/\r?\n/);
    const styles: StyleSheet = {};
    let blocks = 0;
    for (let index = 0; index < lines.length; index++) {
      const opening = CONTAINER.exec(lines[index]);
      if (!opening || !/^styles\s*$/.test(opening[1])) continue;
      const end = MarkupParser._containerEnd(lines, index);
      Object.assign(styles, MarkupParser._styles(insideFence(lines, index, end), index + 2));
      blocks += 1;
      index = end;
    }
    return blocks ? styles : MarkupParser._styles(lines, 1);
  }

  /**
   * A style with the classes it names among its attributes (`verdict: .smallsep color=muted width=4`):
   * their attributes in order, then its own over them. A style naming itself builds on its definition
   * before this one (`verdict: .verdict width=4` adds a width to the theme's verdict).
   */
  private static _compose(name: string, attrs: Attributes, styles: StyleSheet, previous: Attributes | undefined, seen: Set<string> = new Set()): Attributes {
    if (!attrs.class) return attrs;
    const merged: Attributes = {};
    for (const token of attrs.class.split(/\s+/).filter(Boolean)) {
      const base = token === name ? previous : seen.has(token) ? undefined : styles[token];
      if (!base) throw new MarkupError(token === name ? `The style ${name} names itself, but no style ${name} comes before it` : `The style ${name} names an unknown style .${token}`);
      Object.assign(merged, MarkupParser._compose(token, base, styles, undefined, new Set([...seen, name])));
    }
    const { class: _, ...own } = attrs;
    void _;
    return { ...merged, ...own };
  }

  private static _styles(lines: string[], firstLine: number): StyleSheet {
    const result: StyleSheet = {};
    lines.forEach((text, offset) => {
      const line = firstLine + offset;
      if (!text.trim()) return;
      const match = /^\s*([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(text);
      if (!match) throw new MarkupError('Expected a style line such as footnote: font_size=18 color=GRAY', line);
      result[match[1]] = parseAttributes(match[2], line);
    });
    return result;
  }

  /**
   * The line of the fence that closes the container opened on line `start`. Fences have three
   * colons or more, and a container closes with a fence as long as the one that opens it, so a
   * longer outer fence reads as nesting (`::::` around `:::`) and a mismatch is reported.
   * `first` is the line number of `lines[0]`, which messages count from.
   */
  private static _containerEnd(lines: string[], start: number, first = 1): number {
    const open = [start];
    let fence: string | null = null;
    for (let index = start + 1; index < lines.length; index++) {
      const stripped = lines[index].replace(/^\s+/, '');
      const code = /^(`{3,}|~{3,})/.exec(stripped);
      if (code) {
        const marker = code[1];
        if (fence === null) fence = marker;
        else if (marker[0] === fence[0] && marker.length >= fence.length) fence = null;
        continue;
      }
      if (fence !== null) continue;
      const match = CONTAINER.exec(lines[index]);
      if (!match) continue;
      if (match[1].startsWith('slide ')) throw new MarkupError('Define slides separately; nest them using [[include: #id]]', first + index);
      if (match[1]) {
        open.push(index);
        continue;
      }
      const opening = open.pop() as number;
      if (fenceLength(lines[index]) !== fenceLength(lines[opening])) {
        throw new MarkupError(`This fence of ${fenceLength(lines[index])} colons closes the container opened on line ${first + opening} with ${fenceLength(lines[opening])}: a container closes with a fence as long as the one that opens it`, first + index);
      }
      if (!open.length) return index;
    }
    throw new MarkupError('Unclosed ::: container', first + start);
  }

  /**
   * The step of a directive: its `step=N`, or, with sequential steps, NaN for a step that follows
   * the source (`step=+`, or none), settled once the slide is read. `missing` is what a directive
   * without a step is told otherwise.
   */
  private _directiveStep(attrs: Attributes, line: number, missing: string): number {
    if (attrs.step === '+' || !('step' in attrs)) {
      if (this._steps === 'sequential') return NaN;
      throw new MarkupError(attrs.step === '+' ? RELATIVE_STEP : missing, line);
    }
    return stepValue(attrs, 'step', line);
  }

  /**
   * An include, and the line under its tile when it has one: `verdict="…"` becomes a text of the
   * slide written right after the include, `#target-verdict`.
   */
  private _include(items: SlideItem[], target: string, attrs: Attributes, line: number): void {
    items.push(new IncludeSpec(target, attrs, line));
    // What the include passes to its verdict (rule C): verdict_width=4.4, verdict_at=…, verdict_class=note.
    const written = Object.keys(attrs).find((key) => key.startsWith('verdict_'));
    if (!('verdict' in attrs)) {
      if (written) throw new MarkupError(`${written} requires a verdict`, line);
      return;
    }
    const passed = this._passedClasses(attrs, 'verdict', `include-${target}`, true);
    const source = attrs.verdict;
    delete attrs.verdict;
    let content: InlineSpan[];
    try {
      content = this.parseInlineSpans(source, line);
    } catch (error) {
      throw new MarkupError(String((error as Error).message).replace(/^Line \d+: /, ''), line);
    }
    const verdict = new ElementSpec(`${target}-verdict`, 'text', content, passed.length ? { class: passed.join(' ') } : {}, '', line);
    verdict.verdictOf = target;
    verdict.role = 'verdict';
    items.push(verdict);
  }

  /**
   * The classes a part takes from what its element or block passes it (rule C): the classes it names
   * (`<role>-class=note`), then an anonymous class of its `<role>-<attribute>` (`node-radius=0.3`; the parsed keys have underscores),
   * which so fills in only what fits the part, as any class does; `key` names that class.
   */
  private _passedClasses(attrs: Attributes, role: string, key: string, take = false): string[] {
    const passed = MarkupParser._partAttributes(attrs, role, take);
    const classes = passed.class ? passed.class.split(/\s+/).filter(Boolean) : [];
    delete passed.class;
    if (Object.keys(passed).length) {
      const name = `@${key}/${role}`;
      this._passed[name] = passed;
      classes.push(name);
    }
    return classes;
  }

  /**
   * What an element or a block passes to the parts of one role it makes (rule C): its attributes
   * `<role>_<attribute>`, as `<attribute>`; `take` removes them from the element's own.
   */
  private static _partAttributes(attrs: Attributes, role: string, take = false): Attributes {
    const passed: Attributes = {};
    for (const [key, value] of Object.entries(attrs)) {
      if (!key.startsWith(`${role}_`)) continue;
      passed[key.slice(role.length + 1)] = value;
      if (take) delete attrs[key];
    }
    return passed;
  }

  /**
   * Make a part of a block for one role: the block's `<role>_<attribute>` under the line's own,
   * and the classes the block names for the role (`node=place`) in place of the role's style.
   */
  private _part(id: string, kind: string, spans: InlineSpan[], own: Attributes, role: string, block: Attributes, at: number, key: string): ElementSpec {
    const attrs = { ...own };
    const named = block[role];
    const classes = [named, ...this._passedClasses(block, role, key), attrs.class].filter(Boolean);
    if (classes.length) attrs.class = classes.join(' ');
    const element = new ElementSpec(attrs.id ?? id, kind, spans, attrs, '', at);
    element.role = named ? null : role;
    element.part = role;
    return element;
  }

  /**
   * A node drawn by any directive (`A (0,0) [[icon: server]]`, a deck's own `[[process: value=1]]`):
   * its element, centered on the node's point unless it places itself, a part of the block like a
   * shape node.
   */
  private _directiveNode(directive: string, id: string, own: Attributes, block: Attributes, at: number): ElementSpec {
    const made = this._body([directive], at, `${id}.`).filter((item): item is ElementSpec => item instanceof ElementSpec);
    if (made.length !== 1 || CONNECTIONS.has(made[0].kind) || ATTACHMENTS.has(made[0].kind)) {
      throw new MarkupError('Use a single element directive to draw a node, such as [[icon: …]], [[circle: …]] or a custom directive', at);
    }
    const element = made[0];
    if ('id' in element.attributes) throw new MarkupError('Name the node at the start of the line, as in A (x,y) [[…]]. Remove the #id from the directive', at);
    const placed = Object.keys(element.attributes).some((key) => key === 'x' || key === 'y' || key === 'at' || POSITION_REFERENCES.has(key));
    const { at: point, class: words, ...rest } = own;
    const attrs: Attributes = { ...element.attributes, ...rest };
    if (!placed) attrs.at = point;
    const named = block.node;
    const base = id.slice(0, id.lastIndexOf('.'));
    const classes = [named, ...this._passedClasses(block, 'node', base), element.attributes.class, words].filter(Boolean).join(' ');
    if (classes) attrs.class = classes;
    const node = new ElementSpec(id, element.kind, element.spans, attrs, element.source, at, element.level, element.list);
    node.role = named ? null : 'node';
    node.part = 'node';
    return node;
  }

  /**
   * A former `::: tiles` block, read to migrate it, as the grid that replaces it: its classes fill in
   * what tiles took, under what it writes; `cols` and `width` become `columns` and `column-width`
   * (columns as wide as their tiles without a width), `buff` the gap, and a `height` goes to each
   * include without a size.
   */
  private _tilesAsGrid(written: Attributes, held: SlideItem[], line: number): Attributes {
    const POSITION = [...LAYOUT].filter((key) => !['width', 'height', 'angle', 'class', 'buff'].includes(key));
    const takes = (key: string) => ['cols', 'buff', 'width', 'height', 'step', 'hide'].includes(key) || POSITION.includes(key) || /^verdict_./.test(key);
    const own: Attributes = { ...written };
    for (const token of (written.class ?? '').split(/\s+/).filter(Boolean)) {
      const style = this._styles[token];
      if (!style) throw new MarkupError(`Unknown style class .${token}`, line);
      for (const [key, value] of Object.entries(style)) if (!(key in own) && takes(key)) own[key] = value;
    }
    delete own.class;
    for (const key of Object.keys(own)) {
      if (!takes(key)) throw new MarkupError(`Tiles take cols, buff, width, height, step, hide, a position and their verdicts' attributes (verdict_…), not ${shownName(key)}=`, line);
    }
    const includes = held.filter((item): item is IncludeSpec => item instanceof IncludeSpec);
    const count = 'cols' in own ? Number(own.cols) : includes.length;
    if (!(Number.isInteger(count) && count >= 1)) throw new MarkupError('cols must be a positive integer', line);
    const grid: Attributes = {};
    for (const [key, value] of Object.entries(own)) {
      if (key === 'buff') grid.gap = value;
      else if (!['cols', 'width', 'height'].includes(key)) grid[key] = value;
    }
    grid.columns = 'width' in own ? String(count) : Array.from({ length: count }, () => 'auto').join(' ');
    if ('width' in own) grid.column_width = own.width;
    else if ('height' in own) {
      for (const item of includes) if (!('width' in item.attributes) && !('height' in item.attributes)) item.attributes.height = own.height;
    }
    return grid;
  }

  /**
   * A layout container: what it holds (`held`, written in its lines) comes first, as items of the
   * enclosing slide or group, then the container, which places them. Its step and hide reach every
   * element it holds, at any depth, that has none of its own.
   */
  private _layoutContainer(kind: string, id: string, held: SlideItem[], attrs: Attributes, line: number): SlideItem[] {
    const spec = new LayoutSpec(id, kind, attrs, line);
    const inner = new Set<SlideItem>();
    for (const item of held) if (item instanceof LayoutSpec) for (const member of item.contents()) inner.add(member);
    spec.members = held.filter((item) => !inner.has(item));
    const lineOf = (item: SlideItem) => ('line' in item ? item.line : line);
    for (const member of spec.members) {
      LAYOUT_HOLDER.set(member, spec);
      if (kind === 'columns' && !(member instanceof LayoutSpec && member.kind === 'column')) {
        throw new MarkupError('Only ::: column blocks can go directly inside ::: columns', lineOf(member));
      }
      const placed = member instanceof IncludeSpec || member instanceof CodeSlideSpec
        || (member instanceof ElementSpec && member.verdictOf === null && !CONNECTIONS.has(member.kind) && !ATTACHMENTS.has(member.kind));
      if (!placed) continue;
      const attributes = member.attributes;
      if (kind !== 'column') {
        for (const key of Object.keys(attributes)) {
          if (PLACED_BY_LAYOUT.has(key) || (key === 'buff' && (kind === 'grid' || kind === 'columns'))) {
            throw new MarkupError(`Set the position (${shownName(key)}=) on the ::: ${kind} block. It positions its own contents`, lineOf(member));
          }
        }
      }
      if ('span' in attributes) {
        if (kind !== 'grid') throw new MarkupError('Use span= only inside ::: grid to set how many columns a cell occupies', lineOf(member));
        const span = Number(attributes.span);
        if (!Number.isInteger(span) || span < 1) throw new MarkupError('span must be a positive integer', lineOf(member));
        spec.columnSpans.set(member, span);
        delete attributes.span;
      }
    }
    if (!spec.members.some((member) => !(member instanceof EventSpec || member instanceof ActionSpec || member instanceof NextSpec || member instanceof SkipNextSpec))) {
      throw new MarkupError(`A ::: ${kind} block needs at least one element`, line);
    }
    if (kind === 'grid') {
      // What the grid passes to the verdicts of the includes it holds, under what each include passes.
      const passed = this._passedClasses(attrs, 'verdict', `grid-${line}`, true);
      for (const member of spec.members) {
        if (!(member instanceof ElementSpec) || member.verdictOf === null || !passed.length) continue;
        member.attributes.class = [...passed, member.attributes.class].filter(Boolean).join(' ');
      }
    }
    if (attrs.hide === '+') throw new MarkupError(`hide=+ counts from an element's own step: give the ${kind} hide=N`, line);
    this._layoutSteps(spec, attrs, line);
    delete attrs.step;
    delete attrs.hide;
    return [...held, spec];
  }

  /** A container's step and hide, for what it holds that has none of its own: nested containers pass them on. */
  private _layoutSteps(spec: LayoutSpec, block: Attributes, line: number): void {
    const members = spec.members.flatMap((member) => (member instanceof LayoutSpec ? member.contents() : [member]))
      .filter((member) => !(member instanceof LayoutSpec));
    this._stepBlock(members, block, line);
  }

  /**
   * A `::: align` block: what it holds are elements of the slide like any others, and its rows, the
   * texts with `&&` columns, share their columns. The block's attributes are its rows' own unless they
   * write them: those of text (and `step`, `hide`) for each, `buff` for each after the first, and a
   * position for the first, under which the others flow (an `x` alone is every row's).
   */
  private _align(lines: string[], attrs: Attributes, line: number, prefix: string, scope = prefix): SlideItem[] {
    const POSITION = [...LAYOUT].filter((key) => !['width', 'height', 'angle', 'class', 'buff'].includes(key));
    const TEXT = ['color', 'font_size', 'font', 'opacity', 'line_height', 'width', 'run_time', 'lag', 'enter', 'exit', 'href'];
    // Classes fill in what the rows take, under what the block writes.
    for (const token of (attrs.class ?? '').split(/\s+/).filter(Boolean)) {
      const style = this._styles[token];
      if (!style) throw new MarkupError(`Unknown style class .${token}`, line);
      for (const [key, value] of Object.entries(style)) {
        if (!(key in attrs) && (key === 'gap' || key === 'buff' || key === 'step' || key === 'hide' || TEXT.includes(key) || POSITION.includes(key))) attrs[key] = value;
      }
    }
    delete attrs.class;
    const id = attrs.id;
    delete attrs.id;
    if (id !== undefined && idProblem(id)) throw new MarkupError(`#${id} cannot be an ID: ${idProblem(id)}`, line);
    for (const key of Object.keys(attrs)) {
      if (!['gap', 'buff', 'step', 'hide'].includes(key) && !TEXT.includes(key) && !POSITION.includes(key)) {
        throw new MarkupError(`An align block takes an id, gap, buff, step, hide, a position and the attributes of its rows' text, not ${shownName(key)}=`, line);
      }
    }
    const gap = numberValue(attrs, 'gap', line);
    if (gap !== null && gap < 0) throw new MarkupError('gap must be nonnegative', line);
    const align = new AlignSpec(gap, line);
    align.id = id ?? null;
    const items: SlideItem[] = [];
    let last: SlideItem | undefined;
    for (const [number, piece] of MarkupParser._alignPieces(lines).entries()) {
      // A row whose first cell is empty starts with its `&&`, often indented under the cells of the
      // row before: text of the row, not an indented listing.
      const rowLines = piece.lines.map((text) => (/^\s+&&/.test(text) ? text.trimStart() : text));
      const made = this._body(rowLines, line + 1 + piece.start, `${prefix}align-${line}-${number + 1}.`, null, scope);
      // Rows with no blank line between them follow one another as lines.
      const first = made[0];
      if (number > 0 && last instanceof ElementSpec && last.kind === 'text' && first instanceof ElementSpec && first.kind === 'text') {
        last.run ??= {};
        first.run = last.run;
      }
      last = made[made.length - 1];
      items.push(...made);
    }
    const rows = items.filter((item): item is ElementSpec => item instanceof ElementSpec && item.kind === 'text' && hasSeparator(item.spans));
    if (!rows.length) throw new MarkupError('An align block holds at least one text with && between its columns', line);
    for (const item of items) ALIGN_BLOCK.set(item, align);
    const text = Object.fromEntries(TEXT.filter((key) => key in attrs).map((key) => [key, attrs[key]]));
    const placed = POSITION.some((key) => key in attrs && !['x', 'dx', 'dy', 'anchor'].includes(key));
    rows.forEach((row, index) => {
      row.align = align;
      const own = row.attributes;
      for (const key of ['step', 'hide']) if (key in attrs && !(key in own)) own[key] = attrs[key];
      for (const key of POSITION) if (key in attrs && !(key in own) && (index === 0 || (key === 'x' && !placed))) own[key] = attrs[key];
      const passed: Attributes = { ...text, ...('buff' in attrs && index > 0 ? { buff: attrs.buff } : {}) };
      if (!Object.keys(passed).length) return;
      // An anonymous class, which so fills in only what fits the row.
      const name = `@align-${line}/${index > 0 ? 'row' : 'first'}`;
      this._passed[name] = passed;
      own.class = [name, own.class].filter(Boolean).join(' ');
    });
    return items;
  }

  /**
   * The lines of an align block in pieces, cut where a line that ends with `{attributes}` ends its
   * row and the next line starts another, with no blank line between them. The items of a list are
   * rows of their own already, and stay one list.
   */
  private static _alignPieces(lines: string[]): Array<{ lines: string[]; start: number }> {
    const pieces: Array<{ lines: string[]; start: number }> = [];
    let start = 0;
    let list = false;
    const cut = (end: number) => {
      if (end > start) pieces.push({ lines: lines.slice(start, end), start });
      start = end;
      list = false;
    };
    for (let index = 0; index < lines.length; index += 1) {
      const text = lines[index].trim();
      const fence = /^(`{3,}|~{3,})/.exec(text);
      if (fence) {
        // A listing is its own.
        index += 1;
        while (index < lines.length && !(lines[index].trim().startsWith(fence[1]) && /^[`~]+$/.test(lines[index].trim()))) index += 1;
        continue;
      }
      if (CONTAINER.test(lines[index]) && text.replace(/^:+/, '').trim()) {
        index = MarkupParser._containerEnd(lines, index);
        continue;
      }
      if (!text) continue;
      // A list goes on over blank lines, as long as what follows is an item or is indented under one.
      const fresh = index === start || !lines[index - 1].trim();
      if (LIST_START.test(lines[index])) list = true;
      else if (fresh && !/^\s/.test(lines[index])) list = false;
      if (list || text.startsWith('[[') || text.startsWith('$$')) continue;
      const next = lines[index + 1]?.trim() ?? '';
      if (!next || /^\{[^{}]*\}$/.test(next) || next.startsWith(':::')) continue;
      if (Object.keys(MarkupParser._blockAttributes(text, 1)[1]).length) cut(index + 1);
    }
    cut(lines.length);
    return pieces;
  }

  /**
   * The end of a line of a timeline or a graph: an optional `"label"`, bare words (style names, or
   * a node's shape first), and `{attributes}` last.
   */
  private static _tail(rest: string, line: number): { label: string | null; words: string[]; attrs: Attributes } {
    let text = rest.trim();
    let attrs: Attributes = {};
    let quoted = false;
    for (let i = 0; i < text.length; i += 1) {
      if (text[i] === '\\') i += 1;
      else if (text[i] === '"') quoted = !quoted;
      else if (text[i] === '{' && !quoted) {
        attrs = parseAttributes(text.slice(i), line);
        text = text.slice(0, i).trim();
        break;
      }
    }
    let label: string | null = null;
    const found = /"((?:[^"\\]|\\.)*)"/.exec(text);
    if (found) {
      label = found[1].replace(/\\"/g, '"');
      text = `${text.slice(0, found.index)} ${text.slice(found.index + found[0].length)}`.trim();
    }
    const words = text ? text.split(/\s+/) : [];
    for (const word of words) {
      if (!/^[A-Za-z_][\w-]*$/.test(word)) throw new MarkupError(`Unexpected ${JSON.stringify(word)}: a line ends with a "label", style names and {attributes}`, line);
    }
    return { label, words, attrs };
  }

  /** The attributes of an element a timeline or a graph makes: its own, with its style names. */
  private _drawn(own: Attributes, words: string[]): Attributes {
    const attrs = { ...own };
    if (words.length) attrs.class = [attrs.class, ...words].filter(Boolean).join(' ');
    return attrs;
  }

  /**
   * Step a block as a whole, line by line (rule B), whatever its lines are (nodes, messages,
   * events, includes, plain elements): with sequential steps its `step` is where its first line
   * starts, unless that line has a step of its own, the lines after it following as anywhere;
   * with numbered steps it goes to every line without a step of its own. Its `hide` goes to every
   * line without one. The block is stepped as a group whose members may carry steps.
   */
  private _stepBlock(items: SlideItem[], block: Attributes, line: number): void {
    const lines = items.filter((item): item is ElementSpec | IncludeSpec | CodeSlideSpec => (item instanceof ElementSpec && item.verdictOf === null) || item instanceof IncludeSpec || item instanceof CodeSlideSpec);
    if ('step' in block) {
      if (block.step === '+' && this._steps !== 'sequential') throw new MarkupError(RELATIVE_STEP, line);
      // With sequential steps the lines after the first follow it; a caption (step=-1) is left out
      // of the count, so every line of a block shown as one takes it.
      const takers = this._steps === 'sequential' && block.step !== '-1' ? lines.slice(0, 1) : lines;
      for (const item of takers) if (!('step' in item.attributes)) item.attributes.step = block.step;
    }
    if ('hide' in block) {
      // A verdict goes with its include's line; an include itself is never hidden.
      for (const item of items) if (item instanceof ElementSpec && !('hide' in item.attributes)) item.attributes.hide = block.hide;
    }
  }

  /**
   * A drawing block's styles: the deck's `timeline` or `graph` style, then the classes it names
   * (`::: timeline {.waits}`), under what it writes; a style's position and size are its own.
   */
  private _blockStyles(attrs: Attributes, kind: string, line: number): Attributes {
    const layers: Attributes[] = [];
    if (this._styles[kind]) layers.push(this._styles[kind]);
    for (const token of (attrs.class ?? '').split(/\s+/).filter(Boolean)) {
      const style = this._styles[token];
      if (!style) throw new MarkupError(`Unknown style class .${token}`, line);
      layers.push(style);
    }
    const { class: _, ...own } = attrs;
    void _;
    return { ...Object.assign({}, ...layers), ...own };
  }

  /**
   * What a drawing block (a timeline, a graph) checks of its own attributes: its own keys, and for
   * each role of its parts the classes it names (`node=place`) and what it passes (`node-radius=0.3`, `node_radius` once parsed).
   */
  private static _drawingAttrs(attrs: Attributes, allowed: string[], what: string, line: number, roles: string[]): void {
    for (const key of Object.keys(attrs)) {
      if (allowed.includes(key) || FRAME_PLACEMENT.includes(key) || roles.includes(key) || roles.some((role) => key.startsWith(`${role}_`) && key.length > role.length + 1)) continue;
      throw new MarkupError(`A ${what} takes a position (x, y, at=, below=…), ${allowed.join(', ')}, the classes of its ${roles.join(', ')} parts and their attributes (${roles[0]}_…), not ${shownName(key)}=`, line);
    }
    if (attrs.hide === '+') throw new MarkupError(`hide=+ counts from an element's own step: give the ${what} hide=N`, line);
    if ('id' in attrs && idProblem(attrs.id)) throw new MarkupError(`#${attrs.id} cannot be the ID of a ${what}: ${idProblem(attrs.id)}`, line);
  }

  /**
   * Make the names a block's lines write local to it (rule D): a node, a process, an event or any
   * element with an `#id` is `<block>.<name>` on the slide, and inside the block `#name` names it;
   * a name no line of the block gives stays the slide's.
   */
  private static _localize(items: SlideItem[], base: string): void {
    const locals = new Map<string, string>();
    for (const item of items) {
      if (!(item instanceof ElementSpec)) continue;
      if (item.localName === null && 'id' in item.attributes && item.id === item.attributes.id) {
        item.localName = item.id;
        (item as { id: string }).id = `${base}.${item.id}`;
        item.attributes.id = item.id;
      }
      if (item.localName !== null) locals.set(item.localName, item.id);
    }
    if (locals.size) for (const item of items) rewriteReferences(item, (name) => locals.get(name));
  }

  /**
   * A line of a drawing block that is none of its own kinds, or a container or a listing written in
   * it (its lines): any element, parsed as in the slide, its ids under the block's.
   */
  private _drawnLine(text: string | string[], at: number, base: string, items: SlideItem[]): void {
    items.push(...this._body(typeof text === 'string' ? [text] : text, at, `${base}.`));
  }

  /**
   * The containers (`::: stack`, `::: group`, …) and listings written in a drawing block, by the
   * index of their first line: their lines, to its closing fence; `inside` holds the lines after
   * their first, which are no lines of the drawing's own. `line` is the block's opening line.
   */
  private static _drawingBlocks(body: string[], line: number): { blocks: Map<number, string[]>; inside: Set<number> } {
    const blocks = new Map<number, string[]>();
    const inside = new Set<number>();
    for (let k = 0; k < body.length; k += 1) {
      const text = body[k];
      const fence = /^\s*(`{3,}|~{3,})/.exec(text);
      let end = -1;
      if (fence) {
        end = k + 1;
        while (end < body.length && !(body[end].trim().startsWith(fence[1]) && /^[`~]+$/.test(body[end].trim()))) end += 1;
        if (end >= body.length) throw new MarkupError('Unclosed listing: it ends with a fence like the one that opens it', line + 1 + k);
      } else if ((CONTAINER.exec(text)?.[1] ?? '') !== '') end = MarkupParser._containerEnd(body, k, line + 1);
      if (end < 0) continue;
      blocks.set(k, body.slice(k, end + 1));
      for (let j = k + 1; j <= end; j += 1) inside.add(j);
      k = end;
    }
    return { blocks, inside };
  }

  /**
   * A space-time diagram, `::: timeline {processes="p q" length=10}`: a horizontal lifeline for
   * each process, time flowing to the right from `x`, `y` (the top one) over `width` units for
   * `length` units of time, `spacing` apart, its name at its left (`$p$`, unless a line `p: name`
   * says otherwise); then, line by line, messages (`p@1 -> q@3 "m1"`, `--` for a line), events
   * (`q@2 "label"`, a dot) and any element, in which `p@t` is the point of process `p` at time `t`.
   */
  private _timeline(body: string[], line: number, attrs: Attributes, prefix: string, scope = prefix): SlideItem[] {
    attrs = this._blockStyles(attrs, 'timeline', line);
    MarkupParser._drawingAttrs(attrs, ['processes', 'length', 'width', 'spacing', 'direction', 'names', 'step', 'hide'], 'timeline', line, ['lifeline', 'process', 'message', 'event']);
    if ('names' in attrs && !['true', 'false'].includes(attrs.names)) throw new MarkupError('names must be true or false', line);
    // What the block passes that is no attribute of a part: lifelines ending in a tip, events without dots.
    const tip = attrs.lifeline_tip;
    const dots = attrs.event_dot;
    attrs = { ...attrs };
    delete attrs.lifeline_tip;
    delete attrs.event_dot;
    const processes = (attrs.processes ?? '').trim().split(/\s+/).filter(Boolean);
    if (!processes.length) throw new MarkupError('A timeline needs its processes: processes="p q …"', line);
    for (const [i, name] of processes.entries()) {
      if (!/^[A-Za-z_]\w*$/.test(name)) throw new MarkupError(`A process is named by letters, digits and _, not ${JSON.stringify(name)}`, line);
      if (processes.indexOf(name) !== i) throw new MarkupError(`Process ${name} is named twice`, line);
    }
    const length = numberValue(attrs, 'length', line);
    const width = numberValue(attrs, 'width', line);
    if (length === null && width === null) throw new MarkupError('A timeline needs its length (in units of time) or its width', line);
    const span = (length ?? width) as number;
    const extent = (width ?? length) as number;
    if (!(span > 0 && extent > 0)) throw new MarkupError("A timeline's length and width must be positive", line);
    // Its points are its frame's, from its origin (from its slide's or its group's, in a deck read as
    // it was written before the timeline was a container, to migrate it).
    const legacy = writtenBefore(MEANING_CHANGES.cornerCoordinates);
    const x0 = legacy ? (numberValue(attrs, 'x', line, 0) as number) : 0;
    const y0 = legacy ? (numberValue(attrs, 'y', line, 0) as number) : 0;
    // Time flows right (the default), left, down or up from the origin, the start of the first lifeline;
    // the lifelines follow one another across it, `spacing` apart: one gap, or one per pair.
    const direction = attrs.direction ?? 'right';
    if (!['right', 'left', 'down', 'up'].includes(direction)) throw new MarkupError('direction must be right, left, down or up', line);
    const gaps = (attrs.spacing ?? '1').trim().split(/[\s,]+/).map(Number);
    if (gaps.some((gap) => !Number.isFinite(gap) || gap < 0)) throw new MarkupError('spacing takes nonnegative numbers', line);
    if (gaps.length !== 1 && gaps.length !== processes.length - 1) {
      throw new MarkupError(`Set spacing to a single gap or give one gap per pair of adjacent lifelines (${processes.length - 1} here)`, line);
    }
    const offsets = processes.map((_, i) => (gaps.length === 1 ? i * gaps[0] : gaps.slice(0, i).reduce((sum, gap) => sum + gap, 0)));
    const number = (value: number) => String(Number(value.toFixed(9)));
    // y grows downward (upward in a deck read as it was written before coordinates started at the
    // top-left corner, to migrate it).
    const down = legacy ? -1 : 1;
    const at = (process: string, time: number): [number, number] => {
      const along = (time * extent) / span;
      const across = offsets[processes.indexOf(process)];
      if (direction === 'right') return [x0 + along, y0 + down * across];
      if (direction === 'left') return [x0 - along, y0 + down * across];
      if (direction === 'down') return [x0 + across, y0 + down * along];
      return [x0 + across, y0 - down * along];
    };
    const point = (process: string, time: number) => `(${at(process, time).map(number).join(',')})`;
    // A process's name stands at the start of its lifeline, 0.2 before it.
    const nameAt = (process: string) => {
      const [x, y] = at(process, 0);
      if (direction === 'right') return `right:(${number(x - 0.2)},${number(y)})`;
      if (direction === 'left') return `left:(${number(x + 0.2)},${number(y)})`;
      if (direction === 'down') return `bottom:(${number(x)},${number(y - down * 0.2)})`;
      return `top:(${number(x)},${number(y + down * 0.2)})`;
    };
    // Named by its own id under its group's, never under a layout's name.
    const base = attrs.id !== undefined ? `${scope}${attrs.id}` : `${prefix}timeline-${line}`;
    const who = `(${processes.join('|')})`;
    const time = '(-?\\d+(?:\\.\\d+)?)';
    const naming = new RegExp(`^\\s*${who}\\s*:\\s*(.*)$`);
    // A part of a lifeline drawn its own way: p@2 .. p@4 {dashed=true}.
    const segment = new RegExp(`^\\s*${who}@${time}\\s*\\.\\.\\s*${who}@${time}(?![\\w.@])(.*)$`);
    const message = new RegExp(`^\\s*${who}@${time}\\s*(->|--)\\s*${who}@${time}(?![\\w.@])(.*)$`);
    const event = new RegExp(`^\\s*${who}@${time}(?![\\w.@])(.*)$`);
    const anchors = [...GROUP_ANCHORS].sort((a, b) => b.length - a.length).join('|');
    const anywhere = new RegExp(`(?<![\\w.@])${who}@${time}(?:\\.(${anchors}))?(?![\\w.@])`, 'g');
    // An event stands for its point: p@t names the event written there, so that a message, an
    // arrow or an element placed against it meets its border (p@t.bottom one of its anchors); a
    // point with no event stays a point.
    const events = new Map<string, string>();
    // A container or a listing written in it is drawn as in a slide, p@t naming points in its lines too.
    const { blocks, inside } = MarkupParser._drawingBlocks(body, line);
    const plain = (k: number) => !blocks.has(k) && !inside.has(k);
    body.forEach((text, k) => {
      if (!plain(k)) return;
      const happened = message.test(text) || segment.test(text) ? null : event.exec(text);
      if (!happened) return;
      const key = `${happened[1]}@${Number(happened[2])}`;
      const own = MarkupParser._tail(happened[3], line + 1 + k).attrs.id;
      if (!events.has(key)) events.set(key, `${base}.${own ?? k + 1}`);
    });
    const end = (process: string, moment: number, at: number, anchor?: string) => {
      const named = events.get(`${process}@${moment}`);
      if (named) return `#${named}${anchor ? `.${anchor}` : ''}`;
      if (anchor) throw new MarkupError(`${process}@${moment} names no event, so it has no .${anchor}`, at);
      return point(process, moment);
    };
    // A process's line, `p: name {length=9}`: the name it shows (none when empty) and where its lifeline ends.
    const names = new Map<string, string | null>();
    const ends = new Map<string, number>();
    const nameColors = new Map<string, string>();
    body.forEach((text, k) => {
      const named = plain(k) ? naming.exec(text) : null;
      if (!named) return;
      // The name is what the line writes, but a trailing {length=…} (a formula's braces stay its own).
      // A {…} stuck to a span's `]` is the span's own: [proposer]{color=amber}.
      const split = /^(?:(.*?)\s+)?(\{[^{}]*=[^{}]*\})\s*$/.exec(named[2]);
      const written = (split ? split[1] ?? '' : named[2]).trim();
      const own = split ? parseAttributes(split[2], line + 1 + k) : {};
      for (const key of Object.keys(own)) if (key !== 'length' && key !== 'color') throw new MarkupError(`A process's line takes its name, length= and color=, not ${shownName(key)}=`, line + 1 + k);
      names.set(named[1], written || null);
      // color= colors the name the line gives.
      if ('color' in own) nameColors.set(named[1], own.color);
      if ('length' in own) {
        const end = Number(own.length);
        if (!(end > 0)) throw new MarkupError('A lifeline\'s length is a positive time', line + 1 + k);
        ends.set(named[1], end);
      }
    });
    type Piece = { from: number; to: number; own: Attributes; words: string[]; label: string | null; at: number; part: boolean };
    const segments = new Map<string, Piece[]>();
    body.forEach((text, k) => {
      const part = plain(k) ? segment.exec(text) : null;
      if (!part) return;
      if (part[1] !== part[3]) throw new MarkupError('A part of a lifeline joins two times of one process: p@2 .. p@4', line + 1 + k);
      const tail = MarkupParser._tail(part[5], line + 1 + k);
      const [from, to] = [Number(part[2]), Number(part[4])].sort((a, b) => a - b);
      segments.set(part[1], [...(segments.get(part[1]) ?? []), { from, to, own: tail.attrs, words: tail.words, label: tail.label, at: line + 1 + k, part: true }]);
    });
    // A part with a step of its own takes its click where it is written, among the messages; until
    // then its stretch is drawn as the rest of the lifeline. With sequential steps a part without a
    // step does the same, with the line before it.
    const later = new Map<number, ElementSpec>();
    const items: SlideItem[] = [];
    const make = (id: string, kind: string, spans: InlineSpan[], own: Attributes, role: string, at: number) => {
      items.push(this._part(id, kind, spans, own, role, attrs, at, base));
    };
    for (const process of processes) {
      if (GROUP_ANCHORS.has(process)) throw new MarkupError(`A process may not be named after an anchor: ${process}`, line);
      // The lifeline, in pieces where parts of it are drawn their own way; the first is #block.p.
      const end = ends.get(process) ?? span;
      const parts = (segments.get(process) ?? []).sort((a, b) => a.from - b.from);
      const pieces: Piece[] = [];
      let reached = 0;
      for (const part of parts) {
        if (part.from < reached - 1e-9 || part.to > end + 1e-9) throw new MarkupError(`Parts of the lifeline of ${process} overlap or pass its end`, part.at);
        if (part.from > reached) pieces.push({ from: reached, to: part.from, own: {}, words: [], label: null, at: line, part: false });
        pieces.push(part);
        reached = part.to;
      }
      if (reached < end) pieces.push({ from: reached, to: end, own: {}, words: [], label: null, at: line, part: false });
      pieces.forEach((piece, n) => {
        // With lifeline_tip, the last piece ends in a tip (lifeline_tip=open: an open one).
        const tipped = tip !== undefined && tip !== 'false' && tip !== 'none' && n === pieces.length - 1;
        const drawn = (own: Attributes, words: string[], id: string, at: number): ElementSpec => {
          own = { ...own, from: point(process, piece.from), to: point(process, piece.to) };
          if (tipped) {
            own.buff = '0';
            if (tip !== 'true') own.tip = tip;
          }
          const element = this._part(id, tipped ? 'arrow' : 'line', [], this._drawn(own, words), 'lifeline', attrs, at, base);
          // A tipped piece is a lifeline still: a line's width and color, its tip as large as the whole lifeline allows.
          if (tipped) element.lifeline = (end * extent) / span;
          return element;
        };
        const id = n === 0 ? `${base}.${process}` : `${base}.${process}-${n + 1}`;
        const own: Attributes = { ...piece.own };
        if (piece.label !== null) own.label = piece.label;
        const element = drawn(own, piece.words, id, piece.at);
        // Each piece is named by the process (#p, #p-2, …) where the block's name is not written.
        element.localName = n === 0 ? process : `${process}-${n + 1}`;
        const step = piece.own.step;
        if (!piece.part || (step === undefined && this._steps !== 'sequential') || step === '-1' || step === '0') {
          items.push(element);
          return;
        }
        const before = drawn({}, [], `${id}-before`, line);
        if (step !== undefined && step !== '+') before.attributes.hide = step;
        LIFELINE_BEFORE.set(element, before);
        items.push(before);
        later.set(piece.at, element);
      });
      // Its name, unless the block shows none (names=false) or the process's line gives an empty one.
      const named = names.has(process) ? names.get(process) : `$${process}$`;
      if (attrs.names === 'false' || named === null || named === undefined) continue;
      const nameColor = nameColors.get(process);
      make(`${base}.${process}-name`, 'text', this.parseInlineSpans(named, line), this._drawn({ at: nameAt(process), ...(nameColor ? { color: nameColor } : {}) }, []), 'process', line);
      (items[items.length - 1] as ElementSpec).localName = `${process}-name`;
    }
    body.forEach((text, k) => {
      const at = line + 1 + k;
      if (later.has(at)) items.push(later.get(at) as ElementSpec);
      const id = `${base}.${k + 1}`;
      const block = blocks.get(k);
      if (block) {
        this._drawnLine(block.map((written, j) => written.replace(anywhere, (_, process: string, moment: string, anchor?: string) => end(process, Number(moment), at + j, anchor))), at, id, items);
        return;
      }
      if (inside.has(k) || !text.trim() || naming.test(text) || segment.test(text)) return;
      const sent = message.exec(text);
      if (sent) {
        const tail = MarkupParser._tail(sent[6], at);
        const own: Attributes = { ...tail.attrs, from: end(sent[1], Number(sent[2]), at), to: end(sent[4], Number(sent[5]), at) };
        if (tail.label !== null) own.label = tail.label;
        make(id, sent[3] === '->' ? 'arrow' : 'line', [], this._drawn(own, tail.words), 'message', at);
        return;
      }
      const happened = event.exec(text);
      if (happened) {
        const tail = MarkupParser._tail(happened[3], at);
        const [x, y] = point(happened[1], Number(happened[2])).slice(1, -1).split(',');
        // An event's dot stands by its center on its point.
        const own: Attributes = { anchor: 'center', ...tail.attrs, x, y };
        if (tail.label !== null) own.sublabel = tail.label;
        // An event without a dot (dot=false, or the block's event_dot=false): its label at the point alone.
        const dot = own.dot ?? dots;
        delete own.dot;
        if (dot !== undefined && !['true', 'false'].includes(dot)) throw new MarkupError('dot must be true or false', at);
        if (dot === 'false') Object.assign(own, { radius: '0.0001', fill_opacity: '0', stroke_width: '0' });
        make(id, 'dot', [], this._drawn(own, tail.words), 'event', at);
        return;
      }
      this._drawnLine(text.replace(anywhere, (_, process: string, moment: string, anchor?: string) => end(process, Number(moment), at, anchor)), at, id, items);
    });
    MarkupParser._localize(items, base);
    this._stepBlock(items, attrs, line);
    return [...items, this._frameContainer(base, 'timeline', items, attrs, line)];
  }

  /**
   * The container a graph or a timeline is, written after the lines it made: placed by its origin
   * as any element is (at `x`, `y`, `at=`, against elements, or in the flow), it holds them in its
   * frame. What it keeps of the block's attributes is its position, and a graph's `scale`.
   */
  private _frameContainer(id: string, kind: 'graph' | 'timeline', items: SlideItem[], attrs: Attributes, line: number): LayoutSpec {
    const kept = new Set(LAYOUT_ATTRS[kind]);
    kept.delete('id');
    const placement: Attributes = {};
    for (const [key, value] of Object.entries(attrs)) if (kept.has(key)) placement[key] = value;
    const spec = new LayoutSpec(id, kind, placement, line);
    // Named under its group's id (#p.g), it is still #g on the slide while no other element is.
    if ('id' in attrs && id !== attrs.id && id.endsWith(`.${attrs.id}`)) spec.localName = attrs.id;
    // A container written in it holds its own.
    const inner = new Set<SlideItem>();
    for (const item of items) if (item instanceof LayoutSpec) for (const member of item.contents()) inner.add(member);
    spec.members = items.filter((item) => !inner.has(item));
    for (const item of spec.members) LAYOUT_HOLDER.set(item, spec);
    return spec;
  }

  /**
   * A graph, `::: graph {x y scale}`: line by line, nodes (`A (x,y)`, a circle unless a shape
   * follows, `"label"` written in it, or its name with `labels=true`), edges (`A -> B "3"`, `--`
   * for a line) and any element. Its coordinates are its frame's: from its origin, where `x`, `y`
   * (or any position) put it, `scale` to a unit; a node's name is its id, which edges and any
   * element may name.
   */
  private _graph(body: string[], line: number, attrs: Attributes, prefix: string, scope = prefix): SlideItem[] {
    attrs = this._blockStyles(attrs, 'graph', line);
    MarkupParser._drawingAttrs(attrs, ['scale', 'labels', 'step', 'hide'], 'graph', line, ['node', 'edge']);
    if ('labels' in attrs && !['true', 'false'].includes(attrs.labels)) throw new MarkupError('labels must be true or false', line);
    if (!((numberValue(attrs, 'scale', line, 1) as number) > 0)) throw new MarkupError("A graph's scale must be positive", line);
    // A node's point is its frame's: the container scales it (in a deck read as it was written before
    // the graph was a container, to migrate it, it is the slide's or the group's, x, y plus scale times its own).
    const legacy = writtenBefore(MEANING_CHANGES.cornerCoordinates);
    const x0 = legacy ? (numberValue(attrs, 'x', line, 0) as number) : 0;
    const y0 = legacy ? (numberValue(attrs, 'y', line, 0) as number) : 0;
    const scale = legacy ? (numberValue(attrs, 'scale', line, 1) as number) : 1;
    const number = (value: number) => String(Number(value.toFixed(9)));
    // Named by its own id under its group's, never under a layout's name.
    const base = attrs.id !== undefined ? `${scope}${attrs.id}` : `${prefix}graph-${line}`;
    // A node, named or not (a lattice point needs no name), and an edge whose ends may name anchors.
    const node = /^\s*(?:([A-Za-z_][\w-]*)\s*)?\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)(.*)$/;
    const end = `([A-Za-z_][\\w-]*)(?:\\.(${[...GROUP_ANCHORS].sort((a, b) => b.length - a.length).join('|')}))?`;
    const edge = new RegExp(`^\\s*${end}\\s*(<->|->|--)\\s*${end}(?![\\w.(])(.*)$`);
    const items: SlideItem[] = [];
    const make = (id: string, kind: string, own: Attributes, role: string, at: number) => {
      items.push(this._part(id, kind, [], own, role, attrs, at, base));
    };
    // A container or a listing written in it is drawn as in a slide.
    const { blocks, inside } = MarkupParser._drawingBlocks(body, line);
    body.forEach((text, k) => {
      const at = line + 1 + k;
      const block = blocks.get(k);
      if (block) {
        this._drawnLine(block, at, `${base}.${k + 1}`, items);
        return;
      }
      if (inside.has(k) || !text.trim()) return;
      const placed = node.exec(text);
      if (placed) {
        // A node drawn by a directive of any kind: its point, then the directive, then the line's end.
        const drawn = /^\s*(\[\[.*?\]\])(.*)$/.exec(placed[4]);
        if (drawn) {
          const tail = MarkupParser._tail(drawn[2], at);
          if ('id' in tail.attrs) throw new MarkupError(`A node is named by its line, A (x,y), not by #${tail.attrs.id}`, at);
          const name = placed[1] ?? null;
          if (name !== null && GROUP_ANCHORS.has(name)) throw new MarkupError(`A node may not be named after an anchor: ${name}`, at);
          // A node stands by its center on its point.
          const drawnAttrs = this._drawn(tail.attrs, tail.words);
          const own: Attributes = { ...drawnAttrs, at: `${drawnAttrs.anchor ? '' : 'center:'}(${number(x0 + scale * Number(placed[2]))},${number(y0 + scale * Number(placed[3]))})` };
          const label = tail.label ?? (attrs.labels === 'true' ? name : null);
          if (label !== null && label !== '') own.label = label;
          const element = this._directiveNode(drawn[1], `${base}.${name ?? k + 1}`, own, attrs, at);
          element.localName = name;
          // The directive sees the node's name as its id (a default label, say).
          if (name !== null) element.attributes.id = name;
          items.push(element);
          return;
        }
        const tail = MarkupParser._tail(placed[4], at);
        if ('id' in tail.attrs) throw new MarkupError(`A node is named by its line, A (x,y), not by #${tail.attrs.id}`, at);
        const name = placed[1] ?? null;
        if (name !== null && GROUP_ANCHORS.has(name)) throw new MarkupError(`A node may not be named after an anchor: ${name}`, at);
        const kind = ['circle', 'rectangle', 'ellipse', 'dot'].includes(tail.words[0]) ? (tail.words.shift() as string) : 'circle';
        // A node stands by its center on its point.
        const own: Attributes = { anchor: 'center', ...tail.attrs, x: number(x0 + scale * Number(placed[2])), y: number(y0 + scale * Number(placed[3])) };
        const label = tail.label ?? (attrs.labels === 'true' ? name : null);
        if (label !== null && label !== '') own.label = label;
        make(`${base}.${name ?? k + 1}`, kind, this._drawn(own, tail.words), 'node', at);
        (items[items.length - 1] as ElementSpec).localName = name;
        if (name !== null) (items[items.length - 1] as ElementSpec).attributes.id = name;
        return;
      }
      const joined = edge.exec(text);
      if (joined) {
        const tail = MarkupParser._tail(joined[6], at);
        const own: Attributes = { ...tail.attrs, from: `#${joined[1]}${joined[2] ? `.${joined[2]}` : ''}`, to: `#${joined[4]}${joined[5] ? `.${joined[5]}` : ''}` };
        if (tail.label !== null) own.label = tail.label;
        // a <-> b: an arrow with a tip at each end, the start's as the end's unless it says otherwise.
        if (joined[3] === '<->' && !('tip_start' in own)) own.tip_start = own.tip ?? 'triangle';
        make(`${base}.${k + 1}`, joined[3] === '--' ? 'line' : 'arrow', this._drawn(own, tail.words), 'edge', at);
        return;
      }
      this._drawnLine(text, at, `${base}.${k + 1}`, items);
    });
    MarkupParser._localize(items, base);
    this._stepBlock(items, attrs, line);
    return [...items, this._frameContainer(base, 'graph', items, attrs, line)];
  }

  /**
   * The items of a slide's, a group's or a container's lines. `prefix` names what has no id of its
   * own; `scope` is what the ids of its drawing blocks stand under, a group's, which a layout leaves
   * as it was (a layout places what it holds and names none of it).
   */
  private _body(lines: string[], firstLine: number, prefix = '', within: string | null = null, scope = prefix): SlideItem[] {
    const items: SlideItem[] = [];
    // Layout containers are not numbered among the elements (element-N): they are named by their line.
    let containers = 0;
    let index = 0;
    while (index < lines.length) {
      if (!lines[index].trim()) {
        index += 1;
        continue;
      }
      const line = firstLine + index;
      const directive = DIRECTIVE.exec(lines[index]);
      if (directive) {
        const value = directive[2];
        // The directives of two words are written with a hyphen; the engine names them with an underscore.
        if (directive[1].includes('_')) formerSpelling(`"[[${directive[1]}: …]]" is now written [[${directive[1].replace('_', '-')}: …]]`, line);
        const kind = directive[1].replace('-', '_');
        if (kind === 'next' || kind === 'skip_next') {
          const attrs = parseAttributes(value, line, { commas: true });
          const only = `${kind} directives require only step=N`;
          if (Object.keys(attrs).some((key) => key !== 'step')) throw new MarkupError(only, line);
          const step = this._directiveStep(attrs, line, only);
          items.push(kind === 'next' ? new NextSpec(step, line, attrs) : new SkipNextSpec(step, line, attrs));
        } else if (ATTACHMENTS.has(kind)) {
          // Attachments list the elements they decorate before the first comma: [[blob: #a #b #c, #id, buff=0.4]].
          const trimmed = value.trim();
          const comma = trimmed.indexOf(',');
          const head = comma < 0 ? trimmed : trimmed.slice(0, comma);
          const tokens = head.split(/\s+/).filter(Boolean);
          const count = tokens.findIndex((token) => !token.startsWith('#'));
          const targets = count < 0 ? tokens : tokens.slice(0, count);
          if (!targets.length || targets.some((token) => !/^#[\w.-]+$/.test(token))) {
            throw new MarkupError(`Expected [[${kind}: #id #id ..., #name, attributes]]`, line);
          }
          const rest = (count < 0 ? '' : tokens.slice(count).join(' ')) + (comma < 0 ? '' : trimmed.slice(comma));
          const attrs = parseAttributes(rest, line, { commas: true });
          if ('target' in attrs) throw new MarkupError(`Name the ${kind} targets first: [[${kind}: #id #id ...]]`, line);
          attrs.target = targets.map((token) => token.slice(1)).join(' ');
          items.push(new ElementSpec(attrs.id ?? `${prefix}element-${items.length - containers + 1}`, kind, [], attrs, '', line));
        } else if (kind === 'icon' || kind === 'artwork') {
          // A built-in icon by name, or an artwork of the deck's own, found in its artworks folders at build time.
          // It needs an id only to be referenced, as a shape.
          const match = /^([A-Za-z_][\w.-]*)(?:\s+(.*))?$/s.exec(value.trim());
          if (!match) throw new MarkupError(`Expected [[${kind}: name ...]]`, line);
          const attrs = parseAttributes(match[2] ?? '', line, { commas: true });
          items.push(new ElementSpec(attrs.id ?? `${prefix}element-${items.length - containers + 1}`, 'icon', [], attrs, match[1], line));
        } else if (kind === 'pdf') {
          // A PDF placed inside the slide: its pages become children, visited with cuts between them.
          const match = /^(\S+)\s+(.*)$/s.exec(value.trim());
          if (!match || match[1].startsWith('#')) throw new MarkupError('Expected [[pdf: file.pdf #id x=… y=… width=…]]', line);
          const attrs = parseAttributes(match[2], line, { commas: true });
          if (!('id' in attrs)) throw new MarkupError('A PDF child requires an explicit #id', line);
          if ('preview' in attrs) {
            // Its first page always shows, before the visit as after: preview said nothing.
            formerSpelling('A PDF always shows its first page: drop preview', line);
            delete attrs.preview;
          }
          const { id, ...placement } = attrs;
          this._include(items, id, { ...placement, src: match[1] }, line);
        } else if (kind === 'import') {
          throw new MarkupError('File imports are resolved before parsing: load the document through markupDeck or expandImports', line);
        } else if ((kind === 'include' || kind === 'subslide') && !value.trim().startsWith('#') && (kind === 'subslide' || !readingLegacy())) {
          // A child slide written in code: [[include: ClassName ...]] (an include without # was a slide once).
          if (kind === 'subslide') formerSpelling(`"[[subslide: ${value.trim().split(/[\s,]/)[0]} …]]" is now written [[include: ${value.trim().split(/[\s,]/)[0]} …]]`, line);
          const match = /^([^\s,]+)(.*)$/s.exec(value.trim());
          if (!match) throw new MarkupError('Expected [[include: #id ...]] or [[include: ClassName ...]]', line);
          items.push(new CodeSlideSpec(match[1], parseAttributes(match[2], line, { commas: true }), line));
        } else if (['include', 'subslide', 'show', 'hide'].includes(kind)) {
          const match = /^#?([\w.-]+)(.*)$/s.exec(value);
          if (!match) throw new MarkupError('Expected a referenced #id', line);
          if (kind === 'subslide') formerSpelling(`"[[subslide: #${match[1]} …]]" is now written [[include: #${match[1]} …]]`, line);
          else if (kind !== 'include') targetWithHash(kind, value, line);
          const attrs = parseAttributes(match[2], line, { commas: true });
          if (kind === 'include' || kind === 'subslide') this._include(items, match[1], attrs, line);
          else {
            const extra = kind === 'show' ? 'enter' : 'exit';
            const takes = `${kind} directives take step=N and optionally run_time, lag and ${extra}`;
            if (Object.keys(attrs).some((key) => key !== 'step' && key !== extra && !TIMING_ATTRS.has(key))) throw new MarkupError(takes, line);
            items.push(new EventSpec(kind as 'show' | 'hide', match[1], this._directiveStep(attrs, line, takes), line, attrs));
          }
        } else if (kind === 'iframe') {
          const match = /^(\S+?),?(\s.*)?$/s.exec(value.trim());
          if (!match) throw new MarkupError('Expected [[iframe: https://... #id width=W height=H ...]]', line);
          const attrs = parseAttributes(match[2] ?? '', line, { commas: true });
          attrs.url = match[1];
          items.push(new ElementSpec(attrs.id ?? `${prefix}element-${items.length - containers + 1}`, 'iframe', [], attrs, match[1], line));
        } else if (kind === 'move_viewport') {
          // No target: where the viewport goes, by the relations elements use.
          const attrs = parseAttributes(value, line, { commas: true });
          items.push(new ActionSpec('move_viewport', '', this._directiveStep(attrs, line, 'move-viewport requires step=N'), attrs, line));
        } else if (kind === 'animate' || kind === 'move_along') {
          const match = /^#?([\w.-]+)(.*)$/s.exec(value);
          if (!match) throw new MarkupError('Expected a referenced #id', line);
          targetWithHash(kind, value, line);
          const attrs = parseAttributes(match[2], line, { commas: true });
          items.push(new ActionSpec(kind, match[1], this._directiveStep(attrs, line, `${kind} requires step=N`), attrs, line));
        } else if (kind === 'effect') {
          const match = /^([\w-]+)\s+#?([\w.-]+)(.*)$/s.exec(value);
          if (!match) throw new MarkupError('Expected [[effect: name #id, step=N ...]]', line);
          targetWithHash(`effect: ${match[1]}`, value.trim().slice(match[1].length), line);
          const attrs = parseAttributes(match[3], line, { commas: true });
          const step = this._directiveStep(attrs, line, 'effect requires step=N');
          attrs.name = match[1];
          items.push(new ActionSpec('effect', match[2], step, attrs, line));
        } else if (kind === 'transform') {
          const match = /^#?([\w.-]+)\s*->\s*#?([\w.-]+)(.*)$/s.exec(value);
          if (!match) throw new MarkupError('Expected [[transform: #from -> #to, step=N ...]]', line);
          targetWithHash('transform', value, line);
          if (!/->\s*#/.test(value)) formerSpelling(`"[[transform: … -> ${match[2]} …]]" is now written [[transform: … -> #${match[2]} …]]`, line);
          const attrs = parseAttributes(match[3].replace(/^[ ,]+/, ''), line, { commas: true });
          const step = this._directiveStep(attrs, line, 'transform requires step=N');
          attrs.to = match[2];
          items.push(new ActionSpec('transform', match[1], step, attrs, line));
        } else if (SHAPES.has(kind)) {
          // A shape needs an id only to be referenced, as any other element.
          const attrs = parseAttributes(value, line, { commas: true });
          items.push(new ElementSpec(attrs.id ?? `${prefix}element-${items.length - containers + 1}`, kind, [], attrs, '', line));
        } else {
          const end = '(?:#[\\w.-]+|\\([^()]+\\))';
          // Its #id may come before its ends too: [[line: #l (1,1) -> (1,4)]].
          const named = new RegExp(`^#([\\w.-]+)\\s+(?=${end}\\s*(?:<->|->))`).exec(value);
          const match = new RegExp(`^(${end})\\s*(<->|->)\\s*(${end})(.*)$`, 's').exec(named ? value.slice(named[0].length) : value);
          if (!match) throw new MarkupError('Expected #source -> #target or (x,y) -> (x,y)', line);
          const attrs = parseAttributes(match[4].replace(/^[ ,]+/, ''), line, { commas: true });
          if (named) {
            if ('id' in attrs) throw new MarkupError(`The ${kind} is named twice: #${named[1]} and #${attrs.id}`, line);
            attrs.id = named[1];
          }
          if ('from' in attrs || 'to' in attrs) throw new MarkupError(`Specify ${kind} endpoints before the attributes`, line);
          attrs.from = match[1];
          attrs.to = match[3];
          if (match[2] === '<->') {
            // An arrow both ways: a tip at each end, the start's as the end's unless it says otherwise.
            if (kind !== 'arrow') throw new MarkupError('A line has no tips: [[arrow: #a <-> #b]] draws one with a tip at each end', line);
            attrs.tip_start ??= attrs.tip ?? 'triangle';
          }
          items.push(new ElementSpec(attrs.id ?? `${prefix}element-${items.length - containers + 1}`, kind, [], attrs, '', line));
        }
        index += 1;
        continue;
      }
      const custom = CUSTOM_DIRECTIVE.exec(lines[index]);
      if (custom) {
        // A directive of the deck's own, drawn by a module of its directives folders when the deck is built.
        const [, name, value] = custom;
        if (name === 'snippet') formerSpelling(`"[[snippet: ${value.trim().split(/\s+/)[0]} …]]" is now written [[${value.trim().split(/\s+/)[0]}: …]], a use of a component`, line);
        const attrs = parseAttributes(value, line, { commas: true });
        items.push(new ElementSpec(attrs.id ?? `${prefix}element-${items.length - containers + 1}`, 'custom', [], attrs, name, line));
        index += 1;
        continue;
      }
      const container = CONTAINER.exec(lines[index]);
      if (container) {
        const drawing = /^(timeline|graph)(?:\s+(\{.*\}))?\s*$/.exec(container[1]);
        if (drawing) {
          const end = MarkupParser._containerEnd(lines, index, firstLine);
          const attrs = drawing[2] ? parseAttributes(drawing[2], line) : {};
          const inside = insideFence(lines, index, end);
          items.push(...(drawing[1] === 'timeline' ? this._timeline(inside, line, attrs, prefix, scope) : this._graph(inside, line, attrs, prefix, scope)));
          // The container is not numbered among the elements: what follows keeps its number.
          containers += 1;
          index = end + 1;
          continue;
        }
        const tiles = /^tiles(?:\s+(\{.*\}))?\s*$/.exec(container[1]);
        if (tiles) {
          formerSpelling('"::: tiles {cols=3 width=3.2 buff=0.5}" is now written ::: grid {columns=3 column-width=3.2 gap=0.5}: a grid holds anything, included slides among them', line);
          const end = MarkupParser._containerEnd(lines, index, firstLine);
          const held = this._body(insideFence(lines, index, end), line + 1, prefix, null, scope);
          const attrs = this._tilesAsGrid(tiles[1] ? parseAttributes(tiles[1], line) : {}, held, line);
          const laid = this._layoutContainer('grid', `${prefix}grid-${line}`, held, attrs, line);
          containers += laid.filter((item) => item instanceof LayoutSpec).length;
          items.push(...laid);
          index = end + 1;
          continue;
        }
        const align = /^align(?:\s+(\{.*\}))?\s*$/.exec(container[1]);
        if (align) {
          const end = MarkupParser._containerEnd(lines, index, firstLine);
          items.push(...this._align(insideFence(lines, index, end), align[1] ? parseAttributes(align[1], line) : {}, line, prefix, scope));
          index = end + 1;
          continue;
        }
        const layout = /^(grid|stack|columns|column|multicol)(?:\s+(\{.*\}))?\s*$/.exec(container[1]);
        if (layout) {
          const kind = layout[1];
          if (kind === 'column' && within !== 'columns') throw new MarkupError('A ::: column goes directly inside a ::: columns', line);
          const end = MarkupParser._containerEnd(lines, index, firstLine);
          const attrs = layout[2] ? parseAttributes(layout[2], line) : {};
          // A container without an id is named by its kind and line, as a graph is: what is numbered
          // element-N after it keeps its number.
          const identifier = attrs.id ?? `${prefix}${kind}-${line}`;
          const held = this._body(insideFence(lines, index, end), line + 1, `${prefix}${kind}-${line}.`, kind, scope);
          const laid = this._layoutContainer(kind, identifier, held, attrs, line);
          containers += laid.filter((item) => item instanceof LayoutSpec).length;
          items.push(...laid);
          index = end + 1;
          continue;
        }
        // `::: group {…}` and `::: element {…}`, as every other container is written.
        const former = /^\{\s*\.(element|group)(?=[\s}])\s*(.*?)\s*\}\s*$/.exec(container[1]);
        if (former) {
          const now = `::: ${former[1]}${former[2] ? ` {${former[2]}}` : ''}`;
          throw new MarkupError(`::: {.${former[1]} …} is now written ::: ${former[1]} {…}, like every other container: ${now}`, line);
        }
        const named = /^(group|element)(?:\s+(\{.*\}))?\s*$/.exec(container[1]);
        const kind = named?.[1];
        if (!named || !kind) throw new MarkupError('Only ::: group, ::: element, ::: align, ::: grid, ::: stack, ::: columns, ::: multicol, ::: timeline and ::: graph containers are supported inside slides', line);
        const attrs = named[2] ? parseAttributes(named[2], line) : {};
        const end = MarkupParser._containerEnd(lines, index, firstLine);
        if (kind === 'group') {
          const identifier = attrs.id ?? `${prefix}element-${items.length - containers + 1}`;
          const nested = this._body(insideFence(lines, index, end), line + 1, `${identifier}.`);
          // A graph or a timeline of the group is named under the group's id (#group.name on the
          // slide); inside the group, #name names it, as it names a text of the group.
          const drawings = new Map<string, string>();
          for (const item of nested) {
            if (item instanceof LayoutSpec && (item.kind === 'graph' || item.kind === 'timeline') && item.id.startsWith(`${identifier}.`)) drawings.set(item.id.slice(identifier.length + 1), item.id);
          }
          if (drawings.size) for (const item of nested) rewriteReferences(item, (name) => drawings.get(name));
          const coded = nested.find((item): item is CodeSlideSpec => item instanceof CodeSlideSpec);
          if (coded) throw new MarkupError(`[[include: ${coded.className}]] places a slide written in code, which stands at its slide's top level, not in a group`, coded.line);
          items.push(new GroupSpec(identifier, nested, attrs, line));
          index = end + 1;
          continue;
        }
        const nested = this._body(insideFence(lines, index, end), line + 1, prefix, null, scope);
        if (nested.length !== 1 || !(nested[0] instanceof ElementSpec)) {
          throw new MarkupError('An element container (::: element) must contain exactly one text/image/math/code block', line);
        }
        const element = nested[0];
        // A wrapper for what cannot end in {…}: a table. Anything else takes its attributes itself.
        if (!(element instanceof TableSpec)) {
          const how = element.kind === 'math' ? 'a formula takes them after its closing $$: $$ … $$ {…}'
            : element.kind === 'code' ? 'a listing takes them on its opening fence: ```lang {…}'
            : element.kind === 'image' ? 'an image takes them after it: ![…](…){…}'
            : 'a block takes them at its end, after a space: … {…}';
          formerSpelling(`"::: element" around anything but a table is no longer written: ${how}`, line);
        }
        const merged = { ...element.attributes, ...attrs };
        const identifier = merged.id ?? `${prefix}element-${items.length - containers + 1}`;
        items.push(element instanceof TableSpec
          ? Object.assign(new TableSpec(identifier, element.rows, element.aligns, merged, line), { cells: element.cells })
          : new ElementSpec(identifier, element.kind, element.spans, merged, element.source, line, element.level, element.list));
        index = end + 1;
        continue;
      }
      if (lines[index].trim().startsWith('$$')) {
        // The formula's attributes follow its closing $$: `$$ x^2 $$ {#id x=1}`, or on the closing line.
        const openingMath = lines[index].trim().slice(2);
        const closing = /^(.*)\$\$\s*(\{[^{}]*\})?\s*$/s;
        let latex: string;
        let written = '';
        const single = closing.exec(openingMath);
        if (single) {
          [latex, written] = [single[1], single[2] ?? ''];
          index += 1;
        } else {
          const parts = [openingMath];
          index += 1;
          while (index < lines.length && !/^\$\$\s*(\{[^{}]*\})?$/.test(lines[index].trim())) {
            parts.push(lines[index]);
            index += 1;
          }
          if (index === lines.length) throw new MarkupError('Unclosed display math delimiter', line);
          written = lines[index].trim().slice(2).trim();
          latex = parts.join('\n').trim();
          index += 1;
        }
        if (!latex.trim()) throw new MarkupError('Display math must not be empty', line);
        const mathAttrs = written ? parseAttributes(written, line) : {};
        items.push(new ElementSpec(mathAttrs.id ?? `${prefix}element-${items.length - containers + 1}`, 'math', [], mathAttrs, latex, line));
        continue;
      }
      const start = index;
      let fence: string | null = null;
      while (index < lines.length) {
        const text = lines[index].trim();
        const code = /^(`{3,}|~{3,})/.exec(text);
        if (code) {
          if (fence === null) fence = code[1];
          else if (code[1][0] === fence[0] && code[1].length >= fence.length) fence = null;
          index += 1;
          continue;
        }
        // Display math indented under a list item after a blank line continues the item, down to
        // its closing `$$` when it spans lines.
        const itemMath = text.startsWith('$$') && LIST_START.test(lines[start]) && /^\s+\$\$/.test(lines[index]) && !lines[index - 1].trim();
        if (fence === null && itemMath) {
          if (!/^\$\$.*\$\$\s*(?:\{[^{}]*\})?$/.test(text)) {
            const opening = index;
            index += 1;
            while (index < lines.length && !/^\$\$\s*(?:\{[^{}]*\})?$/.test(lines[index].trim())) index += 1;
            if (index === lines.length) throw new MarkupError('Unclosed display math delimiter', firstLine + opening);
          }
          index += 1;
          continue;
        }
        if (fence === null && (CONTAINER.test(text) || text.startsWith('[[') || text.startsWith('$$'))) break;
        if (fence === null && !text) {
          // Blank lines end a block, except inside a list: further items and indented continuation
          // lines belong to the same list, so its nesting survives (each item is still one element).
          if (!LIST_START.test(lines[start])) break;
          let next = index + 1;
          while (next < lines.length && !lines[next].trim()) next += 1;
          if (next >= lines.length || !(LIST_START.test(lines[next]) || /^\s+\S/.test(lines[next]))) break;
          index = next;
          continue;
        }
        index += 1;
      }
      if (index === start) throw new MarkupError('Unknown or malformed directive', line);
      items.push(...this._blocks(lines.slice(start, index).join('\n'), line, items.length - containers, prefix));
    }
    return items;
  }

  private _blocks(source: string, line: number, offset: number, prefix = ''): ElementSpec[] {
    const result: ElementSpec[] = [];
    const tokens = this.blockMarkdown.parse(source, {});
    let level = 0;
    // Open lists, innermost last; the marker of the current item is given to its first block only.
    const lists: Array<{ ordered: boolean; delimiter: string }> = [];
    let marker = '';
    let tight = false;
    const listItem = (): ListItem | null => {
      if (!lists.length) return null;
      const item = { depth: lists.length - 1, marker, tight };
      marker = '';
      return item;
    };
    for (let index = 0; index < tokens.length; index += 1) {
      const token = tokens[index];
      // markdown-it hides the paragraphs of a tight list, one written without blank lines between its items.
      if (token.type === 'paragraph_open') tight = Boolean(token.hidden);
      const tokenLine = line + (token.map ? token.map[0] : 0);
      if (token.type === 'table_open') {
        // A pipe table: header row first, alignments from the delimiter row.
        const rows: InlineSpan[][][] = [];
        const aligns: CellAlignment[] = [];
        const cells: Array<Array<Attributes | null>> = [];
        let row: InlineSpan[][] | null = null;
        let rowCells: Array<Attributes | null> = [];
        let cellLine = tokenLine;
        while (index + 1 < tokens.length && tokens[index + 1].type !== 'table_close') {
          index += 1;
          const inner = tokens[index];
          if (inner.type === 'tr_open') {
            row = [];
            rowCells = [];
          } else if (inner.type === 'tr_close' && row) {
            rows.push(row);
            cells.push(rowCells);
          }
          else if (inner.type === 'th_open' || inner.type === 'td_open') {
            cellLine = line + (inner.map ? inner.map[0] : 0);
            if (inner.type === 'th_open') {
              const style = inner.attrGet('style') ?? '';
              aligns.push(style.includes('center') ? 'center' : style.includes('right') ? 'right' : 'left');
            }
          } else if (inner.type === 'inline' && row) {
            // Braces at the end of a cell, not right after a ], are the cell's: its fill and its text color.
            let content = inner.content;
            let own: Attributes | null = null;
            const tail = /(^|[^\]])\s*(\{[^{}]*=[^{}]*\})\s*$/.exec(content);
            if (tail) {
              own = parseAttributes(tail[2], cellLine);
              const unknown = Object.keys(own).filter((key) => !CELL_ATTRS.has(key));
              if (unknown.length) throw new MarkupError(`A cell takes fill-color, fill-opacity and color, not ${unknown.map(shownName).join(', ')}`, cellLine);
              content = content.slice(0, tail.index + tail[1].length).trimEnd();
            }
            const children = this.markdown.parseInline(content, { line: cellLine })[0]?.children ?? [];
            try {
              const pieces = spans(children).filter((s) => s.content !== '');
              if (own?.color) for (const piece of pieces) piece.color ??= own.color;
              row.push(pieces);
            } catch (error) {
              throw new MarkupError(String((error as Error).message).replace(/^Line \d+: /, ''), cellLine);
            }
            rowCells.push(own);
          }
        }
        index += 1;
        const table = new TableSpec(`${prefix}element-${offset + result.length + 1}`, rows, aligns, {}, tokenLine, listItem());
        if (cells.some((cellsOfRow) => cellsOfRow.some((own) => own !== null))) table.cells = cells;
        result.push(table);
        continue;
      }
      if (token.type === 'heading_open') level = Number(token.tag.slice(1));
      else if (token.type === 'heading_close') level = 0;
      else if (token.type === 'bullet_list_open' || token.type === 'ordered_list_open') {
        lists.push({ ordered: token.type === 'ordered_list_open', delimiter: token.markup });
      } else if (token.type === 'bullet_list_close' || token.type === 'ordered_list_close') lists.pop();
      else if (token.type === 'list_item_open') {
        const list = lists[lists.length - 1];
        marker = list.ordered ? `${token.info}${list.delimiter}` : BULLETS[(lists.length - 1) % BULLETS.length];
      } else if (token.type === 'fence' || token.type === 'code_block') {
        const info = (token.info ?? '').trim();
        const match = /^([^\s{}]*)\s*(\{.*\})?\s*$/s.exec(info);
        if (!match) throw new MarkupError('A code fence takes a language name followed by optional {attributes}', tokenLine);
        const attrs = match[2] ? parseAttributes(match[2], tokenLine) : {};
        if (match[1]) {
          if ('lang' in attrs) throw new MarkupError('Name the language once, before the attributes', tokenLine);
          attrs.lang = match[1];
        }
        const identifier = attrs.id ?? `${prefix}element-${offset + result.length + 1}`;
        if (attrs.lang === 'chart') {
          // A chart fence holds the data; its info string holds the options.
          delete attrs.lang;
          result.push(new ElementSpec(identifier, 'chart', [], attrs, token.content.replace(/\s+$/, ''), tokenLine, 0, listItem()));
        } else result.push(new ElementSpec(identifier, 'code', [], attrs, token.content.replace(/\s+$/, ''), tokenLine, 0, listItem()));
      } else if (token.type === 'inline') {
        // Images on lines of their own, one after the other with no blank line between them, are one
        // image each, as the lines of a timeline or a graph are.
        const lines = token.content.split('\n');
        if (lines.length > 1 && lines.every((text) => LONE_IMAGE.test(text))) {
          lines.forEach((text, k) => {
            const [content, attrs] = MarkupParser._blockAttributes(text, tokenLine + k);
            const source = /\]\(\s*<?([^)\s>]*)>?(?:\s+"[^"]*")?\s*\)/.exec(content)?.[1] ?? '';
            result.push(new ElementSpec(attrs.id ?? `${prefix}element-${offset + result.length + 1}`, 'image', [], attrs, source, tokenLine + k, 0, listItem()));
          });
          continue;
        }
        const [content, attrs] = MarkupParser._blockAttributes(token.content, tokenLine);
        const identifier = attrs.id ?? `${prefix}element-${offset + result.length + 1}`;
        // Display math that continues a list item, a paragraph of its own indented under it.
        const display = lists.length && !marker ? /^\$\$([\s\S]*)\$\$$/.exec(content.trim()) : null;
        if (display) {
          if (!display[1].trim()) throw new MarkupError('Display math must not be empty', tokenLine);
          result.push(new ElementSpec(identifier, 'math', [], attrs, display[1].trim(), tokenLine, 0, listItem()));
          continue;
        }
        const inline = this.markdown.parseInline(content, { line: tokenLine })[0]?.children ?? [];
        if (inline.length === 1 && inline[0].type === 'image') {
          result.push(new ElementSpec(identifier, 'image', [], attrs, inline[0].attrGet('src') ?? '', tokenLine, 0, listItem()));
        } else {
          let items: InlineSpan[];
          try {
            items = spans(inline);
          } catch (error) {
            throw new MarkupError(String((error as Error).message).replace(/^Line \d+: /, ''), tokenLine);
          }
          result.push(new ElementSpec(identifier, 'text', items, attrs, '', tokenLine, level, listItem()));
        }
      }
    }
    return result;
  }

  private static _blockAttributes(content: string, line: number): [string, Attributes] {
    const match = /\{([^{}\n]*)\}\s*$/.exec(content);
    const references = [...POSITION_REFERENCES];
    if (!match || !(/(?:#|\.|[\w_]+=)/.test(match[1]) || references.some((key) => new RegExp(`(?:^|\\s)${key}:`).test(match[1])))) {
      return [content, {}];
    }
    const before = content.slice(0, match.index);
    let body = before.replace(/\s+$/, '');
    // Braces right after a ] belong to the span it closes; anywhere else at the end, to the block.
    // A span that is the whole block is the block, its attributes the block's; a span inside text is
    // inline, and takes inline attributes only (coloredSpan says so).
    const attached = before.endsWith(']');
    const whole = attached && body.startsWith('[') && bracketEnd(body) === body.length - 1;
    const attrs = parseAttributes(match[0], line);
    const inline = Object.keys(attrs).every((key) => key === 'color' || key === 'underline');
    if (attached && inline) return [content, {}];
    if (attached && !whole && !readingLegacy()) return [content, {}];
    if (whole) body = body.slice(1, -1);
    return [body, attrs];
  }
}

const RESERVED_LAST = 'LAST is reserved: #LAST names the element written just before';

/** A reference to what opens a popup, in a popup's placement. */
const HOVERED = /#HOVERED\b/;

/** An action names its target as every reference does, by #id: without the # it is a former spelling. */
function targetWithHash(kind: string, value: string, line: number): void {
  const target = value.trim().split(/[\s,]/)[0];
  if (target && !target.startsWith('#')) formerSpelling(`"[[${kind.replace('_', '-')}: ${target} …]]" is now written [[${kind.replace('_', '-')}: #${target} …]]`, line);
}

/** The flags that say how the camera leaves a child for its parent: they go on the include or subslide that places it. */
const RETURN_FLAGS = new Set(['skip_return', 'force_return']);

/** The error for an element or a slide named as one of the slide's edges. */
const reservedEdge = (id: string) => `${id} is reserved: #${id} names the slide's ${slidePart(id)}`;

/** The attributes whose values name elements as `#id`: relative constraints, `at=` and the ends of an arrow or a line. */
const NAMING_KEYS = [...POSITION_REFERENCES, 'at', 'from', 'to'];

/**
 * Put the id of the element written just before, `last`, for `#LAST` in what an item names: its
 * relative constraints, its `at=`, the ends of an arrow or a line and an attachment's targets,
 * `.text` and anchors after it kept (`#LAST.text`, `at=#LAST.bottom-left`).
 */
function resolveLast(item: ElementSpec | IncludeSpec | CodeSlideSpec, last: string | null, where: string): void {
  const attrs = item.attributes;
  const missing = () => new MarkupError(`#LAST names the element written just before, and none comes before this one ${where}`, item.line);
  for (const key of NAMING_KEYS) {
    const value = attrs[key];
    if (value === undefined || !/#LAST(?![\w-])/.test(value)) continue;
    if (last === null) throw missing();
    attrs[key] = value.replace(/#LAST(?![\w-])/g, `#${last}`);
  }
  if (item instanceof ElementSpec && ATTACHMENTS.has(item.kind) && attrs.target) {
    const targets = attrs.target.split(/\s+/);
    if (!targets.some((target) => /^LAST(?![\w-])/.test(target))) return;
    if (last === null) throw missing();
    attrs.target = targets.map((target) => target.replace(/^LAST(?![\w-])/, last)).join(' ');
  }
}

/**
 * Rewrite the elements an item names (`#name` in its relative constraints, its `at=`, the ends of
 * an arrow or a line, an attachment's targets, a directive's target) by `lookup`, which gives the
 * id a name stands for, or undefined to leave it; `.text` and anchors after a name are kept.
 */
function rewriteReferences(item: SlideItem, lookup: (name: string) => string | undefined): void {
  const swap = (value: string) => value.replace(/#([A-Za-z_][\w-]*)/g, (whole, name: string) => {
    const id = lookup(name);
    return id === undefined ? whole : `#${id}`;
  });
  const bare = (value: string) => value.split(/\s+/).map((name) => lookup(name) ?? name).join(' ');
  if (item instanceof ElementSpec || item instanceof IncludeSpec || item instanceof CodeSlideSpec) {
    const attrs = item.attributes;
    for (const key of NAMING_KEYS) if (attrs[key] !== undefined) attrs[key] = swap(attrs[key]);
    if (item instanceof ElementSpec && ATTACHMENTS.has(item.kind) && attrs.target) attrs.target = bare(attrs.target);
    if (item instanceof GroupSpec) for (const member of item.items) rewriteReferences(member, lookup);
  } else if (item instanceof EventSpec || item instanceof ActionSpec) {
    (item as { target: string }).target = bare(item.target);
    if (item instanceof ActionSpec) {
      if (item.action === 'move_viewport') {
        for (const key of NAMING_KEYS) if (item.attributes[key] !== undefined) item.attributes[key] = swap(item.attributes[key]);
        return;
      }
      if (item.attributes.to) item.attributes.to = bare(item.attributes.to);
      if (item.attributes.path) item.attributes.path = swap(item.attributes.path);
      if (item.attributes.at) item.attributes.at = swap(item.attributes.at);
    }
  }
}

/** What the `slide` style sets on every slide; anything else it holds does not fit a slide. */
const SLIDE_STYLE = new Set(['width', 'height', 'flow_top', 'flow_left', 'transition', 'preview', 'debug', 'letterbox']);

/** Names as a sentence lists them: `x`, `x and buff`, `x, y and below`. */
const listed = (names: readonly string[]): string => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]);

/** Validate a component tree and compile fragment state into animation steps. */
export class ASTTransformer {
  /** `steps`: how the slides number their steps (`layout.steps`), settled while validating. */
  constructor(private readonly options: { steps?: StepMode } = {}) {}

  validate(document: MarkupDocument): MarkupDocument {
    const slides = new Map<string, SlideSpec>();
    const parents = new Map<string, string>();
    for (const slide of document.slides) {
      const problem = idProblem(slide.id);
      if (problem) throw new MarkupError(`#${slide.id} cannot be the ID of a slide: ${problem}`, slide.line);
      const twin = slides.get(slide.id);
      if (twin) throw new MarkupError(`Slide ID #${slide.id} is already in use on line ${twin.line}`, slide.line);
      if (slide.id === 'LAST') throw new MarkupError(RESERVED_LAST, slide.line);
      if (SLIDE_EDGES.has(slide.id)) throw new MarkupError(reservedEdge(slide.id), slide.line);
      slides.set(slide.id, slide);
      if (!slide.placeholder) ASTTransformer._slideStyle(slide.attributes, document.styles, slide.line);
      // How the camera leaves a child for its parent is the include's to say, where the parent places it.
      for (const flag of RETURN_FLAGS) {
        if (flag in slide.attributes) throw new MarkupError(`${shownName(flag)} goes on the include that places this slide, as in [[include: #${slide.id} ${shownName(flag)}]], not on the slide itself`, slide.line);
      }
      this._checkAttrs(slide.attributes, new Set(['id', 'title', 'width', 'height', 'flow_top', 'flow_left', 'only_this', 'start_here', 'transition', 'preview', 'debug', 'letterbox', ...(slide.placeholder ? ['src'] : [])]), slide.line);
      ASTTransformer._checkFlags(slide.attributes, slide.line);
      ASTTransformer._checkTransition(slide.attributes, slide.line);
    }
    const styles = document.styles;
    for (const slide of document.slides) {
      const elements = new Map<string, ElementSpec>();
      const scopeOf = new Map<string, string>();
      // The group each include stands in ('' on the slide itself), by the slide it shows.
      const includeScope = new Map<string, string>();
      // What a group passes down to its members that do not set their own: the text's size, face,
      // color and line height, a member taking those it has (a shape no font, an arrow no line height).
      ASTTransformer._tileNames(slide);
      ASTTransformer._resolveNames(slide);
      ASTTransformer._popups(slide);
      // One numbering of steps per slide: the members of a group count on, from the group's step.
      const visit = (items: SlideItem[], scope: string, inherited: Attributes = {}, start = 0): number => {
        // The element written last in this scope, which `#LAST` names: arrows, lines and
        // attachments, which nothing can reference, and subslides are passed over.
        let last: string | null = null;
        // The step of the item before, which the next one counts from (sequential steps).
        let previous = start;
        // The item written before, which an include without a position goes right of when it is an include.
        let before: SlideItem | null = null;
        const where = scope ? 'in its group' : 'on its slide';
        // A layout container is written after what it holds: its #LAST is what comes before all of it.
        const opens = new Map<SlideItem, LayoutSpec[]>();
        for (const item of items) {
          if (!(item instanceof LayoutSpec)) continue;
          const contents = new Set(item.contents());
          const first = items.find((other) => contents.has(other));
          if (first) opens.set(first, [...(opens.get(first) ?? []), item]);
        }
        const lastBefore = new Map<LayoutSpec, string | null>();
        // What a layout container passes down, as a group does (the text's size, face, color and
        // line height), to what it holds that takes it and sets none: the innermost container's first.
        const fromLayouts = new Map<SlideItem, Attributes>();
        const layouts = items.filter((item): item is LayoutSpec => item instanceof LayoutSpec);
        layouts.sort((a, b) => b.contents().length - a.contents().length);
        for (const layout of layouts) {
          applyStyles(layout, styles);
          const passed: Attributes = { ...(fromLayouts.get(layout) ?? {}) };
          for (const key of INHERITED_ATTRS) if (key in layout.attributes) passed[key] = layout.attributes[key];
          if (!Object.keys(passed).length) continue;
          for (const member of layout.contents()) fromLayouts.set(member, { ...(fromLayouts.get(member) ?? {}), ...passed });
        }
        for (const item of items) {
          for (const spec of opens.get(item) ?? []) lastBefore.set(spec, last);
          if (item instanceof ElementSpec) {
            applyStyles(item, styles);
            if (item.id === 'LAST') throw new MarkupError(RESERVED_LAST, item.line);
            if (SLIDE_EDGES.has(item.id)) throw new MarkupError(reservedEdge(item.id), item.line);
            resolveLast(item, item instanceof LayoutSpec && lastBefore.has(item) ? (lastBefore.get(item) as string | null) : last, where);
            ASTTransformer._fit(item);
            // A node of a graph is as large as its style says, or of a default size.
            if (item.part === 'node') {
              const sizes: Record<string, Attributes> = { circle: { radius: '0.3' }, rectangle: { width: '0.6', height: '0.6' }, ellipse: { width: '0.8', height: '0.5' } };
              for (const [key, value] of Object.entries(sizes[item.kind] ?? {})) if (!(key in item.attributes)) item.attributes[key] = value;
            }
            // A verdict hangs under its tile, unless its style places it.
            if (item.verdictOf !== null && !Object.keys(item.attributes).some((key) => key === 'x' || key === 'y' || key === 'at' || POSITION_REFERENCES.has(key))) {
              item.attributes.below = `#${item.verdictOf}`;
            }
            const prior = previous;
            previous = this._sequence(item, previous);
            const problem = idProblem(item.id);
            if (problem) throw new MarkupError(`#${item.id} cannot be an ID: ${problem}`, item.line);
            const twin = elements.get(item.id);
            if (twin) throw new MarkupError(`Element ID #${item.id} is already in use on line ${twin.line} of slide #${slide.id}`, item.line);
            const takes = ASTTransformer.allowedAttributes(item);
            const handed = { ...inherited, ...(fromLayouts.get(item) ?? {}) };
            for (const [key, value] of Object.entries(handed)) {
              if (!(key in item.attributes) && (takes === null || takes.has(key))) item.attributes[key] = value;
            }
            this._checkElement(item, scope);
            elements.set(item.id, item);
            scopeOf.set(item.id, scope);
            if (item instanceof GroupSpec) {
              const passed: Attributes = { ...handed };
              for (const key of INHERITED_ATTRS) if (key in item.attributes) passed[key] = item.attributes[key];
              // Its members count from its own step (one before the slide's visit counts as none);
              // the items after it go on from the last of theirs, when they went further.
              const own = item.attributes.step === undefined ? 0 : Number(item.attributes.step);
              const last = visit(item.items, item.id, passed, own);
              if (last > own) previous = last;
              else if (item.attributes.step === '-1') previous = prior;
            }
            // #LAST names what was written: a verdict is part of its include. A row of tiles passes
            // over what does not flow (pictures, drawings, parts of blocks, anything placed by a point
            // or against another element, a label over a group of tiles): a block that flows ends it.
            if (!CONNECTIONS.has(item.kind) && !ATTACHMENTS.has(item.kind) && item.verdictOf === null && !item.popup) {
              last = item.id;
              const placed = Object.keys(item.attributes).some((key) => key === 'x' || key === 'y' || key === 'at' || POSITION_REFERENCES.has(key));
              if (!placed && item.part === null) before = item;
            }
          } else if (item instanceof IncludeSpec || item instanceof CodeSlideSpec) {
            // The slide style reaches a code-authored child as well, which has no definition here to take it.
            if (item instanceof CodeSlideSpec && styles.slide?.debug === 'true') item.debug = true;
            if (item instanceof CodeSlideSpec && slides.has(item.className)) {
              throw new MarkupError(`[[include: ${item.className}]] names a class written in code: to include the slide ${item.className}, write [[include: #${item.className}]]`, item.line);
            }
            if (item instanceof IncludeSpec) includeScope.set(item.target, scope);
            if (item instanceof CodeSlideSpec && item.tileName) includeScope.set(item.tileName, scope);
            applyStyles(item, styles);
            resolveLast(item, last, where);
            ASTTransformer._fit(item);
            // A child's view stood by its center once: read so, to migrate, where it gives a position of its own.
            if (writtenBefore(MEANING_CHANGES.includeCorner)) ASTTransformer._formerCenter(item.attributes, item.line);
            if (item instanceof IncludeSpec && before instanceof IncludeSpec && !LAYOUT_HOLDER.has(item)) ASTTransformer._row(item, before);
            before = item;
            previous = this._sequence(item, previous);
            this._checkChild(item, slide, slides, parents);
            // An include is referenced by the id of the slide it includes.
            if (item instanceof IncludeSpec) last = item.target;
          } else {
            // An include was animated by its center once: read so, to migrate, where the animation places it.
            if (writtenBefore(MEANING_CHANGES.includeCorner) && item instanceof ActionSpec && item.action === 'animate' && slide.items.some((other) => other instanceof IncludeSpec && other.target === item.target)) {
              ASTTransformer._formerCenter(item.attributes, item.line);
            }
            previous = this._sequence(item, previous);
          }
        }
        return previous;
      };
      visit(slide.items, '');
      ASTTransformer._hoistDirectives(slide);
      ASTTransformer._checkNestedIncludes(slide);
      // What a reference may name: the elements, and the align blocks by their ids, which stand
      // where their rows are (their first row, to check where a reference to one may stand).
      const named = new Map(elements);
      for (const [id, rows] of alignBlocks(slide.items)) {
        if (id === 'LAST') throw new MarkupError(RESERVED_LAST, ALIGN_BLOCK.get(rows[0])?.line ?? slide.line);
        if (SLIDE_EDGES.has(id)) throw new MarkupError(reservedEdge(id), ALIGN_BLOCK.get(rows[0])?.line ?? slide.line);
        if (elements.has(id)) throw new MarkupError(`The align block on slide #${slide.id} uses the same ID #${id} as the element on line ${(elements.get(id) as ElementSpec).line}`, ALIGN_BLOCK.get(rows[0])?.line ?? slide.line);
        named.set(id, rows[0]);
      }
      const scopeCheck = (ownerScope: string, target: ElementSpec, what: string, line: number): void => {
        const refused = outside(scopeOf, elements, scopeOf.get(target.id) as string, ownerScope);
        if (refused) throw new MarkupError(`${what} #${target.id} ${refused}`, line);
      };
      for (const item of elements.values()) {
        const scope = scopeOf.get(item.id) as string;
        if (ATTACHMENTS.has(item.kind)) {
          const targets = attachmentTargets(item);
          if (!targets.length) throw new MarkupError(`A ${item.kind} needs at least one target`, item.line);
          for (const id of targets) {
            const target = named.get(id);
            if (!target) throw new MarkupError(`Unknown ${item.kind} target #${id} in ${slide.id}`, item.line);
            // A brace may run along a line or an arrow too (an interval on a timeline, say).
            if ((CONNECTIONS.has(target.kind) && item.kind !== 'brace') || ATTACHMENTS.has(target.kind)) {
              throw new MarkupError(item.kind === 'brace'
                ? 'A brace must attach to text, image, math, code, a shape, an icon, a group, a line or an arrow'
                : `A ${item.kind} must attach to text, image, math, code, a shape, an icon or a group`, item.line);
            }
            scopeCheck(scope, target, `The ${item.kind} target`, item.line);
          }
          if ('label' in item.attributes) {
            for (const s of new MarkupParser().parseInlineSpans(item.attributes.label, item.line)) {
              if (s.color) ASTTransformer._checkColor(s.color, item.line);
            }
          }
          continue;
        }
        if (!CONNECTIONS.has(item.kind)) continue;
        if (!('from' in item.attributes) || !('to' in item.attributes)) throw new MarkupError(`${item.kind} requires both endpoints`, item.line);
        for (const key of ['from', 'to']) {
          const end = connectionEnd(item.attributes[key], item.line);
          if (Array.isArray(end)) continue;
          const target = named.get(end.id);
          if (!target) throw new MarkupError(`Unknown ${item.kind} endpoint #${end.id} in ${slide.id}`, item.line);
          if (CONNECTIONS.has(target.kind) || ATTACHMENTS.has(target.kind)) {
            throw new MarkupError('Arrow/line endpoints must reference text, image, math, code, shapes, icons or groups', item.line);
          }
          if (end.anchor) ASTTransformer._checkAnchorFor(target, end.anchor, item.line);
          scopeCheck(scope, target, 'The endpoint', item.line);
        }
        if ('label' in item.attributes) {
          for (const s of new MarkupParser().parseInlineSpans(item.attributes.label, item.line)) {
            if (s.color) ASTTransformer._checkColor(s.color, item.line);
          }
        }
      }
      const includes = new Set(placedChildren(slide.items).flatMap(([, item]) => (item instanceof IncludeSpec ? [item.target] : [])));
      for (const item of slide.items) {
        if (item instanceof ActionSpec && !elements.has(item.target) && named.has(item.target)) {
          throw new MarkupError(`#${item.target} is a ::: align block: it shows and hides as a whole, and things are placed against it, but its rows ${item.action === 'animate' ? 'move' : 'change'} one by one (name them), or put the block in a ::: group and ${item.action} the group`, item.line);
        }
        const aimed = item instanceof EventSpec || item instanceof ActionSpec ? elements.get(item.target) : undefined;
        if (aimed instanceof LayoutSpec) {
          throw new MarkupError(`#${aimed.id} is a ::: ${aimed.kind} layout. Target an element inside it or set step or hide on the layout to affect all its contents`, item.line);
        }
        if (item instanceof EventSpec && elements.has(item.target)) {
          const target = elements.get(item.target) as ElementSpec;
          if (target.attributes.focus_only === 'true') throw new MarkupError('focus-only elements cannot have visibility events', item.line);
          const style = item.attributes.enter ?? item.attributes.exit;
          // A style that is not built in is an effect of the deck's own, found in its effects folders when the deck is built.
          if (style !== undefined && !(item.action === 'show' ? ENTER_STYLES : EXIT_STYLES).has(style) && !LIBRARY_NAME.test(style)) {
            throw new MarkupError(`Unknown ${item.action === 'show' ? 'enter' : 'exit'} style ${JSON.stringify(style)}`, item.line);
          }
        }
        if (item instanceof ActionSpec) this._checkAction(item, elements, scopeOf, includes);
      }
      for (const item of elements.values()) {
        for (const [key, styles] of [['enter', ENTER_STYLES], ['exit', EXIT_STYLES]] as const) {
          if (key in item.attributes && !styles.has(item.attributes[key]) && !LIBRARY_NAME.test(item.attributes[key])) {
            throw new MarkupError(`Unknown ${key} style ${JSON.stringify(item.attributes[key])}`, item.line);
          }
        }
      }
      const positionable = (item: ElementSpec) => !CONNECTIONS.has(item.kind) && !ATTACHMENTS.has(item.kind);
      // An include is a positioning reference by the id of the slide it includes, in its scope.
      // A child written in code is one by the name of its tile, when it has one.
      const framed = new Map<string, IncludeSpec | CodeSlideSpec>(placedChildren(slide.items).flatMap(([, item]): Array<[string, IncludeSpec | CodeSlideSpec]> => (item instanceof IncludeSpec ? [[item.target, item]] : item instanceof CodeSlideSpec && item.tileName ? [[item.tileName, item]] : [])));
      for (const item of elements.values()) {
        if (positionable(item)) ASTTransformer._checkPositioning(item, named, scopeOf, scopeOf.get(item.id) as string, framed, includeScope);
      }
      for (const [, item] of placedChildren(slide.items)) {
        ASTTransformer._checkPositioning(item, named, scopeOf, item instanceof IncludeSpec ? includeScope.get(item.target) ?? '' : '', framed, includeScope);
      }
      const scopes = new Set([...scopeOf.values(), '']);
      for (const scope of scopes) {
        const members = new Map<string, ElementSpec | IncludeSpec | CodeSlideSpec>([...elements].filter(([id, item]) => positionable(item) && scopeOf.get(id) === scope));
        for (const [id, item] of framed) if ((includeScope.get(id) ?? '') === scope && !members.has(id)) members.set(id, item);
        // A member of a group inside this scope stands for the group of this scope that holds it.
        positionOrder(members, (id) => {
          let current = id;
          while (scopeOf.has(current) && scopeOf.get(current) !== scope && scopeOf.get(current) !== '') current = scopeOf.get(current) as string;
          return current;
        });
      }
      ASTTransformer._verdictSteps(slide);
      ASTTransformer._spreadEdges([...elements.values()]);
      this.plan(slide);
    }
    const complete = new Set<string>();
    for (const identifier of slides.keys()) {
      let current = identifier;
      const path = new Set<string>();
      while (!complete.has(current) && parents.has(current)) {
        if (path.has(current)) throw new MarkupError(`Slide reference cycle involving #${current}`);
        path.add(current);
        current = parents.get(current) as string;
      }
      for (const id of path) complete.add(id);
      complete.add(current);
    }
    // The slides nothing includes, in document order: the root of a tree, or the pages of a flat document.
    const roots = [...slides.keys()].filter((id) => !parents.has(id));
    if (!roots.length) throw new MarkupError('Slides must form a tree or a sequence: at least one slide must be included by no other');
    const root = roots[0];
    // A document validated before carries its roots already; its `root` is then the first page, not a request.
    const requested = document.roots.length > 1 ? '' : document.root;
    if (requested && (roots.length !== 1 || requested !== root)) {
      throw new MarkupError(roots.length === 1 ? `Requested root #${requested} is not the tree root #${root}` : `Requested root #${requested}, but the document is a sequence of ${roots.length} top-level slides`);
    }
    const starts = new Map([...slides].map(([id, slide]) => [id, (slide.attributes.start_here ?? 'false') === 'true']));
    let importedStarts = 0;
    for (const slide of document.slides) {
      for (const item of slide.items) {
        if (item instanceof IncludeSpec && 'start_here' in item.attributes) starts.set(item.target, item.attributes.start_here === 'true');
        else if (item instanceof CodeSlideSpec && item.attributes.start_here === 'true') importedStarts += 1;
      }
    }
    if ([...starts.values()].filter(Boolean).length + importedStarts > 1) throw new MarkupError('start-here may be true on at most one slide');
    ASTTransformer._checkSlideLinks(document.slides, slides);
    return new MarkupDocument([...slides.values()], root, document.basePath, {}, roots);
  }

  /**
   * Settle the step of an item of a slide from `previous`, the step of the item before it (0 at
   * the top of the slide), and return the step the item after it counts from. With sequential
   * steps, an element or a directive without `step` takes `previous`, `step=+` is the click after
   * it, and an include without a step is visited at that click; `hide=+` is the click after the
   * element's own step. Captions (`step=-1`) and static elements (`focus-only`) without a step are
   * left out of the count. Without sequential steps, `+` has nothing to count from.
   */
  private _sequence(item: SlideItem, previous: number): number {
    const next = this._sequenced(item, previous);
    // The plain stretch under a part of a lifeline goes when the part comes; under a part shown
    // from the start (with sequential steps, one without a step before any click) it never shows.
    // A part that comes with the stretch itself (the whole timeline at one click) leaves it unseen too.
    const before = item instanceof ElementSpec ? LIFELINE_BEFORE.get(item) : undefined;
    if (before && item instanceof ElementSpec) {
      const step = item.attributes.step;
      const shown = Number(before.attributes.step ?? '0');
      if (step !== undefined && step !== '0' && Number(step) > shown) before.attributes.hide = step;
      else before.attributes.opacity = '0';
    }
    return next;
  }

  private _sequenced(item: SlideItem, previous: number): number {
    const sequential = this.options.steps === 'sequential';
    if (item instanceof ElementSpec) {
      // A popup is shown while the pointer rests on what names it, never at a click.
      if (item.popup) return previous;
      // A verdict takes the click after its tile's visit, whatever the steps; a layout container
      // is not shown itself, what it holds is.
      if (item.verdictOf !== null || item instanceof LayoutSpec) return previous;
      const attrs = item.attributes;
      if (!sequential) {
        if (attrs.step === '+' || attrs.hide === '+') throw new MarkupError(RELATIVE_STEP, item.line);
        return previous;
      }
      let next = previous;
      if (attrs.step === '+') attrs.step = String((next = previous + 1));
      else if (attrs.step === undefined) {
        if (attrs.focus_only !== 'true' && previous > 0) attrs.step = String(previous);
      } else if (attrs.step !== '-1') next = stepValue(attrs, 'step', item.line);
      if (attrs.hide === '+') attrs.hide = String(Math.max(0, Number(attrs.step ?? '0')) + 1);
      return next;
    }
    if (item instanceof IncludeSpec || item instanceof CodeSlideSpec) {
      const attrs = item.attributes;
      if (attrs.step !== undefined && attrs.step !== '+') return stepValue(attrs, 'step', item.line);
      if (!sequential) {
        if (attrs.step === '+') throw new MarkupError(RELATIVE_STEP, item.line);
        return previous;
      }
      attrs.step = String(previous + 1);
      return previous + 1;
    }
    // A directive: NaN when its step follows the source (parsed with sequential steps).
    if (Number.isNaN(item.step)) {
      const step = item.attributes.step === '+' ? previous + 1 : previous;
      (item as { step: number }).step = step;
      item.attributes.step = String(step);
    }
    return item.step;
  }

  /**
   * An include written right after another one, without a position of its own, goes on the same
   * row: right of it, top-aligned, `buff` apart (`layout.gap` by default), and as large as it when
   * it gives no size. The layout shares the flow's width among the row's includes still without one.
   */
  private static _row(item: IncludeSpec, before: IncludeSpec): void {
    const attrs = item.attributes;
    if (Object.keys(attrs).some((key) => key === 'x' || key === 'y' || key === 'at' || POSITION_REFERENCES.has(key))) return;
    attrs['right-of'] = `#${before.target}`;
    attrs['top-aligned'] = `#${before.target}`;
    INCLUDE_ROW.set(item, before);
    if (!('width' in attrs) && !('height' in attrs)) {
      if ('width' in before.attributes) attrs.width = before.attributes.width;
      else if ('height' in before.attributes) attrs.height = before.attributes.height;
    }
  }

  /**
   * The verdict of a tile appears at the click after its visit. The visits without a step are
   * numbered first, as the plan numbers them (after the last numbered step, in source order), and
   * written down, so that the verdicts' own clicks do not move them.
   */
  private static _verdictSteps(slide: SlideSpec): void {
    const verdicts = slide.items.filter((item): item is ElementSpec => item instanceof ElementSpec && item.verdictOf !== null);
    if (!verdicts.length) return;
    let last = 0;
    for (const item of slide.items) {
      if (item instanceof ElementSpec) {
        if (item.verdictOf !== null) continue;
        last = Math.max(last, elementStep(item.attributes, item.line));
        if ('hide' in item.attributes) last = Math.max(last, stepValue(item.attributes, 'hide', item.line));
      } else if (item instanceof IncludeSpec || item instanceof CodeSlideSpec) {
        if ('step' in item.attributes) last = Math.max(last, stepValue(item.attributes, 'step', item.line));
      } else last = Math.max(last, item.step);
    }
    const visits = new Map<string, number>();
    for (const item of slide.items) {
      if (!(item instanceof IncludeSpec) && !(item instanceof CodeSlideSpec)) continue;
      if (!('step' in item.attributes)) item.attributes.step = String((last += 1));
      if (item instanceof IncludeSpec) visits.set(item.target, Number(item.attributes.step));
    }
    for (const verdict of verdicts) verdict.attributes.step = String((visits.get(verdict.verdictOf as string) as number) + 1);
  }

  /** The attributes an element of this kind takes, or null when it takes any (an artwork or element of the deck's own). */
  /**
   * The popups of a slide: the elements named by `hover=#id` on an element, or on a span of text.
   * A popup stands on the slide itself, outside groups and layouts; it is an element or a group,
   * shown all at once while the pointer rests on what names it, so it takes no step and holds no
   * popup of its own. One without a position goes by what opens it, near it (the player places
   * it), and is kept out of the flow meanwhile; one with a position goes where it says.
   */
  private static _popups(slide: SlideSpec): void {
    const named = new Map<string, number>();
    const note = (value: string | undefined, line: number, span: boolean): void => {
      if (value === undefined) return;
      const id = span ? value : value.trim().replace(/^#/, '');
      if (!span && !value.trim().startsWith('#')) throw new MarkupError('hover names a popup by its id, hover=#id, or gives its text, hover="…"', line);
      if (!id) throw new MarkupError('hover cannot be empty. Use hover=#id for a popup or hover="…" for text', line);
      if (!named.has(id)) named.set(id, line);
    };
    const scan = (items: readonly SlideItem[]): void => {
      for (const item of items) {
        if (!(item instanceof ElementSpec)) continue;
        note(item.attributes.hover, item.line, false);
        for (const span of item instanceof TableSpec ? item.rows.flat(2) : item.spans) note(span.hover, item.line, true);
        if (item instanceof GroupSpec) scan(item.items);
      }
    };
    scan(slide.items);
    ASTTransformer._markPopups(slide, named);
    // #HOVERED is what opens a popup: nothing else is placed against it.
    const against = (items: readonly SlideItem[]): void => {
      for (const item of items) {
        if (item instanceof ElementSpec && item.id === 'HOVERED') throw new MarkupError('HOVERED is reserved: #HOVERED names what opens a popup', item.line);
        if (!(item instanceof ElementSpec || item instanceof IncludeSpec)) continue;
        if (!(item instanceof ElementSpec && item.popup) && Object.values(item.attributes).some((value) => HOVERED.test(value))) {
          throw new MarkupError('#HOVERED names what opens a popup: only a popup (an element named by hover=) is placed against it', item.line);
        }
        if (item instanceof GroupSpec) against(item.items);
      }
    };
    against(slide.items);
  }

  /** Mark the popups `named` (their ids, with the line of what first names each) and settle how each is placed. */
  private static _markPopups(slide: SlideSpec, named: ReadonlyMap<string, number>): void {
    if (!named.size) return;
    const standing = new Map<string, ElementSpec>();
    for (const item of slide.items) if (item instanceof ElementSpec && !LAYOUT_HOLDER.has(item)) standing.set(item.id, item);
    const opens = (item: ElementSpec) => 'hover' in item.attributes || (item instanceof TableSpec ? item.rows.flat(2) : item.spans).some((span) => span.hover);
    for (const [id, line] of named) {
      const popup = standing.get(id);
      if (!popup) throw new MarkupError(`hover=#${id} names no element standing on the slide: a popup is an element or a ::: group of the slide, written outside groups and layouts`, line);
      if (popup instanceof LayoutSpec) throw new MarkupError(`#${id} is a layout or a drawing block: a popup is an element or a ::: group; put the block in a group`, popup.line);
      // What a popup holds shows with it, all at once, and opens nothing.
      const check = (item: ElementSpec, member: boolean): void => {
        for (const key of ['step', 'hide', 'focus_only']) {
          if (key in item.attributes) throw new MarkupError(`${member ? `#${item.id} is in the popup #${id}, which shows` : `#${id} is a popup, shown`} while the pointer rests on what names it: no ${shownName(key)}= in it`, item.line);
        }
        if (opens(item)) throw new MarkupError(`${member ? `#${item.id}, in the popup #${id},` : `The popup #${id}`} opens a popup of its own: a popup holds none`, item.line);
        if (item instanceof GroupSpec) for (const inner of item.items) if (inner instanceof ElementSpec) check(inner, true);
      };
      check(popup, false);
      // Validated again (the builder does), a popup keeps what it was found to be the first time.
      if (popup.popup) continue;
      const placing = (key: string) => key === 'x' || key === 'y' || key === 'at' || key === 'dx' || key === 'dy' || key === 'buff' || key === 'anchor' || POSITION_REFERENCES.has(key);
      const placed = Object.keys(popup.attributes).some((key) => key === 'x' || key === 'y' || key === 'at' || POSITION_REFERENCES.has(key));
      const byOpener = Object.entries(popup.attributes).some(([key, value]) => placing(key) && HOVERED.test(value));
      popup.popup = placed && !byOpener ? 'placed' : 'follows';
      if (popup.popup === 'placed') continue;
      // Placed by what opens it: its placement waits for the player; on the slide it stands out of the flow.
      if (byOpener) {
        popup.popupPlacement = Object.fromEntries(Object.entries(popup.attributes).filter(([key]) => placing(key)));
        for (const key of Object.keys(popup.popupPlacement)) delete popup.attributes[key];
      }
      Object.assign(popup.attributes, { x: '0', y: '0' });
    }
  }

  static allowedAttributes(item: ElementSpec): Set<string> | null {
    let allowed: Set<string> | null;
    if (item instanceof LayoutSpec) allowed = new Set(LAYOUT_ATTRS[item.kind]);
    else if (item.kind === 'group') allowed = new Set(GROUP_ATTRS);
    else if (CONNECTIONS.has(item.kind)) {
      allowed = new Set(['id', 'step', 'hide', 'color', 'from', 'to', 'buff', 'buff_start', 'buff_end', 'offset', 'dx', 'dy', ...DASH_ATTRS, 'halo_bridge', 'halo_width', 'tip', 'tip_start', 'tip_length', 'tip_width', 'bend', 'loop', 'looseness', 'wavy', 'wavelength', 'amplitude', 'via', 'label', 'label_buff', 'label_color', 'label_pos', 'label_side', 'label_width', 'slanted', 'font', 'font_size', 'opacity', 'href', ...STROKE_ATTRS, ...TIMING_ATTRS, ...SKETCH_ATTRS]);
    }
    else if (ATTACHMENTS.has(item.kind)) {
      allowed = new Set(['id', 'target', 'step', 'hide', 'color', 'buff', 'opacity', 'href', ...STROKE_ATTRS, ...TIMING_ATTRS, ...SKETCH_ATTRS]);
      if (item.kind === 'brace') for (const key of ['side', 'label', 'label_buff', 'label_color', 'label_font_size', 'font_size', 'font']) allowed.add(key);
      else if (item.kind === 'blob') for (const key of ['smoothness', ...FILL_ATTRS, ...DASH_ATTRS]) allowed.add(key);
      else for (const key of ['corner_radius', ...FILL_ATTRS, ...DASH_ATTRS]) allowed.add(key);
    } else if (item.kind === 'table') {
      allowed = new Set([...ELEMENT_ATTRS].filter((key) => key !== 'height'));
      for (const key of [...TABLE_ATTRS, ...SKETCH_ATTRS]) allowed.add(key);
    } else if (item.kind === 'chart') {
      allowed = new Set([...ELEMENT_ATTRS, ...CHART_ATTRS, ...SKETCH_ATTRS]);
    } else if (item.kind === 'icon') {
      allowed = new Set([...ELEMENT_ATTRS].filter((key) => !['width', 'height'].includes(key)));
      for (const key of ['size', 'label', 'label_buff', 'label_color', 'label_side', ...STROKE_ATTRS, ...FILL_ATTRS, ...SKETCH_ATTRS]) allowed.add(key);
      // An artwork of the deck's own reads its directive's attributes itself: any name is allowed.
      if (!ICON_KINDS.has(item.source)) allowed = null;
    } else if (item.kind === 'custom') {
      allowed = null;
    } else if (SHAPES.has(item.kind)) {
      allowed = new Set([...ELEMENT_ATTRS].filter((key) => !['width', 'height'].includes(key)));
      for (const key of [...STROKE_ATTRS, ...SKETCH_ATTRS, ...SHAPE_LABEL_ATTRS]) allowed.add(key);
      if (item.kind !== 'dot') for (const key of DASH_ATTRS) allowed.add(key);
      if (item.kind === 'polyline') allowed.add('points');
      else {
        for (const key of [...FILL_ATTRS, 'fill_gradient', 'gradient_direction']) allowed.add(key);
        if (item.kind === 'polygon') allowed.add('points');
        else if (item.kind === 'circle') allowed.add('radius');
        else if (item.kind === 'dot') for (const key of ['radius', 'shape']) allowed.add(key);
        else if (item.kind === 'arc') for (const key of ['radius', 'start_angle', 'angle']) allowed.add(key);
        else if (item.kind === 'ellipse') for (const key of ['width', 'height']) allowed.add(key);
        else for (const key of ['width', 'height', 'corner_radius']) allowed.add(key);
      }
    } else if (item.kind === 'iframe') {
      allowed = new Set(['id', 'url', 'x', 'y', 'width', 'height', 'anchor', 'at', 'dx', 'dy', 'class', 'title', 'poster', 'step', 'hide', 'color', 'href',
        ...POSITION_REFERENCES, 'buff', ...STROKE_ATTRS, ...TIMING_ATTRS]);
    } else {
      allowed = new Set(ELEMENT_ATTRS);
      if (item.kind !== 'text') allowed.delete('font');
      else {
        allowed.add('line_height');
        allowed.add('text_align');
      }
      if (item.kind === 'image') {
        allowed.add('play');
        if (VIDEO_EXTENSIONS.test(item.source)) allowed.add('muted');
      } else if (item.kind === 'code') {
        allowed.add('lang');
        allowed.add('math');
      }
    }
    if (allowed && VECTOR_KINDS.has(item.kind)) for (const key of TREMBLE_ATTRS) allowed.add(key);
    // Whatever can be a link can open a popup, but a live page, which takes the pointer itself.
    if (allowed?.has('href') && item.kind !== 'iframe') allowed.add('hover');
    return allowed;
  }

  /** Validate one element's kind-specific attributes; `scope` is the enclosing group ID or ''. */
  private _checkElement(item: ElementSpec, scope: string): void {
    const decoration = CONNECTIONS.has(item.kind) || ATTACHMENTS.has(item.kind);
    if (!['text', 'image', 'math', 'code', 'group', 'iframe', 'icon', 'table', 'chart', 'custom'].includes(item.kind) && !SHAPES.has(item.kind) && !decoration && !(item instanceof LayoutSpec && LAYOUT_KINDS.has(item.kind))) {
      throw new MarkupError(`Unknown element kind ${JSON.stringify(item.kind)}`, item.line);
    }
    // A member of a group takes its own steps, shown in its group; focus-only is the slide's.
    if (scope && 'focus_only' in item.attributes) throw new MarkupError('Group members cannot use focus-only; apply it to the group', item.line);
    const allowed = ASTTransformer.allowedAttributes(item);
    if (item instanceof LayoutSpec) this._checkLayout(item, allowed as Set<string>);
    else if (allowed) this._checkAttrs(item.attributes, allowed, item.line);
    // The space an arrow or a line leaves at its ends, or an attachment around what it encloses, is no placement's.
    if ((CONNECTIONS.has(item.kind) || ATTACHMENTS.has(item.kind)) && Number(item.attributes.buff ?? 0) < 0) {
      throw new MarkupError(`buff must be nonnegative on ${CONNECTIONS.has(item.kind) ? 'an arrow or a line' : 'a brace, a box or a blob'}`, item.line);
    }
    if ('text_align' in item.attributes && !['left', 'center', 'right'].includes(item.attributes.text_align)) throw new MarkupError('text-align must be left, center or right', item.line);
    // A stroke in dashes or in dots: one of them, and lengths that are positive.
    for (const key of ['dashed', 'dotted']) if (key in item.attributes && !['true', 'false'].includes(item.attributes[key])) throw new MarkupError(`${key} must be true or false`, item.line);
    if (item.attributes.dashed === 'true' && item.attributes.dotted === 'true') throw new MarkupError('A stroke is dashed or dotted, not both', item.line);
    for (const key of ['dash_length', 'dash_gap']) {
      if (key in item.attributes && !(Number(item.attributes[key]) > 0)) throw new MarkupError(`${shownName(key)} must be a positive length`, item.line);
    }
    if (CONNECTIONS.has(item.kind)) {
      if ('offset' in item.attributes) {
        if (!Number.isFinite(Number(item.attributes.offset))) throw new MarkupError('offset must be a number', item.line);
        if (['bend', 'loop', 'via'].some((key) => key in item.attributes) && !styledKeys(item).has('offset')) throw new MarkupError('offset shifts a straight arrow or line: not with bend, loop or via', item.line);
      }
      // A halo bridge is true (the deck's background), false, or a color.
      if ('halo_bridge' in item.attributes && !['true', 'false'].includes(item.attributes.halo_bridge)) ASTTransformer._checkColor(item.attributes.halo_bridge, item.line);
      if ('halo_width' in item.attributes && !styledKeys(item).has('halo_width') && !('halo_bridge' in item.attributes)) throw new MarkupError('halo_width requires halo_bridge', item.line);
      const styledHere = styledKeys(item);
      // An arrow's tip: a filled triangle, open (two strokes) or none, its size uncapped when given.
      for (const key of ['tip', 'tip_length', 'tip_width']) {
        if (key in item.attributes && item.kind !== 'arrow' && !styledHere.has(key)) throw new MarkupError(`${key} applies to arrows only`, item.line);
      }
      for (const key of ['tip', 'tip_start']) if (key in item.attributes && !(TIP_KINDS as readonly string[]).includes(item.attributes[key])) throw new MarkupError(`${shownName(key)} must be triangle, open or none`, item.line);
      // The way a connection goes: straight, or one of a bend, a loop, a wave and a curve through points.
      const ways = ['bend', 'loop', 'wavy', 'via'].filter((key) => key in item.attributes && !(key === 'wavy' && item.attributes.wavy === 'false'));
      if (ways.length > 1) throw new MarkupError(`${ways.join(' and ')} cannot be combined: a connection bends, loops, waves or passes through points`, item.line);
      if ('loop' in item.attributes) {
        const side = item.attributes.loop;
        if (!['above', 'below', 'left', 'right'].includes(side) && !(side.trim() && Number.isFinite(Number(side)))) {
          throw new MarkupError('loop must be above, below, left, right or an angle in degrees', item.line);
        }
        const [from, to] = ['from', 'to'].map((key) => item.attributes[key] === undefined ? null : connectionEnd(item.attributes[key], item.line));
        if (!from || !to || Array.isArray(from) || Array.isArray(to) || from.id !== to.id) throw new MarkupError('loop= needs the same element at both ends', item.line);
      }
      if ('via' in item.attributes && !isViaList(item.attributes.via)) {
        throw new MarkupError('via must list points: (x,y) on the slide, +(x,y) from the start, ++(x,y) from the point before', item.line);
      }
      if ('looseness' in item.attributes && !styledHere.has('looseness') && !('bend' in item.attributes) && !('loop' in item.attributes)) throw new MarkupError('looseness requires bend or loop', item.line);
      const waving = 'wavy' in item.attributes && item.attributes.wavy !== 'false';
      if ('amplitude' in item.attributes && !styledHere.has('amplitude') && !waving) throw new MarkupError('amplitude requires wavy', item.line);
      if ('wavelength' in item.attributes && !styledHere.has('wavelength') && !waving) throw new MarkupError('wavelength requires wavy=true', item.line);
      // A connection's label: on which side of the edge, in the label's own frame along it, and whether it turns along the edge.
      if ('label_side' in item.attributes && !['above', 'below', 'on'].includes(item.attributes.label_side)) throw new MarkupError('An arrow\'s or a line\'s label_side must be above, below or on', item.line);
      if ('slanted' in item.attributes && !['true', 'false'].includes(item.attributes.slanted)) throw new MarkupError('slanted must be true or false', item.line);
      if ('label_pos' in item.attributes) {
        const along = Number(item.attributes.label_pos);
        if (!item.attributes.label_pos.trim() || !(along >= 0 && along <= 1)) throw new MarkupError('label_pos must be a number from 0 (the start) to 1 (the end)', item.line);
      }
    }
    // How a label looks needs a label, when the element says so itself: a style that sets it for
    // labeled and unlabeled elements alike just has no effect on the unlabeled ones.
    const styled = styledKeys(item);
    for (const key of ['label_side', 'slanted', 'label_pos', 'label_color', 'label_buff', 'label_width']) {
      if (key in item.attributes && !styled.has(key) && !('label' in item.attributes)) throw new MarkupError(`${key} requires a label`, item.line);
    }
    for (const key of ['sublabel_side', 'sublabel_color', 'sublabel_buff', 'sublabel_font_size']) {
      if (key in item.attributes && !styled.has(key) && !('sublabel' in item.attributes)) throw new MarkupError(`${key} requires a sublabel`, item.line);
    }
    if (SHAPES.has(item.kind)) {
      for (const key of ['label', 'sublabel']) {
        const side = item.attributes[`${key}_side`];
        if (side !== undefined && side !== 'center' && !LABEL_SIDES.has(side)) throw new MarkupError(`${key}_side must be center, below, above, left or right`, item.line);
        if (key in item.attributes) {
          for (const s of new MarkupParser().parseInlineSpans(item.attributes[key], item.line)) if (s.color) ASTTransformer._checkColor(s.color, item.line);
        }
      }
    }
    if ('href' in item.attributes && !LINK_TARGET.test(item.attributes.href)) {
      throw new MarkupError(`Unsupported link target ${JSON.stringify(item.attributes.href)}; use https://, mailto:, #, / or a relative path`, item.line);
    }
    if (item.kind === 'icon') {
      if ('label_side' in item.attributes && !LABEL_SIDES.has(item.attributes.label_side)) {
        throw new MarkupError('label_side must be below, above, left or right', item.line);
      }
      if ('label' in item.attributes) {
        for (const s of new MarkupParser().parseInlineSpans(item.attributes.label, item.line)) {
          if (s.color) ASTTransformer._checkColor(s.color, item.line);
        }
      }
    }
    if (item.kind === 'table') {
      if ('rules' in item.attributes && !TABLE_RULE_NAMES.has(item.attributes.rules)) {
        throw new MarkupError(`rules must be one of ${[...TABLE_RULE_NAMES].join(', ')}`, item.line);
      }
      if ('valign' in item.attributes && !['baseline', 'center', 'top', 'bottom'].includes(item.attributes.valign)) {
        throw new MarkupError('valign must be baseline, center, top or bottom', item.line);
      }
      for (const key of ['header', 'header_col_rules']) {
        if (key in item.attributes && !['true', 'false'].includes(item.attributes[key])) throw new MarkupError(`${key} must be true or false`, item.line);
      }
      if ('padding' in item.attributes) {
        // One value for all four sides, or two, vertical first as in CSS.
        const values = item.attributes.padding.trim().split(/[\s,]+/);
        if (values.length > 2 || values.some((value) => !value || !(Number(value) >= 0))) {
          throw new MarkupError('padding must be one or two nonnegative numbers, vertical first', item.line);
        }
      }
      if ('col_width' in item.attributes) {
        const widths = item.attributes.col_width.trim().split(/[\s,]+/);
        const columns = Math.max(...(item as TableSpec).rows.map((row) => row.length));
        if (widths.some((width) => width !== 'auto' && !(Number(width) > 0))) throw new MarkupError('col_width must be positive widths or auto', item.line);
        if (widths.length > 1 && widths.length !== columns) {
          throw new MarkupError(`col_width gives ${widths.length} widths for ${columns} columns: give one for all, or one per column`, item.line);
        }
      }
      if ('col_font_size' in item.attributes) {
        const sizes = item.attributes.col_font_size.trim().split(/[\s,]+/);
        const columns = Math.max(...(item as TableSpec).rows.map((row) => row.length));
        if (sizes.some((size) => size !== 'auto' && !(Number(size) > 0))) throw new MarkupError('col_font_size must be positive sizes or auto', item.line);
        if (sizes.length > 1 && sizes.length !== columns) {
          throw new MarkupError(`col_font_size gives ${sizes.length} sizes for ${columns} columns: give one for all, or one per column`, item.line);
        }
      }
      for (const row of (item as TableSpec).rows) for (const cell of row) for (const s of cell) if (s.color) ASTTransformer._checkColor(s.color, item.line);
    }
    if ('fill_gradient' in item.attributes) {
      const stops = item.attributes.fill_gradient.trim().split(/\s+/).filter(Boolean);
      if (stops.length < 2) throw new MarkupError('fill_gradient needs two colors or more, first to last', item.line);
      for (const stop of stops) {
        try {
          gradientColor(stop);
        } catch {
          throw new MarkupError(`Invalid color ${JSON.stringify(stop)} in fill_gradient`, item.line);
        }
      }
      if ((item.attributes.sketch ?? 'false') !== 'false') throw new MarkupError('A hand-drawn shape cannot have fill_gradient', item.line);
    }
    if ('gradient_direction' in item.attributes) {
      if (!['up', 'down', 'left', 'right'].includes(item.attributes.gradient_direction)) throw new MarkupError('gradient_direction must be up, down, left or right', item.line);
      if (!styled.has('gradient_direction') && !('fill_gradient' in item.attributes)) throw new MarkupError('gradient_direction requires fill_gradient', item.line);
    }
    if (item.kind === 'chart') {
      // A built-in type, or a chart of the deck's own, found in its charts folders when the slide is built.
      if ('type' in item.attributes && !CHART_TYPE_NAMES.has(item.attributes.type) && !IDENTIFIER.test(item.attributes.type)) {
        throw new MarkupError(`Chart type must be one of ${[...CHART_TYPE_NAMES].join(', ')}, or the name of a chart module of the deck`, item.line);
      }
      for (const key of ['grid', 'legend', 'values', 'header']) {
        if (key in item.attributes && !['true', 'false'].includes(item.attributes[key])) throw new MarkupError(`${key} must be true or false`, item.line);
      }
      if ('colors' in item.attributes) {
        const names = item.attributes.colors.split(/[\s,]+/).filter(Boolean);
        if (!names.length) throw new MarkupError('colors needs at least one color', item.line);
        for (const name of names) ASTTransformer._checkColor(name, item.line);
      }
      if ('min' in item.attributes && 'max' in item.attributes && Number(item.attributes.max) <= Number(item.attributes.min)) {
        throw new MarkupError('max must exceed min', item.line);
      }
      if (!item.source.trim() && !item.attributes.src) throw new MarkupError('A chart fence needs rows of data, or src= naming a CSV or JSON file', item.line);
      if (item.source.trim() && item.attributes.src) throw new MarkupError('A chart takes its rows from the fence or from src=, not both', item.line);
    }
    if ('tremble' in item.attributes) {
      const range = parseTremble(item.attributes.tremble, Math.max(0, elementStep(item.attributes, item.line)), item.line);
      if (range && 'hide' in item.attributes && range.start >= stepValue(item.attributes, 'hide', item.line)) {
        throw new MarkupError('tremble must start before the element is hidden', item.line);
      }
    }
    for (const key of ['tremble_amplitude', 'tremble_rate']) {
      if (key in item.attributes && !('tremble' in item.attributes)) throw new MarkupError(`${key} requires tremble=`, item.line);
    }
    if (item.kind === 'iframe') {
      if (!('width' in item.attributes) || !('height' in item.attributes)) throw new MarkupError('iframe requires width and height', item.line);
      if (!/^(https?:\/\/|\/|\.\.?\/|[\w.-]+(?:\/|\.html?(?:$|[?#])))/i.test(item.attributes.url)) {
        throw new MarkupError(`iframe URLs must be http(s) or relative: ${item.attributes.url}`, item.line);
      }
    }
    if ('muted' in item.attributes && !['true', 'false'].includes(item.attributes.muted)) throw new MarkupError('muted must be true or false', item.line);
    if (item.kind === 'code' && 'math' in item.attributes && !['true', 'false'].includes(item.attributes.math)) throw new MarkupError('math must be true or false', item.line);
    if ('anchor' in item.attributes) ASTTransformer._checkAnchorFor(item, item.attributes.anchor, item.line);
    if (item.kind === 'brace' && 'side' in item.attributes && !(item.attributes.side in BRACE_SIDES)) {
      throw new MarkupError('Brace side must be left, right, top or bottom', item.line);
    }
    const focusOnly = item.attributes.focus_only ?? 'false';
    if (!['true', 'false'].includes(focusOnly)) throw new MarkupError('focus-only must be true or false', item.line);
    if (focusOnly === 'true' && (Number(item.attributes.step ?? '0') !== 0 || 'hide' in item.attributes || 'play' in item.attributes)) {
      throw new MarkupError('focus-only elements are static; omit step, hide and play', item.line);
    }
    if (SHAPES.has(item.kind)) ASTTransformer._checkShape(item);
    if ('play' in item.attributes && !['once', 'loop'].includes(item.attributes.play)) {
      throw new MarkupError('Image play must be once or loop', item.line);
    }
    for (const s of item.spans) if (s.color) ASTTransformer._checkColor(s.color, item.line);
  }

  /**
   * What the deck's `slide` style, and the slide's own classes over it, give a slide, under what the
   * slide writes: the attributes a slide may have in common with others (a class's other attributes,
   * which elements take, are passed over). A size is taken whole, from the last of them that gives
   * one, by a slide that writes none of it.
   */
  private static _slideStyle(attrs: Attributes, styles: StyleSheet, line: number): void {
    const layers: Attributes[] = [styles.slide ?? {}];
    for (const name of (attrs.class ?? '').split(/\s+/).filter(Boolean)) {
      const style = styles[name];
      if (!style) throw new MarkupError(`Unknown style class .${name}`, line);
      layers.push(style);
    }
    delete attrs.class;
    const sized = 'width' in attrs || 'height' in attrs;
    const sizing = [...layers].reverse().find((layer) => 'width' in layer || 'height' in layer);
    const merged: Attributes = Object.assign({}, ...layers);
    for (const [key, value] of Object.entries(merged)) {
      if (!SLIDE_STYLE.has(key) || key in attrs) continue;
      if (key === 'width' || key === 'height') {
        if (sized || !sizing || !(key in sizing)) continue;
        attrs[key] = sizing[key];
      } else attrs[key] = value;
    }
  }

  /** The boolean flags of a slide or include are true or false, and the two sides of the return choice are not both given. */
  private static _checkFlags(attrs: Attributes, line: number): void {
    for (const flag of ['start_here', 'only_this', 'skip_return', 'force_return', 'preview', 'debug', 'letterbox']) {
      if (!['true', 'false'].includes(attrs[flag] ?? 'false')) throw new MarkupError(`${shownName(flag)} must be true or false`, line);
    }
    // False changes nothing, so only two true flags contradict each other.
    if (attrs.skip_return === 'true' && attrs.force_return === 'true') throw new MarkupError('Use skip-return or force-return, not both', line);
  }

  private static _checkTransition(attrs: Attributes, line: number): void {
    if ('transition' in attrs && !['zoom', 'cut'].includes(attrs.transition) && !LIBRARY_NAME.test(attrs.transition)) {
      throw new MarkupError('transition must be zoom, cut, or the name of a camera transition of the deck', line);
    }
  }

  /**
   * Bare names outside the blocks that give them (rule D): `#A` names the part A of the one block
   * of the slide that has an A, when no element of the slide is A itself; with several such
   * blocks it is an error, and `#block.A` names each.
   */
  /**
   * An include may name its tile too, after the slide it shows, as a box names itself after what it
   * surrounds: `[[include: #child, #tile, …]]`. The tile's name then stands for the child's id
   * wherever the slide names it (`below=#tile`, `at=center:#tile.center`, the ends of an arrow, an
   * animation), which is how an include has always been referenced. A child written in code has no
   * id to stand for, so it takes no name.
   */
  private static _tileNames(slide: SlideSpec): void {
    const tiles = new Map<string, string>();
    const coded = new Map<string, string>();
    const ids = new Set<string>();
    const shown = new Set<string>();
    const collect = (items: SlideItem[]) => {
      for (const item of items) {
        if (item instanceof IncludeSpec || item instanceof CodeSlideSpec) {
          if (item instanceof IncludeSpec) shown.add(item.target);
          if (!('id' in item.attributes)) continue;
          const name = item.attributes.id;
          delete item.attributes.id;
          if (idProblem(name)) throw new MarkupError(`#${name} cannot name a tile: ${idProblem(name)}`, item.line);
          if (tiles.has(name) || coded.has(name)) throw new MarkupError(`Two tiles of ${slide.id} are named #${name}`, item.line);
          // A child written in code has no id: its tile is referenced by its name alone.
          if (item instanceof CodeSlideSpec) {
            item.tileName = name;
            coded.set(name, item.className);
          } else tiles.set(name, item.target);
        } else if (item instanceof ElementSpec) {
          ids.add(item.id);
          if (item instanceof GroupSpec) collect(item.items);
        }
      }
    };
    collect(slide.items);
    for (const [name, className] of coded) {
      if (ids.has(name)) throw new MarkupError(`#${name} names both an element and the tile of ${className} in ${slide.id}: give one of them another id`, slide.line);
      if (shown.has(name)) throw new MarkupError(`#${name} names the tile of ${className} and the included slide #${name} in ${slide.id}: give the tile another name`, slide.line);
    }
    if (!tiles.size) return;
    for (const [name, target] of tiles) {
      if (ids.has(name)) throw new MarkupError(`#${name} names both an element and the tile of #${target} in ${slide.id}: give one of them another id`, slide.line);
      if (shown.has(name) && name !== target) throw new MarkupError(`#${name} names the tile of #${target} and the included slide #${name} in ${slide.id}: give the tile another name`, slide.line);
    }
    for (const item of slide.items) rewriteReferences(item, (name) => tiles.get(name));
  }

  private static _resolveNames(slide: SlideSpec): void {
    const ids = new Set<string>();
    const locals = new Map<string, string[]>();
    const collect = (items: SlideItem[]) => {
      for (const item of items) {
        if (item instanceof IncludeSpec) ids.add(item.target);
        if (!(item instanceof ElementSpec)) continue;
        ids.add(item.id);
        if (item.localName !== null) locals.set(item.localName, [...(locals.get(item.localName) ?? []), item.id]);
        if (item instanceof GroupSpec) collect(item.items);
      }
    };
    collect(slide.items);
    if (!locals.size) return;
    for (const item of slide.items) {
      rewriteReferences(item, (name) => {
        if (ids.has(name)) return undefined;
        const found = locals.get(name);
        if (!found) return undefined;
        if (found.length > 1) throw new MarkupError(`#${name} names a part of several blocks: write ${found.map((id) => `#${id}`).join(' or ')}`, 'line' in item ? item.line : slide.line);
        return found[0];
      });
    }
  }

  /**
   * Two arrows of a graph between the same two nodes, one each way and on screen together (their
   * steps up to their hides overlap), bend apart, each 20 degrees to its own right: the arcs of a
   * net or of a state machine. An arrow stays straight when an opposite one it meets curves or
   * shifts by itself (`bend`, `loop`, `via`, `offset`), or when none is ever on screen with it;
   * arrows the same way and lines stay on one another, as a highlight drawn over its edge does.
   * Run once the steps are settled.
   */
  private static _spreadEdges(elements: ElementSpec[]): void {
    const anchors = new RegExp(`\\.(${[...GROUP_ANCHORS].join('|')})$`);
    const ends = (value: string) => value.replace(/^#/, '').replace(anchors, '');
    const curved = (edge: ElementSpec) => ['bend', 'loop', 'via', 'offset'].some((name) => name in edge.attributes);
    const window = (edge: ElementSpec): [number, number] => [
      Math.max(0, elementStep(edge.attributes, edge.line)),
      'hide' in edge.attributes ? stepValue(edge.attributes, 'hide', edge.line) : Infinity,
    ];
    const edges = elements.filter((item) => item.part === 'edge' && item.kind === 'arrow');
    const own = new Map(edges.map((edge) => [edge, curved(edge)]));
    for (const edge of edges) {
      if (own.get(edge)) continue;
      const [from, to] = [ends(edge.attributes.from ?? ''), ends(edge.attributes.to ?? '')];
      if (from === to || from.startsWith('(') || to.startsWith('(')) continue;
      const [start, end] = window(edge);
      const met = edges.filter((other) => {
        if (ends(other.attributes.from ?? '') !== to || ends(other.attributes.to ?? '') !== from) return false;
        const [otherStart, otherEnd] = window(other);
        return start < otherEnd && otherStart < end;
      });
      if (met.length && !met.some((other) => own.get(other))) edge.attributes.bend = '-20';
    }
  }

  /** The attributes an include or a subslide takes. */
  static childAttributes(item: IncludeSpec | CodeSlideSpec): Set<string> {
    // A PDF always shows its first page: it takes no preview.
    const pdf = item instanceof IncludeSpec && 'src' in item.attributes;
    return new Set([...LAYOUT, 'step', 'only_this', 'start_here', 'skip_return', 'force_return', 'transition', ...(pdf ? ['src'] : ['preview']), 'debug', 'href', 'color', 'stroke_width']);
  }

  /**
   * Styles fill in only what fits (rule A). What a class or a role gives an element that its kind
   * does not take is dropped (a radius on a rectangle, a width on a dot), and so is an anchor its
   * kind has not. A placement from a style is kept only where it fits the element's own and that of
   * a stronger style (its own, then its classes, then its roles): `at=` only on an element placed
   * by nothing else, a coordinate or an alignment only on an axis nothing else sets and never with
   * `at=` or a direction along it, a direction only on a free axis; `buff` only on an element placed
   * by a direction or flowing down, `dx` and `dy` only on one placed at all. Only the attributes
   * written on the element itself can conflict.
   */
  /**
   * An include (or an animation of one) placed by `x`, `y` or `at=` without an anchor of its own
   * stood by its center before its top-left corner became its default; read to migrate, it says so
   * as the migration writes it: `x=1 y=2` as `at=center:(1,2)`, `at=(1,2)` as `at=center:(1,2)`,
   * `at=#a` as `at=center:#a`, and one coordinate beside a relative placement with `anchor=center`.
   * At a corner of the slide (`at=#TOPLEFT`) it stood by that corner.
   */
  static _formerCenter(attrs: Attributes, line: number): void {
    if ('anchor' in attrs) return;
    if ('at' in attrs) {
      const at = parseAt(attrs.at, line);
      if (!at.anchor && !('id' in at.target && at.target.id in SLIDE_CORNERS)) attrs.at = `center:${attrs.at}`;
      return;
    }
    if ('x' in attrs && 'y' in attrs && !Object.keys(attrs).some((key) => POSITION_REFERENCES.has(key))) {
      attrs.at = `center:(${attrs.x},${attrs.y})`;
      delete attrs.x;
      delete attrs.y;
    } else if ('x' in attrs || 'y' in attrs) attrs.anchor = 'center';
  }

  private static _fit(item: ElementSpec | IncludeSpec | CodeSlideSpec): void {
    const attrs = item.attributes;
    const styled = styledKeys(item);
    if (!styled.size) return;
    const fromStyle = (key: string) => key in attrs && styled.has(key);
    const takes = item instanceof ElementSpec ? ASTTransformer.allowedAttributes(item) : ASTTransformer.childAttributes(item);
    if (takes) for (const key of Object.keys(attrs)) if (fromStyle(key) && !takes.has(key)) delete attrs[key];
    if (fromStyle('anchor')) {
      try {
        ASTTransformer._checkAnchorFor(item, attrs.anchor, item.line);
      } catch {
        delete attrs.anchor;
      }
    }
    const placing = (key: string) => key === 'x' || key === 'y' || key === 'at' || POSITION_REFERENCES.has(key);
    // The axes a key sets: a diagonal direction sets both.
    const axes = (key: string) => [...(key === 'x' || HORIZONTAL_POSITION.has(key) ? ['x'] : []), ...(key === 'y' || VERTICAL_POSITION.has(key) ? ['y'] : [])];
    const kept = Object.keys(attrs).filter((key) => placing(key) && !fromStyle(key));
    const roles = roleStyledKeys(item);
    const rank = (key: string) => (roles.has(key) ? 10 : 0) + (key === 'at' ? 0 : key in NEIGHBORS ? 1 : 2);
    const offered = Object.keys(attrs).filter((key) => placing(key) && fromStyle(key)).sort((a, b) => rank(a) - rank(b));
    const own = new Set(kept);
    // below= or above= goes with baseline-aligned=, which sets the height: a style's direction
    // centers an element whose baseline-aligned= is its own, but a direction of the element's own
    // sets its height, and a style's baseline-aligned= gives way to it.
    const pairs = (key: string, other: string) => ASTTransformer._baselinePair([key, other]) !== null && !(own.has(other) && other in NEIGHBORS);
    for (const key of offered) {
      // An element stands in one direction of another: a direction of its own wins over a style's,
      // whatever axis each one sets.
      const fits = !kept.includes('at') && (key !== 'at' || !kept.length)
        && !kept.some((other) => axes(other).some((one) => axes(key).includes(one)) && !pairs(key, other))
        && !((key === 'x' || key === 'y') && kept.some((other) => other in NEIGHBORS))
        && !(key in NEIGHBORS && kept.some((other) => other in NEIGHBORS));
      if (fits) kept.push(key);
      else delete attrs[key];
    }
    // A style's buff gives way where it has nothing to set: no direction nor flow, or a direction
    // whose height baseline-aligned= sets.
    if (fromStyle('buff') && ((!kept.some((key) => key in NEIGHBORS) && !ASTTransformer._flowsDown(item)) || ASTTransformer._baselinePair(kept))) delete attrs.buff;
    for (const key of ['dx', 'dy']) if (fromStyle(key) && !kept.length) delete attrs[key];
  }

  /** Validate an include or import and register its parent link. */
  private _checkChild(item: IncludeSpec | CodeSlideSpec, slide: SlideSpec, slides: Map<string, SlideSpec>, parents: Map<string, string>): void {
    this._checkAttrs(item.attributes, ASTTransformer.childAttributes(item), item.line);
    ASTTransformer._checkFlags(item.attributes, item.line);
    ASTTransformer._checkTransition(item.attributes, item.line);
    if ('href' in item.attributes && !LINK_TARGET.test(item.attributes.href)) {
      throw new MarkupError(`Unsupported link target ${JSON.stringify(item.attributes.href)}; use https://, mailto:, #, / or a relative path`, item.line);
    }
    // color= shows the tile's frame (stroke-width=, checked with every attribute, sets how thick).
    if ('color' in item.attributes) ASTTransformer._checkColor(item.attributes.color, item.line);
    if ('anchor' in item.attributes) ASTTransformer._checkAnchorFor(item, item.attributes.anchor, item.line);
    if ('step' in item.attributes && stepValue(item.attributes, 'step', item.line) === 0) {
      throw new MarkupError('A child visit step must be at least one', item.line);
    }
    if (item instanceof CodeSlideSpec) {
      checkClassName(item.className, item.line);
      return;
    }
    if (!slides.has(item.target)) {
      if (idProblem(item.target)) throw new MarkupError(`#${item.target} cannot be the ID of a ${'src' in item.attributes ? 'PDF' : 'slide'}: ${idProblem(item.target)}`, item.line);
      // A PDF child stands for its document: a placeholder that carries the file, filled when the deck loads.
      slides.set(item.target, new SlideSpec(item.target, [], { id: item.target, ...('src' in item.attributes ? { src: item.attributes.src } : {}) }, item.line, true));
    } else if ('src' in item.attributes) {
      // Validated again (the slide builder does so), the child's own placeholder is already there.
      const existing = slides.get(item.target) as SlideSpec;
      if (!existing.placeholder || existing.attributes.src !== item.attributes.src) {
        throw new MarkupError(`#${item.target} is a slide of the document; a PDF child needs an id of its own`, item.line);
      }
    }
    if (parents.has(item.target)) {
      throw new MarkupError(`Slide #${item.target} is included more than once; use a fresh slide ID`, item.line);
    }
    parents.set(item.target, slide.id);
  }

  /** Validate an animation directive against the slide's elements and included viewports. */
  private _checkAction(item: ActionSpec, elements: Map<string, ElementSpec>, scopeOf: Map<string, string>, includes: Set<string>): void {
    const attrs = item.attributes;
    if (item.action === 'move_viewport') {
      ASTTransformer._checkViewportMove(item, elements, includes);
      return;
    }
    const resolve = (id: string, what: string): ElementSpec | null => {
      const element = elements.get(id);
      if (element) return element;
      if (item.action === 'animate' && includes.has(id)) return null;
      throw new MarkupError(`Unknown ${what} #${id}`, item.line);
    };
    const target = resolve(item.target, `${item.action} target`);
    let allowed: Set<string>;
    if (item.action === 'animate') allowed = new Set(['step', ...ANIMATE_PROPS, ...TIMING_ATTRS, 'rate']);
    else if (item.action === 'effect') allowed = new Set(['step', 'name', 'color', 'scale', ...TIMING_ATTRS, 'rate']);
    else if (item.action === 'transform') allowed = new Set(['step', 'to', 'copy', ...TIMING_ATTRS, 'rate']);
    else allowed = new Set(['step', 'path', 'rotate', ...TIMING_ATTRS, 'rate']);
    this._checkAttrs(attrs, allowed, item.line);
    if (item.step === 0) throw new MarkupError(`${item.action} steps must be at least one`, item.line);
    if ('rate' in attrs && !RATE_NAMES.has(attrs.rate)) throw new MarkupError(`Unknown rate ${JSON.stringify(attrs.rate)}`, item.line);
    if ('scale' in attrs && Number(attrs.scale) <= 0) throw new MarkupError('scale must be positive', item.line);
    if (item.action === 'animate') {
      if (![...ANIMATE_PROPS].some((key) => key in attrs)) throw new MarkupError('animate needs a target property such as x, y, at, angle, scale, opacity or color', item.line);
      if ('at' in attrs && ('x' in attrs || 'y' in attrs)) throw new MarkupError(`at= cannot be combined with ${listed(['x', 'y'].filter((key) => key in attrs))}: it sets both coordinates. Keep one of them`, item.line);
      if ('anchor' in attrs) {
        if (target) ASTTransformer._checkAnchorFor(target, attrs.anchor, item.line);
        else if (!GROUP_ANCHORS.has(attrs.anchor) || attrs.anchor === 'origin' || BASELINE_ANCHORS.has(attrs.anchor)) {
          throw new MarkupError('Child viewports take a box anchor such as center, top-left or right', item.line);
        }
      }
      if ('at' in attrs) {
        const at = parseAt(attrs.at, item.line);
        if (at.anchor && target) ASTTransformer._checkAnchorFor(target, at.anchor, item.line);
        if ('id' in at.target) {
          const reference = resolve(at.target.id, 'at= reference');
          if (reference && (CONNECTIONS.has(reference.kind) || ATTACHMENTS.has(reference.kind))) {
            throw new MarkupError('at= cannot reference an arrow, line, brace, box or blob', item.line);
          }
          if (at.target.anchor && reference) ASTTransformer._checkAnchorFor(reference, at.target.anchor, item.line);
        }
      }
    } else if (item.action === 'effect') {
      // A built-in effect, or one of the deck's own, found in its effects folders when the slide is built.
      if (!EFFECT_NAMES.has(attrs.name) && !IDENTIFIER.test(attrs.name)) throw new MarkupError(`Unknown effect ${JSON.stringify(attrs.name)}`, item.line);
    } else if (item.action === 'transform') {
      const to = resolve(attrs.to, 'transform target') as ElementSpec;
      if (to === target) throw new MarkupError('transform needs two different elements', item.line);
      if ('copy' in attrs && !['true', 'false'].includes(attrs.copy)) throw new MarkupError('copy must be true or false', item.line);
      if ((target as ElementSpec).attributes.focus_only === 'true' || to.attributes.focus_only === 'true') {
        throw new MarkupError('focus-only elements cannot be transformed', item.line);
      }
    } else {
      if (!('path' in attrs) || !attrs.path.startsWith('#')) throw new MarkupError('move_along requires path=#shape', item.line);
      const path = resolve(attrs.path.slice(1), 'move_along path') as ElementSpec;
      if (!SHAPES.has(path.kind)) throw new MarkupError('move_along paths must be shapes (circle, arc, polyline, ...)', item.line);
      if ('rotate' in attrs && !['true', 'false'].includes(attrs.rotate)) throw new MarkupError('rotate must be true or false', item.line);
    }
  }

  /**
   * A viewport move places the viewport as elements are placed, each relation fixing one of its
   * edges on its own axis: one per axis, `at=` alone, references to elements, includes and the
   * slide's own names (the viewport before the move).
   */
  private static _checkViewportMove(item: ActionSpec, elements: Map<string, ElementSpec>, includes: Set<string>): void {
    const attrs = item.attributes;
    const placing = [...Object.keys(NEIGHBORS), ...Object.keys(ALIGNMENTS), 'at', 'x', 'y', 'dx', 'dy'];
    const allowed = new Set(['step', 'buff', 'rate', ...TIMING_ATTRS, ...placing]);
    for (const key of Object.keys(attrs)) {
      if (!allowed.has(key)) {
        const hint = key === 'baseline-aligned' ? ': a viewport has no baseline' : key === 'width' || key === 'height' ? ': a viewport keeps the size of the slide\'s first view' : '';
        throw new MarkupError(`move-viewport takes a placement (below, right-of, top-aligned, at, dx, dy, …), buff, step, run-time and rate, not ${shownName(key)}=${hint}`, item.line);
      }
    }
    if (item.step === 0) throw new MarkupError('move-viewport steps must be at least one', item.line);
    if ('rate' in attrs && !RATE_NAMES.has(attrs.rate)) throw new MarkupError(`Unknown rate ${JSON.stringify(attrs.rate)}`, item.line);
    if (!placing.some((key) => key in attrs)) {
      throw new MarkupError('move-viewport needs a placement: below=#id, right-of=#id, top-aligned=#id, at=top-left:#id.bottom-left, dx=, dy=, …', item.line);
    }
    const keys = Object.keys(attrs);
    if ('at' in attrs) {
      const others = keys.filter((key) => POSITION_REFERENCES.has(key) || ['x', 'y', 'buff'].includes(key));
      if (others.length) throw new MarkupError(`at= cannot be combined with ${listed(others)}: it places the viewport by itself; dx and dy move it from there`, item.line);
    }
    for (const [coordinate, constraints] of [['x', HORIZONTAL_POSITION], ['y', VERTICAL_POSITION]] as const) {
      const specified = [...keys.filter((key) => constraints.has(key)), ...(coordinate in attrs ? [coordinate] : [])];
      if (specified.length > 1) throw new MarkupError(`${listed(specified)} cannot be combined: each sets the ${coordinate === 'x' ? 'horizontal' : 'vertical'} position of the viewport. Keep one of them`, item.line);
    }
    if ('buff' in attrs && !keys.some((key) => key in NEIGHBORS)) throw new MarkupError('buff requires a direction (below, right-of, …)', item.line);
    const named = (id: string) => {
      if (SLIDE_EDGES.has(id) || includes.has(id)) return;
      const target = elements.get(id);
      if (!target) throw new MarkupError(`Unknown move-viewport reference #${id}`, item.line);
      if (CONNECTIONS.has(target.kind) || ATTACHMENTS.has(target.kind)) throw new MarkupError('A viewport is placed against text, an image, math, code, a shape, a group or a tile, not an arrow, a line, a brace, a box or a blob', item.line);
    };
    for (const key of keys.filter((key) => POSITION_REFERENCES.has(key))) {
      if (!attrs[key].startsWith('#')) throw new MarkupError(`${key} requires a slide-local #element ID`, item.line);
      named(textReference(attrs[key].slice(1)).id);
    }
    if ('at' in attrs) {
      const at = parseAt(attrs.at, item.line);
      if (at.anchor && !BOX_ANCHORS.has(at.anchor)) throw new MarkupError(`A viewport takes a box anchor, such as top-left or center, not ${at.anchor}`, item.line);
      if ('id' in at.target) named(at.target.id);
    }
  }

  /** Reject anchors that do not exist for an item: baselines need text, `origin` needs a group. */
  private static _checkAnchorFor(item: ElementSpec | IncludeSpec | CodeSlideSpec, anchor: string, line: number): void {
    if (!GROUP_ANCHORS.has(anchor)) throw new MarkupError(`Unknown anchor ${JSON.stringify(anchor)}`, line);
    if (anchor === 'origin' && !(item instanceof GroupSpec)) throw new MarkupError('origin is an anchor of groups only', line);
    if (BASELINE_ANCHORS.has(anchor) && !(item instanceof ElementSpec && TEXT_LIKE.has(item.kind))) {
      throw new MarkupError('Baseline anchors apply to text, math and code only', line);
    }
  }

  private static _checkColor(value: string, line: number): void {
    try {
      parseColor(value);
    } catch {
      throw new MarkupError(`Invalid color ${JSON.stringify(value)}`, line);
    }
  }

  private static _checkShape(item: ElementSpec): void {
    const attrs = item.attributes;
    const required: Record<string, string[]> = {
      rectangle: ['width', 'height'], circle: ['radius'], polyline: ['points'], dot: [], ellipse: ['width', 'height'], polygon: ['points'], arc: ['radius', 'angle'],
    };
    const needed = required[item.kind];
    if (!needed.every((key) => key in attrs)) throw new MarkupError(`${item.kind} requires ${needed.join(', ')}`, item.line);
    if (item.kind === 'polyline') polylinePoints(attrs.points, item.line);
    if (item.kind === 'polygon') polylinePoints(attrs.points, item.line, 3);
    if (item.kind === 'arc' && Number(attrs.angle) === 0) throw new MarkupError('arc angle must be nonzero', item.line);
    if (item.kind === 'rectangle' && Number(attrs.corner_radius ?? 0) > Math.min(Number(attrs.width), Number(attrs.height)) / 2) {
      throw new MarkupError('corner_radius must not exceed half the smaller dimension', item.line);
    }
  }

  /** A layout container's own attributes: its sizes, spacing, directions and alignments. */
  private _checkLayout(item: LayoutSpec, allowed: Set<string>): void {
    const attrs = item.attributes;
    const line = item.line;
    const plain: Attributes = { ...attrs };
    if (item.kind === 'column' && 'width' in attrs) {
      trackSize(attrs.width, line, 'The width of a column');
      delete plain.width;
    }
    if ('column_width' in attrs) {
      if (!/^\d+$/.test((attrs.columns ?? '1').trim())) throw new MarkupError('column-width goes with a count of columns (columns=3 column-width=3.2); a list gives each column its own size', line);
      if (!((numberValue(attrs, 'column_width', line) as number) > 0)) throw new MarkupError('column-width must be positive', line);
    }
    if ('columns' in attrs) {
      if (item.kind === 'grid') trackList(attrs.columns, line);
      else if (!/^\d+$/.test(attrs.columns) || Number(attrs.columns) < 1) throw new MarkupError('columns of a ::: multicol is a whole number, at least 1', line);
      delete plain.columns;
    }
    // align=baseline lines up the first baselines of a row: the rows of a grid, or of a stack going across.
    const across = item.kind === 'grid' || item.kind === 'columns' || (item.kind === 'stack' && ['right', 'left'].includes(attrs.direction ?? 'down'));
    if (attrs.align === 'baseline' && !across) {
      throw new MarkupError(`align=baseline lines up the cells of a row on their first baselines: for a ::: grid, a ::: columns or a ::: stack going right or left, not a ::: ${item.kind}${item.kind === 'stack' ? ' going down' : ''}`, line);
    }
    const choices: Record<string, string[]> = {
      direction: ['down', 'right', 'up', 'left'],
      align: across ? ['start', 'center', 'end', 'baseline'] : ['start', 'center', 'end'],
      justify: ['start', 'center', 'end'],
    };
    for (const [key, values] of Object.entries(choices)) {
      if (!(key in attrs)) continue;
      if (!values.includes(attrs[key])) throw new MarkupError(`${key} of a ::: ${item.kind} is ${values.slice(0, -1).join(', ')} or ${values[values.length - 1]}, not ${JSON.stringify(attrs[key])}`, line);
      delete plain[key];
    }
    for (const key of ['wrap', 'balance']) {
      if (key in attrs && !['true', 'false'].includes(attrs[key])) throw new MarkupError(`${key} must be true or false`, line);
      delete plain[key];
    }
    this._checkAttrs(plain, allowed, line);
    for (const key of ['gap', 'column_gap', 'row_gap']) {
      if (key in attrs && !((numberValue(attrs, key, line) as number) >= 0)) throw new MarkupError(`${shownName(key)} must be nonnegative`, line);
    }
    for (const key of ['width', 'height']) {
      if (key in plain && !((numberValue(attrs, key, line) as number) > 0)) throw new MarkupError(`${key} of a ::: ${item.kind} must be positive`, line);
    }
  }

  private _checkAttrs(attrs: Attributes, allowed: Set<string>, line: number): void {
    if ('wavy' in attrs) checkWavy(attrs, line);
    for (const [old, now] of Object.entries(RENAMED_ATTRIBUTES)) {
      if (old in attrs) throw new MarkupError(`${shownName(old)} is now called ${shownName(now)}, written bare as in [[include: #id ${shownName(now)}]]`, line);
    }
    const unknown = Object.keys(attrs).filter((key) => !allowed.has(key)).sort();
    if (unknown.length) {
      // A flag is named as the documentation writes it, and one of a slide or an include says where it goes.
      const flag = unknown.find((key) => BARE_FLAGS.has(key) && !['focus_only', 'wrap', 'balance'].includes(key));
      const hint = !flag || allowed.has(flag) ? ''
        : RETURN_FLAGS.has(flag) ? ` (${shownName(flag)} goes on the include or subslide that places a slide, as in [[include: #id ${shownName(flag)}]])`
        : ` (${shownName(flag)} goes on a slide, as in ::: slide {#id ${shownName(flag)}}, or on the include or subslide that places it)`;
      throw new MarkupError(`Unknown attributes: ${unknown.map(shownName).join(', ')}${hint}`, line);
    }
    for (const key of [...GEOMETRY, 'font_size', 'size', 'buff', 'radius', 'corner_radius', 'stroke_width', 'fill_opacity', 'opacity', 'dx', 'dy', 'run_time', 'lag',
      'start_angle', 'scale', 'roughness', 'bowing', 'hachure_angle', 'hachure_gap', 'fill_weight', 'seed', 'smoothness', 'tremble_amplitude', 'tremble_rate',
      'padding_x', 'padding_y', 'header_opacity', 'stripe_opacity', 'min', 'max', 'row_rule_width', 'col_rule_width', 'header_col_rule_width', 'label_buff', 'sublabel_buff', 'sublabel_font_size', 'halo_width',
      'tip_length', 'tip_width', 'sublabel_width', 'bend', 'looseness', 'wavelength', 'amplitude', 'buff_start', 'buff_end', 'flow_top', 'flow_left', 'label_width', 'line_height', 'header_font_size']) {
      if (!(key in attrs)) continue;
      // A chart's scale is its value axis's, linear or log, not a factor.
      if (key === 'scale' && allowed.has('x_title')) {
        if (!['linear', 'log'].includes(attrs.scale)) throw new MarkupError("A chart's scale is linear or log", line);
        continue;
      }
      const number = numberValue(attrs, key, line) as number;
      // A placement's buff may be negative: it then overlaps what it is placed against.
      if (['buff_start', 'buff_end', 'corner_radius', 'stroke_width', 'lag', 'roughness', 'bowing', 'fill_weight', 'seed', 'tremble_amplitude', 'padding_x', 'padding_y', 'row_rule_width', 'col_rule_width', 'header_col_rule_width', 'label_buff', 'sublabel_buff', 'halo_width', 'flow_top', 'flow_left'].includes(key) && number < 0) {
        throw new MarkupError(`${shownName(key)} must be nonnegative`, line);
      }
      if (['radius', 'run_time', 'hachure_gap', 'tremble_rate', 'tip_length', 'tip_width', 'looseness', 'wavelength', 'label_width', 'line_height', 'header_font_size', 'sublabel_font_size', 'sublabel_width', 'scale'].includes(key) && number <= 0) throw new MarkupError(`${shownName(key)} must be positive`, line);
      if (['fill_opacity', 'opacity', 'smoothness', 'header_opacity', 'stripe_opacity'].includes(key) && (number < 0 || number > 1)) {
        throw new MarkupError(`${shownName(key)} must be between zero and one`, line);
      }
    }
    // An element's step may be -1 (shown before the slide's first visit); where that makes no sense the caller says so.
    for (const key of ['step', 'hide']) if (key in attrs && !(key === 'step' && attrs.step === '-1')) stepValue(attrs, key, line);
    for (const key of ['color', 'fill_color', 'border_color', 'header_color', 'axis_color', 'label_color', 'sublabel_color', 'row_rule_color', 'col_rule_color', 'header_col_rule_color']) if (key in attrs) ASTTransformer._checkColor(attrs[key], line);
    if ('seed' in attrs && !Number.isInteger(Number(attrs.seed))) throw new MarkupError('seed must be an integer', line);
    if ('sketch' in attrs && !['true', 'false'].includes(attrs.sketch)) throw new MarkupError('sketch must be true or false', line);
    if ('fill_style' in attrs && !FILL_STYLE_NAMES.has(attrs.fill_style)) {
      throw new MarkupError(`fill_style must be one of ${[...FILL_STYLE_NAMES].join(', ')}`, line);
    }
  }

  private static _checkPositioning(
    item: ElementSpec | IncludeSpec | CodeSlideSpec, elements: Map<string, ElementSpec>, scopeOf: Map<string, string>, scope: string,
    includes: Map<string, IncludeSpec | CodeSlideSpec> = new Map(), includeScope: Map<string, string> = new Map(),
  ): void {
    const attrs = item.attributes;
    // A reference names an element of the slide or, when no element has that id, a slide it
    // includes, in the group the include stands in.
    const lookup = (id: string): ElementSpec | IncludeSpec | CodeSlideSpec | undefined => elements.get(id) ?? includes.get(id);
    const scopeOfTarget = (target: ElementSpec | IncludeSpec | CodeSlideSpec) => (target instanceof IncludeSpec ? includeScope.get(target.target) ?? '' : target instanceof CodeSlideSpec ? includeScope.get(target.tileName ?? '') ?? '' : scopeOf.get(target.id));
    // Arrows and lines are drawn after everything they join: nothing is placed against one. A brace,
    // a box or a blob is made once what it surrounds is placed, before what is placed against it.
    const decoration = (target: ElementSpec | IncludeSpec | CodeSlideSpec) => target instanceof ElementSpec && CONNECTIONS.has(target.kind);
    const keys = Object.keys(attrs);
    // The edges, corners and center of the slide, or in a group those of the group's frame: its
    // width, and its height, which a group gives for its bottom, its sides and its center.
    const edge = (reference: string) => {
      // A layout container is laid out on its own, before it has a place on the slide: what it
      // holds reaches the other things it holds, not the slide's sides.
      const holder = LAYOUT_HOLDER.get(item);
      if (holder) {
        const name = item instanceof ElementSpec ? `#${item.id}` : item instanceof IncludeSpec ? `the tile of #${item.target}` : `the tile of ${item.className}`;
        throw new MarkupError(
          `${name} is in a ::: ${holder.kind} and placed against ${reference}, the slide's ${slidePart(reference.slice(1))}, which a ::: ${holder.kind} does not reach: it is laid out on its own, before it has a place on the slide. `
          + `Write ${name} after the ${holder.kind === 'column' ? '::: columns' : `::: ${holder.kind}`}, where the slide's edges are reached, and line it up with what the ${holder.kind} holds (top-aligned=#id), or place it against what the ${holder.kind} holds`,
          item.line,
        );
      }
      const group = scope !== '' ? elements.get(scope) : undefined;
      if (group && !('height' in group.attributes) && !['TOP', 'TOPLEFT', 'TOPRIGHT'].includes(reference.slice(1))) {
        throw new MarkupError(`${reference} names the ${slidePart(reference.slice(1))} of the group #${group.id}, whose frame needs a height for it: give the group height=`, item.line);
      }
    };
    if (('dx' in attrs || 'dy' in attrs) && !keys.some((key) => POSITION_REFERENCES.has(key) || ['x', 'y', 'at'].includes(key))) {
      throw new MarkupError('dx and dy require coordinates, at= or a relative constraint', item.line);
    }
    if ('at' in attrs) {
      const others = keys.filter((key) => POSITION_REFERENCES.has(key) || ['x', 'y', 'buff'].includes(key));
      if (others.length) {
        const what = others.every((key) => key === 'buff')
          ? 'buff is the distance that a direction (below, above, left-of, right-of, below-right-of, …) keeps, or from the block before. To move an element away from where at= places it, use dx and dy'
          : `at= places the element by itself. Keep one of them${others.includes('buff') ? ' (buff goes with a direction)' : ''}; dx and dy move an element placed by at=`;
        throw new MarkupError(`at= cannot be combined with ${listed(others)}: ${what}`, item.line);
      }
      const at = parseAt(attrs.at, item.line);
      if (at.anchor) ASTTransformer._checkAnchorFor(item, at.anchor, item.line);
      if ('id' in at.target && SLIDE_EDGES.has(at.target.id)) {
        edge(`#${at.target.id}`);
        if (at.target.anchor && !BOX_ANCHORS.has(at.target.anchor)) throw new MarkupError(`#${at.target.id} takes a box anchor, such as center, left or top-right, not ${at.target.anchor}`, item.line);
      } else if ('id' in at.target) {
        const target = lookup(at.target.id);
        if (!target) throw new MarkupError(`Unknown at= reference #${at.target.id}`, item.line);
        if (decoration(target)) throw new MarkupError('at= cannot reference an arrow or a line', item.line);
        const refused = outside(scopeOf, elements, scopeOfTarget(target) as string, scope);
        if (refused) throw new MarkupError(`#${at.target.id} ${refused}`, item.line);
        crossColumn(item, target, `#${at.target.id}`, elements, scopeOf);
        if (at.target.anchor) ASTTransformer._checkAnchorFor(target, at.target.anchor, item.line);
      }
      return;
    }
    if ('baseline-aligned' in attrs && (!(item instanceof ElementSpec) || !TEXT_LIKE.has(item.kind))) {
      throw new MarkupError('baseline-aligned is only supported on text, math and code', item.line);
    }
    const directions = keys.filter((key) => key in NEIGHBORS);
    if (directions.length > 1) {
      const across = directions.length === 2 && directions.every((key) => !DIAGONALS.has(key)) && new Set(directions.map((key) => NEIGHBORS[key][0] === 0)).size === 2;
      const hint = across
        ? `; to stand diagonally from another element, use one diagonal direction, such as ${directions.find((key) => NEIGHBORS[key][0] === 0)}-${directions.find((key) => NEIGHBORS[key][0] !== 0)}`
        : '; an alignment (left-aligned, top-aligned, …) or a coordinate may set the other axis';
      throw new MarkupError(`${listed(directions)} cannot be combined: an element stands in one direction of another. Keep one of them${hint}`, item.line);
    }
    // A label under (or over) a picture: below= or above= centers it there, and baseline-aligned=
    // then sets its height, its first baseline on another text's, so that a row of labels under
    // pictures whose bottoms differ shares one baseline.
    const paired = ASTTransformer._baselinePair(keys);
    for (const [coordinate, constraints] of [['x', HORIZONTAL_POSITION], ['y', VERTICAL_POSITION]] as const) {
      const specified = keys.filter((key) => constraints.has(key));
      if ((specified.length > 1 && !(coordinate === 'y' && paired && specified.length === 2)) || (specified.length && coordinate in attrs)) {
        const both = [...specified, ...(coordinate in attrs ? [coordinate] : [])];
        if (both.some((key) => DIAGONALS.has(key))) {
          throw new MarkupError(`${listed(both)} cannot be combined: a diagonal direction sets both coordinates. Keep one of them; dx and dy move an element placed diagonally`, item.line);
        }
        throw new MarkupError(`${listed(both)} cannot be combined: each sets the ${coordinate === 'x' ? 'horizontal' : 'vertical'} position. Keep one of them`, item.line);
      }
    }
    if ('buff' in attrs && paired) {
      throw new MarkupError(`buff= is the space that ${paired}= keeps from ${attrs[paired]}, but baseline-aligned= sets the height of this element, so buff= has nothing to set: drop it (dy= moves the element down from where baseline-aligned= puts it)`, item.line);
    }
    if ('buff' in attrs && !keys.some((key) => key in NEIGHBORS) && !ASTTransformer._flowsDown(item)) {
      const vertical = Object.keys(attrs).find((key) => key === 'y' || key === 'at' || VERTICAL_POSITION.has(key));
      if (vertical) {
        throw new MarkupError(`buff= is the space after the block before, but ${shownName(vertical)}= sets the height of this element, so buff= has nothing to set: drop it (dy= moves the element down from where ${shownName(vertical)}= puts it)`, item.line);
      }
      throw new MarkupError('buff requires a relative direction, or an element that flows down after the block before it (no y nor vertical alignment)', item.line);
    }
    for (const key of keys.filter((key) => POSITION_REFERENCES.has(key))) {
      const reference = attrs[key];
      if (!reference.startsWith('#')) throw new MarkupError(`${key} requires a slide-local #element ID`, item.line);
      const problem = idProblem(reference.slice(1));
      if (problem) throw new MarkupError(`${shownName(key)}= names ${reference}, which cannot be an ID: ${problem}`, item.line);
      if (SLIDE_EDGES.has(reference.slice(1))) {
        edge(reference);
        if (key === 'baseline-aligned') throw new MarkupError(`baseline-aligned must reference text, math or code, not the slide's ${slidePart(reference.slice(1))}`, item.line);
        continue;
      }
      const target = lookup(textReference(reference.slice(1)).id);
      if (!target) throw new MarkupError(`Unknown positioning reference ${reference}`, item.line);
      if (decoration(target)) throw new MarkupError('Positioning references cannot target an arrow or a line', item.line);
      const refused = outside(scopeOf, elements, scopeOfTarget(target) as string, scope);
      if (refused) throw new MarkupError(`${reference} ${refused}`, item.line);
      crossColumn(item, target, reference, elements, scopeOf);
      if (key === 'baseline-aligned' && !(target instanceof ElementSpec && TEXT_LIKE.has(target.kind))) {
        throw new MarkupError('baseline-aligned must reference text, math or code', item.line);
      }
    }
  }

  /**
   * The directives written in a slide's groups (shows, hides, animations, effects, transforms,
   * next and skip-next) belong to the slide's timeline: they go to the slide's items, after the
   * group that held them, in the order they were written, their steps already counted where they
   * stood.
   */
  static _hoistDirectives(slide: SlideSpec): void {
    const directive = (item: SlideItem) => item instanceof EventSpec || item instanceof ActionSpec || item instanceof NextSpec || item instanceof SkipNextSpec;
    const drain = (group: GroupSpec): SlideItem[] => {
      const out: SlideItem[] = [];
      const kept: SlideItem[] = [];
      for (const member of group.items) {
        if (directive(member)) out.push(member);
        else {
          kept.push(member);
          if (member instanceof GroupSpec) out.push(...drain(member));
        }
      }
      group.items.splice(0, group.items.length, ...kept);
      return out;
    };
    const items: SlideItem[] = [];
    for (const item of slide.items) {
      items.push(item);
      if (item instanceof GroupSpec) items.push(...drain(item));
    }
    slide.items.splice(0, slide.items.length, ...items);
  }

  /**
   * A link to a slide or a PDF of the deck is written `#slide=id`, as the player writes the stop in
   * the address bar: a bare `#id` naming one would lead nowhere, so it is refused, naming the form
   * to write.
   */
  static _checkSlideLinks(all: readonly SlideSpec[], slides: ReadonlyMap<string, SlideSpec>): void {
    const check = (href: string | null | undefined, line: number): void => {
      const bare = href ? /^#([^=&]+)$/.exec(href) : null;
      if (!bare || !slides.has(bare[1])) return;
      const what = slides.get(bare[1])?.placeholder && slides.get(bare[1])?.attributes.src ? 'the PDF' : 'the slide';
      throw new MarkupError(`A link to ${what} #${bare[1]} is written #slide=${bare[1]}, as the player writes it in the address bar: ${href} leads nowhere`, line);
    };
    const visit = (items: readonly SlideItem[]): void => {
      for (const item of items) {
        if (item instanceof IncludeSpec) check(item.attributes.href, item.line);
        if (!(item instanceof ElementSpec)) continue;
        check(item.attributes.href, item.line);
        for (const span of item.spans) check(span.href, item.line);
        if (item instanceof TableSpec) for (const row of item.rows) for (const cell of row) for (const span of cell) check(span.href, item.line);
        if (item instanceof GroupSpec) visit(item.items);
      }
    };
    for (const slide of all) visit(slide.items);
  }

  /**
   * An include in a group stands in the group's frame and shows with it: it is visited once the
   * group is shown, and shows no preview before (a preview shows from the start).
   */
  static _checkNestedIncludes(slide: SlideSpec): void {
    const walk = (group: GroupSpec, appearing: number): void => {
      for (const member of group.items) {
        if (member instanceof GroupSpec) walk(member, Math.max(appearing, elementStep(member.attributes, member.line)));
        if (!(member instanceof IncludeSpec)) continue;
        if (appearing > 0 && member.attributes.preview === 'true') {
          throw new MarkupError(`#${member.target} shows a preview from the start, but its group appears at step ${appearing}: drop the preview, or show the group from the start`, member.line);
        }
        if ('step' in member.attributes && stepValue(member.attributes, 'step', member.line) < appearing) {
          throw new MarkupError(`#${member.target} would be visited at step ${member.attributes.step}, before its group appears at step ${appearing}`, member.line);
        }
      }
    };
    for (const item of slide.items) if (item instanceof GroupSpec) walk(item, Math.max(0, elementStep(item.attributes, item.line)));
  }

  /** The direction, below or above, that goes with baseline-aligned= among these placement keys, if any. */
  private static _baselinePair(keys: readonly string[]): 'below' | 'above' | null {
    if (!keys.includes('baseline-aligned')) return null;
    return keys.includes('below') ? 'below' : keys.includes('above') ? 'above' : null;
  }

  /**
   * Whether the flow sets an element's height, after the block before it: nothing sets its y or a
   * vertical alignment, and it is no point-defined shape.
   */
  private static _flowsDown(item: ElementSpec | IncludeSpec | CodeSlideSpec): boolean {
    const attrs = item.attributes;
    if ('y' in attrs || 'at' in attrs || Object.keys(attrs).some((key) => VERTICAL_POSITION.has(key) || key in NEIGHBORS)) return false;
    return !(item instanceof ElementSpec && ['polyline', 'polygon', 'arc'].includes(item.kind));
  }

  private static _change(action: StepChange['action'], target: string, attrs: Attributes): StepChange {
    const change: StepChange = { action, target };
    if (attrs.run_time !== undefined) change.runTime = Number(attrs.run_time);
    if (attrs.lag !== undefined) change.lag = Number(attrs.lag);
    if (attrs.rate !== undefined) change.rate = attrs.rate;
    if (action === 'show' && attrs.enter !== undefined) change.style = attrs.enter;
    if (action === 'hide' && attrs.exit !== undefined) change.style = attrs.exit;
    if (action === 'animate') {
      change.props = Object.fromEntries(Object.entries(attrs).filter(([key]) => ANIMATE_PROPS.has(key)));
    } else if (action === 'effect') {
      change.name = attrs.name;
      change.options = Object.fromEntries(Object.entries(attrs).filter(([key]) => key === 'color' || key === 'scale'));
    } else if (action === 'transform') {
      change.to = attrs.to;
      if (attrs.copy === 'true') change.copy = true;
    }
    else if (action === 'move_along') {
      change.path = attrs.path.slice(1);
      change.rotate = attrs.rotate === 'true';
    } else if (action === 'move_viewport') {
      change.props = Object.fromEntries(Object.entries(attrs).filter(([key]) => !['step', 'rate', 'run_time', 'lag'].includes(key)));
    }
    return change;
  }

  /** Compile and validate visibility transitions and ordered child calls. */
  plan(slide: SlideSpec): AnimationStep[] {
    const states = new Map<string, boolean>();
    const blocks = alignBlocks(slide.items);
    const changes = new Map<number, Array<[StepChange['action'], string, number, Attributes]>>();
    const visits = new Map<number, string[]>();
    const nextSteps = new Set<number>();
    const skipSteps = new Set<number>();
    const lines = new Map<number, number>();
    const push = <T>(map: Map<number, T[]>, key: number, value: T) => {
      if (!map.has(key)) map.set(key, []);
      (map.get(key) as T[]).push(value);
    };
    // Each step remembers the first line that names it, so an editor can find the stop of a line.
    const noteLine = (step: number, line: number) => lines.set(step, Math.min(lines.get(step) ?? Infinity, line));
    // The members of a group, at any depth: one shown with its group (its step no later than the
    // group's) changes nothing of its own, one shown later or hidden earlier does, in the group.
    const members = (group: GroupSpec, appearing: number, hiding: number | null): void => {
      for (const member of group.items) {
        if (!(member instanceof ElementSpec)) continue;
        const own = elementStep(member.attributes, member.line);
        const appear = Math.max(own, appearing);
        states.set(member.id, own <= appearing);
        if (own > appearing) {
          if (hiding !== null && own >= hiding) throw new MarkupError(`#${member.id} would appear at step ${own}, when its group is hidden (step ${hiding})`, member.line);
          push(changes, own, ['show', member.id, member.line, member.attributes]);
          noteLine(own, member.line);
        }
        let hides = hiding;
        if ('hide' in member.attributes) {
          const hide = stepValue(member.attributes, 'hide', member.line);
          if (hide <= appear) throw new MarkupError("hide must be later than the element's appearance step", member.line);
          if (hiding === null || hide < hiding) {
            push(changes, hide, ['hide', member.id, member.line, member.attributes]);
            noteLine(hide, member.line);
            hides = hide;
          }
        }
        if (member instanceof GroupSpec) members(member, appear, hides);
      }
    };
    for (const item of slide.items) {
      if (item instanceof ElementSpec) {
        const appear = elementStep(item.attributes, item.line);
        // step=-1: shown before the slide is first visited, so present from the start and never animated in.
        if (appear < 0 && 'enter' in item.attributes) throw new MarkupError('step=-1 shows the element before the slide is visited, where nothing animates: no enter= there', item.line);
        states.set(item.id, appear <= 0);
        if (appear > 0) push(changes, appear, ['show', item.id, item.line, item.attributes]);
        noteLine(Math.max(0, appear), item.line);
        let hiding: number | null = null;
        if ('hide' in item.attributes) {
          const hide = stepValue(item.attributes, 'hide', item.line);
          if (hide <= appear) throw new MarkupError("hide must be later than the element's appearance step", item.line);
          push(changes, hide, ['hide', item.id, item.line, item.attributes]);
          noteLine(hide, item.line);
          hiding = hide;
        }
        if (item instanceof GroupSpec) members(item, appear, hiding);
      } else if (item instanceof EventSpec) {
        if (item.step === 0) throw new MarkupError('Visibility event steps must be at least one', item.line);
        // An align block shows and hides each element it holds.
        const block = blocks.get(item.target);
        for (const target of block ? block.map((row) => row.id) : [item.target]) {
          // A directive's own timing and style win over the element's defaults.
          const element = block?.find((row) => row.id === target) ?? slide.items.find((candidate): candidate is ElementSpec => candidate instanceof ElementSpec && candidate.id === target);
          const timing: Attributes = {};
          for (const key of [...TIMING_ATTRS, item.action === 'show' ? 'enter' : 'exit']) {
            const value = item.attributes[key] ?? element?.attributes[key];
            if (value !== undefined) timing[key] = value;
          }
          push(changes, item.step, [item.action, target, item.line, timing]);
        }
        noteLine(item.step, item.line);
      } else if (item instanceof ActionSpec) {
        push(changes, item.step, [item.action, item.target, item.line, item.attributes]);
        noteLine(item.step, item.line);
      } else if (item instanceof NextSpec || item instanceof SkipNextSpec) {
        const command = item instanceof NextSpec ? 'next' : 'skip_next';
        const commandSteps = item instanceof NextSpec ? nextSteps : skipSteps;
        if (!Number.isInteger(item.step) || item.step < 0) throw new MarkupError(`${command} steps must be nonnegative integers`, item.line);
        if (commandSteps.has(item.step)) throw new MarkupError(`Duplicate ${command} directive at step ${item.step}`, item.line);
        commandSteps.add(item.step);
        noteLine(item.step, item.line);
      }
    }
    // A transform reveals its target: a `step=N` on that element at the same step is consumed.
    for (const list of changes.values()) {
      for (const entry of [...list]) {
        if (entry[0] !== 'transform') continue;
        const index = list.findIndex((candidate) => candidate[0] === 'show' && candidate[1] === entry[3].to);
        if (index >= 0) list.splice(index, 1);
      }
    }
    let last = Math.max(0, ...changes.keys(), ...nextSteps, ...skipSteps);
    const children = placedChildren(slide.items);
    // A tile is shown from the start; [[hide: #child]] hides it, [[show: #child]] shows it again.
    const tiles = new Map<string, string>();
    for (const [index, item] of children) {
      if (!(item instanceof IncludeSpec) || states.has(item.target)) continue;
      states.set(item.target, true);
      tiles.set(childKey(index, item), item.target);
    }
    const explicitVisits = children
      .filter(([, item]) => 'step' in item.attributes)
      .map(([, item]) => stepValue(item.attributes, 'step', item.line));
    last = Math.max(last, ...explicitVisits);
    for (const [index, item] of children) {
      let number: number;
      if ('step' in item.attributes) number = stepValue(item.attributes, 'step', item.line);
      else {
        last += 1;
        number = last;
      }
      push(visits, number, childKey(index, item));
      noteLine(number, item.line);
    }
    const result: AnimationStep[] = [];
    const numbers = new Set<number>([...changes.keys(), ...visits.keys(), ...nextSteps, ...skipSteps, ...[...nextSteps].map((n) => n + 1)]);
    for (const number of [...numbers].sort((a, b) => a - b)) {
      const seen = new Set<string>();
      // A copy is made of an element as it is when its step starts, whatever the step then does to it.
      const atStart = new Map(states);
      const touch = (target: string, line: number, action: string) => {
        if (seen.has(target)) throw new MarkupError(`#${target} is changed twice at step ${number} (${action})`, line);
        seen.add(target);
      };
      // An element that fades in or out at this step may move at it too, as it fades: a card that
      // slides in. The animation plays with the fade, so it changes no opacity of its own.
      const fading = new Set<string>();
      for (const [action, target, , attrs] of changes.get(number) ?? []) {
        if ((action === 'show' || action === 'hide') && (attrs[action === 'show' ? 'enter' : 'exit'] ?? 'fade') === 'fade') fading.add(target);
      }
      const moved = new Set<string>();
      for (const [action, target, line, attrs] of changes.get(number) ?? []) {
        if (action === 'show' || action === 'hide') {
          if (!states.has(target)) throw new MarkupError(`Unknown fragment target #${target}`, line);
          if (seen.has(target) || states.get(target) === (action === 'show')) {
            throw new MarkupError(`Inconsistent ${action} of #${target} at step ${number}`, line);
          }
          states.set(target, action === 'show');
          seen.add(target);
        } else if (action === 'transform') {
          const copy = attrs.copy === 'true';
          if ((copy ? atStart : states).get(target) !== true) throw new MarkupError(`#${target} must be visible to be transformed at step ${number}`, line);
          if (states.get(attrs.to) !== false) throw new MarkupError(`#${attrs.to} must be hidden before the transform at step ${number}`, line);
          // A copy of the element moves into the target: the element itself is not changed, and
          // the same step may transform it, copy it again or hide it.
          if (!copy) {
            touch(target, line, action);
            states.set(target, false);
          }
          touch(attrs.to, line, action);
          states.set(attrs.to, true);
        } else if (action === 'move_viewport') {
          if (seen.has('#viewport')) throw new MarkupError(`Two viewport moves at step ${number}: one per step`, line);
          seen.add('#viewport');
        } else if (action === 'animate' && fading.has(target)) {
          if (moved.has(target)) throw new MarkupError(`#${target} is changed twice at step ${number} (${action})`, line);
          if ('opacity' in attrs) throw new MarkupError(`#${target} fades in or out at step ${number}, which sets its opacity: animate its opacity at another step, or drop opacity= here`, line);
          moved.add(target);
        } else {
          const styled = (changes.get(number) ?? []).find(([other, name]) => (other === 'show' || other === 'hide') && name === target);
          if (action === 'animate' && styled) {
            const key = styled[0] === 'show' ? 'enter' : 'exit';
            throw new MarkupError(`#${target} ${styled[0] === 'show' ? 'appears' : 'disappears'} at step ${number} with ${key}=${styled[3][key]}, which moves it its own way: an element moves at the click that ${styled[0] === 'show' ? 'shows' : 'hides'} it only with a fade`, line);
          }
          // Elements must be visible to be animated; included viewports always are.
          if (states.has(target) && states.get(target) !== true) {
            throw new MarkupError(`#${target} is hidden at step ${number}; show it before the ${action}`, line);
          }
          touch(target, line, action);
        }
      }
      for (const key of visits.get(number) ?? []) {
        const target = tiles.get(key);
        if (target !== undefined && states.get(target) === false) {
          const include = children.find(([index, item]) => childKey(index, item) === key)?.[1];
          throw new MarkupError(`The tile of #${target} is visited at step ${number}, when it is hidden: show it again before its visit, or hide it after`, include?.line ?? slide.line);
        }
      }
      result.push({
        number,
        changes: (changes.get(number) ?? []).map(([action, target, line, attrs]) => {
          const change = ASTTransformer._change(action, target, attrs);
          if (action === 'move_viewport') change.line = line;
          return change;
        }),
        visits: visits.get(number) ?? [],
        autoNext: nextSteps.has(number),
        skipNext: skipSteps.has(number),
        line: lines.get(number) ?? slide.line,
      });
    }
    return result;
  }
}

/**
 * Whether a group stands by its origin at a point given before its members are placed: by `x` and
 * `y`, or by `at=` a point or an element, with no anchor but its origin, no relative placement, no
 * scale and no turn. Its members may then reference what is outside it, which is placed first.
 */
function pinned(group: ElementSpec): boolean {
  const attrs = group.attributes;
  if (Object.keys(attrs).some((key) => POSITION_REFERENCES.has(key))) return false;
  if ('scale' in attrs && Number(attrs.scale) !== 1) return false;
  if ('angle' in attrs && Number(attrs.angle) !== 0) return false;
  if (attrs.anchor !== undefined && attrs.anchor !== 'origin') return false;
  if ('at' in attrs) {
    const at = parseAt(attrs.at, group.line);
    // At a corner of the slide without an anchor, it would stand by that corner of its box.
    if ('id' in at.target && at.target.id in SLIDE_CORNERS && at.anchor === null && attrs.anchor === undefined) return false;
    return at.anchor === null || at.anchor === 'origin';
  }
  return 'x' in attrs && 'y' in attrs;
}

/**
 * Why an element in scope `scope` may not reference one in scope `target`, or null when it may:
 * what is in its own group or in groups inside it, at any depth, always; what is outside, when
 * every group between the two is pinned (see pinned), since its members are then placed after it.
 */
/** The ::: column that holds `item`, at any depth (through the groups and containers inside it), or null. */
function columnOf(item: SlideItem, elements: ReadonlyMap<string, ElementSpec>, scopeOf: ReadonlyMap<string, string>): LayoutSpec | null {
  const seen = new Set<SlideItem>();
  let current: SlideItem | undefined = item;
  while (current && !seen.has(current)) {
    seen.add(current);
    const holder = LAYOUT_HOLDER.get(current);
    if (holder) {
      if (holder.kind === 'column') return holder;
      current = holder;
      continue;
    }
    // A member of a group: where the group stands.
    const group: string | undefined = current instanceof ElementSpec ? scopeOf.get(current.id) : undefined;
    current = group ? elements.get(group) : undefined;
  }
  return null;
}

/**
 * Refuse a position, in a ::: column, against what that column does not hold: each column is laid
 * out on its own, before the columns are put side by side, and reaches only what it holds.
 */
function crossColumn(
  item: ElementSpec | IncludeSpec | CodeSlideSpec, target: ElementSpec | IncludeSpec | CodeSlideSpec, reference: string,
  elements: ReadonlyMap<string, ElementSpec>, scopeOf: ReadonlyMap<string, string>,
): void {
  const column = columnOf(item, elements, scopeOf);
  if (!column || columnOf(target, elements, scopeOf) === column) return;
  const name = item instanceof ElementSpec ? `#${item.id}` : item instanceof IncludeSpec ? `the tile of #${item.target}` : `the tile of ${item.className}`;
  throw new MarkupError(
    `${name} is in a ::: column and placed against ${reference}, which that column does not hold: a column is laid out on its own and reaches only what it holds. `
    + `To line ${name} up with ${reference}, write it after the ::: columns, where what every column holds is placed (as in [text]{top-aligned=${reference} left-aligned=#first}, #first in the column it goes to), or use a ::: grid, whose rows line up`,
    item.line,
  );
}

function outside(scopeOf: ReadonlyMap<string, string>, elements: ReadonlyMap<string, ElementSpec>, target: string, scope: string): string | null {
  for (let current = scope; !within(scopeOf, target, current); current = scopeOf.get(current) ?? '') {
    const group = elements.get(current);
    if (group && !pinned(group)) {
      return `is outside the group #${group.id}, which must then stand by its origin at a point, placed by x and y or by at=, unscaled and unturned: its members are placed after what they reference, which needs the group's place first`;
    }
  }
  return null;
}


/**
 * Whether an element in scope `inner` (the id of the group holding it, '' at the slide's top
 * level) lies in scope `outer` or in a group inside it, at any depth: `scopeOf` maps each
 * element, groups included, to its scope.
 */
function within(scopeOf: ReadonlyMap<string, string>, inner: string, outer: string): boolean {
  for (let scope = inner; ; scope = scopeOf.get(scope) ?? '') {
    if (scope === outer) return true;
    if (scope === '') return false;
  }
}

export { ALIGNMENTS, NEIGHBORS };
