"""Show ZoomDown decks in the ZoomDown app from Sublime Text, and export them.

The commands run the zoomdown command of the ZoomDown app, which its setup links into
/usr/local/bin (macOS) or ~/.local/bin (Linux), or puts on the PATH (Windows). Sublime Text
started from the Dock or a menu often has none of those folders on its PATH, so the command is
looked for there too. The "command" of ZoomDown.sublime-settings names another one.

The editor and the app work in both directions. The deck is shown (`zoomdown open`) with
`--editor` pointing at this Sublime Text, so E or Shift+Cmd+click in the app opens the source
line here (inverse search), and `zoomdown_jump` (Ctrl+Alt+J) shows the stop of the cursor line in
the app (forward search).

Nothing here saves a deck: the app follows when you save it yourself.
"""
import os
import shlex
import shutil
import subprocess
import time

import sublime
import sublime_plugin
from Default.exec import ExecCommand


def command_places():
    """Where the ZoomDown app's setup puts the zoomdown command."""
    places = ['/usr/local/bin/zoomdown', os.path.expanduser('~/.local/bin/zoomdown')]
    local = os.environ.get('LOCALAPPDATA')
    if local:
        places.append(os.path.join(local, 'Programs', 'ZoomDown', 'resources', 'app', 'desktop', 'bin', 'win', 'zoomdown.cmd'))
    return places


def zoomdown_command():
    """The command that runs zoomdown, as a list: the setting, the PATH, or where the app's setup puts it."""
    named = sublime.load_settings('ZoomDown.sublime-settings').get('command') or 'zoomdown'
    if named != 'zoomdown':
        # A full path (spaces and all), or a command line with its arguments, quoted as a shell quotes them.
        return [named] if os.path.exists(named) else shlex.split(named, posix=sublime.platform() != 'windows')
    found = shutil.which('zoomdown')
    if found:
        return [found]
    for place in command_places():
        if os.path.exists(place):
            return [place]
    raise RuntimeError('no zoomdown command. Set it up in the ZoomDown app (Set Up the Command, Editors and AI Assistants), '
                       'or name it in ZoomDown.sublime-settings')


def subl_path():
    """The `subl` launcher of this Sublime Text, which hands `file:line` to the running instance.

    The `sublime_text` binary itself must not be used on macOS: run directly, it starts a second
    instance (in safe mode) and treats `file:line` as a file name. `subl` lives next to the binary
    on Linux and Windows and under Contents/SharedSupport/bin in the macOS application bundle.
    """
    executable = sublime.executable_path()
    folder = os.path.dirname(executable)
    candidates = {
        'osx': [os.path.join(os.path.dirname(folder), 'SharedSupport', 'bin', 'subl')],
        'windows': [os.path.join(folder, 'subl.exe')],
        'linux': [os.path.join(folder, 'subl'), executable],
    }[sublime.platform()]
    for candidate in candidates:
        if os.path.exists(candidate):
            return candidate
    return 'subl'


def editor_template():
    """The `--editor` command that opens `{file}` at `{line}` in this Sublime Text."""
    return '"%s" {file}:{line}' % subl_path()


UNSAVED = ' (unsaved changes: the app shows the deck as last saved)'

EXPORTS = {
    'build': lambda path: ['build', path, '-o', os.path.join(os.path.dirname(path), 'build'), '--one-file'],
    'folder': lambda path: ['build', path, '-o', os.path.join(os.path.dirname(path), 'build')],
}


def log(message):
    """Append a line to ZoomDown.log in the cache folder and echo it on the console."""
    print('ZoomDown:', message)
    try:
        with open(os.path.join(sublime.cache_path(), 'ZoomDown.log'), 'a', encoding='utf-8') as handle:
            handle.write('%s %s\n' % (time.strftime('%H:%M:%S'), message))
    except Exception:  # noqa: BLE001
        pass


def run_in_background(arguments, what, note=''):
    """Run the zoomdown command with `arguments` off the UI thread; say how it went.

    The first line of its output goes to the status bar; a failure also to a dialog, since it
    means a missing app or command, which deserves more than a status flash.
    """
    def work():
        try:
            command = zoomdown_command() + arguments
        except RuntimeError as error:
            problem = str(error)
            command = ['zoomdown'] + arguments
        else:
            try:
                startup = None
                if sublime.platform() == 'windows':
                    startup = subprocess.STARTUPINFO()
                    startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
                result = subprocess.run(command, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                        timeout=150, startupinfo=startup)
                output = result.stdout.decode('utf-8', 'replace').strip()
                if result.returncode == 0:
                    first = output.split('\n')[0] if output else 'done'
                    log('%s: %s' % (what, first))
                    sublime.status_message('ZoomDown: %s%s' % (first, note))
                    return
                problem = output or 'the command failed with status %d' % result.returncode
            except Exception as error:  # noqa: BLE001
                problem = 'cannot run the command: %s' % error
        shown = ' '.join(command)
        log('%s failed: %s -- %s' % (what, shown, problem))
        sublime.set_timeout(lambda: sublime.error_message('ZoomDown: %s failed.\n\n%s\n\nCommand: %s' % (what, problem, shown)), 0)

    sublime.set_timeout_async(work, 0)


class ZoomdownRunCommand(sublime_plugin.WindowCommand):
    """Show the deck of the active file in the app, or export it, as it was last saved.

    The keys and the Command Palette run these rather than Sublime Text's own `build`, which
    saves files before it runs anything (Tools > Save All on Build).
    """

    def run(self, task='preview'):
        view = self.window.active_view()
        path = view.file_name() if view else None
        if not path:
            sublime.status_message('ZoomDown: save the deck to a file first')
            return
        note = UNSAVED if view.is_dirty() else ''
        if task == 'preview':
            sublime.status_message('ZoomDown: showing %s…' % os.path.basename(path))
            run_in_background(['open', path, '--editor', editor_template()], 'the preview', note)
            return
        self.window.run_command('zoomdown_exec', {'cmd': ['zoomdown'] + EXPORTS[task](path), 'working_dir': os.path.dirname(path)})
        if note:
            sublime.status_message('ZoomDown: export started' + note)


class ZoomdownExecCommand(ExecCommand):
    """`exec` with the zoomdown command found as `zoomdown_command` finds it, for the exports.

    The build system's Preview variant runs through here too, with `--editor` added.
    """

    def run(self, cmd=None, kill=False, **kwargs):
        if cmd and not kill and cmd[0] == 'zoomdown':
            try:
                cmd = zoomdown_command() + list(cmd[1:])
            except RuntimeError as error:
                sublime.error_message('ZoomDown: %s' % error)
                return
            # The app opens source lines here when you press E in it.
            if 'open' in cmd and '--editor' not in cmd:
                cmd = cmd + ['--editor', editor_template()]
        super().run(cmd=cmd, kill=kill, **kwargs)


class ZoomdownJumpCommand(sublime_plugin.TextCommand):
    """Forward search: show the stop of the cursor line in the app."""

    def run(self, edit):
        view = self.view
        path = view.file_name()
        if not path:
            sublime.status_message('ZoomDown: save the deck to a file first')
            return
        line = view.rowcol(view.sel()[0].begin())[0] + 1
        log('jump requested for %s:%d' % (path, line))
        run_in_background(['jump', path, str(line)], 'the jump to line %d' % line, UNSAVED if view.is_dirty() else '')

    def is_enabled(self):
        return bool(self.view.file_name())
