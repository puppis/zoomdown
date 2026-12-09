---
title: A quick tour
description: The main things ZoomDown does, each shown live with the markup that produces it.
---

<a class="try" href="tour.html">The tour deck ↗</a>

Every deck on this page is the real player. Click one to give it the focus, then move with →
and ← or with its buttons; the markup under a deck is all it takes to write it.

## A PDF, as it is

<a class="try" href="tour.html#slide=feat-pdf">This chapter in the tour ↗</a>

ZoomDown opens a PDF directly: a paper, a poster, slides typeset elsewhere. Each page is a
slide, the pages are visited first to last with a cut between them, the bookmarks name them in
the outline, and the text stays sharp at any zoom because pages are drawn at the density of the
screen. The pen, the spotlight, recording and printing work on a PDF as on any deck.

```zoomdown src=live/slides.pdf without="camera record screen print"
```

```bash
zoomdown serve paper.pdf          # present it
zoomdown build paper.pdf -o out   # export a page that plays it
```

## Plain slides, in a row

<a class="try" href="tour.html#slide=feat-plain">This chapter in the tour ↗</a>

A deck of your own is a `.zd` file of `::: slide` containers. Slides that include no other
slide are simply visited in order, with cuts and no animation, like the pages of a document.

```zoomdown
::: slide {#one}
# One

Three plain slides, visited in order.
:::

::: slide {#two}
# Two

With prose, **emphasis**, `code` and $\sum_{n\ge1} n^{-2} = \pi^2/6$.
:::

::: slide {#three}
# Three

- Lists
- as usual
:::
```

## Slides as a tree

<a class="try" href="tour.html#slide=feat-tree">This chapter in the tour ↗</a>

An `[[include: #id …]]` places one slide inside another, as a viewport with a position and a
size. The camera zooms into each child in turn, goes from a child straight to its next sibling,
and zooms back out after the last one. Here a root has two children and the second child has a
child of its own: first child, next sibling, then down again.

```zoomdown
::: slide {#talk width=20}
# A talk as a tree

[Two children, placed as viewports; the second has a child of its own.]{#intro x=1 y=3.225 width=18 font-size=20 color=GRAY}

[[rectangle: #f1 at=center:(5,7.125) width=8 height=4.5 color=GRAY stroke-width=1]]

[[include: #first at=center:(5,7.125) width=8 preview=true]]

[[rectangle: #f2 at=center:(15,7.125) width=8 height=4.5 color=GRAY stroke-width=1]]

[[include: #second at=center:(15,7.125) width=8 preview=true]]
:::

::: slide {#first}
## First child

Visited first; the camera then goes straight to the sibling. {font-size=24}
:::

::: slide {#second}
## Second child

[[rectangle: #f3 at=center:(11,6) width=7 height=3.94 color=GRAY stroke-width=1]]

[[include: #detail at=center:(11,6) width=7 preview=true]]

This one has a child of its own. {x=0.65 y=3.1 width=7 font-size=24}
:::

::: slide {#detail}
### A detail of the second child

The last stop; then the camera zooms back out, twice. {font-size=22}
:::
```

## Spotlight and laser

<a class="try" href="tour.html#slide=feat-spotlight">This chapter in the tour ↗</a>

Hold **Shift** while moving the pointer for a red laser dot; the `L` key (or the Pointer
setting) turns it into a spotlight, which dims everything but a circle around the pointer.
Shift + scroll resizes either, and Shift + drag draws marks (red with the laser, yellow with the
spotlight), which fade out a few seconds after Shift is released. Both work on any deck, including a PDF, and are recorded with a talk. Try it on the deck below.

```zoomdown code=hidden
::: slide {#spot width=20}
## Spotlight and laser

Hold **Shift** while moving the pointer over this slide: a laser dot follows it, and a drag leaves marks that fade once Shift is released. **L** switches between the laser and a spotlight, and Shift with the mouse wheel (or a two-finger scroll) changes the size; the settings (⚙, or the comma key) offer the same choices.

[Where does this term come from?]{#q x=4 y=6.625 font-size=26}

[$\displaystyle \frac{\partial L}{\partial \dot q} - \frac{\partial L}{\partial q} = 0$]{#eq x=11 y=6.625 font-size=30}
:::
```

## Pen, tablet and whiteboard

<a class="try" href="tour.html#slide=feat-pen">This chapter in the tour ↗</a>

**D** turns the pen on: a drag draws on the slide in the chosen color (keys 1 to 5), with
pressure from a pen or an Apple Pencil, and the strokes stay with the slide. A tablet or an iPad
pairs with the player as a drawing pad (Settings → Tablet), so you write on it and the audience
sees the slide: pressure, palm rejection, erasing with a finger. **W** opens the whiteboard, an
infinite canvas of its own that keeps what you wrote and comes back when you need it again;
⌘S saves it beside the deck, which brings it back the next time the deck opens.

```zoomdown code=hidden
::: slide {#ink width=20}
## Pen and whiteboard

Press **D** and draw on this slide; the keys **1** to **5** (or the dots in the footer) pick the color, and ⌘Z or Ctrl+Z takes a stroke back. Press **W** for the whiteboard, an infinite canvas that scrolls with the arrows and keeps your notes.

[Annotate this: $x^2 + y^2 = r^2$]{#note x=4 y=7.125 font-size=30}
:::
```

## Camera, recording and video

<a class="try" href="tour.html#slide=feat-recording">This chapter in the tour ↗</a>

