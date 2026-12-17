---
title: Slides and child slides
description: Name and size your slides, arrange child slides, control the order of visits, add notes and split a deck across files.
---

<a class="try" href="tour.html#slide=tree">Open in the tour ↗</a>

A deck is a list of slides. You can show a slide on its own or include it inside another slide.
Here you’ll learn how to size slides and choose the order in which the camera visits them. The next
pages cover text, formulas and images.

## The deck file

Save your deck as a plain text file with the extension `.zd`. Start each slide with `::: slide
{#name}` and end it with `:::` on a line of its own.

```markdown
::: slide {#welcome}
# Welcome
:::

::: slide {#plan}
## The plan
:::
```

The name after `#` is the slide’s ID. You can use it to include the slide elsewhere in the deck, as
in `[[include: #plan]]`. Add `#slide=plan` to the deck’s URL to open it at that slide.

**Give each slide a unique name.** Start with a letter or `_`. After that, use letters, digits,
hyphens, underscores or periods.

- Valid names include `#plan`, `#part-2`, `#step_3` and `#v1.2`.
- A name like `#2nd-part` starts with a digit. The preview suggests a valid alternative such as
  `#_2nd-part`.
- If two slides use `#plan`, the preview flags the second one and tells you where you first used
  that ID.

ZoomDown hides comments between `<!--` and `-->`. You can also add [deck
settings](configuration.html), such as the title, between two `---` lines at the top of the file.
These settings are optional.

## Slides shown one after another

If you don’t nest slides, the player shows them in file order. Each slide has its own sequence of
clicks. The player cuts from one slide to the next, like turning a page in a PDF.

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

The default canvas is 16 units wide and 9 high. Use `width` or `height` to resize it while keeping
the same proportions. For instance, `width=32` makes a 32 × 18 canvas. Set both dimensions to
change the shape, as in `width=10 height=10` for a square.

The camera fits the whole slide on screen. Doubling the width of the canvas makes the same text
look half as large. Compare these two slides.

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

Press O to open the outline. It lists each slide by its first heading, or by its ID if it has no
heading. Set `title` to choose a different label.

```markdown
::: slide {#results title="Results of the survey"}
## What we found
:::
```

## A slide inside another slide

Put `[[include: #name]]` on a line of its own to display the slide named `name` inside a rectangle
called a **tile**. The slide containing the tile is the **parent**. The slide inside it is the
**child**. The camera zooms into the tile, plays the child’s steps and zooms back out.

