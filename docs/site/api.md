---
title: API manual
description: Every export of the zoomdown package, generated from the sources: deck definitions, the player, the slide runtime, the dialect's parser and renderer, the drawing helpers and the module contracts of a deck's own extensions.
---

This page is generated from `src/index.ts` on every documentation build: each export with its
signature, its documentation comment, and the public members of classes and interfaces. It
is the complete surface; the pages [A deck inside a web page or a notebook](embedding.html) and
[Slides written in TypeScript](code-slides.html) show the few calls most pages and decks need, and
[Reusing markup and extending a deck](extending.html) the shape of the modules a deck may add. Modules of a deck
import from `zoomdown`, and the engine as `manim-web`.

## The zoom-down element

Loading the player's script defines the element `<zoom-down>`, which shows a deck in a page
([A deck inside a web page or a notebook](embedding.html)). It is not an export of the package,
so it is described here by hand.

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

`element.ready` is a promise of the deck's handle (the `DeckHandle` below), or of `null` when the
deck could not be shown or the element was removed. After each deck shown, the element sends a
`deck` event whose `detail` is the handle. Changing an attribute shows the deck again, with a new
`ready`.

<!-- api-reference -->
