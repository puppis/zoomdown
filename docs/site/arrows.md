---
title: Arrows and lines
description: Join two elements with an arrow or a line; where it starts and ends, a label on it, dashes and tips, curved and wavy arrows, loops, and lines that pass over others.
---

<a class="try" href="tour.html#slide=shapes">Open in the tour ↗</a>

An arrow joins two elements of a slide. You name the two elements, and ZoomDown draws the arrow
from the edge of one to the edge of the other. If you place an element elsewhere, its arrows
follow it. A line is the same without a tip. An arrow or a line may also start or end at a point
of the slide, written `(x,y)`.

```zoomdown caption="An arrow from circle A to circle B, and a line between two points of the slide."
::: slide {#first-arrow width=16 height=3}
[[circle: #a radius=0.7 label="A"]]
[[circle: #b right-of=#a buff=6 radius=0.7 label="B"]]
[[arrow: #a -> #b]]
[[line: (11,0.5) -> (15,2.5)]]
:::
```

`[[arrow: #a -> #b]]` draws an arrow from the element named `a` to the element named `b`. It
starts on the outline of the first circle and stops just short of the second, so that its tip
does not touch it. `[[line: (11,0.5) -> (15,2.5)]]` draws a line from the point (11, 0.5) to the
point (15, 2.5), whatever stands there.

