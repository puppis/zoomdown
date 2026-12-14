---
title: Showing things one click at a time
description: Reveal or hide elements, time each step, skip details and preview a child slide’s title before zooming in.
---

<a class="try" href="tour.html#slide=fragments">Open in the tour ↗</a>

To introduce one idea at a time, reveal elements on successive clicks. Each click advances one
**step**. In [Your first deck](first-deck.html) you used `step=1`. Here you’ll learn to control a
whole sequence.

A step can also visit a child slide. See [Change the order of
visits](slides.html#change-the-order-of-visits) to schedule a visit with `step`.

## Show an element on a click

By default, an element appears as soon as the slide opens. Add `step=` and a number to delay it.
ZoomDown plays the lowest number first, followed by the next lowest and so on. In this example,
`step=1`, `step=2` and `step=3` correspond to the first three clicks.

```zoomdown caption="A title, then one item of the list at each click."
::: slide {#tea}
## How to make tea

1. Boil the water {step=1}
2. Put the tea in the pot {step=2}
3. Wait three minutes {step=3}
:::
```

Click the example and press → three times. Each click adds one item to the list.

- Each slide has its own sequence of steps.
- Elements with the same step number appear together.
- Only the order matters. With just `step=1` and `step=5`, the second element appears on the second
  click. Gaps let you insert more steps later.
- ZoomDown reserves space for hidden elements, so nothing else moves when they appear.

A step on a group, `::: stack` or `::: grid` reveals its contents together. Elements with later
steps wait their turn. An [animated image or video](images.html#animated-gif-png-and-webp-pictures)
with `play` starts when it appears.

The source order determines which elements appear on top, regardless of step numbers. To put a
colored box behind text, write the box first.

### Step numbers, clicks and the counter of the player

Keep these three numbers separate.

| What | Counts | In a slide with `step=1` and `step=5` |
| --- | --- | --- |
| the number you write, `step=5` | nothing: it only sets the order | 1 and 5 |
| the clicks of a slide | the different numbers of the slide | 2 clicks |
| the counter at the bottom of the player | every step of the whole deck | goes on from the slides before |

The counter beside the arrows in the footer counts steps across the whole deck. It includes the
start of each slide, every click and each zoom into or out of a child. In the tea example, the
counter starts at 1 / 4 and reaches 4 / 4 after three clicks. In a longer talk, the third click on
a slide might be step 12 of 40.

## Hide an element on a click

Use `hide=2` to hide an element at step 2. You can combine `step` and `hide`. For example, `step=1
hide=3` reveals an element at step 1 and hides it at step 3.

```zoomdown caption="The first click shows a guess, the second replaces it with the answer."
::: slide {#prime}
## Is 91 a prime number?

It looks like one. {step=1 hide=2}

No: 91 = 7 × 13. {step=2}
:::
```

The first line appears at the first click. At the second click it fades out, while the answer
fades in.

To reveal or hide the same element several times, name it and use a separate directive for each
change.

```markdown
[[show: #note step=4]]
[[hide: #note step=6]]
```

If you try to show a visible element or hide one that’s already hidden, the preview flags the line.

## Choose how an element appears and disappears

Elements fade in and out by default. Choose a different entrance with `enter=` or a different exit
with `exit=`.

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

For `exit=`, choose `fade` (the default), `shrink` to shrink the element toward its center, or
`uncreate` to erase its outline. Try `write`, `create`, `draw` and `uncreate` on formulas and
shapes to see how they trace individual lines.

## Make an appearance slower or later

<a class="try" href="tour.html#slide=anchors">Open in the tour ↗</a>

A fade lasts 0.35 seconds by default. Set `run-time=2` for a two-second fade or `lag=1` to delay
the start by one second. All delays start at the click. To reveal several elements in sequence with
one click, give each a longer delay.

```zoomdown caption="One click: the first line fades in at once, the second one second later, the third two seconds later and slowly."
::: slide {#timing}
## One click, three entrances

This line comes at once. {step=1}

This one starts one second after the click. {step=1 lag=1}

This one starts two seconds after the click and takes two seconds. {step=1 lag=2 run-time=2}
:::
```

One click starts the sequence. The table shows the timing of each fade relative to that click.

| Line | Starts | Ends |
| --- | --- | --- |
| the first | at once | after 0.35 seconds |
| the second, `lag=1` | after 1 second | after 1.35 seconds |
| the third, `lag=2 run-time=2` | after 2 seconds | after 4 seconds |

If the third line also had `lag=1`, it would fade in with the second. To change the default fade
duration for the whole deck, set `animation-time` in seconds under `layout:` in the deck settings.

## Go on to the next step without a click

Use `[[next: step=N]]` to advance automatically when step N finishes. In this example, one click
plays three steps.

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

Use `[[next: step=0]]` to start the first step as soon as the slide opens. If step N includes a
visit to a child, the presentation advances after the visit.

## Leave a step out

To shorten a talk without deleting content, use `[[skip-next: step=N]]`. It skips whatever follows
step N, whether that’s a step, a visit to a child or the return to the parent.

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

Skipping a step cancels all its changes. Hidden elements stay hidden, visible ones stay visible and
nothing moves. Later steps start from that state.

Skipping a visit also skips all the child’s descendants. At the end of a child slide, `skip-next`
skips the return to the parent, just like [`skip-return` on the
include](slides.html#go-straight-on-or-zoom-back-out-after-a-child). See [`[[next]]` and
`[[skip-next]]`](manual-markup.html#next-and-skip-next) for details.

## Number the clicks by the order of the text

If you usually reveal elements in source order, turn on sequential steps in the deck settings.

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

In this mode, an element without `step` appears with the previous element. Use `step=+` to wait for
the next click. Here the first line and both list items appear on the first click. The last line
appears on the second. Insert another `step=+` and later steps adjust automatically.

| Written | The element |
| --- | --- |
| no `step` | appears together with the element before it; at the top of a slide, from the start |
| `step=+` | appears one click after the element before it |
| `step=3` | appears with the step numbered 3, and so do the elements after it that have no step |
| `hide=+` | disappears one click after it appeared |

An include without `step` is visited one click after the element before it.

## Show a child slide's title before its visit

By default a child’s tile stays empty until the visit. Use `preview` on the include to show the
child from the start. To reveal just the title one click before zooming in, add `step=-1` to the
heading on the child slide.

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

The first click reveals the title in the tile. The second zooms into the child and reveals the
rest. The title’s position and size are relative to the child, so it scales with the tile.

Parent elements scheduled for the visit appear with the title. In sequential mode this includes a
label written after the include without a `step`. To reveal the label after the visit, add
`step=+`.

## Show something only when its slide fills the screen

<a class="try" href="tour.html#slide=focus">Open in the tour ↗</a>

Add `focus-only` to show an element only when the camera is on its slide. It fades in on arrival
and fades out as the camera moves to the parent or a child. It never appears in the parent’s tile.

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

For example, put `focus-only` on a slide-sized rectangle to hide the parent behind the current
slide while leaving the tile transparent in the overview. ZoomDown draws these elements behind the
other content. The camera controls their visibility, so you can’t combine `focus-only` with `step`
or `hide`.

## All the options

The markup manual has every attribute of steps, with every rule: [Steps and
motion](manual-markup.html#steps-and-motion).
