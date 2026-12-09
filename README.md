# ZoomDown

Repository: <https://github.com/puppis/zoomdown> · Documentation and tour: <https://puppis.github.io/zoomdown/>

ZoomDown is inspired by [Slajdomat](https://github.com/bojanczyk/slajdomat), Mikołaj Bojańczyk’s program for zooming slides, which I used for many years and which gave me the idea of a talk as a tree of slides that the camera zooms through. ZoomDown takes a different direction though: its slides are written mainly in a markup language, whereas Slajdomat draws them in a graphical editor (Figma).

With ZoomDown you can author a presentation as a forest of **slides**, most often a single tree, each slide with its own logical canvas and a small
animation program, and present it as a zooming slideshow that runs **entirely in the browser**.
There is no server-side rendering, no LaTeX installation and no video encoding: slides execute
live on a WebGL canvas, and the presentation navigates each tree of slides in pre-order, zooming into
each child and back out to its parent, and cuts from one root to the next.

## Documentation

The topic-by-topic documentation is published at <https://puppis.github.io/zoomdown/>, with the
tour deck playable at <https://puppis.github.io/zoomdown/tour.html>. Its sources live in
`docs/site/*.md`, and in `docs/site/*.ipynb` for the pages written as notebooks, and are built
into static pages in `docs/html/`, together with `docs/html/tour.html`, the tour deck as one
self-contained file. Live decks in the pages (a `zoomdown` fence, or the output of a notebook
cell) run in the self-contained player, `dist/standalone/`, which the build copies next to the
pages; `npm run docs:lite` (JupyterLite, a Python tool) adds the notebooks as an editable
in-browser lab, and the Pages workflow publishes all of it.
`npm install` builds the pages (through the `prepare` script) and `npm run docs` rebuilds them; open
`docs/html/index.html` in a browser (or `/docs/html/` on the dev server). The built site is not
committed: every checkout builds its own, and the Pages workflow builds and publishes it. The site covers getting started, concepts,
every part of the dialect, code-authored slides, the player, the editors, the desktop app,
exporting, extending and embedding a deck, the configuration, a one-page reference and two
reference manuals, [the markup language in full](https://puppis.github.io/zoomdown/manual-markup.html)
and [the API in full](https://puppis.github.io/zoomdown/api.html), with an alphabetical index; a
search box on every page finds any name. `docs/markup.md` is the compact dialect reference and
`docs/roadmap.md` the plan of remaining work.

## Features

- **Slides with fixed logical canvases** (16 × 9 by default), nested with uniform scale, rotation
  and letterboxing; `addChild` places a child viewport in the parent's coordinates; descendant
  transforms compose automatically and child viewports stay ordinary animatable objects.
- **Programs as resumable subcalls**: `build(ctx)` runs once, `construct(ctx)` runs on entry and may
  `yield ctx.visit(child)` from an async generator; remaining children are visited automatically;
  `forceReturn` and `skipReturn` on `addChild`, `ctx.skipNext()`, `ctx.autoAdvance()`, `ctx.stop({ loop, autoNext, notes })`.
- **First-entry fades, coordinate grids and design borders** (`PresenterConfig`), `padding`,
  `transitionTime`, `transition` (`zoom`, `cut` or a module of the deck's own; a slide's own setting governs the camera's arrival at it), `pauseOnEntry`/`pauseOnReturn`.
- **Selective rendering** (`onlyThis`), **placeholders**, **`startHere`**.
- **A Markdown dialect**: `::: slide {#id}` containers, includes and subslides with placement and
  visit steps, `[[import: path.zd]]` to split a deck into files, styled prose with inline math, display math, images (SVG with its clip paths and masks, raster, animated APNG/GIF
  and videos with `play=once|loop`), live pages (`iframe:`), syntax-highlighted code listings, vector shapes, diagram icons (`icon:`), arrows and lines with
  labels, open tips, bends, loops, waves and curves through points (crisp, or hand-drawn with `sketch=true` through Rough.js), boxes and blobs around several elements, pipe tables and bar/line/pie charts, a `tremble=` vibration, anchor-based and relative positioning, named styles, groups, `focus-only`, fragments
  (`step`, `hide`, `show:`/`hide:`), animation directives (`animate:`, `effect:`, `transform:`,
  `move-along:`, entrance and exit styles), `next:` and `skip-next:`, `[[pdf: file]]` for the pages of
  a PDF inside a slide, components with `{{key}}` placeholders, `::: notes` for the presenter, charts from
  `src=data.csv`, and folders next to the Markdown that add components, directives, fonts, effects,
  camera transitions, chart types, languages, code themes, themes, artworks and slide classes by
  name. The dialect is documented in [docs/markup.md](docs/markup.md), in full in
  [the manual](https://puppis.github.io/zoomdown/manual-markup.html), and demonstrated live by the tour deck.
- **The browser player**: slide outline, breadcrumb, previous/next stops (backwards steps play
  the stop in reverse), replay, Home, speed, a settings dialog with editable key bindings, undo
  and redo of strokes,
  fullscreen, deep links (`#step=N`), a pressure-sensitive pen (`D`, then drag) with color, tip and
  configurable ink styles, coordinates and lengths in the slide while Control is held (a design aid), a laser or spotlight (hold Shift, `L` switches) and marks that fade
  (Shift + drag) with configurable gestures, an unbounded whiteboard (`W`) with its own history, saved beside the deck (⌘S),
  a companion tablet that mirrors strokes both ways over the preview server and shows the presenter notes, a camera view (`C`),
  `href=` links on any element, loops and automatic advancement.
- **Recording a talk** (`R`): the microphone, and the camera or the screen while they are on, go into media files while every
  move on the deck (stops, strokes, whiteboard, pointer, camera switches) is stamped on a timeline;
  the slides are never filmed. Once the screen is shared (`S`), leaving the deck for another application, workspace, tab or live page
  films it by itself, beside the camera, and coming back stops the filming. A stopped recording can be continued later from the same dialog. A recording plays back on the deck itself and exports as a video
  (slides or whiteboard with ink, camera in a corner or full frame, sound); a recording is one zip
  bundle in a `recordings/` folder next to the deck, written while the talk runs, and travels with
  the folder export. With `ffmpeg` on the machine, a talk is also rendered off the clock, faster
  than real time, into an MP4 that plays anywhere, by itself when the recording stops.
- **A desktop app** for macOS, Linux and Windows (`desktop/`, built with electron-builder; installers
  under the repository's releases, or built locally with `npm run desktop:build`, see below): the
  same player and preview server in a window, with menus, native dialogs and the command's flags.
  It looks for a newer release when it starts and, if you agree, downloads it in the background
  and installs it on a restart.
- **A PDF printout** (`P`): every stage of the deck, or the last stage of each slide,
  drawn by the deck's own renderer at up to 4K and stored losslessly, one per page, with the
  slides as bookmarks.
- **An editing preview** (`zoomdown serve`) that reloads on save and restores the current
  slide and step, and **static exports** (`zoomdown build`, `--one-file`, or the player's
  **Export** button), one dialog that also turns recorded talks into videos.

## How playback works

There are no video clips. When a deck loads, the complete slide program runs once instantly
("recording"), producing one **clip** per authored stop. Each clip keeps the animations that
produced it and the player stores a compact delta snapshot of every settled state. Navigation
restores a snapshot and replays the clip's animations in real time, so backward steps, outline
jumps and replays are immediate and never rerun author code. Author programs therefore run
exactly once per page load.

## Install and run

Node.js 20.19 or newer, or 22.12 or newer, is required (the current LTS release is the simplest
choice). `npm install` checks this first and stops with a clear message otherwise; on an older
or odd-numbered release such as 21.x the install would otherwise fail inside the documentation
build with `TypeError: crypto.hash is not a function`, which comes from Vite, not from a broken
download. Installing a supported Node (for example with `nvm install --lts`) and running
`npm install` again fixes it.

```bash
cd ZoomDown
npm install
npm run dev
```

The development page opens the **tour deck** (`examples/tour/`), a tour of every feature of the
dialect and the player in which each slide shows the listing that produces it. Other decks are
chosen through the query string:

- `http://localhost:5173/?deck=examples/tour/slides.zd`: a deck in the Markdown dialect, its settings in its front matter
- `http://localhost:5173/?deck=path/to/slides.zd`: any other Markdown deck
- `http://localhost:5173/?deck=path/to/paper.pdf`: a PDF, page after page
- `http://localhost:5173/?deck=examples/tree-deck&scene=Demo`: a named export of a module

### Command line

```bash
# Live preview while editing: reloads on save and keeps your current slide/step.
node bin/zoomdown.mjs serve examples/tour/slides.zd

# Static bundle: index.html + assets/ + deck/ (copy or host the whole folder).
node bin/zoomdown.mjs build examples/tour/slides.zd -o build/tour

# One portable file with every asset embedded as a data URI.
node bin/zoomdown.mjs build examples/tour/slides.zd -o build/tour --one-file
```

`serve` accepts `--port N`, `--host` (for a tablet), `--no-open`, `--editor NAME` (the editor the
player opens source lines with: E for the current stop, ⇧⌘ + click (Shift + Ctrl + click on Windows and Linux) for an element, unless the
player's settings say otherwise), `--scene Name` (for module decks) and repeatable `--watch PATH`;
`zoomdown jump <file> <line>` moves the running preview to the stop of a source line. `build` accepts `--show-outline`, `--without-notes` (an export for the audience, without the `::: notes`) and `--scene Name`. The deck argument is a
`.zd` file (its settings in its front matter; `.md`, the extension decks had before, still works),
a PDF, a JS/TS module exporting a deck definition, or a presentation exported by Slajdomat (its
folder, `index.html` or `manifest.json`, played with ZoomDown's player:
[docs/site/documents.md](docs/site/documents.md#a-slajdomat-presentation)); any other `.json` path is refused. Code-authored decks in `--one-file` mode embed the code but
not images they load themselves.

### The desktop app

`npm run build` makes the web bundle only. The desktop app is an Electron shell around the same
player and preview server, built with electron-builder:

```bash
npm run desktop -- examples/tour/slides.zd   # run the app from the checkout, with a deck
npm run desktop:dir                          # an unpacked build, for a quick try
npm run desktop:build                        # the installers for this system, in release/
```

`desktop:build` writes a `.dmg` and a `.zip` on macOS (signed ad hoc by `desktop/sign.mjs`, so
the first launch asks once), an installer and a portable `.exe` on Windows, an `.AppImage` and a
`.deb` on Linux. The "Desktop app" workflow builds all three on a version tag and attaches them to
the release; [The desktop app](https://puppis.github.io/zoomdown/desktop.html) says what each
system asks on the first launch. The installed app updates itself from those releases
(`desktop/update.mjs`), by the names electron-builder gives the installers and the SHA-256 digests
GitHub publishes for them.

## Markdown decks

Write slides in the Markdown dialect ([docs/markup.md](docs/markup.md); the tour deck under
`examples/tour/` shows every construct next to its source) in a file with the extension `.zd`,
and put the deck's settings in the YAML front matter at the top of the file. The extension lets
the desktop app open decks on a double-click and the editor setups tell them from other Markdown;
a deck saved as `.md` before `.zd` was introduced still opens everywhere.

```markdown
---
title: IntroductionToLogic
background: '#FFFFFF'
viewport: 1024x768
layout: { default-slide-size: [16, 12], font: Times New Roman, color: BLACK, font-size: 36, heading-size: 80, code-size: 24 }
presenter: { transition-time: 1.5 }
classes: code-slides.ts
macros: { N: '\mathbb{N}' }
---
```

`layout` takes the `LayoutConfig` fields with hyphens (`font-size`, `heading-size`, `code-size`, `color`, `font`,
`code-font`, `code-theme`, `margin`, `gap`, `line-gap`, `list-indent`, `animation-time`, `default-slide-size`, `text-anchor`); `presenter` takes the
`PresenterConfig` fields, with hyphens too (`transition-time`); the TypeScript API names them in camelCase; `viewport` sets the presentation proportions the camera fits (the
browser reveals the surrounding canvas when its stage has extra room); `classes` names a module
exporting the `Slide` classes used by `[[include: Name ...]]`; `extends: course.yaml` builds on
settings shared by several talks.

A deck is black text on a white canvas by default (`background` and `layout.color` change
that). Prose uses the bundled Latin Modern Roman face and code the bundled Latin Modern Mono (LaTeX's Computer Modern family) unless `layout.font` or `layout.code-font`
replace them; `font=` on a paragraph, heading or label picks another face (the handwriting face
Zeyada is bundled too, and a family in a `fonts/` folder is loaded by name). Formula sizes are
calibrated to prose sizes, so text and math look like one LaTeX document by default. LaTeX renders
through MathJax (ams, newcommand and configmacros packages), with the macros of the front matter,
which may take arguments. `\textcolor` and `\color` with
dvipsnames or CSS colors are supported; other LaTeX packages are not. Inline math shares the text
baseline. Fenced code blocks become verbatim listings with token colors for Python,
JavaScript/TypeScript, C-like languages (C, C++, C#, Java, Rust, Go, Swift and more), shells, JSON,
LaTeX, HTML/XML/SVG, Markdown and the dialect itself; `languages/*.json` adds more. SVG artwork keeps nested
transforms and inherited styles; `<text>` inside SVG files is not rendered, so export text as
paths.

## Slides in code, when the dialect is not enough

Decks are written in Markdown. For the rare slide that needs the full animation engine, a
`Slide` subclass in a TypeScript file can be placed in a Markdown deck with
`[[include: Name]]`; [Code-authored slides](https://puppis.github.io/zoomdown/code-slides.html)
explains how, and `examples/tree-deck.ts` shows an entire deck written that way.

## Project layout

```text
ZoomDown/
├── bin/                      zoomdown.mjs (serve / build / jump, Vite based), the sync, relay and recordings endpoints, the talk bundles
├── src/
│   ├── slides.ts             Slide, PlaceholderSlide, Visit, walk, pageSequence
│   ├── runtime.ts            SlideContext, Presenter, clips, snapshots, PresenterConfig
│   ├── geometry.ts, display.ts, snapshot.ts   transforms, per-slide display groups, state capture
│   ├── markup/               parser, AST validation, imports and components, text layout, code listings, renderer, slides, deck loader
│   ├── icons.ts, charts.ts, blob.ts, paths.ts, sketch.ts, svg.ts, animations.ts, directives.ts   drawing
│   ├── raster.ts, video.ts, pdfdeck.ts        images and movies, video clips, PDFs as decks or children
│   ├── player/               stage, player, UI, boot, recorder, print, pad protocol, settings
│   ├── pad/                  the companion tablet page
│   ├── element.ts            the <zoom-down> element of the self-contained bundle
│   ├── deck.ts, index.ts     deck definitions and the public API (`engine` re-exports the renderer)
│   └── dev.ts                the development page (index.html and pad.html sit at the root)
├── scripts/                  build-docs.ts, api-reference.ts, check-node.mjs
├── docs/site/                documentation sources (pages and notebooks); docs/html/ is the built site, not committed
├── docs/markup.md            compact reference of the Markdown dialect; docs/roadmap.md the plan
├── examples/                 the tour deck, a flat document, an embedding page, a code-authored deck
├── editors/, desktop/        editor setups; the Electron app
└── tests/                    vitest unit tests, one file per area
```

Run `npm test` for the unit tests and `npm run typecheck` for TypeScript.

## The `zoomdown` command

`npm link` inside the checkout (after `npm install`) creates a global `zoomdown` command that
runs the checkout; `zoomdown --help` confirms it, `node bin/zoomdown.mjs` is the equivalent
without the link. If a shell or an editor reports `command not found`, npm's global `bin`
directory (`npm prefix -g`) is missing from that program's `PATH`; the
[Getting started](docs/site/getting-started.md) page explains the fixes.

## Editors

`editors/` holds ready-to-use configurations that bind the live preview (`zoomdown serve`, which
reloads the browser when you save and keeps your position), the forward search (`zoomdown jump`,
the stop of the cursor line) and the one-file export to shortcuts, let the browser open a stop's
or an element's source line in the editor (inverse search) and highlight the dialect: a VS Code
grammar with tasks and key bindings, a Sublime Text package, an Emacs mode, a Vim/Neovim plugin
and JetBrains External Tools. None of them saves the deck: the preview follows your own saves. The
documentation page [Editors](docs/site/editors.md) explains each setup.

## Limitations

- Text is rasterized to canvas textures and redrawn at the screen's resolution whenever the
  camera comes to rest, so it is sharp at every zoom level once settled and may soften briefly
  during a zoom; math, SVG and shapes stay vector.
- The recording at page load takes time: large decks take a few seconds (a 46-slide lecture
  records in about three seconds on a laptop).
- `PresenterConfig.renderCanvas` and `stillTime` are accepted for compatibility but have no
  effect: the live camera always shows whatever surrounds the viewport.
- Presenter notes appear on the companion tablet only; the presenting screen has no notes panel.
- GIF loop counts are not read from the file (GIFs loop indefinitely unless `plays` is given).

## Using ZoomDown in your own project

The package ships a compiled ES module (`dist/zoomdown.js`, built by `npm run build:lib` and on
`npm pack`) with type declarations, so any bundler-based project can depend on it:

```bash
npm install zoomdown
```

```ts
import { runDeck, loadMarkupDeck } from 'zoomdown';

runDeck(await loadMarkupDeck({ url: '/decks/lecture/slides.zd', title: 'Lecture 1' }));
```

A deck can also be one element of a larger page, in a box between paragraphs, driven from the
page's own script, with the features the page has no use for left out:

```ts
import { mountDeck } from 'zoomdown';

const deck = await mountDeck(document.querySelector('#lecture'), '/decks/lecture/slides.zd', {
  features: { camera: false, screen: false, record: false },
});
deck.on('stop', ({ index, slide }) => console.log(index, slide));
await deck.goTo('Results');
```

The player fills the element, leaves the page's title, styles and URL alone, and reads keys only
while it has the focus; `examples/embed/index.html` shows it in use. The runtime dependencies
(`manim-web`, `three`, `markdown-it`, `gifuct-js`, `roughjs`, `pdfjs-dist`) are installed with it
and left external, so your bundler resolves them once. The TypeScript sources remain available as
`zoomdown/source` for projects that prefer to compile them. Without a bundler, a page can load
the self-contained module (`npm run build:standalone` writes it to `dist/standalone/`, and the
documentation site serves it) and write `<zoom-down src="talk/slides.zd" without="camera record">`,
or the Markdown inside the element. Or use the command line: `zoomdown serve <deck>` for editing
and `zoomdown build <deck> -o <folder> [--one-file]` for a static or single-file export that needs
nothing else.

## License

MIT, see [LICENSE](LICENSE). The bundled Latin Modern fonts are distributed under the GUST Font
License (`src/fonts/GUST-FONT-LICENSE.txt`) and the bundled Zeyada handwriting font under the SIL
Open Font License (`src/fonts/ZEYADA-OFL.txt`); the rendering engine `manim-web` and the other
dependencies are MIT-licensed npm packages.
