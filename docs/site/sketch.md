---
title: Hand-drawn style
description: Give diagrams, tables and charts a hand-drawn look. Adjust the outlines and hatching, and add handwritten labels.
---

<a class="try" href="tour.html#slide=sketch">Open in the tour ↗</a>

Add `sketch=true` to give a shape an uneven outline and a hatched fill, like a sketch on a
whiteboard.

```zoomdown caption="A rectangle and a circle drawn exactly, each followed by the same shape drawn by hand."
::: slide {#crisp-and-sketched width=16 height=3.3}
::: grid {columns=4 justify=center align=center}
[[rectangle: width=2.6 height=1.6 color=BLUE fill-opacity=0.4]]
[[rectangle: width=2.6 height=1.6 color=BLUE fill-opacity=0.4 sketch=true]]
[[circle: radius=1 color=GREEN_E fill-opacity=0.4]]
[[circle: radius=1 color=GREEN_E fill-opacity=0.4 sketch=true]]
:::
:::
```

Compare the clean outlines on the first rectangle and circle with the sketched outlines on the
second pair. Both versions use the same positions, connections and enclosures.

## What can be drawn by hand

ZoomDown uses [Rough.js](https://roughjs.com/) to sketch shapes, icons, arrows, lines, braces,
boxes, blobs, tables and charts. The setting affects lines and fills. Labels, table text and chart
numbers keep their usual fonts.

````zoomdown caption="The same chart twice: drawn exactly on the left, by hand on the right. The numbers and the months are the same text in both."
::: slide {#sketched-chart width=16 height=4.4}
::: grid {columns=2 justify=center align=center}
```chart {width=5 height=2.4}
Month, Visits
Jan, 12
Feb, 18
Mar, 15
```

```chart {width=5 height=2.4 sketch=true}
Month, Visits
Jan, 12
Feb, 18
Mar, 15
```
:::
:::
````

Add `sketch=true` to the opening line of a chart or the [`::: element` block around a
table](tables-charts.html#change-the-lines-and-shading-of-a-table). This gives cell borders a
hand-drawn look. Bars, pie slices and table shading keep a solid fill unless you set `fill-style`.

## Hatched and solid fills

Use `fill-opacity` to fill a shape. The default pattern is hatching. Other `fill-style` options
include `solid`, `cross-hatch`, `zigzag`, `dots`, `dashed` and `zigzag-line`.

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

Set `roughness` to control how irregular the lines look. Try 0 for nearly straight lines, 1 for the
default or 2 for a rougher sketch. Use `bowing` to control how much straight lines curve (default
1).

```zoomdown
::: slide {#roughness width=16 height=3.3}
::: grid {columns=3 justify=center align=center}
[[rectangle: width=3 height=1.4 sketch=true roughness=0.3 sublabel="roughness=0.3"]]
[[rectangle: width=3 height=1.4 sketch=true sublabel="roughness=1"]]
[[rectangle: width=3 height=1.4 sketch=true roughness=2.5 sublabel="roughness=2.5"]]
:::
:::
```

Each sketch stays the same when you reopen the deck. Its pattern depends on the element’s name and
source line, so adding lines above it can change the drawing. To keep it fixed, set `seed=7` or use
any other integer.

## Handwritten text

ZoomDown includes the handwriting font Zeyada. Use `font=Zeyada` for paragraphs, headings and
labels on shapes, arrows or braces. Increase `font-size` to keep the handwriting easy to read.

```zoomdown
::: slide {#handwriting width=16 height=3}
[[rectangle: width=6 height=1.6 sketch=true label="a note on the side" font=Zeyada font-size=44]]
:::
```

## A whole deck by hand

Use styles to sketch all elements of a given type. Five styles cover every type that supports
sketching.

| Style | Reaches |
| --- | --- |
| `shape` | every shape and every icon |
| `connection` | every arrow and line |
| `attachment` | every brace, box and blob |
| `table` | every table |
| `chart` | every chart |

Put these styles at the top of the deck to sketch all supported elements.

```markdown
::: styles
shape: sketch=true
connection: sketch=true
attachment: sketch=true
table: sketch=true
chart: sketch=true
:::
```

Use `sketch=false` on individual elements to keep clean outlines. This deck uses only the first two
styles.

```zoomdown caption="A database, a box and a circle joined by arrows, all drawn by hand except the circle, which opts out."
::: styles
shape: sketch=true
connection: sketch=true
:::

::: slide {#whole-deck width=16 height=3}
[[icon: database #db size=1.4]]
[[rectangle: #app right-of=#db buff=4 width=3 height=1.4 label="app"]]
[[circle: #log right-of=#app buff=3 radius=0.7 label="log" sketch=false]]
[[arrow: #app -> #db, label="reads"]]
[[arrow: #app -> #log, label="writes"]]
:::
```

The icon, rectangle and arrows are sketched. The circle named `log` keeps its smooth outline.

Sketched shapes don’t support gradients. See [Hand-drawn
rendering](manual-markup.html#hand-drawn-rendering-sketch) for all options.
