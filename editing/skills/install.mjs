#!/usr/bin/env node
/**
 * Sets up the design skill `zoomdown-slide-design` for the AI assistants of this computer.
 *
 *   node editing/skills/install.mjs                  Claude Code and Codex, the ones installed
 *   node editing/skills/install.mjs --claude         only Claude Code (--codex: only Codex)
 *   node editing/skills/install.mjs --zip [FILE]     also the zip to upload to the Claude and ChatGPT apps
 *   node editing/skills/install.mjs --no-instruction leave CLAUDE.md and AGENTS.md alone
 *   node editing/skills/install.mjs --remove         undo: the links and the instruction go
 *
 * For each assistant it links the skill's folder into the assistant's skills, so that `git pull`
 * updates the skill, and adds the standing instruction of `instruction.md` to the assistant's own
 * instructions (`~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`) between two marker lines. Then it
 * says which programs the skill's checks need are missing. Running it again changes nothing that
 * is already in place.
 */
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, realpathSync, renameSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BundleWriter } from '../../bin/bundle.mjs';

const here = dirname(fileURLToPath(import.meta.url));

/** The skill's name, which is also its folder's name everywhere. */
export const SKILL_NAME = 'zoomdown-slide-design';
/** The skill's folder in this copy of ZoomDown. */
export const SKILL_DIR = join(here, SKILL_NAME);
/** The text added to the assistants' standing instructions. */
export const INSTRUCTION_FILE = join(here, 'instruction.md');
/** Where the documentation offers the zip and explains the setup. */
export const DOCS_PAGE = 'https://puppis.github.io/zoomdown/ai-assistants.html';

export const BEGIN = `<!-- ${SKILL_NAME}: begin (added by ZoomDown's editing/skills/install.mjs, which also takes it out) -->`;
export const END = `<!-- ${SKILL_NAME}: end -->`;

/**
 * The assistants this script knows: where each keeps its skills, the file of standing
 * instructions it reads (and every such file, for removing the instruction), and whether it looks
 * installed (its settings folder exists).
 */
export function assistants({ env = process.env, home = homedir() } = {}) {
  const claude = env.CLAUDE_CONFIG_DIR || join(home, '.claude');
  const codex = env.CODEX_HOME || join(home, '.codex');
  return [
    { key: 'claude', name: 'Claude Code', installed: existsSync(claude), skills: join(claude, 'skills'), instructions: join(claude, 'CLAUDE.md'), everyInstructions: [join(claude, 'CLAUDE.md')] },
    { key: 'codex', name: 'Codex', installed: existsSync(codex), skills: join(home, '.agents', 'skills'), instructions: codexInstructions(codex), everyInstructions: [join(codex, 'AGENTS.md'), join(codex, 'AGENTS.override.md')] },
  ];
}

/** Codex reads `AGENTS.override.md` instead of `AGENTS.md` when the former is not empty. */
function codexInstructions(codex) {
  const override = join(codex, 'AGENTS.override.md');
  return existsSync(override) && readFileSync(override, 'utf8').trim() ? override : join(codex, 'AGENTS.md');
}

/** Whether `folder` holds this skill (a copy of it, or a link to it). */
function holdsSkill(folder) {
  try {
    return new RegExp(`^name:\\s*${SKILL_NAME}\\s*$`, 'm').test(readFileSync(join(folder, 'SKILL.md'), 'utf8'));
  } catch {
    return false;
  }
}

/** A free name for `path`: itself, or with -2, -3… after it. */
function freeName(path) {
  if (!existsSync(path)) return path;
  for (let n = 2; ; n++) if (!existsSync(`${path}-${n}`)) return `${path}-${n}`;
}

/** Link `source` at `target`; where links cannot be made, copy it instead. */
function makeLink(source, target) {
  try {
    symlinkSync(source, target, process.platform === 'win32' ? 'junction' : 'dir');
    return 'linked';
  } catch {
    cpSync(source, target, { recursive: true });
    return 'copied';
  }
}

