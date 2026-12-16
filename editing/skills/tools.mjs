/**
 * Adds ZoomDown's tools for AI assistants (`zoomdown mcp`, bin/mcp.mjs) to the assistants of this
 * computer, and takes them out again: Claude Code through its own `claude mcp` command, Codex and
 * the ChatGPT app in the settings file they share (`~/.codex/config.toml`, between two marker
 * lines), and the Claude app in its `claude_desktop_config.json`. A server named zoomdown that
 * another setup made (one that does not run ZoomDown's mcp) is left alone.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join, posix, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasBlock, onPath, removeBlock, short, writeBlock } from '../files.mjs';

const here = dirname(fileURLToPath(import.meta.url));

/** The name the tools have in each assistant. */
export const SERVER = 'zoomdown';
export const TOML_BEGIN = '# zoomdown tools: begin (added by ZoomDown\'s setup, which also takes them out)';
export const TOML_END = '# zoomdown tools: end';

/**
 * The program an assistant starts for the tools: Node.js (or the desktop app's own program, run as
 * Node.js) with ZoomDown's command and `mcp`, by their full paths, since the apps don't search the
 * folders a terminal does. `script` is the zoomdown.mjs of this copy unless given.
 */
export function toolsCommand({ execPath = process.execPath, script = join(here, '..', '..', 'bin', 'zoomdown.mjs'), electron = Boolean(process.versions.electron) } = {}) {
  return { command: execPath, args: [script, 'mcp'], ...(electron ? { env: { ELECTRON_RUN_AS_NODE: '1' } } : {}) };
}

/** Whether a server's settings start ZoomDown's tools (from this copy or another). */
function zoomdownServer(entry) {
  return Boolean(entry && Array.isArray(entry.args) && entry.args.length >= 2 && /zoomdown\.mjs$/.test(String(entry.args[0])) && entry.args[1] === 'mcp');
}

function sameServer(entry, wanted) {
  return zoomdownServer(entry) && entry.command === wanted.command && JSON.stringify(entry.args) === JSON.stringify(wanted.args)
    && JSON.stringify(entry.env ?? {}) === JSON.stringify(wanted.env ?? {});
}

/**
 * The assistants that can take the tools, and whether each looks installed. `chatgpt` says whether
 * the ChatGPT app is installed, when the caller knows already.
 */
export function toolTargets({ env = process.env, home = homedir(), platform = process.platform, exists = existsSync, chatgpt = undefined } = {}) {
  // The paths of the system named, whatever system computes them (the tests).
  const { join } = platform === 'win32' ? win32 : posix;
  const claude = env.CLAUDE_CONFIG_DIR || join(home, '.claude');
  const codex = env.CODEX_HOME || join(home, '.codex');
  chatgpt ??= platform === 'darwin' && ['/Applications/ChatGPT.app', join(home, 'Applications', 'ChatGPT.app')].some((path) => exists(path));
  const appFolder = platform === 'darwin' ? join(home, 'Library', 'Application Support', 'Claude')
    : platform === 'win32' ? join(env.APPDATA || join(home, 'AppData', 'Roaming'), 'Claude')
      : join(env.XDG_CONFIG_HOME || join(home, '.config'), 'Claude');
  return [
    { key: 'claude', name: 'Claude Code', kind: 'claude', installed: exists(claude), file: env.CLAUDE_CONFIG_DIR ? join(env.CLAUDE_CONFIG_DIR, '.claude.json') : join(home, '.claude.json') },
    { key: 'codex', name: chatgpt ? 'Codex and the ChatGPT app' : 'Codex', kind: 'toml', installed: exists(codex) || chatgpt, file: join(codex, 'config.toml') },
    { key: 'claude-app', name: 'the Claude app', kind: 'json', installed: exists(appFolder), file: join(appFolder, 'claude_desktop_config.json') },
  ];
}

/** The lines of the Codex settings that start the tools. */
export function tomlBody(command) {
  const quote = (text) => JSON.stringify(text);
  return [
    `[mcp_servers.${SERVER}]`,
    `command = ${quote(command.command)}`,
    `args = [${command.args.map(quote).join(', ')}]`,
    ...(command.env ? [`env = { ${Object.entries(command.env).map(([key, value]) => `${key} = ${quote(value)}`).join(', ')} }`] : []),
    // Opening a large deck takes up to half a minute; Codex waits 60 seconds by default.
    'tool_timeout_sec = 120',
  ].join('\n');
}

function readJson(file) {
  if (!existsSync(file)) return {};
  const text = readFileSync(file, 'utf8');
  if (!text.trim()) return {};
  return JSON.parse(text);
}

/**
 * Whether `target` has the tools: 'ours' (as `command` starts them), 'outdated' (ZoomDown's
 * tools from another copy or version), 'other' (a server named zoomdown of its own), 'none', or
 * 'unreadable' (a settings file that is not valid).
 */
export function toolsState(target, command) {
  try {
    if (target.kind === 'toml') {
      if (!existsSync(target.file)) return 'none';
      const text = readFileSync(target.file, 'utf8');
      if (text.includes(TOML_BEGIN)) return text.includes(`${TOML_BEGIN}\n${tomlBody(command)}\n${TOML_END}`) ? 'ours' : 'outdated';
      return new RegExp(`^\\s*\\[mcp_servers\\.${SERVER}\\]`, 'm').test(text) ? 'other' : 'none';
    }
    const entry = readJson(target.file).mcpServers?.[SERVER];
    if (!entry) return 'none';
    if (sameServer(entry, command)) return 'ours';
    return zoomdownServer(entry) ? 'outdated' : 'other';
  } catch {
    return 'unreadable';
  }
}

