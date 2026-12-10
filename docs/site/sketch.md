---
title: Hand-drawn style
description: Draw shapes, icons, arrows, braces, boxes, blobs, tables and charts as if by hand, with hatched or solid fills, more or less rough, and with handwritten text.
---

<a class="try" href="tour.html#slide=sketch">Open in the tour ↗</a>

A diagram drawn by hand looks informal, like a sketch on a whiteboard. In ZoomDown any shape can be
drawn that way: `sketch=true` gives it a slightly wobbly outline, and fills it with hatching
instead of a flat color.

```zoomdown
::: slide {#crisp-and-sketched width=16 height=3.3}
::: grid {columns=4 justify=center align=center}
[[rectangle: width=2.6 height=1.6 color=BLUE fill-opacity=0.4]]
[[rectangle: width=2.6 height=1.6 color=BLUE fill-opacity=0.4 sketch=true]]
[[circle: radius=1 color=GREEN_E fill-opacity=0.4]]
[[circle: radius=1 color=GREEN_E fill-opacity=0.4 sketch=true]]
:::
:::
```

The first rectangle and the first circle are drawn exactly, the second ones by hand. Everything
else stays the same: a hand-drawn shape is placed, joined by arrows and enclosed exactly like the
exact one.

## What can be drawn by hand

`sketch=true` works on shapes, icons, arrows and lines, braces, boxes and blobs, and on tables and
charts too. The drawing is made by the [Rough.js](https://roughjs.com/) library.

```zoomdown
::: slide {#sketched-parts width=16 height=3}
[[icon: database #db size=1.4 sketch=true]]
[[rectangle: #app right-of=#db buff=6 width=3 height=1.4 label="app" sketch=true]]
[[arrow: #app -> #db, sketch=true]]
:::
```

## Hatched and solid fills

A hand-drawn shape is filled when it has a `fill-opacity`, as an exact one is. The fill is made of
hatching lines, unless `fill-style` asks for another pattern: `solid`, `cross-hatch`, `zigzag`,
`dots`, `dashed` or `zigzag-line`.

```zoomdown
::: styles
circle: radius=0.8 color=ORANGE fill-opacity=0.6 sketch=true
:::

::: slide {#fill-styles width=16 height=3.3}
::: grid {columns=4 justify=center align=center}
[[circle: sublabel="hachure"]]
[[circle: fill-style=cross-hatch sublabel="cross-hatch"]]
[[circle: fill-style=dots sublabel="dots"]]
[[circle: fill-style=solid sublabel="solid"]]
:::
:::
```

A dot is filled solid unless it says otherwise. `hachure-angle` turns the hatching lines,
`hachure-gap` spaces them, and `fill-weight` makes them thicker.

## More or less rough

`roughness` sets how much the lines wobble: 1 by default, 0 almost exact, 2 and more visibly
careless. `bowing` sets how much straight lines bend (1 by default).

```zoomdown
::: slide {#roughness width=16 height=3.3}
::: grid {columns=3 justify=center align=center}
[[rectangle: width=3 height=1.4 sketch=true roughness=0.3 sublabel="roughness=0.3"]]
[[rectangle: width=3 height=1.4 sketch=true sublabel="roughness=1"]]
[[rectangle: width=3 height=1.4 sketch=true roughness=2.5 sublabel="roughness=2.5"]]
:::
:::
```

A hand-drawn shape looks the same every time the deck opens. Its wobble depends on its name and on
the line where it is written, so it changes when lines are added above it. `seed=7`, or any other
whole number, keeps one drawing whatever happens around it.

## Handwritten text

ZoomDown comes with a handwriting font, Zeyada. `font=Zeyada` sets it on a paragraph, a heading,
or the label of a shape, an arrow or a brace. Handwriting looks small, so give it a larger
`font-size`:

```zoomdown
::: slide {#handwriting width=16 height=3}
[[rectangle: width=6 height=1.6 sketch=true label="a note on the side" font=Zeyada font-size=44]]
:::
```

## A whole deck by hand

A style turns every element of a kind into a sketch at once. The style `shape` reaches every shape
and icon, `connection` every arrow and line, and `attachment` every brace, box and blob. One
element can still opt out with `sketch=false`.

```zoomdown
::: styles
shape: sketch=true
connection: sketch=true
:::

::: slide {#whole-deck width=16 height=3}
[[circle: #a radius=0.7 label="A"]]
[[circle: #b right-of=#a buff=6 radius=0.7 label="B" sketch=false]]
[[arrow: #a -> #b, label="by hand"]]
:::
```

The circle B is exact, and the rest of the slide is drawn by hand. The styles `table` and `chart`
do the same for tables and charts.

A hand-drawn shape takes no gradient. All the attributes of the hand-drawn style are in the markup
manual: [Hand-drawn rendering](manual-markup.html#hand-drawn-rendering-sketch).
