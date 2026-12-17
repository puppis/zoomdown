/**
 * File imports and components, resolved before parsing. `[[import: path.zd]]` splices another
 * markup file into the document: between slides it contributes slides and style blocks, inside a
 * slide elements and directives. A component, defined once by `::: component name {params}`, is
 * used as `[[name: …]]` or as a container `::: name {…} … :::`: its body, its `{{placeholders}}`
 * filled, takes the place of the use. Every line of the expanded text remembers the file and line it
 * came from, so errors can name them.
 */
import { BARE_FLAGS, CONTAINER, MarkupError, formerSpelling, insideFence, parseAttributes, type Attributes } from './ast';
import { splitFrontMatter } from './frontmatter.mjs';

/** A `[[import: path]]` line; the path may be quoted. */
export const IMPORT_DIRECTIVE = /^\s*\[\[import:\s*(.*?)\s*\]\]\s*$/;
/** A `[[name: …]]` line, or `[[name]]`, a component's use when a component has that name. */
export const COMPONENT_DIRECTIVE = /^(\s*)\[\[([A-Za-z_][\w-]*)(?::\s*(.*?))?\]\]\s*$/;
/** A `::: component name {params}` block defines a component; `::: snippet name`, its former spelling, a snippet. */
const DEFINITION_BLOCK = /^(component|snippet)\s+([A-Za-z_][\w-]*)\s*(?:\{(.*)\})?\s*$/;
/** A container opening `::: name {…}`, a component's use when a component has that name. */
const USE_CONTAINER = /^(\s*)(:{3,})\s*([A-Za-z_][\w-]*)\s*(?:\{(.*)\})?\s*$/;
/** A `::: slot name` block in a container's use: what fills `{{name}}`. */
const SLOT_BLOCK = /^\s*(:{3,})\s*slot\s+([A-Za-z_][\w-]*)\s*$/;
/** `{{key}}`, or in a former snippet `{{key|default}}`. */
const PLACEHOLDER = /\{\{\s*([A-Za-z_][\w-]*)\s*(?:\|([^}]*))?\}\}/g;

/** The directives and containers of the dialect itself, whose names no component takes. */
export const BUILT_IN_NAMES = new Set([
  'next', 'skip-next', 'brace', 'box', 'blob', 'icon', 'artwork', 'pdf', 'import', 'include', 'subslide', 'iframe', 'animate',
  'move-along', 'move-viewport', 'effect', 'transform', 'show', 'hide', 'rectangle', 'circle', 'dot', 'ellipse', 'polygon', 'polyline', 'arc',
  'arrow', 'line', 'image', 'snippet', 'component', 'slot', 'slide', 'styles', 'group',
  'element', 'align', 'grid', 'stack', 'columns', 'column', 'multicol', 'graph', 'timeline', 'notes',
]);

/** Where a line of the expanded document comes from; `file` is '' for the main document. */
export interface LineOrigin {
  file: string;
  line: number;
  /** For a line a component wrote: the use that wrote it, in a file of the deck (the outermost use). */
  use?: LineOrigin;
}

/** The expanded document with the origin (file and line) of every line. */
export interface ExpandedSource {
  source: string;
  origins: LineOrigin[];
}

/** How imports and components are resolved: the loaders and the nesting limit. */
export interface ExpandOptions {
  /** Load an imported file by its path relative to the main document. */
  load: (path: string) => Promise<string>;
  /**
   * Load the component `name` from the deck's components folders (`name.zd`, or `name.md`): its
   * text, or its text and the file it came from, which errors name; null when no folder has it. The
   * text is its body, or a `::: component name {params}` block holding it.
   */
  component?: (name: string) => Promise<string | { text: string; file: string } | null>;
  /** Load a former snippet by name, while a deck is read to be migrated. */
  snippet?: (name: string) => Promise<string | { text: string; file: string } | null>;
  /** Most deeply nested import allowed; 8 by default. */
  maxDepth?: number;
  /** Read former spellings (snippets) as they were, to migrate: the expansion is asynchronous, so readLegacy cannot say it. */
  legacy?: boolean;
}

