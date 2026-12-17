/**
 * The desktop app's setup of what a full copy of ZoomDown sets up with `npm run setup`: the
 * `zoomdown` command, the text editors and the AI assistants' design skill. The app asks at its
 * first start and again after each update (see main.mjs), with what is set up already ticked, and
 * from the menu at any time.
 *
 * Each part is put where its system expects it:
 * - the command: on macOS a link in /usr/local/bin to the launcher the app carries (as VS Code's
 *   "Install 'code' command in PATH" does), asking for an administrator's password only when that
 *   folder is not writable; on Linux a link in ~/.local/bin, the folder for a user's own programs
 *   (an AppImage, which moves and is mounted anew at each start, gets a small script there
 *   instead); on Windows the launcher's folder on the user's PATH, in the registry, as installers
 *   do. The launcher runs the app's own program as Node.js, so no Node.js is needed.
 * - the editors' and the skill's files: a copy in the user's data folder (Application Support on
 *   macOS, %LOCALAPPDATA% on Windows, ~/.local/share on Linux), refreshed when the app's version
 *   changes, which the editors and the assistants link to, as they link to a full copy. Never a
 *   link into the app itself: an editor writing in its folder (Vim's help index, say) would
 *   change the app, and break its signature on macOS.
 * A part set up from another copy of ZoomDown (a full copy next to the app) is left alone unless
 * the user ticks it, which moves it over to the app.
 *
 * Nothing here needs Electron, so that it runs in the tests: `context` carries the system, the
 * folders and the app's paths, and `run` runs a program.
 */
import { execFileSync } from 'node:child_process';
import { accessSync, chmodSync, constants, cpSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, posix, resolve, sep, win32 } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The file in the copy of the editing folder that says which version of the app made it. */
const VERSION_FILE = '.zoomdown-version';

/** A first line that marks a script as the app's own command, which the app may rewrite or remove. */
export const SCRIPT_MARK = '# zoomdown: the command of the ZoomDown app, made by its setup';

/** The folder where the app keeps the copy of its editor and skill files, by the system's custom. */
export function dataFolder({ platform, env, home }) {
  const { join } = platform === 'win32' ? win32 : posix;
  if (platform === 'darwin') return join(home, 'Library', 'Application Support', 'ZoomDown');
  if (platform === 'win32') return join(env.LOCALAPPDATA || join(home, 'AppData', 'Local'), 'ZoomDown');
  return join(env.XDG_DATA_HOME || join(home, '.local', 'share'), 'zoomdown');
}

/** The copy of the editing folder in the data folder. */
export function filesFolder(context) {
  return join(dataFolder(context), 'editing');
}

/**
 * Make the copy of the app's editing folder, or make it again when another version of the app
 * made it (`force` makes it in any case). Returns its path. The editors and the assistants link
 * into it, so the links stay valid while the files change under them.
 */
export function refreshFiles(context, { force = false } = {}) {
  const target = filesFolder(context);
  const marker = join(target, VERSION_FILE);
  let made = null;
  try {
    made = readFileSync(marker, 'utf8').trim();
  } catch {
    /* no copy yet */
  }
  // A build from a copy of ZoomDown carries the fingerprint of its files: a new build of the same version refreshes the copy too.
  const mark = context.build ? `${context.version}+${context.build}` : context.version;
  if (!force && made === mark) return target;
  rmSync(target, { recursive: true, force: true });
  mkdirSync(dirname(target), { recursive: true });
  cpSync(join(context.appPath, 'editing'), target, { recursive: true, filter: (path) => !path.split(sep).some((part) => part === 'node_modules' || part === '.DS_Store') });
  writeFileSync(marker, `${mark}\n`);
  return target;
}

