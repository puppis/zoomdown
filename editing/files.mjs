/**
 * What the setup scripts do to files outside ZoomDown: links to folders of this copy, and blocks
 * of text between two marker lines in a configuration file. Each step can run again without
 * changing what is already in place, and each one can be undone.
 */
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';

/** A free name for `path`: itself, or with -2, -3… after it. */
export function freeName(path) {
  if (!existsSync(path)) return path;
  for (let n = 2; ; n++) if (!existsSync(`${path}-${n}`)) return `${path}-${n}`;
}

/** Whether `a` and `b` are the same folder once links are followed. */
function same(a, b) {
  try {
    return realpathSync(a) === realpathSync(b);
  } catch {
    return false;
  }
}

/**
 * The file that marks a copy the setup made where it could make no link: the setup replaces such a
 * copy on each run, so that it follows the files of ZoomDown, and takes it away on --remove.
 */
export const COPY_MARK = '.zoomdown-copy';

/** Whether `folder` is a copy the setup made (not a link, not a folder of the user's). */
export function setupCopy(folder) {
  try {
    return !lstatSync(folder).isSymbolicLink() && existsSync(join(folder, COPY_MARK));
  } catch {
    return false;
  }
}

/** Link `source` at `target`; where links cannot be made, copy it instead, marked as the setup's. */
function makeLink(source, target, { link = symlinkSync } = {}) {
  mkdirSync(dirname(target), { recursive: true });
  try {
    link(source, target, process.platform === 'win32' ? 'junction' : 'dir');
    return 'linked';
  } catch {
    cpSync(source, target, { recursive: true });
    writeFileSync(join(target, COPY_MARK), 'A copy made by the ZoomDown setup, which could make no link here. The setup replaces it on\neach run: change the files in ZoomDown, then run the setup again.\n');
    return 'copied';
  }
}

/**
 * Put at `target` a link to the folder `source`. A link to another place is replaced. A copy the
 * setup made is replaced too: by a link if one can be made now, else by a fresh copy. A folder for
 * which `ours(folder)` holds, an older copy made by hand, is moved to `aside` (or the next free name
 * after it); any other folder stops the setup with an error. `link` makes the link (for the tests).
 * Returns what happened: `kept`, `linked`, `copied`, `refreshed` (a fresh copy over the setup's
 * own), or `relinked` / `moved` with `from`.
 */
export function placeLink(source, target, { ours = () => false, aside = `${target}.previous`, link = symlinkSync } = {}) {
  let stat = null;
  try {
    stat = lstatSync(target);
  } catch {
    /* nothing there yet */
  }
  if (!stat) return { action: makeLink(source, target, { link }), target };
  if (setupCopy(target)) {
    rmSync(target, { recursive: true, force: true });
    const action = makeLink(source, target, { link });
    return { action: action === 'linked' ? 'linked' : 'refreshed', target };
  }
  if (stat.isSymbolicLink()) {
    if (same(target, source)) return { action: 'kept', target };
    const from = resolve(dirname(target), readlinkSync(target));
    unlinkSync(target);
    const action = makeLink(source, target, { link });
    return { action: action === 'linked' ? 'relinked' : action, target, from };
  }
  if (stat.isDirectory() && ours(target)) {
    const from = freeName(aside);
    mkdirSync(dirname(from), { recursive: true });
    renameSync(target, from);
    const action = makeLink(source, target, { link });
    return { action: action === 'linked' ? 'moved' : action, target, from };
  }
  throw new Error(`${target} exists and is not ZoomDown's: move it away, then run this again.`);
}

/**
 * Take away the link at `target` when it leads to `source` (or nowhere), or the copy the setup made
 * there. Copies made by hand and other links stay.
 */
export function removeLink(source, target) {
  let stat = null;
  try {
    stat = lstatSync(target);
  } catch {
    return { action: 'absent', target };
  }
  if (stat.isSymbolicLink() && (same(target, source) || !existsSync(target))) {
    unlinkSync(target);
    return { action: 'removed', target };
  }
  if (setupCopy(target)) {
    rmSync(target, { recursive: true, force: true });
    return { action: 'removed', target };
  }
  return { action: 'left', target };
}

/**
 * Where the link at `target` leads when that is not `source`: another copy of ZoomDown's files,
 * such as a full copy next to the app (or a place gone). Null when `target` is no link, or a link
 * to `source`.
 */
export function linkedElsewhere(source, target) {
  try {
    if (!lstatSync(target).isSymbolicLink()) return null;
  } catch {
    return null;
  }
  return same(target, source) ? null : resolve(dirname(target), readlinkSync(target));
}

/** Whether `target` is a link to `source`. */
export function linksTo(source, target) {
  try {
    return lstatSync(target).isSymbolicLink() && same(target, source);
  } catch {
    return false;
  }
}

/** `text` with `body` between the lines `begin` and `end`: replaced where they are, else appended. */
export function withBlock(text, body, begin, end) {
  const block = `${begin}\n${body.trim()}\n${end}\n`;
  const start = text.indexOf(begin);
  const stop = text.indexOf(end, start);
  if (start >= 0 && stop >= 0) return text.slice(0, start) + block + text.slice(stop + end.length).replace(/^\r?\n/, '');
  if (!text.trim()) return block;
  return `${text.replace(/\s*$/, '')}\n\n${block}`;
}

