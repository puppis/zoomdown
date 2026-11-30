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

A `::: group {#id …}` container holds elements, shapes, connections, attachments and nested
groups (no includes, subslides or directives).

## Local coordinates

Members are laid out in the group's own coordinates: flow starts at the local origin, explicit
coordinates and `at=` are local, `y` downward from the origin as on a slide, and members may reference the members of their group and of the
groups inside it, not elements outside it. Elements outside a group may reference its members, at
any depth, by their ids (`[caption]{below=#member}`): they wait for the group to be placed and see
each member where the group put it.
Member IDs without an explicit `#id` are prefixed with the group ID (`automaton.element-2`).

## One element of the slide

The group is then a single element: `x`, `y` place its `origin` (the local `(0,0)`) unless
`anchor=` names a bounding-box point such as `center`; relative constraints, `at=`, `dx`/`dy`, `width` (the
members' wrapping width), `opacity`, `step`, `hide`, `focus-only` and `enter`/`exit` apply to the
whole. A group can be an `at=` or relative reference, an arrow endpoint, a brace or box target, and
the target of an [animation](animations.html).

Members cannot carry `step`, `hide`, `focus-only` or `play`, and `show`/`hide`/`animate`
directives cannot target them: animate the group.

`font-size`, `font`, `color` and `line-height` on a group pass to its members, nested groups
included, that take them and do not set their own, as CSS inherits them; a shape takes the color
only. A list in one size needs no style on every item:

```markdown
::: group {#models below=#in-practice font-size=22.5 step=2}
- Client-server
- Peer-to-peer
:::
```
