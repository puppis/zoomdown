---
title: Images and videos
description: Pictures from a file or a web address and their size, animated pictures that play at a click, and videos with or without sound.
---

<a class="try" href="tour.html#slide=images">Open in the tour ↗</a>

A picture is written as in Markdown, `![a description](file)`. The same line shows a video when
the file is one.

## Show a picture

```zoomdown
::: slide {#picture}
## A picture

![An orbit](live/orbit.png){width=3}
:::
```

The file comes between the parentheses: a path relative to the deck file, such as
`figures/plot.png`, or a web address. The words between the square brackets describe the picture,
as in Markdown; they are not shown. Like a paragraph, the picture goes below the element before
it.

`width=3` makes the picture 3 units wide, and its height follows its proportions. `height`
sets the height instead. Without either, a picture takes the whole width of the slide, margins
aside, so give it a size.

## Picture formats: PNG, JPEG, GIF, WebP and SVG

PNG, JPEG, GIF, WebP and SVG files work. An SVG file is drawn as shapes, so it stays sharp at any
zoom: it is the best choice for diagrams drawn in another program.

> **Tip** Text inside an SVG file is not shown. Before you export a drawing as SVG, turn its text
> into outlines (paths) in your drawing program.

## Animated GIF, PNG and WebP pictures

An animated GIF, PNG or WebP shows its first frame, as a still picture, until `play` asks it
to play:

- `play=once` plays it once when it appears, and keeps its last frame;
- `play=loop` plays it over and over until the next click.

Here the picture appears at the first click and plays once:

```zoomdown
::: slide {#animated}
## An animated picture

Click to see the orbit.

![An orbit](live/orbit.png){width=3 play=once step=1}
:::
```

## Play a video

A file ending in `.mp4`, `.webm`, `.mov`, `.m4v`, `.ogv` or `.ogg` is a video. It is written as
a picture and takes the same `play`:

```markdown
![The experiment](assets/experiment.mp4){width=8 play=once step=1}
```

Without `play`, the video shows its first frame. Videos start without sound, since browsers may
refuse to play a video with sound before a click; `muted=false` turns the sound on.

A few things to know about videos:

- A video plays at its own pace. Going back with ← skips over it instead of playing it
  backward.
- A browser plays only the formats it knows. WebM videos play in every browser; some browsers on
  Linux cannot play MP4. A video the browser cannot play stays blank, and the rest of the deck
  works.
- An export as a single HTML file holds the videos inside it, which makes the file large. For a
  deck with long videos, export a folder instead.

All the options: [Images and video](manual-markup.html#images-and-video) in the markup manual.
