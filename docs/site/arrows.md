---
title: Arrows and lines
description: Connect elements or points with lines and arrows. Add labels, dashes, bends, loops and bridges at crossings.
---

<a class="try" href="tour.html#slide=shapes">Open in the tour ↗</a>

Name two elements and ZoomDown draws an arrow between their edges. Move either element and the
arrow follows. A line has no arrowhead. You can also use slide coordinates `(x,y)` at either end.

```zoomdown caption="An arrow from circle A to circle B, and a line between two points of the slide."
::: slide {#first-arrow width=16 height=3}
[[circle: #a radius=0.7 label="A"]]
[[circle: #b right-of=#a buff=6 radius=0.7 label="B"]]
[[arrow: #a -> #b]]
[[line: (11,0.5) -> (15,2.5)]]
:::
```

Use `[[arrow: #a -> #b]]` to draw an arrow from `a` to `b`. The tip stops just short of the second
circle. To connect two fixed points, use `[[line: (11,0.5) -> (15,2.5)]]`. This line stays put when
other elements move.

If a name is missing or misspelled, the deck won’t build. The preview points to the line that needs
fixing. See [Errors](manual-markup.html#errors).

## Draw an arrow or a line between two elements

Use the same syntax for arrows and lines.

```markdown
[[arrow: start -> end, attributes]]
```

Each endpoint can be an element ID such as `#a` or a point such as `(2,1)`. Separate the endpoints
with `->`, even for a line. Add a comma before any attributes or ID, as in `[[arrow: #a -> #b,
#link color=BLUE]]`. Shapes omit that comma, as in `[[circle: #c radius=1]]`.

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

The default `stroke-width` is 4 for arrows and 2 for lines. Here the blue arrow is twice its usual
thickness. The gray line has its usual width. Both use the text color unless you set `color`.

ZoomDown draws connections after positioning the other elements. An arrow can therefore refer to
elements later in the file. You can’t position an element relative to an arrow with `below=#arrow`.

## Where an arrow starts and ends

By default, an arrow follows the line between the centers of the elements. It meets the outline of
a circle, dot or ellipse, or the bounding box of any other element. You can also choose either
endpoint yourself.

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

A line reaches both endpoints. An arrow leaves a gap of 0.08 units at each end. Use `buff` for both
gaps or `buff-start` and `buff-end` for individual gaps. For example, `buff-end=0` makes the tip
touch its target. With `buff=0.3` both gaps grow.

## Put a label on an arrow

Use `label` to place text above the midpoint of a line or arrow. Labels stay upright by default.
Set `slanted=true` to align the text with the arrow.

```zoomdown
::: slide {#arrow-labels width=16 height=3.5}
[Client]{#client}

[Server]{#server right-of=#client buff=4}

[[arrow: #client -> #server, label="request"]]
[[arrow: (10,3) -> (15,0.8), label="along the arrow" slanted=true]]
:::
```

Labels support emphasis and formulas, as in `label="$m_1$"`. You can also adjust their position and
appearance.

- `label-side=below` puts the label on the opposite side.
- `label-pos` ranges from 0 at the start to 1 at the end. Use `label-pos=0.25` for a quarter of the
  way along the arrow.
- `label-color` and `font-size` set the text color and size.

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

A dashed arrow keeps a solid tip. Its size increases with `stroke-width`. Use `tip-length` and
`tip-width` to specify dimensions directly.

## Curved arrows

Lines and arrows are straight by default. Choose one of four curve types for each connection.

### Bend an arrow, or loop back to the same element

Imagine facing the destination from the start of the arrow. A positive `bend` curves left and a
negative one curves right. With `bend=30`, the arrow leaves at 30 degrees to the straight path and
arrives at the same angle from the opposite side.

Measure `bend` in **degrees**. Arc angles and rotations use radians. A 30-degree bend is one
twelfth of a turn, about 0.52 radians.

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

The gray lines and small arc mark the angle of the curved arrow.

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

Each arrow bends to its own left, keeping the two paths apart. Increase `looseness` above 1 to
widen a bend or loop, or set it below 1 to tighten it.

### Wavy arrows, and arrows through chosen points

Use `wavy=true` for a wavy arrow. Its waves keep their length, so a longer arrow has more waves.
The `wavelength` sets the length of each wave (default 0.5 units), and the `amplitude` sets its
distance from the straight path (default 0.1 units). If you set only one of them, the other
changes with it, so the waves keep their shape. Use `wavy=3` instead for exactly three waves, which
grow longer on a longer arrow. To choose points along a curve, use `via`. A point written `+(x,y)` moves with the start of
the arrow. A point written `(x,y)` stays fixed on the slide.

```zoomdown
::: slide {#waves width=16 height=3.5}
[[arrow: (1,2) -> (7,2), wavy=true, amplitude=0.25]]
[[dot: #s at=center:(9,3)]]
[[dot: #t at=center:(15,3)]]
[[arrow: #s -> #t, via="+(3,-2)"]]
:::
```

The second arrow passes through the point 3 units right of `#s` and 2 units above it: y grows
downward, so -2 goes up.

## Let a line pass over another

To show which line passes over another, add `halo-bridge=true` to the upper line or arrow. It
creates a small gap in each earlier connection it crosses.

```zoomdown
::: slide {#bridges width=16 height=4}
[[line: (1,2) -> (7,2)]]
[[line: (4,0.5) -> (4,3.5)]]
[[line: (9,2) -> (15,2)]]
[[line: (12,0.5) -> (12,3.5), halo-bridge=true]]
:::
```

The lines on the left cross without a gap. On the right, the vertical line passes over the
horizontal one. The gap matches the slide background by default. For a crossing on a yellow shape,
use `halo-bridge=YELLOW`.

## The same look for every arrow

A style named `arrow` applies to every arrow, `line` to every line, and `connection` to both:

```markdown
::: styles
arrow: tip=open color=GRAY
:::
```

All the attributes of arrows and lines, with their defaults, are in the markup manual:
[`[[arrow]]` and `[[line]]`](manual-markup.html#arrow-and-line).
