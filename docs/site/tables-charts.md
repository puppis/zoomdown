---
title: Tables and charts
description: Format Markdown tables and create bar, line and pie charts from data in your deck or a separate file.
---

<a class="try" href="tour.html#slide=tables">Open in the tour ↗</a>

Separate Markdown table cells with `|`. For a chart, put the data in a fenced block like a code
listing.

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

The first row contains the headings. Use the second row to align each column. Write `:---` for
left, `:---:` for center or `---:` for right. Add the data rows below. Cells can contain bold,
italic or colored text, code and formulas.

Each column fits its widest cell. If the table is too wide for the slide, ZoomDown narrows the
columns and wraps the text.

## Change the lines and shading of a table

To style the table, wrap it in a `::: element` block and put attributes on the opening line. This
example keeps only horizontal lines and shades alternate rows.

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

Use the same block for the table’s ID, `step` or `font-size`. The following attributes control its
appearance.

| Attribute | What it changes |
| --- | --- |
| `rules` | which lines are drawn: `all` (the usual), `rows`, `cols`, `outer` or `none` |
| `border-color`, `stroke-width` | the color and the thickness of the lines |
| `header-color`, `header-opacity` | the shading of the header row |
| `stripe-opacity` | the shading of every second row, from 0 (none) to 1 |

See the manual for column widths, cell padding and separate colors for row and column lines.

## A bar, line or pie chart

Start a fenced block with ```` ```chart ````. Enter one row per line and separate values with
commas.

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

Leave the first cell blank and use the rest of the first row to name the series, here `Visits` and
`Signups`. Each remaining row gives a category (a month) and one value per series. ZoomDown ignores
the first cell of the header and lines starting with `#`.

Set `width` and `height` to size the plot. Here, `font-size=36` enlarges the labels and legend.

The default is a bar chart. Set `type=line` to plot the same data as lines. This example labels
each point with its value.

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

Use `type=pie` to show parts of a whole. A pie chart uses only the first series. With the previous
data, it would show visits and omit signups.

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

Put attributes after `chart` on the opening line. The table lists the most common ones.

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

Export data from a spreadsheet as a CSV file. Save it in your deck folder as `data.csv`, with one
row per line and commas between values.

```text
Month,Visits,Signups
Jan,12,3
```

Point `src` to the file and leave the body of the chart block empty.

````markdown
```chart {src=data.csv}
```
````

The first row names the series. Each following row contains a category and its values. Semicolons
and tabs also work as separators. If ZoomDown misinterprets a numeric first row, use `header=true`
or `header=false` to indicate whether it contains names. For supported JSON formats, see `src` and
`header` under [Charts](manual-markup.html#charts).

Watch for two common problems in data files.

- **Missing values.** Each row needs a number for every series. For `Feb,,5`, ZoomDown reports the
  row and `value 1 is not a number`. Supply a value or omit the row.
- **Commas in labels.** Quotes don’t protect commas, so `"North, East",3` splits the label. Use
  semicolons or tabs as separators. In `North, East;3` the whole label is `North, East`.

All the options: [Tables](manual-markup.html#tables), [::: element](manual-markup.html#element)
and [Charts](manual-markup.html#charts) in the markup manual.
