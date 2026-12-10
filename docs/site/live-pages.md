---
title: Web pages inside a slide
description: A live web page inside a slide, such as a demo or a simulation, that you can click and type into while you present, with a picture standing in for it while the camera moves.
---

<a class="try" href="tour.html#slide=media">Open in the tour ↗</a>

A slide can hold a real web page: a demo, a simulation, a notebook online. While you present, the
page is live: you can click in it, scroll it and type into it.

## Put a web page on a slide

`[[iframe: address #name width=… height=…]]` shows the page at that address, in a frame of that
size. The width and the height are required.

```zoomdown
::: slide {#page}
## A page of this guide, live

[[iframe: reference.html #reference width=13 height=6.5]]
:::
```

The address is a web address starting with `http://` or `https://`, or a path relative to the deck
file, such as `demo/index.html` for a page you made yourself. Like any element, the frame goes
below the element before it. A frame has no border; `stroke-width=2` draws one, in the frame's
`color`.

## What the audience sees while the camera moves

The page is live only while the camera rests on its slide. During a zoom, in a tile and after
the camera leaves, a picture stands in for the page: by default a lightly tinted box with the
address, or the `title` you give. `poster` names a picture of the page to show instead, so that
the slide looks right even when the page is not live:

```markdown
[[iframe: https://example.org/demo #demo width=12 height=6 poster=assets/demo.png]]
```

A printout of the deck shows the poster, or the tinted box, never the live page.

## Click and type in the page while you present

Clicks and keys go to the page, except the keys the deck itself uses, such as the arrows: those
move the presentation as usual. Text typed into a field of the page always goes to the page.

A page from another site works differently: while the pointer is over it, it receives every key,
the arrows included. Move the pointer off the page to give the keys back to the deck.

While you draw with the pen, the page lets the pointer through, so that a stroke can cross it.

## Pages that stay blank

Some sites do not allow their pages to be shown inside another page. Such a page stays blank in
the frame: open it in a browser tab instead, or point to it with a
[link in the text](text.html#links).

All the options: [[[iframe]]](manual-markup.html#iframe) in the markup manual.
