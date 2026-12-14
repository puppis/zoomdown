---
title: Slides and child slides
description: The deck file, the size and title of a slide, child slides shown as tiles, the order in which the camera visits them, presenter notes and decks split into several files.
---

<a class="try" href="tour.html#slide=tree">Open in the tour ↗</a>

A deck is a list of slides, and a slide can show other slides inside it. This page is about the
slides themselves: how large they are, which slide appears inside which, and in what order the
camera visits them. What goes on a slide, such as text, formulas and images, comes in the pages
after this one.

## The deck file

A deck is a text file with the extension `.zd`. It holds slides, one after another, each written
between `::: slide {#name}` and `:::`:

```markdown
::: slide {#welcome}
# Welcome
:::

::: slide {#plan}
## The plan
:::
```

The word after `#` is the slide's name. Every slide has one. The deck uses the name to refer to
the slide, as in `[[include: #plan]]` below, and a link to the deck that ends in `#slide=plan`
opens it at that slide.

**The rule for names:** a name starts with a letter or `_`, then has only letters, digits, `-`,
`_` and periods. No two slides of a deck share a name.

- `#plan`, `#part-2`, `#step_3` and `#v1.2` are names.
- `#2nd-part` is not: it starts with a digit. The preview says so and suggests names to write
  instead, `#_2nd-part` here.
- Two slides written `::: slide {#plan}` are an error. The preview names the line of the second
  one: `Two slides have the ID #plan: this one and the one of line 4`.

Text between `<!--` and `-->` is a comment: it is not shown. At the top of the file, a block
between two `---` lines may hold settings for the whole deck, such as its title. A deck needs no
settings to start. Deck settings, later in this guide, explains them.

## Slides shown one after another

When no slide shows another inside it, the slides are shown in the order they are written, one
per screen. The player goes from one to the next with a cut, as a PDF viewer turns a page. Each
slide keeps its own clicks:

```zoomdown
::: slide {#one}
# One

The first slide.
:::

::: slide {#two}
# Two

The second slide. Its last line waits for a click.

Here it is. {step=1}
:::

::: slide {#three}
# Three

The last slide.
:::
```

## The size of a slide

Every slide is a canvas 16 units wide and 9 high. `width` and `height` on the slide change it.
With one of the two, the other follows the usual proportions: `width=32` makes a canvas 32 × 18.
With both, the slide takes another shape: `width=10 height=10` makes it square.

When you present, the camera fits the whole slide to the screen. So a larger canvas makes
everything on it look smaller. The same text looks half as large on a slide 32 units wide as on
one 16 units wide:

```zoomdown
::: slide {#usual}
## A slide 16 units wide

The usual size.
:::

::: slide {#large width=32}
## A slide 32 units wide

The same text looks half as large.
:::
```

Give a slide more room when it has to hold more, such as a row of child slides.

## The title of a slide in the outline

The outline is the list of slides that the player opens with O. It names each slide by its first
heading, or by its name when it has no heading. `title` gives it another name:

```markdown
::: slide {#results title="Results of the survey"}
## What we found
:::
```

## A slide inside another slide

`[[include: #name]]`, on a line of its own, shows the slide called `name` inside the current
slide, as a small picture: a **tile**. The current slide is the **parent**, the slide in the tile
its **child**. When its turn comes, the camera zooms into the tile, goes through the child's own
clicks, and zooms back out.

```zoomdown caption="A slide with one tile; the camera zooms into the tile at the first press and back out at the second"
::: slide {#talk}
# A talk

The tile below is a child slide. Press → to visit it.

[[include: #detail preview]]
:::

::: slide {#detail}
## A detail

The camera zooms in here, then back out.
:::
```

The include goes where it is written, below the text before it, like a paragraph. The tile is
6 units wide unless `width` says otherwise: `[[include: #detail width=8]]` makes it 8 units wide,
and its height follows the child's proportions. `preview` shows the child in its tile before the
visit, as in [Your first deck](first-deck.html). The tile has no visible border unless you give it
a color: `[[include: #detail color=GRAY stroke-width=1]]` draws a thin grey frame around it. A
section below says more.

Three things to know about children:

- The child is written as a slide of its own, usually below its parent, though any place in the
  file works. Once included, it is no longer shown on its own, only inside its parent.
