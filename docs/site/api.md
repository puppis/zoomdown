---
title: API manual
description: Every export of the zoomdown package, generated from the sources: deck definitions, the player, the slide runtime, the dialect's parser and renderer, the drawing helpers and the module contracts of a deck's own extensions.
---

This page is generated from `src/index.ts` on every documentation build: each export with its
signature, its documentation comment, and the public members of classes and interfaces. It
is the complete surface; the pages [Embedding](embedding.html) and
[Slides written in TypeScript](code-slides.html) show the few calls most pages and decks need, and
[Reusing markup and extending a deck](extending.html) the shape of the modules a deck may add. Modules of a deck
import from `zoomdown`, and the engine as `manim-web`.

<!-- api-reference -->
