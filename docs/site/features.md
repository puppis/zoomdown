---
title: What ZoomDown can do
description: A gallery of what ZoomDown does, each shown by a live presentation: a PDF, slides written as text, slides inside slides, the laser and the pen, formulas and diagrams, animations, recording a talk.
---

<a class="try" href="tour.html">The tour deck ↗</a>

This page only shows: each item is a short live presentation, and the rest of the guide explains
how each one is done. Click a presentation to select it, then press → and ← to move through it.
The text that writes it is folded under it.

## Show a PDF as it is

<a class="try" href="tour.html#slide=feat-pdf">This chapter in the tour ↗</a>

Slides you already have, from LaTeX or PowerPoint, or a paper, open as they are. Each page is a
slide, and the text stays sharp at any size.

```zoomdown src=live/slides.pdf without="camera record screen print"
```

## Write slides as text

<a class="try" href="tour.html#slide=feat-plain">This chapter in the tour ↗</a>

A presentation of your own is a text file in Markdown: headings, lists, emphasis and formulas, as
in any Markdown document.

```zoomdown code=closed
::: slide {#one}
# Slides as text

- Lists, **emphasis** and `code`
- Formulas: $\sum_{n\ge1} n^{-2} = \pi^2/6$
:::

::: slide {#two}
# The next slide

Slides follow one another, like pages.
:::
```

## Put slides inside slides

<a class="try" href="tour.html#slide=feat-tree">This chapter in the tour ↗</a>

A slide can hold other slides. The camera zooms into each of them in turn and back out, so that
the first slide keeps the overview of the whole talk.

```zoomdown code=closed
::: slide {#talk}
# A talk in two parts

[[include: #first preview]]
[[include: #second preview]]
:::

::: slide {#first}
# The first part

A slide of its own, with all the room it needs.
:::

::: slide {#second}
# The second part

It can hold slides of its own, too.

[[include: #detail preview]]
:::

::: slide {#detail}
# A detail of the second part
:::
```

## Point and draw while you present

<a class="try" href="tour.html#slide=feat-spotlight">This chapter in the tour ↗</a>

Hold Shift for a laser pointer, press D to draw with the pen, W for a whiteboard. A tablet can
serve as a drawing pad. Try it here:

```zoomdown code=hidden
::: slide {#draw width=20}
# Point and draw

Hold **Shift** and move the mouse over this slide. Press **D** and drag to draw; the keys **1** to **5** change the color. Press **W** for the whiteboard.

$$ x^2 + y^2 = r^2 $$
:::
```

## Draw diagrams

<a class="try" href="tour.html#slide=feat-math">This chapter in the tour ↗</a>

Arrows connect the elements of a slide, boxes and blobs surround them, and any shape can look
hand-drawn.

```zoomdown code=closed
::: slide {#diagram}
# From source to sink

[Source]{#src font-size=34}

[Sink]{#sink right-of=#src buff=5 font-size=34}

[[arrow: #src -> #sink, label="flow"]]

[[box: #src #sink, #frame, buff=0.4, sketch=true, color=BLUE]]
:::
```

## Show one thing at a time, and animate it

Each click can show the next thing on a slide, move something, or write a word by hand.

```zoomdown code=closed
::: slide {#motion}
# One click at a time

[This moves]{#mover font-size=34}

[[animate: #mover, dx=6, step=1]]

[Written by hand]{font=Zeyada font-size=44 enter=write step=2}
:::
```

## Record the talk, and share it

<a class="try" href="tour.html#slide=feat-recording">This chapter in the tour ↗</a>

A recording keeps your voice, your camera and everything you do on the deck. It plays back on
the deck itself, and it can also become an ordinary video. A deck can be printed to a PDF, or
exported as a web page that anyone can open.

```zoomdown without=none code=hidden
::: slide {#rec width=20}
# Camera and recording

**C** shows the camera, **R** records a talk, and a **Talk** button then plays it back. **P** prints the deck to a PDF, and **X** exports it.
:::
```
