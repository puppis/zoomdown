// ZoomDown for VS Code: the commands of the editor setups, on Ctrl+Alt+B, J and P (⌘⌥ on macOS)
// in .zd files. The preview and the export run in terminals of their own; the jump runs in the
// background and speaks only when it fails. Nothing here writes a file: the preview shows the deck
// as it was last saved, when it is saved.
'use strict';

const vscode = require('vscode');
const { exec } = require('child_process');
const path = require('path');

const PREVIEW = 'ZoomDown preview';
const EXPORT = 'ZoomDown export';

/** The command that runs ZoomDown: the setting zoomdown.command, or `zoomdown` on the PATH. */
function zoomdown() {
  return vscode.workspace.getConfiguration('zoomdown').get('command') || 'zoomdown';
}

/** The name `--editor` knows this editor by, for the E key of the preview. */
function editorName() {
  const scheme = vscode.env.uriScheme;
  return scheme === 'cursor' ? 'cursor' : scheme === 'vscodium' ? 'codium' : 'code';
}

/** One argument for the shell of a terminal or of `exec`. */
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

/** A fresh terminal named `name`, the earlier one of that name closed (which stops its preview). */
function terminal(name, cwd) {
  for (const old of vscode.window.terminals) if (old.name === name) old.dispose();
  return vscode.window.createTerminal({ name, cwd });
}

function preview() {
  const editor = deck();
  if (!editor) return;
  const file = editor.document.uri.fsPath;
  const shell = terminal(PREVIEW, path.dirname(file));
  shell.show(true);
  // In the ZoomDown app when it is installed, in the browser otherwise.
  shell.sendText(`${zoomdown()} open ${quote(file)} --editor ${editorName()}`);
}

function stop() {
  for (const old of vscode.window.terminals) if (old.name === PREVIEW) old.dispose();
}

function jump() {
  const editor = deck();
  if (!editor) return;
  const file = editor.document.uri.fsPath;
  const line = editor.selection.active.line + 1;
  exec(`${zoomdown()} jump ${quote(file)} ${line}`, { cwd: path.dirname(file), timeout: 20000 }, (error, stdout, stderr) => {
    if (!error) return;
    const said = `${stdout}${stderr}`.trim() || error.message;
    vscode.window.showErrorMessage(`ZoomDown: ${said}`);
  });
}

function build() {
  const editor = deck();
  if (!editor) return;
  const file = editor.document.uri.fsPath;
  const dir = path.dirname(file);
  const shell = terminal(EXPORT, dir);
  shell.show(true);
  shell.sendText(`${zoomdown()} build ${quote(file)} -o ${quote(path.join(dir, 'build'))} --one-file`);
}

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('zoomdown.preview', preview),
    vscode.commands.registerCommand('zoomdown.stop', stop),
    vscode.commands.registerCommand('zoomdown.jump', jump),
    vscode.commands.registerCommand('zoomdown.build', build),
  );
}

function deactivate() {}

module.exports = { activate, deactivate, quote };
