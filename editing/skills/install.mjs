#!/usr/bin/env node
/**
 * Sets up the design skill `zoomdown-slide-design` for the AI assistants of this computer: the
 * `ai` part of `npm run setup` (scripts/setup.mjs), run from the folder ZoomDown, or this file
 * alone, `node editing/skills/install.mjs`, with the same options:
 *
 *   npm run setup -- --only ai                  set up the assistants you have installed
 *   npm run setup -- --only ai --list           show installed assistants and their setup status
 *   npm run setup -- --only claude              only Claude Code (or codex)
 *   npm run setup -- --only ai --zip [FILE]     also the zip to upload to the Claude and ChatGPT apps
 *   npm run setup -- --only ai --no-instruction leave CLAUDE.md and AGENTS.md alone
 *   npm run setup -- --only ai --no-tools       leave out ZoomDown's tools for assistants (zoomdown mcp)
 *   npm run setup -- --only ai --remove         remove the links, the instruction and the tools
 *   npm run setup -- --only ai --yes            set up every assistant found without asking
 *
 * Each assistant found that is not set up yet is first described, and set up only when the user
 * says yes (an assistant named with --only is not asked about). For each assistant it links the skill's folder into the assistant's skills, so that `git pull`
 * updates the skill (where no link can be made, it copies the folder, and replaces that copy on
 * each run), and adds the standing instruction of `instruction.md` to the assistant's own
 * instructions (`~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`) between two marker lines. Then it
 * says which programs the skill's checks need are missing. When it finds the Claude or ChatGPT
 * app, it keeps the zip to upload there in this folder, made again when the skill changes, and
 * says when the zip uploaded before is out of date. Last, it adds ZoomDown's tools for assistants
 * (`zoomdown mcp`, tools.mjs) to Claude Code, Codex and the ChatGPT app, and the Claude app, each
 * described and added only when the user says yes. Running it again changes nothing that is
 * already in place.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BundleWriter } from '../../bin/bundle.mjs';
import { asker, colorEnabled, doneText, hasBlock, linkedElsewhere, linksTo, onPath, placeLink, removeBlock, removeLink, setupCopy, short, todoText, withBlock, withoutBlock, writeBlock } from '../files.mjs';
import { addTools, removeTools, toolTargets, toolsCommand, toolsPlan, toolsState } from './tools.mjs';

// The desktop app's setup reaches the tools' setup through this module.
export { addTools, removeTools, toolTargets, toolsCommand, toolsPlan, toolsState } from './tools.mjs';

const here = dirname(fileURLToPath(import.meta.url));

/** The skill's name, which is also its folder's name everywhere. */
export const SKILL_NAME = 'zoomdown-slide-design';
/** The skill's folder in this copy of ZoomDown. */
export const SKILL_DIR = join(here, SKILL_NAME);
/** The text added to the assistants' standing instructions. */
export const INSTRUCTION_FILE = join(here, 'instruction.md');
/** The zip for the Claude and ChatGPT apps that the setup keeps, next to the skill (git ignores it). */
export const APP_ZIP = join(here, `${SKILL_NAME}.zip`);
/** Where the documentation offers the zip and explains the setup. */
export const DOCS_PAGE = 'https://puppis.github.io/zoomdown/ai-assistants.html';

export const BEGIN = `<!-- ${SKILL_NAME}: begin (added by ZoomDown's npm run setup:ai, which also takes it out) -->`;
export const END = `<!-- ${SKILL_NAME}: end -->`;

/**
 * The assistants this script sets up: where each keeps its skills, the file of standing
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

/** The apps that take the skill as an upload, when they are installed where this script can see them (macOS). */
export function apps({ home = homedir() } = {}) {
  if (process.platform !== 'darwin') return [];
  const found = (name) => [join('/Applications', `${name}.app`), join(home, 'Applications', `${name}.app`)].some(existsSync);
  return [
    { name: 'the Claude app', installed: found('Claude') },
    { name: 'the ChatGPT app', installed: found('ChatGPT') },
  ].filter((app) => app.installed);
}

