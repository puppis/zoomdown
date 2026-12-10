---
title: Text and lists
description: Paragraphs and headings, bold and colored words, the size and color of a text, lists, line breaks, links, fonts and text lined up in columns.
---

<a class="try" href="tour.html#slide=prose">Open in the tour ↗</a>

Text on a slide is written as in Markdown: paragraphs, headings, lists, **bold** and *italic*.
This page shows what each looks like on a slide, and how to change the color and the size of a
text.

## Paragraphs and headings

A paragraph is one or more lines of text, and a blank line ends it. A line that starts with `#`
is a heading: `#` gives the largest, `##` a smaller one, and so on down to `######`.

A heading formats text inside the current slide: it is larger than a paragraph, and the first
heading of a slide also names the slide in the outline. A heading never starts a new slide, as it
does in some Markdown slide tools: only `::: slide` does that, as `\begin{frame}` does in Beamer.

```zoomdown caption="One slide with three headings of decreasing size and a paragraph"
::: slide {#headings}
# A heading of level 1

## A heading of level 2

### A heading of level 3

A paragraph is plain text. It wraps at the right margin of the slide, however long its line is in the file.
:::
```

Each paragraph and each heading is one **element** of the slide. Elements follow one another from
the top of the slide, in the order they are written. Placing elements, later in this guide, shows
how to put an element elsewhere.

## Bold, italic and code

Inside a paragraph, `**bold**`, `*italic*` and `` `code` `` work as in Markdown, and `~~text~~`
strikes text through:

```zoomdown
::: slide {#emphasis}
## Bold, italic and code

Some words in **bold**, some in *italic*, some in ***both***.

A name from a program, `visit(slide)`, in the code face.

A ~~mistake~~ struck through.
:::
```

## Change the color and size of a text

Braces at the end of a paragraph hold its **attributes**: settings for that element alone, each
written `name=value` and separated by spaces. You met `step=1` in
[Your first deck](first-deck.html). `color` changes the color of the text, and `font-size` its
size:

```zoomdown
::: slide {#attributes}
## Attributes

An ordinary paragraph.

A paragraph in red. {color=RED}

A smaller paragraph in gray. {font-size=20 color=GRAY}
:::
```

Sizes are in points, as in a word processor. Text is 28 points unless it says otherwise, and a
level-1 heading 42. A color is one of these:

- a name of the built-in palette: `RED`, `BLUE`, `TEAL`, `GREEN`, `YELLOW`, `GOLD`, `ORANGE`,
  `PURPLE`, `GRAY` and more, each with shades from `_A`, the lightest, to `_E`, the darkest
  (`BLUE_A`, `BLUE_E`);
- a color name of web pages, such as `crimson` or `steelblue`;
- a hex value such as `#1e7d32`.

The attributes can also follow the paragraph written in square brackets:
`[A paragraph in red.]{color=RED}` is the same as `A paragraph in red. {color=RED}`.

## Give an element a name

`#` and a name among the attributes names the element, as `::: slide {#name}` names a slide:

```markdown
The main result. {#result color=BLUE}
```

Other parts of the slide use the name to refer to the element. Later pages place a text below
another one, draw an arrow to it or show it at a click, all by its name. Names follow the rules of
slide names, and no two elements of a slide share one. An element that nothing refers to needs
no name.

The name of an element or of a slide is also called its **id**. Later pages write `#id` where any
such name can go.

## Colored and underlined words

Square brackets followed by braces, inside a paragraph, color only the words between the
brackets. Compare a whole paragraph in color with a few words in color:

```zoomdown
::: slide {#colored-words}
## Colored words

The whole paragraph is teal. {color=TEAL}

Only [these words]{color=TEAL} are teal, and [these]{color=ORANGE} are orange.
:::
```

`[a word]{underline=true}` underlines a word without making it a link. Words in brackets take
`color` and `underline` only: any other attribute belongs to the whole paragraph, at its end.

## Subscripts and superscripts

A subscript goes between single tildes and a superscript between carets: `H~2~O`, `CO~2~`, the
`1^st^` round. A variable with an index, such as `$x_i$`, is better written as a formula, the
subject of the next page.

## Lists

A line that starts with `-` is an item of a bulleted list, and one that starts with `1.` an item
of a numbered list. An item indented by two spaces under another one is nested in it:

```zoomdown
::: slide {#lists}
## Lists

- A point
- Another point
  - A detail, indented by two spaces
  - Another detail
- A last point

1. First
2. Second
:::
```

