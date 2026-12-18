/**
 * Migrating decks to the current dialect. The former spellings are rewritten in the text: the colon
 * form of the relative placements (`below:#a`), attribute names with underscores (`font_size=`),
 * `return-to-parent`, `[[move_along: …]]` and `[[skip_next: …]]`, rates with underscores,
 * `style="color: …"`, `[[subslide: …]]`, targets written without `#`, `preview` on a `[[pdf: …]]`
 * (its first page always shows), a span inside text carrying a block's attributes, `::: element`
 * around anything but a table, `::: tiles` (now a `::: grid`), a count of waves on `wavy` (now
 * `wavy=true`: the waves keep their length), and settings written in camelCase. Each deck is then read before (its former spellings read in
 * legacy mode) and after (strictly): both readings must make the same document, or nothing is
 * written.
 *
 * A meaning that changed is rewritten only for a deck written for an earlier release, which
 * `from` names, since the rewrite cannot tell a deck it already rewrote: an include that stood by
 * its center (before 0.8.22: `at=center:(x,y)` now), and coordinates from the slide's center with y
 * upward (before 0.9.0: from its top-left corner with y downward now, and what a graph's or a
 * timeline's lines write in its frame, see corner.ts).
 */
import { MarkupParser } from './parser';
import { expandImports } from './imports';
import { MEANING_CHANGES, earlierRelease, normalizeStyles, readLegacy, setDeckColors, shownName, writtenBefore, type StyleSheet } from './ast';
import { formerDocument, formerText, textAnchors, usesBySize, type TextAnchors } from './corner';
import { resolveSettings, settingName } from './frontmatter.mjs';

/** A file's text after the migration, and how many of each former spelling it rewrote. */
export interface Migrated {
  text: string;
  changes: Record<string, number>;
}

const RELATIVE = '(?:(?:above|below)(?:[-_](?:left|right)[-_]of)?|(?:left|right)[-_]of|(?:left|right|top|bottom|baseline)[-_]aligned)';
const RATES = ['rush_into', 'rush_from', 'there_and_back', 'ease_in_out', 'ease_in', 'ease_out'];
const FLAGS = ['start_here', 'only_this', 'skip_return', 'focus_only', 'force_return'];

class Counter {
  readonly changes: Record<string, number> = {};
  add(rule: string, count = 1): void {
    if (count) this.changes[rule] = (this.changes[rule] ?? 0) + count;
  }
}

/** Replace with `pattern` and count the replacements under `rule`. */
function rewrite(text: string, pattern: RegExp, replace: (...groups: string[]) => string, rule: string, counter: Counter): string {
  return text.replace(pattern, (...match: string[]) => {
    const result = replace(...match);
    if (result !== match[0]) counter.add(rule);
    return result;
  });
}

/**
 * The attribute spellings of a piece of text that is no code, formula or quoted value: relative
 * placements with `=`, names with hyphens, flags, rates, `style=`.
 */
