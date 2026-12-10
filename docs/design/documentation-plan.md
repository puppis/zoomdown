# Rewriting the documentation and the tour

A plan for the documentation at docs/site (published at puppis.github.io/zoomdown) and for the
tour deck (examples/tour), written on 2026-12-10.

## What is wrong now

- Pages explain with words that are defined later or never: "forest", "pre-order", "viewport",
  "clip", "stop", "logical canvas", "front matter", "flow", "anchor". A reader who starts at the
  top meets them before they mean anything.
- Many sentences pack five facts and three exceptions. The reader has to know how ZoomDown works
  inside to follow them.
- Examples show several features at once and place everything by coordinates, so the point of an
  example is hard to see.
- Details that only matter to someone looking up one option (every setting of the recorder, every
  flag) sit in the middle of the guide. The player page alone is 8,000 words.
- Section titles name the mechanism ("Pre-order visits", "Stops, clips and recording", "Cuts")
  rather than what a reader wants to do.
- Nothing shows, early on, the usual ways of using ZoomDown (a PDF you already have, Slajdomat
  slides), nor the things a deck can be turned into (a PDF, a web page, a video).

## Rules for every guide page

The guide is everything outside "Reference manuals". It is read from top to bottom, page after
page, in the order of the sidebar.

1. **No forward references.** A page uses only what earlier pages explained. When a later page
   must be mentioned, say so plainly once ("explained in Steps and animation") and do not rely
   on it. Links into the reference manuals are fine, at the end of a section ("All the options:
   ...").
2. **Principle first, then how.** Start a page or section with what the feature is for, in one or
   two plain sentences, then a small example, then what the example shows. Details last, or in
   the manual.
3. **Simple language.** Short sentences. One idea per sentence. Common words ("the slide inside",
   "the click that shows it") over technical ones. No chains of semicolons. A technical term is
   introduced once, with a plain explanation, and then used the same way everywhere (see the
   vocabulary below).
4. **Small examples.** Each example shows one feature, two at most. No coordinates unless the
   example is about coordinates; let the text flow. Two examples side by side that contrast two
   choices are welcome. Live examples (```zoomdown fences) are short: a slide or two.
5. **No details that belong to the manual.** A guide page shows the common case and names the
   manual section that has the rest. Every attribute, edge case and exception lives in a manual.
6. **Titles say what the section is about**, in words a reader would search for: "Draw on a
   slide", "Export a single HTML file", "Put several PDFs in one talk", not "Ink" or "Clips".
7. American spelling, no em dashes. Never mention Manim (the dependency manim-web may be named
   where needed).

### A sample of the tone

> A slide can show another slide inside it, as a small picture. When you present, the camera
> zooms into that picture until the inner slide fills the screen, shows it, and zooms back out.
> This is how a talk keeps its overview: the outer slide stays in view, and each detail lives
> inside it.

## Vocabulary

| Term | Meaning, as the guide introduces it |
| --- | --- |
| deck | the presentation: a `.zd` text file (or a PDF) that ZoomDown opens |
| slide | a page of the deck, written `::: slide {#name}` ... `:::` |
| canvas, units | every slide is a drawing area 16 units wide and 9 high unless it says otherwise; sizes and positions are in these units |
| child slide, parent | a slide shown inside another one; the outer one is its parent |
| tile | the rectangle where a child slide appears inside its parent |
| include | placing a child slide in a parent: `[[include: #name]]` |
| top-level slides | the slides no other slide includes; they are shown one after another, like pages |
| visit | the camera zooming into a child slide, showing it, and zooming back out |
| click, step | each press of → moves the presentation one step: shows the next element, plays the next animation or visits the next child |
| element | anything on a slide: a paragraph, a formula, an image, a shape, an arrow |
| attribute | a setting written in braces after an element, `{color=RED}`, or after the name in a directive |
| directive | an element written in double brackets: `[[arrow: ...]]`, `[[include: ...]]` |
| player | what shows a deck: in a browser, in the desktop app or in an exported file |
| preview | the deck opened with `zoomdown serve` or the desktop app: it reloads when you save |
| export | a copy of the deck that plays without ZoomDown installed |
| deck settings | the block between `---` lines at the top of a deck (title, colors, fonts) |

Words to avoid in the guide, or to explain where they first appear: forest (say "several
top-level slides"), pre-order, viewport (say tile), stop (say step or click), clip, snapshot,
logical, flow (explain it as "elements follow one another from the top" in Placing elements).

## The new order

Section and page titles as the sidebar shows them; the file name stays when the content stays.

### 1. Introduction
- **index** "ZoomDown": what it is in three short paragraphs, one live example (a slide with two
  child slides), how the guide is organized, the project and its requirements.
- **features** "What ZoomDown can do": a gallery. Each item is one or two sentences and a live
  deck with its markup folded away. It shows, it does not teach: no syntax explained. Items: a
  PDF as it is; plain slides; slides inside slides; the laser and the pen; formulas and
  diagrams; animation; recording a talk.

### 2. Getting started
- **getting-started** "Install ZoomDown and open a deck": the desktop app or the command line;
  open a PDF or the example deck; move with the arrow keys; write a one-slide deck and see the
  preview reload when you save. Migration of old decks goes to the command-line manual.
- **editors** "Write decks in your editor": any editor works; then the ready-made setups, one
  section each; jumping between a line and its place on the slide.
- **desktop** "The desktop app": installing, the first-start warnings, updates, menus.

### 3. Common uses
- **existing-slides** (new) "Presenting slides you already have": a PDF as it is (open, present,
  draw, record); several PDFs as the chapters of one talk (a title slide with one tile per
  chapter, the camera zooming into each); a few slides of your own around a PDF; a Slajdomat
  presentation. Short recipes, no detail. Takes over documents.md, which is removed.

### 4. How ZoomDown works
- **concepts** "Slides, child slides and clicks": a deck is text; slides and their canvas;
  top-level slides one after another; child slides shown as tiles and visited by the camera;
  the order of visits; clicks that show things; why going back is instant (the deck is prepared
  when it opens); the preview reloads as you edit. Pictures and two small live decks.

### 5. Presenting
- **player** "Presenting a deck": move through a deck; the outline; full screen; point with the
  laser or the spotlight; draw on a slide with the pen; the whiteboard and saving it; the
  camera; presenter notes; change keys and settings; a tablet as a drawing pad (pairing in a
  few steps). Ends with a link to the player manual.
- **recording** (new) "Recording a talk": record voice, camera and everything done on the deck;
  pause and continue; play a talk back on the deck; film another window; turn a talk into a
  video file. From player.md; the details move to the player manual.
- **exporting** "Exporting: PDF, web pages and videos": what a deck can become (a PDF printout, a
  single HTML file, a folder for a web server, a video of a talk, the saved whiteboard), a table
  of which tool makes what (desktop app, `zoomdown serve`, an exported deck in a browser,
  `zoomdown build`), then one short section per output. A single file against a folder,
  explained simply.

### 6. Writing slides
- **first-deck** (notebook) "Your first deck, step by step": one slide; several slides; clicks;
  a child slide; an image; a PDF inside a slide.
- **slides** "Slides and child slides": the deck file; slide size and title; including a child;
  rows of tiles; the order of visits and changing it; showing a child before its visit; going
  straight on instead of zooming back; presenter notes; splitting a deck into files. Plain
  top-level slides and several trees, from documents.md.
- **text** "Text and lists", **math** "Formulas", **images** "Images and videos", **code**
  "Code listings", **tables-charts** "Tables and charts", **live-pages** "Web pages inside a
  slide".
- **content** (notebook) "Try it: the content of a slide".

### 7. Placing elements
- **positioning** "Placing elements": elements follow one another from the top; placing one next
  to another (below, right of, aligned); placing at coordinates; anchors; moving a little (dx,
  dy); turning; the size of an element.
- **layouts** (new) "Rows, columns and grids": stack, grid, columns, multicol; how elements side
  by side share the width (the Default widths section moves here).
- **groups** "Groups", **styles** "Styles and classes", **configuration** "Deck settings" (the
  block at the top of a deck: title, size, colors, fonts, a settings file shared by several
  decks; every key in the manual).
- **layout** (notebook) "Try it: placing elements".

### 8. Diagrams
- **shapes** "Shapes"; **arrows** (new) "Arrows and lines"; **graphs** (new) "Graphs, timelines
  and space-time diagrams" (from shapes.md); **icons** "Icons and artwork"; **enclosures**
  "Boxes, braces and blobs"; **sketch** "Hand-drawn style".
- **diagrams** (notebook) "Try it: diagrams".

### 9. Steps and animation
- **fragments** "Showing things one click at a time" (with the decorations shown only when a
  slide fills the screen, from focus.md, which is removed); **animations** "Animations".
- **motion** (notebook) "Try it: steps and animation".

### 10. Going further
- **extending** "Reusing markup and extending a deck"; **code-slides** "Slides written in
  TypeScript"; **embedding** "A deck inside a web page or a notebook".

### 11. Reference manuals (read by search, not in order)
- **manual-markup** "Markup manual": every construct and attribute; it receives the details the
  guide pages drop.
- **reference** "The markup at a glance": the compact table it is now.
- **manual-player** (new) "Player manual": every key, setting and tool of the player, the tablet,
  the camera, the recorder, the video export, printing, rendering options.
- **manual-command** (new) "Command line manual": `zoomdown serve`, `build`, `jump`, `migrate`
  with every option, the development page, the package scripts.
- **api** "API manual", **manual-index** "Index".

## How the work is done

1. Write sections 1 to 5 and the two new manuals (they set the tone and hold the facts about
   what each tool can do).
2. Sections 6 to 10 in parallel, each by one writer following these rules, with the list of what
   earlier sections introduce. Writers do not edit the manuals; details they drop that the
   markup manual lacks are collected and added to it in one pass.
3. Update the sidebar (scripts/build-docs.ts) and every link to a moved or removed page.
4. Check: the test suite (every example deck builds, the manual names every attribute), the
   docs build, every live example looked at in the browser, and a read of the whole guide from
   top to bottom by a fresh reader looking for forward references, undefined terms, awkward
   prose and missing information.
5. The tour deck, as a selection of the guide: the most striking features, each slide simple,
   in the guide's order and words, each chapter linking to its guide page.
