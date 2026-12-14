# Example decks

Open a deck on the development page (`npm run dev`, then `http://localhost:5173/?deck=...`) or
preview it with `node bin/zoomdown.mjs serve <deck>`.

| Deck | Open with | What it shows |
| --- | --- | --- |
| **Tour** | `http://localhost:5173/` (the default) or `?deck=examples/tour/slides.zd` | See the markup next to the result for each topic in the guide. Links in `docs/html/index.html` open the corresponding chapter with `#slide=`. |
| Tree deck | `?deck=examples/tree-deck&scene=Demo` (also `MovingFrames`, `AutomaticTree`) | Write nested slides in code, return to a parent mid-animation, transform objects, use trackers, move the viewport and visit children automatically. |
| A deck inside a page | `http://localhost:5173/examples/embed/index.html` | Embed the tour in a resizable box with `mountDeck`. Use the page’s buttons and slide menu to navigate. A second deck shows how to hide most controls. |
| Flat documents | `?deck=examples/document/pages.zd` and `?deck=examples/document/paper.pdf` | Present Markdown slides as separate pages. The player cuts between pages and zooms in on a child slide. Open the PDF directly to see how its bookmarks give names to the three pages. |

## The tour as a template

Use `examples/tour/` as a starting point for a Markdown deck.

```text
tour/
├── slides.zd        the slides, with the deck's settings in the block at the top: title,
│                    typography, presenter options, styles, macros, slide classes
├── code-slides.ts   Slide classes used by [[include: Name]]
├── parts/           Markdown files spliced in with [[import: path.zd]]
├── artworks/        custom artwork (an SVG and two modules), for [[artwork: name]]
├── effects/         a custom effect, pulse.ts, for [[effect: pulse ...]]
└── assets/          images, an animated PNG, a video, an embeddable page
```

A single `::: component docs` block at the top of `slides.zd` adds a link to the guide on
each chapter slide. To extend the player, add one file per name in `components/`, `directives/`,
`fonts/`, `transitions/`, `charts/`, `languages/`, `code-themes/`, `themes/` or `slides/`.

Copy the folder, remove the chapters you don’t need and start writing. You can keep the
settings at the top as short as this.

```markdown
---
title: My deck
---
```

For a deck written entirely in code, export the result of `defineDeck({...})`. Use a default
export or select a named export with `scene=`. To include a slide written in code in a Markdown
deck, use `[[include: Name ...]]`. The module you specify in `classes` must export `Name` as a
`Slide` subclass that you can instantiate without arguments.
