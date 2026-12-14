---
title: Shapes
description: Draw and label shapes. Set their dimensions, outlines, fills and gradients.
---

<a class="try" href="tour.html#slide=shapes">Open in the tour ↗</a>

Build diagrams from rectangles, circles, dots and other shapes. Each shape starts with a directive
in double brackets. Its attributes set the size and colors.

```zoomdown caption="A rectangle, a circle and an ellipse, side by side in a grid."
::: slide {#three-shapes width=16 height=3.3}
::: grid {columns=3 justify=center align=center}
[[rectangle: width=3 height=2]]
[[circle: radius=1]]
[[ellipse: width=3 height=1.4]]
:::
:::
```

Set `width` and `height` for rectangles and ellipses, or `radius` for circles. All three use slide
units. The grid below centers each shape in its own column.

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

Use `corner-radius` to round a rectangle’s corners. A dot is a small filled circle with a default
size. Increase its `radius` to make it larger.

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

Shapes follow the flow by default. Use `x` and `y` to place the top-left corner of the shape’s
bounding box. In a diagram it’s often easier to position the center, as in `at=center:(4,2)`. Set
`angle` to rotate the shape. Arcs use different rules for position and angle, explained below.

```zoomdown
::: slide {#place-shapes width=16 height=4}
[[circle: #sun at=center:(4,2) radius=1]]
[[rectangle: right-of=#sun buff=3 width=3 height=2]]
:::
```

The circle is centered at (4, 2). The rectangle stands 3 units to its right, at the same height,
as `right-of` places any element.

## Polygons and broken lines

List the points in quotes, using `(x,y)` for each pair of slide coordinates. A polyline connects
them in order. A polygon also connects the last point to the first.

```zoomdown
::: slide {#points width=16 height=4}
[[polygon: points="(2,3) (4,1) (6,3)"]]
[[polyline: points="(9,3) (11,1) (13,3) (15,1)"]]
:::
```

The points determine the position of each drawing. Use `at=` or `right-of=` to move the whole
figure without changing its shape.

## Arcs

An arc is part of a circle. Two attributes work differently for arcs.

- `x` and `y` locate the center of the full circle. The same applies to `at=(x,y)` and the `center`
  anchor.
- `angle` controls how much of the circle to draw.

Set `radius` to size the circle. Both `angle` and `start-angle` use radians. A half circle is about
3.14 radians and a quarter circle about 1.57. By default, the arc starts at the rightmost point and
runs counterclockwise. Use `start-angle` to change the starting point or a negative `angle` to draw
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

The left arc traces the top half of a circle from right to left. The right arc starts at the top
(`start-angle=1.57`) and traces the upper-left quarter. The dots mark the endpoints.

## Outline and fill colors

By default, a shape has an outline in the text color and no fill.

- `color` sets the outline color.
- `stroke-width` sets the line thickness. Use 4 for twice the default thickness of 2.
- `fill-opacity` ranges from 0 (transparent, the default) to 1 (opaque).
- `fill-color` defaults to the outline color.

```zoomdown
::: slide {#fills width=16 height=3.3}
::: grid {columns=3 justify=center align=center}
[[circle: radius=1 color=BLUE stroke-width=4]]
[[circle: radius=1 color=BLUE fill-opacity=0.3]]
[[circle: radius=1 color=BLUE fill-color=YELLOW fill-opacity=1]]
:::
:::
```

The first circle has no fill, the second has a light blue fill and the third has a solid yellow
fill. Use `opacity` to adjust the transparency of both the outline and the fill.

## Fill a shape with a gradient

Use `fill-gradient` to blend colors from left to right. Set `gradient-direction` to `right`,
`left`, `up` or `down` to choose the direction.

```zoomdown
::: slide {#gradients width=16 height=3.3}
::: grid {columns=2 justify=center align=center}
[[rectangle: width=5 height=2 fill-gradient="BLUE GREEN"]]
[[rectangle: width=5 height=2 fill-gradient="YELLOW ORANGE RED" gradient-direction=down]]
:::
:::
```

The final two digits of `#ffffff00` make the white fully transparent. To fade the bottom of an
image to white, cover it with a gradient from `#ffffff00` to white. See the example in the manual.

## Write text in or beside a shape

Use `label` for text in the center of a shape and `sublabel` for text below it. Both support
emphasis and formulas.

```zoomdown caption="A circle with a letter inside and a name below; a rectangle with a formula inside and a text on its right."
::: slide {#labels width=16 height=3}
::: grid {columns=2 justify=center align=center}
[[circle: radius=0.5 label="A" sublabel="Alice"]]
[[rectangle: width=3 height=1 label="$x_1 + x_2$" sublabel="the sum" sublabel-side=right]]
:::
:::
```

Set `label-side` or `sublabel-side` to `center`, `above`, `below`, `left` or `right`. Labels
inherit the shape’s color. Override it with `label-color` or `sublabel-color` and adjust the size
with `font-size`.

### Where the labels count

Labels move with the shape. How you position the shape determines whether the layout makes room for
them.

- `x`, `y` and `at=` position the shape alone. Labels on nearby shapes can overlap.
- Relative placement (`right-of=`, `below=`), the flow and grids all leave room for labels.

```zoomdown caption="Left: two circles placed at points, their names overlap. Right: the second circle is placed with right-of, and the names keep apart."
::: slide {#label-room width=16 height=2.8}
[[circle: #a at=center:(2.5,1.2) radius=0.4 sublabel="the sender"]]
[[circle: #b at=center:(3.7,1.2) radius=0.4 sublabel="the receiver"]]

[[circle: #c at=center:(9,1.2) radius=0.4 sublabel="the sender"]]
[[circle: #d right-of=#c buff=0.4 radius=0.4 sublabel="the receiver"]]
:::
```

On the right, `right-of=#c buff=0.4` leaves 0.4 units between the labeled shapes. The circles
themselves are farther apart.

## The same look for many shapes

Use a style named `shape` for all shapes, or name the style after a specific shape to change only
that type.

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

Both circles inherit the blue fill. The rectangle keeps its default appearance.

All the attributes of every shape, with their defaults, are in the markup manual:
[Shapes](manual-markup.html#shapes).
