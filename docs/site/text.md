---
title: Text and lists
description: Format text, headings and lists. Add links, choose fonts, insert line breaks and align text in columns.
---

<a class="try" href="tour.html#slide=prose">Open in the tour ↗</a>

Start with ordinary Markdown for paragraphs, headings, lists, **bold** and *italic* text. Add
attributes to change the size or color.

## Paragraphs and headings

Separate paragraphs with a blank line. Start a heading with `#` and a space. Use `#` for the
largest heading, `##` for the next size down and so on through `######`.

Headings format text on the current slide. The first heading also names the slide in the outline.
To start a new slide, use `::: slide`, the equivalent of `\begin{frame}` in Beamer.

```zoomdown caption="One slide with three headings of decreasing size and a paragraph"
::: slide {#headings}
# A heading of level 1

## A heading of level 2

### A heading of level 3

A paragraph is plain text. It wraps at the right margin of the slide, however long its line is in the file.
:::
```

Each paragraph and heading is a separate **element**. Elements appear from top to bottom in the
order you write them. See [Placing elements](positioning.html) for other arrangements.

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

Put **attributes** in braces at the end of a paragraph to change just that element. Write each
setting as `name=value` and separate settings with spaces. You saw `step=1` in [Your first
deck](first-deck.html). Here, `color` changes the text color and `font-size` changes its size.

```zoomdown
::: slide {#attributes}
## Attributes

An ordinary paragraph.

A paragraph in red. {color=RED}

A smaller paragraph in gray. {font-size=20 color=GRAY}
:::
```

Sizes are in points. By default, body text is 28 points and a level-one heading is 42 points. You
can specify colors in three ways.

- Use a palette name such as `RED`, `BLUE`, `TEAL`, `GREEN`, `YELLOW`, `GOLD`, `ORANGE`, `PURPLE`
  or `GRAY`. Shades range from `_A` (lightest) to `_E` (darkest), as in `BLUE_A` and `BLUE_E`.
- Use a web color name such as `crimson` or `steelblue`.
- Use a hex value such as `#1e7d32`.

The attributes can also follow the paragraph written in square brackets:
`[A paragraph in red.]{color=RED}` is the same as `A paragraph in red. {color=RED}`.

## Give an element a name

To name an element, add `#name` to its attributes, just as you would for a slide.

```markdown
The main result. {#result color=BLUE}
```

Use that name to position another paragraph below the element, point an arrow at it or reveal it on
a click. Element names follow the same rules as slide names and must be unique within the slide.
You can omit the name if nothing refers to the element.

The name of a slide or element is also called its **ID**. In the rest of the guide, `#id` stands
for any such name.

## Colored and underlined words

To color just a few words, enclose them in square brackets and add the color in braces. Compare the
two examples.

```zoomdown
::: slide {#colored-words}
## Colored words

The whole paragraph is teal. {color=TEAL}

Only [these words]{color=TEAL} are teal, and [these]{color=ORANGE} are orange.
:::
```

Use `[a word]{underline=true}` to underline text without adding a link. Within a paragraph you can
set `color` and `underline` on individual words. Put other attributes at the end of the paragraph.

## Subscripts and superscripts

A subscript goes between single tildes and a superscript between carets: `H~2~O`, `CO~2~`, the
`1^st^` round. A variable with an index, such as `$x_i$`, is better written as a formula, the
subject of the next page.

## Lists

Start a bulleted item with `-` and a numbered item with `1.`. Indent a nested item by two spaces.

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

ZoomDown displays the number you write, so you can start a list at `3.`. Each item takes its own
attributes. For example, `- A point {step=1}` reveals the item on the first click.

To continue an item with a new paragraph, leave a blank line and indent the paragraph to line up
with the item’s text.

```markdown
1. Each node sends its name to both neighbors.

   The largest name survives each round.

2. The survivors start the next round.
```

The same works for a formula, a code listing, an image or a table indented under an item.

## Line breaks and indented lines

ZoomDown treats a single newline as a space and wraps the text to fit. End a line with two
backslashes (`\\`) to force a break and preserve indentation on the next line. This is useful for
short algorithms.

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

Markdown also allows a single backslash or two spaces at the end of a line. Both discard
indentation on the next line, and some editors remove trailing spaces. Compare the results of `\\`
and `\` below.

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

Link to `#slide=name` to jump to a slide. A link works when the camera is on the slide containing
it. Links inside tiles are inactive until you visit the child.

## Change the font

The default fonts are Latin Modern Roman for text and Latin Modern Mono for code. Use `font` on an
element to choose the bundled handwriting font `Zeyada` or any font installed on the presenting
computer.

```zoomdown
::: slide {#faces}
## Fonts

The usual font, Latin Modern Roman, as in LaTeX.

A note written by hand. {font=Zeyada font-size=40}
:::
```

To change fonts and sizes throughout a deck, see [Deck settings](configuration.html).

## Line up text in columns

Choose a layout based on what you want to align.

- For short labels, names and roles, or terms and definitions, use `&&` or `::: align`.
- For data in cells with borders, use a [table](tables-charts.html).
- For independent blocks, such as a list beside a picture, use [rows, columns or
  grids](layouts.html).

To align text in two or more rows, put each row on its own line and separate columns with `&&`.

```zoomdown caption="Three rows of text in three lined-up columns, the first row in bold"
::: slide {#columns}
## Columns

**Name** && **Role**    && **Since**
Alice    && sends       && 2019
Bob      && receives    && 2021
:::
```

Each column fits its widest entry. You can add spaces around `&&` to line up the source. In a
single line of text, `&&` stays literal, as in `a && b`.

### Line up several paragraphs

All rows above form a single element and share one color and step. Use `::: align` to line up
separate paragraphs while keeping their individual attributes.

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

A row ending in braces needs no blank line after it. Separate other rows with a blank line.
Settings on `::: align` supply the default color or size for rows that don’t specify their own.

All the options: [Paragraphs and headings](manual-markup.html#paragraphs-and-headings),
[Inline markup](manual-markup.html#inline-markup), [Lists](manual-markup.html#lists),
[::: align](manual-markup.html#align), [Colors](manual-markup.html#colors),
[Color names](manual-markup.html#color-names),
[Fonts and sizes](manual-markup.html#fonts-and-sizes), [Line height](manual-markup.html#line-height) and [Links](manual-markup.html#links) in the markup
manual.
