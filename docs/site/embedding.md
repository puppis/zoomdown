---
title: A deck inside a web page or a notebook
description: Embed a deck in a web page or a Jupyter notebook. Choose which controls to show and use a script to navigate the deck.
---

You can put a deck between paragraphs of lecture notes, add one to each chapter of a course or use
one as an interactive figure in an article. You can also show decks in Jupyter notebooks. Each live
example in this guide is an embedded deck.

The embedded player includes the pen, laser, whiteboard and full screen mode. The rest of the page
keeps its own fonts, colors and scrolling. Arrow keys scroll the page until you click the deck.

## Show a deck in a web page with one HTML element

Add these two lines to your page.

```html
<script type="module" src="https://puppis.github.io/zoomdown/zoomdown/zoomdown.js"></script>

<zoom-down src="talk/slides.zd"></zoom-down>
```

The first line loads the player. Include it once per page. The second line displays a deck. Set
`src` to the path of a `.zd` file or PDF relative to the page. The player fills the available width
and adjusts its height automatically. To set a fixed height, add `style="height: 400px"` to the
element.

Here’s a complete example with the page and deck in one folder.

```text
course/
├── index.html
└── talk/
    └── slides.zd
```

Save the page as `index.html`.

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

Save your deck as `talk/slides.zd`. You can use this example.

```markdown
::: slide {#hello}
# Hello from a web page
:::
```

This example loads the player from the documentation site and needs an internet connection. To host
your own copy, run `npm run build:standalone` in the ZoomDown folder. Upload the entire
`dist/standalone/` folder to your site and point the first line at its `zoomdown.js` file.

## Open the page from a web server

Use a web server to load a deck from a file. The page address should start with `http://` or
`https://`. If you double-click `index.html`, the browser opens a `file://` address and blocks
access to other files. The same restriction applies to a local copy of the player.

- **On your computer**, run `python3 -m http.server 8000` in the `course` folder and open
  `http://localhost:8000/`.
