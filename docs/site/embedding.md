---
title: A deck inside a web page or a notebook
description: Show a deck inside a web page of your own with one HTML element, a page and a deck in one folder, why the page needs a web server, write the deck inside the page, leave out parts of the player, place and drive the deck from a script, and show decks in a Jupyter notebook.
---

The player does not have to fill a page of its own. It can be one part of a web page you write:
lecture notes with a deck between two paragraphs, a course site with one deck per chapter, an
article with a live figure. It can also show decks in a Jupyter notebook. This documentation is
made that way: each live example is a deck inside the page.

A deck inside a page keeps everything the player does: the pen, the laser, the whiteboard, full
screen. The rest of the page stays as it is, with its own fonts, colors and scrolling. The arrow
keys reach the deck only after a click on it, so until then they scroll the page as usual.

## Show a deck in a web page with one HTML element

Two lines of HTML show a deck:

```html
<script type="module" src="https://puppis.github.io/zoomdown/zoomdown/zoomdown.js"></script>

<zoom-down src="talk/slides.zd"></zoom-down>
```

The first line loads the player, once per page. The second shows a deck: `src` is the address of
a `.zd` file or of a PDF, relative to the page. The deck is as wide as the space around it, and as
tall as it needs to be. A height written on the element itself, `style="height: 400px"`, is kept
instead.

Here is a whole example: a folder with a page and a deck.

```text
course/
├── index.html
└── talk/
    └── slides.zd
```

The page, `index.html`:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Lecture 1</title>
  <script type="module" src="https://puppis.github.io/zoomdown/zoomdown/zoomdown.js"></script>
</head>
<body>
  <h1>Lecture 1</h1>
  <p>The slides of today's lecture:</p>
  <zoom-down src="talk/slides.zd"></zoom-down>
