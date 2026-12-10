---
title: Shapes
description: Rectangles, circles, ellipses, dots, polygons, broken lines and arcs on a slide; their sizes, outline and fill colors, gradients, and text written in or beside them.
---

<a class="try" href="tour.html#slide=shapes">Open in the tour ↗</a>

A shape is a simple figure on a slide: a rectangle, a circle, a dot, a triangle. Shapes are the
building blocks of diagrams. Each shape is a directive: a line in double brackets, like
`[[include: …]]`. Its size and its colors are attributes.

```zoomdown caption="A rectangle, a circle and an ellipse, side by side in a grid."
::: slide {#three-shapes width=16 height=3.3}
::: grid {columns=3 justify=center align=center}
[[rectangle: width=3 height=2]]
[[circle: radius=1]]
[[ellipse: width=3 height=1.4]]
:::
:::
```

A rectangle needs its `width` and `height`, a circle its `radius`, and an ellipse its `width` and
`height` too. Sizes are in units, like everything else on a slide. Here a grid puts the three
shapes side by side, each in the middle of its column.

## The kinds of shapes

| Directive | Draws | Needs |
| --- | --- | --- |
| `[[rectangle: …]]` | a rectangle | `width`, `height` |
| `[[circle: …]]` | a circle | `radius` |
| `[[ellipse: …]]` | an ellipse | `width`, `height` |
| `[[dot: …]]` | a small filled circle, to mark a point | nothing |
| `[[polygon: …]]` | a closed figure through points, such as a triangle | `points` |
| `[[polyline: …]]` | a broken line through points | `points` |
| `[[arc: …]]` | a piece of a circle; unlike the other shapes, its `x` and `y` are the center of the circle, and its `angle` is how much of the circle it covers, not a turn (see [Arcs](#arcs)) | `radius`, `angle` |

Like any element, a shape needs a name (`#name`) only when something else refers to it.

## Rounded corners and dots

`corner-radius` rounds the corners of a rectangle. A dot needs no size: it is a small filled
circle, and `radius` makes it larger.

```zoomdown
::: slide {#corners-dots width=16 height=2.8}
::: grid {columns=4 justify=center align=center}
[[rectangle: width=2.5 height=1.5]]
[[rectangle: width=2.5 height=1.5 corner-radius=0.4]]
[[dot: color=RED]]
[[dot: radius=0.2 color=RED]]
:::
:::
```

The second rectangle has rounded corners, and the second dot is larger than the first.

## Where a shape goes

Shapes are placed like any other element. Without a position, a shape follows the elements
before it, as a paragraph does. With `x` and `y`, the top-left corner of the box around it goes
to that point; an arc is the one exception, seen below. In a diagram the center is often handier:
`at=center:(4,2)` puts the shape's center at (4, 2). `angle` turns a shape, as it turns any
element, except an arc.

```zoomdown
::: slide {#place-shapes width=16 height=4}
[[circle: #sun at=center:(4,2) radius=1]]
[[rectangle: right-of=#sun buff=3 width=3 height=2]]
:::
```

The circle is centered at (4, 2). The rectangle stands 3 units to its right, at the same height,
as `right-of` places any element.

## Polygons and broken lines

A polygon joins points in order and closes the figure. A polyline joins them without closing it.
The points are written in quotes, each one `(x,y)` in the coordinates of the slide.

```zoomdown
::: slide {#points width=16 height=4}
[[polygon: points="(2,3) (4,1) (6,3)"]]
[[polyline: points="(9,3) (11,1) (13,3) (15,1)"]]
:::
```

These two shapes stand where their points are. A position (`at=`, `right-of=`, …) moves the whole
figure there instead, keeping its form.

## Arcs

An arc is a piece of a circle, and it breaks two rules of the other shapes:

- Its `x` and `y` are the center of that circle, not a corner of the box around the arc. The
  point of `at=(x,y)` and the anchor `center` are the center of the circle too.
- Its `angle` is how much of the circle the arc covers, not a turn.

`radius` is the size of the circle. `angle` and `start-angle` are in radians, as for turning an
element: 3.14 is half a circle and 1.57 a quarter. The arc starts on the right of the circle and
goes counterclockwise. `start-angle` makes it start elsewhere, and a negative `angle` goes
clockwise.

```zoomdown caption="Two arcs: gray dots mark the centers of their circles, green dots where they start, red dots where they end."
::: slide {#arcs width=16 height=4.4}
[[arc: x=5 y=3 radius=2 angle=3.14]]
[[dot: at=center:(5,3) color=GRAY sublabel="center"]]
[[dot: at=center:(7,3) color=GREEN sublabel="start"]]
[[dot: at=center:(3,3) color=RED sublabel="end"]]

[[arc: x=11 y=3 radius=2 angle=1.57 start-angle=1.57]]
[[dot: at=center:(11,3) color=GRAY sublabel="center"]]
[[dot: at=center:(11,1) color=GREEN sublabel="start" sublabel-side=right]]
[[dot: at=center:(9,3) color=RED sublabel="end"]]
:::
```

The left arc is the top half of its circle: it starts on the right and ends on the left. The
right one starts at the top (`start-angle=1.57`) and covers a quarter, the top-left one. The dots
are there only to show these points: the arcs are the two lines.

## Outline and fill colors

A shape is drawn as an outline in the color of the text. These attributes change its look:

- `color` is the color of the outline;
- `stroke-width` is how thick the outline is: 2 by default, so 4 is twice as thick;
- `fill-opacity` fills the inside: 0 (the default) leaves it empty, 1 fills it fully;
- `fill-color` is the color of the fill, the outline's color unless it says otherwise.

```zoomdown
::: slide {#fills width=16 height=3.3}
::: grid {columns=3 justify=center align=center}
[[circle: radius=1 color=BLUE stroke-width=4]]
[[circle: radius=1 color=BLUE fill-opacity=0.3]]
[[circle: radius=1 color=BLUE fill-color=YELLOW fill-opacity=1]]
:::
:::
```

The first circle is an outline only, the second is filled with its own blue, lightly, and the
third with solid yellow. `opacity` makes the whole shape see-through, outline and fill.

## Fill a shape with a gradient

`fill-gradient` fills a shape with colors that blend into one another, from the first to the last.
They run from left to right, or the way `gradient-direction` says: `right`, `left`, `up` or `down`.

```zoomdown
::: slide {#gradients width=16 height=3.3}
::: grid {columns=2 justify=center align=center}
[[rectangle: width=5 height=2 fill-gradient="BLUE GREEN"]]
[[rectangle: width=5 height=2 fill-gradient="YELLOW ORANGE RED" gradient-direction=down]]
:::
:::
```

The colors may be see-through: in `#ffffff00`, the last two digits `00` make the white invisible.
A gradient from `#ffffff00` to white, over the bottom of a picture, makes the picture fade out; the
manual has the example.

## Write text in or beside a shape

A shape takes a `label`, written in its middle, and a `sublabel`, written below it. Both are
text, so they may hold emphasis and formulas.

```zoomdown caption="A circle with a letter inside and a name below; a rectangle with a formula inside and a text on its right."
::: slide {#labels width=16 height=3}
::: grid {columns=2 justify=center align=center}
[[circle: radius=0.5 label="A" sublabel="Alice"]]
[[rectangle: width=3 height=1 label="$x_1 + x_2$" sublabel="the sum" sublabel-side=right]]
:::
:::
```

`label-side` and `sublabel-side` move them: `center` (the default for a label), `above`, `below`
(the default for a sublabel), `left` or `right`. The texts take the shape's color unless
`label-color` or `sublabel-color` say otherwise, and `font-size` sets their size.

### Where the labels count

The labels belong to the shape: they move with it. Whether they count depends on how the shape
is placed:

- `x`, `y` and `at=` place the shape itself, as if it had no labels. Two labeled shapes placed
  this way close together may have their texts overlap.
- Beside another element (`right-of=`, `below=`), in the flow and in a grid, the shape takes the
  room of its labels too, so its neighbors keep clear of the texts.
- An arrow, the subject of the next page, meets the shape itself, not its labels.

```zoomdown caption="Left: two circles placed at points, their names overlap. Right: the second circle is placed with right-of, and the names keep apart."
::: slide {#label-room width=16 height=2.8}
[[circle: #a at=center:(2.5,1.2) radius=0.4 sublabel="the sender"]]
[[circle: #b at=center:(3.7,1.2) radius=0.4 sublabel="the receiver"]]

[[circle: #c at=center:(9,1.2) radius=0.4 sublabel="the sender"]]
[[circle: #d right-of=#c buff=0.4 radius=0.4 sublabel="the receiver"]]
:::
```

On the right, `right-of=#c buff=0.4` leaves 0.4 units between the two shapes with their names,
so the circles stand further apart than the 0.4 units alone.

## The same look for many shapes

Styles and classes work on shapes as on text. A style named after a kind of shape applies to every
shape of that kind, and the style `shape` to all shapes:

```zoomdown
::: styles
circle: color=BLUE fill-opacity=0.2
:::

::: slide {#shape-styles width=16 height=3.3}
::: grid {columns=3 justify=center align=center}
[[circle: radius=0.8]]
[[circle: radius=0.8]]
[[rectangle: width=2 height=1.6]]
:::
:::
```

The two circles take the blue fill of the style. The rectangle is not a circle, so it keeps the
default look.

All the attributes of every shape, with their defaults, are in the markup manual:
[Shapes](manual-markup.html#shapes).
