---
title: Presenting slides you already have
description: Present a PDF, combine several PDFs into one talk, add your own slides or open a Slajdomat presentation.
---

You can use the laser pointer, pen, whiteboard and recording tools with slides you already have.
Try one of the following options.

## Present a PDF as it is

[Open your PDF](getting-started.html#open-a-pdf) in the desktop app or run `zoomdown serve
lecture.pdf`. Each page becomes a slide. Press → to turn the page.

```zoomdown src=live/slides.pdf without="camera record screen"
```

- Text stays sharp because ZoomDown redraws each page at screen resolution.
- Press O to open the outline. If the PDF has bookmarks, the first bookmark pointing to a page
  gives that page its title. LaTeX often creates a bookmark for each section. Pages without
  bookmarks appear by number, such as “Page 7”.
- Portrait pages stay upright, with space on either side.

## Put several PDFs together in one talk

If you have a separate PDF for each chapter of a course, you can present them together. Start with
an overview showing the first page of each chapter. Zoom into a chapter, turn its pages and return
to the overview. Try this two-chapter example.

```zoomdown
::: slide {#course}
# A course in two chapters

[[pdf: live/slides.pdf #first]]
[[pdf: live/paper.pdf #second]]
:::
```

Create a file called `course.zd` in the same folder as your PDFs. Your folder should look like
this.

```text
course/
├── course.zd
├── chapter-1.pdf
├── chapter-2.pdf
└── chapter-3.pdf
```

Save the following text in `course.zd`.

```markdown
::: slide {#course}
# Distributed systems

[[pdf: chapter-1.pdf #chapter-1]]
[[pdf: chapter-2.pdf #chapter-2]]
[[pdf: chapter-3.pdf #chapter-3]]
:::
```

Open `course.zd` just as you would a PDF. Here’s how the example works.

- The opening `::: slide {#course}` and closing `:::` define a single overview slide with a
  heading.
- Each `[[pdf: …]]` line adds a chapter. Give the path to the PDF relative to `course.zd` and a
  unique chapter ID after `#`.
- Consecutive PDFs share the available width side by side. A single PDF uses the full width.
  ZoomDown scales the pages down as needed to fit below the heading.
- The overview shows the first page of each chapter. By default the camera zooms into the first
  page, then you can turn the pages. To cut straight to the first page, add `transition=cut` after
  the chapter ID.
- Use the chapter ID to link to its first page, as in `[Chapter 2](#slide=chapter-2)`.

## Add slides of your own around the PDFs

Add your own slides to the same file. Slides before the overview appear first. Slides after it
appear once you’ve presented all the chapters. For example, end with a slide for questions.

```zoomdown
::: slide {#course}
# A course in two chapters

[[pdf: live/slides.pdf #first]]
[[pdf: live/paper.pdf #second]]
:::

::: slide {#end}
# Questions?

Thank you for your attention.
:::
```

The overview can contain anything you’d put on a regular slide. See [Writing slides](slides.html)
for ideas.

## Open a Slajdomat presentation

[Slajdomat](https://github.com/bojanczyk/slajdomat) is a Figma plugin for zooming presentations. It
inspired ZoomDown’s nested slides. Slajdomat exports a folder containing an `index.html` file. You
can open that presentation directly.

- In the desktop app, choose File ▸ Open Deck and select `index.html`.
- In a terminal, pass the folder to `zoomdown serve`.

```bash
zoomdown serve path/to/Presentation
```

ZoomDown preserves the slide layout, order and zooms. You can draw with the pen, use the whiteboard
or a tablet, record your talk and print the slides. A few limitations apply.

- Parts of a slide that move in Slajdomat stay in their original positions because ZoomDown doesn’t
  play `animate` events.
- Slajdomat comments, search, stopwatch and sound recordings are unavailable.
- You can print to PDF, but you can’t export a Slajdomat presentation as a web page.

## What comes next

Next, see [how the camera moves between slides and their children](concepts.html).
