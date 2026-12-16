---
title: Write decks in your editor
description: Set up highlighting and shortcuts to preview slides, jump to the line you’re editing and export your deck.
---

You can [write a deck in any text editor](getting-started.html#write-your-first-deck). Keep the
app open beside it. Each time you save, the app updates the deck at the same slide and step.

For syntax highlighting and shortcuts, set up **VS Code, Sublime Text, Emacs, Vim, Neovim or a
JetBrains IDE**. Use the desktop app or the files in the `editing/` folder of a [full copy of
ZoomDown](getting-started.html#build-zoomdown-from-source). The shortcuts use the app’s `zoomdown`
command, so set up the command too.

## What the editor setups add

- **Highlighting** makes slide boundaries (`:::`), directives (`[[…]]`) and settings in braces
  stand out from ordinary Markdown.
- **Shortcuts** let you run three commands. On macOS, use ⌘⌥ in place of Ctrl+Alt.

| Shortcut | Action |
| --- | --- |
| Ctrl+Alt+B | Show the deck in the desktop app |
| Ctrl+Alt+J | Jump to the slide and step for the line under the cursor |
| Ctrl+Alt+P | Export a single HTML file to the deck’s `build/` folder |

VS Code, Sublime Text, Emacs and Vim use these shortcuts by default. In JetBrains IDEs, you assign
your own. Vim also has alternatives for terminals that intercept Ctrl+Alt.

The preview shortcut runs `zoomdown open`. The deck opens in a window of its own, and the app
starts if it is not open yet. If the deck is open already, its window comes to the front. The
editor shows the deck’s address in its status line, or a message when something went wrong.

**Jump back to the source.** In the app, press **E** to open the line for the current step. To find
the line for a word, formula or picture, hold **⇧⌘** on macOS or **Shift+Ctrl** on Windows and Linux
and click it. The editor's shortcut tells the app which editor to use; without it, the app detects
your editor automatically. To choose another, use File ▸ Open Source Lines In.

Save your file before you preview changes. The shortcuts never save it for you. They apply only to
`.zd` files, so your regular Markdown shortcuts stay the same.

## Set up your editors with one command

In the desktop app, select your editors and the command in the [setup
dialog](desktop.html#set-up-the-command-editors-and-ai-assistants). To reopen it, choose **ZoomDown
▸ Set Up the Command, Editors and AI Assistants…** (in Help on Windows and Linux). The app updates
the files your editors use each time you upgrade.

If you have a full copy of ZoomDown, run this command in the `ZoomDown` folder.

```bash
npm run setup -- --only editors
```

This is a part of `npm run setup`, which runs it with the other parts. It finds your editors. For each one, it explains
what it would change and asks before changing it. Then it reports what changed. Most editors link
to files in the `ZoomDown` folder, so `git pull` updates them automatically. If your file system doesn’t support links, setup copies the files. Run it again to
refresh those copies.

- Use `npm run setup -- --only editors --list` to see which editors ZoomDown found and configured.
- Use `npm run setup -- --only editors --remove` to undo the setup.
- To select specific editors, name them after `--only`, as in `npm run setup -- --only vscode,emacs`.
  Setup doesn't ask about the editors you name.
- To set up every editor it finds without questions, use `npm run setup -- --only editors --yes`.

The following sections explain what setup does and how to do it by hand. Paths such as
`editing/vscode/` are relative to the `ZoomDown` folder.

## Set up Visual Studio Code

Setup links the extension in `editing/vscode/zoomdown-markup/` to `~/.vscode/extensions/`. To
install it manually, copy the folder there. Then choose “Developer: Reload Window” in the Command
Palette. For VS Code Insiders, VSCodium or Cursor, use `~/.vscode-insiders/extensions/`,
`~/.vscode-oss/extensions/` or `~/.cursor/extensions/`, respectively.

Open a `.zd` file to use Markdown highlighting and the three shortcuts. Search for “ZoomDown:” in
the Command Palette to find the same commands. The export runs in a terminal of its own. For **E**
to work, install the `code` command. On macOS, choose “Shell Command: Install 'code' command in
PATH” in the Command Palette.

If you previously copied `tasks.json` and `settings.json` into `.vscode/` and added shortcuts by
hand, remove those shortcuts. They override the extension’s shortcuts. You can keep the tasks.

## Set up Sublime Text

Setup links `editing/sublime/ZoomDown/` to `Packages/ZoomDown`. To install it manually, choose
Preferences ▸ Browse Packages… and copy the ZoomDown folder there. Files with the `.zd` extension
now use **ZoomDown Markdown** syntax and the three shortcuts. Search for “ZoomDown:” in the Command
Palette to find the same commands.

## Set up Emacs

Setup adds two lines between markers in your Emacs configuration (usually `~/.emacs.d/init.el`).
For manual setup, add these lines yourself.

```elisp
(add-to-list 'load-path "/path/to/ZoomDown/editing/emacs")
(require 'zoomdown)
```

Emacs opens `.zd` files in `zoomdown-mode`, which uses `markdown-mode` if available. Press **C-c
C-b** to show the deck in the app, **C-c C-j** to jump to the current line or **C-c C-p** to export.
The Ctrl+Alt shortcuts also work.

## Set up Vim and Neovim

Setup links `editing/vim/` to `~/.vim/pack/zoomdown/start/zoomdown` for Vim or
`~/.local/share/nvim/site/pack/zoomdown/start/zoomdown` for Neovim. To install it manually, create
the same link or give your plugin manager the path to `ZoomDown/editing/vim`.

Since Vim comes with macOS and most Linux systems, setup skips Vim unless you have a `~/.vimrc`. To
include it anyway, run `npm run setup -- --only vim`. Add `filetype plugin on` or `filetype
plugin indent on` to `~/.vimrc` so Vim recognizes `.zd` files.

In a `.zd` file the keys are **\<leader\>zb**, **\<leader\>zj** and **\<leader\>zp**, and also
Ctrl+Alt+B, J and P where your terminal passes them on. For the E key, Vim needs a server name
(`vim --servername DECK`); Neovim, gvim and MacVim have one already.

## Set up a JetBrains IDE

Setup copies `editing/jetbrains/ZoomDown.xml` into the `tools/` configuration folder for the latest
installed version of each JetBrains IDE. You can also copy the file by hand. Run setup again after
`git pull` to refresh the copy, then restart the IDE.

- Under Tools ▸ External Tools ▸ ZoomDown, look for **Preview**, **Jump to this line** and **Build
  HTML**. Assign shortcuts under Settings ▸ Keymap ▸ External Tools.
- Add `*.zd` under Settings ▸ Editor ▸ File Types ▸ Markdown.
- To stop the IDE from saving files when you switch windows, change Settings ▸ Appearance &
  Behavior ▸ System Settings ▸ Autosave.

## Use another editor

If your editor can run shell commands, assign shortcuts to these three commands.

```bash
zoomdown open slides.zd --editor NAME            # show the deck in the app; NAME is your editor, for the E key (optional)
zoomdown jump slides.zd 42                       # show line 42 in the app
zoomdown build slides.zd -o build --one-file     # export one HTML file
```

For highlighting, the VS Code grammar in `editing/vscode/zoomdown-markup` is a TextMate grammar
that many editors can load.

## When something does not work

- **The editor says there is no `zoomdown` command.** Set up the command in the app’s [setup
  dialog](desktop.html#set-up-the-command-editors-and-ai-assistants). The editors look for it on
  their `PATH` and where the app puts it: `/usr/local/bin` on macOS, `~/.local/bin` on Linux, and
  the app’s folder on Windows. To use a command elsewhere, enter its full path in the editor’s
  settings: `zoomdown-command` in Emacs, `g:zoomdown_command` in Vim, `command` in Sublime Text,
  `zoomdown.command` in VS Code or the external tool in JetBrains. On macOS or Linux, find the path
  with this command.

  ```bash
  which zoomdown
  ```

  On Windows, run `(Get-Command zoomdown).Source` in PowerShell.
- **Ctrl+Alt+J does nothing.** Save the file first, and check that the app shows the deck. Run
  `zoomdown jump slides.zd 42` in a terminal to see what it says.
- **An old setup saves files automatically.** If you installed it before version 0.8.13, run `npm
  run setup -- --only editors` again. In VS Code, also remove `files.autoSave` from the folder settings.

The [command line manual](manual-command.html#zoomdown-jump-showing-the-step-of-a-source-line)
explains how ZoomDown matches lines to steps and lists the editor names you can use with
`--editor`.