The camera (C) shows you next to or over the slides, as a picture in a corner or full screen.
A recording (R) keeps the whole talk: your voice, the camera and every move on the deck,
strokes included; it plays back on the deck itself, where it stays navigable, and exports as a
plain video file. A shared screen (S), another application say, can be filmed as part of the
talk, beside the camera, and once the screen is shared the filming is automatic: leaving the deck
for another application, workspace, tab or live page films the screen, and coming back stops it.
With ffmpeg on the computer a talk is also rendered off the clock, faster than real time, into
one MP4 file. The deck below has these controls on; each asks the browser for permission
the first time.

```zoomdown without=none code=hidden
::: slide {#rec width=20}
## Camera and recording

The **Camera** button (C) shows the camera, **Record** (R) starts a talk (voice, camera and the deck), **Screen** (S) shares a screen or a window, filmed as a stream of its own whenever the deck loses the focus and until it gets it back, the computer's sound coming with the share where the browser offers it. A recorded talk appears beside the Record button as a **▶ Talk** button, plays back on the deck and exports as a video; **Print** (P) writes the deck to a PDF, and **Export** (X) makes a video of a talk, or a web page of the deck where a preview server shows it.
:::
```

## Formulas, diagrams and animation

<a class="try" href="tour.html#slide=feat-math">This chapter in the tour ↗</a>

Formulas are LaTeX, inline or displayed, rendered by MathJax and zoomable like everything else.
Diagrams are directives: arrows between elements, boxes and blobs around them (a blob flows
around each element it is given, here five stars and their lines), icons, braces, and any of
them hand-drawn with `sketch=true`. Animations are directives too: elements move,
grow, change color, morph into one another, get highlighted,
or are written stroke by stroke in the bundled handwriting face, one step per click. The deck
below has three slides: a formula, a diagram, and five steps of motion.

```zoomdown
::: slide {#formula width=20}
## A formula and its parts

[$\displaystyle \int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}$]{#gauss x=6 y=4.425 anchor=center font-size=40}

[[box: #gauss, #gbox, buff=0.3, corner-radius=0.15, color=TEAL]]

[Gaussian integral]{#label x=6 y=7.425 anchor=center font-size=24 color=TEAL}

[[arrow: #label -> #gauss, #why]]

[Inline math shares the baseline of its line: $e^{i\pi} + 1 = 0$, and a display formula stands alone.]{#inline x=1 y=9.225 width=18 font-size=20 color=GRAY}
:::

::: slide {#diagram width=20}
## Arrows, blobs and hand-drawn shapes

[Source]{#src x=4 y=4.125 anchor=center font-size=28}

[Sink]{#dst x=14 y=4.125 anchor=center font-size=28}

[[arrow: #src -> #dst, #flow, label="flow"]]

[[rectangle: #hr at=center:(3.5,7.825) width=3.4 height=1.8 color=BLUE_E fill-opacity=0.5 sketch=true]]

[[circle: #hc right-of=#hr buff=1.5 radius=0.9 color=GREEN_E fill-opacity=0.6 fill-style=cross-hatch sketch=true]]

[[arrow: #hr -> #hc, #ha, sketch=true]]

[[dot: #s1 at=center:(10.6,6.725) radius=0.16 color=GOLD_E]]
[[dot: #s2 at=center:(11.56,7.585) radius=0.24 color=GOLD_E]]
[[dot: #s3 at=center:(12.52,6.625) radius=0.16 color=GOLD_E]]
[[dot: #s4 at=center:(13,8.425) radius=0.16 color=GOLD_E]]
[[dot: #s5 at=center:(11.2,9.025) radius=0.16 color=GOLD_E]]

[[line: #s1 -> #s2, #e1, color=GOLD_E, stroke-width=1]]
[[line: #s2 -> #s3, #e2, color=GOLD_E, stroke-width=1]]
[[line: #s3 -> #s4, #e3, color=GOLD_E, stroke-width=1]]
[[line: #s4 -> #s5, #e4, color=GOLD_E, stroke-width=1]]
[[line: #s5 -> #s2, #e5, color=GOLD_E, stroke-width=1]]

[[blob: #s1 #s2 #s3 #s4 #s5, #cloud, buff=0.6, color=ORANGE]]

[[icon: database #store at=center:(16.3,7.825) size=1.4 color=GOLD_E label="an icon" label-side=right]]

[[brace: #store, #sb, side=bottom, label="a brace", color=GRAY]]
:::

::: slide {#motion width=20}
## Motion, one step per click

[A point moves]{#mover x=2 y=4.125 font-size=28}

[[animate: #mover, dx=6, step=1]]

[[animate: #mover, dy=1.6, scale=1.3, color=RED, step=2]]

[[effect: indicate #mover, step=3]]

[Before]{#before x=12 y=4.125 font-size=28}

[After]{#after x=12 y=4.125 font-size=28 color=TEAL step=4}

[[transform: #before -> #after, step=4]]

[Written by hand]{#written x=2 y=8.625 font=Zeyada font-size=44 enter=write step=5}
:::
```

## And then

- [Getting started](getting-started.html): install, open a deck, export it, set up your editor.
- [Your first deck, stage by stage](first-deck.html): a notebook that builds a deck one cell at
  a time, which you can edit and run in the browser.
- [The player](player.html): everything the controls do, from keys to recordings.
- [The tour deck](tour.html): this tour again, as a presentation, with the markup of every
  chapter next to its result.
