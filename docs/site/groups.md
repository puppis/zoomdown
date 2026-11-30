---
title: Groups
description: Several elements laid out in their own coordinates and handled as one element of the slide.
---

<a class="try" href="tour.html#slide=groups">Open in the tour ↗</a>

```markdown
::: group {#automaton x=10 y=5 step=1}
[[circle: #q0 at=center:(0,0) radius=0.6 color=BLUE]]
[$q_0$]{at=#q0.center anchor=center}
[[circle: #q1 at=center:(3,0) radius=0.6 color=BLUE]]
[$q_1$]{at=#q1.center anchor=center}
[[arrow: #q0 -> #q1, #t, label="$a$"]]
:::

[[box: #automaton, #gbox, buff=0.3, color=GREEN, step=2]]

::: group {#legend below=#automaton left-aligned=#automaton buff=0.9}
[[dot: #k1 at=center:(0,0) color=BLUE]]
[a state]{at=#k1.right anchor=left-baseline dx=0.2}
:::
```

A `::: group {#id …}` container holds elements, shapes, connections, attachments, nested groups
and includes, each with steps of its own if it likes, and directives, which play on the slide's
timeline.

## Local coordinates

Members are laid out in the group's own coordinates: flow starts at the local origin, explicit
coordinates and `at=` are local, `y` downward from the origin as on a slide. Inside the group,
`#TOP`, `#TOPLEFT` and `#TOPRIGHT` name the top of its frame, `width` wide (the members' wrapping
width); a group that gives a `height` has `#BOTTOM`, `#LEFTMOST`, `#RIGHTMOST`, `#CENTER` and the
bottom corners too. `scale=` sets the size of one of its units in the slide's, about its origin:
`scale=0.5` draws a diagram written in its own units half as large.

Members may reference the members of their group and of the groups inside it. They may reference
what is outside the group too, when the group stands by its origin at a point given before its
members are placed: `x` and `y`, or `at=` a point or an element, with no other anchor, no
relative placement, no `scale` and no `angle`. The group is then made after what its members
reference, its members placed against it:

```markdown
[[rectangle: #server x=1 y=6 width=3 height=1.5]]

::: group {#client x=10 y=5}
[[circle: #c at=center:(0,0) radius=0.5]]
[[arrow: #c -> #server, label="request"]]
[the client's request]{below=#server left-aligned=#server}
:::
```

Elements outside a group may reference its members, at any depth, by their ids
(`[caption]{below=#member}`): they wait for the group to be placed and see each member where the
group put it.
Member IDs without an explicit `#id` are prefixed with the group ID (`automaton.element-2`).

## One element of the slide

The group is then a single element: `x`, `y` place its `origin` (the local `(0,0)`) unless
`anchor=` names a bounding-box point such as `center`; relative constraints, `at=`, `dx`/`dy`, `width` (the
members' wrapping width), `opacity`, `step`, `hide`, `focus-only` and `enter`/`exit` apply to the
whole. A group can be an `at=` or relative reference, an arrow endpoint, a brace or box target, and
the target of an [animation](animations.html).

## Steps, directives and includes inside

A member takes `step`, `hide`, `enter`, `exit`, `play` and the timing options as any element: it
shows in its group at its step, the group staying one element of the slide, and hides at its
`hide`. One whose step is not later than the group's shows with the group; none shows while the
group is hidden. With sequential steps the members count on from the group's step, and the
elements after the group go on from the last of theirs. Directives may target members, and may
be written inside the group: they play on the slide's timeline. `focus-only` is the group's alone.

An include in a group stands in its frame and moves, turns and fades with it; the camera finds
its view where it is when the slide is visited, once the group shows, and it shows no preview
before the group does. A slide written in code stands at its slide's top level.

```markdown
::: group {#network x=4 y=2 step=1}
[[circle: #a at=center:(0,0) radius=0.4]]
[[circle: #b at=center:(3,0) radius=0.4 step=2]]
[[arrow: #a -> #b, step=3]]
[[include: #routing at=top:#b.bottom width=3 step=4]]
[[animate: #b, step=5, dy=1]]
:::

[[animate: #network, step=6, x=8]]
```

`font-size`, `font`, `color` and `line-height` on a group pass to its members, nested groups
included, that take them and do not set their own, as CSS inherits them; a shape takes the color
only. A list in one size needs no style on every item:

```markdown
::: group {#models below=#in-practice font-size=22.5 step=2}
- Client-server
- Peer-to-peer
:::
```
