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
[releases page](https://github.com/puppis/zoomdown/releases):

- **macOS**: the `.dmg`. Open it and drag ZoomDown to Applications.
- **Windows**: the installer `ZoomDown.Setup…exe`, or the portable `ZoomDown…exe`, which runs
  without installing.
- **Linux**: the `.AppImage` (make it executable, then run it) or the `.deb` package.

The app is not signed by a registered developer, so the system warns you the first time you open
it. On macOS, open System Settings ▸ Privacy & Security and choose **Open Anyway** (on Sonoma and
earlier, right-click the app and choose **Open**). On Windows, choose **More info**, then **Run
anyway**. After that the app opens normally, and it tells you when a new version is out.

## Or install the zoomdown command

The command needs [Node.js](https://nodejs.org) 22.12 or newer (20.19 or newer also works). In a
terminal:

```bash
git clone https://github.com/puppis/zoomdown.git ZoomDown
cd ZoomDown
npm install
npm link
```

The last line makes the `zoomdown` command available in every folder. The
[command line manual](manual-command.html#installing-the-command) has the details, should
something go wrong.

## Open a PDF

The quickest way to see ZoomDown at work is a PDF you already have, slides or a paper.

- In the **desktop app**, choose File ▸ Open Deck, or drop the PDF on the app's window.
- With the **command**, type `zoomdown serve` followed by the file's name:

```bash
zoomdown serve lecture.pdf
```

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

A deck of your own is a text file with the extension `.zd`. Make a folder, `talk`, and in it a
file `slides.zd` with any text editor:

```markdown
::: slide {#hello}
# Hello

This is my first slide.
:::
```

`::: slide {#hello}` starts a slide, and the `:::` line ends it. The name after `#` tells the
slides apart; it can be any word. Between the two lines, the slide is ordinary Markdown: `#`
makes a heading, and a line of text makes a paragraph.

Open the file as you opened the PDF: File ▸ Open Deck in the desktop app, or

```bash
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