/** A component (or a former snippet) as defined: its body, its parameters' defaults, and where it was written. */
interface Definition {
  name: string;
  body: string;
  defaults: Attributes;
  file: string;
  line: number;
  /** A former snippet: placeholders take `{{key|default}}`, and every argument is one. */
  snippet: boolean;
}

/** Fill the placeholders of a former snippet's text from the attributes of its use; a key without a value or default is an error. */
export function fillSnippet(name: string, text: string, attributes: Record<string, string>, where: string): string {
  return text.replace(PLACEHOLDER, (_match, key: string, fallback: string | undefined) => {
    if (key in attributes) return attributes[key];
    if (fallback !== undefined) return fallback.trim();
    throw new MarkupError(`${where}: snippet ${name} needs ${key}=`);
  });
}

/** The parameters of a component: those its definition names, with their defaults, and its body's placeholders. */
export function componentParameters(body: string, defaults: Attributes): Set<string> {
  return new Set([...Object.keys(defaults), ...[...body.matchAll(PLACEHOLDER)].map((match) => match[1])]);
}

/** An attribute value as written in a list: quoted when it holds a space or a quote. */
const written = (value: string) => (/[\s"]/.test(value) ? `"${value.replace(/"/g, '\\"')}"` : value);

/** Attributes as written in a list: `#id`, `.class`, bare flags, `key=value`. */
function listOf(attributes: Attributes): string[] {
  const tokens: string[] = [];
  if (attributes.id) tokens.push(`#${attributes.id}`);
  for (const name of (attributes.class ?? '').split(/\s+/).filter(Boolean)) tokens.push(`.${name}`);
  for (const [key, value] of Object.entries(attributes)) {
    if (key === 'id' || key === 'class') continue;
    tokens.push(value === 'true' && BARE_FLAGS.has(key.replace(/-/g, '_')) ? key : `${key}=${written(value)}`);
  }
  return tokens;
}

/** `list` (an attribute list) with `attributes` over it: their keys replace its own, their classes join its. */
function mergeList(list: string, attributes: Attributes): string {
  const keys = new Set(Object.keys(attributes));
  const kept = (list.match(/[^\s,"]+(?:="[^"]*"|=\([^)]*\))?[^\s,]*|"[^"]*"/g) ?? []).filter((token) => {
    if (token.startsWith('#')) return !keys.has('id');
    if (token.startsWith('.')) return true;
    const key = token.split('=', 1)[0];
    return !keys.has(key) && !keys.has(key.replace(/_/g, '-'));
  });
  return [...kept, ...listOf(attributes)].join(' ');
}

/** The top-level blocks of a body: containers, listings, formulas, directive lines and paragraphs, as line ranges. */
function topBlocks(lines: string[]): Array<{ kind: 'container' | 'listing' | 'math' | 'directive' | 'paragraph'; start: number; end: number }> {
  const blocks: Array<{ kind: 'container' | 'listing' | 'math' | 'directive' | 'paragraph'; start: number; end: number }> = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();
    if (!trimmed || /^<!--.*-->$/.test(trimmed)) {
      index += 1;
      continue;
    }
    const opening = CONTAINER.exec(line);
    if (opening && opening[1]) {
      let depth = 1;
      let end = index + 1;
      for (; end < lines.length; end += 1) {
        const inner = CONTAINER.exec(lines[end]);
        if (inner) depth += inner[1] ? 1 : -1;
        if (depth === 0) break;
      }
      blocks.push({ kind: 'container', start: index, end: Math.min(end, lines.length - 1) });
      index = end + 1;
      continue;
    }
    const listing = /^(`{3,}|~{3,})/.exec(trimmed);
    if (listing) {
      let end = index + 1;
      while (end < lines.length && !(lines[end].trim().startsWith(listing[1]) && lines[end].trim().replace(/[`~]/g, '') === '')) end += 1;
      blocks.push({ kind: 'listing', start: index, end: Math.min(end, lines.length - 1) });
      index = end + 1;
      continue;
    }
    if (/^\$\$/.test(trimmed) && !/^\$\$.*\$\$/.test(trimmed)) {
      let end = index + 1;
      while (end < lines.length && !/^\$\$/.test(lines[end].trim())) end += 1;
      blocks.push({ kind: 'math', start: index, end: Math.min(end, lines.length - 1) });
      index = end + 1;
      continue;
    }
    if (/^\[\[.*\]\]$/.test(trimmed)) {
      blocks.push({ kind: 'directive', start: index, end: index });
      index += 1;
      continue;
    }
    // A paragraph, a heading, a list: up to a blank line; each item of a list is an element.
    let end = index;
    while (end + 1 < lines.length && lines[end + 1].trim() && !CONTAINER.exec(lines[end + 1])) end += 1;
    const items = lines.slice(index, end + 1).filter((row) => /^\s*(?:[-*+]|\d+[.)])\s/.test(row)).length;
    blocks.push({ kind: 'paragraph', start: index, end });
    if (items > 1) blocks.push({ kind: 'paragraph', start: index, end });
    index = end + 1;
  }
  return blocks;
}