Each item shows the number written in front of it, so a list may start at `3.`. Each item is also
an element of its own, with attributes at the end of its line: `- A point {step=1}` shows that
item at the first click.

A paragraph indented under an item, after a blank line, continues the item. It starts where the
item's text starts, past the bullet or the number:

```markdown
1. Each node sends its name to both neighbors.

   The largest name survives each round.

2. The survivors start the next round.
```

The same works for a formula, a code listing, an image or a table indented under an item.

## Line breaks and indented lines

A line break in the file is only a space on the slide: the text wraps where the slide needs it.
To break a line, end it with two backslashes, `\\`. Spaces at the start of the line after a `\\`
indent it, which suits short algorithms:

```zoomdown caption="Two lines joined into one, a line broken in two, and an algorithm whose last two lines are indented"
::: slide {#breaks}
## Line breaks

These two lines
are one line on the slide.

A line that ends with two backslashes \\
breaks there.

On receiving a message *m*: \\
    if *m* is new, forward it \\
    otherwise ignore it
:::
```

Markdown's own line breaks work too: a single backslash at the end of a line, or two spaces. But
they drop the spaces at the start of the next line. Two spaces at the end of a line are also
invisible in the file, and some editors remove them. So use `\\`. Here are the same lines, broken
with `\\` and with a single `\`:

```zoomdown caption="The same algorithm twice: indented after two backslashes, not indented after one"
::: slide {#one-backslash}
## Two backslashes

On receiving *m*: \\
    forward it

## One backslash

On receiving *m*: \
    forward it
:::
```

## Links

`[a label](https://example.org)` shows an underlined label. A click on it opens the page in a new
tab of the browser. `href` makes a whole element a link, without changing its look:

```markdown
The paper is on [arXiv](https://arxiv.org).

Our team's page. {href=https://example.org/team}

Back to the [results](#slide=results).
```

A link to `#slide=name` moves the presentation to that slide instead of opening a page. Links work
on the slide the camera is on, not in a tile.

## Change the font

Text is set in Latin Modern Roman, the font of LaTeX, and code in Latin Modern Mono. `font`
picks another font for one text: `Zeyada`, a handwriting font that comes with ZoomDown, or any
font installed on the computer that shows the deck:

```zoomdown
::: slide {#faces}
## Fonts

The usual font, Latin Modern Roman, as in LaTeX.

A note written by hand. {font=Zeyada font-size=40}
:::
```

The font and the sizes of a whole deck are deck settings, explained in Deck settings later in
this guide.

## Line up text in columns

"Columns" can mean three things on a slide, each with its own tool:

- short pieces of text lined up across rows, such as names and roles, or terms and their
  meanings: `&&` and `::: align`, on this page;
- data in cells, with lines between them: a table, in [Tables and charts](tables-charts.html);
- separate blocks of content side by side, such as a list next to a picture: the layouts of
  Rows, columns and grids, later in this guide.

`&&` between pieces of text lines them up in columns, as in a table without lines. In a block of
two lines or more, each line of the file is a row, and each `&&` starts the next column:

```zoomdown caption="Three rows of text in three lined-up columns, the first row in bold"
::: slide {#columns}
## Columns

**Name** && **Role**    && **Since**
Alice    && sends       && 2019
Bob      && receives    && 2021
:::
```

Each column is as wide as its widest piece. The spaces around `&&` do not matter, so the file can
be lined up too. In a single line, `&&` is just two ampersands, as in `a && b`.

### Line up several paragraphs

A block like the one above is a single element: one color, one click. A `::: align` block lines up
the columns of several paragraphs instead, and each keeps its own attributes:

```zoomdown
::: slide {#align}
## Rows with their own colors

::: align
**messages** && = && how many messages are sent {color=BLUE}
**time**     && = && the longest chain of messages {color=TEAL}
:::

The two rows share their columns.
:::
```

A row that ends with braces, as here, ends there: the next line starts a new row. Rows without
braces are separated by a blank line. A color or a size on the `::: align` line goes to every row
that does not set its own.

All the options: [Paragraphs and headings](manual-markup.html#paragraphs-and-headings),
[Inline markup](manual-markup.html#inline-markup), [Lists](manual-markup.html#lists),
[::: align](manual-markup.html#align), [Colors](manual-markup.html#colors),
[Color names](manual-markup.html#color-names),
[Fonts and sizes](manual-markup.html#fonts-and-sizes), [Line height](manual-markup.html#line-height) and [Links](manual-markup.html#links) in the markup
manual.