If a name is misspelled, or names no element of the slide, the deck does not build: the preview
shows a message that names the line. The markup manual lists such mistakes under
[Errors](manual-markup.html#errors).

## Draw an arrow or a line between two elements

Every arrow and every line is written the same way:

```markdown
[[arrow: start -> end, attributes]]
```

`start` and `end` are each the name of an element, such as `#a`, or a point, such as `(2,1)`.
Between them comes `->`, for a line too. The attributes, if any, come after a comma, and so does
the arrow's own name, when something refers to it: `[[arrow: #a -> #b, #link color=BLUE]]`. This
comma is what sets arrows and lines apart from shapes, whose name and attributes follow the kind
directly, as in `[[circle: #c radius=1]]`.

An arrow or a line can join any two elements: two shapes, a text and a formula, a picture and a
shape.

```zoomdown
::: slide {#arrow-line width=16 height=3}
[Alice]{#a}

$$ x^2 + y^2 $$ {#b right-of=#a buff=3}

[[rectangle: #c right-of=#b buff=3 width=2 height=1.2]]

[[arrow: #a -> #b, color=BLUE stroke-width=8]]
[[line: #b -> #c, color=GRAY]]
:::
```

The arrow is blue and twice as thick as usual: `stroke-width` is 4 on an arrow unless it says
otherwise, and 2 on a line. The line is gray. Without a `color`, both take the color of the
text.

Arrows and lines are drawn once everything else on the slide is in place. So an arrow may name an
element written after it. On the other hand, an arrow cannot serve to place other elements:
`below=#arrow` does not work.

## Where an arrow starts and ends

An arrow aims from the center of one element to the center of the other, and meets each one on its
edge: on the outline of a circle, a dot or an ellipse, and on the box around anything else. You
can also choose the spot yourself:

- a point of an element, written after its name with a dot: `#box.left`, `#box.top-right` (the
  points named in [Placing elements](positioning.html#choose-which-point-of-an-element-is-placed-anchor),
  such as `top`, `bottom-left` or `center`);
- a point of the slide, `(x,y)`, as in the first example.

```zoomdown
::: slide {#arrow-ends width=16 height=4}
[[rectangle: #box at=center:(8,2) width=4 height=2]]
[[arrow: (2,2) -> #box.left]]
[[arrow: #box.bottom-right -> (14,3.5)]]
:::
```

The first arrow starts at the point (2, 2) and ends at the middle of the left side of the box. The
second starts at the box's bottom-right corner and ends at a point.

A line reaches its two ends exactly. An arrow stops a little short of each one, 0.08 units away.
`buff` sets this space at both ends, and `buff-start` or `buff-end` at one end only:
`buff-end=0` makes an arrow touch its target, and `buff=0.3` leaves a wider gap.

## Put a label on an arrow

`label` writes a text at the middle of an arrow or a line, above it. The text stays upright,
whatever the direction of the arrow. `slanted=true` turns it along the arrow instead.

```zoomdown
::: slide {#arrow-labels width=16 height=3.5}
[Client]{#client}

[Server]{#server right-of=#client buff=4}

[[arrow: #client -> #server, label="request"]]
[[arrow: (10,3) -> (15,0.8), label="along the arrow" slanted=true]]
:::
```

A label is text, so it may hold emphasis and formulas: `label="$m_1$"`. A few attributes move it
or change its look:

- `label-side=below` puts it on the other side of the arrow;
- `label-pos` moves it along the arrow, from its start (0) to its end (1): `label-pos=0.25` is a
  quarter of the way;
- `label-color` and `font-size` set its color and size.

## Dashed arrows and other tips

`dashed=true` draws an arrow or a line in dashes. `tip` changes the tip of an arrow: `triangle`
(the default), `open` or `none`.

```zoomdown
::: slide {#arrow-styles width=16 height=4}
[[arrow: (1,1) -> (7,1), label="the default"]]
[[arrow: (9,1) -> (15,1), dashed=true label="dashed=true"]]
[[arrow: (1,3) -> (7,3), tip=open label="tip=open"]]
[[arrow: (9,3) -> (15,3), tip=none label="tip=none"]]
:::
```

A dashed arrow keeps a solid tip. The tip grows with `stroke-width`; `tip-length` and `tip-width`
give it a size of their own.

## Curved arrows

An arrow or a line is straight unless it asks for a curve. There are four kinds of curves, and an
arrow takes one of them at a time.

### Bend an arrow, or loop back to the same element

`bend=30` curves an arrow to its left, as seen from its start, in an arc. `bend` is in
**degrees**, unlike the `angle` and `start-angle` of an arc or of a turn, which are in radians:
`bend=30` is 30 degrees, a twelfth of a full turn, about 0.52 radians. The arrow leaves its start
30 degrees away from the straight way, and arrives at its end at the same angle, from the other
side. A negative `bend` curves it to the right.

```zoomdown caption="An arrow with bend=30: the gray line shows the straight way, and the arrow leaves A 30 degrees above it."
::: slide {#bend-angle width=16 height=4}
[[circle: #a at=center:(4,3) radius=0.5 label="A"]]
[[circle: #b at=center:(12,3) radius=0.5 label="B"]]
[[line: #a -> #b, dashed=true color=GRAY]]
[[line: #a -> (6.6,1.5), color=GRAY]]
[[arc: x=4 y=3 radius=1.5 angle=0.52 color=GRAY]]

[30°]{at=left:(5.65,2.6) color=GRAY}

[[arrow: #a -> #b, bend=30 label="bend=30"]]
:::
```

The gray lines and the small arc only measure the angle: the arrow alone is the bent one.

`loop=above` draws an arrow from an element back to itself, on the side named: `above`, `below`,
`left` or `right`.

```zoomdown caption="Two arrows between A and B, each bent to its own left, and a loop on A."
::: slide {#bends width=16 height=4.4}
[[circle: #a y=2.2 radius=0.6 label="A"]]
[[circle: #b right-of=#a buff=5 radius=0.6 label="B"]]
[[arrow: #a -> #b, bend=30]]
[[arrow: #b -> #a, bend=30]]
[[arrow: #a -> #a, loop=above]]
:::
```

The two arrows between A and B each bend to their own left, so they do not cover each other.
`looseness` makes a bend or a loop reach further (above 1) or less far (below 1).

### Wavy arrows, and arrows through chosen points

`wavy=3` draws three waves along the arrow, and `amplitude` sets how far they reach from the
straight way (0.1 units by default). `via` makes the arrow pass through points: each `+(x,y)` is measured from
the start of the arrow, so the curve moves with its elements, and a plain `(x,y)` is a point of the
slide.

```zoomdown
::: slide {#waves width=16 height=3.5}
[[arrow: (1,2) -> (7,2), wavy=3 amplitude=0.25]]
[[dot: #s at=center:(9,3)]]
[[dot: #t at=center:(15,3)]]
[[arrow: #s -> #t, via="+(3,-2)"]]
:::
```

The second arrow passes through the point 3 units right of `#s` and 2 units above it: y grows
downward, so -2 goes up.

## Let a line pass over another

Where two lines cross, a small gap in one of them shows which one passes over. `halo-bridge=true`
on an arrow or a line cuts such a gap in the arrows and lines written before it, wherever it
crosses them.

```zoomdown
::: slide {#bridges width=16 height=4}
[[line: (1,2) -> (7,2)]]
[[line: (4,0.5) -> (4,3.5)]]
[[line: (9,2) -> (15,2)]]
[[line: (12,0.5) -> (12,3.5), halo-bridge=true]]
:::
```

On the left, the two lines simply cross. On the right, the vertical line passes over the
horizontal one. The gap is painted in the color of the slide's background; `halo-bridge=YELLOW`
paints it yellow instead, for lines that cross on a yellow shape.

## The same look for every arrow

A style named `arrow` applies to every arrow, `line` to every line, and `connection` to both:

```markdown
::: styles
arrow: tip=open color=GRAY
:::
```

All the attributes of arrows and lines, with their defaults, are in the markup manual:
[`[[arrow]]` and `[[line]]`](manual-markup.html#arrow-and-line).
