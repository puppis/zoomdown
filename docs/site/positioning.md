---
title: Placing elements
description: Where elements go on a slide: one under another from the top, next to another element, at a point of the slide, shifted a little or turned, and how wide they are.
---

<a class="try" href="tour.html#slide=layout">Open in the tour ↗</a>

Every element of a slide has a place. Most of the time you do not choose it: elements follow one
another from the top of the slide, each under the one before, like the lines of a page. When you
want an element somewhere else, you place it next to another element, or at a point of the
slide. This page shows both ways, then how to shift an element a little, turn it and set its
size.

## Elements follow one another from the top

Write a heading, a paragraph, a list and a formula, and they appear in that order, from the
top-left corner of the slide down:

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

The first element starts a small margin from the top and left edges of the slide: 0.65 units.
Each next element goes under the one before, with a little space between them. A paragraph wraps
at the right margin. The items of a list are closer together than two paragraphs, as the lines of
one paragraph are.

Placing elements this way, one under another from the top, is called the **flow**. An element
that says nothing about its place goes in the flow.

The slide above is lower than usual, 16 units wide and only 6 high, since its content needs no
more, and so the player on this page is lower too. Most examples from here on are as high as
their content.

### More space before an element: buff

`buff` on an element sets the space between it and the element before it, in units:

```markdown
The first paragraph.

The second paragraph, with one unit of space above it. {buff=1}
```

### Start the text lower on the slide: flow-top

`flow-top` and `flow-left` on a slide move the place where the flow starts: they are its distance
from the top edge and from the left edge. Both are 0.65 by default, the margin.

```markdown
::: slide {#notes flow-top=3}
This text starts 3 units below the top edge, which leaves room above it.
:::
```

## Place an element next to another

<a class="try" href="tour.html#slide=layout">Open in the tour ↗</a>