- A slide appears in one tile only. To show the same content twice, write it twice, under two
  names.
- An include whose slide does not exist yet draws a red placeholder, so the deck keeps playing
  while you write the missing slide.

## Rows and grids of tiles

Includes written one after another go side by side, in a row. The tiles keep their usual width of
6 units while they fit. When they do not, they share the width of the slide. On a slide 16 units
wide, two tiles fit, and three share the width:

```zoomdown
::: slide {#chapters}
## Three chapters

[[include: #first preview]]
[[include: #second preview]]
[[include: #third preview]]
:::

::: slide {#first}
# First
:::

::: slide {#second}
# Second
:::

::: slide {#third}
# Third
:::
```

A paragraph written between two includes ends the row: the next include starts a new one below
it. A tile that gives a `width` keeps it, and the tiles after it in the row take the same width.

To arrange tiles in several rows, put them in a `::: grid` block, which Rows, columns and grids
explains later in this guide:

```markdown
::: grid {columns=3}
[[include: #mining]]
[[include: #forks]]
[[include: #attacks]]
[[include: #rewards]]
:::
```

## Several top-level slides with children

The slides that no other slide includes are the **top-level slides**. They are shown one after
another, with a cut between them, and each one can have children of its own. A talk often has a
single top-level slide that includes all the others. A list of plain slides is the other
extreme. In between, each top-level slide can be a chapter with its own details:

```zoomdown
::: slide {#lecture}
# Lecture

[[include: #part-a preview]]
[[include: #part-b preview]]
:::

::: slide {#part-a}
## Part A
:::

::: slide {#part-b}
## Part B
:::

::: slide {#exercises}
# Exercises

A second top-level slide, reached with a cut.
:::
```

The outline lists the top-level slides, with the children of each under it.

## Change the order of visits

As [Slides, child slides and clicks](concepts.html) explained, the clicks on a slide with children
first show the slide's own elements that have a `step`, in order. Then the camera visits the
children, one by one, in the order they are written.

`step` on an include makes the visit one of the parent's own clicks. `[[include: #answer step=2]]`
visits the child at the second click, between the paragraph with `step=1` and the one with
`step=3`. Here four presses of → do four things:

1. show the question;
2. zoom into the answer;
3. zoom back out to the parent;
4. show the conclusion.

```zoomdown caption="Four presses: the question appears, the camera visits the answer, comes back, and the conclusion appears"
::: slide {#plan}
## A question

What is the answer? {step=1}

[[include: #answer step=2]]

Now we know. {step=3}
:::

::: slide {#answer}
## The answer

It is 42.
:::
```

Without `step=2`, the second press would show "Now we know", and the answer would be visited
after it. After a visit, the tile keeps showing the child as it was at its last click.

## Show a child before its visit

A tile is empty until the camera first comes to it: the child fades in as the camera zooms in,
and stays in its tile afterward. `preview` on the include shows the child in its tile from the
start instead. Here the left tile has it and the right one does not:

```zoomdown
::: slide {#two-tiles}
## Two tiles

[[include: #shown preview]]
[[include: #hidden]]
:::

::: slide {#shown}
## Shown from the start
:::

::: slide {#hidden}
## Shown at the visit
:::
```

A child can also show only part of itself before the visit, such as its title. Steps and
animation, later in this guide, explains how.

## Go straight on or zoom back out after a child

The rule is this: after a visit, the camera goes straight on to the next child when the parent
has nothing of its own to show in between. Otherwise it zooms back out to the parent first. After
the last child, it zooms back out to the parent.

So the camera does not come back between two children visited one after the other. The deck
below takes the route overview, Part 1, Part 2, overview: three presses of →.

```zoomdown caption="Three presses: into Part 1, from Part 1 straight to Part 2, back out to the overview"
::: slide {#overview}
## Overview

[[include: #part-1 preview]]
[[include: #part-2 preview]]
:::

::: slide {#part-1}
## Part 1
:::

::: slide {#part-2}
## Part 2
:::
```

Two attributes on the include change the rule for one child:

- `force-return` brings the camera back to the parent after this child, even when the next child
  follows at once.
- `skip-return` never brings it back: the presentation goes on from inside this child, to the
  next child or the next top-level slide.

