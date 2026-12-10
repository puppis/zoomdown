---
title: Tables and charts
description: Tables written as rows of cells, with their lines and shading, and bar, line and pie charts drawn from rows of numbers.
---

<a class="try" href="tour.html#slide=tables">Open in the tour ↗</a>

A table is written as in Markdown, with its cells between `|` signs. A chart is drawn from rows of
numbers, written in a block like a code listing.

## Write a table

```zoomdown caption="A table of two regions and two years, with a header row and numbers on the right"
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

````zoomdown caption="A bar chart of visits and signups for three months, with a legend for the two series"
::: slide {#chart}
## Visits and signups per month

```chart {width=13 height=5 font-size=36}
Month, Visits, Signups
Jan, 12, 3
Feb, 18, 5
Mar, 15, 4
```
:::
````

The first row names the series, here `Visits` and `Signups`; its first cell is not used. Each
other row is a category, here a month, followed by one value per series. Lines that start with `#`
are comments. `width` and `height` set the size of the plot, and `font-size=36` makes its labels
and legend larger than usual.

Charts are bar charts unless `type` says otherwise. `type=line` draws lines. Here is the same
data as lines, with the values shown:

````zoomdown caption="The same data as two lines, with each value written next to its point"
::: slide {#line-chart}
## Visits and signups as lines

```chart {type=line values=true width=13 height=5 font-size=36}
Month, Visits, Signups
Jan, 12, 3
Feb, 18, 5
Mar, 15, 4
```
:::
````

`type=pie` draws a single series, the first, as the slices of a pie. With the data above, a pie
would show the visits and silently leave out Signups. A pie suits the parts of a whole:

````zoomdown caption="A pie of three slices, search 55 %, links 30 % and direct 15 %"
::: slide {#pie-chart}
## Where the visitors come from

```chart {type=pie width=8 height=5}
Source, Visitors
Search, 55
Links, 30
Direct, 15
```
:::
````

The attributes go on the opening line, after `chart`. These are the most useful:

| Attribute | What it changes |
| --- | --- |
| `type` | `bar` (the usual), `line` or `pie` |
| `width`, `height` | the size of the plot, 6 by 3.5 units unless they say otherwise; the labels and the legend take room around it |
| `font-size` | larger or smaller labels and legend: 28 is the usual size, as for text |
| `colors` | the colors of the series, in order: `colors="RED TEAL"` |
| `values` | `true` writes each value on its bar or point |
| `src` | a file with the rows, `src=data.csv`, instead of the rows in the block |

The manual lists the other attributes, such as the range of the value axis and the legend.

## Data from a spreadsheet

A spreadsheet program saves a table as a CSV file: one row per line, the values separated by
commas. Save it next to the deck file, for instance as `data.csv`:

```text
Month,Visits,Signups
Jan,12,3
```

Then name the file with `src`, and leave the chart block empty:

````markdown
```chart {src=data.csv}
```
````

The file is read as the rows of a block are: the first row names the series, and each other row
is a category and its values. Values may also be separated by semicolons or tabs. `header=true` or
`header=false` says whether the first row names the series, when a row of numbers there would be
read the wrong way. A JSON file works too, in the shapes the manual lists under
[Charts](manual-markup.html#charts), in the rows `src` and `header` of its table.

Two things a row cannot hold:

- **A missing value.** Every row needs a number for every series. `Feb,,5` is an error that names
  the row and says `value 1 is not a number`. Write 0, or leave the row out.
- **A comma inside a label.** Quotes are not understood, so `"North, East",3` is split at its
  comma. Separate the values of such a file with semicolons or tabs instead: in the line
  `North, East;3`, the label is `North, East`.

All the options: [Tables](manual-markup.html#tables), [::: element](manual-markup.html#element)
and [Charts](manual-markup.html#charts) in the markup manual.
