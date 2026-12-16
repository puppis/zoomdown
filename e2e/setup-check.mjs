// npm run setup -- --only editors and --only ai on Windows, against a fake home whose path has spaces
// and non-ASCII letters (USERPROFILE, APPDATA and LOCALAPPDATA pointing into it), with fake VS Code,
// Sublime Text, JetBrains, Claude Code and Codex folders; then the same with --remove. Checks the
// junctions, extensions.json and the paths written, and prints every finding; exits 1 on a failure.
//   node e2e/setup-check.mjs [RESULTS_FOLDER]
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const RESULTS = resolve(process.argv[2] ?? join(ROOT, 'e2e-results'));
const HOME = join(process.env.RUNNER_TEMP ?? tmpdir(), 'Fake home é ü', 'Zoë Müller');
const APPDATA = join(HOME, 'AppData', 'Roaming');
const LOCALAPPDATA = join(HOME, 'AppData', 'Local');
const env = { ...process.env, USERPROFILE: HOME, HOME, APPDATA, LOCALAPPDATA, CLAUDE_CONFIG_DIR: '', CODEX_HOME: '' };
delete env.CLAUDE_CONFIG_DIR;
delete env.CODEX_HOME;
const version = JSON.parse(readFileSync(join(ROOT, 'editing', 'vscode', 'zoomdown-markup', 'package.json'), 'utf8')).version;
const lines = [];
let failures = 0;

function say(line) {
  console.log(line);
  lines.push(line);
}

function check(what, ok, detail = '') {
  if (!ok) failures += 1;
  say(`${ok ? 'PASS' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`);
}

function npm(args) {
  const result = spawnSync('npm', args, { cwd: ROOT, env, encoding: 'utf8', shell: process.platform === 'win32' });
  say(`> npm ${args.join(' ')} (status ${result.status})`);
  for (const line of `${result.stdout}${result.stderr}`.split(/\r?\n/)) if (line.trim()) say(`  ${line}`);
  return result;
}

/** Whether `path` is a junction or link to `source`. */
function linkedTo(path, source) {
  try {
    return lstatSync(path).isSymbolicLink() && realpathSync(path) === realpathSync(source);
  } catch {
    return false;
  }
}

/** The kind of `path` as Windows tells it (Junction, SymbolicLink, or nothing). */
function linkType(path) {
  if (process.platform !== 'win32') return '';
  const result = spawnSync('powershell', ['-NoProfile', '-Command', `(Get-Item -LiteralPath '${path.replace(/'/g, "''")}' -Force).LinkType`], { encoding: 'utf8' });
  return result.stdout.trim();
}

rmSync(join(process.env.RUNNER_TEMP ?? tmpdir(), 'Fake home é ü'), { recursive: true, force: true });
const vscodeExtensions = join(HOME, '.vscode', 'extensions');
for (const folder of [vscodeExtensions, join(APPDATA, 'Code', 'User'), join(APPDATA, 'Sublime Text', 'Packages'), join(APPDATA, 'JetBrains', 'WebStorm2025.3'), join(HOME, '.claude'), join(HOME, '.codex')]) mkdirSync(folder, { recursive: true });
writeFileSync(join(vscodeExtensions, 'extensions.json'), '[]');
say(`fake home: ${HOME}`);

