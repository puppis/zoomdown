---
title: Placing elements
description: Place elements in sequence, relative to each other or at a specific point. Adjust spacing, size and rotation.
---

<a class="try" href="tour.html#slide=layout">Open in the tour ↗</a>

By default, ZoomDown places each element below the previous one, like paragraphs on a page. You can
also put an element beside another, pin it to a point, shift it, rotate it or change its size.

## Elements follow one another from the top

Write a heading, a paragraph, a list and a formula in that order. They appear in the same order,
starting at the top left.

```zoomdown caption="A heading, a paragraph, a list of three items and a formula, one under another from the top left."
::: slide {#flow width=16 height=6}

## Graphs

A graph is a set of nodes joined by edges.

- directed graphs
- undirected graphs
- weighted graphs

$$ G = (V, E) $$

:::
```

The first element starts 0.65 units from the top and left edges. Subsequent elements appear below
it with a small gap. Paragraphs wrap at the right margin. Lines in a paragraph and items in a list
sit closer together than separate paragraphs.

This top-to-bottom arrangement is called the **flow**. An element follows the flow unless you give
it a position.

The example above uses a 16 × 6 slide to fit its content. Most examples in the rest of the guide
use only as much height as they need.

### More space before an element: buff

Set `buff` to control the gap in units between an element and the one before it.

```markdown
The first paragraph.

The second paragraph, with one unit of space above it. {buff=1}
```

### Start the text lower on the slide: flow-top

Set `flow-top` and `flow-left` on the slide to change where the flow starts. Each defaults to the
slide margin of 0.65 units.

```markdown
::: slide {#notes flow-top=3}
This text starts 3 units below the top edge, which leaves room above it.
:::
```

## Place an element next to another

<a class="try" href="tour.html#slide=layout">Open in the tour ↗</a>

