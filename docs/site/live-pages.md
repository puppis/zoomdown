---
title: Web pages inside a slide
description: A live web page inside a slide, such as a demo or a simulation, that you can click and type into while you present, with a picture standing in for it while the camera moves.
---

<a class="try" href="tour.html#slide=media">Open in the tour ↗</a>

A slide can hold a real web page: a demo, a simulation for a class, a notebook online. While you
present, the page is live: you can click in it, scroll it and type into it.

## Put a web page on a slide

`[[iframe: address #name width=… height=…]]` shows the page at that address, in a frame of that
size. The width and the height are required. Here the page is a small simulation made for this
guide: type a number of throws, press the button, and the bars count the sums of two dice.

```zoomdown caption="A live page with a field, a button and bars that count the sums of two dice"
::: slide {#page}
## Two dice, thrown live

[[iframe: https://puppis.github.io/zoomdown/live/dice.html #dice width=12 height=5.5]]
:::
```

Not every address works. Some sites do not allow their pages to be shown inside another page,
and such a page stays blank in the frame. So try an address in the preview before the talk. If
the frame stays blank, open the page in a browser tab instead, or point to it with a
[link in the text](text.html#links).

The address is a web address starting with `http://` or `https://`, or a path relative to the
deck file for a page you made yourself, such as a simulation for your class:

```text
talk/
  slides.zd
  demo/
    index.html
```

```markdown
[[iframe: demo/index.html #demo width=12 height=5.5]]
```

Like any element, the frame goes below the element before it. A frame has no border;
`stroke-width=2` draws one, in the frame's `color`.

## What the audience sees while the camera moves

The page is live only while the camera rests on its slide. During a zoom, in a tile and after
the camera leaves, a picture stands in for the page: by default a lightly tinted box with the
address, or the `title` you give. `poster` names a picture of the page to show instead, so that
the slide looks right even when the page is not live:

```markdown
[[iframe: https://example.org/demo #demo width=12 height=6 poster=assets/demo.png]]
```

The same picture stands in for the page wherever the page cannot be live:

- A printout of the deck shows the poster, or the tinted box.
- A recorded talk keeps what you do on the deck, not inside the page. To have your clicks in
  the page in the talk, share the screen with **S** before you start, as in
  [Show another program during a talk](recording.html#show-another-program-during-a-talk): a
  click into the page then counts as leaving the deck, and the screen is filmed until you click
  back on the slides. Without a share, the video of the talk shows the poster, or the tinted
  box, in the page's place. The player manual explains it in
  [Leaving the deck during a recording](manual-player.html#leaving-the-deck-during-a-recording).

## Pages in an exported deck

A page given by a path relative to the deck travels with an export of the deck, with the files
it loads by relative paths: [A folder for a web server](manual-command.html#a-folder-for-a-web-server)
in the command line manual says which files go along. Such a page works without an internet
connection, unless it loads something from the web itself.

A page given by a web address stays on its site. Showing it needs an internet connection, in the
preview, in the desktop app and in every export.

## Click and type in the page while you present

Clicks and keys go to the page, except the keys the deck itself uses, such as the arrows: those
move the presentation as usual. Text typed into a field of the page always goes to the page,
the arrows included: in a field, → moves the cursor, not the presentation.

To give the keys back to the deck after typing, click the slide outside the page, then press →.
The arrows of the footer move the presentation at any time, wherever the keys go. Try it below:
type a number into the field and press the button, then click the slide outside the page, and
press → to show the line below the page.

```zoomdown caption="A live page with a field and a button; at the next step, a line appears below it"
::: slide {#type-then-move}
## Type, then move on

[[iframe: https://puppis.github.io/zoomdown/live/dice.html #dice width=12 height=4.5]]

Back in the deck: → showed this line. {step=1}
:::
```

A page from another site works differently: while the pointer is over it, it receives every key,
the arrows included. Move the pointer off the page to give the keys back to the deck.

While you draw with the pen, the page lets the pointer through, so that a stroke can cross it.

All the options: [[[iframe]]](manual-markup.html#iframe) in the markup manual.
