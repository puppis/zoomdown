#!/usr/bin/env node
/**
 * The setup of a full copy of ZoomDown, behind the npm scripts:
 *
 *   npm run setup            the three steps below, one after the other
 *   npm run setup:command    install the dependencies and link the zoomdown command
 *   npm run setup:editors    find the text editors and set them up
 *   npm run setup:ai         find the AI assistants and set up the design skill
 *
 * After `--`, each takes `--list` (what is installed and set up, changing nothing) and `--remove`
 * (undo); the editors and the assistants also take `--only` followed by names, such as
 * `--only vscode,emacs` or `--only claude`. Every step can run again: what is in place stays.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { supported } from './check-node.mjs';
import { colorEnabled, doneText, onPath, todoText } from '../editing/files.mjs';
import { EDITOR_KEYS, setupEditors } from '../editing/editors.mjs';
import { APP_ZIP, joinNames, parseOptions as parseAiOptions, setupAssistants } from '../editing/skills/install.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI = join(ROOT, 'bin', 'zoomdown.mjs');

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

/** Where the `zoomdown` on the PATH leads: this copy, another one, or nowhere. */
function commandState(env = process.env) {
  const found = onPath('zoomdown', env);
  if (!found) return { found: null, ours: false };
  let ours = false;
  try {
    ours = realpathSync(found) === realpathSync(CLI);
  } catch {
    /* a broken link */
  }
  // On Windows, npm writes zoomdown.cmd next to node_modules/zoomdown, its link to the copy.
  if (!ours && process.platform === 'win32') {
    try {
      ours = realpathSync(join(dirname(found), 'node_modules', 'zoomdown')) === realpathSync(ROOT);
    } catch {
      /* not npm's */
    }
  }
  return { found, ours };
}

/** npm's global folder of programs, which must be on the PATH for `zoomdown` to be found. */
function globalBin() {
  const prefix = npm(['prefix', '-g'], { quiet: true }).output.trim();
  return prefix && (process.platform === 'win32' ? prefix : join(prefix, 'bin'));
}

/**
 * Install the dependencies and link the command (or with `remove`, unlink it; with `list`, say where
 * it leads). What is done shows in green and what is left to the user in bold yellow, when `color` holds.
 */
export function setupCommand({ list = false, remove = false, log = console.log, color = log === console.log && colorEnabled() } = {}) {
  const state = commandState();
  if (list) {
    log(state.found ? `zoomdown: ${state.ours ? doneText(`${state.found}, this copy`, color) : `${state.found}, from another copy of ZoomDown`}` : 'zoomdown: not set up');
    return true;
  }
  if (remove) {
    const done = npm(['unlink', '-g', 'zoomdown'], { quiet: true });
    log(done.status === 0 ? `  ${doneText('removed the zoomdown command', color)}` : `  ${todoText('npm could not remove the command:', color)}\n${done.output}`);
    return done.status === 0;
  }
  if (!ensureDependencies(log, color)) return false;
  if (!state.ours) {
    log('  linking the zoomdown command (npm link)…');
    // npm link runs the prepare step again, which would build the documentation a second time.
    // Errors are wanted even under npm run -s, whose silence npm link would inherit.
    const done = npm(['link'], { quiet: true, env: { ZOOMDOWN_SKIP_PREPARE: '1', npm_config_loglevel: 'error' } });
    if (done.status !== 0) {
      if (/EACCES|EPERM|permission denied/i.test(done.output)) {
        const prefix = npm(['prefix', '-g'], { quiet: true }).output.trim();
        log(`  ${todoText(`npm may not write to its global folder, ${prefix || 'unknown'}. Either run "sudo npm link" in this folder,`, color)}`);
        log(`  ${todoText('or give npm a folder of your own: "npm config set prefix ~/.local", add ~/.local/bin to your PATH,', color)}`);
        log(`  ${todoText('open a new terminal and run npm run setup:command again.', color)}`);
      } else log(done.output.trim().split('\n').slice(-15).join('\n') || `  npm link failed (status ${done.status})`);
      return false;
    }
  }
  const after = commandState();
  if (after.ours) {
    log(`  ${doneText(`the zoomdown command runs this copy: ${after.found}`, color)}`);
    return true;
  }
  if (after.found) {
    log(`  ${todoText(`another zoomdown comes first on your PATH: ${after.found}. Remove that one, or put ${globalBin()} before it.`, color)}`);
    return false;
  }
  log(`  ${todoText(`the command is in ${globalBin()}, which is not on your PATH: add that folder to PATH in your shell's settings, then open a new terminal.`, color)}`);
  return false;
}

const HELP = `The setup of a full copy of ZoomDown.

  npm run setup            all of the three below
  npm run setup:command    install the dependencies and link the zoomdown command
  npm run setup:editors    find the text editors and set them up
  npm run setup:ai         find the AI assistants and set up the design skill

After --, each takes --list (show, change nothing) and --remove (undo):
  npm run setup -- --list
  npm run setup:editors -- --only vscode,emacs
Editors: ${EDITOR_KEYS.join(', ')}. Assistants: claude, codex.`;

async function main(argv) {
  const step = argv[0];
  const rest = argv.slice(1);
  if (!['all', 'command', 'editors', 'ai'].includes(step) || rest.includes('--help') || rest.includes('-h')) return void console.log(HELP);
  const list = rest.includes('--list');
  const remove = rest.includes('--remove');
  const only = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--only') only.push(...(rest[++i] ?? '').split(',').filter(Boolean));
    else if (!['--list', '--remove'].includes(rest[i]) && step !== 'ai') throw new Error(`unknown option ${rest[i]}\n\n${HELP}`);
  }
  if (step === 'all' && only.length) throw new Error('--only goes with setup:editors or setup:ai');
  let ok = true;
  let apps = [];
  const color = colorEnabled();
  const section = (title) => step === 'all' && console.log(`\n${title}`);
  if (step === 'all' || step === 'command') {
    section('The zoomdown command');
    ok = setupCommand({ list, remove, color }) && ok;
  }
  if (step === 'all' || step === 'editors') {
    section('Text editors');
    setupEditors({ only, list, remove, color, log: (line) => console.log(step === 'all' ? `  ${line}` : line) });
  }
  if (step === 'all' || step === 'ai') {
    section('AI assistants');
    const options = step === 'ai' ? parseAiOptions(rest, homedir()) : { only: [], list, remove, instruction: true, zip: null, appZip: APP_ZIP };
    ({ apps } = await setupAssistants({ ...options, color, log: (line) => console.log(step === 'all' ? `  ${line}` : line) }));
  }
  if (step === 'all' && !list && !remove) {
    // What is left to the user: the apps that keep their skills online, which no setup can reach.
    const left = apps.length ? ` Left to you: the steps for ${joinNames(apps)}, under "To do by hand" above.` : '';
    console.log(ok
      ? `\n${doneText('Done.', color)} Open a .zd file in your editor and press Ctrl+Alt+B (⌘⌥B on macOS) to start the preview.${left}`
      : `\n${todoText('The zoomdown command is not ready: see above. The editors use it, so fix that first and run npm run setup again.', color)}`);
  }
  if (!ok) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`setup: ${error.message}`);
    process.exit(1);
  });
}
