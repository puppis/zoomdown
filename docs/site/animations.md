---
title: Animations
description: Move, rotate, scale, recolor and fade elements, play named effects, morph one element into another, follow paths, make geometry tremble, and move child viewports.
---

<a class="try" href="tour.html#slide=animations">Open in the tour ↗</a>

```markdown
[[animate: #ball, step=1, x=14.5, run-time=1.2, rate=ease-in-out, anchor=center]]
[[animate: #card, step=2, angle=0.4, scale=1.3, color=ORANGE, opacity=0.6]]
[[effect: indicate #before, step=3, color=GOLD_E]]
[[transform: #before -> #after, step=4, run-time=1]]
[[move-along: #ball, step=5, path=#orbit, run-time=2, rate=linear]]
[[animate: #satellite, step=6, at=center:(15.5,8.1), angle=-0.3, run-time=1.5]]
[[include: #satellite at=center:(13.5,8.1) width=4 step=7 preview=true]]
```

Animation directives play at a numbered step together with the fades of that step. They share
`run-time`, `lag` and `rate`; targets must be visible at that step, and a target may be changed
only once per step.

## animate

`[[animate: #id, step=N, …]]` interpolates toward a target state:

| Attribute | Meaning |
| --- | --- |
| `x`, `y` | move the element's anchor (`anchor=` picks another point) |
| `at=` | move the anchor onto another element's anchor or a point, as in [Positioning](positioning.html) |
| `dx`, `dy` | add an offset to the move |
| `angle` | rotate by that many radians about the center |
| `scale` | scale by that factor about the center |
| `opacity`, `color` | final values |

The ID may name an **included slide**: its viewport then moves, rotates or scales, and the whole
subtree follows, as in the tour where a child is slid and tilted before it is visited. A child is
invisible until its first visit, so give its include `preview=true` when it is animated earlier:
the move is then seen, instead of the child appearing already moved when it is entered.

## effect

`[[effect: name #id, step=N, …]]` plays an engine effect without changing visibility:

`indicate`, `wiggle`, `circumscribe`, `flash`, `focus`, `grow`, `shrink`, `write`, `create`,
`uncreate`, `draw`, `wave`. `color` and `scale` tune the ones that take them. Any other name is
an effect of the deck's own, `effects/<name>.ts` next to the Markdown, a module that returns an
animation of the engine; the tour's `pulse` is one. [Extending a deck](extending.html#effects)
shows how to write one.

## transform

`[[transform: #a -> #b, step=N]]` morphs a visible element into a hidden one, which becomes the
visible element afterwards, so later `hide`/`show` directives address the new element. Give the
target `step=N` for the transform's own step: the morph then reveals it instead of a fade. Works
best between formulas and shapes. `copy=true` moves a copy of the element into the target instead,
and the element stays where it is, still shown. A copy does not change the element, so the same step
may also transform it elsewhere, copy it again or hide it:

```markdown
[[transform: #runs -> #runs-case1, step=2, copy=true]]
```

## move-along

`[[move-along: #id, step=N, path=#shape]]` moves an element along a shape, a circle, an arc, a
polyline, a polygon, a rectangle or an ellipse; `rotate=true` turns it along the path.

## tremble

`tremble=` is an attribute of shapes, [icons](icons.html), connections, attachments (braces,
[boxes and blobs](enclosures.html)), formulas, groups, tables and charts rather than a directive: it makes the
points of the element's vector geometry vibrate, a few times per second jumping to new nearby
positions, with nearby points moving together so that outlines quiver like a line in an animated
sketch. The geometry is exact again whenever the vibration stops.

| Value | Trembles |
| --- | --- |
| `tremble=true` | from the element's appearance on |
| `tremble=N` | from step N on |
| `tremble=N-M` | from step N until step M, like `step=N hide=M` |

`tremble-amplitude` (0.04 logical units by default) sets the largest displacement and
`tremble-rate` (12 per second) how often the points jump. Several elements may tremble at once,
and `tremble` pairs naturally with `sketch=true`.

A trembling stop behaves like `play=loop`: the step's fades and animations play once, the deck
advances by itself into a looping clip, and the next click leaves the loop. The left key jumps
over such loops instead of playing them backwards.

```markdown
[[blob: #a #b, #focus, buff=0.4, color=RED, sketch=true, step=2, tremble=2-4]]
[[icon: server #api at=center:(8,4.5) tremble=true tremble-amplitude=0.06]]
```

## Rates

`rate=` takes `smooth` (default), `linear`, `rush-into`, `rush-from`, `there-and-back`,
`ease-in`, `ease-out`, `ease-in-out`.

## Sequencing

Changes of one step run in parallel; `lag` staggers them and `run-time` sets each duration.
`[[next: step=N]]` chains steps without clicks. Group members cannot be animated individually;
animate the [group](groups.html).

> **Note** Every directive compiles to an engine animation played by the same machinery as the
> fades, so clips, snapshots, outline jumps, replay and reverse playback treat them alike.