```zoomdown caption="Press → once to zoom into the tile and again to return to the parent."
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

Like a paragraph, the tile appears below the previous element. Its default width is 6 units. Use
`[[include: #detail width=8]]` for an 8-unit tile. The height adjusts to the child’s proportions.

Add `preview` to show the child before the camera visits it, as in [Your first
deck](first-deck.html). Tiles have no visible border by default. To draw a thin gray frame, use
`[[include: #detail color=GRAY stroke-width=1]]`.

Keep these rules in mind when adding child slides.

- Define the child as a separate slide anywhere in the file. Once included, it appears only inside
  its parent.
- Each slide can occupy only one tile. To reuse content in two tiles, give each copy its own ID.
- If you refer to a slide you haven’t written yet, a red placeholder appears in its place. You can
  still play the deck.

## Rows and grids of tiles

Consecutive includes form a row. Each tile stays 6 units wide if there’s room. Otherwise the tiles
share the available width. On a 16-unit slide, two tiles fit at their default size. Three need to
shrink.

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

A paragraph between includes ends the row. The next tile starts a new row below the paragraph. An
explicit `width` applies to that tile and the remaining tiles in its row.

To arrange tiles in several rows, use a [`::: grid` block](layouts.html).

```markdown
::: grid {columns=3}
[[include: #mining]]
[[include: #forks]]
[[include: #attacks]]
[[include: #rewards]]
:::
```

## Several top-level slides with children

A **top-level slide** is a slide that no other slide includes. The player cuts from one top-level
slide to the next. You can build a talk around a single overview, use a flat sequence of slides or
give each chapter its own overview and child slides.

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

By default, the player reveals the parent’s elements in `step` order, then [visits its
children](concepts.html) in the order you wrote them.

To visit a child during the parent’s steps, put `step` on its include. For example, `[[include:
#answer step=2]]` schedules the visit between the paragraphs with `step=1` and `step=3`. Press →
four times in the example below.

1. The question appears.
2. The camera zooms in on the answer.
3. The camera returns to the parent.
4. The conclusion appears.

```zoomdown caption="Reveal the question, visit the answer, return to the parent and reveal the conclusion."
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

Without `step=2`, the second click would reveal “Now we know” before the visit to the answer. After
a visit, the tile shows the child’s final step.

## Show a child before its visit

By default a tile starts empty. The child fades in as the camera zooms towards it and stays visible
afterward. Add `preview` to show the child from the start. Compare the left tile, which uses
`preview`, with the right one.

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

You can also [show just part of a child](fragments.html), such as its title, before the visit.

## Go straight on or zoom back out after a child

If the parent has another step between two visits, the camera returns to show it. Otherwise, the
camera moves directly to the next child. After the last child, it returns to the parent.

In this example, press → three times to go from the overview to Part 1, then to Part 2 and back to
the overview.

```zoomdown caption="The camera moves directly from Part 1 to Part 2 before returning to the overview."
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

You can override this behavior for an individual visit.

- `force-return` brings the camera back to the parent even if another child follows immediately.
- `skip-return` moves directly from this child to the next child or top-level slide.

With `force-return` on the first include, you see the overview between the two parts. The same
presentation now takes four clicks.

```zoomdown caption="The camera returns to the overview after each part."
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

Choose at most one of these attributes and put it on the include. The parent controls how the
camera leaves the child.

## Arrive at a slide without zooming

By default, the camera zooms into and out of child slides and cuts between top-level slides. To
skip the zoom, add `transition=cut` to the slide or its include. To glide from one top-level slide
to the next, add `transition=zoom` to the destination slide.

```markdown
[[include: #proof transition=cut]]
```

For an embedded PDF, `[[pdf: paper.pdf #paper transition=cut]]` goes straight to the first page.
The player always cuts between pages.

You can also choose cuts for the whole deck in [Deck settings](configuration.html).

## Presenter notes

Write reminders in a `::: notes` block inside the slide. The audience won’t see them on the slide.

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

Notes appear below the slide on a [paired tablet](player.html#draw-from-a-tablet). Use `step=1` for
notes on the first click. The tablet shows the slide’s general notes followed by those for the
current step. You can use Markdown emphasis and lists.

Exports include presenter notes by default. For an audience copy, exclude them in the Export dialog
or run `zoomdown build` with `--without-notes`.

## Splitting a deck into files

<a class="try" href="tour.html#slide=imports">Open in the tour ↗</a>

To split a long deck across files, put `[[import: file.zd]]` on its own line. ZoomDown inserts the
contents of `file.zd` at that point.

```markdown
::: slide {#intro}
## Introduction
[[import: parts/footer.zd]]
:::

[[import: parts/appendix.zd]]
```

Import between slides to add whole slides, or inside a slide to add elements. Paths in an imported
file, for its images or its own imports, are relative to that file. Imported files can import other
files. Saving any file updates the deck, and the export includes all of them.

An imported file can also open alone, with front matter of its own if it needs settings. ZoomDown
leaves that front matter out when it imports the file.

## Settings that help while you write

Three attributes help you edit a deck. Remove them before presenting or exporting so your audience
sees the intended slides.

### Start the presentation at one slide

Add `start-here` to one slide to open the deck there. Only one slide can use this attribute.

Remove it before sharing the deck. It also overrides links to other slides in an export.

### Draw only the slides you are working on

Mark slides with `only-this` to load just those slides and speed up the preview. Unmarked children
appear as empty frames.

Remove `only-this` before you present, print or export. Otherwise only the marked slides appear.

### See the frame and the units of a slide

Add `debug` to outline the canvas and mark each whole unit with a faint dot, starting at the
top-left corner.

```markdown
::: slide {#results width=20 debug}
## Results
:::
```

The dots help to choose sizes, such as the width of a tile.

Remove `debug` before presenting in the preview or desktop app. Exports, printouts and videos
always omit the frame and dots.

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
