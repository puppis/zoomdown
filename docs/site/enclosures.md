---
title: Boxes, braces and blobs
description: Point out a part of a slide with a brace under a formula and a name for it, a box around a few elements, or a smooth blob around a group of nodes.
---

<a class="try" href="tour.html#slide=enclosures">Open in the tour ↗</a>

A talk often points at a part of a slide: a brace under a formula with a name for that part, a
frame around a few elements, a soft outline around a group of nodes. In ZoomDown you draw these by
naming the elements they surround. They are placed around those elements, wherever the elements
end up.

```zoomdown caption="A formula with a brace under it, and a text under the brace."
::: slide {#first-brace width=16 height=2.8}
$$ 1 + 2 + \dots + n = \frac{n(n+1)}{2} $$ {#sum}

[[brace: #sum, label="the sum of the first $n$ numbers"]]
:::
```

`[[brace: #sum, …]]` draws a brace under the formula `#sum`, and `label` writes a text under the
brace. The elements to surround come first, then a comma, then the attributes. The brace's own
name, if it needs one, goes after the comma too: `[[brace: #sum, #under label="…"]]`.

## Put a brace under or beside elements

<a class="try" href="tour.html#slide=more-shapes">Open in the tour ↗</a>

A brace goes under its elements, or on the side that `side` names: `top`, `left` or `right`.
When it names several elements, one brace spans them all.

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

A blob is a smooth outline around the elements it surrounds. Think of a contour drawn a little
way around each element, its padding; where the contours of two elements come close, or where a
line joins them, they merge into one, with rounded joins. A box follows the rectangle around all
the elements; a blob follows their arrangement. Three circles in an L show the difference:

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

The box on the left covers the empty corner of the L. The blob on the right follows the L.
Elements that stand far apart, with no line between them, keep a contour each: one blob may then
draw several loops.

### A blob follows the lines between its elements

When an arrow or a line joins two elements of a blob, the blob follows it, so it stays in one
piece. This makes blobs good for marking a part of a graph:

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

The blob is 0.3 units from its elements unless `buff` says otherwise. `smoothness`, from 0 to 1
(0.5 by default), rounds the hollows of the outline more or less widely.

## What a brace, a box or a blob can surround

Braces, boxes and blobs surround text, formulas, pictures, code, shapes, icons and groups. They
are drawn once everything else on the slide is in place, like arrows. So they may name elements
written after them. On the other hand, they cannot serve to place other elements.

They surround the labels of a shape or an icon too. A blob around a group flows around each
element of the group, and a blob around a labeled shape or icon flows around the drawing and each
label separately.

### Elements that appear, disappear or move

A brace, a box or a blob is drawn once, around the places its elements have on the slide, and it
stays as it is:

- Every element it names counts, whether it is shown at that moment or not. An element that
  appears at a later click already has its place, so the outline goes around that place from the
  start. An element that is hidden at a click keeps its place too, and the outline does not
  shrink.
- The outline itself appears at its own `step`, not with its elements. To show a box together
  with the elements inside it, give it the same `step`.
- It does not follow an element that an animation moves: it stays where it was drawn. Animations
  come later, in [Animations](animations.html), with a way to move a box along.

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