/** `text` without the block between `begin` and `end`. */
export function withoutBlock(text, begin, end) {
  const start = text.indexOf(begin);
  const stop = text.indexOf(end, start);
  if (start < 0 || stop < 0) return text;
  const before = text.slice(0, start).replace(/\s*$/, '');
  const after = text.slice(stop + end.length).replace(/^\s*/, '');
  if (before && after) return `${before}\n\n${after}`;
  const rest = before || after;
  return rest ? `${rest.replace(/\s*$/, '')}\n` : '';
}

/** Whether the file `file` holds the block that starts with `begin`. */
export function hasBlock(file, begin) {
  return existsSync(file) && readFileSync(file, 'utf8').includes(begin);
}

/** Add or update the block in the file `file`. Returns `added`, `updated` or `kept`. */
export function writeBlock(file, body, begin, end) {
  const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const next = withBlock(text, body, begin, end);
  if (next === text) return 'kept';
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, next);
  return text.includes(begin) ? 'updated' : 'added';
}

/** Take the block out of the file `file`. Returns `removed` or `absent`. */
export function removeBlock(file, begin, end) {
  if (!existsSync(file)) return 'absent';
  const text = readFileSync(file, 'utf8');
  const next = withoutBlock(text, begin, end);
  if (next === text) return 'absent';
  writeFileSync(file, next);
  return 'removed';
}

/** The full path of the program `name` on the PATH, or null. */
export function onPath(name, env = process.env) {
  // On Windows, what PATHEXT names first: npm also writes an extensionless shell script, which Windows cannot run.
  const extensions = process.platform === 'win32' ? [...(env.PATHEXT || '.EXE;.CMD;.BAT').split(';'), ''] : [''];
  for (const dir of (env.PATH || env.Path || '').split(delimiter)) {
    if (!dir) continue;
    for (const extension of extensions) {
      const path = join(dir, name + extension);
      try {
        if (existsSync(path) && !lstatSync(path).isDirectory()) return path;
      } catch {
        /* unreadable */
      }
    }
  }
  return null;
}

/** `path` with the home folder written as `~`. */
export function short(path, home) {
  return home && (path === home || path.startsWith(`${home}/`) || path.startsWith(`${home}\\`)) ? `~${path.slice(home.length)}` : path;
}

/**
 * Whether to color what goes to `stream`: only a terminal, and only when NO_COLOR is unset or
 * empty (https://no-color.org), so that logs, CI and redirected output stay plain.
 */
export function colorEnabled(stream = process.stdout, env = process.env) {
  return Boolean(stream?.isTTY) && !env.NO_COLOR;
}

const STYLES = { green: ['\u001b[32m', '\u001b[39m'], yellow: ['\u001b[33m', '\u001b[39m'], bold: ['\u001b[1m', '\u001b[22m'] };

/** `text` in the ANSI `styles` (green, yellow, bold) when `color` holds, else as it is. */
export function paint(text, styles, color) {
  if (!color || !text) return text;
  return styles.reduce((inner, style) => `${STYLES[style][0]}${inner}${STYLES[style][1]}`, text);
}

/** Something done (set up, linked, added): green. */
export function doneText(text, color) {
  return paint(text, ['green'], color);
}

/** Something left to the user (a step by hand, a missing program, a restart): bold yellow. */
export function todoText(text, color) {
  return paint(text, ['yellow', 'bold'], color);
}

/**
 * The questions a setup asks before it changes anything outside ZoomDown, answered in the
 * terminal: `confirm(question, prefix)` writes the question after `prefix` (by default the one
 * given here), waits for the answer and
 * resolves true for yes (y, yes or just Enter) and false for no (n, no). With no terminal to answer
 * in (input from a file or a pipe, as in CI), it writes the question with "no" and resolves false;
 * `skipped()` counts those, so that the caller can say how to answer them. `close()` lets the
 * process end.
 */
export function asker({ input = process.stdin, output = process.stdout, prefix = '  ', createInterface = null } = {}) {
  let lines = null;
  let skipped = 0;
  const confirm = async (question, before = prefix) => {
    if (!input.isTTY) {
      skipped += 1;
      output.write(`${before}${question} No terminal to answer in: no.\n`);
      return false;
    }
    if (!lines) {
      const make = createInterface ?? (await import('node:readline/promises')).createInterface;
      lines = make({ input, output });
      // Ctrl+C at a question stops the setup, as it does anywhere else.
      lines.on('SIGINT', () => {
        output.write('\n');
        process.exit(130);
      });
    }
    for (;;) {
      const answer = (await lines.question(`${before}${question} [Y/n] `)).trim().toLowerCase();
      if (!answer || answer === 'y' || answer === 'yes') return true;
      if (answer === 'n' || answer === 'no') return false;
      output.write(`${before}Answer y or n.\n`);
    }
  };
  return { confirm, skipped: () => skipped, close: () => lines?.close() };
}
