/**
 * A parsed deck as data: what an export carries in place of the deck's markup. It holds the parsed
 * records (slides, elements, includes, directives), what the parser knows about them by identity,
 * and the file and line every line of the expanded markup came from, which errors and the stops'
 * sources name. The markup's own text does not travel: neither its comments nor the way it is written.
 */
import { ActionSpec, AlignSpec, CodeSlideSpec, ElementSpec, EventSpec, GroupSpec, IncludeSpec, LayoutSpec, MarkupDocument, NextSpec, SkipNextSpec, SlideSpec, SPEC_TABLES, TableSpec } from './ast';
import type { LineOrigin } from './imports';

/** The record classes a parsed document is made of, by the name the data gives them. */
const CLASSES: Record<string, { prototype: object }> = {
  ActionSpec, AlignSpec, CodeSlideSpec, ElementSpec, EventSpec, GroupSpec, IncludeSpec, LayoutSpec, MarkupDocument, NextSpec, SkipNextSpec, SlideSpec, TableSpec,
};

/** A value as the data holds it: as it is, or the index of an object, undefined, or a number JSON cannot write. */
type Encoded = string | number | boolean | null | { r: number } | { u: 1 } | { n: string };

/** An object of the document: its kind (`Object`, `Array`, `Map`, `Set` or a record class) and its contents. */
type Entry = [kind: string, contents: unknown[]];

/** A deck parsed ahead of time, as `compileMarkupDeck` makes it and `markupDeck` reads it (`compiled`). */
export interface CompiledDeck {
  /** The version of this form, which a player that reads another one refuses. */
  format: 1;
  /** The objects of the parsed document, the document itself first. */
  objects: Entry[];
  /** The identity tables of the parser (`SPEC_TABLES`), each as pairs of an object's index and its value. */
  tables: Record<string, Array<[number, Encoded]>>;
  /** Where the lines of the expanded markup come from: runs of lines of one file, `[file, first line, count]`. */
  origins: Array<[string, number, number]>;
  /** Whether the markup has a `$`, for which the formula renderer starts loading with the deck. */
  math: boolean;
}

/** The name of the record class of `value`, or null for a plain object. */
function className(value: object): string | null {
  const prototype = Object.getPrototypeOf(value);
  if (prototype === Object.prototype || prototype === null) return null;
  for (const [name, record] of Object.entries(CLASSES)) if (record.prototype === prototype) return name;
  throw new Error(`A parsed deck holds a ${prototype?.constructor?.name ?? 'value'} object, which it cannot carry as data`);
}

/** The parsed document and the parser's identity tables as data, objects shared where the document shares them. */
export function encodeDocument(document: MarkupDocument): Pick<CompiledDeck, 'objects' | 'tables'> {
  const index = new Map<object, number>();
  const list: object[] = [];
  const objects: Entry[] = [];
  const encode = (value: unknown): Encoded => {
    if (value === undefined) return { u: 1 };
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
    if (typeof value === 'number') return Number.isFinite(value) && !Object.is(value, -0) ? value : { n: Object.is(value, -0) ? '-0' : String(value) };
    if (typeof value !== 'object') throw new Error(`A parsed deck holds a ${typeof value}, which it cannot carry as data`);
    let at = index.get(value);
    if (at === undefined) {
      at = list.length;
      index.set(value, at);
      list.push(value);
    }
    return { r: at };
  };
  const tables: CompiledDeck['tables'] = Object.fromEntries(Object.keys(SPEC_TABLES).map((name) => [name, []]));
  encode(document);
  // The list grows as objects name others; each is written once, then looked up in the tables.
  for (let at = 0; at < list.length; at++) {
    const value = list[at];
    // What the data would leave behind is refused rather than lost: symbol keys, hidden properties,
    // properties of an array, a map or a set besides its items.
    const keys = Object.getOwnPropertyNames(value);
    if (Object.getOwnPropertySymbols(value).length) throw new Error('A parsed deck holds an object with symbol keys, which it cannot carry as data');
    if (Array.isArray(value)) {
      if (keys.length !== value.length + 1 || Object.keys(value).length !== value.length) throw new Error('A parsed deck holds a list with properties or holes, which it cannot carry as data');
      objects.push(['Array', value.map(encode)]);
    } else if (value instanceof Map || value instanceof Set) {
      if (keys.length) throw new Error('A parsed deck holds a map or set with properties, which it cannot carry as data');
      if (value instanceof Map) objects.push(['Map', [...value].map(([key, item]) => [encode(key), encode(item)])]);
      else objects.push(['Set', [...value].map(encode)]);
    } else {
      if (keys.length !== Object.keys(value).length) throw new Error('A parsed deck holds an object with hidden properties, which it cannot carry as data');
      const kind = className(value) ?? 'Object';
      for (const key of keys) {
        const accessor = Object.getOwnPropertyDescriptor(value, key);
        if (accessor && !('value' in accessor)) throw new Error(`A parsed deck holds a ${kind} whose ${key} is computed, which it cannot carry as data`);
      }
      objects.push([kind, Object.entries(value).map(([key, item]) => [key, encode(item)])]);
    }
    for (const [name, table] of Object.entries(SPEC_TABLES)) {
      if (table.has(value)) tables[name].push([at, encode(table.get(value))]);
    }
  }
  return { objects, tables };
}

