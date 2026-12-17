#!/usr/bin/env node
/**
 * `npm run setup`: the setup of a full copy of ZoomDown, in three parts, one after the other:
 *
 *   editors   find your text editors and link them to this copy's files (editing/editors.mjs)
 *   ai        find the AI assistants and give them the design skill and ZoomDown's tools
 *             (editing/skills/install.mjs)
 *   app       build the desktop app from this copy, install it and link its zoomdown command
 *             (app-install.mjs)
 *
 * After `--`: `--only` followed by parts or items picks what to do (`--only app`, `--only
 * editors,ai`, `--only vscode,claude`); `--list` says what is installed and set up, changing
 * nothing; `--remove` undoes; `--yes` answers yes to every question; and for the assistants,
 * `--no-tools`, `--no-instruction` and `--zip [FILE]`. Every part can run again: what is in place stays.
 *
 * Before it changes anything outside this folder for something it found (each editor, each
 * assistant, the app and its command), the setup says what it would change and waits for a yes.
 * What the user named with `--only` and what this copy set up already are not asked about.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { supported } from './check-node.mjs';
import { asker, colorEnabled, doneText, todoText } from '../editing/files.mjs';
import { EDITOR_KEYS, setupEditors } from '../editing/editors.mjs';
import { APP_ZIP, SKILL_NAME, joinNames, printWarning, setupAssistants } from '../editing/skills/install.mjs';
import { installPlan, setupApp, setupAppCommand } from './app-install.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Run npm with `args` in this copy, its output shown; returns the exit status. */
function npm(args, { quiet = false, env = {} } = {}) {
  const cli = process.env.npm_execpath;
  const [command, prefix] = cli && /\.(c|m)?js$/.test(cli) ? [process.execPath, [cli]] : ['npm', []];
  const result = spawnSync(command, [...prefix, ...args], { cwd: ROOT, stdio: quiet ? 'pipe' : 'inherit', encoding: 'utf8', env: { ...process.env, ...env }, shell: command === 'npm' && process.platform === 'win32' });
  return { status: result.status ?? 1, output: `${result.stdout ?? ''}${result.stderr ?? ''}` };
}

/**
 * Whether the dependencies are missing, or differ from package-lock.json: a package of the lock
 * that is not installed (optional ones, for other systems, aside), or installed in another
 * version. npm records what it installed in node_modules/.package-lock.json.
 */
export function dependenciesStale(root = ROOT) {
  const installed = join(root, 'node_modules', '.package-lock.json');
  const lock = join(root, 'package-lock.json');
  if (!existsSync(installed)) return true;
  if (!existsSync(lock)) return false;
  try {
    const have = JSON.parse(readFileSync(installed, 'utf8')).packages ?? {};
    const want = JSON.parse(readFileSync(lock, 'utf8')).packages ?? {};
    for (const [path, entry] of Object.entries(want)) {
      if (!path) continue;
      const got = have[path];
      if (!got) {
        if (!entry.optional && !entry.devOptional) return true;
      } else if (got.version !== entry.version) return true;
    }
    return false;
  } catch {
    return true;
  }
}

/** Install the dependencies when they are missing or stale. Returns false when that failed. */
export function ensureDependencies(log = console.log, color = false) {
  if (!supported(process.versions.node)) {
    log(todoText(`ZoomDown needs Node.js 20.19 or newer, or 22.12 or newer; this is ${process.versions.node}. Install the LTS release from https://nodejs.org, then run this again.`, color));
    return false;
  }
  if (!dependenciesStale()) {
    log(`  ${doneText('the dependencies are installed', color)}`);
    return true;
  }
  log('  installing the dependencies (npm install; it also builds the documentation, which takes a minute or two)…');
  return npm(['install']).status === 0;
}

/** The parts of the setup, and the items `--only` may name in each. */
export const PARTS = ['editors', 'ai', 'app'];
const ASSISTANT_KEYS = ['claude', 'codex'];

const HELP = `npm run setup: set up ZoomDown on this computer from this copy, in three parts.

  editors   links your text editors to this copy: highlighting and keys for .zd files
  ai        gives your AI assistants the design skill and ZoomDown's tools
  app       builds the desktop app from this copy, installs it and links its zoomdown command

Before it changes anything, it says what would change and asks. After --:
  --only PARTS   only these parts or items, separated by commas: editors, ai, app,
                 an editor (${EDITOR_KEYS.join(', ')})
                 or an assistant (${ASSISTANT_KEYS.join(', ')}); what you name is not asked about
  --list         show what is installed and set up, changing nothing
  --remove       undo the setup of the parts chosen
  --yes          answer yes to every question
  --no-tools, --no-instruction, --zip [FILE]   for the assistants: leave out ZoomDown's tools, leave
                 out the standing instruction, write the skill's zip for the Claude and ChatGPT apps
For example:
  npm run setup -- --list
  npm run setup -- --only app
  npm run setup -- --only vscode,emacs --remove`;

