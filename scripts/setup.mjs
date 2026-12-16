#!/usr/bin/env node
/**
 * The setup of a full copy of ZoomDown, behind the npm scripts:
 *
 *   npm run setup            the three steps below, one after the other
 *   npm run setup:editors    find and configure your text editors
 *   npm run setup:ai         find the AI assistants and set up the design skill
 *   npm run setup:app        build the desktop app from this copy, install it and link its
 *                            zoomdown command (app-install.mjs)
 *
 * After `--`, each takes `--list` (what is installed and set up, changing nothing) and `--remove`
 * (undo); the editors and the assistants also take `--only` followed by names, such as
 * `--only vscode,emacs` or `--only claude`. Every step can run again: what is in place stays.
 *
 * Before it changes anything outside this folder for something it found (under `npm run setup`,
 * the app and its command; each editor, each assistant), the setup says what it would change and
 * waits for a yes. What the user named (`npm run setup:app`, `--only`) and what this copy set up
 * already are not asked about; `--yes` answers yes to every question.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { supported } from './check-node.mjs';
import { asker, colorEnabled, doneText, todoText } from '../editing/files.mjs';
import { EDITOR_KEYS, setupEditors } from '../editing/editors.mjs';
import { APP_ZIP, joinNames, parseOptions as parseAiOptions, setupAssistants } from '../editing/skills/install.mjs';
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

const HELP = `Set up ZoomDown from source.

  npm run setup            run all three steps below
  npm run setup:editors    find and configure your text editors
  npm run setup:ai         find the AI assistants and set up the design skill
  npm run setup:app        build the desktop app from this copy, install it and link its zoomdown command

Before changing something it found, setup says what would change and asks.
After --, each takes --list (show, change nothing), --remove (undo) and --yes (no questions):
  npm run setup -- --list
  npm run setup:editors -- --only vscode,emacs
Editors: ${EDITOR_KEYS.join(', ')}. Assistants: claude, codex.`;

async function main(argv) {
  const step = argv[0];
  const rest = argv.slice(1);
  if (step === 'command') throw new Error('npm run setup:command is gone: the zoomdown command comes with the desktop app now. Run npm run setup:app, which builds and installs the app and links its command.');
  if (!['all', 'editors', 'ai', 'app'].includes(step) || rest.includes('--help') || rest.includes('-h')) return void console.log(HELP);
  const list = rest.includes('--list');
  const remove = rest.includes('--remove');
  const yes = rest.includes('--yes') || rest.includes('-y');
  const only = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--only') only.push(...(rest[++i] ?? '').split(',').filter(Boolean));
    else if (!['--list', '--remove', '--yes', '-y'].includes(rest[i]) && step !== 'ai') throw new Error(`unknown option ${rest[i]}\n\n${HELP}`);
  }
  if (step === 'all' && only.length) throw new Error('--only goes with setup:editors or setup:ai');
  let appOk = true;
  let apps = [];
  const color = colorEnabled();
  const section = (title) => step === 'all' && console.log(`\n${title}`);
  const indent = step === 'all' ? '  ' : '';
  const aiOptions = step === 'ai' ? parseAiOptions(rest, homedir()) : { only: [], list, remove, instruction: true, zip: null, appZip: APP_ZIP, yes };
  // The questions, unless --yes answered them all; their lines sit under the item they ask about.
  const questions = yes || aiOptions.yes || list || remove ? null : asker({ prefix: `${indent}  ` });
  const confirm = questions?.confirm ?? null;
  try {
    if (step === 'all' && !list && !remove) {
      section('What ZoomDown needs');
      if (!ensureDependencies((line) => console.log(line), color)) return void (process.exitCode = 1);
    }
    if (step === 'all' || step === 'editors') {
      section('Text editors');
      await setupEditors({ only, list, remove, color, confirm, log: (line) => console.log(`${indent}${line}`) });
    }
    if (step === 'all' || step === 'ai') {
      section('AI assistants');
      ({ apps } = await setupAssistants({ ...aiOptions, color, confirm, log: (line) => console.log(`${indent}${line}`) }));
    }
    if (step === 'all' || step === 'app') {
      // Last, as its build takes minutes: the questions before it are answered first.
      section('The desktop app and its zoomdown command');
      const log = (line) => console.log(`${indent}${line}`);
      const plan = installPlan();
      const asked = step === 'all' ? confirm : null;
      // Taken out in the other order: the command leads into the app.
      if (remove) appOk = (await setupAppCommand({ root: ROOT, plan, remove, color, log })) && appOk;
      appOk = (await setupApp({ root: ROOT, plan, list, remove, color, log, confirm: asked, prepare: step === 'app' ? () => ensureDependencies(log, color) : () => !dependenciesStale() })) && appOk;
      if (!remove && installedAppThere(plan)) appOk = (await setupAppCommand({ root: ROOT, plan, list, color, log, confirm: asked })) && appOk;
    }
  } finally {
    questions?.close();
  }
  if (questions?.skipped()) {
    console.log(`\n${todoText(`Nothing was changed for the ${questions.skipped() > 1 ? `${questions.skipped()} questions` : 'question'} above: run ${step === 'all' ? 'npm run setup' : `npm run setup:${step}`} in a terminal to answer, or add -- --yes to set up everything found.`, color)}`);
  }
  if (step === 'all' && !list && !remove) {
    // What is left to the user: the apps that keep their skills online, which no setup can reach.
    const left = apps.length ? ` For ${joinNames(apps)}, follow the steps under "To do by hand" above.` : '';
    console.log(!appOk
      ? `\n${todoText('Your editors need the app and its zoomdown command. Fix the problem shown above, then run npm run setup:app.', color)}`
      : `\n${doneText('Done.', color)} Open a .zd file in your editor and press Ctrl+Alt+B (⌘⌥B on macOS) to show it in the app.${left}`);
  }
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