To place an element next to another one, give the other one a name, as in
[Give an element a name](text.html#give-an-element-a-name), and refer to it: `below=#name`,
`above=#name`, `left-of=#name` or `right-of=#name`.

```zoomdown
::: slide {#next-to width=16 height=2}

$$ a^2 + b^2 = c^2 $$ {#pythagoras}

[the theorem of Pythagoras]{right-of=#pythagoras color=BLUE}

:::
```

The text stands right of the formula, a small distance away. Below or above another element,
an element is centered under or over it. Left or right of it, an element is centered beside it,
but a text beside a text or a formula sits on the same line, as the words of a sentence do.

### What comes after a placed element

A text placed next to another element still counts in the flow. The elements written after it,
with no place of their own, go on under it, at its left edge. Here the paragraph goes under the
note, not under the formula:

```zoomdown caption="The paragraph starts under the blue note, at its left edge, right of the formula."
::: slide {#note-first width=16 height=2.8}

$$ a^2 + b^2 = c^2 $$ {#pythagoras}

[the theorem of Pythagoras]{right-of=#pythagoras color=BLUE}

The next paragraph.

:::
```

To keep the flow as it was, write the note after the elements that should follow the flow, at
the end of the slide for instance. The note still finds the formula by its name, and stays where
it was:

```zoomdown caption="The same slide with the note written last: the paragraph starts under the formula, at the left margin."
::: slide {#note-last width=16 height=2.8}

$$ a^2 + b^2 = c^2 $$ {#pythagoras}

The next paragraph.

[the theorem of Pythagoras]{right-of=#pythagoras color=BLUE}

:::
```

Pictures and tiles with a place of their own do not count: the flow goes on under the element
written before them, as if they were not there. The same holds for the shapes of the Diagrams
section.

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

The blue text is centered under the first line. The red text is under the blue one, and its left
edge is in line with the left edge of the first line.

`left-aligned`, `right-aligned`, `top-aligned` and `bottom-aligned` each line up one edge with the
same edge of the other element. `baseline-aligned` puts two texts on the same line.

### The distance between two elements: buff

`buff` sets the distance from the other element, in units: `right-of=#pythagoras buff=1` leaves
one unit between the formula and the text. Without `buff` the distance is 0.35. A negative `buff`
makes the two overlap by that much.

### Place an element diagonally

`above-left-of`, `above-right-of`, `below-left-of` and `below-right-of` place an element past a
corner of the other one: `below-right-of=#box` puts it a little below and to the right of the
bottom-right corner of `#box`.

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

Next to an edge or a corner, an element keeps the margin of the slide from it, as the flow does.
The footer is centered along the bottom edge. The page number sits in the bottom-right corner, a
margin away from both edges.

### Refer to the element just before: #LAST

`#LAST` names the element written just before, so a caption needs no name to find what it is about:

```markdown
$$ e^{i\pi} + 1 = 0 $$

[Euler's identity]{below=#LAST}
```

### Place tiles next to other elements

Tiles can be placed in all these ways too. A tile has the name of the slide it shows:

```markdown
[[include: #definition]]
[[include: #example below=#definition]]
[An example]{right-of=#example}
```

A tile can also have a name of its own, written after the slide's, as a box is named after what
it surrounds. The other elements can then refer to the tile by either name:

```markdown
[[include: #example, #example-tile, below=#definition]]
[An example]{right-of=#example-tile}
```

## Place an element at a point of the slide: x and y

Every point of a slide has two coordinates. `x` is its distance from the left edge, and `y` its
distance from the top edge, both in units. So `y` grows downward. On a slide 16 units wide and 9
high, the top-left corner is `x=0 y=0`, the middle is `x=8 y=4.5` and the bottom-right corner is
`x=16 y=9`.

Give an element `x` and `y` to place it at a point. Its top-left corner goes there:

```zoomdown caption="A whole 16 by 9 slide with three texts, their top-left corners at (1, 1), (8, 4) and (11, 7): near the top left, in the middle, and toward the bottom right."
::: slide {#points}

[x=1 y=1]{x=1 y=1}

[x=8 y=4]{x=8 y=4 color=BLUE}

[x=11 y=7]{x=11 y=7 color=RED}

:::
```

This slide keeps the usual size, 16 by 9, since the example is about the whole slide.

An element that gives only `x`, or only `y`, takes the other one from the flow.

`debug` on a slide, seen in Slides and child slides, helps to choose coordinates: its faint dots
mark every point whose coordinates are whole numbers.

### Choose which point of an element is placed: anchor

By default an element stands at its point by its top-left corner. `anchor` chooses another point of
the element: `center`, `top`, `bottom`, `left`, `right`, `top-left`, `top-right`, `bottom-left` or
`bottom-right`. A text also has `left-baseline`, `baseline` and `right-baseline`: the line its
letters sit on, at its left end, in its middle or at its right end.

```zoomdown caption="A dashed vertical line at x=8; one text starts on it, a blue one ends on it, a red one is centered on it."
::: slide {#anchors width=16 height=4}

[[line: (8,0.3) -> (8,3.7), color=GRAY, dashed=true]]

[anchor=top-left, the default]{x=8 y=0.8}

[anchor=top-right]{x=8 y=1.8 anchor=top-right color=BLUE}

[anchor=top]{x=8 y=2.8 anchor=top color=RED}

:::
```

The three texts have the same `x=8`, the middle of the slide, which the dashed gray line marks
(lines are explained in the Diagrams section). The first text starts on the line, the second one
ends on it, and the third one is centered on it.

### Put a point of an element on a point of another: at

<a class="try" href="tour.html#slide=styles">Open in the tour ↗</a>

`at=` places an element in one go: it names a point of the element, a colon, and the point to put
it on. `at=center:(8,4.5)` puts the center of the element at `x=8 y=4.5`, as `x=8 y=4.5
anchor=center` does. The second point can also belong to another element: `#box.top-left` is the
top-left corner of the element named `box`, and `#box` alone is its center.

```zoomdown caption="A gray rectangle with a text centered in it and a blue text hanging from its bottom-right corner; two red dots mark the points where they meet."
::: slide {#at width=16 height=4.5}

[[rectangle: #box at=center:(8,2.2) width=6 height=2.4 color=GRAY]]

[[dot: at=center:#box color=RED]]

[[dot: at=center:#box.bottom-right color=RED]]

[in the middle]{at=center:#box}

[under its bottom-right corner]{at=top-right:#box.bottom-right color=BLUE}

:::
```

The gray rectangle and the red dots are shapes of the Diagrams section, there to show the points.
They are written first, so that the texts are drawn over them. The center of the rectangle is at
the point (8, 2.2). The text "in the middle" has its center on the center of the rectangle, where
the first red dot is. The blue text has its top-right corner on the rectangle's bottom-right
corner, where the second red dot is. Every point named in the section above can be used on both
sides of the colon. When you leave out the element's own point, ZoomDown chooses one, so write it
to be sure.

### Start a column of text at a point

The elements written after a text placed at a point go on under it, as they do after a text placed
next to another one. So a second column of text needs a place only at its top. (The next page
shows `::: columns`, which is often simpler.)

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

`y=0.65` puts the top of the blue text in line with the top of the left column, a margin below
the top edge. `width=6.35` makes the blue text wrap 6.35 units from its left edge, so that the
right column stays inside the slide, and the paragraphs after it wrap there too.

## Shift an element a little: dx and dy

`dx` and `dy` shift an element after it is placed, in units: `dx` to the right and `dy` down.
Negative values shift it to the left and up. They work on an element placed in any of the ways
above, but not on one that only follows the flow.

For example, `dy=-0.3` lifts a note a little above its usual place beside the formula:

```markdown
$$ a^2 + b^2 = c^2 $$ {#pythagoras}

[a note, a little higher]{right-of=#pythagoras dy=-0.3}
```

## Turn an element: angle

`angle` turns an element about its center. The angle is in radians, counterclockwise; a negative
angle turns clockwise. `angle=1.5708` is a quarter turn, which makes a text read upward.

```zoomdown
::: slide {#turn width=16 height=5}

Upright

[Turned by 0.3]{angle=0.3 color=BLUE buff=0.8}

[Turned by -0.3]{angle=-0.3 color=RED buff=0.8}

:::
```

An element that names a point of its own, with `anchor` or in `at=`, turns about that point
instead, and the point stays where it is.

## Set the size of an element: width and height

`width` and `height` set the size of an element, in units. What they change depends on the kind
of element: a text wraps, a picture is scaled, a formula is only made smaller, and a rectangle
takes both sizes as they are. Here is a paragraph with a width:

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

So `height` keeps the proportions of every element but a chart or a rectangle, which take each
size as it is. On a text, `height` changes the size of the letters: `font-size` is the simpler way
to do that.

An element without a width takes the width it is given. A text wraps at the right margin, an image
is as wide as the flow, and a tile is 6 units wide. The next page shows how elements side by side
share the width.

The markup manual has every option of this page: [Positioning](manual-markup.html#positioning).
