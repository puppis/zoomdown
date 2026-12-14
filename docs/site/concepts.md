---
title: Slides, child slides and clicks
description: See how the camera moves between slides and how each click advances the presentation.
---

Try each example as you read. Click a slide and press → or ← to move through the presentation.

## A deck is a text file

A **deck** is a presentation. You can present a PDF directly or write a deck in a plain text file
with the extension `.zd`. ZoomDown adds a few features to Markdown.

- Start a slide with `::: slide {#name}` and end it with `:::` on a line of its own.
- Use **directives** in double brackets, `[[…]]`, to add a PDF, another slide or an arrow.
- Put settings called **attributes** in braces, `{…}`, after the element they describe.

When you open the file, ZoomDown turns it into slides. You can do all the writing and drawing in
your text editor.

## Every slide has a size in units

Each slide has a drawing area called the **canvas**. By default it measures 16 **units** across and
9 units high. All sizes and distances use these units. An image 8 units wide fills half the slide
on a laptop or a projector because the player scales the whole canvas to fit the window. For other
screen shapes, see [The size and shape of the
slides](configuration.html#the-size-and-shape-of-the-slides).

For example, `::: slide {#map width=32}` doubles the width. ZoomDown keeps the same proportions, so
the height doubles to 18 units. You can fit more on the slide, but everything looks smaller when
the whole slide fills the screen.

## Slides follow one another

By default, ZoomDown shows slides in the order you write them and cuts directly from one to the
next.

```zoomdown
::: slide {#first}
# The first slide
:::

::: slide {#second}
# The second slide
:::
```

## A slide can show other slides inside it

When one slide appears inside another, the inner slide is the **child** and the outer slide is its
**parent**. The rectangle that holds the child is called a **tile**.

Add `[[include: #name preview]]` to the parent to include the slide with ID `name`. The `preview`
option makes the child visible in its tile from the start.

```zoomdown
::: slide {#plan}
# The plan of the talk

[[include: #problem preview]]
[[include: #solution preview]]
:::

::: slide {#problem}
# The problem

What we want to compute.
:::

::: slide {#solution}
# The solution

How to compute it.
:::
```

Press → three times. The camera zooms in until “The problem” fills the screen, moves directly to
“The solution”, then zooms back out to show the whole plan.

## The order in which child slides are visited

Zooming in to show a child slide is called a **visit**.

1. The camera starts on the parent.
2. It visits the children in the order of the `[[include]]` lines. If nothing happens on the parent
   between visits, the camera moves directly from one child to the next.
3. After the last child, it zooms back out to the parent.

A child can have children of its own. The camera visits all of them before moving on. For instance,
an overview slide can include a slide for each chapter, and each chapter can include a slide for
each section.

Without `preview`, the tile stays empty until the camera first visits the child. The child then
remains visible. In this example, the audience sees the problem right away and discovers the
solution later.

```zoomdown
::: slide {#plan}
# The plan of the talk

[[include: #problem preview]]
[[include: #solution]]
:::

::: slide {#problem}
# The problem

What we want to compute.
:::

::: slide {#solution}
# The solution

How to compute it.
:::
```

## Each click shows one more thing

Each press of → or click on the Next button advances one **step**. A step can reveal an **element**
(a paragraph, image or formula), play an animation or visit a child slide. Add `step=1` to reveal
an element on the first click, `step=2` on the second and so on.

```zoomdown
::: slide {#steps}
# Why zoom?

The overview stays in view. {step=1}

Details have all the room they need. {step=2}
:::
```

By default, a slide runs through its own steps before the camera visits its children. See [Slides
and child slides](slides.html) to change the order.
