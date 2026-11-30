---
title: PDFs, flat decks and forests
description: A PDF opened as it is, a Slajdomat presentation played as it was made, a Markdown file of plain slides read page after page, and the forest of slides that every deck is, each shown live.
---

The simplest deck is one you already have. This page goes from a PDF shown as it is, through a
Markdown file that lists plain slides, to the forest of slides that every deck is. Every deck
below is the real player: click one to give it the focus, then press → and ←.

## A PDF

ZoomDown opens a PDF directly: a paper, a poster, slides typeset elsewhere. Each page becomes a
slide, the pages are visited first to last, and the player cuts from one to the next with no
zoom and no fade, as a document is read. The bookmarks of the document, where it has them, name
the pages in the outline; the others are numbered. Here, three pages typeset with LaTeX:

```zoomdown src=live/slides.pdf without="camera record screen"
```

```bash
zoomdown serve paper.pdf                       # present it
zoomdown build paper.pdf -o out/paper --one-file   # a page that plays it, file embedded
```

The command, the development page (`/?deck=path/to/paper.pdf`), the desktop app and
`mountDeck` in a page of your own all take a PDF where they take a deck. The presentation
viewport takes the proportions of the first page, so a portrait paper is shown upright with room
at the sides and landscape slides fill the screen; the title is the document's own, or its file
name. Pages are drawn by [pdf.js](https://mozilla.github.io/pdf.js/) at the density of the
screen wherever the camera rests, drawn again when the window changes size, and reduced to a
small picture once out of view, so the text of a page stays as sharp as the deck's own while a
long document never holds every page at full resolution. The pen, the whiteboard, the spotlight,
recording and printing work on a PDF as on any deck. The exported folder copies the file next
to the page; the single-file export embeds it.

## A Slajdomat presentation

A presentation exported by [Slajdomat](https://github.com/bojanczyk/slajdomat), the Figma plugin
for zooming slides, opens in the same places: its folder or its `index.html` (or its
`manifest.json`) in `zoomdown serve` and the desktop app, its manifest in the development page,
`slajdomatDeck({ url })` in code. ZoomDown plays it with its own player instead of Slajdomat's
viewer, so the pen, the tablet, the camera, printing and recording work on it as on any deck.

```bash
zoomdown serve path/to/Presentation    # the export's folder, or its index.html
```

The slides look and run as they were made. Every object of a drawing is drawn by the browser from
its SVG, as Slajdomat's viewer draws it, and sharp at rest like a deck's own text; children sit
where their placeholders are. The stops are Slajdomat's, one for one: entering a slide, each
event together with the ones merged into it, the zoom into a child and back. Show and hide
events fade their object, links are clickable as in Slajdomat's viewer, and embedded web pages
(objects named `iframe: url` in Figma) are live pages over their object once the camera rests on
the slide. Slajdomat's `animate` events are
not played yet, its comments, search, stopwatch and sound recordings are not read, and the export
cannot be built into a web page with `zoomdown build` yet.

## A PDF inside a slide

```markdown
::: slide {#paper width=20}
## The paper, page by page

[[pdf: assets/paper.pdf #pages at=center:(10,6.625) width=18 preview=true]]
:::
```

`[[pdf: file #id …]]` places a PDF inside a slide: an include whose child is the document,
shown as a document is read, one page at a time. The child has the size of a page and takes the
placement of an include (`x`, `y`, `width` or `height`, `anchor`, `at`, the relative references,
`step`, `preview`, the flags); with `preview=true` the first page shows before the visit. The
camera zooms into the first page, turns to each next page with a cut, the new page appearing
over the previous one, and zooms back out after the last, the slide then showing the last page
as a viewer would. The pages appear in the outline under the slide, named by the document's
bookmarks. The file is relative to the Markdown, then searched in the `paths` folders; exports
copy or embed it. The tour's first chapter shows three pages this way.

## A Markdown file of plain slides

A Markdown file may simply list slides, one `::: slide` container after another, including none
of them. They are then visited in the order they are written, with a cut from each to the next,
like the pages of the PDF above, and the deck ends on the last one. Each slide is an ordinary
slide otherwise: it has steps, fragments and animations, as the second one here, and it may
include children of its own, which are entered and left with the usual zooms, as the third one
does.

```zoomdown
::: slide {#first width=20}
# A deck of plain slides

Three slides that include none of the others: the player cuts from each to the next.
:::

::: slide {#second width=20}
## The second page

[Slides keep their steps]{#a step=1}

[And reveal them one at a time]{#b below=#a left-aligned=#a step=2}
:::

::: slide {#third width=20}
## The third page has a child

[[rectangle: #frame at=center:(15,6.825) width=8 height=4.5 color=GRAY stroke-width=1]]

[[include: #detail at=center:(15,6.825) width=8 preview=true]]

The camera zooms into the child and back out to this page; then the deck ends. {x=0.7 y=9.225 width=10 font-size=20 color=GRAY}
:::

::: slide {#detail}
### A detail

Children of a page keep their zooms; only the pages themselves cut. {font-size=22}
:::
```

A slide that would rather pan to its neighbour says `transition=zoom`; the slides then glide
past one another, since they are laid out side by side. The same file is at
`examples/document/pages.zd` in the repository.

## Forests and trees

Both cases are instances of one rule: a deck is a **forest** of slides. The slides that nothing
includes are its roots, visited first to last with cuts between them; an include places a child
inside a slide, and the camera zooms into children and back out. A PDF is a forest of single
pages, a file of plain slides a forest of single slides, and a talk with one slide that includes
all the others is a single tree, the most common deck of all. Here, a forest of two trees: a
tree of two children, then a second root.

```zoomdown
::: slide {#lecture width=20}
# A tree with two children

[[rectangle: #frame-1 at=center:(5,7.125) width=8 height=4.5 color=GRAY stroke-width=1]]

[[include: #part-1 at=center:(5,7.125) width=8 preview=true]]

[[rectangle: #frame-2 at=center:(15,7.125) width=8 height=4.5 color=GRAY stroke-width=1]]

[[include: #part-2 at=center:(15,7.125) width=8 preview=true]]
:::

::: slide {#part-1}
## First child

Zoomed into, then straight on to the sibling. {font-size=24}
:::

::: slide {#part-2}
## Second child

The last child: the camera zooms back out after it. {font-size=24}
:::

::: slide {#appendix width=20}
# A second root

Reached with a cut from the first tree, as the next page of a document. {font-size=24}
:::
```

The outline lists the roots at the top level and the children under them. `root` in the front
matter names the single root of a tree; naming one in a deck with several roots is an error.
[Slides and the forest](slides.html) has the includes, the visit order and the flags that shape
a tree.