With `force-return` on the first include, the same overview takes the route overview, Part 1,
overview, Part 2, overview: four presses.

```zoomdown caption="Four presses: into Part 1, back out to the overview, into Part 2, back out"
::: slide {#overview}
## Overview

[[include: #part-1 force-return preview]]
[[include: #part-2 preview]]
:::

::: slide {#part-1}
## Part 1
:::

::: slide {#part-2}
## Part 2
:::
```

`force-return` and `skip-return` cannot be used together. They go on the include, not on the
`::: slide` line: the parent decides how the camera leaves each of its children.

## Arrive at a slide without zooming

The camera zooms into a child and back out, and cuts from one top-level slide to the next: the
next slide simply replaces the one before. `transition=cut` on a slide, or on the include that
shows it, makes the camera arrive at that slide at once, without moving. `transition=zoom` on a
top-level slide does the opposite: the camera glides over to it from the slide before, instead of
cutting.

```markdown
[[include: #proof transition=cut]]
```

The same works on a PDF placed in a slide: `[[pdf: paper.pdf #paper transition=cut]]` shows its
first page at once instead of zooming into it. Its pages always follow one another at once.

A deck can also use cuts everywhere. Deck settings, later in this guide, explains how.

## Presenter notes

A `::: notes` block inside a slide holds what you want to remember while you present. It is
never shown on the slide:

```markdown
::: slide {#results}
## Results

::: notes
Thank the team first.
:::

Accuracy went up by 12 %. {step=1}

::: notes {step=1}
Twelve on the held-out set, nine on the public one.
:::
:::
```

The notes appear on a paired tablet, under the picture of the slide
([Draw from a tablet](player.html#draw-from-a-tablet) explains the tablet). A block with `step=1`
holds the notes for the first click. The tablet shows the notes of the slide first, then those of
the current click. Notes are written in Markdown, so they can hold emphasis and lists.

Notes travel with the deck. When you export a deck for the audience, leave them out with the
checkbox of the Export dialog, or with `zoomdown build --without-notes`.

## Splitting a deck into files

<a class="try" href="tour.html#slide=imports">Open in the tour ↗</a>

A long deck can live in several files. `[[import: file.zd]]`, on a line of its own, takes the
lines of another file and puts them in its place, as if they were written there:

```markdown
::: slide {#intro}
## Introduction
[[import: parts/footer.zd]]
:::

[[import: parts/appendix.zd]]
```

Between slides, the file brings slides. Inside a slide, it brings elements of that slide. The
path is relative to the file that imports, and an imported file may import others. The preview
reloads when any of the files is saved, and an export includes them all.

## Settings that help while you write

Three attributes on a slide help while you work on a deck. None of them is meant for the talk
itself, and each one can change what the audience sees: remove them before you present or
export.

### Start the presentation at one slide

`start-here` on a slide opens the deck at that slide instead of the first one. At most one slide
of a deck may have it.

Before you present or export: remove it. An export keeps it, and then opens at that slide too,
even from a link that names another slide.

### Draw only the slides you are working on

`only-this` on some slides draws and plays only those. In a large deck the preview then reloads
faster. Their children that do not have it appear as empty frames.

Before you present or export: remove it. An export or a printout would hold only those slides.

### See the frame and the units of a slide

`debug` on a slide draws a frame around its canvas and a faint dot at every whole unit, counted
from the top-left corner:

```markdown
::: slide {#results width=20 debug}
## Results
:::
```

The dots help to choose sizes, such as the width of a tile.

Before you present from the preview or the desktop app: remove it. Exports, printouts and videos
never show the frame and the dots, so it is harmless there.

### Where each one shows

| Attribute | What changes | Where it changes |
| --- | --- | --- |
| `start-here` | the slide the deck opens at | the preview, the desktop app and exports; a printout still starts at the first slide |
| `only-this` | which slides are drawn | the preview, the desktop app, exports and printouts |
| `debug` | a frame and dots on the slide | the preview and the desktop app only |

All the options: [::: slide](manual-markup.html#slide), [[[include]]](manual-markup.html#include),
[Flags of slides and children](manual-markup.html#flags-of-slides-and-children),
[debug](manual-markup.html#debug), [::: notes](manual-markup.html#notes) and
[[[import]]](manual-markup.html#import) in the markup manual.
