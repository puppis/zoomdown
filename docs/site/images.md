---
title: Images and videos
description: Add and resize images, play animations on a click and control video playback and sound.
---

<a class="try" href="tour.html#slide=images">Open in the tour ↗</a>

Use Markdown image syntax, `![a description](file)`, for both images and videos. ZoomDown
recognizes the file type from its extension.

## Show a picture

Keep images beside your deck or in a subfolder. For example, add a `figures` folder to the `talk`
folder from [Getting started](getting-started.html).

```text
talk/
  slides.zd
  figures/
    orbit.png
```

Add this line to `slides.zd`.

```markdown
![An orbit](figures/orbit.png){width=3}
```

Paths are relative to the deck file. Here, `figures/orbit.png` refers to `orbit.png` in the
`figures` folder beside `slides.zd`. If ZoomDown can’t find it, the preview shows the line and
reports `Image not found`.

You can also use a URL. The example below loads an image from this site, so you can copy it
directly into your deck.

```zoomdown caption="A small picture of an orbit below the heading"
::: slide {#picture}
## A picture

![An orbit](https://puppis.github.io/zoomdown/live/orbit.png){width=3}
:::
```

The words in square brackets describe the image. They don’t appear on the slide. The image follows
the previous element like a paragraph.

Set `width=3` to make the image 3 units wide and keep its proportions. You can set `height`
instead. With neither attribute, the image fills the space between the margins.

## Picture formats: PNG, JPEG, GIF, WebP and SVG

ZoomDown supports PNG, JPEG, GIF, WebP and SVG. Choose SVG for diagrams that need to stay sharp as
you zoom.

An SVG’s `viewBox` defines its frame. ZoomDown uses the frame to size and position the image and
clips anything outside it. Two images from the same figure line up if you keep the same frame.
ZoomDown also displays dashed lines, hatched and patterned fills, clip paths, masks and embedded
bitmaps.

> **Warning** ZoomDown doesn’t display SVG text. To keep labels visible, convert text to paths
> before saving the SVG. In Inkscape, use Path ▸ Object to Path. In Illustrator, use Type ▸ Create
> Outlines.

To check your labels, open the SVG in a text editor and search for `<text`. Any labels still stored
as text will be missing from the slide. The browser console also warns you when the deck loads.

## Animated GIF, PNG and WebP pictures

An animated GIF, PNG or WebP displays its first frame until you set `play`.

- `play=once` plays the animation when it appears and leaves the last frame visible.
- `play=loop` repeats the animation until the next click.

In this example the first click reveals the image and plays the animation once.

```zoomdown caption="At the first click, an animated orbit appears and plays once"
::: slide {#animated}
## An animated picture

Click to see the orbit.

![An orbit](https://puppis.github.io/zoomdown/live/orbit.png){width=3 play=once step=1}
:::
```

## Play a video

ZoomDown treats `.mp4`, `.webm`, `.mov`, `.m4v`, `.ogv` and `.ogg` files as videos. Use the same
`play` options as for animated images. Without `play`, the first frame stays on screen.

```zoomdown caption="A four-second silent clip that appears and plays once at the first click"
::: slide {#video}
## A video

Click to play the clip.

![A short clip](https://puppis.github.io/zoomdown/live/clip.mp4){width=6 play=once step=1}
:::
```

A file extension identifies the container. Your browser also needs to support the video and audio
formats inside it. MP4 with H.264 video and AAC audio works in most browsers. The example above
uses H.264 in MP4. Try WebM on Linux if your browser lacks H.264 support.

If a video stays blank, check the browser console for the cause. The rest of the deck still works.
Drag the video into a browser tab to test it on its own. If it won’t play there either, convert it
using HandBrake or `ffmpeg -i clip.mov -c:v libx264 -pix_fmt yuv420p -c:a aac clip.mp4`.

Videos start muted. To play sound, set `muted=false` and assign a step to the video. Browsers
usually require a click or key press before playing audio.

```markdown
![The experiment](figures/experiment.mp4){width=8 play=once step=1 muted=false}
```

Pressing → to reveal the video counts as a key press. A video with sound may fail to start if you
play it as soon as the deck opens.

Keep two things in mind when working with video.

- Videos play at their own speed. Pressing ← skips back over a video without playing it in reverse.
- A single HTML file includes the videos, which can make it large. For long videos, consider
  exporting a folder.

All the options: [Images and video](manual-markup.html#images-and-video) in the markup manual.