/** Whether `path` can be written to by this user (for a folder: whether files can be made in it). */
function writable(path) {
  try {
    accessSync(path, constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/** What the shell prints the PATH between, so that what a profile prints around it is left out. */
const PATH_MARK = '__ZOOMDOWN_PATH__';

/**
 * The arguments that make the user's shell print its PATH as a terminal has it: a login shell
 * that is interactive too, since many profiles set the PATH in ~/.zshrc or ~/.bashrc only (nvm,
 * Claude Code's installer).
 */
export const SHELL_PATH_ARGS = ['-ilc', `printf '${PATH_MARK}%s${PATH_MARK}' "$PATH"`];

/** How long the shell may take: an interactive profile can take seconds. */
export const SHELL_PATH_TIMEOUT = 10000;

/** The folders of the PATH in what the shell printed for SHELL_PATH_ARGS (none when it printed no PATH). */
export function shellPathOf(output) {
  const found = new RegExp(`${PATH_MARK}([^\\n]*?)${PATH_MARK}`).exec(String(output ?? ''));
  return found ? found[1].split(':').filter(Boolean) : [];
}

/** The login shell's PATH of each context, asked once: an interactive shell takes time. */
const loginPaths = new WeakMap();

/** The folders of the PATH a terminal would have (macOS and Linux), which editors started from the desktop also find. */
export function loginPath(context) {
  if (context.platform === 'win32') return (context.env.Path || context.env.PATH || '').split(delimiter).filter(Boolean);
  if (loginPaths.has(context)) return loginPaths.get(context);
  const shell = context.env.SHELL || '/bin/sh';
  let found = [];
  try {
    found = shellPathOf(context.run(shell, SHELL_PATH_ARGS, { timeout: SHELL_PATH_TIMEOUT }));
  } catch {
    /* the shell did not answer: the app's own PATH stands in */
  }
  const path = found.length ? found : (context.env.PATH || '').split(':').filter(Boolean);
  loginPaths.set(context, path);
  return path;
}

/** The first `zoomdown` on the folders `path`, or null (on Windows, the .cmd or .exe that runs). */
function findCommand(path, platform) {
  const names = platform === 'win32' ? ['zoomdown.cmd', 'zoomdown.exe', 'zoomdown.bat'] : ['zoomdown'];
  for (const dir of path) {
    for (const name of names) {
      const file = join(dir, name);
      if (existsSync(file)) return file;
    }
  }
  return null;
}

/** The real path of `path`, or `path` itself when it cannot be resolved. */
function real(path) {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

/** The script that runs an AppImage's command-line tool: the AppImage mounts itself, and APPDIR names the mount. */
export function appImageScript(appImage) {
  const entry = "const f=process.env.APPDIR+'/resources/app/bin/zoomdown.mjs';process.argv.splice(1,0,f);import(require('url').pathToFileURL(f).href)";
  return `#!/bin/sh\n${SCRIPT_MARK} (for the AppImage below; the app writes it again when the AppImage moves)\nELECTRON_RUN_AS_NODE=1 exec ${shellQuote(appImage)} -e ${shellQuote(entry)} "$@"\n`;
}

/** `text` quoted for a POSIX shell. */
function shellQuote(text) {
  return `'${String(text).replace(/'/g, "'\\''")}'`;
}

/**
 * How the command is installed on this system, and whether it can be: `how` is 'link' (a link to
 * the launcher the app carries), 'script' (an AppImage's script) or 'path' (the launcher's folder
 * on the user's PATH, Windows); `target` is the link, the script or the folder; `admin` says
 * whether macOS will ask for an administrator's password. Null `how` with a `reason` when this
 * copy of the app cannot give a command that lasts (a disk image, a portable program).
 */
export function commandPlan(context) {
  const { platform, home, install, appPath, env } = context;
  const { join } = platform === 'win32' ? win32 : posix;
  const launcher = join(appPath, 'desktop', 'bin', 'zoomdown.sh');
  if (platform === 'darwin') {
    // Not from a disk image (an app at the top of a volume) nor from where macOS moves an app it has not let run yet.
    const fixed = install?.kind === 'mac' && install.self && !/^\/Volumes\/[^/]+\/[^/]+\.app$|\/AppTranslocation\//.test(install.target);
    if (!fixed) return { how: null, reason: 'Move ZoomDown to Applications and open it there so the command can find the app.' };
    const folder = '/usr/local/bin';
    return { how: 'link', source: launcher, folder, target: join(folder, 'zoomdown'), admin: !(existsSync(folder) ? writable(folder) : writable('/usr/local')) };
  }
  if (platform === 'linux') {
    const folder = join(home, '.local', 'bin');
    if (install?.kind === 'appimage' && env.APPIMAGE) return { how: 'script', source: env.APPIMAGE, folder, target: join(folder, 'zoomdown'), admin: false };
    if (install?.kind === 'deb') return { how: 'link', source: launcher, folder, target: join(folder, 'zoomdown'), admin: false };
    return { how: null, reason: 'Install the Linux package or use the AppImage to set up the command.' };
  }
  if (platform === 'win32') {
    if (install?.kind !== 'nsis') return { how: null, reason: 'Use the Windows installer to set up the command. The portable app can’t install it.' };
    const folder = join(appPath, 'desktop', 'bin', 'win');
    return { how: 'path', source: join(folder, 'zoomdown.cmd'), folder, target: folder, admin: false };
  }
  return { how: null, reason: 'Unavailable on this system.' };
}

/**
 * The command's state: 'ours' when it is set up by this app, 'other' when another `zoomdown`
 * answers on the PATH (a full copy of ZoomDown, with `found`), else 'none'.
 */
export function commandState(context, plan = commandPlan(context), path = loginPath(context)) {
  let ours = false;
  if (plan.how === 'link') {
    try {
      ours = lstatSync(plan.target).isSymbolicLink() && real(plan.target) === real(plan.source);
    } catch {
      /* nothing there */
    }
  } else if (plan.how === 'script') {
    try {
      ours = readFileSync(plan.target, 'utf8').includes(SCRIPT_MARK);
    } catch {
      /* nothing there */
    }
  } else if (plan.how === 'path') {
    ours = context.userPath().some((dir) => real(dir).toLowerCase() === real(plan.folder).toLowerCase());
  }
  if (ours) return { state: 'ours', found: plan.target };
  const found = findCommand(path, context.platform);
  // The Linux package puts the app itself on the PATH as zoomdown: that one starts the app, it is no command-line tool.
  const root = dirname(dirname(context.appPath));
  if (found && !real(found).startsWith(root + sep)) return { state: 'other', found };
  return { state: 'none', found: null };
}

/** The user's PATH from the registry, unexpanded (Windows), as a list of folders. */
function windowsUserPath(run) {
  const script = "$k=[Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment');if($k){$k.GetValue('Path','',[Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)}";
  try {
    return run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { timeout: 15000 }).trim().split(';').filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Write the user's PATH (Windows) as the registry keeps it, an expandable string so that folders
 * written with %VARIABLES% keep working, and tell the running programs that it changed (a value
 * set and cleared through .NET sends the notice Explorer listens to).
 */
function setWindowsUserPath(run, folders) {
  const value = folders.join(';').replace(/'/g, "''");
  const script = `$k=[Microsoft.Win32.Registry]::CurrentUser.CreateSubKey('Environment');$k.SetValue('Path','${value}',[Microsoft.Win32.RegistryValueKind]::ExpandString);[Environment]::SetEnvironmentVariable('ZOOMDOWN_PATH_CHANGED','1','User');[Environment]::SetEnvironmentVariable('ZOOMDOWN_PATH_CHANGED',$null,'User')`;
  run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { timeout: 30000 });
}

/** `text` as an AppleScript string. */
function appleString(text) {
  return `"${String(text).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** Run `command` (a shell line) as an administrator on macOS: the system asks for the password. */
function asAdministrator(run, command) {
  run('osascript', ['-e', `do shell script ${appleString(command)} with administrator privileges`], { timeout: 300000 });
}

/** Set up the command, or with `remove`, take it out. Returns what was done, as result lines. */
export function setCommand(context, { remove = false, plan = commandPlan(context) } = {}) {
  const lines = [];
  if (!plan.how) return [{ text: plan.reason, kind: 'todo' }];
  const { run } = context;
  if (plan.how === 'path') {
    const before = context.userPath();
    const others = before.filter((dir) => real(dir).toLowerCase() !== real(plan.folder).toLowerCase());
    setWindowsUserPath(run, remove ? others : [...others, plan.folder]);
    lines.push(remove
      ? { text: `Removed ${plan.folder} from your PATH.`, kind: 'done' }
      : { text: `Added ${plan.folder} to your PATH. New terminals and editors can now find zoomdown.`, kind: 'done' });
    if (!remove) lines.push({ text: 'Restart open editors and terminals to use the new PATH.', kind: 'todo' });
    return lines;
  }
  if (remove) {
    const state = commandState(context, plan, [plan.folder]);
    if (state.state !== 'ours') return [{ text: `Left ${plan.target} in place because another installation manages it.`, kind: 'plain' }];
    if (plan.admin) asAdministrator(run, `rm -f '${plan.target.replace(/'/g, "'\\''")}'`);
    else unlinkSync(plan.target);
    return [{ text: `removed ${plan.target}`, kind: 'done' }];
  }
  if (plan.how === 'link') {
    if (plan.admin) {
      asAdministrator(run, `mkdir -p ${shellQuote(plan.folder)} && ln -sfn ${shellQuote(plan.source)} ${shellQuote(plan.target)}`);
    } else {
      mkdirSync(plan.folder, { recursive: true });
      rmSync(plan.target, { force: true });
      symlinkSync(plan.source, plan.target);
    }
    lines.push({ text: `linked ${plan.target} to the app's command`, kind: 'done' });
  } else {
    mkdirSync(plan.folder, { recursive: true });
    rmSync(plan.target, { force: true });
    writeFileSync(plan.target, appImageScript(plan.source));
    chmodSync(plan.target, 0o755);
    lines.push({ text: `Created ${plan.target} to run the command from this AppImage.`, kind: 'done' });
  }
  const path = loginPath(context);
  if (!path.some((dir) => real(dir) === real(plan.folder))) {
    lines.push({ text: context.platform === 'linux'
      ? `${plan.folder} is missing from your PATH. On Ubuntu, log out and back in. On other systems, add the folder to PATH in ~/.profile.`
      : `Add ${plan.folder} to PATH in your shell settings.`, kind: 'todo' });
  } else {
    const first = findCommand(path, context.platform);
    if (first && real(first) !== real(plan.target) && real(first) !== real(plan.source)) lines.push({ text: `Your PATH lists another zoomdown command first: ${first}`, kind: 'todo' });
  }
  return lines;
}

/** The app's modules for the editors (from the copy, so that the links lead there) and the skill (from the app, given the copy's paths). */
async function modules(context) {
  const files = filesFolder(context);
  const load = context.load ?? ((path) => import(pathToFileURL(path).href));
  const editorsModule = await load(join(files, 'editors.mjs'));
  const skillsModule = await load(join(context.appPath, 'editing', 'skills', 'install.mjs'));
  return { files, editorsModule, skillsModule, skill: join(files, 'skills', skillsModule.SKILL_NAME) };
}

/**
 * Everything the setup can do here, as rows of the dialog: the command, each editor found, each
 * AI assistant found, and the skill's zip for the Claude and ChatGPT apps where they are
 * installed. Each row has an `id`, a `group`, a `name`, a `state` ('ours', 'other' or 'none', or
 * 'unavailable' with a `note`), and `on`, whether it starts ticked: what the app set up, or at the
 * first setup everything found that no other copy of ZoomDown set up (`remembered` lists the rows
 * the user chose last time, after an update).
 */
export async function setupRows(context, remembered = null) {
  refreshFiles(context);
  const { editorsModule, skillsModule, skill } = await modules(context);
  const rows = [];
  const tick = (id, state) => (state === 'ours' || (remembered ? remembered.includes(id) && state !== 'other' : state === 'none'));
  const plan = commandPlan(context);
  if (!plan.how) {
    rows.push({ id: 'command', group: 'command', name: 'The zoomdown command', state: 'unavailable', note: plan.reason, on: false });
  } else {
    const { state, found } = commandState(context, plan);
    const note = state === 'ours' ? `set up: ${plan.how === 'path' ? `${plan.folder} is on your PATH` : plan.target}`
      : state === 'other' ? `Found zoomdown at ${found}. Select this option to replace it with the app’s command.`
        : `${plan.how === 'path' ? `Puts ${plan.folder} on your PATH` : `Links ${plan.target} to the app's command`}, which your editors' shortcuts and the AI assistants' checks use.${plan.admin ? ' macOS asks for your password.' : ''}`;
    rows.push({ id: 'command', group: 'command', name: 'The zoomdown command', state, note, on: tick('command', state) });
  }
  const editors = editorsModule.editors({ env: context.env, home: context.home, platform: context.platform });
  editors.forEach((editor, index) => {
    if (!editor.found) return;
    const other = editor.elsewhere();
    const state = editor.state() === 'set up' ? 'ours' : other ? 'other' : 'none';
    const id = `editor:${editor.key}:${index}`;
    // What its setup changes, in the words npm run setup uses before it asks.
    const changes = editor.plan ? editor.plan().join(' ') : '';
    rows.push({ id, group: 'editors', name: editor.name, state, on: tick(id, state), note: state === 'ours' ? 'set up' : state === 'other' ? `Configured from ${other}. Select to let the app manage it. ${changes}`.trim() : changes || 'not set up' });
  });
  for (const assistant of skillsModule.assistants({ env: context.env, home: context.home })) {
    if (!assistant.installed) continue;
    const target = join(assistant.skills, skillsModule.SKILL_NAME);
    const other = skillsModule.skillElsewhere(assistant.skills, skill);
    let ours = false;
    try {
      ours = lstatSync(target).isSymbolicLink() && real(target) === real(skill);
    } catch {
      /* no skill there */
    }
    const state = ours ? 'ours' : other ? 'other' : 'none';
    const id = `assistant:${assistant.key}`;
    const changes = skillsModule.assistantPlan ? skillsModule.assistantPlan(assistant, { source: skill, home: context.home }).join(' ') : 'Install the design skill and an instruction to use it.';
    rows.push({ id, group: 'assistants', name: assistant.name, state, on: tick(id, state), note: state === 'ours' ? 'has the skill' : state === 'other' ? `Using the skill from ${other}. Select to switch to the app’s copy.` : changes });
  }
  // ZoomDown's tools for assistants (zoomdown mcp), which they start with this app's own program.
  if (skillsModule.toolTargets) {
    const command = skillsModule.toolsCommand();
    for (const target of skillsModule.toolTargets({ env: context.env, home: context.home, platform: context.platform })) {
      if (!target.installed) continue;
      const found = skillsModule.toolsState(target, command);
      const id = `tools:${target.key}`;
      const name = `ZoomDown's tools in ${target.name}`;
      if (found === 'unreadable') {
        rows.push({ id, group: 'assistants', name, state: 'unavailable', note: `Its settings file is not valid: ${tilde(target.file, context.home)}.`, on: false });
        continue;
      }
      const state = found === 'ours' ? 'ours' : found === 'none' ? 'none' : 'other';
      const note = found === 'ours' ? 'set up'
        : found === 'outdated' ? 'Set up from another copy of ZoomDown. Select to use the app’s.'
          : found === 'other' ? `${target.name} has a server named zoomdown of its own: the app leaves it alone.`
            : skillsModule.toolsPlan(target, command, context.home).join(' ');
      rows.push({ id, group: 'assistants', name, state, on: found === 'other' ? false : tick(id, state), note });
    }
  }
  const apps = skillsModule.apps({ home: context.home });
  if (apps.length) {
    const zip = join(dataFolder(context), `${skillsModule.SKILL_NAME}.zip`);
    const state = existsSync(zip) ? 'ours' : 'none';
    // The Claude app's synced copy says whether its upload is out of date: then the row says so, and is ticked.
    const warning = skillsModule.uploadWarning?.(skillsModule.claudeUpload?.({ home: context.home, source: skill })) ?? null;
    rows.push({ id: 'apps', group: 'assistants', name: `Skill zip file for ${skillsModule.joinNames(apps.map((found) => found.name))}`, state, on: Boolean(warning) || tick('apps', state), warning, note: warning ? `${warning} Select this to make the new zip file and see how to replace it.` : 'ZoomDown creates a zip file and shows you where to find it. Upload it to each app.' });
  }
  return rows;
}

/** `path` with the home folder written ~, as the editors' and the skill's setups say it. */
function tilde(path, home) {
  return path === home ? '~' : path.startsWith(home + sep) ? `~${path.slice(home.length)}` : path;
}

/** An editor's or the skill's line of words (a string, or { text, todo | plain }), as a result line. */
function line(item) {
  if (typeof item === 'string') return { text: item, kind: 'done' };
  return { text: item.text, kind: item.todo ? 'todo' : item.plain ? 'plain' : 'done' };
}

/**
 * Do what the user chose: set up each ticked row (again, for what was set up already, so that it
 * follows this version), take out each unticked one the app had set up, and leave the rest.
 * Returns the result lines, each in a `section`, and the zip for the apps when it was made.
 */
export async function applySetup(context, rows, chosen) {
  const { editorsModule, skillsModule, skill } = await modules(context);
  const results = [];
  const add = (section, entries) => results.push(...entries.map((entry) => ({ section, ...entry })));
  const wanted = (row) => chosen.includes(row.id);
  let zip = null;
  for (const row of rows) {
    if (row.state === 'unavailable') continue;
    const set = wanted(row);
    // Unticked and not the app's: nothing to do.
    if (!set && row.state !== 'ours') continue;
    try {
      if (row.id === 'command') {
        add(row.name, setCommand(context, { remove: !set }));
      } else if (row.group === 'editors') {
        const [, key, index] = row.id.split(':');
        const editor = editorsModule.editors({ env: context.env, home: context.home, platform: context.platform })[Number(index)];
        if (!editor || editor.key !== key) continue;
        add(row.name, (set ? editor.setup() : editor.remove()).map(line));
      } else if (row.id.startsWith('assistant:')) {
        const assistant = skillsModule.assistants({ env: context.env, home: context.home }).find((found) => `assistant:${found.key}` === row.id);
        if (!assistant) continue;
        if (set) {
          const done = skillsModule.linkSkill(assistant.skills, skill);
          add(row.name, [{ text: `the skill: ${{ kept: 'already linked', linked: 'linked', relinked: `linked (it came from ${tilde(done.from ?? '', context.home)})`, moved: `linked; the copy that was there is now ${tilde(done.from ?? '', context.home)}`, copied: 'copied (no link could be made)', refreshed: 'copied again (no link could be made)' }[done.action] ?? done.action}: ${tilde(done.target, context.home)}`, kind: done.action === 'copied' || done.action === 'refreshed' ? 'todo' : 'done' }]);
          const told = skillsModule.writeInstruction(assistant.instructions, readFileSync(join(filesFolder(context), 'skills', 'instruction.md'), 'utf8'));
          add(row.name, [{ text: `the standing instruction: ${{ added: 'added to', updated: 'updated in', kept: 'already in' }[told]} ${tilde(assistant.instructions, context.home)}`, kind: 'done' }, { text: `Start a new ${row.name} session to use the skill.`, kind: 'todo' }]);
        } else {
          const done = skillsModule.unlinkSkill(assistant.skills, skill);
          const removed = assistant.everyInstructions.filter((file) => skillsModule.removeInstruction(file) === 'removed');
          add(row.name, [{ text: done.action === 'removed' ? `removed the skill: ${tilde(done.target, context.home)}` : `left ${tilde(done.target, context.home)} in place`, kind: done.action === 'removed' ? 'done' : 'plain' }, ...removed.map((file) => ({ text: `removed the standing instruction from ${tilde(file, context.home)}`, kind: 'done' }))]);
        }
      } else if (row.id.startsWith('tools:')) {
        const target = skillsModule.toolTargets({ env: context.env, home: context.home, platform: context.platform }).find((found) => `tools:${found.key}` === row.id);
        if (!target) continue;
        // The claude command is found on the login shell's PATH, as a terminal finds it.
        const env = { ...context.env, PATH: loginPath(context).join(delimiter) };
        if (set) {
          const result = skillsModule.addTools(target, skillsModule.toolsCommand(), { env });
          if (result.left) add(row.name, [{ text: result.left, kind: 'todo' }]);
          else add(row.name, [{ text: { added: 'added', updated: 'updated to the app’s', kept: 'already there' }[result.done], kind: 'done' }, ...(result.done === 'kept' ? [] : [{ text: `Restart ${target.name} to load them.`, kind: 'todo' }])]);
        } else {
          const done = skillsModule.removeTools(target, { env });
          add(row.name, [{ text: done === 'removed' ? 'removed' : 'left as they are', kind: done === 'removed' ? 'done' : 'plain' }]);
        }
      } else if (row.id === 'apps') {
        const path = join(dataFolder(context), `${skillsModule.SKILL_NAME}.zip`);
        if (set) {
          const kept = await skillsModule.keepAppZip(path, skill);
          zip = path;
          // The steps name the instruction's file as a full copy has it: here, the app's copy of it.
          const instruction = tilde(join(filesFolder(context), 'skills', 'instruction.md'), context.home);
          const found = skillsModule.apps({ home: context.home });
          const upload = found.some((app) => app.name === 'the Claude app') ? skillsModule.claudeUpload({ home: context.home, source: skill }) : null;
          const steps = skillsModule.appSteps(found, kept, context.home, upload);
          add(row.name, steps.map((step) => ({ text: step.text.trim().replace('editing/skills/instruction.md', instruction), kind: step.kind })));
        } else {
          rmSync(path, { force: true });
          rmSync(join(dirname(path), `.${skillsModule.SKILL_NAME}.zip.fingerprint`), { force: true });
          add(row.name, [{ text: 'removed the zip', kind: 'done' }]);
        }
      }
    } catch (error) {
      add(row.name, [{ text: `Setup failed: ${error.message ?? error}`, kind: 'error' }]);
    }
  }
  // The skill's checks run programs of the computer's: say which are missing, with the full copy's
  // own list (its fix for the command speaks of this dialog instead).
  if (rows.some((row) => row.id.startsWith('assistant:') && wanted(row))) {
    const path = loginPath(context);
    const env = { ...context.env, PATH: path.join(delimiter), Path: path.join(delimiter) };
    const missing = (skillsModule.programs ? skillsModule.programs(env) : []).filter((program) => !program.found);
    add('The skill\'s checks', missing.map((program) => ({
      text: `Missing ${program.name}, ${program.use}: ${/zoomdown command/.test(program.name) ? 'select The zoomdown command above and click Set Up again' : program.fix}.`,
      kind: 'todo',
    })));
  }
  return { results, zip };
}

/**
 * At each start: keep what the app set up working when the app changed, without asking. The copy
 * of the editor and skill files follows the app's version (once a copy exists), and an AppImage's
 * script follows the AppImage when it moved.
 */
export function keepSetUp(context) {
  if (existsSync(filesFolder(context))) refreshFiles(context);
  const plan = commandPlan(context);
  if (plan.how === 'script') {
    try {
      const text = readFileSync(plan.target, 'utf8');
      if (text.includes(SCRIPT_MARK) && text !== appImageScript(plan.source)) writeFileSync(plan.target, appImageScript(plan.source));
    } catch {
      /* no script of the app's */
    }
  }
}

/** The record of the last setup: the app's version when the user last answered, and the rows chosen then. */
export function readRecord(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

export function writeRecord(file, record) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
}

/** Whether the setup should be offered now: never answered, or answered for another version of the app. */
export function setupDue(record, version) {
  return !record || record.version !== version;
}

/** A runner of programs for `context.run`, which returns their output. */
export function runProgram(command, args, { timeout } = {}) {
  return execFileSync(command, args, { encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'pipe'] });
}

/** The context of the running app: its system, folders and paths. */
export function appContext({ version, build = null, appPath, install, env = process.env, home, platform = process.platform, run = runProgram, load = undefined }) {
  const context = { version, build, appPath: resolve(appPath), install, env, home, platform, run, ...(load ? { load } : {}) };
  context.userPath = () => (platform === 'win32' ? windowsUserPath(run) : []);
  return context;
}

/** For the tests. */
export const internals = { findCommand, shellQuote, appleString };
