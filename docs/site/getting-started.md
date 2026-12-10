---
title: Install ZoomDown and open a deck
description: Get the desktop app or the zoomdown command, open a PDF or a deck, move through it, and write a first slide that updates every time you save.
---

There are two ways to get ZoomDown. The **desktop app** is a program like any other: download
it, open it, and choose a file. The **`zoomdown` command** does the same from a terminal and shows
decks in your usual browser. Both show the same decks in the same way, so pick the one you are
more comfortable with.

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

## Or install the zoomdown command

Skip this part if you installed the app: the app does everything the command does, and the rest
of this guide works with either. The command is for those who prefer a terminal and their usual
browser.

It needs three programs that are often installed already: Git, Node.js, and npm, which comes
with Node.js. In a terminal, check them:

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
npm install
npm link
cd ..
```

These lines make a folder `ZoomDown` with the sources, install what they need, and make the
`zoomdown` command available in every folder; the last one leaves the folder again. Check that
the command is found:

```bash
zoomdown --help
```

It lists the commands. If it answers `command not found` instead, the
[command line manual](manual-command.html#installing-the-command) says what to do.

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

The next two pages make writing easier: [Write decks in your editor](editors.html) sets up your
editor to show the preview with a key, and [The desktop app](desktop.html) describes the app's
menus. Then [Presenting slides you already have](existing-slides.html) shows what you can do with
a PDF or with Slajdomat slides before writing anything yourself.
