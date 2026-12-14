---
title: Install ZoomDown and open a deck
description: Get the desktop app, ZoomDown's engine, or a full copy of ZoomDown with the zoomdown command and the tools for editors and AI assistants; open a PDF or a deck, move through it, and write a first slide that updates every time you save.
---

There are two ways to get ZoomDown, and they give you different things:

- The **desktop app** is ZoomDown's engine, as a program like any other: download it, open it and
  choose a file. It opens, presents and previews decks, records talks and exports them, and it
  updates itself. You write decks in any text editor, and the app shows each change when you
  save.
- A **full copy** of ZoomDown is its whole folder of sources, copied from GitHub with Git. It
  gives you the `zoomdown` command, which does what the app does from a terminal and shows decks
  in your usual browser. It also holds the tools for writing decks: setups that teach your text
  editor the markup of decks and give it keys for the preview, and a skill that lets an AI
  assistant write and revise decks. One command sets all of them up.

| | The desktop app | A full copy |
| --- | --- | --- |
| Open, present and preview decks, record and export talks | yes | yes, with the `zoomdown` command |
| What you install | one file | Git and Node.js, then three commands |
| Updates | the app offers them | `git pull` and `npm run setup` in its folder |
| Highlighting and keys in your text editor | no | yes, set up by `npm run setup` |
| Claude Code and Codex set up to write decks | no | yes, set up by `npm run setup` |

To present slides, and to write a deck now and then, the app is enough. If you write decks often,
get a full copy too: the two work side by side, the app to present and your editor, with its
keys, to write.

## Install the desktop app