/**
 * Put the skill in the folder `skills`, as a link to `source`. A link to another folder is
 * replaced; a copy of the skill is moved next to the folder `skills` (where no assistant looks for
 * skills), as `zoomdown-slide-design.previous`; anything else stops the setup.
 * Returns what happened: `kept`, `linked`, `copied`, or `relinked` / `moved` with `from`.
 */
export function linkSkill(skills, source = SKILL_DIR) {
  mkdirSync(skills, { recursive: true });
  const target = join(skills, SKILL_NAME);
  let stat = null;
  try {
    stat = lstatSync(target);
  } catch {
    /* nothing there yet */
  }
  if (!stat) return { action: makeLink(source, target), target };
  if (stat.isSymbolicLink()) {
    const pointsTo = resolve(skills, readlinkSync(target));
    let same = false;
    try {
      same = realpathSync(target) === realpathSync(source);
    } catch {
      /* a broken link */
    }
    if (same) return { action: 'kept', target };
    unlinkSync(target);
    const action = makeLink(source, target);
    return { action: action === 'linked' ? 'relinked' : action, target, from: pointsTo };
  }
  if (stat.isDirectory() && holdsSkill(target)) {
    const aside = freeName(join(dirname(skills), `${SKILL_NAME}.previous`));
    renameSync(target, aside);
    const action = makeLink(source, target);
    return { action: action === 'linked' ? 'moved' : action, target, from: aside };
  }
  throw new Error(`${target} exists and is not this skill: move it away, then run this again.`);
}

/** Take away the link to `source` from the folder `skills`. Copies and other links stay. */
export function unlinkSkill(skills, source = SKILL_DIR) {
  const target = join(skills, SKILL_NAME);
  let stat = null;
  try {
    stat = lstatSync(target);
  } catch {
    return { action: 'absent', target };
  }
  if (stat.isSymbolicLink()) {
    let same = false;
    try {
      same = realpathSync(target) === realpathSync(source);
    } catch {
      same = true; // a broken link to an old place of the skill
    }
    if (same) {
      unlinkSync(target);
      return { action: 'removed', target };
    }
  }
  return { action: 'left', target };
}

/** `text` with the instruction between the markers: replaced where the markers are, else appended. */
export function withInstruction(text, instruction) {
  const block = `${BEGIN}\n${instruction.trim()}\n${END}\n`;
  const start = text.indexOf(BEGIN);
  const end = text.indexOf(END, start);
  if (start >= 0 && end >= 0) return text.slice(0, start) + block + text.slice(end + END.length).replace(/^\r?\n/, '');
  if (!text.trim()) return block;
  return `${text.replace(/\s*$/, '')}\n\n${block}`;
}

/** `text` without the marked instruction. */
export function withoutInstruction(text) {
  const start = text.indexOf(BEGIN);
  const end = text.indexOf(END, start);
  if (start < 0 || end < 0) return text;
  const before = text.slice(0, start).replace(/\s*$/, '');
  const after = text.slice(end + END.length).replace(/^\s*/, '');
  if (before && after) return `${before}\n\n${after}`;
  const rest = before || after;
  return rest ? `${rest.replace(/\s*$/, '')}\n` : '';
}

/** Add or update the instruction in the file `file`. Returns `added`, `updated` or `kept`. */
export function writeInstruction(file, instruction) {
  const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const next = withInstruction(text, instruction);
  if (next === text) return 'kept';
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, next);
  return text.includes(BEGIN) ? 'updated' : 'added';
}

/** Take the instruction out of the file `file`. Returns `removed` or `absent`. */
export function removeInstruction(file) {
  if (!existsSync(file)) return 'absent';
  const text = readFileSync(file, 'utf8');
  const next = withoutInstruction(text);
  if (next === text) return 'absent';
  writeFileSync(file, next);
  return 'removed';
}

