---
title: What ZoomDown can do
description: A gallery of what ZoomDown does, each shown by a live presentation: a PDF, slides written as text, slides inside slides, the laser and the pen, formulas and diagrams, animations, recording a talk.
---

<a class="try" href="tour.html">The tour deck ↗</a>

This page only shows: each item is a short live presentation, with a link to the page that
explains how it is done. Click a presentation to select it, then press → and ← to move through
it. Where a presentation is written as text, **The markup** under it unfolds that text.

## Show a PDF as it is

<a class="try" href="tour.html#slide=feat-pdf">This chapter in the tour ↗</a>

Slides you already have open as they are, as long as they are a PDF: the PDF that LaTeX makes,
or one exported from PowerPoint, Keynote or another slide editor, or a paper. Each page is a
slide, and the text stays sharp at any size.

**How:** [Open a PDF](getting-started.html#open-a-pdf) · [Presenting slides you already have](existing-slides.html)

```zoomdown src=live/slides.pdf without="camera record screen print"
```

## Write slides as text

<a class="try" href="tour.html#slide=feat-plain">This chapter in the tour ↗</a>

A presentation of your own is a text file in Markdown: headings, lists, emphasis and formulas, as
in any Markdown document.

**How:** [Write your first deck](getting-started.html#write-your-first-deck) · [Text and lists](text.html)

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

**How:** [A slide can show other slides inside it](concepts.html#a-slide-can-show-other-slides-inside-it) · [Slides and child slides](slides.html)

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

**How:** [Point with the laser or the spotlight](player.html#point-with-the-laser-or-the-spotlight) · [Draw on a slide with the pen](player.html#draw-on-a-slide-with-the-pen)

```zoomdown code=hidden
::: slide {#draw width=20}
# Point and draw

Hold **Shift** and move the mouse over this slide. Press **D** and drag to draw; the keys **1** to **5** change the color. Press **W** for the whiteboard.

$$ x^2 + y^2 = r^2 $$
:::
```

## Show more while the pointer rests on something

<a class="try" href="tour.html#slide=popups">This slide in the tour ↗</a>

A word or an element can open a popup: a note, a formula, a listing in a box, shown while the
pointer rests on it, with no click. A tap opens it on a tablet, and a recorded talk keeps it.

**How:** [Popups](popups.html)

```zoomdown code=hidden
::: slide {#popup-demo width=20}
# Popups

**The Four Color Theorem.** Every [planar]{hover=#flat} [graph]{hover="dots joined by lines"} is 4-colorable.

Rest the pointer on *planar* or on *graph*. {color=GRAY}

::: group {#flat}
[[box: #flat-graph #flat-note, fill-color=WHITE fill-opacity=1 color=GRAY corner-radius=0.1]]
::: graph {#flat-graph node-radius=0.16 node-fill-opacity=1}
a (1.3,0)
b (0,2.2)
c (2.6,2.2)
d (1.3,1.45)
a -- b
b -- c
c -- a
d -- a
d -- b
d -- c
:::
No two lines cross. {#flat-note below=#flat-graph buff=0.3}
:::
:::
```

## Draw diagrams

<a class="try" href="tour.html#slide=feat-math">This chapter in the tour ↗</a>

Arrows connect the elements of a slide, boxes and blobs surround them, and any shape can look
hand-drawn.

**How:** [Arrows and lines](arrows.html) · [Boxes, braces and blobs](enclosures.html) · [Hand-drawn style](sketch.html)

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

**How:** [Showing things one click at a time](fragments.html) · [Animations](animations.html)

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

**How:** [Recording a talk](recording.html) · [Exporting: PDF, web pages and videos](exporting.html)

Try the recording controls on the presentation below: press R, say something, draw with D, press
R again, then ▶ Talk plays it back. The browser asks for the microphone first.

```zoomdown without=none code=hidden caption="A slide with the camera and recording controls switched on, to try them."
::: slide {#rec width=20}
# Try the recording controls

**C** shows the camera, **R** records a talk, and a **Talk** button then plays it back. **P** prints the deck to a PDF, and **X** exports it.
:::
```
