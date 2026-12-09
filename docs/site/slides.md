---
title: Slides and the forest
description: Slide containers, canvas sizes, includes, visit order, start and preview flags, placeholders.
---

<a class="try" href="tour.html#slide=tree">Open in the tour ↗</a>

## Slide containers

```markdown
::: slide {#overview title="Lecture overview" width=20}
# Introduction

[[include: #chapter at=center:(14,6.625) width=8 angle=0.1 step=2]]
:::

::: slide {#chapter}
## A chapter
:::
```

- Every slide is a `::: slide {#id} … :::` container. IDs start with a letter or underscore and
  continue with letters, digits, `_`, `.` or `-`; they are unique in the document.
- Definition order and heading levels never determine nesting; only includes do.
- A deck is a **forest**: the slides that nothing includes are its roots, visited first to last
  with cuts between them, and every other slide belongs to the tree of one root. Most decks are
  a single tree; a deck whose slides include none of the others is a
  [flat document](documents.html), as the pages of a PDF are. Unknown references, cycles and
  including the same slide twice are errors. To show the same content twice, define it twice
  under different IDs.
- `title="…"` names the slide in the outline; otherwise its first heading, then its ID, is used.

## Canvas size

`width` and `height` on a slide set its canvas. The default is 16 × 9 (or
`layout.default-slide-size`); one dimension infers the other from the default proportions, two
choose a different aspect ratio.

```markdown
::: slide {#wide width=32}        → 32 × 18
::: slide {#square width=10 height=10}
```

