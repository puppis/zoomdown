---
title: ZoomDown
description: Write slides in Markdown and zoom from an overview into the details.
---

With ZoomDown, you can put slides inside other slides. Start with an overview, zoom in to explain a
detail, then zoom back out so your audience can see how it fits into the talk.

A presentation is called a **deck**. Write it in Markdown and add formulas, images, diagrams and
animations. If you already have slides in a PDF, you can present them directly.

Present in the desktop app. You can point with a laser, draw on slides, write on a whiteboard, show
your camera feed and record your talk. Share the deck as a PDF or a web page that runs in any
browser, or turn the recording into a video.

Try the short lesson below. Click the slide, then press → on your keyboard or use the → button
below the slide to zoom into each part.

```zoomdown code=closed caption="The overview shows two sorting algorithms. The camera zooms in on each one in turn."
::: slide {#lesson}
# Sorting a list, in two parts

[[include: #insertion preview width=7]]
[[include: #merge preview]]
:::

::: slide {#insertion width=8 height=6}
# 1. Insertion sort {color=BLUE_D}

Take each item in turn and move it left to its place.

$$ \text{about } n^2 \text{ steps} $$
:::

::: slide {#merge width=8 height=6}
# 2. Merge sort {color=GREEN_D}

Sort each half of the list, then merge the two halves.

$$ \text{about } n \log n \text{ steps} $$
:::
```

## Where to start

- **Already have slides?** [Open a PDF](getting-started.html#open-a-pdf) or [combine several PDFs
  in one talk](existing-slides.html#put-several-pdfs-together-in-one-talk).
- **Starting from scratch?** [Install ZoomDown](getting-started.html) and [write your first
  deck](getting-started.html#write-your-first-deck).
- **Preparing a video lecture?** [Record your talk](recording.html) and [turn it into a
  video](recording.html#turn-a-talk-into-a-video).

## How this guide is organized

Follow the guide from installation to your first presentation, or use the search box to look up an
option in the reference manuals.

<!-- nav-map -->

## The tour deck

The [tour](tour.html) is a ZoomDown presentation. Each slide demonstrates a feature alongside the
markup that produces it. Try the examples in your own deck.

## The project and what it needs

I used Mikołaj Bojańczyk’s [Slajdomat](https://github.com/bojanczyk/slajdomat) for many years. It
inspired the idea of a talk as a tree of slides you can zoom through. In Slajdomat you draw slides
in Figma. In ZoomDown you write them in a text editor.

The [GitHub repository](https://github.com/puppis/zoomdown) contains the source code for ZoomDown,
this site and the tour.

- **To watch a deck**, use a browser with WebGL 2. Chrome, Edge, Firefox and Safari have supported
  it since 2021. On Linux without a graphics driver, Chrome and Chromium disable WebGL. The player
  explains how to turn it on.
- **To write and present slides**, the desktop app includes everything you need to display them,
  even formulas. You don’t need to install LaTeX or Python.
- **To [work from the source code](getting-started.html#build-zoomdown-from-source)**, install
  Git and Node.js with npm. Use Node.js 22.12 or later, or 20.19 or later in the 20.x series.
- **To [make an MP4 video](recording.html#turn-a-talk-into-a-video)**, install the free program
  ffmpeg. Without it, the browser saves video as WebM.