To place one element relative to another, [name the reference
element](text.html#give-an-element-a-name). Then use `below=#name`, `above=#name`, `left-of=#name`
or `right-of=#name`.

```zoomdown
::: slide {#next-to width=16 height=2}

$$ a^2 + b^2 = c^2 $$ {#pythagoras}

[the theorem of Pythagoras]{right-of=#pythagoras color=BLUE}

:::
```

The text sits just to the right of the formula. Normally, ZoomDown centers an element horizontally
above or below its neighbor and vertically beside it. When you put text beside other text or a
formula, their baselines line up instead.

### What comes after a placed element

Positioned text still affects the flow. The next paragraph starts below it and shares its left
edge. Here the paragraph follows the note rather than the formula.

```zoomdown caption="The paragraph starts under the blue note, at its left edge, right of the formula."
::: slide {#note-first width=16 height=2.8}

$$ a^2 + b^2 = c^2 $$ {#pythagoras}

[the theorem of Pythagoras]{right-of=#pythagoras color=BLUE}

The next paragraph.

:::
```

To leave the flow unchanged, write the note after the paragraphs, for example at the end of the
slide. It still appears beside the formula because it refers to the formula by name.

```zoomdown caption="The same slide with the note written last: the paragraph starts under the formula, at the left margin."
::: slide {#note-last width=16 height=2.8}

$$ a^2 + b^2 = c^2 $$ {#pythagoras}

The next paragraph.

[the theorem of Pythagoras]{right-of=#pythagoras color=BLUE}

:::
```

Images, tiles and shapes with explicit positions leave the flow unchanged. The next element follows
the last one in the flow.

### Line up the edges of two elements

`below=#name` centers an element under the other one. To line up their left edges instead, add
`left-aligned=#name`:

```zoomdown
::: slide {#aligned width=16 height=3.7}

[A long line of text, which the two lines below refer to.]{#long}

[centered under it]{#centered below=#long color=BLUE}

[its left edge in line with the first line]{below=#centered left-aligned=#long color=RED}

:::
```

The blue text is centered below the first line. The red text sits below the blue text and lines up
with the left edge of the first line.

Use `left-aligned`, `right-aligned`, `top-aligned` or `bottom-aligned` to match the corresponding
edges. Use `baseline-aligned` to align two pieces of text along the same baseline.

### The distance between two elements: buff

The default gap is 0.35 units. Use `right-of=#pythagoras buff=1` to leave one unit between the
formula and the text. A negative `buff` makes the elements overlap by that amount.

### Place an element diagonally

Use `above-left-of`, `above-right-of`, `below-left-of` or `below-right-of` for diagonal placement.
For example, `below-right-of=#box` places an element just beyond the bottom-right corner of `#box`.

### Place an element against the edges of the slide

The edges of the slide have names too: `#TOP`, `#BOTTOM`, `#LEFTMOST` and `#RIGHTMOST`. So do its
corners, `#TOPLEFT`, `#TOPRIGHT`, `#BOTTOMLEFT` and `#BOTTOMRIGHT`, and its middle, `#CENTER`.

```zoomdown
::: slide {#edges width=16 height=4}

## A slide with a footer

[Lecture 3: graphs]{above=#BOTTOM color=GRAY}

[page 3]{above-left-of=#BOTTOMRIGHT color=GRAY}

:::
```

Elements placed against an edge or corner respect the slide margin. Here the footer is centered
along the bottom, and the page number sits one margin away from both the bottom and right edges.

### Refer to the element just before: #LAST

Use `#LAST` to refer to the preceding element without giving it a name. This is handy for captions.

```markdown
$$ e^{i\pi} + 1 = 0 $$

[Euler's identity]{below=#LAST}
```

### Place tiles next to other elements

The same positioning rules apply to tiles. Use the ID of the slide inside the tile.

```markdown
[[include: #definition]]
[[include: #example below=#definition]]
[An example]{right-of=#example}
```

To give the tile its own name, add a second ID after the slide ID. You can then use either name to
refer to the tile.

```markdown
[[include: #example, #example-tile, below=#definition]]
[An example]{right-of=#example-tile}
```

## Place an element at a point of the slide: x and y

Coordinates are in slide units. Measure `x` from the left and `y` down from the top. On a 16 × 9
slide, `x=0 y=0` is the top-left corner, `x=8 y=4.5` is the center and `x=16 y=9` is the
bottom-right corner.

Set `x` and `y` to place the top-left corner of an element at a specific point.

```zoomdown caption="A whole 16 by 9 slide with three texts, their top-left corners at (1, 1), (8, 4) and (11, 7): near the top left, in the middle, and toward the bottom right."
::: slide {#points}

[x=1 y=1]{x=1 y=1}

[x=8 y=4]{x=8 y=4 color=BLUE}

[x=11 y=7]{x=11 y=7 color=RED}

:::
```

This slide keeps the usual size, 16 by 9, since the example is about the whole slide.

If you set only `x` or `y`, the flow supplies the other coordinate.

Add `debug` to the slide to see a faint dot at each pair of whole-number coordinates.

### Choose which point of an element is placed: anchor

Use `anchor` to choose which point of the element sits at the given coordinates. Options include
`center`, `top`, `bottom`, `left`, `right`, `top-left` (the default), `top-right`, `bottom-left`
and `bottom-right`. For text, `left-baseline`, `baseline` and `right-baseline` select the start,
middle or end of the line the letters sit on.

```zoomdown caption="A dashed vertical line at x=8; one text starts on it, a blue one ends on it, a red one is centered on it."
::: slide {#anchors width=16 height=4}

[[line: (8,0.3) -> (8,3.7), color=GRAY, dashed=true]]

[anchor=top-left, the default]{x=8 y=0.8}

[anchor=top-right]{x=8 y=1.8 anchor=top-right color=BLUE}

[anchor=top]{x=8 y=2.8 anchor=top color=RED}

:::
```

The dashed line marks `x=8`, halfway across the slide. The first label starts on the line, the
second ends on it and the third is centered on it.

### Put a point of an element on a point of another: at

<a class="try" href="tour.html#slide=styles">Open in the tour ↗</a>

With `at=`, write the anchor, a colon and the destination. For example, `at=center:(8,4.5)` is
shorthand for `x=8 y=4.5 anchor=center`. The destination can be an anchor on another element. Use
`#box.top-left` for its top-left corner or `#box` for its center.

```zoomdown caption="A gray rectangle with a text centered in it and a blue text hanging from its bottom-right corner; two red dots mark the points where they meet."
::: slide {#at width=16 height=4.5}

[[rectangle: #box at=center:(8,2.2) width=6 height=2.4 color=GRAY]]

[[dot: at=center:#box color=RED]]

[[dot: at=center:#box.bottom-right color=RED]]

[in the middle]{at=center:#box}

[under its bottom-right corner]{at=top-right:#box.bottom-right color=BLUE}

:::
```

The gray rectangle and red dots appear first in the source so the labels appear on top. The first
dot marks the rectangle’s center at (8, 2.2). The label “in the middle” is centered there. The
second dot marks the rectangle’s bottom-right corner. The blue label’s top-right corner sits on
that dot.

You can use the anchors listed above on either side of the colon. Specify the element’s own anchor
explicitly if you want to control which one ZoomDown uses.

### Start a column of text at a point

Text at a fixed point also sets the position of the next paragraph. To start a second column, you
only need to position its first paragraph. The next page shows a simpler option, [`:::
columns`](layouts.html).

```zoomdown
::: slide {#second-column width=16 height=5}

The left column starts at the top left, as usual.

It goes on under the first paragraph.

The right column starts here. {x=9 y=0.65 width=6.35 color=BLUE}

It goes on under it, with no place of its own.

- a list goes on too,
- in the same column.

:::
```

Here, `y=0.65` aligns the tops of both columns. The blue paragraph wraps at `width=6.35` so it
stays within the right margin. Later paragraphs use the same width.

## Shift an element a little: dx and dy

Use `dx` to shift a positioned element to the right and `dy` to shift it down. Negative values move
it left or up. Both use slide units and require an explicit position.

For example, `dy=-0.3` lifts a note a little above its usual place beside the formula:

```markdown
$$ a^2 + b^2 = c^2 $$ {#pythagoras}

[a note, a little higher]{right-of=#pythagoras dy=-0.3}
```

## Turn an element: angle

Set `angle` in radians to rotate an element around its center. Positive angles turn
counterclockwise and negative angles turn clockwise. A quarter turn (`angle=1.5708`) makes text
read upward.

```zoomdown
::: slide {#turn width=16 height=5}

Upright

[Turned by 0.3]{angle=0.3 color=BLUE buff=0.8}

[Turned by -0.3]{angle=-0.3 color=RED buff=0.8}

:::
```

If you specify an anchor with `anchor` or `at=`, the element rotates around that fixed point.

## Set the size of an element: width and height

Set `width` and `height` in slide units. Text wraps, images scale, formulas shrink if necessary and
rectangles take the exact dimensions. Try setting a width on this paragraph.

```zoomdown
::: slide {#widths width=16 height=4}

This paragraph has no width. It wraps at the right margin of the slide, a long way to the right.

This paragraph has width=6. It wraps six units from its left edge. {width=6 color=BLUE}

:::
```

The table shows what the two attributes do to each kind of element:

| Element | `width` | `height` |
| --- | --- | --- |
| paragraph, heading, list item | the text wraps at that width | the text, once wrapped, is scaled to that height: its letters grow or shrink |
| image, video | drawn that wide, and the height follows | drawn that high, and the width follows |
| formula, code listing | shrunk to that width when it is wider, never enlarged | scaled to that height |
| tile | that wide, and the height follows the child slide | that high, and the width follows |
| table | narrowed to that width when it is wider: its columns wrap | an error: a table takes no height |
| chart | the width of the plot | the height of the plot |
| rectangle (Diagrams section) | its width | its height, whatever the width |

Only charts and rectangles can change height independently of width. For text, `height` scales the
letters. Use `font-size` to set their size directly.

Without an explicit width, text wraps at the right margin, images fill the width of the flow and
tiles are 6 units wide. The next page explains how elements share a row.

See [Positioning](manual-markup.html#positioning) for the full list of options.