/**
 * The parsed document again, from its data: new objects, shared where they were, and the parser's
 * identity tables filled for them. `basePath` is the document's address where it is shown now.
 */
export function decodeDocument(compiled: CompiledDeck, basePath = ''): MarkupDocument {
  if (compiled?.format !== 1) throw new Error('This deck was prepared by another version of ZoomDown: export it again');
  const shells = compiled.objects.map(([kind]): object => {
    if (kind === 'Array') return [];
    if (kind === 'Map') return new Map();
    if (kind === 'Set') return new Set();
    if (kind === 'Object') return {};
    if (!Object.prototype.hasOwnProperty.call(CLASSES, kind)) throw new Error(`This deck holds a record ZoomDown does not know (${kind}): export it again`);
    return Object.create(CLASSES[kind].prototype) as object;
  });
  const decode = (value: unknown): unknown => {
    if (value === null || typeof value !== 'object') return value;
    if ('r' in value) return shells[(value as { r: number }).r];
    if ('u' in value) return undefined;
    return Number((value as { n: string }).n);
  };
  compiled.objects.forEach(([, contents], at) => {
    const shell = shells[at];
    if (Array.isArray(shell)) for (const item of contents) shell.push(decode(item));
    else if (shell instanceof Map) for (const [key, item] of contents as Array<[unknown, unknown]>) shell.set(decode(key), decode(item));
    else if (shell instanceof Set) for (const item of contents) shell.add(decode(item));
    else {
      for (const [key, item] of contents as Array<[string, unknown]>) {
        Object.defineProperty(shell, key, { value: decode(item), writable: true, enumerable: true, configurable: true });
      }
    }
  });
  for (const [name, pairs] of Object.entries(compiled.tables)) {
    const table = (SPEC_TABLES as Record<string, WeakMap<object, unknown>>)[name];
    if (!table) throw new Error(`This deck holds a table ZoomDown does not know (${name}): export it again`);
    for (const [at, value] of pairs) table.set(shells[at], decode(value));
  }
  const document = shells[0] as MarkupDocument;
  Object.defineProperty(document, 'basePath', { value: basePath, writable: true, enumerable: true, configurable: true });
  return document;
}

/** The origins of the lines as runs of lines of one file. */
export function encodeOrigins(origins: readonly LineOrigin[]): CompiledDeck['origins'] {
  const runs: CompiledDeck['origins'] = [];
  for (const { file, line } of origins) {
    const last = runs[runs.length - 1];
    if (last && last[0] === file && last[1] + last[2] === line) last[2] += 1;
    else runs.push([file, line, 1]);
  }
  return runs;
}

/** The origin of every line again, from its runs. */
export function decodeOrigins(runs: CompiledDeck['origins']): LineOrigin[] {
  return runs.flatMap(([file, first, count]) => Array.from({ length: count }, (_, offset) => ({ file, line: first + offset })));
}