</body>
</html>
```

The deck, `talk/slides.zd`, is any deck, such as this one:

```markdown
::: slide {#hello}
# Hello from a web page
:::
```

The player loaded here comes from this documentation site, so the page needs the internet. To keep
a copy next to your own pages, run `npm run build:standalone` in the ZoomDown folder: it writes the
player to `dist/standalone/`. Put that whole folder on your site and point the first line at its
`zoomdown.js`.

## Open the page from a web server

A page that shows a deck from a file must be opened from a web server, at an address that starts
with `http://` or `https://`. A double-click on `index.html` opens it from the disk instead, at an
address that starts with `file://`, and browsers do not let such a page read other files, so the
deck cannot load. A copy of the player kept next to the page needs a web server for the same
reason.

- **On your computer**, start a small web server in the folder `course` and open the address it
  prints, for example with `python3 -m http.server 8000` and then `http://localhost:8000/`.
- **On a course site or any website**, upload the page and the folder `talk` together, so that
  the deck stays next to the page. Some course sites remove `<script>` elements from the pages
  you write: there, put an exported deck online instead, as in [Export a folder for a web
  server](exporting.html#export-a-folder-for-a-web-server), and link to it.
- **A deck on another website**, `src="https://example.org/talk/slides.zd"`, loads only if that
  site allows other sites to read its files. It does so with a header named
  `Access-Control-Allow-Origin` (this rule is called CORS). GitHub Pages sends it for every file,
  and many other sites do not. The files the deck uses, such as its images, follow the same rule.

When the element stays empty, the browser's console (in its developer tools) says why: a file
that was not found, a page opened from the disk, or a site that does not allow reading its files.

## Write the deck inside the page

The markup of a deck can also be written in the page itself. It goes inside a
`<script type="text/markdown">` element, whose text the browser keeps exactly as it is written:

```html
<zoom-down>
<script type="text/markdown">
::: slide {#hello}
# Written inside the page

This deck has no file of its own.
:::
</script>
</zoom-down>
```

Such a deck needs no file of its own, so it suits an online HTML editor, where no folder sits next
to the page. A page that holds its deck this way and takes the player from this documentation site
also works when opened from the disk with a double-click, as long as the computer is online. The
images and other files the deck names are read like a deck file, so they need a web server.

A deck written in the page, and a PDF, take the colors of the page around them: its background and
its text color. A deck from a `.zd` file keeps its own colors. The attributes `background` and
`foreground` choose the colors instead.

## Leave out parts of the player

A page that shows a small example has no use for the camera or the recorder. `without` names the
parts to leave out, separated by spaces or commas, and their buttons and keys go with them:

```html
<zoom-down src="talk/slides.zd" without="camera screen record"></zoom-down>
```

| Name | What goes |
| --- | --- |
| `outline` | the outline of the slides and its ☰ button |
| `pen` | the pen, its colors, undo, redo and clear |
| `whiteboard` | the whiteboard |
| `camera` | the camera picture |
| `screen` | filming the screen |
| `record` | recording a talk and playing talks back |
| `print` | the PDF printout |
| `export` | the Export button, which saves the deck as a web page or a talk as a video |
| `fullscreen` | the full screen button and its key |
| `settings` | the ⚙ button and the settings, among them the speed at which steps play |

Whatever is left out, a few things always stay:

- → (or Space) and ←, and the ← and → buttons under the slides, with the number of the step;
- Home, back to the first step, and A, which plays the step again;
- the laser and the spotlight: hold Shift, and press L to switch between them;
- the links on the slides.

So a deck with every part left out is a plain demonstration that the reader steps through:

```zoomdown without="outline pen whiteboard camera screen record print export fullscreen settings" code=closed caption="Every part of the player left out: the arrows, the step number and the laser remain."
::: slide {#plain}
# Only the essentials

Click on this slide, then press → and ←, or hold Shift and move the mouse.

The next step. {step=1}
:::
```

The element takes a few more attributes:

| Attribute | Meaning |
| --- | --- |
| `src` | the deck: a `.zd` file or a PDF |
| `without` | the parts to leave out, as above |
| `start` | the first step shown: a number from 0, or a slide, by its id or by its title as the outline shows it |
| `title` | the title of the deck |
| `outline` | open the outline at the start |
| `use-location` | write the step in the page's address, as a player in a page of its own does |
| `background`, `foreground` | the colors of the background and of the text |

## Put a deck in a page from a script

A page built with a bundler, such as Vite, can import the player and place a deck from its own
script, with `mountDeck`:

```ts
import { mountDeck } from 'zoomdown';

const deck = await mountDeck(document.querySelector('#lecture'), '/decks/lecture/slides.zd', {
  features: { camera: false, record: false },
});
```

The first argument is the element that holds the deck. Give it a size in your own style sheet (a
height, or an `aspect-ratio`): the player fills it. The second is the deck, the address of a
`.zd` file or of a PDF. The options leave out features, as `without` does, and `start` names the
first step. Several decks can share a page: each one answers the keys after a click on it.

`await mountDeck(...)` gives back the deck once it is ready, on its first step. When the deck
cannot be shown, the promise fails with the error instead: a file that cannot be read, or a
mistake in the deck, which the player then also shows in its place.

## Drive the deck from the page

`mountDeck` returns a **handle**, an object through which the page moves the deck, for buttons of
its own or a table of contents:

```ts
await deck.next();            // the next step, played
await deck.previous();        // the step before
await deck.goTo(4);           // the fifth step, counted from 0
await deck.goTo('results');   // the first step of the slide written ::: slide {#results}
deck.toggleOutline();         // open or close the outline

deck.on('stop', ({ index, slide }) => {
  console.log(`step ${index} of ${deck.length}, on the slide ${slide}`);   // counted from 0
});
```

`goTo` takes the number of a step, or a slide: its id, or its title as the outline shows it. A
slide that the deck does not have is an error. The `stop` event names the slide by its title.

A `<zoom-down>` element has the same handle: `const deck = await element.ready` gives it once
the deck is shown. When the deck could not be shown, it gives `null` instead, and the browser's
console says why. When a page removes a deck, `deck.destroy()` frees what the player used.

## Show decks in a Jupyter notebook

A small Python file, `zoomdown_nb.py`, shows decks in a notebook. It is in the folder
`docs/site/` of ZoomDown: copy it next to your notebook. Then, in a first cell:

```python
import zoomdown_nb
```

From then on, a cell that starts with `%%deck` holds the markup of a deck, and nothing else. Running
the cell shows the deck under it:

```markdown
%%deck
::: slide {#hello}
# A deck in a cell
:::
```

The line `%%deck` takes options: `--title "A name"`, `--start 2`, `--outline`, `--height 500px`,
and `--without`. In a notebook the camera, the recorder and filming the screen are left out unless
you say otherwise. `--without` replaces that list with its own: `--without camera,record,pen`. Its
names are separated by commas, since a space would end the option (in quotes, spaces work too:
`--without "camera record"`). `--without none` keeps every part. The HTML attribute `without`, in
contrast, takes spaces or commas, and has no `none`: leaving it out keeps every part.

`%deck paper.pdf`, on one line, shows a PDF or a `.zd` file. The player comes from this
documentation site, so the notebook needs the internet; the environment variable
`ZOOMDOWN_BUNDLE` can name another copy. It works in JupyterLab, in the classic notebook and in
JupyterLite. The notebooks of this documentation, such as [Your first deck, step by
step](first-deck.html), are written this way.

## A complete example page

The ZoomDown folder has a page that does all of this: `examples/embed/index.html`. With `npm run
dev`, open `http://localhost:5173/examples/embed/index.html`. It places a deck in a box you can
resize, with buttons and a list of slides of its own under it, and a second, smaller deck with most
parts left out.

## All the details

The [API manual](api.html) describes [mountDeck](api.html#mountdeck), its
[options](api.html#mountdeckoptions) and the [handle](api.html#deckhandle) it returns, with every
method and event.