/** Whether `folder` holds this skill (a copy of it, or a link to it). */
function holdsSkill(folder) {
  try {
    return new RegExp(`^name:\\s*${SKILL_NAME}\\s*$`, 'm').test(readFileSync(join(folder, 'SKILL.md'), 'utf8'));
  } catch {
    return false;
  }
}

/**
 * Put the skill in the folder `skills`, as a link to `source`. A link to another folder is
 * replaced; a copy of the skill is moved next to the folder `skills` (where no assistant looks for
 * skills), as `zoomdown-slide-design.previous`; anything else stops the setup.
 */
export function linkSkill(skills, source = SKILL_DIR, { link } = {}) {
  return placeLink(source, join(skills, SKILL_NAME), { ours: holdsSkill, aside: join(dirname(skills), `${SKILL_NAME}.previous`), ...(link ? { link } : {}) });
}

/** Another copy of ZoomDown whose skill the folder `skills` links to, or null: linking this copy's takes it over. */
export function skillElsewhere(skills, source = SKILL_DIR) {
  return linkedElsewhere(source, join(skills, SKILL_NAME));
}

/** Take away the link to `source` from the folder `skills`. Copies and other links stay. */
export function unlinkSkill(skills, source = SKILL_DIR) {
  return removeLink(source, join(skills, SKILL_NAME));
}

/** `text` with the instruction between the markers: replaced where the markers are, else appended. */
export function withInstruction(text, instruction) {
  return withBlock(text, instruction, BEGIN, END);
}

/** `text` without the marked instruction. */
export function withoutInstruction(text) {
  return withoutBlock(text, BEGIN, END);
}

/** Add or update the instruction in the file `file`. Returns `added`, `updated` or `kept`. */
export function writeInstruction(file, instruction) {
  return writeBlock(file, instruction, BEGIN, END);
}

/** Take the instruction out of the file `file`. Returns `removed` or `absent`. */
export function removeInstruction(file) {
  return removeBlock(file, BEGIN, END);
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
  rmSync(zipPath, { force: true });
  const writer = await BundleWriter.open(zipPath, null);
  const files = skillFiles(source);
  for (const name of files) await writer.putFile(`${SKILL_NAME}/${name}`, readFileSync(join(source, ...name.split('/'))));
  await writer.finish();
  return { files: files.length, bytes: readFileSync(zipPath).length };
}

/** A fingerprint of the skill's files, their names and contents: it changes when the skill does. */
export function skillFingerprint(source = SKILL_DIR) {
  const hash = createHash('sha256');
  for (const name of skillFiles(source)) {
    hash.update(`${name}\0`);
    hash.update(readFileSync(join(source, ...name.split('/'))));
    hash.update('\0');
  }
  return hash.digest('hex');
}

/**
 * Keep the zip for the apps at `zipPath`, made again when the skill's files changed since it was
 * made (or when it is missing). A hidden file beside it holds the fingerprint of the skill it was
 * made from. Returns the zip's path, whether it was made now, whether the skill changed since the
 * zip before, which an app may hold, and since when this computer has had this version of the
 * skill (when the hidden file was written).
 */
export async function keepAppZip(zipPath = APP_ZIP, source = SKILL_DIR) {
  const record = join(dirname(zipPath), `.${basename(zipPath)}.fingerprint`);
  const print = skillFingerprint(source);
  let before = null;
  try {
    before = readFileSync(record, 'utf8').trim() || null;
  } catch {
    /* no zip made yet */
  }
  const made = before !== print || !existsSync(zipPath);
  if (made) {
    await packSkill(zipPath, source);
    writeFileSync(record, `${print}\n`);
  }
  let since = null;
  try {
    since = statSync(record).mtime;
  } catch {
    /* no record: no date */
  }
  return { zip: zipPath, made, changed: before !== null && before !== print, since };
}

/** The Claude app's name, as apps() gives it. */
const CLAUDE_APP = 'the Claude app';