Download the file for your system from the
[releases page](https://github.com/puppis/zoomdown/releases). Each release lists several files;
these are the ones that install the app, with the version number in place of `0.9.4`:

| Your computer | The file to download |
| --- | --- |
| Mac with Apple silicon (M1 or later) | `ZoomDown-0.9.4-arm64.dmg` |
| Mac with an Intel processor | `ZoomDown-0.9.4.dmg` |
| Windows | `ZoomDown.Setup.0.9.4.exe`, the installer, or `ZoomDown.0.9.4.exe`, which runs without installing |
| Linux | `ZoomDown-0.9.4.AppImage`, or `zoomdown_0.9.4_amd64.deb` for Debian and Ubuntu |

On a Mac, Apple menu ▸ About This Mac says which processor it has. The `.zip` files are used by
the app's own updates, and the **Source code** archives are the sources: you need neither.

- **macOS**: open the `.dmg` and drag ZoomDown to Applications.
- **Windows**: run the installer, or put the other `.exe` anywhere and double-click it.
- **Linux**: make the AppImage executable, in the file manager (Properties ▸ Permissions ▸ allow
  executing) or in a terminal with `chmod +x ZoomDown-*.AppImage`, then double-click it. The
  `.deb` installs with `sudo apt install ./zoomdown_0.9.4_amd64.deb`.

The app is not signed by a registered developer, so the system warns you the first time you open
it. On macOS, open System Settings ▸ Privacy & Security and choose **Open Anyway** (on Sonoma and
earlier, right-click the app and choose **Open**). On Windows, choose **More info**, then **Run
anyway**. After that the app opens normally, and it tells you when a new version is out.

Once a deck is open, the app also offers to set up the `zoomdown` command, your text editors and
your AI assistants, as a full copy of ZoomDown does; it asks again after each update
([Set up the command, editors and AI assistants](desktop.html#set-up-the-command-editors-and-ai-assistants)).

## Or get a full copy of ZoomDown

Skip this part if the app is all you need: the rest of this guide works with either.

A full copy needs three programs that are often installed already: Git, Node.js, and npm, which
comes with Node.js. In a terminal, check them:

```bash
git --version
node --version
npm --version
```

Each line should print a version number, and Node.js should be 22.12 or later (20.19 or a later
20 also works). If a line answers `command not found`, or Node.js is older, install
[Git](https://git-scm.com) and the LTS release of [Node.js](https://nodejs.org), then open a new
terminal. Then go to a folder where you keep programs, such as your home folder, and type:

```bash
git clone https://github.com/puppis/zoomdown.git ZoomDown
cd ZoomDown
npm run setup
```

The first line copies ZoomDown into a new folder `ZoomDown`, and the second goes into it. The
third does the rest, in three steps, and says what it did at each one:

1. **The command.** It installs what ZoomDown needs, which also builds a copy of this
   documentation and takes a minute or two, and makes the `zoomdown` command, available in every
   folder.
2. **The text editors.** It finds the editors on your computer (VS Code, Sublime Text, Emacs,
   Vim, Neovim, the JetBrains IDEs) and sets each of them up, as
   [Write decks in your editor](editors.html) explains.
3. **The AI assistants.** It finds Claude Code and Codex and gives them the skill that writes
   decks, as [Write decks with an AI assistant](ai-assistants.html) explains.

Then open a new terminal and check that the command is found:

```bash
zoomdown --help
```

It lists the commands. If it answers `command not found` instead, the
[command line manual](manual-command.html#installing-the-command) says what to do.

The folder `ZoomDown` is now your copy. Leave it where it is: the command, the editor setups and
the skill all run from it.

### The commands of a full copy

`npm run setup` runs three steps, which you can also run one at a time. Each one is typed in the
folder `ZoomDown`:

| Command | What it does |
| --- | --- |
| `npm run setup` | the three steps below, one after the other |
| `npm run setup:command` | installs what ZoomDown needs and makes the `zoomdown` command |
| `npm run setup:editors` | finds your text editors and sets them up |
| `npm run setup:ai` | finds your AI assistants and gives them the skill |
| `npm run build:app` | builds the desktop app for this computer |

Running a step again leaves alone what is already in place, so you can run `npm run setup` again
whenever you install a new editor or assistant. After `--`, the first four commands take two
options: `--list` shows what is installed and set up, and changes nothing; `--remove` takes out
what the command put in.

```bash
npm run setup -- --list
npm run setup:editors -- --remove
```

`--only` followed by names keeps `npm run setup:editors` to some of the editors (`vscode`,
`vscode-insiders`, `vscodium`, `cursor`, `sublime`, `emacs`, `vim`, `nvim`, `jetbrains`) and
`npm run setup:ai` to one of the assistants (`claude` or `codex`):

```bash
npm run setup:editors -- --only vscode,vim
```

### Update a full copy

In the folder `ZoomDown`, get the latest version and run the setup again:

```bash
git pull
npm run setup
```

The setup installs only what changed. The command, the editor setups and the skill come from the
folder, so they are up to date too. If the skill changed and you uploaded it to the Claude or
ChatGPT app, the setup says so, with the new zip to upload there.

### Build the desktop app yourself

`npm run build:app` builds the desktop app from your copy: a disk image on macOS, an AppImage and
a `.deb` package on Linux, an installer and a program that runs without installing on Windows. It
builds them for the processor of your computer only, and is useful to try a change before it is
released. The build takes a few minutes and puts the files in the folder `release/`, listing them
at the end; what earlier builds left there goes, so the folder holds the latest build only. Install them as in [Install the desktop app](#install-the-desktop-app).

## Open a PDF

The quickest way to see ZoomDown at work is a PDF you already have, slides or a paper.

- In the **desktop app**, choose File ▸ Open Deck, or drop the PDF on the app's window.
- With the **command**, open a terminal in the folder that holds the PDF (or go there with `cd`
  followed by the folder), and type `zoomdown serve` followed by the file's name:

```bash
cd ~/Documents
zoomdown serve lecture.pdf
```

A file in another folder can also be named by its whole path, in quotes when it has spaces:
`zoomdown serve "/Users/ada/My lectures/lecture 1.pdf"`. Dragging the file onto the terminal
window writes its path for you.

The command opens the PDF in your browser. It keeps running while you look at the PDF: press
Ctrl+C in the terminal to stop it. Each page of the PDF is now a slide.

## Move through a presentation

The part of ZoomDown that shows a deck is called the **player**. It is the same in the desktop
app and in the browser. A few keys are enough to present:

| Key | What it does |
| --- | --- |
| → or Space | the next step |
| ← | the step before |
| O | show or hide the outline, a list of the slides to jump to |
| F | full screen; Esc leaves it |

Each press of → is one **step** of the presentation. A step shows the next slide, or the next
thing on the current slide. The buttons at the bottom of the window do the same and more. The pen,
the whiteboard, the camera and recording are explained in the section Presenting.

## Write your first deck

A deck of your own is a plain text file with the extension `.zd`. Make a folder `talk`, for
instance in your Documents folder, and in it a file `slides.zd`, with any editor that saves plain
text:

```markdown
::: slide {#hello}
# Hello

This is my first slide.
:::
```

A word processor does not save plain text by default. In TextEdit on macOS, choose Format ▸ Make
Plain Text before saving; in Notepad on Windows, choose "All files" as the type when you save, so
that the name stays `slides.zd` and does not become `slides.zd.txt`.

`::: slide {#hello}` starts a slide, and the `:::` line ends it. `#hello` is the slide's **ID**:
a name that tells it apart from the other slides, used when another part of the deck refers to
it. The audience never sees it. Each slide needs an ID of its own, made of letters, digits and
hyphens and starting with a letter, such as `#part-one`. Between the two lines, the slide is ordinary Markdown: `#`
followed by a space makes a heading, here "Hello", and a line of text makes a paragraph.

Open the file as you opened the PDF: File ▸ Open Deck in the desktop app, or, in a terminal in
the folder that holds `talk`:

```bash
cd ~/Documents
zoomdown serve talk/slides.zd
```

Now add a second slide below the first, and save the file:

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

The box above is a real presentation, like every deck in this documentation: click it, then
press → and ←. The text that writes it is under it.

The presentation of your file reloads by itself every time you save, and stays on the slide you
were looking at. So you can keep the file in your editor on one side and the presentation on the
other, and watch each change appear. This live view is called the **preview**.

## What comes next

The next pages make writing easier. With a full copy, [Write decks in your editor](editors.html)
sets up your editor to show the preview with a key. [Write decks with an AI assistant](ai-assistants.html)
has an assistant write or revise decks for you, and [The desktop app](desktop.html) describes the
app's menus. Then [Presenting slides you already have](existing-slides.html) shows what you can do with
a PDF or with Slajdomat slides before writing anything yourself.
