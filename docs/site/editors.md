---
title: Write decks in your editor
description: Any text editor works with the preview. Ready-made setups for VS Code, Sublime Text, Emacs, Vim, Neovim and JetBrains IDEs, which one command installs, add highlighting and keys to start the preview, to show the slide of the line you are editing, and to export the deck.
---

Any text editor can write a deck, with no setup at all. Keep the preview open next to it, as in
[Write your first deck](getting-started.html#write-your-first-deck), and save whenever you want
to see a change: the preview reloads and stays where it was. If that is all you need, you can
skip the rest of this page.

A [full copy of ZoomDown](getting-started.html#or-get-a-full-copy-of-zoomdown) has ready-made
setups for **VS Code, Sublime Text, Emacs, Vim, Neovim and the JetBrains IDEs**, in its folder
`editing/`, which add a few conveniences. The desktop app alone does not include them: they are
files of the copy, and they start the preview with the copy's `zoomdown` command.

## What the editor setups add

- **Highlighting.** The parts of a deck that are not plain Markdown stand out: the `:::` lines
  that start and end slides, the `[[…]]` lines, and the settings in braces.
- **Three commands**, on these suggested keys (⌘⌥ instead of Ctrl+Alt on macOS):

| Key | What it does |
| --- | --- |
| Ctrl+Alt+B | start the preview of the deck you are editing |
| Ctrl+Alt+J | show, in the preview, the slide and step of the line under the cursor |
| Ctrl+Alt+P | export the deck as one HTML file, into the deck's `build/` folder |

  VS Code, Sublime Text, Emacs and Vim get these keys from their setup. In a JetBrains IDE you
  choose the keys yourself, and Vim in a terminal has its own keys as well, for terminals that do
  not pass Ctrl+Alt on: each section below says which.

- **The way back.** In the preview, the **E** key opens the line of the current step in your
  editor, and **⇧⌘ + click** on a word, a formula or a picture (Shift + Ctrl + click on Windows and
  Linux) opens the line that wrote it. Both directions work in the desktop app too, which finds
  your editor by itself (File ▸ Open Source Lines In chooses another).

The setups never save the file for you: the preview shows what you saved, when you save it. The
keys work on `.zd` files only, so your other Markdown files keep the editor's usual keys.

## Set up your editors with one command

With the desktop app, its setup does it: it offers to when it starts, and **ZoomDown ▸ Set Up the
Command, Editors and AI Assistants…** asks at any time
([Set up the command, editors and AI assistants](desktop.html#set-up-the-command-editors-and-ai-assistants)).
The editors then link to the app's copy of the files below, which follows each update of the app.

With a full copy of ZoomDown, in the folder `ZoomDown`, type

```bash
npm run setup:editors
```

`npm run setup` does the same as one of its steps. The command finds the editors on your
computer, sets each of them up, and says what it did. Most setups are links to the folder
`ZoomDown`, so after `git pull` they are up to date at once; where a disk takes no links, it
copies the folder instead, and each run replaces that copy. `npm run setup:editors -- --list`
shows which editors it finds and which are set up, and `npm run setup:editors -- --remove` takes
the setups out again. `--only` followed by names keeps it to some editors:
`npm run setup:editors -- --only vscode,emacs`.

The sections below say what the command does for each editor, and how to do the same by hand.
A path such as `editing/vscode/` is inside the folder `ZoomDown`.

## Set up Visual Studio Code

The setup is an extension, the folder `editing/vscode/zoomdown-markup/`. The command links it
into `~/.vscode/extensions/`; by hand, copy the folder there. Then reload the window (Command
Palette ▸ "Developer: Reload Window"). VS Code Insiders, VSCodium and Cursor take the same
extension, in `~/.vscode-insiders/extensions/`, `~/.vscode-oss/extensions/` and
`~/.cursor/extensions/`.

`.zd` files then open as Markdown with the deck's highlighting, and the three keys work in them.
The same commands are in the Command Palette, under "ZoomDown:", with "Stop the preview" to stop
it. The preview and the export run in terminals of their own. For the E key, VS Code needs its
`code` command (Command Palette ▸ "Shell Command: Install 'code' command in PATH" on macOS).

An earlier setup of ZoomDown for VS Code had files to copy: `tasks.json` and `settings.json` in a
folder's `.vscode/`, and shortcuts pasted into your own. Remove the shortcuts, which would
otherwise take the keys from the extension; the tasks do no harm.

## Set up Sublime Text

The command links the folder `editing/sublime/ZoomDown/` into Sublime Text's `Packages` folder,
as `Packages/ZoomDown`; by hand, copy it there (Preferences ▸ Browse Packages… opens the folder).
`.zd` files then use the syntax **ZoomDown Markdown**, and the three keys work in them. The same
commands are in the Command Palette, under "ZoomDown:", with "Stop the preview" to stop it.

## Set up Emacs

The command adds two lines to your Emacs configuration (`~/.emacs.d/init.el`, or the file Emacs
reads instead), between two marker lines; by hand, add them yourself:

```elisp
(add-to-list 'load-path "/path/to/ZoomDown/editing/emacs")
(require 'zoomdown)
```

`.zd` files open in `zoomdown-mode`, built on `markdown-mode` when you have it. The keys are
**C-c C-b** (preview), **C-c C-j** (show the line) and **C-c C-p** (export), also on Ctrl+Alt+B, J
and P; **C-c C-k** stops the preview.

## Set up Vim and Neovim

The command links the folder `editing/vim/` as a package that starts with the editor:
`~/.vim/pack/zoomdown/start/zoomdown` for Vim, `~/.local/share/nvim/site/pack/zoomdown/start/zoomdown`
for Neovim. By hand, make the same link, or give the folder `ZoomDown/editing/vim` to your plugin
manager. Vim comes with macOS and most Linux systems, so the command sets it up only once you
have a `~/.vimrc`; `npm run setup:editors -- --only vim` sets it up anyway. Your `~/.vimrc` needs
`filetype plugin on` (or `filetype plugin indent on`) for Vim to recognize `.zd` files.

In a `.zd` file the keys are **\<leader\>zb**, **\<leader\>zj** and **\<leader\>zp**, and also
Ctrl+Alt+B, J and P where your terminal passes them on. For the E key, Vim needs a server name
(`vim --servername DECK`); Neovim, gvim and MacVim have one already.

## Set up a JetBrains IDE

The command copies `editing/jetbrains/ZoomDown.xml` into the `tools/` folder of the configuration
directory of each JetBrains IDE it finds, in its newest version; by hand, copy it there yourself.
Copies do not follow `git pull`: run the command again after an update. Then restart the IDE.
Three tools appear under Tools ▸ External Tools ▸ ZoomDown: **Preview**, **Jump to this line** and
**Build HTML**. Give them keys under Settings ▸ Keymap ▸ External Tools. To open decks as
Markdown, add `*.zd` under Settings ▸ Editor ▸ File Types ▸ Markdown. JetBrains IDEs save files on
their own when they lose focus; Settings ▸ Appearance & Behavior ▸ System Settings ▸ Autosave
turns that off.

## Use another editor

Three commands do what the keys do; bind them in your editor if it can run commands:

```bash
zoomdown serve slides.zd --editor NAME           # the preview; NAME is your editor, for the E key
zoomdown jump slides.zd 42                       # show line 42 in the preview
zoomdown build slides.zd -o build --one-file     # export one HTML file
```

For highlighting, the VS Code grammar in `editing/vscode/zoomdown-markup` is a TextMate grammar
that many editors can load.

## When something does not work

- **The editor says `zoomdown: command not found`**, although a terminal finds it. A program
  finds commands in the folders listed by its `PATH`, a setting it receives when it starts, and
  an editor started from the Dock or a menu may receive a shorter one than your terminal. Start
  the editor once from a terminal, or write the full path of the command in the setup:
  `zoomdown-command` in Emacs, `g:zoomdown_command` in Vim, the `command` setting in Sublime
  Text, the setting `zoomdown.command` in VS Code or the tool in JetBrains. To find that path,
  type in a terminal

  ```bash
  which zoomdown
  ```

  on macOS and Linux, or `(Get-Command zoomdown).Source` in PowerShell on Windows.
- **The browser cannot connect.** An earlier preview may still be running on the same port, so
  the new one took the next port: the terminal or the editor's panel prints the address to open.
  Stop the earlier preview to free the port.
- **Ctrl+Alt+J does nothing.** Save the file first: the preview knows the deck as it was last
  saved. Running `zoomdown jump slides.zd 42` in a terminal says whether it found a preview.
- **A setup copied before version 0.8.13** saved decks by itself. Run `npm run setup:editors`,
  which replaces it; in VS Code, also remove `files.autoSave` from the settings of the folder.

How the preview chooses the step of a line, and every name `--editor` accepts, are in the
[command line manual](manual-command.html#zoomdown-jump-showing-the-step-of-a-source-line).