/** A day in words: December 12, 2026. */
function day(date) {
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

/** When the Claude app says the skill was uploaded, from the manifest of its synced skills; else the copy's own date. */
function uploadDate(bucket, folder) {
  try {
    const manifest = JSON.parse(readFileSync(join(bucket, 'manifest.json'), 'utf8'));
    const entry = (manifest.skills ?? []).find((skill) => skill?.name === SKILL_NAME);
    const date = entry?.updatedAt ? new Date(entry.updatedAt) : null;
    if (date && !Number.isNaN(date.getTime())) return date;
  } catch {
    /* no manifest: the file's date */
  }
  try {
    return statSync(join(folder, 'SKILL.md')).mtime;
  } catch {
    return null;
  }
}

/**
 * The copies of the skill the Claude app keeps on this computer, synced from the user's account
 * (where Claude Code finds them too), each with the date of its upload.
 */
export function syncedCopies({ home = homedir() } = {}) {
  const copies = [];
  for (const base of [join(home, '.claude', 'skills', 'synced'), join(home, '.agents', 'skills', 'synced')]) {
    let buckets = [];
    try {
      buckets = readdirSync(base, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => join(base, entry.name));
    } catch {
      continue;
    }
    for (const bucket of buckets) {
      const folder = join(bucket, SKILL_NAME);
      if (holdsSkill(folder)) copies.push({ folder, updated: uploadDate(bucket, folder) });
    }
  }
  return copies;
}

/**
 * Whether the skill uploaded to the Claude app is this one, as the copies it synced to this
 * computer tell: `current`, `old` (with the date of the upload when known), or `unknown` when it
 * synced none here (the skill not uploaded, or the app not signed in on this computer).
 */
export function claudeUpload({ home = homedir(), source = SKILL_DIR } = {}) {
  const copies = syncedCopies({ home });
  if (!copies.length) return { state: 'unknown', updated: null };
  const print = skillFingerprint(source);
  const old = copies.filter((copy) => skillFingerprint(copy.folder) !== print);
  if (!old.length) return { state: 'current', updated: null };
  const dates = old.map((copy) => copy.updated).filter(Boolean).sort((a, b) => b - a);
  return { state: 'old', updated: dates[0] ?? null };
}

/** The warning for an out-of-date upload to the Claude app, or null. */
export function uploadWarning(upload) {
  if (upload?.state !== 'old') return null;
  return `The skill in ${CLAUDE_APP} is out of date${upload.updated ? `: it holds the version uploaded on ${day(upload.updated)}` : ''}.`;
}

/**
 * The programs the skill's checks use, each with whether it was found and what to do if not:
 * Python for the lint, and the zoomdown command, which loads a deck and pictures it
 * (zoomdown check) with the app's own program.
 */
export function programs(env = process.env) {
  return [
    { name: 'Python 3', use: 'to lint a deck', found: Boolean(onPath('python3', env) || onPath('python', env) || onPath('py', env)), fix: 'install Python 3 from https://www.python.org' },
    { name: 'the zoomdown command', use: 'to load and picture a deck', found: Boolean(onPath('zoomdown', env)), fix: 'it comes with the ZoomDown app: run npm run setup -- --only app in the folder ZoomDown' },
  ];
}

const SKILL_WORDS = {
  kept: (r, h) => `already linked: ${short(r.target, h)}`,
  linked: (r, h) => `linked ${short(r.target, h)} to this copy of ZoomDown`,
  relinked: (r, h) => `linked ${short(r.target, h)} to this copy of ZoomDown (it pointed to ${short(r.from, h)})`,
  moved: (r, h) => `linked ${short(r.target, h)} to this copy of ZoomDown. Moved the previous copy to ${short(r.from, h)}`,
  copied: (r, h) => `copied the skill to ${short(r.target, h)}. This system couldn’t create a link. Run setup again after each ZoomDown update.`,
  refreshed: (r, h) => `updated the skill at ${short(r.target, h)}. This system couldn’t create a link. Run setup again after each ZoomDown update.`,
  removed: (r, h) => `removed the link ${short(r.target, h)}`,
  absent: (r, h) => `nothing at ${short(r.target, h)}`,
  left: (r, h) => `left ${short(r.target, h)} in place because it doesn’t point to this copy of ZoomDown. You can remove it manually.`,
};

/**
 * What setting up `assistant` changes, in plain words: the skill's link and, with `instruction`,
 * the standing instruction. `source` is the skill's folder it links to.
 */
export function assistantPlan(assistant, { instruction = true, source = SKILL_DIR, home = homedir() } = {}) {
  return [
    `Gives ${assistant.name} ZoomDown's design skill, to write and check decks.`,
    `Links ${short(join(assistant.skills, SKILL_NAME), home)} to ${short(source, home)}.`,
    ...(instruction ? [`Adds one line to ${short(assistant.instructions, home)}, between marker lines, telling it to use the skill for .zd files.`] : []),
  ];
}

/** The link steps that leave something to the user: a copy to refresh, a folder to remove by hand. */
const LEFT_TO_USER = new Set(['copied', 'refreshed', 'left']);

const INSTRUCTION_WORDS = { added: 'added to', updated: 'updated in', kept: 'already in', removed: 'removed from', absent: 'not in' };

/** Names in plain English: "A", "A and B", "A, B and C" (or with "or"). */
export function joinNames(names, word = 'and') {
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} ${word} ${names[names.length - 1]}`;
}

/**
 * The steps left to the user for the apps found (the Claude app, the ChatGPT app), which keep
 * their skills in the user's account online: this setup cannot upload to them. Each line has a
 * kind: `warn` for a copy out of date (known from the Claude app's synced copy, or likely because
 * the skill changed since the last zip), `todo` for a step by hand, `done`, and `plain` for the
 * details under a step. `kept` is what keepAppZip returned, when the setup keeps the zip;
 * `upload` is what claudeUpload found; `home` shortens paths. None when no app was found.
 */
export function appSteps(found, kept = null, home = homedir(), upload = null) {
  if (!found.length) return [];
  const zip = kept ? short(kept.zip, home) : null;
  const status = (app) => {
    if (app.name === CLAUDE_APP && (upload?.state === 'old' || upload?.state === 'current')) return upload.state;
    return kept?.changed ? 'maybe' : 'unknown';
  };
  const named = (state) => found.filter((app) => status(app) === state);
  const [old, maybe, current, unknown] = ['old', 'maybe', 'current', 'unknown'].map(named);
  const steps = [];
  if (old.length || maybe.length) {
    if (old.length) steps.push({ text: uploadWarning(upload), kind: 'warn' });
    if (maybe.length) steps.push({ text: `The skill changed: if you installed it in ${joinNames(maybe.map((app) => app.name), 'or')}, the copy there is out of date.`, kind: 'warn' });
    const outdated = [...old, ...maybe];
    steps.push({ text: `  To do by hand: in ${outdated.length > 1 ? 'each app' : outdated[0].name}, remove the old version and upload the new ZIP file${zip ? ':' : '.'}`, kind: 'plain' });
    if (zip) steps.push({ text: `  ${zip}`, kind: 'plain' });
    steps.push({ text: `  Steps: ${DOCS_PAGE}#when-the-skill-changes`, kind: 'plain' });
  }
  for (const app of current) steps.push({ text: `${app.name[0].toUpperCase()}${app.name.slice(1)} has the current skill.`, kind: 'done' });
  if (unknown.length) {
    const many = unknown.length > 1;
    const names = joinNames(unknown.map((app) => app.name));
    steps.push(
      { text: `To do by hand (optional): ${names}`, kind: 'todo' },
      { text: `  ${many ? 'These apps store' : 'This app stores'} skills in your online account. Setup can’t upload files for you. Follow these steps in ${many ? 'each app' : 'the app'}.`, kind: 'plain' },
      { text: zip ? `  1. Upload this ZIP file: ${zip}` : '  1. Run npm run setup -- --only ai --zip and upload the ZIP file it creates.', kind: 'plain' },
      { text: '  2. Paste the text from editing/skills/instruction.md into the app\'s settings.', kind: 'plain' },
    );
    // This computer cannot see what the ChatGPT app holds (nor the Claude app, signed in elsewhere):
    // a copy uploaded before it had this version of the skill is likely older.
    if (kept?.since) steps.push({ text: `  If you uploaded the skill to ${names} before ${day(kept.since)}, upload it again: this ZIP file is newer.`, kind: 'todo' });
    steps.push({ text: `  Steps: ${DOCS_PAGE}#set-up-the-skill`, kind: 'plain' });
  }
  return steps;
}

