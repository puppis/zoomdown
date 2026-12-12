---
title: Showing things one click at a time
description: Show and hide elements on a click, choose how they appear and how fast, go on without a click, leave a step out, number the clicks by the order of the text, show a child slide's title before its visit, and show decorations only when a slide fills the screen.
---

<a class="try" href="tour.html#slide=fragments">Open in the tour ↗</a>

A slide does not have to show everything at once. Its elements can wait for a click, so that the
audience reads one point at a time and listens to you in between. Each click is a **step** of the
slide. [Your first deck](first-deck.html) showed the idea with `step=1`. This page shows how to
decide what each step does.

A step can also visit a child slide. In which order a parent visits its children, and how `step`
on an include changes that order, is explained in
[Change the order of visits](slides.html#change-the-order-of-visits).

## Show an element on a click

`step=` on an element makes it wait for a click on its slide. The numbers give the order of the
clicks: the smallest number comes at the first click, the next one at the second click, and so
on. In the slide below, `step=1` comes at the first click, `step=2` at the second and `step=3` at
the third. An element without `step` is there as soon as the slide appears.

```zoomdown caption="A title, then one item of the list at each click."
::: slide {#tea}
## How to make tea

1. Boil the water {step=1}
2. Put the tea in the pot {step=2}
3. Wait three minutes {step=3}
:::
```

Click the example, then press → three times: the list grows by one item at each click.

- The numbers count the steps of one slide. Every slide starts again from 1.
- Elements with the same number appear together, at the same click.
- Only the order of the numbers matters, not their size. A slide with `step=1` and `step=5` has
  two clicks, not five, and the element with `step=5` appears at the second one. Gaps leave room
  for a step added later.
- An element that waits for its click already has its place on the slide. The elements around it
  do not move when it appears.

A step on a group, or on a `::: stack` or a `::: grid`, shows everything inside it at that click.
A part inside with a later step of its own waits for that step. A picture or a video with `play`,
seen in [Images and videos](images.html#animated-gif-png-and-webp-pictures), starts playing at the
click that shows it.

Elements are drawn in the order they are written, whatever their step: an element written later
lies on top of one written earlier, even if it appears first. To put a colored box behind a text,
write the box before the text.

### Step numbers, clicks and the counter of the player

Three numbers are easy to mix up:

| What | Counts | In a slide with `step=1` and `step=5` |
| --- | --- | --- |
| the number you write, `step=5` | nothing: it only sets the order | 1 and 5 |
| the clicks of a slide | the different numbers of the slide | 2 clicks |
| the counter at the bottom of the player | every step of the whole deck | goes on from the slides before |

The counter, next to the arrows at the bottom of the player, numbers the steps of the whole deck,
one after another: the start of each slide, every click, and every zoom into a child slide and back
out. In the tea example, which is a deck of one slide, it reads 1 / 4 before the first click and
4 / 4 after the third. In a longer deck, the third click of a slide may be step 12 of 40.

## Hide an element on a click

`hide=2` makes an element disappear at step 2, in the order of the numbers as for `step`. An
element can have both: `step=1 hide=3` shows it at step 1 and hides it at step 3.

```zoomdown caption="The first click shows a guess, the second replaces it with the answer."
::: slide {#prime}
## Is 91 a prime number?

It looks like one. {step=1 hide=2}

No: 91 = 7 × 13. {step=2}
:::
```

The first line appears at the first click. At the second click it fades out, while the answer
fades in.

To show an element again later, or to hide it a second time, give it a name and write a line of its
own for each change:

```markdown
[[show: #note step=4]]
[[hide: #note step=6]]
```

Showing an element that is already shown, or hiding one that is already hidden, is a mistake:
the preview says so and names the line.

## Choose how an element appears and disappears

An element fades in when it appears and fades out when it goes. `enter=` chooses another way to
appear, and `exit=` another way to go:

```zoomdown
::: slide {#entrances}
## Ways to appear

This line fades in, as usual. {step=1}

This one grows from its center. {step=2 enter=grow}

$$ a^2 + b^2 = c^2 $$ {step=3 enter=write}

[[circle: #c radius=0.6 color=BLUE step=4 enter=create]]
:::
```

| `enter=` | The element |
| --- | --- |
| `fade` | fades in (the default) |
| `grow` | grows from its center |
| `write` | is written, one stroke after another |
| `create` | is drawn along its outline |
| `draw` | has its outline drawn, then filled |

`exit=` takes `fade` (the default), `shrink`, which shrinks the element into its center, and
`uncreate`, which erases its outline. `write`, `create`, `draw` and `uncreate` look best on
formulas and shapes, which are made of lines.

## Make an appearance slower or later

<a class="try" href="tour.html#slide=anchors">Open in the tour ↗</a>

A fade takes about a third of a second (0.35 seconds). `run-time=2` makes it last 2 seconds
instead, and `lag=1` makes it wait one second before it starts. A delay always counts from the
click, not from the end of the entrance before it. So one click can bring in several elements one
after another, if each waits long enough for the one before to finish:

```zoomdown caption="One click: the first line fades in at once, the second one second later, the third two seconds later and slowly."
::: slide {#timing}
## One click, three entrances

This line comes at once. {step=1}

This one starts one second after the click. {step=1 lag=1}

This one starts two seconds after the click and takes two seconds. {step=1 lag=2 run-time=2}
:::
```

The three lines belong to the same click. Counted from that click, their fades run:

| Line | Starts | Ends |
| --- | --- | --- |
| the first | at once | after 0.35 seconds |
| the second, `lag=1` | after 1 second | after 1.35 seconds |
| the third, `lag=2 run-time=2` | after 2 seconds | after 4 seconds |

With `lag=1` on the third line too, it would start with the second one, and the two would fade in
together. To change the length of every fade of a deck, set `animation-time` under `layout:` in
the deck settings, in seconds.

## Go on to the next step without a click

`[[next: step=N]]` makes the slide go on to the following step by itself, as soon as step N has
played. With one click, the slide below plays three steps in a row:

```zoomdown caption="One click plays Ready, Steady and Go, one after another."
::: slide {#countdown}
## Ready?

Ready... {step=1}

Steady... {step=2}

Go! {step=3}

[[next: step=1]]
[[next: step=2]]
:::
```

`[[next: step=0]]` starts the first step as soon as the slide appears, without waiting for a
click. When step N also visits a child slide, the slide goes on after the visit.

## Leave a step out

`[[skip-next: step=N]]` leaves out what would come after step N: the next step, the next visit of
a child slide, or the zoom back to the parent. This keeps a step in the file while the talk does
without it, for a shorter version of the talk for example:

```zoomdown caption="Two clicks: the first result, then the last one. The detail in between never appears."
::: slide {#short}
## Three results

The first result {step=1}

A detail for a longer talk {step=2}

The last result {step=3}

[[skip-next: step=1]]
:::
```

The second click shows the last result, and the detail never appears.

What is left out never happens at all, not only its animation. Whatever the skipped step would
change stays as the step before left it: an element it would show stays hidden, an element it would
hide stays on the slide, and an element it would move, with the animations of the next page, stays
where it is. The steps after it play as written, starting from that state.

A skipped visit leaves out the child slide and every slide inside it. On the last step of a child
slide, `skip-next` leaves out the zoom back to the parent: the talk goes on from inside the child,
as with `skip-return` on its include, seen in
[Slides and child slides](slides.html#go-straight-on-or-zoom-back-out-after-a-child). The exact
rules are in the markup manual, under [`[[next]]` and
`[[skip-next]]`](manual-markup.html#next-and-skip-next).

## Number the clicks by the order of the text

Numbering every element gets tedious when most of a slide appears in the order it is written. A
deck can ask for the other way of counting, in its deck settings:

```markdown
---
layout:
  steps: sequential
---

::: slide {#round}
## One round

Every node sends a request. {step=+}

- the leader answers,
- the others wait.

The next round starts. {step=+}
:::
```

Now an element without `step` appears together with the element written before it, and `step=+`
means one click after that element. Here the first line and the two items appear at the first
click, and the last line at the second. To add a click in the middle of a slide, add one
`step=+`: the clicks after it move along by themselves.

| Written | The element |
| --- | --- |
| no `step` | appears together with the element before it; at the top of a slide, from the start |
| `step=+` | appears one click after the element before it |
| `step=3` | appears with the step numbered 3, and so do the elements after it that have no step |
| `hide=+` | disappears one click after it appeared |

An include without `step` is visited one click after the element before it.

## Show a child slide's title before its visit

A child slide is empty in its tile until the camera visits it, unless its include says
`preview`. `step=-1` on an element of the child makes that element appear earlier: at a click of
the parent, just before the visit. It suits the child's title, which then announces the tile:

```zoomdown
::: slide {#course}
## The course

[[include: #week-one]]
:::

::: slide {#week-one}
## Week one {step=-1}

Sets, functions and relations.
:::
```

The first click shows the title in the tile, and the second zooms in, where the rest of the child
appears. The title belongs to the child slide: it keeps its place and its size there, so in the
tile it is as small as the tile makes the child.

What the parent shows with the visit appears at the same click as the title. With steps that
follow the source, that is an element written after the include without `step`, such as a label
over the tile. To show it after the visit instead, give it `step=+`.

## Show something only when its slide fills the screen

<a class="try" href="tour.html#slide=focus">Open in the tour ↗</a>

An element with `focus-only` is seen only while its slide fills the screen. It fades in when the
camera arrives on the slide and fades out when the camera leaves, to the parent or into a child.
In the parent's view, the tile shows the slide without it:

```zoomdown caption="The tile shows the first line only; once the camera zooms in, the teal line fades in."
::: slide {#overview}
## Overview

[[include: #detail preview]]
:::

::: slide {#detail}
## The detail

This line is seen in the tile too.

This line is seen only when the slide fills the screen. {focus-only color=TEAL}
:::
```

A common use is a background: a rectangle as large as the slide, with `focus-only`, hides what
lies behind the slide in its parent while the slide fills the screen, and leaves the tile clear in
the parent's view. Elements with `focus-only` are drawn behind the other elements of their slide.
They take no `step` or `hide`: they come and go with the camera.

## All the options

The markup manual has every attribute of steps, with every rule: [Steps and
motion](manual-markup.html#steps-and-motion).
