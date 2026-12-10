---
title: Presenting slides you already have
description: Show a PDF as it is, put several PDFs together as the chapters of one talk with slides of your own around them, and open presentations made with Slajdomat.
---

You do not need to write anything to start using ZoomDown. Slides you already have can be
presented as they are, with all the tools of the player: the laser pointer, the pen, the
whiteboard, recording. This page shows the three most common cases.

## Present a PDF as it is

Open the PDF in the desktop app, or with `zoomdown serve lecture.pdf`, as in
[Open a PDF](getting-started.html#open-a-pdf). Each page becomes a slide, and → moves from one
page to the next:

```zoomdown src=live/slides.pdf without="camera record screen"
```

- The text stays sharp however large the screen is, because each page is drawn again at the
  resolution of the screen.
- If the PDF has bookmarks (LaTeX slides usually have one per section), they name the pages in
  the outline, the list of slides that the O key shows.
- A portrait page, such as a paper, is shown upright with room at the sides.

## Put several PDFs together in one talk

A course often has one PDF per chapter. ZoomDown can present them as one talk: a first slide
shows every chapter as a small picture, and the presentation zooms into the first chapter, goes
through its pages, zooms back out, and moves on to the next chapter. Here are two chapters:

```zoomdown
::: slide {#course}
# A course in two chapters

[[pdf: live/slides.pdf #first preview]]
[[pdf: live/paper.pdf #second preview]]
:::
```

To do the same with your PDFs, write a text file `course.zd` in the folder that holds them:

```markdown
::: slide {#course}
# Distributed systems

[[pdf: chapter-1.pdf #chapter-1]]
[[pdf: chapter-2.pdf #chapter-2]]
[[pdf: chapter-3.pdf #chapter-3]]
:::
```

and open `course.zd` as you would open a PDF. What the file says:

- `::: slide {#course}` and the last `:::` make one slide, your own, with a heading.
- Each `[[pdf: …]]` line puts one PDF inside that slide. The word after `#` names it, so that the
  chapters can be told apart; any word will do.
- PDFs written one after another stand side by side, sharing the width of the slide.
- `preview`, as in the live example, shows each chapter's first page from the start. Without it,
  a chapter appears when the presentation first zooms into it.

## Add slides of your own around the PDFs

Slides of your own are written in the same file, before or after the slide that holds the PDFs.
They are shown in the order they are written: a slide written before it comes first, and a slide
written after it comes once every chapter has been shown. A last slide for questions, say:

```zoomdown
::: slide {#course}
# A course in two chapters

[[pdf: live/slides.pdf #first preview]]
[[pdf: live/paper.pdf #second preview]]
:::

::: slide {#end}
# Questions?

Thank you for your attention.
:::
```

The slide that holds the PDFs can hold more than a heading: anything that a slide of your own can
hold, which is the subject of the section Writing slides.

## Open a Slajdomat presentation

[Slajdomat](https://github.com/bojanczyk/slajdomat) is a plugin for the drawing program Figma
that makes zooming presentations. ZoomDown takes its idea of slides inside slides from it. A
presentation exported by Slajdomat is a folder with an `index.html` in it. ZoomDown opens it as
it is:

- in the desktop app, open its `index.html` with File ▸ Open Deck;
- with the command, give the folder:

```bash
zoomdown serve path/to/Presentation
```

The slides look and move as they did in Slajdomat's own viewer, zooms included. The tools of
ZoomDown's player work on them: the pen, the whiteboard, a tablet, recording, printing. A few
things are not supported yet:

- Slajdomat's `animate` events are not played;
- its comments, search, stopwatch and sound recordings are not read;
- the presentation cannot be exported as a web page (printing it to a PDF works).

## What comes next

The next page explains the ideas behind what you just saw: slides, slides inside other slides,
and the order in which a presentation shows them.