/** The lines to repeat at the end of a setup when an app's copy of the skill is out of date: none otherwise. */
export function appWarning(steps) {
  const warned = steps.filter((step) => step.kind === 'warn').map((step) => step.text);
  if (!warned.length) return [];
  const zip = steps.find((step, index) => index > 0 && steps[index - 1].text.endsWith('ZIP file:'));
  return [...warned, zip ? `Remove the old version and upload ${zip.text.trim()}` : 'Remove the old version and upload the new ZIP file.', `Steps: ${DOCS_PAGE}#when-the-skill-changes`];
}

/**
 * Set up (or with `remove`, undo; with `list`, only describe) the skill for the assistants found,
 * or for those named in `only`. Prints what it does through `log`: what is done in green and what
 * is left to the user in bold yellow, when `color` holds (by default, when `log` writes to a
 * terminal). With `confirm`, an assistant found that is not set up yet is first described and set
 * up only when `confirm(question)` resolves true (those named in `only` are not asked about).
 * Returns the keys of the assistants chosen, the names of those set up in this run, and the names
 * of the apps found, which are left to the user.
 */
export async function setupAssistants({ only = [], remove = false, list = false, instruction = true, tools = true, zip = null, appZip = null, confirm = null, log = console.log, color = log === console.log && colorEnabled(), env = process.env, home = homedir(), found = apps({ home }), upload = undefined, toolOptions = {} } = {}) {
  const known = assistants({ env, home });
  const chosen = only.length ? known.filter((a) => only.includes(a.key)) : known.filter((a) => a.installed);
  const text = readFileSync(INSTRUCTION_FILE, 'utf8');
  const setUp = [];
  for (const assistant of known) {
    if (!chosen.includes(assistant)) {
      log(`${assistant.name}: not found`);
      continue;
    }
    if (list) {
      const target = join(assistant.skills, SKILL_NAME);
      const linked = linksTo(SKILL_DIR, target) || setupCopy(target);
      const told = assistant.everyInstructions.some((file) => hasBlock(file, BEGIN));
      const state = linked && told ? 'set up' : linked ? 'skill linked, no standing instruction' : told ? 'standing instruction, no skill linked' : 'found, not set up';
      log(`${assistant.name}: ${linked && told ? doneText(state, color) : state}`);
      continue;
    }
    log(assistant.name);
    if (confirm && !remove && !only.includes(assistant.key)) {
      const target = join(assistant.skills, SKILL_NAME);
      const done = (linksTo(SKILL_DIR, target) || setupCopy(target)) && (!instruction || assistant.everyInstructions.some((file) => hasBlock(file, BEGIN)));
      if (!done) {
        const other = skillElsewhere(assistant.skills);
        if (other) log(`  Uses the skill of another copy of ZoomDown now, ${short(other, home)}: this moves it to this copy.`);
        for (const line of assistantPlan(assistant, { instruction, home })) log(`  ${line}`);
        log('  npm run setup -- --only ai --remove undoes it.');
        if (!(await confirm(`Set up ${assistant.name}?`))) {
          log('  left as it is');
          continue;
        }
      }
    }
    const skill = remove ? unlinkSkill(assistant.skills) : linkSkill(assistant.skills);
    const words = SKILL_WORDS[skill.action](skill, home);
    log(`  skill: ${LEFT_TO_USER.has(skill.action) ? todoText(words, color) : skill.action === 'absent' ? words : doneText(words, color)}`);
    if (remove) {
      const removed = assistant.everyInstructions.filter((file) => removeInstruction(file) === 'removed');
      for (const file of removed.length ? removed : [assistant.instructions]) {
        const said = `${INSTRUCTION_WORDS[removed.length ? 'removed' : 'absent']} ${short(file, home)}`;
        log(`  instruction: ${removed.length ? doneText(said, color) : said}`);
      }
    } else {
      if (instruction) log(`  instruction: ${doneText(`${INSTRUCTION_WORDS[writeInstruction(assistant.instructions, text)]} ${short(assistant.instructions, home)}`, color)}`);
      setUp.push(assistant.name);
    }
  }
  if (zip && !remove && !list) {
    const info = await packSkill(zip);
    log(doneText(`Zip for the Claude and ChatGPT apps: ${zip} (${info.files} files)`, color));
  }
  if (setUp.length && !list) {
    log('The skill\'s checks use these programs:');
    for (const program of programs(env)) log(`  ${program.found ? `${doneText('found', color)}   ${program.name}, ${program.use}` : todoText(`missing ${program.name}, ${program.use}: ${program.fix}`, color)}`);
    log(`${doneText(`${joinNames(setUp)} now ${setUp.length > 1 ? 'have' : 'has'} the skill.`, color)} Start a new ${joinNames(setUp, 'or')} session to use it: sessions already open don't see it.`);
  }
  // The zip for the apps found, kept up to date with the skill (a request of --zip aside).
  const kept = !remove && !list && found.length && appZip ? await keepAppZip(appZip) : null;
  // What the Claude app holds, from the copy it synced to this computer: out of date, it is said again at the end.
  const uploaded = upload !== undefined ? upload : !remove && found.some((app) => app.name === CLAUDE_APP) ? claudeUpload({ home }) : null;
  const steps = remove ? [] : appSteps(found, kept, home, uploaded);
  for (const step of steps) {
    log(step.kind === 'warn' ? todoText(`⚠ ${step.text}`, color) : step.kind === 'todo' ? todoText(step.text, color) : step.kind === 'done' ? doneText(step.text, color) : step.text);
  }
  // The ChatGPT app shares Codex's settings: the apps found say whether it is here.
  const targets = toolTargets({ env, home, chatgpt: found.some((app) => app.name === 'the ChatGPT app') });
  const given = tools ? await setupTools({ only, remove, list, confirm, log, color, env, home, targets, ...toolOptions }) : [];
  return { chosen: chosen.map((a) => a.key), setUp, apps: remove ? [] : found.map((app) => app.name), tools: given, warning: appWarning(steps) };
}

