---
title: Web pages inside a slide
description: Embed a web page or simulation in a slide and interact with it during your talk.
---

<a class="try" href="tour.html#slide=media">Open in the tour ↗</a>

You can embed a demo, classroom simulation or online notebook in a slide. Click, scroll and type in
the page while you present.

## Put a web page on a slide

Use `[[iframe: address #name width=… height=…]]` to embed a page. Both dimensions are required. Try
the simulation below. Enter a number of rolls and press the button to see how often each sum comes
up with two dice.

```zoomdown caption="A live page with a field, a button and bars that count the sums of two dice"
::: slide {#page}
## Two dice, thrown live

[[iframe: https://puppis.github.io/zoomdown/live/dice.html #dice width=12 height=5.5]]
:::
```

Test the page before your talk. Some sites block embedding, leaving a blank frame. If that happens,
open the page in a browser tab or [link to it from the slide](text.html#links).

Use an `http://` or `https://` address. For a local file, give the path relative to the deck.

```text
talk/
  slides.zd
  demo/
    index.html
```

```markdown
[[iframe: demo/index.html #demo width=12 height=5.5]]
```

The frame appears below the previous element. To add a border, set `stroke-width=2`. Use `color` to
choose the border color.

## What the audience sees while the camera moves

The page is interactive only when the camera rests on its slide. During a zoom, in a tile or after
you leave the slide, ZoomDown shows a tinted box with the page address or the `title` you specify.
Use `poster` to show an image of the page in its place.

```markdown
[[iframe: https://example.org/demo #demo width=12 height=6 poster=assets/demo.png]]
```

The same fallback appears in print and in recordings.

- A printout shows the poster or the tinted box.
- A recording captures your actions on the deck. To include interactions inside the page, [share
  your screen](recording.html#show-another-program-during-a-talk) with **S** first. When you click
  inside the page, ZoomDown starts capturing the shared screen. It stops when you click back on the
  slide. Without screen sharing, the video shows the poster or tinted box. See [Leaving the deck
  during a recording](manual-player.html#leaving-the-deck-during-a-recording).

## Pages in an exported deck

When you use a relative path, ZoomDown exports the page and the files it loads through relative
paths. See [which files the export includes](manual-command.html#a-folder-for-a-web-server). The
page works offline unless it loads other resources from the web.

A page at a web address stays on its original site. You need an internet connection to show it in
the app, preview or exported deck.

## Click and type in the page while you present

Clicks and keystrokes go to the page, except for presentation shortcuts such as the arrow keys.
Inside a text field, all keystrokes go to the field, so → moves the cursor.

To return keyboard control to the deck, click outside the page on the slide. The arrows in the
footer always work. Try entering a number and pressing the button below. Then click outside the
page and press → to reveal the next line.

```zoomdown caption="A live page with a field and a button; at the next step, a line appears below it"
::: slide {#type-then-move}
## Type, then move on

[[iframe: https://puppis.github.io/zoomdown/live/dice.html #dice width=12 height=4.5]]

Back in the deck: → showed this line. {step=1}
:::
```

An embedded page from another site receives all keystrokes, including the arrows, while the pointer
is over it. Move the pointer off the page to return control to the deck.

When the pen is active, you can draw across the embedded page.

All the options: [[[iframe]]](manual-markup.html#iframe) in the markup manual.
