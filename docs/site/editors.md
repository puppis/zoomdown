---
title: Write decks in your editor
description: Any text editor works with the preview. Ready-made setups for VS Code, Sublime Text, Emacs, Vim and JetBrains IDEs add highlighting and keys to start the preview, to show the slide of the line you are editing, and to export the deck.
---

Any text editor can write a deck, with no setup at all. Keep the preview open next to it, as in
[Write your first deck](getting-started.html#write-your-first-deck), and save whenever you want
to see a change: the preview reloads and stays where it was. If that is all you need, you can
skip the rest of this page.

A [full copy of ZoomDown](getting-started.html#or-get-a-full-copy-of-zoomdown) has ready-made
setups for **VS Code, Sublime Text, Emacs, Vim/Neovim and JetBrains IDEs**, in its folder
`editing/`, which add a few conveniences. The desktop app alone does not include them: they are
files of the copy, and they start the preview with the copy's `zoomdown` command. In the steps
below, a path such as `editing/vscode/` is inside the copy's folder `ZoomDown`. After a `git
pull`, a setup that you load from that folder (Emacs, and Vim through a plugin manager) is up to
date at once; a setup that you copied, copy again.

## What the editor setups add

- **Highlighting.** The parts of a deck that are not plain Markdown stand out: the `:::` lines
  that start and end slides, the `[[…]]` lines, and the settings in braces.
- **Three commands**, on these suggested keys (⌘⌥ instead of Ctrl+Alt on macOS):

| Key | What it does |
| --- | --- |
| Ctrl+Alt+B | start the preview of the deck you are editing |
| Ctrl+Alt+J | show, in the preview, the slide and step of the line under the cursor |
| Ctrl+Alt+P | export the deck as one HTML file, into the deck's `build/` folder |

  Sublime Text, Emacs and Vim get these keys from their setup, and VS Code from shortcuts you
  paste. In a JetBrains IDE you choose the keys yourself, and Vim in a terminal has its own keys
  as well, for terminals that do not pass Ctrl+Alt on: each section below says which.

- **The way back.** In the preview, the **E** key opens the line of the current step in your
  editor, and **⇧⌘ + click** on a word, a formula or a picture (Shift + Ctrl + click on Windows and
  Linux) opens the line that wrote it.

The setups never save the file for you: the preview shows what you saved, when you save it. The
keys work on `.zd` files only, so your other Markdown files keep the editor's usual keys.

## Set up Visual Studio Code

1. Copy the folder `editing/vscode/zoomdown-markup/` into `~/.vscode/extensions/` and reload the
   window. `.zd` files now open as Markdown with the deck's highlighting.
2. Copy `editing/vscode/tasks.json` and `editing/vscode/settings.json` into the `.vscode/` folder
   of the folder you work in. If that folder has these files already, do not replace them: add
   the entries of ZoomDown's files to the ones there (the tasks into the `tasks` list, the
   settings into the braces).
3. Paste the entries of `editing/vscode/keybindings.json` into your own shortcuts (Command Palette
   ▸ "Open Keyboard Shortcuts (JSON)").

The preview runs in a terminal of its own; close that terminal to stop it. For the E key, VS Code
needs its `code` command (Command Palette ▸ "Shell Command: Install 'code' command in PATH" on
macOS).

## Set up Sublime Text

Copy the folder `editing/sublime/ZoomDown/` into Sublime Text's `Packages` folder (Preferences ▸
Browse Packages… opens it), as `Packages/ZoomDown`. `.zd` files then use the syntax
**ZoomDown Markdown**, and the three keys work in them. The same commands are in the Command
Palette, under "ZoomDown:", with "Stop the preview" to stop it.

## Set up Emacs

Add two lines to your Emacs configuration:

```elisp
(add-to-list 'load-path "/path/to/ZoomDown/editing/emacs")
(require 'zoomdown)
```

`.zd` files open in `zoomdown-mode`, built on `markdown-mode` when you have it. The keys are
**C-c C-b** (preview), **C-c C-j** (show the line) and **C-c C-p** (export), also on Ctrl+Alt+B, J
and P; **C-c C-k** stops the preview.

## Set up Vim and Neovim

Copy the folders `plugin/`, `ftdetect/` and `after/` of `editing/vim/` into `~/.vim/` (or
`~/.config/nvim/`), or give the folder `ZoomDown/editing/vim` to your plugin manager. In a `.zd`
file the keys are **\<leader\>zb**, **\<leader\>zj** and **\<leader\>zp**, and also Ctrl+Alt+B, J
and P where your terminal passes them on. For the E key, Vim needs a server name (`vim
--servername DECK`); Neovim, gvim and MacVim have one already.

## Set up a JetBrains IDE

Copy `editing/jetbrains/External Tools.xml` to the `tools/` folder of your IDE's configuration
directory and restart the IDE. Three tools appear under Tools ▸ External Tools ▸ ZoomDown:
**Preview**, **Jump to this line** and **Build HTML**. Give them keys under Settings ▸ Keymap ▸
External Tools. To open decks as Markdown, add `*.zd` under Settings ▸ Editor ▸ File Types ▸
Markdown. JetBrains IDEs save files on their own when they lose focus; Settings ▸ Appearance &
Behavior ▸ System Settings ▸ Autosave turns that off.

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
  Text, the task in VS Code or the tool in JetBrains. To find that path, type in a terminal

  ```bash
  which zoomdown
  ```

  on macOS and Linux, or `(Get-Command zoomdown).Source` in PowerShell on Windows.
- **The browser cannot connect.** An earlier preview may still be running on the same port, so
  the new one took the next port: the terminal or the editor's panel prints the address to open.
  Stop the earlier preview to free the port.
- **Ctrl+Alt+J does nothing.** Save the file first: the preview knows the deck as it was last
  saved. Running `zoomdown jump slides.zd 42` in a terminal says whether it found a preview.
- **A setup copied before version 0.8.13** saved decks by itself. Copy it again from `editing/`;
  in VS Code, remove `files.autoSave` from the settings and add `"task.saveBeforeRun": "never"`.

How the preview chooses the step of a line, and every name `--editor` accepts, are in the
[command line manual](manual-command.html#zoomdown-jump-showing-the-step-of-a-source-line).
