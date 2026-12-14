---
title: What ZoomDown can do
description: Try live examples of nested slides, PDFs, drawings, animations and recordings.
---

<a class="try" href="tour.html">The tour deck ↗</a>

Click any presentation and use → and ← to move through it. Choose **The markup** below a slide to
see how it was written. Follow the links for step-by-step instructions.

## Show a PDF as it is

<a class="try" href="tour.html#slide=feat-pdf">This chapter in the tour ↗</a>

Open a paper or a set of slides in PDF format. You can use a PDF from LaTeX, PowerPoint, Keynote or
any other slide editor. Each page becomes a slide, and the text stays sharp as you zoom.

[Open a PDF](getting-started.html#open-a-pdf) · [Presenting slides you already have](existing-slides.html)

```zoomdown src=live/slides.pdf without="camera record screen print"
```

## Write slides as text

<a class="try" href="tour.html#slide=feat-plain">This chapter in the tour ↗</a>

Write slides in Markdown, with headings, lists, emphasis and formulas.

[Write your first deck](getting-started.html#write-your-first-deck) · [Text and lists](text.html)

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

Start with an overview slide. The camera zooms in on each child slide in turn, then returns to the
overview.

[A slide can show other slides inside it](concepts.html#a-slide-can-show-other-slides-inside-it) · [Slides and child slides](slides.html)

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

Hold Shift for the laser pointer. Press D to draw on the slide or W to open a whiteboard. You can
also draw from a tablet.

[Point with the laser or the spotlight](player.html#point-with-the-laser-or-the-spotlight) · [Draw on a slide with the pen](player.html#draw-on-a-slide-with-the-pen)

```zoomdown code=hidden
::: slide {#draw width=20}
# Point and draw

Hold **Shift** and move the mouse over this slide. Press **D** and drag to draw; the keys **1** to **5** change the color. Press **W** for the whiteboard.

$$ x^2 + y^2 = r^2 $$
:::
```

## Show more while the pointer rests on something

<a class="try" href="tour.html#slide=popups">This slide in the tour ↗</a>

Hover over a word or another element to see a note, formula or code listing. On a tablet, tap to
open the popup. Popups also appear when you play back a recording.

[Popups](popups.html)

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

Connect elements with arrows, surround them with boxes or blobs, and give any shape a hand-drawn
look.

[Arrows and lines](arrows.html) · [Boxes, braces and blobs](enclosures.html) · [Hand-drawn style](sketch.html)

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

Each click can reveal an element, move it across the slide or animate a word as if you were writing
it by hand.

[Showing things one click at a time](fragments.html) · [Animations](animations.html)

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

Record your voice, camera feed and actions on the slides. Play the recording on the deck itself or
save it as a video. You can also share the slides as a PDF or a web page.

[Recording a talk](recording.html) · [Exporting: PDF, web pages and videos](exporting.html)

Press R and allow microphone access when prompted. Say a few words and press D to draw on the
slide. Press R again to stop recording, then choose ▶ Talk to play it back.

```zoomdown without=none code=hidden caption="Try the camera and recording controls on this slide."
::: slide {#rec width=20}
# Try the recording controls

**C** shows the camera, **R** records a talk, and a **Talk** button then plays it back. **P** prints the deck to a PDF, and **X** exports it.
:::
```
