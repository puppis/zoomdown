# ZoomDown

[Documentation](https://puppis.github.io/zoomdown/) · [Tour](https://puppis.github.io/zoomdown/tour.html) · [Downloads](https://github.com/puppis/zoomdown/releases) · [Source code](https://github.com/puppis/zoomdown)

ZoomDown is inspired by [Slajdomat](https://github.com/bojanczyk/slajdomat), Mikołaj Bojańczyk’s program for zooming slides, which I used for many years and which gave me the idea of a talk as a tree of slides that the camera zooms through. ZoomDown takes a different direction though: its slides are written mainly in a markup language, whereas Slajdomat draws them in a graphical editor (Figma).

## What ZoomDown does

ZoomDown lets you put slides inside other slides. Start with an overview, zoom in to explain a
detail, then zoom back out so your audience can see how it fits into the talk.

- **Write slides in Markdown.** Add LaTeX formulas, images, videos, code, tables, charts and
  animations. Draw shapes and arrows with clean lines or a hand-drawn look.
- **Use slides you already have.** Open a PDF, combine several PDFs into one talk, or present
  slides you made with Slajdomat.
- **Present and record your talk.** Use a laser pointer, spotlight, pressure-sensitive pen or
  whiteboard. Draw on a tablet, show your camera feed and record the presentation.
- **Share your work.** Export a PDF, a single HTML file or a folder you can put on a website.
  You can also turn a recording into a video.

ZoomDown is a desktop app, and the decks you export run in any browser. You don’t need to
install LaTeX or Python. For MP4 video, install the free program ffmpeg. Without it, ZoomDown
saves video as WebM.

## Take the tour

The **[tour](https://puppis.github.io/zoomdown/tour.html)** is itself a ZoomDown presentation.
Each slide demonstrates a feature alongside the markup that produces it. Follow the
[guide](https://puppis.github.io/zoomdown/) to try it in your own deck.

## Install ZoomDown

Download the **[desktop app](https://github.com/puppis/zoomdown/releases)** for macOS, Windows
or Linux. It shows your decks and can set up the `zoomdown` command, your text editors and AI
assistants.
The app offers updates as they become available. Since the app is unsigned, you may see a
[warning the first time you open it](https://puppis.github.io/zoomdown/getting-started.html#install-the-desktop-app).

To work from the **source code**, install Git and [Node.js](https://nodejs.org) with npm.
Use Node.js 22.12 or later, or 20.19 or later in the 20.x series. Then run these commands.

```bash
git clone https://github.com/puppis/zoomdown.git ZoomDown
cd ZoomDown
npm run setup   # Set up editors and AI assistants; build and install the app and its command.
```

To run just one part of setup, use `npm run setup:editors`, `npm run setup:ai` or
`npm run setup:app`. To build installers of the desktop app for your computer, use
`npm run build`.
See [Install ZoomDown](https://puppis.github.io/zoomdown/getting-started.html#build-zoomdown-from-source)
for details.

## Your first deck

A presentation is called a **deck**. Create a folder called `talk` and save this text as
`talk/slides.zd`.

```markdown
::: slide {#hello}
# Hello

This is my first slide.
:::

::: slide {#details}
# A second slide

It comes after the first one.
:::
```

In the desktop app, choose **File ▸ Open Deck** and select `slides.zd`. Or, with the command set
up, run the following command from the folder that contains `talk`.

```bash
zoomdown open talk/slides.zd
```

Each time you save, the app updates the deck and stays on the current slide. Press **→** or **←**
to move through the deck, **O** to see the outline and **F** for full screen.

Try adding `[[include: #details]]` just above the first closing `:::`. Press **→** on the
first slide to zoom into the second. To include a PDF, put `chapter.pdf` in the same folder
as `slides.zd` and use `[[pdf: chapter.pdf #chapter]]`.

[Set up your editor](https://puppis.github.io/zoomdown/editors.html) for syntax highlighting
and preview shortcuts in VS Code, Sublime Text, Emacs, Vim or a JetBrains IDE.

## Export and share

| Output | How to create it |
| --- | --- |
| PDF with one page per step or slide | Press **P** in the player. |
| Single HTML file | Press **X** or run `zoomdown build talk/slides.zd -o out --one-file`. |
| Website folder, including recorded talks | Press **X** or run `zoomdown build talk/slides.zd -o out`. |
| Video | Press **R** to record your talk, then choose **Render video** or press **X**. |

See [Exporting](https://puppis.github.io/zoomdown/exporting.html) for details.

## Documentation

The [guide](https://puppis.github.io/zoomdown/) covers presenting existing slides, recording and
exporting talks, and writing slides with diagrams and animations. It also explains how to extend a
deck, write slides in TypeScript and embed a deck in a web page.

To look up a specific option, search the reference manuals for the
[markup](https://puppis.github.io/zoomdown/manual-markup.html),
[player](https://puppis.github.io/zoomdown/manual-player.html),
[command line](https://puppis.github.io/zoomdown/manual-command.html) or
[API](https://puppis.github.io/zoomdown/api.html).

The pages and notebooks live in `docs/site/`. Running `npm install` builds the site in
`docs/html/`, including the tour as a single HTML file. To rebuild it, run `npm run docs`
and open `docs/html/index.html`. Git ignores the generated files. The live examples use the
standalone player in `dist/standalone/`. To make the notebooks editable in the browser,
install JupyterLite (a Python tool) and run `npm run docs:lite`.

See [the markup reference](docs/markup.md) for a quick overview and the
[roadmap](docs/roadmap.md) for planned work.

## Working on ZoomDown

```bash
npm run dev          # the development page, with the tour deck
npm test             # the unit tests
npm run typecheck    # the TypeScript check
```

The development server opens the tour (`examples/tour/`) at `http://localhost:5173/` and reloads
it when a file changes. To open another deck, append `?deck=path/to/slides.zd`,
`?deck=path/to/paper.pdf` or, for a deck written in code, `?deck=examples/tree-deck&scene=Demo`.

The desktop app (`desktop/`) shows the player in Electron, with a preview server for each deck.
Use these commands to run it or build it with electron-builder.

```bash
npm run desktop -- examples/tour/slides.zd   # run the app from the checkout, with a deck
npm run desktop:dir                          # an unpacked build, for a quick try
npm run build                                # the installers for this system, in release/
```

Each platform builds its own installers. When you push a version tag, the **Desktop app**
workflow builds installers for all three platforms and attaches them to the GitHub release.
The app checks these releases for updates. The
[command line manual](https://puppis.github.io/zoomdown/manual-command.html) lists every
option for `zoomdown open`, `jump`, `check`, `build`, `mcp` and `migrate`.

```text
ZoomDown/
├── bin/          the zoomdown command (open, jump, check, build, mcp, migrate) and the preview server
├── src/          slide engine and player
│   ├── markup/   the Markdown dialect: parser, layout, renderer, deck loader
│   ├── player/   the player: stage, keys, pen, recorder, printing, exports
│   └── pad/      tablet drawing pad
├── docs/         site/ (documentation sources), markup.md, roadmap.md, design/
├── examples/     the tour deck, a flat document, an embedded deck and a TypeScript deck
├── editing/      editor integrations and a skill for AI assistants
├── desktop/      the desktop app
├── scripts/      the documentation build, the sample PDFs and their LaTeX sources
└── tests/        the unit tests, one file per area
```

## Using ZoomDown in your own project

The npm package includes a compiled ES module and TypeScript declarations.

```bash
npm install zoomdown
```

```ts
import { runDeck, loadMarkupDeck } from 'zoomdown';

runDeck(await loadMarkupDeck({ url: '/decks/lecture/slides.zd', title: 'Lecture 1' }));
```

You can also embed a deck in a web page and control it from JavaScript.

```ts
import { mountDeck } from 'zoomdown';

const deck = await mountDeck(document.querySelector('#lecture'), '/decks/lecture/slides.zd', {
  features: { camera: false, screen: false, record: false },
});
await deck.goTo('Results');
```

If you don’t use a bundler, run `npm run build:standalone`. Load the player from
`dist/standalone/` and add `<zoom-down src="talk/slides.zd"></zoom-down>` to your page.
See [the embedding guide](https://puppis.github.io/zoomdown/embedding.html) and
[the working example](examples/embed/index.html).

## Limitations

- Text may blur briefly during a zoom. Once the camera stops, ZoomDown redraws it at screen
  resolution. Formulas, drawings and shapes stay sharp throughout.
- Large decks can take a few seconds to open. For example, a 46-slide lecture takes about
  three seconds on a laptop.
- Presenter notes appear only on a paired tablet.
- ZoomDown ignores the loop count in animated GIFs. The deck determines whether a GIF plays
  once or loops until the next click.

## License

MIT, see [LICENSE](LICENSE). The bundled Latin Modern fonts are distributed under the GUST Font
License (`src/fonts/GUST-FONT-LICENSE.txt`) and the bundled Zeyada handwriting font under the SIL
Open Font License (`src/fonts/ZEYADA-OFL.txt`). The rendering engine `manim-web` and the other
dependencies are MIT-licensed npm packages.
