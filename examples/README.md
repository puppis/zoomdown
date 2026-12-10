# Example decks

Open a deck on the development page (`npm run dev`, then `http://localhost:5173/?deck=...`) or
preview it with `node bin/zoomdown.mjs serve <deck>`.

| Deck | Open with | What it shows |
| --- | --- | --- |
| **Tour** | `http://localhost:5173/` (the default) or `?deck=examples/tour/slides.zd` | A tour of what ZoomDown can do, then one chapter per topic of the documentation, each showing the text that writes it next to the result. The documentation (`docs/html/index.html`) links to its chapters with `#slide=` links. |
| Tree deck | `?deck=examples/tree-deck&scene=Demo` (also `MovingFrames`, `AutomaticTree`) | Code-authored slides with nesting, resumable subcalls, replacement transforms, trackers, an animated viewport and automatic child traversal. |
| A deck inside a page | `http://localhost:5173/examples/embed/index.html` | The tour mounted with `mountDeck` in a resizable box of an ordinary page, with the page's own buttons and slide menu driving it, and a second deck with most features left out. |
| Flat documents | `?deck=examples/document/pages.zd` and `?deck=examples/document/paper.pdf` | A Markdown file whose slides include none of the others, read page after page with cuts between them (one page has a child of its own, which zooms as usual), and a three-page PDF opened directly, its pages named by its bookmarks. |

## The tour as a template

`examples/tour/` has the shape of any Markdown deck:

```text
tour/
├── slides.zd        the slides, with the deck's settings in the block at the top: title,
│                    typography, presenter options, styles, macros, slide classes
├── code-slides.ts   Slide classes used by [[include: Name]]
├── parts/           Markdown files spliced in with [[import: path.zd]]
├── artworks/        artworks of the deck's own: an SVG and two modules, for [[artwork: name]]
├── effects/         an effect of the deck's own, pulse.ts, for [[effect: pulse ...]]
└── assets/          images, an animated PNG, a video, an embeddable page

The documentation links on every chapter slide come from one `::: component docs` block at the top
of slides.zd. Other folders extend the player the same way when a deck has them: `components/`,
`directives/`, `fonts/`, `transitions/`, `charts/`, `languages/`, `code-themes/`, `themes/` and
`slides/`, one file per name.
```

Copy the folder, delete the chapters you do not need and start writing. The settings at the top
can be as short as:

```markdown
---
title: My deck
---
```

Code-authored decks export a `defineDeck({...})` value (default export or named exports selected
with `scene=`). Slides written in code inside markup decks (`[[include: Name ...]]`) come from the module
the settings name in `classes` and must be `Slide` subclasses constructible without arguments.