function attributeSpellings(text: string, counter: Counter): string {
  let out = text;
  out = rewrite(out, new RegExp(`(?<![\\w#.-])(${RELATIVE}):(?=#)`, 'g'), (_, name) => `${name.replace(/_/g, '-')}=`, 'below:#a is below=#a', counter);
  out = rewrite(out, /(?<![\w#./\\$-])return[-_]to[-_]parent=false(?![\w-])/g, () => 'skip-return', 'return-to-parent is force-return', counter);
  out = rewrite(out, /(?<![\w#./\\$-])return[-_]to[-_]parent(?:=true)?(?![\w-])/g, () => 'force-return', 'return-to-parent is force-return', counter);
  out = rewrite(out, new RegExp(`(?<=[\\s{,]|^)(${FLAGS.join('|')})(?=[\\s},\\]]|$)`, 'g'), (name) => name.replace(/_/g, '-'), 'names with hyphens', counter);
  out = rewrite(out, /(?<![\w#./\\$-])([a-z]+(?:_[a-z]+)+)(?==)/g, (name) => name.replace(/_/g, '-'), 'names with hyphens', counter);
  out = rewrite(out, new RegExp(`(?<=rate=)(${RATES.join('|')})(?![\\w-])`, 'g'), (rate) => rate.replace(/_/g, '-'), 'rates with hyphens', counter);
  out = rewrite(out, /(?<![\w#./\\$-])wavy=-?(?:\d+\.?\d*|\.\d+)(?![\w.])/g, () => 'wavy=true', 'wavy=true, the waves of a fixed length', counter);
  return out;
}

/** Apply `change` to the parts of a line that are not inline code, inline formulas or quoted values. */
function outsideLiterals(line: string, change: (text: string) => string): string {
  return line
    .split(/(`[^`]*`|\$[^$]*\$|"(?:[^"\\]|\\.)*")/)
    .map((part, index) => (index % 2 ? part : change(part)))
    .join('');
}

/** The tokens of an attribute list, `#id .class key=value`, quotes kept whole. */
function tokens(list: string): string[] {
  return list.match(/[^\s"']+(?:"[^"]*"|'[^']*')?[^\s"']*|"[^"]*"|'[^']*'/g) ?? [];
}

/** The keys of tokens, `id` for `#id` and `class` for `.class`. */
function keyOf(token: string): string {
  if (token.startsWith('#')) return 'id';
  if (token.startsWith('.')) return `.${token.slice(1)}`;
  return token.split('=', 1)[0].replace(/_/g, '-');
}

/** Two attribute lists as one, those of `over` winning. */
function mergeLists(under: string, over: string): string {
  const keep = tokens(over);
  const taken = new Set(keep.map(keyOf));
  return [...tokens(under).filter((token) => !taken.has(keyOf(token))), ...keep].join(' ');
}

/** The rewrites of one line of a slide's body (or a style line): directives, targets, attributes, a span inside text. */
function markupLine(line: string, counter: Counter): string {
  let out = line;
  out = rewrite(out, /\[\[(move|skip)_(along|next):/g, (_, a, b) => `[[${a}-${b}:`, 'directives with hyphens', counter);
  out = rewrite(out, /\[\[subslide:(\s*)/g, (_, space) => `[[include:${space}`, 'subslide is include', counter);
  // Targets with #: an include without one was a slide; show, hide, animate, move-along, effect, transform name elements.
  out = rewrite(out, /\[\[(include|show|hide|animate|move-along):(\s*)([a-z_][\w.-]*)(?=[\s,\]])/g, (_, kind, space, id) => `[[${kind}:${space}#${id}`, 'targets with #', counter);
  out = rewrite(out, /\[\[effect:(\s*)([\w-]+)(\s+)([A-Za-z_][\w.-]*)(?=[\s,\]])/g, (_, space, name, gap, id) => `[[effect:${space}${name}${gap}#${id}`, 'targets with #', counter);
  out = rewrite(out, /\[\[transform:(\s*)#?([\w.-]+)(\s*->\s*)#?([\w.-]+)/g, (_, space, from, arrow, to) => `[[transform:${space}#${from}${arrow}#${to}`, 'targets with #', counter);
  out = outsideLiterals(out, (text) => attributeSpellings(text, counter));
  // A PDF always shows its first page: its preview goes, with the space or comma before it.
  out = rewrite(out, /^(\s*\[\[pdf:.*?)(?:\s*,\s*|\s+)preview(?:=(?:true|false))?(?=[\s,\]])(.*\]\]\s*)$/, (_, head, rest) => `${head}${rest}`, 'no preview on a PDF', counter);
  out = rewrite(out, /style="\s*color\s*:\s*([^";]+?)\s*;?\s*"/g, (_, color) => `color=${color.replace(/\s+/g, '')}`, 'style= is color=', counter);
  // A span inside text that carried the block's attributes: they go at the end, after a space.
  const tail = /\]\{([^{}]*)\}\s*$/.exec(out);
  if (tail) {
    const close = tail.index;
    let depth = 0;
    let open = -1;
    for (let i = close; i >= 0; i -= 1) {
      if (out[i] === ']') depth += 1;
      else if (out[i] === '[') {
        depth -= 1;
        if (depth === 0) {
          open = i;
          break;
        }
      }
    }
    const inline = tokens(tail[1]).every((token) => ['color', 'underline'].includes(keyOf(token)));
    if (open > out.search(/\S/) && !inline && out[open - 1] !== '!') {
      out = `${out.slice(0, close + 1)} ${out.slice(close + 1)}`;
      counter.add('block attributes after a space');
    }
  }
  return out;
}

/** The settings of a YAML text (a front matter or a YAML file): keys with hyphens, style strings rewritten. */
export function migrateSettings(yaml: string, counter = new Counter()): Migrated {
  let section: string | null = null;
  const lines = yaml.split('\n').map((line) => {
    const top = /^([A-Za-z][\w-]*)(\s*:)(.*)$/.exec(line);
    if (top) {
      section = top[1];
      let name = /[A-Z]/.test(top[1]) ? settingName(top[1]) : top[1];
      if (name !== top[1]) counter.add('settings with hyphens');
      if (name === 'snippets') {
        name = 'components';
        counter.add('snippets folders are components folders');
      }
      section = name;
      return `${name}${top[2]}${top[3]}`;
    }
    const nested = /^(\s+)([A-Za-z][\w-]*)(\s*:)(.*)$/.exec(line);
    if (!nested) return line;
    if (section === 'layout' || section === 'presenter') {
      const name = /[A-Z]/.test(nested[2]) ? settingName(nested[2]) : nested[2];
      if (name !== nested[2]) counter.add('settings with hyphens');
      return `${nested[1]}${name}${nested[3]}${nested[4]}`;
    }
    if (section === 'styles') return `${nested[1]}${nested[2]}${nested[3]}${attributeSpellings(nested[4], counter)}`;
    return line;
  });
  return { text: lines.join('\n'), changes: counter.changes };
}

/** A ZoomDown file (a deck, an imported part, a theme): its front matter and its markup rewritten. */
/**
 * What a deck's text is migrated with: the styles its classes name, the release it was written
 * for (null when not known: then only former spellings are rewritten), and its default slide size
 * and text anchors, which its coordinates are measured with.
 */
export interface MarkupMigration {
  styles?: StyleSheet;
  from?: string | null;
  defaultSize?: readonly [number, number];
  anchors?: TextAnchors;
}

/** Whether a deck written for `from` keeps a meaning that changed in `release`. */
function before(from: string | null | undefined, release: string): boolean {
  return from !== null && from !== undefined && earlierRelease(from, release);
}

export function migrateMarkup(text: string, options: MarkupMigration = {}): Migrated {
  const counter = new Counter();
  let body = text;
  let front = '';
  const matter = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (matter) {
    front = `---\n${migrateSettings(matter[1], counter).text}\n---\n`;
    body = text.slice(matter[0].length);
  }
  const lines = body.split('\n');
  // The slides the file includes, which an animation names as it names an element.
  const included = new Set([...body.matchAll(/\[\[(?:include:\s*#|pdf:[^\]]*#)([\w.-]+)/g)].map((match) => match[1]));
  const out: string[] = [];
  let fence: string | null = null;
  let math = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();
    const code = /^(`{3,}|~{3,})(.*)$/.exec(trimmed);
    if (code) {
      if (fence === null) {
        fence = code[1];
        // The info line of a listing carries attributes.
        out.push(line.replace(/\{[^{}]*\}\s*$/, (list) => outsideLiterals(list, (part) => attributeSpellings(part, counter))));
        continue;
      }
      if (code[1][0] === fence[0] && code[1].length >= fence.length) fence = null;
      out.push(line);
      continue;
    }
    if (fence !== null) {
      out.push(line);
      continue;
    }
    if (math) {
      if (/^\$\$/.test(trimmed)) {
        math = false;
        out.push(line.replace(/\{[^{}]*\}\s*$/, (list) => attributeSpellings(list, counter)));
      } else out.push(line);
      continue;
    }
    if (/^\$\$/.test(trimmed) && !/^\$\$.*\$\$/.test(trimmed)) {
      math = true;
      out.push(line);
      continue;
    }
    // A theme's settings lines: layout:, presenter:, deck: with camelCase names.
    if (/^\s*(?:layout|presenter|deck)\s*:/.test(line)) {
      out.push(rewrite(line, /(?<=[\s:])([a-z]+[A-Z][A-Za-z]*)(?==)/g, (name) => settingName(name), 'settings with hyphens', counter));
      continue;
    }
    const spelled = markupLine(line, counter);
    out.push(before(options.from, MEANING_CHANGES.includeCorner) ? includeAnchor(spelled, counter, options.styles ?? {}, included) : spelled);
  }
  let rewritten = tilesBlocks(elementBlocks(out, counter), counter, options.styles ?? {});
  if (before(options.from, MEANING_CHANGES.cornerCoordinates)) {
    rewritten = formerText(rewritten, {
      defaultSize: options.defaultSize ?? [16, 9],
      anchors: options.anchors ?? textAnchors(undefined),
      styles: options.styles ?? {},
      count: (rule) => counter.add(rule),
    });
  }
  rewritten = snippetsAsComponents(rewritten, counter);
  return { text: front + rewritten.join('\n'), changes: counter.changes };
}

/**
 * Snippets as the components that replace them: `::: snippet name` as `::: component name {…}`, the
 * defaults of its `{{key|default}}` placeholders in the braces (`{{key}}` in the body), and
 * `[[snippet: name …]]` as `[[name: …]]`. A use's arguments are all the snippet's placeholders, so
 * none goes on the element: those that fill none, which the snippet left aside, go.
 */
function snippetsAsComponents(lines: string[], counter: Counter): string[] {
  const out = [...lines];
  const placeholders = new Map<string, Set<string>>();
  let fence: string | null = null;
  for (let index = 0; index < out.length; index += 1) {
    const listing = /^\s*(`{3,}|~{3,})/.exec(out[index]);
    if (listing) fence = fence === null ? listing[1] : listing[1][0] === fence[0] && listing[1].length >= fence.length ? null : fence;
    if (fence !== null) continue;
    const opening = /^(\s*)(:{3,})\s*snippet\s+([A-Za-z_][\w-]*)\s*$/.exec(out[index]);
    if (!opening) continue;
    let depth = 1;
    let end = index + 1;
    for (; end < out.length; end += 1) {
      const inner = /^\s*(:{3,})\s*(\S*)/.exec(out[end]);
      if (!inner) continue;
      depth += inner[2] ? 1 : -1;
      if (depth === 0) break;
    }
    const defaults = new Map<string, string>();
    const keys = new Set<string>();
    for (let k = index + 1; k < end; k += 1) {
      out[k] = out[k].replace(/\{\{\s*([A-Za-z_][\w-]*)\s*(?:\|([^}]*))?\}\}/g, (_whole, key: string, fallback: string | undefined) => {
        keys.add(key);
        if (fallback !== undefined) {
          const value = fallback.trim();
          if (defaults.has(key) && defaults.get(key) !== value) counter.add('snippet default differs between its uses: check the component');
          if (!defaults.has(key)) defaults.set(key, value);
        }
        return `{{${key}}}`;
      });
    }
    placeholders.set(opening[3], keys);
    const list = [...defaults].map(([key, value]) => `${key}=${/^[^\s"]+$/.test(value) ? value : `"${value.replace(/"/g, '\\"')}"`}`).join(' ');
    out[index] = `${opening[1]}${opening[2]} component ${opening[3]}${list ? ` {${list}}` : ''}`;
    counter.add('snippet is a component');
    index = end;
  }
  fence = null;
  for (let index = 0; index < out.length; index += 1) {
    const listing = /^\s*(`{3,}|~{3,})/.exec(out[index]);
    if (listing) fence = fence === null ? listing[1] : listing[1][0] === fence[0] && listing[1].length >= fence.length ? null : fence;
    if (fence !== null) continue;
    const use = /^(\s*)\[\[snippet:\s*([A-Za-z_][\w-]*)\s*(.*?)\]\]\s*$/.exec(out[index]);
    if (!use) continue;
    const [, indent, name, rest] = use;
    const keys = placeholders.get(name);
    let args = rest;
    if (keys) {
      // Arguments that fill no placeholder were left aside by the snippet; on a component they would go on its element.
      const tokens = args.match(/[^\s,"=]+=(?:"[^"]*"|[^\s,]*)|[^\s,"]+|"[^"]*"/g) ?? [];
      const kept = tokens.filter((token) => keys.has(token.replace(/^#/, 'id ').split(/[= ]/)[0]) || (token.startsWith('#') && keys.has('id')));
      if (kept.length !== tokens.length) counter.add('snippet argument that filled nothing dropped');
      args = kept.join(' ');
    }
    out[index] = `${indent}[[${name}:${args ? ` ${args}` : ''}]]`;
    counter.add('snippet use is a component use');
  }
  return out;
}

/**
 * `::: tiles` as the `::: grid` that replaces it: `cols` and `width` as `columns` and `column-width`
 * (columns as wide as their tiles without a width), `buff` as `gap`, the classes' share of these
 * written out (the deck's `styles` give it), and a `height` on each include without a size.
 */
function tilesBlocks(lines: string[], counter: Counter, styles: StyleSheet): string[] {
  const out = [...lines];
  const POSITION = /^(?:x|y|anchor|at|dx|dy|step|hide|verdict-.+|(?:above|below)(?:-(?:left|right)-of)?|(?:left|right)-of|(?:left|right|top|bottom|baseline)-aligned)$/;
  for (let index = 0; index < out.length; index += 1) {
    const opening = /^(\s*)(:{3,})\s*tiles(?:\s*\{([^{}]*)\})?\s*$/.exec(out[index]);
    if (!opening) continue;
    let end = index + 1;
    while (end < out.length && !new RegExp(`^\\s*${opening[2]}\\s*$`).test(out[end])) end += 1;
    if (end >= out.length) continue;
    const includes = out.slice(index + 1, end).flatMap((line, k) => (/^\s*\[\[include:/.test(line) ? [index + 1 + k] : []));
    const written = tokens(opening[3] ?? '');
    const values = new Map<string, string>();
    const kept: string[] = [];
    for (const token of written) {
      if (token.startsWith('.')) {
        const style = styles[token.slice(1)];
        if (!style) {
          kept.push(token);
          counter.add('tiles class kept: check the grid');
          continue;
        }
        // A class gave tiles what they take; the grid takes it written out.
        for (const [key, value] of Object.entries(style)) {
          const name = shownName(key);
          if (['cols', 'buff', 'width', 'height'].includes(name) || POSITION.test(name)) {
            if (!written.some((other) => keyOf(other) === name) && !values.has(name)) values.set(name, value);
          }
        }
        continue;
      }
      const key = keyOf(token);
      if (['cols', 'buff', 'width', 'height'].includes(key)) values.set(key, token.slice(key.length + 1));
      else kept.push(token);
    }
    for (const [key, value] of values) if (!['cols', 'buff', 'width', 'height'].includes(key)) kept.push(`${key}=${value}`);
    const count = values.has('cols') ? Number(values.get('cols')) : includes.length;
    const grid = [...kept];
    if (values.has('width')) grid.push(`columns=${count}`, `column-width=${values.get('width')}`);
    else grid.push(`columns="${Array.from({ length: count }, () => 'auto').join(' ')}"`);
    if (values.has('buff')) grid.push(`gap=${values.get('buff')}`);
    if (values.has('height') && !values.has('width')) {
      for (const at of includes) {
        if (/\b(?:width|height)=/.test(out[at])) continue;
        out[at] = out[at].replace(/\]\]\s*$/, ` height=${values.get('height')}]]`);
      }
    }
    out[index] = `${opening[1]}${opening[2]} grid {${grid.join(' ')}}`;
    counter.add('tiles is a grid');
  }
  return out;
}

/**
 * The attributes of an include (or of an animation of one) placed by `x`, `y` or `at=` without an
 * anchor of its own, which stood by its center before its top-left corner became its default,
 * written to say so: `x=1 y=2` as `at=center:(1,2)`, `at=(1,2)` as `at=center:(1,2)`, `at=#a` as
 * `at=center:#a`, one coordinate beside a relative placement with `anchor=center`; null when it
 * needs nothing (an anchor of its own or from a class, `at=#TOPLEFT` and the other corners).
 */
function formerCenter(list: string, styles: StyleSheet, separator: string): string | null {
  const token = (key: string) => new RegExp(`(?<![\\w.-])${key}=(\\([^)]*\\)|"[^"]*"|[^\\s,\\]]+)`).exec(list);
  if (token('anchor')) return null;
  for (const match of list.matchAll(/(?:^|[\s,])\.([A-Za-z_][\w-]*)/g)) if (styles[match[1]]?.anchor !== undefined) return null;
  const at = token('at');
  if (at) {
    if (/^[a-z-]+:/.test(at[1]) || /^#(?:TOPLEFT|TOPRIGHT|BOTTOMLEFT|BOTTOMRIGHT)$/.test(at[1])) return null;
    return `${list.slice(0, at.index)}at=center:${at[1]}${list.slice(at.index + at[0].length)}`;
  }
  const [x, y] = [token('x'), token('y')];
  if (!x && !y) return null;
  if (x && y && !new RegExp(`(?<![\\w.-])${RELATIVE}=`).test(list)) {
    const [first, second] = x.index < y.index ? [x, y] : [y, x];
    // The later one goes with the space or comma before it; the earlier one becomes the point.
    const before = /(?:\s*,\s*|\s+)$/.exec(list.slice(0, second.index))?.[0] ?? '';
    const cut = second.index - before.length;
    const kept = `${list.slice(0, cut)}${list.slice(second.index + second[0].length)}`;
    return `${kept.slice(0, first.index)}at=center:(${x[1]},${y[1]})${kept.slice(first.index + first[0].length)}`;
  }
  return `${list.trimEnd()}${separator}anchor=center`;
}

/** An include, or an animation of one, that stood by its center: it says so now (see formerCenter). */
function includeAnchor(line: string, counter: Counter, styles: StyleSheet, included: Set<string>): string {
  const animate = /^(\s*\[\[animate:\s*#([\w.-]+))(.*?)(\]\]\s*)$/.exec(line);
  if (animate) {
    if (!included.has(animate[2])) return line;
    const now = formerCenter(animate[3], styles, ', ');
    if (now === null) return line;
    counter.add('include animated by its center: center written');
    return `${animate[1]}${now}${animate[4]}`;
  }
  const directive = /^(\s*\[\[(?:include|pdf):)(.*?)(\]\]\s*)$/.exec(line);
  if (!directive) return line;
  const now = formerCenter(directive[2], styles, ' ');
  if (now === null) return line;
  counter.add('include by its center: center written');
  return `${directive[1]}${now}${directive[3]}`;
}

/** `::: element` around anything but a table: the block takes the wrapper's attributes itself. */
function elementBlocks(lines: string[], counter: Counter): string[] {
  const out = [...lines];
  for (let index = 0; index < out.length; index += 1) {
    const opening = /^(\s*)(:{3,})\s*element(?:\s*\{([^{}]*)\})?\s*$/.exec(out[index]);
    if (!opening) continue;
    let end = index + 1;
    while (end < out.length && !new RegExp(`^\\s*${opening[2]}\\s*$`).test(out[end])) end += 1;
    if (end >= out.length) continue;
    const inner = out.slice(index + 1, end);
    const first = inner.findIndex((line) => line.trim());
    const last = inner.length - 1 - [...inner].reverse().findIndex((line) => line.trim());
    if (first < 0 || inner[first].trim().startsWith('|')) continue;
    const list = opening[3] ?? '';
    const block = [...inner];
    const end0 = block[last];
    const head = block[first].trim();
    if (/^(`{3,}|~{3,})/.test(head)) {
      // A listing: on its opening fence.
      const fenceLine = block[first];
      const own = /\{([^{}]*)\}\s*$/.exec(fenceLine);
      block[first] = own ? `${fenceLine.slice(0, own.index)}{${mergeLists(own[1], list)}}` : `${fenceLine.trimEnd()} {${list}}`;
    } else if (/^\$\$/.test(head)) {
      // A formula: after its closing $$.
      block[last] = `${end0.trimEnd()} {${list}}`;
    } else {
      // A paragraph, a heading, an image: at its end.
      const own = /\{([^{}]*)\}\s*$/.exec(end0);
      block[last] = own && !/\]\{[^{}]*\}\s*$/.test(end0) ? `${end0.slice(0, own.index).trimEnd()} {${mergeLists(own[1], list)}}` : `${end0.trimEnd()} {${list}}`;
    }
    // The wrapper's fences become blank lines: the lines after keep their numbers, and so the ids made
    // from them (graph-120, align-88-1), which the deck may reference.
    out.splice(index, end - index + 1, '', ...(list ? block : inner), '');
    counter.add('element only around tables');
  }
  return out;
}

/** What reading a deck needs: its files' texts by path, and how paths join. */
export interface DeckFiles {
  read(path: string): Promise<string>;
  join(base: string, path: string): string;
  dirname(path: string): string;
}

/** A deck read as the player reads it: its settings and its document, as JSON. */
async function readDeck(path: string, files: DeckFiles, legacy: boolean, from: string | null = null): Promise<string> {
  const { settings, document } = await parseDeck(path, files, legacy, from);
  // Source lines aside: a migration may move them (an element wrapper's two lines go). The styles
  // count as the document applies them: their spelling in the settings may change. Attributes in
  // any order.
  return JSON.stringify({ settings: { ...settings, styles: undefined }, document }, (key, value) => {
    if (key === 'line') return undefined;
    if (value && typeof value === 'object' && !Array.isArray(value)) return Object.fromEntries(Object.keys(value).sort().map((name) => [name, value[name]]));
    return value;
  });
}

/** A deck's settings and document, as the player reads them. */
async function parseDeck(path: string, files: DeckFiles, legacy: boolean, from: string | null = null): Promise<{ settings: Record<string, unknown>; document: ReturnType<MarkupParser['parse']>; styles: StyleSheet }> {
  const text = await files.read(path);
  const { settings, body } = await resolveSettings(text, path, { read: files.read, join: (base: string, relative: string) => files.join(files.dirname(base), relative), legacy });
  const dir = files.dirname(path);
  const folder = (kind: string) => async (name: string) => {
    try {
      return { text: await files.read(files.join(dir, `${kind}/${name}.zd`)), file: `${kind}/${name}.zd` };
    } catch {
      return null;
    }
  };
  // Read as written before (its snippets snippets), or as the player reads it now.
  const source = (await expandImports(body, { load: async (relative: string) => files.read(files.join(dir, relative)), component: folder('components'), snippet: folder('snippets'), legacy })).source;
  const parse = () => {
    setDeckColors((settings.colors ?? {}) as Record<string, string>);
    const styles: StyleSheet = normalizeStyles((settings.styles ?? {}) as Record<string, string>);
    const layout = (settings.layout ?? {}) as { steps?: 'explicit' | 'sequential' };
    const document = new MarkupParser().parse(source, { styles, steps: layout.steps });
    // Written with coordinates from the slide's center: read as they are written now.
    if (writtenBefore(MEANING_CHANGES.cornerCoordinates)) formerDocument(document, deckSize(settings as Record<string, unknown>), textAnchors(settings.layout as { textAnchor?: string } | undefined));
    // The styles its classes name: the settings', then its own `::: styles` blocks'.
    const own = /^\s*:{3,}\s*styles\s*$/m.test(source) ? MarkupParser.parseStyles(source) : {};
    return { settings: settings as Record<string, unknown>, document, styles: { ...styles, ...own } };
  };
  return legacy ? readLegacy(parse, from) : parse();
}

/** A deck's default slide size. */
function deckSize(settings: Record<string, unknown>): readonly [number, number] {
  const size = (settings.layout as { defaultSlideSize?: [number, number] } | undefined)?.defaultSlideSize;
  return size ?? [16, 9];
}

/** Where two readings first differ, with some context, or null when they are the same. */
function difference(before: string, after: string): string | null {
  if (before === after) return null;
  let at = 0;
  while (before[at] === after[at]) at += 1;
  return `…${before.slice(Math.max(0, at - 60), at + 60)}… became …${after.slice(Math.max(0, at - 60), at + 60)}…`;
}

/** The outcome of migrating a set of files: what changed in each, and whether each deck reads the same. */
export interface MigrationReport {
  files: Array<{ path: string; changes: Record<string, number>; changed: boolean }>;
  decks: Array<{ path: string; error: string | null }>;
}

/**
 * Migrate `paths` together (a deck with its parts, its snippets and the YAML it extends): each file
 * is rewritten, each deck among them is read before and after, and the files are written only when
 * every deck reads the same (or `check` is false).
 */
export async function migrateFiles(paths: string[], files: DeckFiles & { write(path: string, text: string): Promise<void> }, check = true, from: string | null = null): Promise<MigrationReport> {
  const before = new Map<string, string>();
  const after = new Map<string, string>();
  const report: MigrationReport = { files: [], decks: [] };
  // The styles the decks among the files use, which a former `::: tiles` may name, and the size
  // and text anchors their coordinates are measured with (the first deck's, for its parts).
  const styles: StyleSheet = {};
  let measures: { defaultSize: readonly [number, number]; anchors: TextAnchors } | null = null;
  for (const path of paths) {
    if (/\.ya?ml$/i.test(path) || !/^\s*:{3,}\s*slide\s/m.test(await files.read(path))) continue;
    try {
      const deck = await parseDeck(path, files, true, from);
      Object.assign(styles, deck.styles);
      measures ??= { defaultSize: deckSize(deck.settings as Record<string, unknown>), anchors: textAnchors(deck.settings.layout as { textAnchor?: string } | undefined) };
    } catch {
      // A deck that does not read now is reported by the check below.
    }
  }
  // A part imported inside slides of one size is written in their coordinates.
  const partSizes = new Map<string, string | null>();
  for (const path of paths) {
    if (/\.ya?ml$/i.test(path)) continue;
    const text = await files.read(path);
    for (const [part, size] of usesBySize(text.split('\n'), measures?.defaultSize ?? [16, 9], /\[\[import:\s*([^\]\s]+)\s*\]\]/g).uses) {
      const resolved = files.join(files.dirname(path), part);
      partSizes.set(resolved, partSizes.has(resolved) && partSizes.get(resolved) !== size ? null : size);
    }
  }
  for (const path of paths) {
    const text = await files.read(path);
    const imported = partSizes.get(path);
    const size = imported && imported !== 'deck' ? (imported.split('x').map(Number) as [number, number]) : measures?.defaultSize;
    const migrated = /\.ya?ml$/i.test(path) ? migrateSettings(text) : migrateMarkup(text, { styles, from, ...(measures ?? {}), ...(size ? { defaultSize: size } : {}) });
    before.set(path, text);
    after.set(path, migrated.text);
    report.files.push({ path, changes: migrated.changes, changed: migrated.text !== text });
  }
  const reading = (texts: Map<string, string>): DeckFiles => ({ ...files, read: async (path) => texts.get(path) ?? files.read(path) });
  if (check) {
    for (const path of paths) {
      if (/\.ya?ml$/i.test(path) || !/^\s*:{3,}\s*slide\s/m.test(after.get(path) as string)) continue;
      let error: string | null;
      try {
        error = difference(await readDeck(path, reading(before), true, from), await readDeck(path, reading(after), false));
      } catch (problem) {
        error = (problem as Error).message;
      }
      report.decks.push({ path, error });
    }
  }
  if (report.decks.every((deck) => deck.error === null)) {
    for (const entry of report.files) if (entry.changed) await files.write(entry.path, after.get(entry.path) as string);
  }
  return report;
}