const TOOLS_STATE = { ours: 'has ZoomDown\'s tools', outdated: 'has ZoomDown\'s tools from another copy of ZoomDown', other: 'has a zoomdown server of its own', none: 'no tools', unreadable: 'its settings file is not valid' };
const TOOLS_DONE = { added: 'tools added', updated: 'tools updated to this copy of ZoomDown', kept: 'tools already there' };

/**
 * Add ZoomDown's tools for assistants (`zoomdown mcp`) to the assistants found, or to those named
 * in `only`; with `confirm`, each that lacks them is first described and set up only when the user
 * says yes. With `remove`, take out those ZoomDown added; with `list`, say who has them. `command`
 * is what the assistants start (this copy's zoomdown.mjs by default). Returns the names of the
 * assistants that got the tools in this run.
 */
export async function setupTools({ only = [], remove = false, list = false, confirm = null, log = console.log, color = log === console.log && colorEnabled(), env = process.env, home = homedir(), command = toolsCommand(), targets = toolTargets({ env, home }), run = undefined } = {}) {
  const chosen = targets.filter((target) => (only.length ? only.includes(target.key) : target.installed));
  if (!chosen.length) return [];
  log('ZoomDown\'s tools for assistants (zoomdown mcp)');
  const given = [];
  for (const target of chosen) {
    const state = toolsState(target, command);
    if (list) {
      log(`  ${target.name}: ${state === 'ours' ? doneText(TOOLS_STATE.ours, color) : TOOLS_STATE[state]}`);
      continue;
    }
    if (remove) {
      const done = removeTools(target, { env, ...(run ? { run } : {}) });
      log(`  ${target.name}: ${done === 'removed' ? doneText('tools removed', color) : done === 'left' ? 'left as it is: its zoomdown server is not ZoomDown\'s, or the claude command is missing' : 'no tools to remove'}`);
      continue;
    }
    if (confirm && state !== 'ours' && !only.includes(target.key)) {
      log(`  ${target.name}`);
      for (const line of toolsPlan(target, command, home)) log(`    ${line}`);
      log('    npm run setup -- --only ai --remove undoes it.');
      if (!(await confirm(`Add ZoomDown's tools to ${target.name}?`))) {
        log('    left as it is');
        continue;
      }
    }
    const result = addTools(target, command, { env, ...(run ? { run } : {}) });
    if (result.left) log(`  ${target.name}: ${todoText(result.left, color)}`);
    else {
      log(`  ${target.name}: ${doneText(TOOLS_DONE[result.done], color)}`);
      if (result.done !== 'kept') given.push(target.name);
    }
  }
  // One name ("Codex and the ChatGPT app") may hold an "and": the names go one by one, after a colon.
  if (given.length) log(`${doneText(`ZoomDown's tools added: ${given.join('; ')}.`, color)} Restart ${given.length > 1 ? 'each of them' : 'it'} to load them. They draw decks in the ZoomDown app when it runs, else in Chrome.`);
  return given;
}

/** The options of this file run alone (`node editing/skills/install.mjs`), from the command line. */
export function parseOptions(argv, home = homedir()) {
  const options = { only: [], remove: false, list: false, instruction: true, tools: true, zip: null, appZip: APP_ZIP, yes: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--only') options.only.push(...(argv[++i] ?? '').split(',').filter(Boolean));
    else if (arg === '--claude' || arg === '--codex') options.only.push(arg.slice(2));
    else if (arg === '--remove') options.remove = true;
    else if (arg === '--list') options.list = true;
    else if (arg === '--no-instruction') options.instruction = false;
    else if (arg === '--no-tools') options.tools = false;
    else if (arg === '--yes' || arg === '-y') options.yes = true;
    else if (arg === '--zip') {
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) options.zip = resolve(argv[++i]);
      else options.zip = join(existsSync(join(home, 'Downloads')) ? join(home, 'Downloads') : process.cwd(), `${SKILL_NAME}.zip`);
    } else throw new Error(`unknown option ${arg}\n\n${HELP}`);
  }
  for (const key of options.only) if (!['claude', 'codex'].includes(key)) throw new Error(`unknown assistant ${key}: claude or codex`);
  return options;
}

