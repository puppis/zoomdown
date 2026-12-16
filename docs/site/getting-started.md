---
title: Install ZoomDown and open a deck
description: Install ZoomDown, present a PDF and write your first slides. The preview updates each time you save.
---

The desktop app is the easiest way to get started. You can also run ZoomDown from a copy of the
source code.

- **Desktop app.** Download the app, open it and choose a file. Write your slides in any text
  editor and the app updates the preview each time you save.
- **Full copy.** Use Git to download the project from GitHub. Run the `zoomdown` command in a
  terminal to present in your usual browser. You can also change the source code and build the app
  yourself.

| Task | Desktop app | Full copy |
| --- | --- | --- |
| Preview and present slides, record talks and export your work | Open a deck in the app | Run `zoomdown serve` |
| Install ZoomDown | Download one file | Install Git and Node.js, then run three commands |
| Get updates | Accept the app’s update offer | Run `git pull` and `npm run setup` |
| Set up highlighting and preview shortcuts in an editor | Use the setup dialog | Run `npm run setup` |
| Set up Claude Code and Codex to write decks | Use the setup dialog | Run `npm run setup` |

You can use both versions on the same computer. For example, you can preview a deck in your browser
while you write it and use the desktop app for the talk.

## Install the desktop app

On the [releases page](https://github.com/puppis/zoomdown/releases), choose the file for your
system. Look for the current version number in place of `0.9.4` in these examples.

| Your computer | The file to download |
| --- | --- |
| Mac with Apple silicon (M1 or later) | `ZoomDown-0.9.4-arm64.dmg` |
| Mac with an Intel processor | `ZoomDown-0.9.4.dmg` |
| Windows | `ZoomDown.Setup.0.9.4.exe`, the installer, or `ZoomDown.0.9.4.exe`, which runs without installing |
| Linux | `ZoomDown-0.9.4.AppImage`, or `zoomdown_0.9.4_amd64.deb` for Debian and Ubuntu |

To check your Mac’s processor, choose Apple menu ▸ About This Mac. You can ignore the `.zip` files
used for updates and the **Source code** archives.

- **On macOS**, open the `.dmg` and drag ZoomDown to Applications.
- **On Windows**, run the installer or double-click the portable `.exe` wherever you saved it.
- **On Linux**, allow the AppImage to run under Properties ▸ Permissions or run `chmod +x
  ZoomDown-*.AppImage` in a terminal. Then double-click the AppImage. To install the `.deb`
  package, run `sudo apt install ./zoomdown_0.9.4_amd64.deb` with the correct version number.

The app is unsigned, so you may see a warning the first time you open it. On macOS, go to System
Settings ▸ Privacy & Security and choose **Open Anyway**. On Sonoma and earlier, right-click the
app and choose **Open**. On Windows, choose **More info**, then **Run anyway**. After that, the app
opens normally and tells you when updates are available.

When you open your first deck, the app offers to [set up the command, editors and AI
assistants](desktop.html#set-up-the-command-editors-and-ai-assistants). It asks again after each
update.

## Or get a full copy of ZoomDown

If you’re using the desktop app, you can skip to [Open a PDF](#open-a-pdf).

To run ZoomDown from source you need Git, Node.js and npm. Node.js includes npm. Check what’s
already installed by running these commands in a terminal.

```bash
git --version
node --version
npm --version
```

Each command should print a version number. Use Node.js 22.12 or later, or 20.19 or later in the
20.x series. If a command is missing or your version is too old, install [Git](https://git-scm.com)
or the LTS release of [Node.js](https://nodejs.org) as needed. Open a new terminal, go to the
folder where you want to keep ZoomDown and run these commands.

```bash
git clone https://github.com/puppis/zoomdown.git ZoomDown
cd ZoomDown
npm run setup
```

The first command downloads ZoomDown into a new folder called `ZoomDown`. The second takes you into
that folder. The third reports its progress as it sets up four things.

1. **The command.** Setup installs the dependencies, builds a local copy of this guide and makes
   `zoomdown` available from any folder. This can take a minute or two.
2. **Your editors.** Setup finds and [configures supported editors](editors.html), including VS
   Code, Sublime Text, Emacs, Vim, Neovim and JetBrains IDEs.
3. **Your AI assistants.** If it finds Claude Code or Codex, setup installs a [skill for writing
   decks](ai-assistants.html), and it gives the assistants it finds ZoomDown's tools to see a deck
   as they edit it.
4. **The desktop app.** Setup builds the [desktop app](desktop.html) from this copy and installs
   it: in Applications on macOS, for your user on Windows, and as a `.deb` package on Linux (or
   as `~/Applications/ZoomDown.AppImage` where there is no `apt`). This takes a few minutes. Your
   editors' Preview shortcut then shows decks in the app.

Open a new terminal and check that the command works.

```bash
zoomdown --help
```

You should see a list of commands. If you see `command not found`, follow the [troubleshooting
instructions](manual-command.html#installing-the-command).

Keep the `ZoomDown` folder where it is. The command, editor integrations and skill all use files in
that folder.

### The commands of a full copy

Run these commands from the `ZoomDown` folder. You can run all four setup steps together or choose
just the ones you need.

| Command | What it does |
| --- | --- |
| `npm run setup` | the four steps below, one after the other |
| `npm run setup:command` | installs what ZoomDown needs and makes the `zoomdown` command |
| `npm run setup:editors` | finds your text editors and sets them up |
| `npm run setup:ai` | finds your AI assistants and gives them the skill and ZoomDown's tools |
| `npm run setup:app` | builds the desktop app from this copy and installs it |
| `npm run build:app` | builds installers of the desktop app for this computer |

Before setup changes anything outside the `ZoomDown` folder, it explains the change and asks. It
asks about the `zoomdown` command and the app (under `npm run setup`), each editor and each assistant
it finds. The app's question comes last, so you can answer the others before its build starts.
Press Enter or type `y` to accept, or type `n` to skip it. It doesn't ask about anything you already
set up from this copy, or anything you name yourself. To accept every change without questions, add
`-- --yes`.

You can rerun setup whenever you install a new editor or assistant. It leaves existing settings in
place. To see what’s installed without changing anything, add `-- --list` to a setup command. To
undo that command’s changes, add `-- --remove`. On macOS the removed app goes to the Trash. Setup
removes only an app that it installed, never one installed from a release.

```bash
npm run setup -- --list
npm run setup:editors -- --remove
```

Use `--only` to select editors (`vscode`, `vscode-insiders`, `vscodium`, `cursor`, `sublime`,
`emacs`, `vim`, `nvim` or `jetbrains`) or an assistant (`claude` or `codex`). This example sets up
only VS Code and Vim.

```bash
npm run setup:editors -- --only vscode,vim
```

### Update a full copy

Run these commands in the `ZoomDown` folder to download and install updates.

```bash
git pull
npm run setup
```

Setup updates only what has changed. It builds the app again only when the files it is made of
changed; if the app is open then, quit it and open it again. If you uploaded the skill to Claude or
ChatGPT, look for a message about a new zip file. Upload that file to update the skill in the app.

### Build installers of the desktop app

`npm run setup` already installs the app from your copy. To give the app to someone else, run
`npm run build:app`. It builds installers for your computer’s processor and operating system. On
macOS you get a disk image, on Linux an AppImage and a `.deb` package, and on Windows an installer
and a portable program.

**The build clears the `release/` folder first.** After a few minutes it lists the new files there.
Follow the [installation instructions](#install-the-desktop-app) for your system.

## Open a PDF

To try ZoomDown, open a PDF you already have, such as a paper or a set of slides.

- In the **desktop app**, choose File ▸ Open Deck or drag the PDF onto the app window.
- In a **terminal**, go to the folder containing the PDF and run `zoomdown serve` followed by the
  filename. For example, if `lecture.pdf` is in Documents, run the commands below.

```bash
cd ~/Documents
zoomdown serve lecture.pdf
```

You can also use the full path. Put it in quotes if it contains spaces, as in `zoomdown serve
"/Users/ada/My lectures/lecture 1.pdf"`. Drag the file into the terminal to insert its path.

The PDF opens in your browser, with one slide per page. Leave the command running while you
present. To stop it, press Ctrl+C in the terminal.

## Move through a presentation

The **player** displays your deck. It works the same way in the desktop app and in a browser.

| Key | Action |
| --- | --- |
| →, Space or Page Down | Go forward one step |
| ← or Page Up | Go back one step |
| O | Show or hide the outline and jump to a slide |
| F | Enter full screen. Press Esc to exit. |

Each press of → advances one **step**. It may reveal something on the current slide or move to the
next slide. You can also use the buttons at the bottom of the window. The [player
guide](player.html) covers the pen, whiteboard and camera. You can also [record your
talk](recording.html).

## Write your first deck

Create a folder called `talk` in Documents. In a plain text editor, save the following as
`slides.zd` inside that folder.

```markdown
::: slide {#hello}
# Hello

This is my first slide.
:::
```

On macOS, choose Format ▸ Make Plain Text in TextEdit before saving. In Windows Notepad, choose
“All files” as the file type so the name stays `slides.zd`. Otherwise, Notepad may add `.txt`.

The opening line `::: slide {#hello}` starts a slide. A line containing just `:::` ends it. The
slide’s **ID**, `#hello`, lets you refer to it elsewhere in the deck. The audience never sees the
ID. Give each slide a unique ID. Start with a letter or `_`, then use letters, digits, `_`, `.` or `-`, as
in `#part-one`.

Write ordinary Markdown between the two lines. Here, `#` followed by a space makes “Hello” a
heading. The next line of text is a paragraph.

Open `slides.zd` with File ▸ Open Deck in the app, or run these commands in a terminal.

```bash
cd ~/Documents
zoomdown serve talk/slides.zd
```

Add a second slide below the first and save the file. It should now look like this.

```zoomdown
::: slide {#hello}
# Hello

This is my first slide.
:::

::: slide {#second}
# A second slide

It comes after the first one. Click this deck and press →.
:::
```

Click the presentation above and press → and ← to try it. You can do this with any live example in
the guide. The markup appears below the slides.

Keep your editor and the **preview** side by side. Each time you save, the preview updates without
losing your place in the deck.

## What comes next

[Set up a preview shortcut in your editor](editors.html), [write or revise a deck with an AI
assistant](ai-assistants.html) or [explore the desktop menus](desktop.html). You can also [present
existing PDFs and Slajdomat slides](existing-slides.html).
