---
title: Groups
description: Several elements made into one: placed, shown and moved together, with coordinates of their own.
---

<a class="try" href="tour.html#slide=groups">Open in the tour ↗</a>

A group makes several elements into one. You place the group, and everything in it comes along.
Groups are handy for a formula with its caption, a small drawing made of parts, or a block of text
that you want to move as a whole.

## Make several elements into one

```zoomdown caption="A paragraph on the left; right of it, a formula with a blue caption under it, placed together as one group."
::: slide {#group width=16 height=2.5}

The theorem of Pythagoras relates the three sides of a right triangle. {#intro width=7}

::: group {right-of=#intro}
$$ a^2 + b^2 = c^2 $$ {#formula}

[the theorem of Pythagoras]{below=#formula color=BLUE}
:::

:::
```

`::: group` opens the group and `:::` closes it. Inside, elements are written as on a slide: here
a formula, and a caption placed under it. Then the whole group is placed once, right of the
paragraph.

A group is placed like any element: in the flow when it says nothing about its place, or in any
of the ways of [Placing elements](positioning.html). Other elements can be placed next to it, by
its name.

## Coordinates inside a group

Inside a group, positions are measured from the group's own top-left corner, called its **origin**:
`x=0 y=0` is the origin, wherever the group stands. `x` and `y` on the group itself place its
origin on the slide.

```zoomdown caption="The same three texts twice: a blue A and a red B side by side with a line under them, at two places of the slide."
::: slide {#local width=16 height=4}

::: group {x=1 y=1}
[A]{x=0 y=0 color=BLUE}

[B]{x=3 y=0 color=RED}

[A at x=0 and B at x=3]{x=0 y=1}
:::

::: group {x=9 y=2}
[A]{x=0 y=0 color=BLUE}

[B]{x=3 y=0 color=RED}

[the same, elsewhere]{x=0 y=1}
:::

:::
```

The two groups hold the same elements at the same coordinates. Placed at two points of the slide,
they show the same thing twice.

The elements of a group that have no place of their own follow one another from its origin down,
as on a slide.

### Draw a group smaller or larger: scale

`scale` changes the size of everything in a group. With `scale=0.5`, the group is drawn half as
large, and its origin stays where it is. So a drawing can be written in large, comfortable units
and still fit in a small place:

```markdown
::: group {x=10 y=1 scale=0.5}
[A]{x=0 y=0 color=BLUE}

[B]{x=3 y=0 color=RED}
:::
```

## The width of a group

The texts of a group wrap at the group's `width`. Without one, they wrap at the width of the
slide's flow, which may be too wide for a group placed beside something else:

```markdown
::: group {right-of=#intro width=5}
**A remark**

A longer sentence, which wraps five units from the left edge of the group.
:::
```

## Show a group on a click

`step=1` on a group shows all of it at the first click. The elements inside can have steps of
their own. Each one shows in its group at its own click, but never before the group: an element
with no step, or with a step that comes before the group's, shows with the group.

```zoomdown caption="Click 1 shows the question; click 2 shows the group with its first two lines; click 3 shows the red line."
::: slide {#group-steps width=16 height=4.5}

The question comes first. {step=1}

::: group {step=2}
This line has no step: it comes with its group.

[This line has step=1, but it waits for its group.]{step=1 color=BLUE}

[This line has step=3: it comes last.]{step=3 color=RED}
:::

:::
```

| Click | What shows |
| --- | --- |
| 1 | the question |
| 2 | the group, with its first line (no step) and the blue line (`step=1`) |
| 3 | the red line (`step=3`) |

With steps that follow the order of the text, explained in
[Steps and animation](fragments.html#number-the-clicks-by-the-order-of-the-text), the elements of a
group count on from the group's step, and what comes after the group goes on from the last of them.

## The same text settings for every element of a group

`font-size`, `font` and `color` on a group pass to every element in it that does not set its own. A layout container, such as a `::: stack` or a `::: grid`, passes them on in the same way. A list in a smaller size needs no attribute on each item:

```markdown
::: group {font-size=22 color=BLUE}
- Client-server
- Peer-to-peer
:::
```

## Refer to the elements of a group

Every element of a slide has a name of its own, in its groups too: two elements of one slide
cannot have the same name, even in two different groups. So when you copy a group to draw it twice
on a slide, rename the elements of the copy. Two different slides may use the same names.

Elements outside a group can be placed next to the elements inside it, by their names:
`[a caption]{below=#formula}` works even when `#formula` is in a group.

An element inside a group can refer to the other elements of its group. It can refer to an element
outside the group too, when the group is placed by `x` and `y`, with no `anchor`, `scale` or
`angle`:

```zoomdown caption="A title on the left and a two-line legend on the right, the legend's first line level with the title."
::: slide {#legend width=16 height=2.6}

## Results {#title}

::: group {x=10 y=1.5}
[blue: measured]{top-aligned=#title color=BLUE}

[red: predicted]{color=RED}
:::

:::
```

The group stands at `x=10 y=1.5`. Its first line refers to the title, outside the group, so its
top moves up in line with the top of the title. The second line follows it, as in any group.

The markup manual has every option of a group, and the exact rule for names across its border:
[::: group](manual-markup.html#group).
