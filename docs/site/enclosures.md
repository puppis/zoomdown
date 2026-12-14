---
title: Boxes, braces and blobs
description: Label a formula with a brace, frame several elements or trace a smooth outline around a group of nodes.
---

<a class="try" href="tour.html#slide=enclosures">Open in the tour ↗</a>

To highlight part of a slide, name the elements you want to surround. ZoomDown fits a brace, box or
blob around them wherever you place them.

```zoomdown caption="A formula with a brace under it, and a text under the brace."
::: slide {#first-brace width=16 height=2.8}
$$ 1 + 2 + \dots + n = \frac{n(n+1)}{2} $$ {#sum}

[[brace: #sum, label="the sum of the first $n$ numbers"]]
:::
```

Use `[[brace: #sum, …]]` to draw a brace under `#sum`. Put the elements first, then a comma and the
attributes. Add `label` for text below the brace. The brace’s own ID also goes after the comma, as
in `[[brace: #sum, #under label="…"]]`.

## Put a brace under or beside elements

<a class="try" href="tour.html#slide=more-shapes">Open in the tour ↗</a>

A brace spans all the elements you name. It appears below them by default. Set `side` to `top`,
`left` or `right` to move it.

```zoomdown
::: slide {#braces width=16 height=4.5}
## Two braces

::: grid {columns=3 justify=center align=center}
[[rectangle: #a width=2 height=1.2]]
[[rectangle: #b width=2 height=1.2]]
[[rectangle: #c width=2 height=1.2]]
:::

[[brace: #a #b, label="the first two"]]
[[brace: #c, side=top label="the last one"]]
:::
```

`buff` sets the space between the brace and the elements (0.15 units by default). `color`,
`label-color` and `font-size` change the look of the brace and of its label.

## Draw a box around elements

`[[box: #a #b]]` draws a rectangle around the elements named, with a margin of 0.15 units. `buff`
changes the margin and `corner-radius` rounds the corners. A box takes the colors of a shape:
`color` for its outline, `fill-opacity` and `fill-color` for its inside.

```zoomdown
::: slide {#boxes width=16 height=3.2}
::: grid {columns=3 justify=center align=center}
[[circle: #p radius=0.6]]
[[circle: #q radius=0.6]]
[[circle: #r radius=0.6]]
:::

[[box: #p #q, buff=0.3 corner-radius=0.3 color=BLUE fill-opacity=0.1]]
:::
```

## Draw a blob around elements

A blob traces the shape of the group. Imagine drawing a smooth outline around each element with a
little padding. Where two outlines come close or a line connects the elements, the outlines merge.

```zoomdown caption="Three circles in an L, twice: on the left a box around them, on the right a blob."
::: slide {#box-blob width=16 height=4.4}
[[circle: #a1 at=center:(3,1.2) radius=0.5]]
[[circle: #a2 at=center:(3,3.2) radius=0.5]]
[[circle: #a3 at=center:(5,3.2) radius=0.5]]
[[box: #a1 #a2 #a3, buff=0.3]]

[a box]{at=left:(6.3,2.2) color=GRAY}

[[circle: #b1 at=center:(10,1.2) radius=0.5]]
[[circle: #b2 at=center:(10,3.2) radius=0.5]]
[[circle: #b3 at=center:(12,3.2) radius=0.5]]
[[blob: #b1 #b2 #b3, buff=0.3]]

[a blob]{at=left:(13.3,2.2) color=GRAY}
:::
```

The box on the left includes the empty corner of the L. The blob on the right follows the L. A
single blob can form several loops if the elements are far apart and no line connects them.

### A blob follows the lines between its elements

A blob follows arrows and lines between its elements. This keeps the outline in one piece, which is
useful for highlighting part of a graph.

```zoomdown caption="A graph of four nodes in a row; a green blob surrounds the first three and the lines between them."
::: slide {#blob-graph width=16 height=2}
::: graph {#g labels=true}
A (0,0)
B (2,0)
C (4,0)
D (6,0)
A -- B
B -- C
C -- D
:::

[[blob: #g.A #g.B #g.C, color=GREEN fill-opacity=0.1]]
:::
```

Set `buff` to adjust the gap around the elements (default 0.3 units). Use `smoothness` to round
inward curves. It ranges from 0 to 1 and defaults to 0.5.

## What a brace, a box or a blob can surround

Braces, boxes and blobs can surround text, formulas, pictures, code, shapes, icons and groups.
ZoomDown draws them after laying out the slide, so they can refer to later elements. You can’t use
them as positioning anchors.

The outline includes labels. A blob traces each member of a group separately. For a labeled shape
or icon, it traces the drawing and each label separately too.

### Elements that appear, disappear or move

ZoomDown calculates the outline once, using the original layout.

- The outline includes space for every named element, even before it appears or after it
  disappears.
- The outline has its own `step`. To reveal a box and its contents together, give them the same
  `step`.
- If an animation moves an element, the outline stays in place. See [Animations](animations.html)
  for how to move the box too.

```zoomdown caption="A box around two circles: the box is there from the start, the second circle appears at the first click."
::: slide {#box-steps width=16 height=2.8}
::: grid {columns=2 justify=center align=center}
[[circle: #p radius=0.6]]
[[circle: #q radius=0.6 step=1]]
:::

[[box: #p #q, buff=0.3]]
:::
```

## The same look for every brace, box or blob

A style named `brace`, `box` or `blob` applies to every element of that kind, and the style
`attachment` to all three:

```markdown
::: styles
box: buff=0.3 corner-radius=0.2 color=GRAY
:::
```

All the attributes are in the markup manual: [`[[brace]]`](manual-markup.html#brace) and
[`[[box]]` and `[[blob]]`](manual-markup.html#box-and-blob).