`flow-top` and `flow-left` set where the slide's flow starts: the `y` of the top of the first
flowing block and the `x` of the flow's left edge, which are their distances from the top and
left edges. Both default to
`layout.margin` and leave the canvas and its coordinates as they are
([Positioning](positioning.html#flow)).

```markdown
::: slide {#rounds flow-top=6.27 flow-left=0.11}   → text starts 6.27 below the top edge
```

## Includes

```markdown
[[include: #diagram at=center:(12.5,6.5) width=9 angle=0.08]]
[[include: #notes below=#heading left-aligned=#heading width=6 step=1]]
```

An include places the referenced slide's viewport in the current canvas. `x`, `y` are the top-left
corner of the viewport (or the point named by `anchor=`; `at=center:(4.5,-2)` centers it there),
`width`/`height` its size (one dimension keeps
the child's aspect ratio, two letterbox it), `angle` rotates it in radians. Without `width` and
`height` the viewport is at most six units wide. Includes accept the relative constraints, `at=`,
`dx`/`dy` and `.class` styles of [Positioning](positioning.html), and are references themselves,
by the id of the slide they include: `[[include: #b below=#a]]` puts one under another. Written
with a class name instead of a `#id`, an include places a [code-authored child](#code-authored-children).

An include referring to an **undefined** slide draws a red placeholder rather than failing, and
the placeholder is never a stop, so a deck keeps running while a slide is still unwritten.

## Rows and grids of tiles

An include written right after another include, with no position of its own (no `x`, `y`, `at`
nor relative constraint), goes on the same row: right of it, top-aligned, `buff` apart
(`layout.gap` by default), and as wide as it unless it gives a `width` or `height` itself.
The tiles that give no size share the flow's width with the others, none wider than the 6 units
of a tile alone: three in a row on a 16-wide slide are each about 4.7 wide, and the row ends at
the right margin ([Default widths](manual-markup.html#default-widths)).
What does not flow, written between them, does not break the row: directives, arrows and lines,
pictures and drawings, the parts of a graph or a timeline, and anything placed by a point, by `at=`
or against another element, such as a label placed over a group of tiles. A block that flows
(a paragraph without a position) ends the row.

```markdown
[[include: #bitcoin x=0.3 y=3.6 anchor=top-left width=2.6]]
[[include: #double-spending buff=0.6]]
[[include: #pow buff=0.6]]
```

A [`::: grid`](manual-markup.html#grid) lays includes out in rows and columns: its top-left corner
where its position says, each include as wide as its column unless it gives a size of its own,
`gap` apart, and each row under the tallest cell of the row before, a cell's verdict included
(measured from the verdict's line box, so the rows step evenly whatever its letters reach).
`columns=3 column-width=3.5` makes three columns 3.5 wide; `columns=3` alone shares the available
width between them. The includes inside take no position of their own. The grid's `step` and
`hide` reach every include and verdict that has none of its own: with sequential steps the first
tile is visited at its `step`, the verdicts go at its `hide`. A grid holds anything, not only
includes ([Layouts](manual-markup.html#layouts)), and was once written `::: tiles {cols=3 width=3.5
buff=0.5}`, which `zoomdown migrate` rewrites.

```markdown
::: grid {columns=3 column-width=3.5 gap=0.5 x=1 y=1.5}
[[include: #mining]]
[[include: #forks]]
[[include: #attacks]]
[[include: #rewards]]
:::
```

### The line under a tile

`verdict="…"` on an include writes a line under its tile, centered, wrapped at the tile's width,
that appears at the click after the tile's visit: what the child taught, once it has been seen.
It is a text of the parent, `#child-verdict`, styled by the deck's `verdict` style (color, size,
`width`, and a position that replaces the place under the tile); its text may hold emphasis and
formulas. The include passes `verdict_<attribute>` to its verdict, for one tile: `verdict-width=4.4`,
`verdict-at=left:#LAST.right`, `verdict-class=note`; under its tile, a verdict hangs from its first
line box, so the verdicts of a row share a baseline whatever their letters; `::: grid {verdict-width=4.4}` passes it to
the verdict of every include it holds that does not set it. With sequential steps, an element written after the include comes with the include's visit, as it
came with a verdict line written there before: turning a verdict line into `verdict=` can move the
next element without a step of its own one click earlier; give it `step=+` to keep it after the
verdict. The visits of a slide whose tiles have verdicts are numbered first, so the verdicts'
clicks come after them; with [sequential steps](fragments.html#steps-that-follow-the-source) the
verdicts stand outside the count, the element after an include counting from its visit.

```markdown
[[include: #bitcoin x=0.3 y=3.6 anchor=top-left width=2.6 verdict="a public ledger of transactions"]]
[[include: #double-spending buff=0.6 verdict="a shared ledger is not enough"]]
```

## Visit order

Children without `step` are visited in source order after all numbered steps of the parent.
`step=N` interleaves a visit with the parent's fragments: the parent's changes of step N play
first, then the child is visited. When a child ends, the camera goes straight to the next sibling
when nothing happens in between, and zooms back to the parent when the parent has a step of its
own before the next child, and after the last one; the parent then resumes with its previous
state, and children keep their final appearance as previews. `skip-return` on a child's include
keeps the camera on it even then, and `force-return` brings it back even before a sibling that
follows at once ([Leaving a child](#leaving-a-child)).

```markdown
[Shown first]{#a step=1}
[[include: #left at=center:(4,6.5) width=7 step=1]]     ← visited after the reveal of step 1
[Shown next]{#b step=2}
[[include: #right at=center:(12,6.5) width=7]]            ← visited after step 2
```

## Flags

| Attribute | On | Effect |
| --- | --- | --- |
| `start-here=true` | slide, include, subslide | open playback at this slide (at most one in a deck) |
| `only-this=true` | slide, include, subslide | draw and play only the slides that say so, while editing; nothing of any other is drawn, but for a frame around each child of a slide that is. A slide with `start-here` must be among them, and an export is as partial as the preview, without the frames |
| `force-return` | include, subslide | zoom back to the parent after this child even when a sibling follows at once; `=false` changes nothing |
| `skip-return` | include, subslide | leave this child straight for the next stop, without zooming back to the parent, even when the parent has a step next or it is the last child; `=false` changes nothing |
| `transition=cut` | slide, include, subslide | arrive at this slide without a camera animation; `transition=zoom` restores the zoom under a `cut` deck; any other name is a camera transition of the deck's own ([Extending a deck](extending.html#camera-transitions)) |
| `preview=true` | slide, include, subslide | show the child's content before its first visit instead of fading it in on entry, as the tiles of the tour's front page do |
| `debug=true` | slide, include, subslide | draw the slide for its design: see [Designing a slide](#designing-a-slide) |

A flag written bare means `=true`: `[[include: #proof preview]]`.

### Leaving a child

By default a child returns to its parent only when it has to: when the parent has a step of its own
before the next child, and after the last child. Between two children visited one after the other
the camera goes straight from sibling to sibling, and it comes back once at the end.

The parent may decide otherwise for one child, on the include (or subslide) that places it:
`force-return` brings the camera back to the parent after that child even when a sibling follows
at once, and `skip-return` never brings it back, so the deck goes on from inside the child. The
choice is the parent's, so `::: slide` refuses both:

```markdown
[[include: #first at=center:(4,6.5) width=6 step=1 force-return]]   ← back to the parent after it
[[include: #second at=center:(12,6.5) width=6 step=2]]
[[include: #proof at=center:(8,9.5) width=4 skip-return]]            ← the deck goes on from inside it
```

Written bare, as they are meant to be, they force their choice; `=false` changes nothing and
leaves the default: `skip-return=false` does not make the camera zoom back, nor does
`force-return=false` keep it in the child. Both written bare contradict each other and
are refused. `force-return`, the former name of `force-return`, is refused with a message
that names the new one.

## Designing a slide

`debug` on a slide draws a frame around its canvas and barely visible dots at its coordinates, so
that `x=`, `y=` and the edges of the slide can be read off the screen while it is laid out:

```markdown
::: slide {#results width=20 debug}
## Results

[Accuracy went up by 12 %]{#gain x=1 y=4.625 step=1}
:::
```

The dots stand at whole coordinates from the origin at the top-left corner of the slide, larger
along its top and left edges and largest every five units. Only the slide the camera is on shows its guides: its dots,
its frame, and the frames of its children, which mark their tiles; they fade as the camera moves
away, so that the grids and the frames of nested slides never overlap. With `only-this` on some
slides, those alone have dots, and the frames are theirs and their children's.

To have the guides on every slide, say so once, in the `slide` style, whose attributes every slide
takes unless it writes its own (`debug=false` leaves one slide out):

```markdown
::: styles
slide: debug
:::
```

In the front matter that is `styles: { slide: debug }`, and in a file of settings the decks of a
course extend, it serves them all. Nothing needs to be removed before a deck goes out: exports,
printouts and videos never draw the frame and the dots. They are there only in the preview and in
the desktop app, so take the line out before presenting from one of those.

To read a coordinate or a size exactly, hold Control in the player: the pointer shows its
coordinates in the slide, and a drag gives the corner, width and height of a rectangle ([Measuring](player.html#measuring)).

The `slide` style sets `width` and `height`, `flow-top`, `flow-left`, `transition` and `preview` for
every slide in the same way.

## Cuts instead of zooms

Every camera move is a zoom, with one exception: a root of the forest (a page of a PDF, a slide
nothing includes) is reached with a cut from outside its own tree, as the next page of a document
is; zooming back out to a root from its own children is a move like any other. A slide's
`transition` says how the camera arrives at it, whichever slide it comes from, and overrides the
rule in both directions, a cut into a zoomed deck or a zoom into a cut one: `transition=cut` on a slide (or on the include that places it) replaces the view
at once when the camera moves into that slide, `transition=zoom` on a root pans to it from its
neighbor; fades of focus-only decorations still play. The move out of a slide is the next
destination's business: back to the parent, it follows the parent's setting. To present a whole
deck with cuts, set `presenter: { transition: cut }` in the front matter; individual slides can
then ask for `transition=zoom` again, and a module of the deck's own by name
([Extending a deck](extending.html#camera-transitions)).

## Presenter notes

```markdown
::: slide {#results width=20}
## Results

::: notes
Thank the team first. The figure is from the March run; the April one looked the same.
:::

[Accuracy went up by 12 %]{#gain x=1 y=4.625 step=1}

::: notes {step=1}
*Twelve* on the held-out set; say it is 9 on the public one if asked.
:::
:::
```

A `::: notes` block inside a slide holds the presenter's notes for it, in ordinary Markdown:
emphasis, lists, code, links. `::: notes {step=N}` ties a block to one step. The notes are never
laid out on the canvas, printed, or shown to the audience: they appear on the
[companion tablet](player.html#a-tablet-as-a-drawing-pad), under the picture of the slide,
whenever a stop settles, the slide's own notes first and the current step's after them. Formulas
in notes stay as written. The notes travel with the deck, so a deck handed to the audience is
exported with `--without-notes`, which leaves them out ([Exporting a deck](exporting.html#options)).

## Code-authored children

```markdown
[[include: Orbit at=center:(8,7.5) width=4 step=5]]
```

`[[include: Name]]`, a class name instead of a `#id`, instantiates a `Slide` subclass exported by
the module named by `classes` in the front matter; see [Code-authored slides](code-slides.html). It
takes the same placement attributes as an include.

## Splitting a deck into files

<a class="try" href="tour.html#slide=imports">Open in the tour ↗</a>

```markdown
::: slide {#intro}
## Introduction
[[import: parts/footer.zd]]
:::

[[import: parts/appendix.zd]]
```

`[[import: path.zd]]` splices another Markdown file into the document before it is parsed.
`[[name: key=value …]]` does the same with a component, markup defined once with
`{{placeholders}}` and used many times ([Extending a deck](extending.html#components)).
Between slides the file contributes slides and `::: styles` blocks; inside a slide it contributes
elements and directives, as if its lines were written there. Paths are relative to the importing
file (so a file in `parts/` imports its neighbours by bare name), imported files may import
others, and import lines inside fenced code are left alone. Error messages name the imported
file and the line within it. Asset paths (images, videos, pages) in an imported file keep
resolving relative to the main document, like everything else. A file that is not next to the
importing one is looked for in the folders `paths` names in the front matter, in their order.

Exports embed the imported files, so a built deck needs no server to resolve them; the
preview server reloads when any of them is saved.