npm(['run', 'setup', '--', '--only', 'editors', '--list']);
npm(['run', 'setup', '--', '--only', 'vscode,sublime,jetbrains']);
const extension = join(vscodeExtensions, `zoomdown.zoomdown-markup-${version}`);
check('VS Code: the extension is linked', linkedTo(extension, join(ROOT, 'editing', 'vscode', 'zoomdown-markup')), linkType(extension));
let listed = [];
try {
  listed = JSON.parse(readFileSync(join(vscodeExtensions, 'extensions.json'), 'utf8'));
} catch (error) {
  say(`extensions.json: ${error.message}`);
}
const entry = listed.find((item) => item?.identifier?.id === 'zoomdown.zoomdown-markup');
say(`extensions.json entry: ${JSON.stringify(entry)}`);
const expectedPath = `/${extension[0].toLowerCase()}${extension.slice(1).replace(/\\/g, '/')}`;
check('VS Code: extensions.json names the extension', entry?.location?.path === expectedPath, `${entry?.location?.path} vs ${expectedPath}`);
const sublime = join(APPDATA, 'Sublime Text', 'Packages', 'ZoomDown');
check('Sublime Text: the package is linked', linkedTo(sublime, join(ROOT, 'editing', 'sublime', 'ZoomDown')), linkType(sublime));
const tools = join(APPDATA, 'JetBrains', 'WebStorm2025.3', 'tools', 'ZoomDown.xml');
check('JetBrains: the tools are copied', existsSync(tools) && readFileSync(tools, 'utf8') === readFileSync(join(ROOT, 'editing', 'jetbrains', 'ZoomDown.xml'), 'utf8'));
// The real VS Code of the runner, when it has one, reading the fake extensions folder.
const code = spawnSync('code', ['--extensions-dir', vscodeExtensions, '--list-extensions', '--show-versions'], { encoding: 'utf8', shell: true, timeout: 120_000 });
say(`code --list-extensions (status ${code.status}): ${(code.stdout ?? '').trim().replace(/\r?\n/g, ', ')}`);
if (code.status === 0) check('VS Code lists the linked extension', /zoomdown\.zoomdown-markup@/.test(code.stdout));

npm(['run', 'setup', '--', '--only', 'ai', '--yes']);
const skill = (folder) => join(folder, 'zoomdown-slide-design');
check('Claude Code: the skill is linked', linkedTo(skill(join(HOME, '.claude', 'skills')), join(ROOT, 'editing', 'skills', 'zoomdown-slide-design')), linkType(skill(join(HOME, '.claude', 'skills'))));
check('Codex: the skill is linked', linkedTo(skill(join(HOME, '.agents', 'skills')), join(ROOT, 'editing', 'skills', 'zoomdown-slide-design')));
const claudeMd = join(HOME, '.claude', 'CLAUDE.md');
check('Claude Code: the instruction is in CLAUDE.md', existsSync(claudeMd) && readFileSync(claudeMd, 'utf8').includes('zoomdown-slide-design skill'));
check('Codex: the instruction is in AGENTS.md', existsSync(join(HOME, '.codex', 'AGENTS.md')) && readFileSync(join(HOME, '.codex', 'AGENTS.md'), 'utf8').includes('zoomdown-slide-design skill'));
npm(['run', 'setup', '--', '--list']);

npm(['run', 'setup', '--', '--only', 'vscode,sublime,jetbrains', '--remove']);
npm(['run', 'setup', '--', '--only', 'ai', '--remove']);
check('VS Code: the link is gone', !existsSync(extension));
check('VS Code: extensions.json no longer names it', !JSON.parse(readFileSync(join(vscodeExtensions, 'extensions.json'), 'utf8')).some((item) => item?.identifier?.id === 'zoomdown.zoomdown-markup'));
check('Sublime Text: the link is gone', !existsSync(sublime));
check('JetBrains: the tools are gone', !existsSync(tools));
check('Claude Code: the link is gone', !existsSync(skill(join(HOME, '.claude', 'skills'))));
check('Claude Code: CLAUDE.md is empty again', readFileSync(claudeMd, 'utf8') === '');
// The folders the links led to are still there: a removal must never follow a junction.
check('ZoomDown\'s own folders are intact', existsSync(join(ROOT, 'editing', 'vscode', 'zoomdown-markup', 'package.json')) && existsSync(join(ROOT, 'editing', 'skills', 'zoomdown-slide-design', 'SKILL.md')) && existsSync(join(ROOT, 'editing', 'sublime', 'ZoomDown', 'zoomdown.py')));

mkdirSync(RESULTS, { recursive: true });
writeFileSync(join(RESULTS, 'setup-check.log'), `${lines.join('\n')}\n`);
say(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