/** The options of `npm run setup`; throws for a mistake. */
export function parseOptions(argv, home = homedir()) {
  const options = { only: [], list: false, remove: false, yes: false, help: false, instruction: true, tools: true, zip: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--only') options.only.push(...(argv[++i] ?? '').split(',').map((item) => item.trim()).filter(Boolean));
    else if (arg === '--list') options.list = true;
    else if (arg === '--remove') options.remove = true;
    else if (arg === '--yes' || arg === '-y') options.yes = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--no-instruction') options.instruction = false;
    else if (arg === '--no-tools') options.tools = false;
    else if (arg === '--zip') {
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) options.zip = resolve(argv[++i]);
      else options.zip = join(existsSync(join(home, 'Downloads')) ? join(home, 'Downloads') : process.cwd(), `${SKILL_NAME}.zip`);
    } else throw new Error(`unknown option ${arg}\n\n${HELP}`);
  }
  for (const item of options.only) {
    if (![...PARTS, ...EDITOR_KEYS, ...ASSISTANT_KEYS].includes(item)) throw new Error(`--only ${item}: name a part (${PARTS.join(', ')}), an editor (${EDITOR_KEYS.join(', ')}) or an assistant (${ASSISTANT_KEYS.join(', ')})`);
  }
  return options;
}

/** Which parts to run for `only` (all when it is empty), and the items named in each. */
export function chosenParts(only) {
  const editors = only.filter((item) => EDITOR_KEYS.includes(item));
  const assistants = only.filter((item) => ASSISTANT_KEYS.includes(item));
  const all = !only.length;
  return {
    editors: all || only.includes('editors') || editors.length > 0,
    ai: all || only.includes('ai') || assistants.length > 0,
    app: all || only.includes('app'),
    // A part named whole runs on everything it finds, asking; items named are not asked about.
    editorKeys: only.includes('editors') ? [] : editors,
    assistantKeys: only.includes('ai') ? [] : assistants,
    appNamed: only.includes('app'),
  };
}

async function main(argv) {
  const options = parseOptions(argv);
  if (options.help) return void console.log(HELP);
  const { list, remove, yes } = options;
  const parts = chosenParts(options.only);
  const several = [parts.editors, parts.ai, parts.app].filter(Boolean).length > 1;
  let appOk = true;
  let apps = [];
  let warning = [];
  const color = colorEnabled();
  const section = (title) => several && console.log(`\n${title}`);
  const indent = several ? '  ' : '';
  const log = (line) => console.log(`${indent}${line}`);
  // The questions, unless --yes answered them all; their lines sit under the item they ask about.
  const questions = yes || list || remove ? null : asker({ prefix: `${indent}  ` });
  const confirm = questions?.confirm ?? null;
  try {
    // What the app's build needs, first: npm install, which also builds this documentation.
    if (parts.app && !list && !remove) {
      section('What ZoomDown needs');
      if (!ensureDependencies(log, color)) return void (process.exitCode = 1);
    }
    if (parts.editors) {
      section('Text editors');
      await setupEditors({ only: parts.editorKeys, list, remove, color, confirm, log });
    }
    if (parts.ai) {
      section('AI assistants');
      ({ apps, warning } = await setupAssistants({ only: parts.assistantKeys, list, remove, yes, instruction: options.instruction, tools: options.tools, zip: options.zip, appZip: APP_ZIP, color, confirm, log }));
    }
    if (parts.app) {
      // Last, as its build takes minutes: the questions before it are answered first.
      section('The desktop app and its zoomdown command');
      const plan = installPlan();
      const asked = parts.appNamed ? null : confirm;
      // Taken out in the other order: the command leads into the app.
      if (remove) appOk = (await setupAppCommand({ root: ROOT, plan, remove, color, log })) && appOk;
      appOk = (await setupApp({ root: ROOT, plan, list, remove, color, log, confirm: asked, prepare: () => !dependenciesStale() })) && appOk;
      if (!remove && installedAppThere(plan)) appOk = (await setupAppCommand({ root: ROOT, plan, list, color, log, confirm: asked })) && appOk;
    }
  } finally {
    questions?.close();
  }
  if (questions?.skipped()) {
    console.log(`\n${todoText(`Nothing was changed for the ${questions.skipped() > 1 ? `${questions.skipped()} questions` : 'question'} above: run npm run setup in a terminal to answer, or add -- --yes to set up everything found.`, color)}`);
  }
  if (!options.only.length && !list && !remove) {
    // What is left to the user: the apps that keep their skills online, which no setup can reach.
    const left = apps.length ? ` For ${joinNames(apps)}, follow the steps under "To do by hand" above.` : '';
    console.log(!appOk
      ? `\n${todoText('Your editors need the app and its zoomdown command. Fix the problem shown above, then run npm run setup -- --only app.', color)}`
      : `\n${doneText('Done.', color)} Open a .zd file in your editor and press Ctrl+Alt+B (⌘⌥B on macOS) to show it in the app.${left}`);
  }
  // An app's copy of the skill out of date: said again last, so that it is not lost among the lines above.
  printWarning(warning, { color });
  if (!appOk) process.exitCode = 1;
}

/** Whether the app step's place holds an app (installed now, or before). */
function installedAppThere(plan) {
  return existsSync(plan.target);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`setup: ${error.message}`);
    process.exit(1);
  });
}