- **On a website**, upload the page and the `talk` folder together. If your course site removes
  `<script>` elements, [export the deck to a
  folder](exporting.html#export-a-folder-for-a-web-server), upload it and link to it.
- **For a deck on another site**, use its full address, such as
  `src="https://example.org/talk/slides.zd"`. The other site must allow your page to read the deck
  and its assets, including images. This browser rule is called CORS. GitHub Pages sends the
  required `Access-Control-Allow-Origin` header for every file. Many sites don’t.

If the player stays blank, check the console in your browser’s developer tools. Look for a missing
file, a `file://` address or a message about access restrictions.

## Write the deck inside the page

You can write the deck directly in the page. Put it inside a `<script type="text/markdown">`
element so the browser preserves the markup.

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

This works well in online HTML editors where you can’t put a separate file next to the page. If you
load the player from this documentation site, you can also double-click the page to open it while
online. You’ll still need a web server for any images or other files the deck uses.

Inline decks and PDFs inherit the page’s background and text colors. A `.zd` file keeps its own
colors. Set `background` and `foreground` to override these defaults.

## Leave out parts of the player

For a short example, you might want to hide the camera and recorder. List the features to remove in
`without`, separated by spaces or commas. This also removes their buttons and keyboard shortcuts.

```html
<zoom-down src="talk/slides.zd" without="camera screen record"></zoom-down>
```

| Name | Feature to hide |
| --- | --- |
| `outline` | the outline of the slides and its ☰ button |
| `pen` | the pen, its colors, undo, redo and clear |
| `whiteboard` | the whiteboard |
| `camera` | the camera picture |
| `screen` | screen capture |
| `record` | recording a talk and playing talks back |
| `print` | the PDF printout |
| `export` | the Export button, which saves the deck as a web page or a talk as a video |
| `fullscreen` | the full screen button and its keys (F, and F5 from a remote) |
| `settings` | the ⚙ button and the settings, among them the speed at which steps play |

These controls and links are always available.

- Press →, Space or Page Down to advance and ← or Page Up to go back. The buttons below the slides
  flank the step number.
- Press Home to return to the start or A to replay the current step.
- Hold Shift to point. Press L to switch between the laser and spotlight.
- Click a link on a slide to follow it.

Here’s a simple example with all optional features turned off.

```zoomdown without="outline pen whiteboard camera screen record print export fullscreen settings" code=closed caption="Use the arrows to step through the deck. Hold Shift to point."
::: slide {#plain}
# Only the essentials

Click on this slide, then press → and ←, or hold Shift and move the mouse.

The next step. {step=1}
:::
```

You can also use the following attributes.

| Attribute | Meaning |
| --- | --- |
| `src` | the deck: a `.zd` file or a PDF |
| `without` | the parts to leave out, as above |
| `start` | the starting step (counting from 0), slide ID or title from the outline |
| `title` | the title of the deck |
| `outline` | open the outline at the start |
| `use-location` | write the step in the page's address, as a player in a page of its own does |
| `background`, `foreground` | the colors of the background and of the text |

## Put a deck in a page from a script

If you use a bundler such as Vite, import the player and call `mountDeck` from your script.

```ts
import { mountDeck } from 'zoomdown';

const deck = await mountDeck(document.querySelector('#lecture'), '/decks/lecture/slides.zd', {
  features: { camera: false, record: false },
});
```

The first argument is the container. Set its height or `aspect-ratio` in CSS and the player will
fill it. The second argument is the address of a `.zd` file or PDF. Use `without` to omit features
and `start` to choose the first step. If a page contains several decks, click one to give it
keyboard focus.

`await mountDeck(...)` returns when the deck is ready at its first step. If a file is unreadable or
the deck contains an error, the promise rejects and the player displays the error in place of the
deck.

## Drive the deck from the page

`mountDeck` returns a **handle** that lets you control the deck from your own buttons or table of
contents.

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

Pass `goTo` a step number, a slide ID or the title shown in the outline. If the slide doesn’t
exist, `goTo` reports an error. The `stop` event identifies the slide by title.

For a `<zoom-down>` element, use `const deck = await element.ready` to get the same handle. If the
deck fails to load, the result is `null`. Check the browser console for details. Call
`deck.destroy()` when you remove a deck to release the resources it used.

## Show decks in a Jupyter notebook

Copy `docs/site/zoomdown_nb.py` from the ZoomDown folder into the folder that contains your
notebook. Run this in the first cell.

```python
import zoomdown_nb
```

Start a new cell with `%%deck` and put only the deck markup below it. Run the cell to see the deck
underneath.

```markdown
%%deck
::: slide {#hello}
# A deck in a cell
:::
```

The `%%deck` line accepts `--title "A name"`, `--start 2`, `--outline`, `--height 500px` and
`--without`. By default, notebooks omit the camera, recorder and screen capture. Use `--without
camera,record,pen` to replace that list. Separate names with commas or quote the whole list, as in
`--without "camera record"`. Use `--without none` to keep all features.

In HTML, `without` accepts spaces or commas. To keep all features, omit the attribute. HTML doesn’t
accept `none` here.

Use `%deck paper.pdf` on a single line to show a PDF. The same command works with a `.zd` file. The
notebook loads the player from this documentation site, so it needs internet access unless you set
`ZOOMDOWN_BUNDLE` to another copy. This works in JupyterLab, the classic notebook and JupyterLite.
See [Your first deck, step by step](first-deck.html) for an example.

## A complete example page

Run `npm run dev` in the ZoomDown folder and open
`http://localhost:5173/examples/embed/index.html`. The page in `examples/embed/index.html` shows a
resizable deck with custom buttons and a slide menu. A second, smaller deck shows how to hide most
controls.

## All the details

See [mountDeck](api.html#mountdeck), its [options](api.html#mountdeckoptions) and the
[handle](api.html#deckhandle) in the [API manual](api.html) for a list of methods and events.
