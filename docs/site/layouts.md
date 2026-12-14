---
title: Rows, columns and grids
description: Arrange elements in rows, columns or grids. Control how they share space and let text flow from one column to the next.
---

To arrange elements side by side, put them in a **layout** block. Start with `:::` and the layout
name, such as `::: grid`, and close with `:::`. Choose among four layouts.

| Layout | Use it for |
| --- | --- |
| `::: columns` | blocks you write one by one, each in a column of its own: two lists side by side, a text beside a picture |
| `::: stack` | elements one after another, the same distance apart, such as a picture, a text and a formula in a row |
| `::: grid` | a regular arrangement in rows and columns, such as four formulas in two rows of two |
| `::: multicol` | one sequence, such as a long list, that fills a column and goes on in the next one |

Position the layout as a whole in the flow, relative to another element or at a point. The layout
positions the elements inside it.

Close nested blocks from the inside out. Each closing line must have exactly as many colons as its
opening line. If they differ, the error message identifies both lines.

You can use three colons throughout. To make nested blocks easier to read, this guide uses four
(`::::`) for a block that contains other blocks inside a slide, and three for the rest.

## Two columns of text

```zoomdown caption="Under the heading, two columns side by side: In theory and In practice, each with a short list."
::: slide {#two-columns width=16 height=4.5}

## Theory and practice

:::: columns
::: column
**In theory**

- theory and practice agree
- the talk ends on time
:::
::: column
**In practice**

- they do not
- the questions take a while
:::
::::

:::
```

A `::: columns` block contains only `::: column` blocks, one per column. By default, columns share
the width equally and line up at the top. Inside each column, elements flow down and text wraps at
the column edge.

Here the slide opens with three colons, the columns block with four and each individual column with
three. Close each column with `:::`, the columns block with `::::` and the slide with `:::`.

### Columns of different widths

Use `width` to give columns different shares of the available space. A column with `width=2fr` gets
twice the width of a default column. On `::: columns`, set `gap` to adjust the space between
columns. The default is 0.35 units.

```zoomdown caption="Two columns 1.2 units apart: the left one 9 units wide, the right one 4.5."
::: slide {#parts width=16 height=3}

:::: columns {gap=1.2}
::: column {width=2fr}
**Two parts.** This column takes two thirds of what the gap leaves: 9 units, and its text wraps
there.
:::
::: column
**One part.** This column takes the other third: 4.5 units.
:::
::::

:::
```

ZoomDown subtracts the gaps before dividing the space. On this 16-unit slide, two margins of 0.65
leave 14.7 units. After a gap of 1.2, the columns share 13.5 units. The first gets two shares (9
units) and the second gets one (4.5 units).

You can also use units (`width=5`) or a percentage (`width=30%`). Percentages refer to the whole
block, including gaps. Here, 30% is 4.41 units. ZoomDown allocates these widths first and divides
the remaining space among the fractional columns.

## A row of elements

A **stack** spaces elements evenly. It runs down by default. Set `direction=right` to make a row.

```zoomdown caption="A picture of an orbit, a sentence and a formula in one row, 1 unit apart, centered on one line."
::: slide {#row width=16 height=3.3}

::: stack {direction=right gap=1 align=center}
![An orbit](live/orbit.png){width=2}

A planet on its orbit.

$$ T^2 \propto a^3 $$
:::

:::
```

In this row, the picture, text and formula sit 1 unit apart. The setting `align=center` aligns
their centers vertically. By default, their top edges line up.

- `direction` is `down`, `right`, `up` or `left`.
- `gap` is the distance between two elements, in units.
- `align` is `start`, `center` or `end`: the top, middle or bottom of a row; the left side, middle
  or right side of a stack going down.
- `wrap` starts a new row when the next element would go past the width of the stack.

## A grid

A **grid** fills rows from left to right. With `columns=2`, the first two elements fill the first
row, the next two fill the second and so on.

```zoomdown caption="Four derivatives in a grid of two rows and two columns."
::: slide {#derivatives width=16 height=3}

::: grid {columns=2}
$$ (x^n)' = n x^{n-1} $$

$$ (e^x)' = e^x $$

$$ (\sin x)' = \cos x $$

$$ (\ln x)' = \frac{1}{x} $$
:::

:::
```

Each row is as tall as its tallest element, so the rows stay in line.

- `columns="3 1fr 1fr"` sizes each column: 3 units for the first one, two equal parts of the rest
  for the others.
- `gap` is the space between rows and between columns.
- `span=2` on an element makes it cover two columns.
- `justify=center` centers each element in its column, and `align=center` in its row.

The grid of tiles in [Slides and child slides](slides.html) uses this layout. Each tile fills its
column.

```markdown
::: grid {columns=3}
[[include: #mining]]
[[include: #forks]]
[[include: #attacks]]
[[include: #rewards]]
:::
```

`step=1` on a layout shows everything it holds at the first click, except the elements that have
a step of their own.

## Text that flows over several columns

Use `::: multicol` for newspaper-style columns. When a column fills up, the next paragraph or list
item starts at the top of the next column.

```zoomdown caption="Six properties of a relation in three columns of two."
::: slide {#relations width=16 height=3.2}

A relation can be:

::: multicol {columns=3}
- reflexive
- symmetric
- transitive
- antisymmetric
- total
- well-founded
:::

:::
```

Here, six items fill three columns of two. Each paragraph or list item stays together. If you omit
`height`, ZoomDown balances the columns and adjusts their height to fit the content.

With `height=2`, ZoomDown starts a new column whenever the next item would extend past 2 units.
Extra columns can run off the right edge of the slide. If that happens, increase the height or the
number of columns. A single item taller than the limit gets its own column and extends below the
others.

Choose `::: columns` to assign content to columns yourself. Choose `::: multicol` to let ZoomDown
do it.

## How elements side by side share the width

Inside a column, elements with no explicit `width` can use the full column width.

In a row, ZoomDown subtracts fixed widths and gaps, then divides the remaining space equally. Here
the image keeps its width of 3 units. Each paragraph wraps at half the remaining width.

```zoomdown
::: slide {#shared-stack width=16 height=4.3}

::: stack {direction=right gap=0.6}
![An orbit](live/orbit.png){width=3}

A paragraph without a width wraps at its part of what the picture and the gaps leave.

The paragraph beside it takes the other part, as a second picture or a tile would.
:::

:::
```

A short label uses only the space it needs, leaving more room for other elements. If everything
fits, the layout stays as it is.

[Consecutive tiles](slides.html#rows-and-grids-of-tiles) share the width in the same way, up to 6
units per tile by default. A grid uses the same column widths in every row.

See [Layouts](manual-markup.html#layouts) and [Default widths](manual-markup.html#default-widths)
for details.
