---
title: Exporting: PDF, web pages and videos
description: What a deck can become (a PDF, a single HTML file, a folder for a web server, a video of a talk), and which tool makes each one; then how to make each of them.
---

<a class="try" href="tour.html#slide=player">Open in the tour ↗</a>

Besides presenting it, you can turn a deck into files to share. This page first lists what you
can make and with which tool, then shows how to make each one.

## What you can make from a deck

| Output | What it is | Good for | Notes and recorded talks |
| --- | --- | --- | --- |
| **A PDF** | one page for each step, or for each slide, showing the slides as they look | handouts, printing, sending to someone who does not use ZoomDown | neither |
| **A single HTML file** | the whole presentation in one file, which opens in any browser with a double-click | sending by e-mail, a USB stick, presenting on another computer | notes unless you leave them out; no talks |
| **A folder for a web server** | the presentation as a folder of files | publishing on a website, for instance a course page | notes and talks, unless you leave them out |
| **A video of a talk** | an ordinary MP4 or WebM video of a recorded talk | uploading to a video site, sending a lecture to students | the talk itself |

The HTML file and the folder are presentations, not pictures: whoever opens them can move through
the deck, use the outline, the pen and the laser, exactly as you do. They need a browser with
WebGL 2, as every deck does. The **notes** are the presenter's notes that a deck may carry (how to
write them is explained in Writing slides); leave them out of a copy you give to others.

## Which tool makes what

Four tools work with a deck, and they cannot all do the same things:

- the **desktop app**;
- **`zoomdown serve`**, the preview in the browser;
- an **exported deck** (the HTML file or the folder) opened in a browser;
- the **`zoomdown build`** command, which only exports and shows nothing.

The first two can save files with the deck. An exported deck cannot, and that makes most of
the differences:

| | Desktop app | `zoomdown serve` | Exported deck | `zoomdown build` |
| --- | --- | --- | --- | --- |
| Present and navigate: keys, outline, laser, pen, whiteboard | yes | yes | yes | – |
| Save the whiteboard | yes | yes | – | – |
| Draw from a tablet | yes | with `--host` | – | – |
| Record a talk | saved with the deck | saved with the deck | downloaded at the end | – |
| A PDF | yes | yes | yes | – |
| A single HTML file | yes | yes | – | yes |
| A folder for a web server | yes | yes | – | yes |
| A video of a talk | MP4 with ffmpeg, else WebM | MP4 with ffmpeg, else WebM | WebM | – |

A dash means that the tool cannot do it; `zoomdown build` shows nothing, so it presents nothing.

## Print a deck to PDF

Press **P**, or the **Print** button in the footer. Each page of the PDF is a picture of the
screen: its text cannot be selected, searched or clicked, but the slides become the bookmarks of
the PDF, to jump to each one. A dialog offers two choices:

- **Pages**: every step, or each slide once. **Every step** gives one page per press of →: a
  paragraph shown at the first click and hidden at the third is on the pages of the first and
  second clicks, and gone from the third. **Each slide once** prints every slide as it looks at
  its last step, which makes a short handout; there, that paragraph is not printed at all. The
  [player manual](manual-player.html#printing-to-pdf) counts the pages of a slide with a child.
- **Sharpness**: how many pixels wide each page is. Sharper pages make a larger file.

The deck then moves through its steps on its own while the pages are made, and the browser
downloads the PDF. Pen strokes, the whiteboard and the camera are not printed.

## Export a single HTML file

Press **X**, or the **Export** button in the footer. In the dialog, choose:

- this deck as a web page;
- **One HTML file** as the form;
- where to save it: a place you choose (in the desktop app, Chrome and Edge), a build folder next
  to the deck, or your downloads folder.

The export takes a few seconds.

From a terminal, `zoomdown build` does the same:

```bash
zoomdown build talk/slides.zd -o out --one-file
```

This writes `out/offline.html`. The file holds everything the deck needs: the player, the
fonts, your deck and the images, videos and local web pages it names. It opens with a double-click, in a
browser with WebGL 2, and needs no internet connection, except for what the deck loads from the
web itself, such as a live page at an `https://` address. It weighs about 15 MB before your own
files, so long videos make it large. Recorded talks are left out.

## Export a folder for a web server

In the Export dialog, choose **A folder for a website** as the form. From a terminal, leave out
`--one-file`:

```bash
zoomdown build talk/slides.zd -o out
```

The folder holds an `index.html` and the files it needs. Copy the whole folder to a website,
such as a course page or GitHub Pages, and share the address of its `index.html`. A browser cannot
play the folder from your disk with a double-click (the page then says so): it needs a web server,
which is why the single HTML file exists. To check the folder before publishing it, open it with the desktop app
(File, Open Deck), or with `zoomdown serve out/talk`: both show an exported folder as it is.

The folder also takes along the deck's recorded talks, so that visitors see the **Talk** button
and can play them on the deck. To publish the deck without them, tick **Leave out the recorded
talks** in the dialog, or give `zoomdown build` the option `--without-talks`:

```bash
zoomdown build talk/slides.zd -o out --without-talks --without-notes
```

This line also leaves out the presenter notes, for a folder that the audience sees.

The exported folder only reads from the web server: nothing a visitor does writes into it. A talk
that a visitor records is downloaded to their own computer, and a whiteboard is not saved.

## Export the video of a talk

The Export dialog (**X**) also lists every recorded talk. Choose one, then how the video is made
(by ffmpeg in the background where it can, or by the page while the talk plays once) and where to
save it. This is the same video as **Render video** on the previous page, with more choices of
size and shape.

## Things to know about exports

- An export is a copy. After you change the deck, export it again.
- The presenter notes are part of the HTML file and of the folder unless the dialog's **Leave
  out the presenter notes** is ticked, or `zoomdown build` gets `--without-notes`: do that for a
  deck you hand to the audience.
- An export holds your slides, not the markup you wrote them in: the deck travels already
  parsed, without its comments, and only the files the deck names come along (a README or a
  draft next to the deck stays behind). To let others study the markup, tick **Include the
  markup the deck is written in** in the dialog, or give `zoomdown build` the option
  `--with-source`; the tour of this documentation is exported that way. What the slides show
  can still be read and copied from the page, as from any web page.
- The keys and other settings belong to each viewer's browser, not to the export.

Every option of the Export dialog is in the
[player manual](manual-player.html#exporting-a-deck-as-a-web-page), and every option of
`zoomdown build` in the [command line manual](manual-command.html#zoomdown-build-exporting-a-deck).