/** The skill's files as paths relative to its folder, with forward slashes, sorted; hidden files and caches left out. */
function skillFiles(source) {
  const found = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name === '__pycache__' || entry.name === 'node_modules') continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) found.push(relative(source, path).split(sep).join('/'));
    }
  };
  walk(source);
  return found.sort();
}

/**
 * Pack the skill into the zip `zipPath`, with its folder at the top as the Claude and ChatGPT apps
 * want it. Returns the number of files and the zip's size in bytes.
 */
export async function packSkill(zipPath, source = SKILL_DIR) {
  mkdirSync(dirname(zipPath), { recursive: true });
  const writer = await BundleWriter.open(zipPath, null);
  const files = skillFiles(source);
  for (const name of files) await writer.putFile(`${SKILL_NAME}/${name}`, readFileSync(join(source, ...name.split('/'))));
  await writer.finish();
  return { files: files.length, bytes: readFileSync(zipPath).length };
}

/** The full path of the program `name` on the PATH, or null. */
function onPath(name, env = process.env) {
  const extensions = process.platform === 'win32' ? (env.PATHEXT || '.EXE;.CMD;.BAT').split(';') : [''];
  for (const dir of (env.PATH || '').split(delimiter)) {
    if (!dir) continue;
    for (const extension of extensions) {
      const path = join(dir, name + extension);
      if (existsSync(path)) return path;
    }
  }
  return null;
}

/** A Chrome, Chromium or Edge in the usual places, or null. */
function findBrowser(env = process.env, home = homedir()) {
  if (process.platform === 'darwin') {
    const apps = ['Google Chrome.app/Contents/MacOS/Google Chrome', 'Chromium.app/Contents/MacOS/Chromium', 'Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];
    for (const root of ['/Applications', join(home, 'Applications')]) for (const app of apps) if (existsSync(join(root, app))) return join(root, app);
    return null;
  }
  if (process.platform === 'win32') {
    const roots = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA].filter(Boolean);
    const apps = ['Google\\Chrome\\Application\\chrome.exe', 'Microsoft\\Edge\\Application\\msedge.exe', 'Chromium\\Application\\chrome.exe'];
    for (const root of roots) for (const app of apps) if (existsSync(join(root, app))) return join(root, app);
    return null;
  }
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge']) {
    const path = onPath(name, env);
    if (path) return path;
  }
  return null;
}

/** The programs the skill's checks use, each with whether it was found and what to do if not. */
export function programs(env = process.env) {
  const node = Number(process.versions.node.split('.')[0]);
  return [
    { name: 'Python 3', use: 'to lint a deck', found: Boolean(onPath('python3', env) || onPath('python', env) || onPath('py', env)), fix: 'install Python 3 from https://www.python.org' },
    { name: 'the zoomdown command', use: 'to load a deck', found: Boolean(onPath('zoomdown', env)), fix: 'run `npm link` in the ZoomDown folder' },
    { name: 'Node.js 22 or later', use: 'to look at a deck without a browser tool', found: node >= 22, fix: `install the LTS release of Node.js from https://nodejs.org (this is ${process.versions.node})` },
    { name: 'Chrome, Chromium or Edge', use: 'to look at a deck without a browser tool', found: Boolean(findBrowser(env)), fix: 'install Google Chrome, unless your assistant has a browser of its own' },
  ];
}

/** `path` with the home folder written as `~`. */
function short(path, home = homedir()) {
  return path === home || path.startsWith(home + sep) ? `~${path.slice(home.length)}` : path;
}

