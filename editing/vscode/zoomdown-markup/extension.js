// ZoomDown for VS Code: the commands of the editor setups, on Ctrl+Alt+B, J and P (⌘⌥ on macOS)
// in .zd files. The preview shows the deck in the ZoomDown app and the jump moves the app to the
// cursor line, both in the background, saying how it went in the status bar (a failure in a
// message); the export runs in a terminal of its own. Nothing here writes a file: the app shows
// the deck as it was last saved.
'use strict';

const vscode = require('vscode');
const { exec, execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const EXPORT = 'ZoomDown export';

/** Where the ZoomDown app's setup puts the zoomdown command, which an editor started from the desktop may not have on its PATH. */
function places() {
  const found = ['/usr/local/bin/zoomdown', path.join(os.homedir(), '.local', 'bin', 'zoomdown')];
  if (process.env.LOCALAPPDATA) found.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'ZoomDown', 'resources', 'app', 'desktop', 'bin', 'win', 'zoomdown.cmd'));
  return found;
}

/** The zoomdown command on the PATH, or null. */
function onPath() {
  const names = process.platform === 'win32' ? ['zoomdown.cmd', 'zoomdown.exe', 'zoomdown.bat'] : ['zoomdown'];
  for (const folder of (process.env.PATH || '').split(path.delimiter)) {
    for (const name of names) {
      const file = path.join(folder, name);
      if (folder && fs.existsSync(file)) return file;
    }
  }
  return null;
}

/** The setting zoomdown.command: `zoomdown` unless the person named another command. */
function setting() {
  return vscode.workspace.getConfiguration('zoomdown').get('command') || 'zoomdown';
}

/**
 * The command that runs ZoomDown: the setting zoomdown.command when it names one (a command line,
 * run through the shell), else the app's zoomdown command on the PATH or where the app's setup
 * puts it; null when there is none.
 */
function zoomdown() {
  const named = setting();
  if (named !== 'zoomdown') return named;
  return onPath() || places().find((place) => fs.existsSync(place)) || null;
}

/** The command as the start of a shell line: the setting as written, a program found quoted (with PowerShell's call operator there). */
function commandLine(command, powershell = false) {
  if (setting() !== 'zoomdown') return command;
  return powershell ? `& ${quote(command)}` : quote(command);
}

const MISSING = 'ZoomDown: no zoomdown command. Set it up in the ZoomDown app (Set Up the Command, Editors and AI Assistants), or give its full path in the setting zoomdown.command.';

/** The name `--editor` knows this editor by, for the E key of the app. */
function editorName() {
  const scheme = vscode.env.uriScheme;
  return scheme === 'cursor' ? 'cursor' : scheme === 'vscodium' ? 'codium' : 'code';
}

/** One argument for the shell of a terminal. */
function quote(arg) {
  if (process.platform === 'win32') return `"${arg.replace(/"/g, '""')}"`;
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}

/** The deck of the active editor, or null after saying what is missing. */
function deck() {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.uri.scheme !== 'file') {
    vscode.window.showWarningMessage('ZoomDown: open a deck (a .zd file) first.');
    return null;
  }
  return editor;
}

/**
 * Run the zoomdown command with `args` in the background: the first line of what it says goes
 * to the status bar, a failure to a message. The app's command runs as it is; through the shell
 * on Windows, which runs a .cmd, and when the setting names a command line.
 */
function run(args, note) {
  const command = zoomdown();
  if (!command) {
    vscode.window.showErrorMessage(MISSING);
    return;
  }
  const done = (error, stdout, stderr) => {
    const said = `${stdout}${stderr}`.trim();
    if (error) vscode.window.showErrorMessage(`ZoomDown: ${said || error.message}`);
    else vscode.window.setStatusBarMessage(`ZoomDown: ${said.split('\n')[0] || 'done'}${note}`, 8000);
  };
  const options = { timeout: 150000 };
  if (setting() !== 'zoomdown' || process.platform === 'win32') exec(`${commandLine(command)} ${args.map(quote).join(' ')}`, options, done);
  else execFile(command, args, options, done);
}

/** What a command says when the document has changes the app does not see yet. */
function unsaved(editor) {
  return editor.document.isDirty ? ' (unsaved changes: the app shows the deck as last saved)' : '';
}

function preview() {
  const editor = deck();
  if (!editor) return;
  const file = editor.document.uri.fsPath;
  vscode.window.setStatusBarMessage(`ZoomDown: showing ${path.basename(file)}…`, 4000);
  run(['open', file, '--editor', editorName()], unsaved(editor));
}

function jump() {
  const editor = deck();
  if (!editor) return;
  run(['jump', editor.document.uri.fsPath, String(editor.selection.active.line + 1)], unsaved(editor));
}

function build() {
  const editor = deck();
  if (!editor) return;
  const command = zoomdown();
  if (!command) {
    vscode.window.showErrorMessage(MISSING);
    return;
  }
  const file = editor.document.uri.fsPath;
  const dir = path.dirname(file);
  for (const old of vscode.window.terminals) if (old.name === EXPORT) old.dispose();
  const shell = vscode.window.createTerminal({ name: EXPORT, cwd: dir });
  shell.show(true);
  // The terminal's shell: PowerShell runs a program named by a quoted path only after &.
  const powershell = process.platform === 'win32' && /pwsh|powershell/i.test(vscode.env.shell || '');
  shell.sendText(`${commandLine(command, powershell)} build ${quote(file)} -o ${quote(path.join(dir, 'build'))} --one-file`);
}

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('zoomdown.preview', preview),
    vscode.commands.registerCommand('zoomdown.jump', jump),
    vscode.commands.registerCommand('zoomdown.build', build),
  );
}

function deactivate() {}

module.exports = { activate, deactivate, quote };
