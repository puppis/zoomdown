---
title: Popups
description: Show a definition, formula or code example when someone hovers over a word or taps an element.
---

<a class="try" href="tour.html#slide=popups">Open in the tour ↗</a>

A popup appears when the pointer rests on a word or element. It disappears when the pointer leaves.
Opening a popup doesn’t advance the slide.

## A popup of text

Add `hover="…"` to an element or a few words to display a short message.

```zoomdown caption="Rest the pointer on the word graph, or on the circle."
::: slide {#graph-word}
Every planar [graph]{hover="dots joined by lines"} is 4-colorable.

[[circle: #node x=6 y=3.5 radius=0.6 color=BLUE hover="a node: one dot of a graph"]]
:::
```

The message appears in a small box below the element, covering any content underneath. Use the
`hover` style for the text and `hover-box` for the box.

## A popup of anything

Use `hover=#id` to show another element on the same slide as a popup. That element appears only in
the popup. To show several elements together, put them in a group.

```zoomdown caption="Rest the pointer on the word planar."
::: slide {#planar}
Every [planar]{hover=#flat} graph is 4-colorable.

::: group {#flat}
[[box: #flat-graph #flat-note, fill-color=WHITE fill-opacity=1 color=GRAY]]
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

Define the group anywhere on the slide. It takes up no space in the layout. Several elements can
open the same popup.

## Where a popup goes

By default, a popup lines up with the left edge of the element and appears below it, or above if
there’s too little room. To choose another position, use the usual positioning attributes with
`#HOVERED` as the anchor.

```markdown
[a note on the side]{#note right-of=#HOVERED buff=0.3}

[a note above]{#tip at=bottom-left:#HOVERED.top-left}
```

For example, `at=bottom-left:#HOVERED.top-left` places the popup’s bottom-left corner at the
top-left corner of the element that opened it. With a fixed anchor such as `right-of=#sum`, the
popup always appears in the same place.

## While you present

Popups open only when the slide is still. You can move the pointer from the element onto the popup
to keep reading. A click closes it before the camera moves.

On a touch screen, tap with a finger or pen to open a popup and tap again to close it. A pen stroke
still draws, even if it starts on the element. Recordings replay popups at the same moments.
Exported decks keep them interactive. Printed slides and exported images omit them.

See the [markup manual](manual-markup.html#popups) for syntax and the [player
manual](manual-player.html#popups) for controls.
