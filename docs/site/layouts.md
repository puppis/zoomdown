---
title: Rows, columns and grids
description: Put elements side by side: two columns of text, a row of elements, a grid, text that flows over several columns, and how elements side by side share the width.
---

Elements follow one another from the top, one under the other. To put some of them side by side,
write them inside a **layout**: a block that opens with `:::` and the kind of layout, such as
`::: grid`, and closes with `:::`, as a slide does. The layout gives a place to each element it
holds: in columns, in a row or in a grid. There are four layouts, one for each need:

| Layout | Use it for |
| --- | --- |
| `::: columns` | blocks you write one by one, each in a column of its own: two lists side by side, a text beside a picture |
| `::: stack` | elements one after another, the same distance apart, such as a picture, a text and a formula in a row |
| `::: grid` | a regular arrangement in rows and columns, such as four formulas in two rows of two |
| `::: multicol` | one sequence, such as a long list, that fills a column and goes on in the next one |

A layout is placed like any element: in the flow, next to another element, or at a point. The
elements inside take no place of their own, since the layout places them.

A layout is a block inside the block of its slide, and `::: columns` holds blocks too, one for
each column. Every block closes with a line of exactly as many colons as the line that opened it,
and the innermost block closes first. Three colons always work, but then all the closing lines
look the same. So this guide follows one rule: inside a slide, a block that holds other blocks
opens and closes with four colons, `::::`, and every other block with three. A closing line with
the wrong number of colons is an error, and the message names the two lines.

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

`::: columns` holds one `::: column` for each column, and nothing else. Each column works like a
small slide: its elements follow one another from its top, and its text wraps at its width. The
columns share the width equally, and their tops are in line.

The slide opens with three colons, the block of columns with four, since it holds the columns,
and each column with three. They close in the opposite order: each column with `:::`, then the
columns with `::::`, then the slide with `:::`.

### Columns of different widths

`width` on a column sets its share of the width. `::: column {width=2fr}` takes two parts where a
column without a width takes one. `gap` on `::: columns` sets the space between two columns: 0.35
units unless it says otherwise.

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

The parts share what is left once the gaps are taken. Here the block of columns is as wide as the
flow, 14.7 units (16 less two margins of 0.65). The gap of 1.2 comes off, and the 13.5 units left
make three parts of 4.5: two for the first column, one for the second.

A width can also be in units (`width=5`) or a percentage (`width=30%`). A percentage is of the whole
width of the block of columns, gaps included: here, `width=30%` would be 4.41 units. Columns in
units or percentages take their width first, and the parts share the rest.

## A row of elements

A **stack** puts the elements it holds one after another, the same distance apart. With
`direction=right` they make a row. Without it, a stack goes down.

```zoomdown caption="A picture of an orbit, a sentence and a formula in one row, 1 unit apart, centered on one line."
::: slide {#row width=16 height=3.3}

::: stack {direction=right gap=1 align=center}
![An orbit](live/orbit.png){width=2}

A planet on its orbit.

$$ T^2 \propto a^3 $$
:::

:::
```

A picture, a text and a formula stand in a row, 1 unit apart. `align=center` centers them across
the row. Without it, their tops are in line.

- `direction` is `down`, `right`, `up` or `left`.
- `gap` is the distance between two elements, in units.
- `align` is `start`, `center` or `end`: the top, middle or bottom of a row; the left side, middle
  or right side of a stack going down.
- `wrap` starts a new row when the next element would go past the width of the stack.

## A grid

A **grid** puts the elements it holds in rows and columns. `columns=2` makes two columns: the
first two elements fill the first row, from left to right, the next two the second row, and so on.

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

The grid of tiles from Slides and child slides works this way. Each tile is as wide as its
column:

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

A **multicol** pours its content into columns, as a newspaper does: when one column is full, the
text goes on at the top of the next one. You do not choose where each column ends.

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

The six items fill three columns of two. A paragraph or a list item is never split between two
columns. Without a `height`, the columns come out as even as they can, as tall as they need.

With `height=2`, each column is at most 2 units tall, and what does not fit goes on in the next
one. When the columns are full, more columns are added on the right, past the width of the
multicol and maybe past the edge of the slide: give a larger height, or more columns. An item
taller than the height gets a column of its own and reaches below the others.

With `::: columns` you decide what goes in each column. With `::: multicol` ZoomDown decides.

## How elements side by side share the width

An element without a `width` takes the width it is given, as the previous page said. In a column,
that is the width of the column.

In a row, elements share the width. What gives a width keeps it, the gaps between them come off,
and the others take equal parts of the rest. In this row, the picture keeps its 3 units and the
two paragraphs wrap at half of what remains each:

```zoomdown
::: slide {#shared-stack width=16 height=4.3}

::: stack {direction=right gap=0.6}
![An orbit](live/orbit.png){width=3}

A paragraph without a width wraps at its part of what the picture and the gaps leave.

The paragraph beside it takes the other part, as a second picture or a tile would.
:::

:::
```

A short text that needs less than its part keeps its own width, and leaves the rest to the
others. When everything fits, nothing changes.

Tiles written one after another, as in [Rows and grids of tiles](slides.html#rows-and-grids-of-tiles),
share the width of the slide in the same way, none wider than the 6 units of a tile alone. A grid
shares its width by its columns instead, the same way in every row.

The markup manual has every option of the layouts, and the rules for every kind of element:
[Layouts](manual-markup.html#layouts) and [Default widths](manual-markup.html#default-widths).
