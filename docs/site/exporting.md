---
title: Exporting: PDF, web pages and videos
description: Share your slides as a PDF, a single HTML file or a website. Export a recorded talk as a video.
---

<a class="try" href="tour.html#slide=player">Open in the tour ↗</a>

Choose a format based on how you want people to use your presentation.

## What you can make from a deck

| Output | What it is | Good for | Notes and recorded talks |
| --- | --- | --- | --- |
| **A PDF** | one page for each step, or for each slide, showing the slides as they look | handouts, printing, sending to someone who does not use ZoomDown | neither |
| **A single HTML file** | the whole presentation in one file, which opens in any browser with a double-click | sending by e-mail, a USB stick, presenting on another computer | notes unless you leave them out; no talks |
| **A folder for a web server** | the presentation as a folder of files | publishing on a website, for instance a course page | notes and talks, unless you leave them out |
| **A video of a talk** | an ordinary MP4 or WebM video of a recorded talk | uploading to a video site, sending a lecture to students | the talk itself |

Both web formats let viewers navigate the deck, open the outline and use the pen and laser. They
need a browser with WebGL 2. If you’ve written **presenter notes**, leave them out of the copy you
share with your audience.

## Which tool makes what

Your export options depend on where you open the deck.

- The **desktop app** opens the deck on your computer.
- **`zoomdown serve`** opens a preview in your browser.
- An **exported deck** runs in a browser from an HTML file or a website.
- **`zoomdown build`** exports the deck from a terminal without opening it.

Only the app and the browser preview can save files alongside the deck.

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

A dash means the option is unavailable.

## Print a deck to PDF

Press **P** or click **Print** in the footer. Each PDF page is an image. You can’t select, search
or click its text, but you can use PDF bookmarks to jump to a slide. The dialog lets you choose the
pages and their resolution.

- **Every step** prints one page per press of →. If a paragraph appears on click one and disappears
  on click three, it appears on pages one and two.
- **Each slide once** prints the final step of each slide. This makes a shorter handout and leaves
  out that paragraph. See [how child slides affect the page
  count](manual-player.html#printing-to-pdf).
- **Sharpness** sets the width of each page in pixels. Higher values produce sharper pages and a
  larger file.

ZoomDown advances through the steps automatically as it creates the PDF. The browser then downloads
the file. The PDF omits pen strokes, the whiteboard and the camera.

## Export a single HTML file

Press **X** or click **Export** in the footer.

1. Choose to export the deck as a web page.
2. Choose **One HTML file**.
3. Save it in the build folder beside the deck or in Downloads. In the desktop app, Chrome and
   Edge, you can also choose another location.

The export takes a few seconds.

To do the same from a terminal, run this command.

```bash
zoomdown build talk/slides.zd -o out --one-file
```

Double-click `out/offline.html` to open the deck in a browser with WebGL 2. The file includes the
player, fonts, slides and local images, videos and web pages. Only content loaded from the web,
such as a live `https://` page, needs an internet connection.

The file starts at about 15 MB before your own content. Long videos can make it much larger. This
format omits recorded talks.

## Export a folder for a web server

In Export, choose **A folder for a website**. From a terminal, omit `--one-file`.

```bash
zoomdown build talk/slides.zd -o out
```

Copy the entire output folder to a web server, such as your course website or GitHub Pages. Share
the address of `index.html`.

The folder needs a web server, so double-clicking `index.html` on disk won’t work. To preview it
before publishing, choose File ▸ Open Deck in the desktop app or run `zoomdown serve out/talk`. To
share a file people can double-click, use the single HTML file instead.

By default, the folder includes recorded talks. Visitors can click **Talk** to play them. To omit
recordings, select **Leave out the recorded talks** or use `--without-talks`.

The folder holds only the files your deck uses. To copy the other files in the deck's folder too,
select **Add the unused files of the deck’s folder** or use `--all-files`.

```bash
zoomdown build talk/slides.zd -o out --without-talks --without-notes
```

This example also leaves out presenter notes.

Visitors can’t change files on the server. Any talks they record download to their own computer.
They can’t save the whiteboard.

## Export the video of a talk

Press **X** and select a recorded talk. Choose a rendering method and save location. You can render
in the background with ffmpeg when available, or in the browser during playback. Export offers the
same video as **Render video**, with more control over its size and shape.

## Things to know about exports

- Export again after editing the deck. Existing copies won’t update automatically.
- Both web formats include presenter notes by default. For an audience copy, select **Leave out the
  presenter notes** or add `--without-notes` to `zoomdown build`.
- By default, ZoomDown exports the slides and the files they use. It leaves out the original
  markup, comments and unrelated files such as drafts and READMEs. Viewers can still read and copy
  the slide content.
- To share the markup as well, select **Include the source markup** or use
  `--with-source`. The tour uses this option.
- Each viewer’s browser remembers its own shortcuts and settings.

See the [player manual](manual-player.html#exporting-a-deck-as-a-web-page) for the Export dialog
and the [command line manual](manual-command.html#zoomdown-build-exporting-a-deck) for `zoomdown
build` options.
