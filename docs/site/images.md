---
title: Images and videos
description: Pictures from a file or a web address and their size, animated pictures that play at a click, and videos with or without sound.
---

<a class="try" href="tour.html#slide=images">Open in the tour ↗</a>

A picture is written as in Markdown, `![a description](file)`. The same line shows a video when
the file is one.

## Show a picture

A picture usually comes from a file in the deck's folder, or in a folder inside it, for instance
a folder `figures` in the folder `talk` of [Getting started](getting-started.html):

```text
talk/
  slides.zd
  figures/
    orbit.png
```

Then write, in `slides.zd`:

```markdown
![An orbit](figures/orbit.png){width=3}
```

The path between the parentheses is relative to the deck file: `figures/orbit.png` is the file
`orbit.png` in the folder `figures` next to `slides.zd`. A path that leads to no file is an error:
the preview shows its line and `Image not found`.

The file can also be a web address. The example below takes its picture from this site, so you
can copy it into any deck as it is:

```zoomdown caption="A small picture of an orbit below the heading"
::: slide {#picture}
## A picture

![An orbit](https://puppis.github.io/zoomdown/live/orbit.png){width=3}
:::
```

The words between the square brackets describe the picture, as in Markdown; they are not shown.
Like a paragraph, the picture goes below the element before it.

`width=3` makes the picture 3 units wide, and its height follows its proportions. `height`
sets the height instead. Without either, a picture takes the whole width of the slide, margins
aside, so give it a size.

## Picture formats: PNG, JPEG, GIF, WebP and SVG

PNG, JPEG, GIF, WebP and SVG files work. An SVG file is drawn as shapes, so it stays sharp at any
zoom: it is the best choice for diagrams drawn in another program.

An SVG picture is the size of its frame, the area its file declares (its `viewBox`), as in a
browser: `width=` or `height=` sizes the frame, other elements are placed against the frame, and
whatever the file draws outside the frame is cut away. Two pictures cut from one figure with
the same frame therefore line up. Dashed lines, hatched and patterned fills, clip paths, masks
and the bitmap pictures inside the file are drawn as well.

> **Warning** Text inside an SVG file is not shown: the labels of a figure disappear. Before you
> save a drawing as SVG, turn its text into outlines (paths) in your drawing program: Path ▸
> Object to Path in Inkscape, Type ▸ Create Outlines in Illustrator.

To check that a figure's labels survived, open the SVG file in a text editor and search for
`<text`. If you find it, the labels are still text and will be missing on the slide. The
browser's console also warns about such a file when the deck loads.

## Animated GIF, PNG and WebP pictures

An animated GIF, PNG or WebP shows its first frame, as a still picture, until `play` asks it
to play:

- `play=once` plays it once when it appears, and keeps its last frame;
- `play=loop` plays it over and over until the next click.

Here the picture appears at the first click and plays once:

```zoomdown caption="At the first click, an animated orbit appears and plays once"
::: slide {#animated}
## An animated picture

Click to see the orbit.

![An orbit](https://puppis.github.io/zoomdown/live/orbit.png){width=3 play=once step=1}
:::
```

## Play a video

A file ending in `.mp4`, `.webm`, `.mov`, `.m4v`, `.ogv` or `.ogg` is a video. It is written as
a picture and takes the same `play`. Without `play`, the video shows its first frame.

```zoomdown caption="A four-second silent clip that appears and plays once at the first click"
::: slide {#video}
## A video

Click to play the clip.

![A short clip](https://puppis.github.io/zoomdown/live/clip.mp4){width=6 play=once step=1}
:::
```

The extension only names the container of the video. Inside it, the picture and the sound are
encoded in a format of their own, and the browser must know that format too. The safest choice
is an MP4 file with H.264 video and AAC sound, which most video programs make by default; the
clip above is H.264 in MP4. Some browsers on Linux cannot play H.264: there a WebM file is the
usual alternative.

A video the browser cannot play stays blank: an empty frame on the slide, while the rest of the
deck works. The browser's console then says why. Drag the file onto a browser tab to try it
alone; if it does not play there either, convert it to MP4 with H.264, for instance with
HandBrake or with `ffmpeg -i clip.mov -c:v libx264 -pix_fmt yuv420p -c:a aac clip.mp4`.

Videos start without sound: `muted=false` turns the sound on. A browser lets a page play sound
only after a click or a key press in it, so give a video with sound a step:

```markdown
![The experiment](figures/experiment.mp4){width=8 play=once step=1 muted=false}
```

The press of → that plays it is a key press. A video with sound that plays as soon as the deck
opens, before any press, may not play at all.

A few more things to know about videos:

- A video plays at its own pace. Going back with ← skips over it instead of playing it
  backward.
- An export as a single HTML file holds the videos inside it, which makes the file large. For a
  deck with long videos, export a folder instead.

All the options: [Images and video](manual-markup.html#images-and-video) in the markup manual.