/** Say the warning of appWarning last, set apart and marked, so that it is not lost among the lines above. */
export function printWarning(warning, { log = console.log, color = log === console.log && colorEnabled() } = {}) {
  if (!warning.length) return;
  log('');
  warning.forEach((text, index) => log(todoText(index === 0 ? `⚠ ${text}` : `  ${text}`, color)));
}

export const HELP = `Set up the ZoomDown design skill for Claude Code and Codex.
From the folder ZoomDown, npm run setup -- --only ai does the same, with the same options.

  node editing/skills/install.mjs                   set up the assistants you have installed
  node editing/skills/install.mjs --list            show installed assistants and their setup status
  node editing/skills/install.mjs --only claude     only Claude Code (or codex)
  node editing/skills/install.mjs --zip [FILE]      also create a ZIP file for Claude and ChatGPT
  node editing/skills/install.mjs --no-instruction  leave CLAUDE.md and AGENTS.md alone
  node editing/skills/install.mjs --no-tools        leave out ZoomDown's tools for assistants (zoomdown mcp)
  node editing/skills/install.mjs --remove          remove the links, the instruction and the tools
  node editing/skills/install.mjs --yes             set up every assistant found without asking

Explained step by step in ${DOCS_PAGE}`;

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) console.log(HELP);
  else {
    Promise.resolve()
      .then(async () => {
        const options = parseOptions(argv);
        const questions = options.yes || options.list || options.remove ? null : asker();
        let warning = [];
        try {
          ({ warning } = await setupAssistants({ ...options, confirm: questions?.confirm ?? null }));
        } finally {
          questions?.close();
        }
        if (questions?.skipped()) console.log(todoText('Nothing was changed for the questions above: run this in a terminal to answer, or add --yes.', colorEnabled()));
        printWarning(warning);
      })
      .catch((error) => {
        console.error(`setup: ${error.message}`);
        process.exit(1);
      });
  }
}