/**
 * The `claude mcp add` command that adds the tools to Claude Code. The name comes before --env,
 * since --env takes every word up to the next option or `--`: written after it, the name would be
 * read as a variable.
 */
export function claudeAdd(command) {
  return ['mcp', 'add', '--scope', 'user', SERVER, ...Object.entries(command.env ?? {}).flatMap(([key, value]) => ['--env', `${key}=${value}`]), '--', command.command, ...command.args];
}

/**
 * Where Claude Code's installers put the claude command, for a PATH that lacks it: the native
 * installer (~/.local/bin), the older local install, Homebrew and npm.
 */
export function claudePlaces({ home = homedir(), env = process.env, platform = process.platform } = {}) {
  const { join } = platform === 'win32' ? win32 : posix;
  if (platform === 'win32') return [join(home, '.local', 'bin', 'claude.exe'), join(env.APPDATA || join(home, 'AppData', 'Roaming'), 'npm', 'claude.cmd')];
  return [join(home, '.local', 'bin', 'claude'), join(home, '.claude', 'local', 'claude'), '/opt/homebrew/bin/claude', '/usr/local/bin/claude', join(home, '.npm-global', 'bin', 'claude')];
}

/** The claude command: on the PATH, else in one of `places`; null when neither has it. */
function findClaude(env, places) {
  return onPath('claude', env) ?? places.find((path) => existsSync(path)) ?? null;
}

/**
 * Run the claude command found at `claude` with its own folder first on the PATH, so that a claude
 * installed with npm finds the node beside it.
 */
function runClaude(run, claude, args, env) {
  const key = env.PATH === undefined && env.Path !== undefined ? 'Path' : 'PATH';
  const path = [dirname(claude), env[key]].filter(Boolean).join(delimiter);
  run(claude, args, { stdio: 'ignore', env: { ...env, [key]: path } });
}

/** What adding the tools to `target` changes, in plain words. */
export function toolsPlan(target, command, home = homedir()) {
  const where = {
    claude: `Runs claude ${claudeAdd(command).slice(0, 5).join(' ')} … (Claude Code keeps it in ${short(target.file, home)}).`,
    toml: `Adds [mcp_servers.${SERVER}] to ${short(target.file, home)}, between marker lines.`,
    json: `Adds "${SERVER}" to "mcpServers" in ${short(target.file, home)}.`,
  }[target.kind];
  return [`Gives ${target.name} ZoomDown's tools (zoomdown mcp): it opens, checks and sees a deck itself while it edits.`, where];
}

/**
 * Add the tools to `target`. Returns what happened: { done: 'added' | 'updated' | 'kept' } or
 * { left: reason } when the user must act (a command to run, a file to fix).
 */
export function addTools(target, command, { env = process.env, run = execFileSync, places = claudePlaces({ env }) } = {}) {
  const state = toolsState(target, command);
  if (state === 'ours') return { done: 'kept' };
  if (state === 'other') return { left: `${target.name} has a server named ${SERVER} of its own: left as it is.` };
  if (state === 'unreadable') return { left: `${short(target.file, homedir())} is not valid: fix it, then run this again.` };
  if (target.kind === 'claude') {
    const claude = findClaude(env, places);
    const words = ['claude', ...claudeAdd(command)].map((part) => (/^[\w./:=-]+$/.test(part) ? part : JSON.stringify(part))).join(' ');
    if (!claude) return { left: `The claude command was not found. Run this in a terminal: ${words}` };
    // The claude command runs with the environment given, as a terminal would run it.
    try {
      if (state === 'outdated') runClaude(run, claude, ['mcp', 'remove', '--scope', 'user', SERVER], env);
      runClaude(run, claude, claudeAdd(command), env);
    } catch (error) {
      return { left: `${short(claude, homedir())} did not add them (${String(error?.message ?? error).split('\n')[0]}). Run this in a terminal: ${words}` };
    }
    return { done: state === 'outdated' ? 'updated' : 'added' };
  }
  if (target.kind === 'toml') return { done: writeBlock(target.file, tomlBody(command), TOML_BEGIN, TOML_END) };
  const settings = readJson(target.file);
  settings.mcpServers = { ...(settings.mcpServers ?? {}), [SERVER]: { command: command.command, args: command.args, ...(command.env ? { env: command.env } : {}) } };
  mkdirSync(dirname(target.file), { recursive: true });
  writeFileSync(target.file, `${JSON.stringify(settings, null, 2)}\n`);
  return { done: state === 'outdated' ? 'updated' : 'added' };
}

/** Take ZoomDown's tools out of `target`: 'removed', 'absent', or 'left' for a zoomdown server of its own. */
export function removeTools(target, { env = process.env, run = execFileSync, places = claudePlaces({ env }) } = {}) {
  if (target.kind === 'toml') return existsSync(target.file) && hasBlock(target.file, TOML_BEGIN) ? removeBlock(target.file, TOML_BEGIN, TOML_END) : 'absent';
  let entry;
  try {
    entry = readJson(target.file).mcpServers?.[SERVER];
  } catch {
    return 'absent';
  }
  if (!entry) return 'absent';
  if (!zoomdownServer(entry)) return 'left';
  if (target.kind === 'claude') {
    const claude = findClaude(env, places);
    if (!claude) return 'left';
    runClaude(run, claude, ['mcp', 'remove', '--scope', 'user', SERVER], env);
    return 'removed';
  }
  const settings = readJson(target.file);
  delete settings.mcpServers[SERVER];
  writeFileSync(target.file, `${JSON.stringify(settings, null, 2)}\n`);
  return 'removed';
}
