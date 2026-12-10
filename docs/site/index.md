---
title: ZoomDown
description: Presentations that zoom, written as text and played in the browser.
---

ZoomDown makes presentations in which slides can sit inside other slides. While you present,
the camera zooms into a slide inside another one, shows it, and zooms back out. The audience
always sees where a detail belongs in the whole talk.

You write a presentation as a text file, in Markdown with a few additions: headings, lists,
formulas, pictures, diagrams, animations, and slides inside slides. You can also present slides
you already have, such as a PDF, as they are.

Presentations play in a browser or in the desktop app. While presenting you can point with a
laser, draw with a pen, write on a whiteboard, show your camera, and record the whole talk. A
presentation can become a PDF, a web page that anyone can open, or a video.

```zoomdown code=closed
::: slide {#welcome}
# A talk that zooms

Click here, then press → to zoom into each part.

[[include: #part-one preview]]
[[include: #part-two preview]]
:::

::: slide {#part-one}
# Part one

Each part is a slide of its own, with all the room it needs.
:::

::: slide {#part-two}
# Part two

After the last part, the camera zooms back out to the overview.
:::
```

## How this guide is organized

The guide is meant to be read in order, from top to bottom: each page builds only on the pages
before it. It starts with installing ZoomDown and presenting slides you already have. Then it
explains the ideas behind a presentation and the tools for presenting. After that, it teaches how
to write your own slides, from text to diagrams and animations.

The reference manuals at the end are not meant to be read in order. They describe every option,
for looking things up with the search box at the top of each page.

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
site and the tour are published from there. Showing a deck needs a browser with WebGL 2, which
every current browser has. Installing the `zoomdown` command from the sources needs Node.js 22.12
or newer (20.19 or newer also works). Nothing else: no LaTeX, no Python, no video tools.
