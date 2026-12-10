---
title: Slides, child slides and clicks
description: The few ideas behind every ZoomDown presentation: a deck is a text file, slides have a size in units, slides can sit inside other slides, the camera zooms into them, and each click shows one more thing.
---

This page explains the ideas behind every presentation in ZoomDown. Each one comes with a small
live example: click it, then press → and ← to watch it.

## A deck is a text file

A **deck** is a presentation. Apart from a PDF, which ZoomDown shows as it is, a deck is a text
file with the extension `.zd`, written in Markdown with a few additions:

- a line `::: slide {#name}` starts a slide, and a line `:::` ends it;
- lines in double brackets, `[[…]]`, called **directives**, add what is not text: a PDF, another
  slide, an arrow;
- settings in braces, `{…}`, called **attributes**, go after the thing they apply to.

When a deck opens, ZoomDown reads the file and turns it into a presentation. Nothing else is
needed: no slide editor, no drawing program.

## Every slide has a size in units

Each slide is a drawing area, its **canvas**, 16 **units** wide and 9 high: the shape of a wide
screen. Sizes and distances on a slide are measured in these units, not in pixels or centimeters:
a picture 8 units wide fills half the width of the slide, whatever the screen. The player scales
the slide to fit its window, so the slide looks the same on a laptop and on a projector.
[The size and shape of the slides](configuration.html#the-size-and-shape-of-the-slides) explains
how a deck changes the shape of that window, for a projector that is not wide.

A slide can be given another size: `::: slide {#map width=32}` is twice as wide, 32 units, and
twice as high, 18 units, since it keeps the proportions. A larger slide holds more, at a smaller
scale when it fills the screen.

## Slides follow one another

The slides of a deck are shown one after another, in the order they are written, like the pages
of a document. The presentation simply cuts from one to the next.

```zoomdown
::: slide {#first}
# The first slide
:::

::: slide {#second}
# The second slide
:::
```

## A slide can show other slides inside it

This is what makes ZoomDown different. A slide can show another slide inside it, as a small
picture. The inner slide is a **child slide**, the outer one its **parent**, and the rectangle
where the child appears is its **tile**. The line `[[include: #name preview]]` puts the slide
whose ID is `name` inside the slide where the line is written, and `preview` shows it there from
the start:

```zoomdown
::: slide {#plan}
# The plan of the talk

[[include: #problem preview]]
[[include: #solution preview]]
:::

::: slide {#problem}
# The problem

What we want to compute.
:::

::: slide {#solution}
# The solution

How to compute it.
:::
```

Press → in the example, three times: Plan → Problem → Solution → Plan. The camera zooms into the
first tile until the child slide fills the screen. The next press goes to the second child, and
the one after zooms back out to the parent. Through the whole talk, the parent shows where each
part belongs.

## The order in which child slides are visited

Zooming into a child slide and showing it is a **visit**. The rule is simple:

1. The parent is shown first.
2. Its children are visited one after another, in the order the `[[include]]` lines are written.
   From one child the camera goes straight on to the next, when nothing happens on the parent in
   between.
3. After the last child, the camera zooms back out to the parent.

A child slide can have children of its own: the presentation goes into them in the same way,
before it moves on. A talk therefore has the shape of a table of contents: the first slide gives
the overview, its children are the chapters, their children the sections.

Without `preview`, a child slide shows up in its tile only at its first visit, and then stays
there, so that the parent fills up with what has been seen. Its tile is empty until then, which
is the usual choice for a talk that keeps its parts as a surprise. Here the second part is
revealed when it is visited:

```zoomdown
::: slide {#plan}
# The plan of the talk

[[include: #problem preview]]
[[include: #solution]]
:::

::: slide {#problem}
# The problem

What we want to compute.
:::

::: slide {#solution}
# The solution

How to compute it.
:::
```

## Each click shows one more thing

A presentation moves one **step** at a time: each press of → (or each click on the next button)
does one thing. Anything on a slide, such as a paragraph, a picture or a formula, is called an
**element**. A step shows the next element of a slide, plays an animation, or visits the next
child slide. The attribute `step=1` makes an element wait for the first click, `step=2` for the
second, and so on:

```zoomdown
::: slide {#steps}
# Why zoom?

The overview stays in view. {step=1}

Details have all the room they need. {step=2}
:::
```

When a slide has steps of its own and child slides, its own steps come first, and its children
are visited after them. Slides and child slides, in the section Writing slides, shows how to
change that order.
