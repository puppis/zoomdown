---
title: Groups
description: Position, reveal, resize and move several elements as a single group.
---

<a class="try" href="tour.html#slide=groups">Open in the tour ↗</a>

Group elements that belong together, such as a formula and its caption, the parts of a drawing or
several paragraphs. When you move the group, everything inside moves with it.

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

Start a group with `::: group` and end it with `:::`. Here we place a caption below a formula, then
position the whole group to the right of the paragraph.

A group follows the flow by default. You can [position it](positioning.html) like any other element
and use its name to place other elements beside it.

## Coordinates inside a group

Each group has its own **origin**. Inside the group, `x=0 y=0` always means its top-left corner.
Set `x` and `y` on the group to place that origin on the slide.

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

Both groups use the same internal coordinates. Moving the origins places two copies of the drawing
at different points on the slide.

Elements without an explicit position flow down from the group’s origin.

### Draw a group smaller or larger: scale

Use `scale` to resize the entire group. For example, `scale=0.5` halves every dimension while
keeping the origin fixed. You can draw at a convenient size and shrink the result to fit.

```markdown
::: group {x=10 y=1 scale=0.5}
[A]{x=0 y=0 color=BLUE}

[B]{x=3 y=0 color=RED}
:::
```

## The width of a group

Text wraps at the group’s `width`. If you omit it, text uses the width of the slide’s flow. Set a
narrower width when placing a group beside another element.

```markdown
::: group {right-of=#intro width=5}
**A remark**

A longer sentence, which wraps five units from the left edge of the group.
:::
```

## Show a group on a click

With `step=1`, the group appears on the first click. Elements inside it can have later steps of
their own. Elements with no step or with an earlier step appear with the group.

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

With [sequential steps](fragments.html#number-the-clicks-by-the-order-of-the-text), counting starts
at the group’s step, continues through its elements and resumes after the last one.

## The same text settings for every element of a group

Set `font-size`, `font` or `color` on a group to give its elements a default. Individual elements
can override each setting. Layouts such as `::: stack` and `::: grid` work the same way. Here one
setting makes the entire list smaller.

```markdown
::: group {font-size=22 color=BLUE}
- Client-server
- Peer-to-peer
:::
```

## Refer to the elements of a group

Names must be unique across a slide, even in separate groups. If you copy a group on the same
slide, rename the elements in the copy. You can reuse names on other slides.

An element outside a group can refer to an element inside it. For example, `[a
caption]{below=#formula}` works even if `#formula` is inside a group.

Elements can refer to one another within a group. To refer to an element outside the group,
position the group with `x` and `y` and omit `anchor`, `scale` and `angle`.

```zoomdown caption="A title on the left and a two-line legend on the right, the legend's first line level with the title."
::: slide {#legend width=16 height=2.6}

## Results {#title}

::: group {x=10 y=1.5}
[blue: measured]{top-aligned=#title color=BLUE}

[red: predicted]{color=RED}
:::

:::
```

The group starts at `x=10 y=1.5`. Its first line aligns with the top of the title outside the
group. The second line follows the first.

See [`::: group`](manual-markup.html#group) for all options and the rules for references across
groups.
