# ZoomDown

Repository: <https://github.com/puppis/zoomdown> · Documentation and tour: <https://puppis.github.io/zoomdown/>

ZoomDown is inspired by [Slajdomat](https://github.com/bojanczyk/slajdomat), Mikołaj Bojańczyk’s program for zooming slides, which I used for many years and which gave me the idea of a talk as a tree of slides that the camera zooms through. ZoomDown takes a different direction though: its slides are written mainly in a markup language, whereas Slajdomat draws them in a graphical editor (Figma).

## What ZoomDown does

ZoomDown makes presentations in which slides can sit inside other slides. While you present,
the camera zooms into a slide inside another one, shows it, and zooms back out, so the audience
always sees where a detail belongs in the whole talk.

- **Write slides as text.** A deck is a text file in Markdown with a few additions: headings,
  lists, LaTeX formulas, pictures and videos, code, tables and charts, shapes and arrows (crisp or
  hand-drawn), animations, and slides inside slides.
- **Or present slides you already have.** A PDF opens as it is, and several PDFs can become the
  chapters of one talk. Presentations made with Slajdomat open too.
- **Present with the tools you need.** A laser pointer or a spotlight, a pen with pressure, a
  whiteboard, a tablet as a drawing pad, your camera, and the recording of the whole talk.
- **Share the result.** A deck becomes a PDF, a single HTML file that opens anywhere, a folder for
  a website, or a video of a recorded talk.

Everything runs in the browser or in the desktop app: no LaTeX, no Python. Only an MP4 video of a
talk needs the free program ffmpeg; without it, the browser makes a WebM video.

## See it

The **[tour](https://puppis.github.io/zoomdown/tour.html)** is a presentation about ZoomDown, made
with ZoomDown: each slide shows a feature next to the text that writes it. The
**[documentation](https://puppis.github.io/zoomdown/)** goes from installing ZoomDown to writing
your own slides, and ends with reference manuals to look things up.

## Get it

**The desktop app** is the simplest way: download it for macOS, Windows or Linux from the
[releases](https://github.com/puppis/zoomdown/releases). It updates itself when a new version is
out. As it is not signed by a registered developer, the system warns the first time:
[The desktop app](https://puppis.github.io/zoomdown/desktop.html) says what to click.

The app is ZoomDown's engine: it opens, presents and previews decks. **A full copy** of ZoomDown
adds the tools for writing them: the `zoomdown` command, which shows decks in your usual browser,
setups for text editors (`editing/`), and a skill for AI assistants. It needs Git and
[Node.js](https://nodejs.org) 22.12 or newer, or 20.19 or newer on the 20 line:

```bash
git clone https://github.com/puppis/zoomdown.git ZoomDown
cd ZoomDown
npm run setup   # the zoomdown command, then the editors and AI assistants it finds
```

`npm run setup:command`, `setup:editors` and `setup:ai` run one step each, and `npm run build:app`
builds the desktop app for this computer;
[Install ZoomDown](https://puppis.github.io/zoomdown/getting-started.html#or-get-a-full-copy-of-zoomdown)
explains them.

## A first deck

Write a text file `talk/slides.zd`:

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

and open it, in the desktop app (File ▸ Open Deck) or with the command:

```bash
zoomdown serve talk/slides.zd
```

The presentation opens and reloads every time you save the file, at the slide you were looking at.
→ and ← move through it, O shows the list of slides, F goes full screen. A slide shows another
slide inside it with `[[include: #name]]`, and a PDF with `[[pdf: chapter.pdf #name]]`. The
[documentation](https://puppis.github.io/zoomdown/) goes on from here, and the
[editor setups](https://puppis.github.io/zoomdown/editors.html) for VS Code, Sublime Text, Emacs,
Vim and JetBrains IDEs add highlighting and keys for the preview.

## What a deck can become

| Output | How |
| --- | --- |
| a PDF, one page per step or per slide | **P** in the player |
| one HTML file that opens anywhere | **X** in the player, or `zoomdown build talk/slides.zd -o out --one-file` |
| a folder for a website, recorded talks included | **X** in the player, or `zoomdown build talk/slides.zd -o out` |
| a video of a recorded talk | **R** records the talk, then **Render video** or **X** |

[Exporting](https://puppis.github.io/zoomdown/exporting.html) says which tool makes what.

## Documentation

The documentation is published at <https://puppis.github.io/zoomdown/>. Its guide covers
getting started (with PDFs and Slajdomat slides you already have), presenting and
exporting, writing slides, placing elements, diagrams, steps and animation, and going further
(extending a deck, slides written in TypeScript, a deck inside a web page). Four reference manuals
follow, to look things up with the search box: the
[markup](https://puppis.github.io/zoomdown/manual-markup.html), the
[player](https://puppis.github.io/zoomdown/manual-player.html), the
[command line](https://puppis.github.io/zoomdown/manual-command.html) and the
[API](https://puppis.github.io/zoomdown/api.html).

The sources are the pages and notebooks in `docs/site/`. `npm install` builds them into
`docs/html/` (not committed), with the tour as one self-contained file, and `npm run docs` builds
them again; open `docs/html/index.html` in a browser. Live decks in the pages run in the
self-contained player, `dist/standalone/`. `npm run docs:lite` adds the notebooks as an editable
lab in the browser (it needs JupyterLite, a Python tool). `docs/markup.md` is a compact reference
of the markup, and `docs/roadmap.md` the plan of the remaining work.

## Working on ZoomDown

```bash
npm run dev          # the development page, with the tour deck
npm test             # the unit tests
npm run typecheck    # the TypeScript check
```

The development page, `http://localhost:5173/`, opens the tour deck (`examples/tour/`) and reloads
when a file changes. `?deck=` opens another one: `?deck=path/to/slides.zd`,
`?deck=path/to/paper.pdf`, or `?deck=examples/tree-deck&scene=Demo` for a deck written in code.

The desktop app (`desktop/`) is an Electron shell around the same player and preview, built with
electron-builder:

```bash
npm run desktop -- examples/tour/slides.zd   # run the app from the checkout, with a deck
npm run desktop:dir                          # an unpacked build, for a quick try
npm run desktop:build                        # the installers for this system, in release/
```

Each system builds its own installers. The repository's "Desktop app" workflow builds the three
on a version tag and attaches them to the release, where the installed app finds its updates. The
[command line manual](https://puppis.github.io/zoomdown/manual-command.html) has every option of
`zoomdown serve`, `build`, `jump` and `migrate`.

```text
ZoomDown/
├── bin/          the zoomdown command (serve, build, jump, migrate) and the preview's server parts
├── src/          the engine of slides and the player
│   ├── markup/   the Markdown dialect: parser, layout, renderer, deck loader
│   ├── player/   the player: stage, keys, pen, recorder, printing, exports
│   └── pad/      the page of a tablet paired as a drawing pad
├── docs/         site/ (the documentation's sources), markup.md, roadmap.md, design/
├── examples/     the tour deck, a flat document, a deck inside a page, a deck written in code
├── editing/      setups for VS Code, Sublime Text, Emacs, Vim and JetBrains IDEs, and a skill for AI assistants
├── desktop/      the desktop app
├── scripts/      the documentation build, the sample PDFs and their LaTeX sources
└── tests/        the unit tests, one file per area
```

## Using ZoomDown in your own project

The package ships a compiled ES module with type declarations:

```bash
npm install zoomdown
```

```ts
import { runDeck, loadMarkupDeck } from 'zoomdown';

runDeck(await loadMarkupDeck({ url: '/decks/lecture/slides.zd', title: 'Lecture 1' }));
```

A deck can also be one part of a larger page, driven by the page's own script:

```ts
import { mountDeck } from 'zoomdown';

const deck = await mountDeck(document.querySelector('#lecture'), '/decks/lecture/slides.zd', {
  features: { camera: false, screen: false, record: false },
});
await deck.goTo('Results');
```

Without a bundler, a page loads the self-contained player (`npm run build:standalone` writes it to
`dist/standalone/`) and writes `<zoom-down src="talk/slides.zd"></zoom-down>`.
[A deck inside a web page or a notebook](https://puppis.github.io/zoomdown/embedding.html) explains
both, and `examples/embed/index.html` shows them in use.

## Limitations

- Text is drawn again at the resolution of the screen whenever the camera comes to rest: it is
  sharp once the camera stops, and may soften for a moment during a zoom. Formulas, drawings and
  shapes stay sharp throughout.
- A deck is prepared when it opens, which takes a few seconds for a large one (a 46-slide lecture
  takes about three seconds on a laptop).
- Presenter notes appear on a paired tablet only: the presenting screen has no notes panel.
- The loop count written in an animated GIF is not read: the deck says whether it plays once or
  loops until the next click.

## License

MIT, see [LICENSE](LICENSE). The bundled Latin Modern fonts are distributed under the GUST Font
License (`src/fonts/GUST-FONT-LICENSE.txt`) and the bundled Zeyada handwriting font under the SIL
Open Font License (`src/fonts/ZEYADA-OFL.txt`); the rendering engine `manim-web` and the other
dependencies are MIT-licensed npm packages.