const SKILL_WORDS = {
  kept: (r) => `already linked: ${short(r.target)}`,
  linked: (r) => `linked ${short(r.target)} to this copy of ZoomDown`,
  relinked: (r) => `linked ${short(r.target)} to this copy of ZoomDown (it pointed to ${short(r.from)})`,
  moved: (r) => `linked ${short(r.target)} to this copy of ZoomDown; the copy that was there is now ${short(r.from)}`,
  copied: (r) => `copied the skill to ${short(r.target)}: this system made no link, so run this again after each update of ZoomDown`,
  removed: (r) => `removed the link ${short(r.target)}`,
  absent: (r) => `nothing at ${short(r.target)}`,
  left: (r) => `left ${short(r.target)} in place: it is not a link to this copy of ZoomDown, remove it yourself if you want`,
};

const INSTRUCTION_WORDS = { added: 'added to', updated: 'updated in', kept: 'already in', removed: 'removed from', absent: 'not in' };

const HELP = `Sets up the ZoomDown design skill for Claude Code and Codex.

  node editing/skills/install.mjs                  Claude Code and Codex, the ones installed
  node editing/skills/install.mjs --claude         only Claude Code (--codex: only Codex)
  node editing/skills/install.mjs --zip [FILE]     also the zip for the Claude and ChatGPT apps
  node editing/skills/install.mjs --no-instruction leave CLAUDE.md and AGENTS.md alone
  node editing/skills/install.mjs --remove         undo: the links and the instruction go

Explained step by step in ${DOCS_PAGE}`;

async function main(argv) {
  const options = { only: [], remove: false, instruction: true, zip: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') return void console.log(HELP);
    else if (arg === '--claude' || arg === '--codex') options.only.push(arg.slice(2));
    else if (arg === '--remove') options.remove = true;
    else if (arg === '--no-instruction') options.instruction = false;
    else if (arg === '--zip') {
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) options.zip = resolve(argv[++i]);
      else options.zip = join(existsSync(join(homedir(), 'Downloads')) ? join(homedir(), 'Downloads') : process.cwd(), `${SKILL_NAME}.zip`);
    } else throw new Error(`unknown option ${arg}\n\n${HELP}`);
  }
  const known = assistants();
  const chosen = options.only.length ? known.filter((a) => options.only.includes(a.key)) : known.filter((a) => a.installed);
  const instruction = readFileSync(INSTRUCTION_FILE, 'utf8');
  if (!chosen.length && !options.zip) {
    console.log('Found neither Claude Code (~/.claude) nor Codex (~/.codex). Install one of them and run this again,');
    console.log('or name one anyway with --claude or --codex. For the Claude and ChatGPT apps, see');
    console.log(DOCS_PAGE);
    return;
  }
  for (const assistant of chosen) {
    console.log(assistant.name);
    const skill = options.remove ? unlinkSkill(assistant.skills) : linkSkill(assistant.skills);
    console.log(`  skill: ${SKILL_WORDS[skill.action](skill)}`);
    if (options.remove) {
      const removed = assistant.everyInstructions.filter((file) => removeInstruction(file) === 'removed');
      for (const file of removed.length ? removed : [assistant.instructions]) console.log(`  instruction: ${INSTRUCTION_WORDS[removed.length ? 'removed' : 'absent']} ${short(file)}`);
    } else if (options.instruction) {
      const done = writeInstruction(assistant.instructions, instruction);
      console.log(`  instruction: ${INSTRUCTION_WORDS[done]} ${short(assistant.instructions)}`);
    }
  }
  if (options.zip && !options.remove) {
    const info = await packSkill(options.zip);
    console.log(`Zip for the Claude and ChatGPT apps: ${options.zip} (${info.files} files)`);
  }
  if (options.remove) return;
  if (chosen.length) {
    console.log('\nThe skill\'s checks use these programs:');
    for (const program of programs()) console.log(`  ${program.found ? 'found  ' : 'missing'} ${program.name}, ${program.use}${program.found ? '' : `: ${program.fix}`}`);
    console.log('\nStart a new session of the assistant: it then has the skill.');
  }
  console.log(`For the Claude and ChatGPT apps, follow ${DOCS_PAGE}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`install.mjs: ${error.message}`);
    process.exit(1);
  });
}
