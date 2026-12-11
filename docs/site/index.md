---
title: ZoomDown
description: Presentations that zoom, written as text and played in the browser.
---

ZoomDown makes presentations in which slides can sit inside other slides. While you present,
the camera zooms into a slide inside another one, shows it, and zooms back out. The audience
always sees where a detail belongs in the whole talk.

A presentation, which ZoomDown calls a **deck**, is written as a text file, in Markdown with a few
additions: headings, lists, formulas, pictures, diagrams, animations, and slides inside slides.
You can also present slides you already have, such as a PDF, as they are.

Decks play in a browser or in the desktop app. While presenting you can point with a laser, draw
with a pen, write on a whiteboard, show your camera, and record the whole talk. A deck can also
become a PDF, a web page that anyone can open, or a video.

Click the presentation below, then press → on the keyboard, or the → button under the slide, to
zoom into each part of a short lesson:

```zoomdown code=closed caption="A lesson in two parts: the overview shows both, and the camera zooms into each in turn."
::: slide {#lesson}
# Sorting a list, in two parts

[[include: #insertion preview width=7]]
[[include: #merge preview]]
:::

::: slide {#insertion width=8 height=6}
# 1. Insertion sort {color=BLUE_D}

Take each item in turn and move it left to its place.

$$ \text{about } n^2 \text{ steps} $$
:::

::: slide {#merge width=8 height=6}
# 2. Merge sort {color=GREEN_D}

Sort each half of the list, then merge the two halves.

$$ \text{about } n \log n \text{ steps} $$
:::
```

## Where to start

- **You have slides as a PDF**: [open the PDF](getting-started.html#open-a-pdf) and present it, or
  [put several PDFs together in one talk](existing-slides.html#put-several-pdfs-together-in-one-talk).
- **You want to write your own slides**: [install ZoomDown](getting-started.html), then
  [write your first deck](getting-started.html#write-your-first-deck).
- **You want to record a lecture**: [record a talk](recording.html), then
  [turn it into a video](recording.html#turn-a-talk-into-a-video).

## How this guide is organized

The guide goes in order, from installing ZoomDown to writing your own slides. The reference
manuals at the end describe every option, for looking things up with the search box.

<!-- nav-map -->

## The tour deck

The [tour](tour.html) is a presentation about ZoomDown, made with ZoomDown: each of its slides
shows a feature next to the text that writes it. It is the quickest way to see what ZoomDown can
do, and a good starting point for a deck of your own.

## The project and what it needs

ZoomDown is inspired by [Slajdomat](https://github.com/bojanczyk/slajdomat), Mikołaj
Bojańczyk's program for zooming slides. I used it for many years, and it gave me the idea of a
talk as slides inside slides, with a camera that zooms through them. ZoomDown takes a different
direction: its slides are written as text, whereas Slajdomat draws them in a graphical editor
(Figma).

The sources are at [github.com/puppis/zoomdown](https://github.com/puppis/zoomdown), and this
site and the tour are published from there. What you need depends on what you do:

- **Watching a deck**, such as the tour or an exported deck: a browser with WebGL 2, which Chrome,
  Edge, Firefox and Safari have had since 2021. On a Linux computer without a graphics driver,
  Chrome and Chromium turn WebGL off; the deck then says how to turn it on.
- **Writing and presenting with the desktop app**: nothing else. The app brings everything,
  formulas included, so there is no LaTeX or Python to install.
- **A full copy of ZoomDown**, with the `zoomdown` command and the setups for text editors and AI
  assistants: Git, and Node.js with npm, version 20.19 or a later 20, or any version from 22.12
  on ([Get a full copy](getting-started.html#or-get-a-full-copy-of-zoomdown)).
- **Making videos of recorded talks**: an MP4 video needs the free program ffmpeg on the
  computer; without it, the browser makes a WebM video ([Turn a talk into a video](recording.html#turn-a-talk-into-a-video)).
