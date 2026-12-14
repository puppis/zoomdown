---
title: API manual
description: Look up package exports, signatures and public members for decks, the player, the slide runtime, the parser, the renderer and extensions.
---

Each time you build the documentation, ZoomDown reads `src/index.ts` to list every export, its
signature and documentation, and the public members of classes and interfaces. Deck modules import
ZoomDown from `zoomdown` and its animation engine from `manim-web`.

For examples, see [A deck inside a web page or a notebook](embedding.html) and [Slides written in
TypeScript](code-slides.html). [Reusing markup and extending a deck](extending.html) explains how
to write an extension.

## The zoom-down element

The player script defines `<zoom-down>` for [embedding a deck in a page](embedding.html). The
element is documented separately here because the package doesn’t export it.

| Attribute | Meaning |
| --- | --- |
| `src` | the deck: a `.zd` file, a PDF or a Slajdomat presentation; without it, the Markdown inside the element, in a `<script type="text/markdown">` child or as its text |
| `base` | where a deck written inside the element reads its files; the page's address by default |
| `without` | the player features to leave out, separated by spaces or commas: `outline`, `pen`, `whiteboard`, `camera`, `screen`, `record`, `print`, `export`, `fullscreen`, `settings` |
| `start` | the first stop: an index from 0, or a slide's ID or name |
| `title` | the deck's title |
| `outline` | open the outline when the deck starts |
| `use-location` | let the deck write `#step=` in the page's address, for a page that is one deck |
| `background`, `foreground` | the deck's colors, the page's own by default for a deck written inside the element or a PDF |

`element.ready` is a promise that resolves to a `DeckHandle` when the deck appears or to `null` if
it fails to load or the element is removed. Each time the element displays a deck, it sends a
`deck` event with the handle in `detail`. Changing an attribute reloads the deck and creates a new
`ready` promise.

<!-- api-reference -->