/** The ids a body defines: an attribute list's own `#id`, a directive's first `#id` when it draws an element. */
function definedIds(body: string): Set<string> {
  const ids = new Set<string>();
  for (const match of body.matchAll(/\{\s*#([A-Za-z_][\w.-]*)/g)) ids.add(match[1]);
  for (const match of body.matchAll(/\[\[([\w-]+):\s*(?:[^#\]\s,]+\s+)?#([A-Za-z_][\w.-]*)/g)) {
    if (!['arrow', 'line', 'brace', 'box', 'blob', 'animate', 'show', 'hide', 'effect', 'transform', 'move-along', 'move-viewport'].includes(match[1])) ids.add(match[2]);
  }
  return ids;
}

/**
 * A component's body with the attributes of its use that are none of its parameters (its id, its
 * classes, its placement, its steps): on the body's element, when it holds one, else on a group
 * holding all of it, its ids then local to it (`#head` is `#fermat.head`).
 */
function instance(name: string, body: string, attributes: Attributes, count: () => number): string {
  const lines = body.split('\n');
  const blocks = topBlocks(lines);
  if (blocks.length === 1) {
    const block = blocks[0];
    if (block.kind === 'container' || block.kind === 'listing') {
      const line = lines[block.start];
      const list = /\{(.*)\}\s*$/.exec(line);
      lines[block.start] = list ? `${line.slice(0, list.index)}{${mergeList(list[1], attributes)}}` : `${line.trimEnd()} {${listOf(attributes).join(' ')}}`;
    } else if (block.kind === 'directive') {
      const line = lines[block.start];
      const close = line.lastIndexOf(']]');
      const head = line.slice(0, close);
      const colon = head.indexOf(':');
      const own = head.slice(colon + 1);
      const ids = /^\s*#([\w.-]+)/.exec(own);
      const rest = ids && attributes.id ? own.replace(/^\s*#[\w.-]+/, '') : own;
      lines[block.start] = `${head.slice(0, colon + 1)}${rest.replace(/\s*$/, '')}${rest.trim() ? ' ' : ' '}${listOf(attributes).join(' ')}${line.slice(close)}`;
    } else {
      const last = block.kind === 'math' ? block.end : block.end;
      const line = lines[last];
      const list = /\{([^{}]*)\}\s*$/.exec(line);
      lines[last] = list ? `${line.slice(0, list.index)}{${mergeList(list[1], attributes)}}` : `${line.trimEnd()} {${listOf(attributes).join(' ')}}`;
    }
    return lines.join('\n');
  }
  // Several elements: a group holds them, their ids its own.
  const id = attributes.id ?? `${name}-${count()}`;
  // A reference to one of them, an anchor or a member of it after it (#head.right), names it under the group.
  const owns = [...definedIds(body)].sort((a, b) => b.length - a.length);
  const held = body.replace(/(?<![\w&])#([A-Za-z_][\w.-]*)/g, (written, path: string) => {
    const own = owns.find((name) => path === name || path.startsWith(`${name}.`));
    return own ? `#${id}.${path}` : written;
  });
  return [`::: group {${mergeList('', { ...attributes, id })}}`, held, ':::'].join('\n');
}

/** A component's use: its definition's body with its placeholders filled, its other attributes on it (see instance). */
export function useComponent(definition: { name: string; body: string; defaults: Attributes }, attributes: Attributes, where: string, fills: { content?: string; slots?: Map<string, string> } = {}, count: () => number = () => 1): string {
  const parameters = componentParameters(definition.body, definition.defaults);
  const values: Attributes = {};
  const own: Attributes = {};
  for (const [key, value] of Object.entries(attributes)) (parameters.has(key) ? values : own)[key] = value;
  const filled = definition.body.replace(PLACEHOLDER, (_match, key: string) => {
    if (key in values) return values[key];
    if (key === 'content' && fills.content !== undefined) return fills.content;
    if (fills.slots?.has(key)) return fills.slots.get(key) as string;
    if (key in definition.defaults) return definition.defaults[key];
    throw new MarkupError(`${where}: the component ${definition.name} needs ${key}=`);
  });
  return Object.keys(own).length ? instance(definition.name, filled, own, count) : filled;
}

/**
 * Take the `::: component name {…}` blocks (and former `::: snippet name` blocks) out of a file's
 * rows: the definitions by name, and the rows that remain, the definitions' rows left blank so the
 * lines after keep their numbers. A body may hold containers of its own; the block ends at the
 * `:::` that closes it.
 */
function takeDefinitions(rows: string[], file: string, legacy = false): { rows: string[]; definitions: Map<string, Definition> } {
  const definitions = new Map<string, Definition>();
  const kept: string[] = [];
  let fence: string | null = null;
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const code = /^\s*(`{3,}|~{3,})/.exec(row);
    if (code) {
      if (fence === null) fence = code[1];
      else if (code[1][0] === fence[0] && code[1].length >= fence.length) fence = null;
    }
    const opening = fence === null ? CONTAINER.exec(row) : null;
    const block = opening ? DEFINITION_BLOCK.exec(opening[1]) : null;
    if (!block) {
      kept.push(row);
      continue;
    }
    const [, kind, name, list] = block;
    const where = file ? `${file}, line ${index + 1}` : `Line ${index + 1}`;
    if (kind === 'snippet' && !legacy) formerSpelling(`"::: snippet ${name}" is now written ::: component ${name} {…}, the defaults of its {{key|default}} placeholders in the braces as key=default, and used as [[${name}: …]]`, index + 1);
    else if (BUILT_IN_NAMES.has(name)) throw new MarkupError(`${where}: a component may not be called ${name}, a name of the dialect`);
    let depth = 1;
    let end = index + 1;
    for (; end < rows.length; end += 1) {
      const inner = CONTAINER.exec(rows[end]);
      if (!inner) continue;
      depth += inner[1] ? 1 : -1;
      if (depth === 0) break;
    }
    if (end >= rows.length) throw new MarkupError(`${where}: the ${kind} ${name} is not closed by :::`);
    const defaults = list ? parseAttributes(list, index + 1, { css: false }) : {};
    definitions.set(name, { name, body: insideFence(rows, index, end).join('\n'), defaults, file, line: index + 2, snippet: kind === 'snippet' });
    for (let blank = index; blank <= end; blank += 1) kept.push('');
    index = end;
  }
  return { rows: kept, definitions };
}

/** A component's file: a `::: component name {…}` block, with comments around it if any, or its body alone. */
function fileDefinition(name: string, text: string, file: string): Definition {
  const taken = takeDefinitions(text.split(/\r?\n/), file);
  const own = taken.definitions.get(name);
  if (own && !taken.rows.join('\n').replace(/<!--[\s\S]*?-->/g, '').trim()) return own;
  return { name, body: text, defaults: {}, file, line: 1, snippet: false };
}

/** Parse the path of an import line, rejecting attributes and empty paths. */
export function importPath(value: string): string | null {
  const trimmed = value.trim();
  const quoted = /^(["'])(.*)\1$/.exec(trimmed);
  const path = quoted ? quoted[2] : trimmed;
  if (!path || (!quoted && (/\s/.test(path) || path.includes('=')))) return null;
  return path;
}

/** Normalize `path` against the directory of `from` (both relative to the main document). */
function resolvePath(path: string, from: string): string {
  if (/^(?:[a-z]+:)?\/\//i.test(path) || path.startsWith('/')) return path;
  const base = from.includes('/') ? from.slice(0, from.lastIndexOf('/') + 1) : '';
  const parts: string[] = [];
  for (const part of (base + path).split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (parts.length && parts[parts.length - 1] !== '..') parts.pop();
      else parts.push('..');
    } else parts.push(part);
  }
  return parts.join('/');
}

/** The folder of `file` (a path relative to the main document), ending in a slash; '' for the main document's own. */
export function folderOfFile(file: string): string {
  return file.includes('/') ? file.slice(0, file.lastIndexOf('/') + 1) : '';
}

/**
 * The folder, relative to the main document, whose files a line names by relative paths: that of
 * the file the line was written in, or for a line a component wrote, that of the file using it (its
 * arguments are written there).
 */
export function lineFolder(origin: LineOrigin | undefined): string {
  return origin ? folderOfFile(origin.use?.file ?? origin.file) : '';
}

/** `path`, written in a file of `folder` (relative to the main document), as the main document names it. */
export function besideFile(folder: string, path: string): string {
  return folder ? resolvePath(path, folder) : path;
}

/** Describe a line of the main document ('' file) or of an imported file. */
export function describeOrigin(origin: LineOrigin | undefined, line: number): string {
  if (!origin) return `Line ${line}`;
  return origin.file ? `${origin.file}, line ${origin.line}` : `Line ${origin.line}`;
}

/**
 * Replace every `[[import: path]]` line outside fenced code blocks by the
 * imported file's lines, recursively, its front matter left out (blank lines
 * keep the numbers of the others). Paths are relative to the importing file;
 * the main document is file ''.
 */
export async function expandImports(source: string, options: ExpandOptions): Promise<ExpandedSource> {
  const maxDepth = options.maxDepth ?? 8;
  const lines: string[] = [];
  const origins: LineOrigin[] = [];
  // Components defined in place, by any file seen so far; a components folder answers for the others.
  const defined = new Map<string, Definition>();
  const loaded = new Map<string, Definition | null>();
  const instances = new Map<string, number>();
  const count = (name: string) => () => {
    instances.set(name, (instances.get(name) ?? 0) + 1);
    return instances.get(name) as number;
  };
  // The definition a name has, in place or in a components folder (a former snippet only while migrating).
  const definition = async (name: string, snippet: boolean): Promise<Definition | null> => {
    const inPlace = defined.get(name);
    if (inPlace && inPlace.snippet === snippet) return inPlace;
    if (BUILT_IN_NAMES.has(name)) return null;
    const key = `${snippet ? 'snippet' : 'component'}:${name}`;
    if (!loaded.has(key)) {
      const found = await (snippet ? options.snippet : options.component)?.(name);
      const text = typeof found === 'string' ? { text: found, file: `${snippet ? 'snippets' : 'components'}/${name}.zd` } : found ?? null;
      loaded.set(key, text ? (snippet ? { name, body: text.text, defaults: {}, file: text.file, line: 1, snippet: true } : fileDefinition(name, text.text, text.file)) : null);
    }
    return loaded.get(key) as Definition | null;
  };
  const expand = async (text: string, file: string, stack: string[], origin?: (line: number) => LineOrigin): Promise<void> => {
    let fence: string | null = null;
    const taken = takeDefinitions(text.split(/\r?\n/), file, options.legacy);
    for (const [name, block] of taken.definitions) defined.set(name, block);
    const rows = taken.rows;
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      const where = file ? `${file}, line ${index + 1}` : `Line ${index + 1}`;
      const code = /^\s*(`{3,}|~{3,})/.exec(row);
      if (code) {
        if (fence === null) fence = code[1];
        else if (code[1][0] === fence[0] && code[1].length >= fence.length) fence = null;
      }
      const emit = async (body: string, used: Definition) => {
        if (stack.includes(`component:${used.name}`)) throw new MarkupError(`${where}: the component ${used.name} uses itself`);
        if (stack.length >= maxDepth) throw new MarkupError(`${where}: components and imports nested deeper than ${maxDepth}`);
        // The lines of the body come from the component's file; the use stays known, for a stop to point at.
        const here = origin ? origin(index + 1) : { file, line: index + 1 };
        const use = here.use ?? { file: here.file, line: here.line };
        await expand(body, used.file, [...stack, `component:${used.name}`], (line) => ({ file: used.file, line: used.line + line - 1, use }));
      };
      const directive = fence === null ? COMPONENT_DIRECTIVE.exec(row) : null;
      if (directive) {
        const [, , name, written] = directive;
        const rest = written ?? '';
        if (name === 'snippet') {
          // The former use of a snippet, read only to migrate.
          const snippetName = /^\s*([A-Za-z_][\w-]*)/.exec(rest)?.[1] ?? '';
          if (!options.legacy) formerSpelling(`"[[snippet: ${snippetName} …]]" is now written [[${snippetName}: …]], a use of the component ${snippetName}`, index + 1);
          const used = await definition(snippetName, true) ?? await definition(snippetName, false);
          if (!used) throw new MarkupError(`${where}: unknown snippet ${snippetName}`);
          const attributes = parseAttributes(rest.slice(rest.indexOf(snippetName) + snippetName.length), index + 1, { commas: true, css: false });
          await emit(used.snippet ? fillSnippet(snippetName, used.body, attributes, where) : useComponent(used, attributes, where, {}, count(snippetName)), used);
          continue;
        }
        const used = await definition(name, false);
        if (used) {
          const attributes = parseAttributes(rest, index + 1, { commas: true, css: false });
          await emit(useComponent(used, attributes, where, {}, count(name)), used);
          continue;
        }
      }
      const container = fence === null ? USE_CONTAINER.exec(row) : null;
      const used = container ? await definition(container[3], false) : null;
      if (container && used) {
        // A use as a container: what it holds fills {{content}}, its ::: slot blocks their own.
        let depth = 1;
        let end = index + 1;
        for (; end < rows.length; end += 1) {
          const inner = CONTAINER.exec(rows[end]);
          if (!inner) continue;
          depth += inner[1] ? 1 : -1;
          if (depth === 0) break;
        }
        if (end >= rows.length) throw new MarkupError(`${where}: the use of ${container[3]} is not closed by :::`);
        const held = insideFence(rows, index, end);
        const slots = new Map<string, string>();
        const content: string[] = [];
        for (let k = 0; k < held.length; k += 1) {
          const slot = SLOT_BLOCK.exec(held[k]);
          if (!slot) {
            content.push(held[k]);
            continue;
          }
          let close = k + 1;
          let inner = 1;
          for (; close < held.length; close += 1) {
            const c = CONTAINER.exec(held[close]);
            if (!c) continue;
            inner += c[1] ? 1 : -1;
            if (inner === 0) break;
          }
          slots.set(slot[2], insideFence(held, k, close).join('\n'));
          k = close;
        }
        const attributes = container[4] ? parseAttributes(container[4], index + 1, { commas: true, css: false }) : {};
        await emit(useComponent(used, attributes, where, { content: content.join('\n').replace(/^\n+|\n+$/g, ''), slots }, count(container[3])), used);
        index = end;
        continue;
      }
      const match = fence === null ? IMPORT_DIRECTIVE.exec(row) : null;
      if (!match) {
        lines.push(row);
        origins.push(origin ? origin(index + 1) : { file, line: index + 1 });
        continue;
      }
      const path = importPath(match[1]);
      if (!path) throw new MarkupError(`${where}: import takes one file path, as in [[import: parts/intro.zd]]`);
      const resolved = resolvePath(path, file);
      if (stack.includes(resolved) || resolved === '') throw new MarkupError(`${where}: ${resolved || path} imports itself`);
      if (stack.length >= maxDepth) throw new MarkupError(`${where}: imports nested deeper than ${maxDepth} files`);
      let imported: string;
      try {
        imported = await options.load(resolved);
      } catch (error) {
        throw new MarkupError(`${where}: cannot import ${resolved} (${(error as Error).message})`);
      }
      // Front matter lets the file open alone as a deck; imported, it takes the main document's settings.
      try {
        imported = splitFrontMatter(imported).body;
      } catch (error) {
        throw new MarkupError(`${resolved}: ${(error as Error).message}`);
      }
      await expand(imported, resolved, [...stack, resolved]);
    }
  };
  await expand(source, '', []);
  return { source: lines.join('\n'), origins };
}
