---
title: Popups
description: Show a note, a formula or a listing over a slide while the pointer rests on a word or an element, without a click; where a popup goes, and how it behaves while you present.
---

<a class="try" href="tour.html#slide=popups">Open in the tour ↗</a>

A popup shows more about something on a slide (a definition, a formula, a piece of code) while
the pointer rests on it, and goes away when the pointer leaves. It takes no click: the steps of
the slide stay as they are.

## A popup of text

`hover="…"` on an element, or on a few words of a text, gives the text of its popup:

```zoomdown caption="Rest the pointer on the word frontier, or on the circle."
::: slide {#frontier}
The [frontier]{hover="the nodes reached, not yet settled"} grows by one node at a time.

[[circle: #node x=6 y=3.5 radius=0.6 color=BLUE hover="a node of the graph"]]
:::
```

The text shows in a small box below what it explains, over whatever is there. A style named
`hover` sets the look of the text, and one named `hover-box` the look of its box.

## A popup of anything

`hover=#id` names another element of the same slide, which then shows only as a popup, never at
a click. To show several elements together, put them in a group:

```zoomdown caption="Rest the pointer on the word Relax."
::: slide {#relax}
[Relax]{hover=#rule} the edges of the closest node.

::: group {#rule}
[[box: #rule-formula, fill-color=WHITE fill-opacity=1 color=GRAY]]
$$d(v) \gets \min\bigl(d(v),\ d(u) + w(u,v)\bigr)$$ {#rule-formula}
:::
:::
```

The group can stand anywhere in the slide's text: it is left out of the slide, and its place is
not kept. Several elements may name the same popup.

## Where a popup goes

A popup goes below what opens it, left-aligned with it, or above it when there is no room below.
To put it elsewhere, place it against `#HOVERED`, the element that opened it, with the words that
place any element:

```markdown
[a note on the side]{#note right-of=#HOVERED buff=0.3}

[a note above]{#tip at=bottom-left:#HOVERED.top-left}
```

`at=bottom-left:#HOVERED.top-left` puts the bottom-left corner of the popup on the top-left
corner of what opened it. A popup placed against another element (`right-of=#sum`) always shows
at that place, whichever element opened it.

## While you present

A popup opens only while the slide rests at a stop: it closes at a click, and the camera never
carries one along. It stays open while the pointer is over what opened it or over the popup
itself, so that the pointer can move onto a long popup to read it.

On a tablet, or with a pen on the screen, a tap on the element opens its popup and another tap
closes it; a stroke draws as usual, even when it starts on the element. A recorded talk keeps
the popups it showed and plays them back at the same moments. Printing and exported pictures
never show a popup; an exported deck shows them as the player does.

The rules for popups are in the [markup manual](manual-markup.html#popups), and what the player
does with them in the [player manual](manual-player.html#popups).
