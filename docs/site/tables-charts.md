---
title: Tables and charts
description: Tables written as rows of cells, with their lines and shading, and bar, line and pie charts drawn from rows of numbers.
---

<a class="try" href="tour.html#slide=tables">Open in the tour ↗</a>

A table is written as in Markdown, with its cells between `|` signs. A chart is drawn from rows of
numbers, written in a block like a code listing.

## Write a table

```zoomdown
::: slide {#table}
## A table

| Region | 2023 | 2024 |
| :--- | ---: | ---: |
| North | 3.2 | **5.0** |
| South | 2.1 | 3.1 |
:::
```

The first row is the header. The second row, of dashes, sets how each column is aligned: `:---`
on the left, `:---:` in the center, `---:` on the right. Then come the rows of the table. Cells
may hold bold, italic, code, colored words and formulas.

A column is as wide as its widest cell. A table too wide for the slide gets narrower columns, and
the text in its cells wraps.

## Change the lines and shading of a table

A table cannot end with braces, so its attributes go on a `::: element` block around it. Here the
table keeps only the lines between its rows and shades every second row:

```zoomdown
::: slide {#table-look}
## Lines and shading

::: element {rules=rows stripe-opacity=0.1}
| Region | 2023 | 2024 |
| :--- | ---: | ---: |
| North | 3.2 | 5.0 |
| South | 2.1 | 3.1 |
| East | 1.4 | 1.9 |
:::
:::
```

The block gives the table its other attributes too, such as a name, a `step` or a `font-size`.
These change its look:

| Attribute | What it changes |
| --- | --- |
| `rules` | which lines are drawn: `all` (the usual), `rows`, `cols`, `outer` or `none` |
| `border-color`, `stroke-width` | the color and the thickness of the lines |
| `header-color`, `header-opacity` | the shading of the header row |
| `stripe-opacity` | the shading of every second row, from 0 (none) to 1 |

The manual lists the others: the widths of the columns, the space inside the cells, lines of
different colors for rows and columns, and more.

## A bar, line or pie chart

A block that starts with ```` ```chart ```` holds the numbers of a chart, one row per line, the
values separated by commas:

````zoomdown
::: slide {#chart}
## Visits per month

```chart
Month, Visits, Signups
Jan, 12, 3
Feb, 18, 5
Mar, 15, 4
```
:::
````

The first row names the series, here `Visits` and `Signups`; its first cell is not used. Each
other row is a category, here a month, followed by one value per series. Lines that start with `#`
are comments.

Charts are bar charts unless `type` says otherwise: `type=line` draws lines, and `type=pie` draws
the first series as the slices of a pie. Here is the same data as lines, with the values shown:

````zoomdown
::: slide {#line-chart}
## The same data as lines

```chart {type=line values=true}
Month, Visits, Signups
Jan, 12, 3
Feb, 18, 5
Mar, 15, 4
```
:::
````

The attributes go on the opening line, after `chart`. These are the most useful:

| Attribute | What it changes |
| --- | --- |
| `type` | `bar` (the usual), `line` or `pie` |
| `width`, `height` | the size of the plot, 6 by 3.5 units unless they say otherwise; the labels and the legend take room around it |
| `colors` | the colors of the series, in order: `colors="RED TEAL"` |
| `values` | `true` writes each value on its bar or point |
| `src` | a file with the rows, `src=data.csv`, instead of the rows in the block |

The rows can come from a CSV file (values separated by commas, semicolons or tabs) or from a JSON
file, named by `src` and found next to the deck file. The block is then left empty. The manual
lists the other attributes, such as the range of the value axis and the legend.

All the options: [Tables](manual-markup.html#tables), [::: element](manual-markup.html#element)
and [Charts](manual-markup.html#charts) in the markup manual.
