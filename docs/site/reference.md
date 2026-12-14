---
title: The markup at a glance
description: Every container, element, directive and attribute of the dialect, grouped by topic, with the page that explains each.
---

The dialect in one place, in the order of the documentation: the structure of a document, the
content of a slide, diagrams, layout, motion, and the names that attributes accept. Each group
links to the page with the explanations and examples.

This page is the short reference, one line per construct. The [markup manual](manual-markup.html) lists every attribute with its values, defaults and rules, the [API manual](api.html) every export of the package, and the [index](manual-index.html) both alphabetically; the search box at the top of every page finds any name.

In braces after an element, attributes are separated by spaces: `{#name color=RED step=2}`. In a
directive, the attributes after its first part may also be separated by commas:
`[[arrow: #a -> #b, label="x", color=RED]]`.

## Document structure

[Slides and child slides](slides.html) · [Styles and classes](styles.html) · [Groups](groups.html)

| Syntax | Purpose |
| --- | --- |
| `::: slide {#id attrs} … :::` | a slide; attrs: `title`, `width`, `height`, `flow-top`, `flow-left`, `start-here`, `only-this`, `transition`, `preview`, `debug` |
| `[[include: #slide, placement, step, verdict, start-here, only-this, force-return, skip-return, transition, preview, debug]]` | a child slide placed in this one (`[[subslide: …]]` is a former spelling, refused with a message: [Former spellings](manual-markup.html#former-spellings)); without a position, right after another include, it goes on its row; `verdict="…"` writes a line under the tile ([Rows and grids of tiles](slides.html#rows-and-grids-of-tiles)) |
| `[[include: ClassName, placement, step, …]]` | a code-authored child ([Slides written in TypeScript](code-slides.html)) |
| `[[pdf: file.pdf #id, placement, step, transition, …]]` | a PDF placed in the slide: its pages as children, cut through one after the other ([Presenting slides you already have](existing-slides.html#put-several-pdfs-together-in-one-talk)) |
| `[[import: path.zd]]` | splices a Markdown file in, between slides or inside one |
| `[[name: key=value …]]`, `::: name {…} … :::`, `::: component name {key=default} … :::` | uses a component, markup defined once in a block or in `components/name.zd`, filling its `{{key}}` placeholders, `{{content}}` and slots ([Reusing markup and extending a deck](extending.html#write-a-piece-of-markup-once-components)) |
| `::: styles … :::` | style definitions, `name: attributes` per line; outside the slides, before them or between two of them |
| `::: notes {step=N} … :::` | the presenter's notes of a slide, or of one step, shown on the companion tablet only ([Presenter notes](slides.html#presenter-notes)) |
| `::: element {attrs} … :::` | attributes for a table; a formula takes them after its closing `$$`, a listing on its opening fence, any other block at its end |
| `::: group {#id attrs} … :::` | a group of elements in local coordinates |
| `::: align {gap, buff, step, hide, placement, text attributes} … :::` | texts with `&&` that share their columns, each an element with attributes of its own ([Rows of their own](text.html#line-up-several-paragraphs)) |
| `::: grid {columns, column-width, gap, justify, align, placement} … :::` | anything in rows and columns, included slides among them; `span=N` on a cell ([Layouts](manual-markup.html#layouts)) |
| `::: stack {direction, gap, align, wrap, placement} … :::` | one after another, down, right, up or left; going right, what gives no width shares the rest of the width ([Default widths](manual-markup.html#default-widths)) |
| `::: columns {gap, align} ::: column {width} … ::: … :::` | columns side by side, each a flow of its own, `width` in units, `%` or `fr` |
| `::: multicol {columns, gap, height, balance} … :::` | one flow cut into balanced columns |
| `::: timeline {processes, length, width, spacing, a position} … :::` | a space-time diagram: `p@1 -> q@3 "m"`, `q@2 "e"`, `p: name`, and elements naming points `p@t` ([Space-time diagrams](graphs.html#space-time-diagrams-with-timelines)) |
| `::: graph {a position, scale, labels} … :::` | nodes `A (x,y) [shape] ["label"]` and edges `A -> B "3"` (`--` a line, `<->` both ways), in the graph's frame ([Graphs](graphs.html#draw-a-graph-nodes-and-edges), [the frame of a diagram](graphs.html#where-a-graph-stands-on-the-slide)) |
| `<!-- … -->` | discarded |

Attributes are space- or comma-separated `key=value` pairs; quoted values may contain spaces and
commas; `(x,y)` tuples stay whole; `#id` sets the ID; `.name` applies a style.

## Content of a slide

[Text and lists](text.html) · [Formulas](math.html) · [Images and videos](images.html) · [Code listings](code.html) · [Tables and charts](tables-charts.html)

| Syntax | Element |
| --- | --- |
| paragraph, `# heading`, `- item`, `1. item` | text (attributes in `{…}` at the end of the block); indented items nest |
| `[text]{attrs}` | a positioned text block, or a span inside prose when only `color`/`style` and `underline` are given |
| `~~text~~`, `&nbsp;`, `&emsp;` | struck text; spaces that keep their width |
| `H~2~O`, `x^2^` | a subscript and a superscript of text (no spaces inside but `\ `) |
| `[label](url)` | a link inside prose |
| `$…$`, `$$ … $$` | inline math (part of a paragraph), display math |
| `![alt](path){attrs}` | image, animated image or video (`play=once` or `play=loop`, `muted`) |
| ```` ```lang {attrs} ```` | code listing |
| `\| a \| b \|` rows with a `\| --- \| --- \|` delimiter | table (attributes through a `::: element {…}` container) |
| ```` ```chart {attrs} ```` with rows of `label, v1, v2`, or `src=data.csv` | bar, line or pie chart, or a chart type of the deck's own; rows from the fence or from a CSV or JSON file |
| `[[iframe: url, #id, width, height, poster, title, stroke-width, placement, step]]` | a live web page, borderless unless `stroke-width` is set ([Web pages inside a slide](live-pages.html)) |

| Attribute | On | Meaning |
| --- | --- | --- |
| `font-size`, `color`, `opacity` | elements | typography and translucency; on a group, `font-size`, `font`, `color` and `line-height` pass to the members |
| `line-height` | text, groups | the distance between baselines, in ems |
| `text-align` | text | `left`, `center` or `right`: the lines against the widest |
| `font`, and `font-size` on labels | text, connection and brace labels | font family (`Zeyada`, the bundled handwriting face, or any loaded font) |
| `lang` | listings | language name (normally from the fence info) |
| `math` | listings | `true` typesets the listing's `$…$` as formulas and its `~…~`, `^…^` as subscripts and superscripts, `false` keeps them code; by default the language profile's `math` |
| `play`, `muted` | animated images, videos | `once`, `loop`; sound for videos |
| `title`, `poster` | iframes | label and preview image |
| `rules`, `valign`, `header`, `header-font-size`, `col-font-size`, `padding`, `padding-x`, `padding-y`, `col-width`, `border-color`, `row-rule-color`, `row-rule-width`, `col-rule-color`, `col-rule-width`, `header-col-rules`, `header-col-rule-color`, `header-col-rule-width`, `header-color`, `header-opacity`, `stripe-opacity` | tables | rules (all, or rows and columns apart, and whether the vertical rules cross the header row), header row, text sizes of the header and of each column, cell padding, column widths and shading |
| `type`, `src`, `colors`, `axis-color`, `border-color`, `grid`, `legend`, `values`, `min`, `max`, `scale`, `x-title`, `y-title`, `header` | charts | chart kind (built in, or a module of the deck's `charts/` folder), data file, palette, axes, gridlines, legend, value labels, axis bounds, a linear or logarithmic value axis and the axes' titles |
| `{fill-color fill-opacity color}` at the end of a cell | table cells | the cell's own fill and text color |
| `href` | every element, group, connection and attachment | URL opened by a click on the element (a drag still draws); `#slide=id` and `#step=N` move within the deck instead of opening a page |
| `hover` | every element, group, connection and attachment but live pages, and words (`[term]{hover=…}`) | a popup while the pointer rests on it: `#id`, an element or group of the slide shown only so, or a text in the `hover` and `hover-box` styles; placed below it, or against `#HOVERED` |

## Diagrams

[Shapes, connections and attachments](shapes.html) · [Icons and artwork](icons.html) · [Boxes and blobs](enclosures.html) · [Hand-drawn shapes](sketch.html)

| Directive | Form |
| --- | --- |
| `rectangle`, `ellipse` | `#id width height fill-color fill-opacity …` (`rectangle` also `corner-radius`) |
| `circle`, `dot` | `#id radius …` (dot: radius optional) |
| any shape | `label="…" label-side=center\|above\|below\|left\|right label-buff label-color font-size sublabel="…" sublabel-side sublabel-buff sublabel-color sublabel-font-size` ([Labels](shapes.html#write-text-in-or-beside-a-shape)) |
| `polygon`, `polyline` | `#id points="(x,y) (x,y) …" …` |
| `arc` | `#id x y radius angle [start-angle] …` |
| `icon` | `[[icon: name #id size label label-color label-side fill-color fill-opacity stroke-width …]]` (names under [Names](#names)) |
| `artwork` | `[[artwork: name #id size label …]]`: `name.svg` or `name.js`/`.ts` from the deck's artworks folders, with any attributes the module reads ([Icons and artwork](icons.html#symbols-of-your-own)) |
| any other name | `[[name: #id placement …]]`: a directive of the deck's own, drawn by `directives/name.ts` with the attributes it reads ([Reusing markup and extending a deck](extending.html#small-programs-directives-effects-camera-transitions-chart-types)) |
| `arrow`, `line` | `[[arrow: #a -> #b, #id, buff, buff-start, buff-end, offset, label="…", label-color, label-pos=0…1, label-buff, label-side=above\|below\|on, label-width, slanted=true, dashed=true, dotted=true, dash-length, dash-gap, halo-bridge=true\|color, halo-width, tip=triangle\|open\|none, tip-start, tip-length, tip-width, dx, dy, bend=degrees, loop=above\|below\|left\|right, looseness, wavy=waves, amplitude, via="+(x,y) …", color, stroke-width, step, hide]]` with `#id`, `#id.anchor` or `(x,y)` endpoints, `<->` for a tip at each end |
| `brace` | `[[brace: #target …, #id, side, buff, label, label-color, font-size, font]]` (one target or several, a line or an arrow too) |
| `box`, `blob` | `[[box: #a #b …, #id, buff, corner-radius, fill-color, fill-opacity, dashed, dotted]]`, `[[blob: #a #b …, #id, buff, smoothness, fill-color, fill-opacity, dashed, dotted]]` |
| any shape but a dot | `dashed=true` or `dotted=true`, `dash-length`, `dash-gap`: the outline broken, the fill whole |

| Attribute | On | Meaning |
| --- | --- | --- |
| `color`, `stroke-width` | shapes, icons, connections, attachments | stroke color and width |
| `fill-color`, `fill-opacity` | shapes, icons, boxes, blobs | fill |
| `fill-gradient`, `gradient-direction` | shapes | a linear gradient fill, translucent colors allowed |
| `size`, `label`, `label-side` | icons | box height; caption text and its side (`below`, `above`, `left`, `right`) |
| `buff` | attachments | distance from the targets |
| `side` | braces | `bottom`, `top`, `left`, `right` |
| `corner-radius` | rectangles, boxes | rounded corners |
| `smoothness` | blobs | how widely the hollows are rounded, and which neighboring targets merge, 0 to 1 |
| `sketch`, `roughness`, `bowing`, `fill-style`, `hachure-angle`, `hachure-gap`, `fill-weight`, `seed` | shapes, icons, connections, attachments | hand-drawn rendering and its tuning |

## Layout

[Placing elements](positioning.html) · [Groups](groups.html) · [Styles and classes](styles.html)

| Attribute | On | Meaning |
| --- | --- | --- |
| `x`, `y` | elements, children | position of the anchor |
| `anchor` | elements, children | `center`, edges, corners, `left-baseline`, `right-baseline` (text), `origin` (groups) |
| `at` | elements, children | `[anchor:]#id[.text][.anchor]` or `[anchor:](x,y)` |
| `#TOP`, `#BOTTOM`, `#LEFTMOST`, `#RIGHTMOST`, `#CENTER` | any reference and `at=` | the edges of the slide and its center: `above=#BOTTOM` stands a margin above the bottom edge, `left-aligned=#LEFTMOST` against the left one |
| `#TOPLEFT`, `#TOPRIGHT`, `#BOTTOMLEFT`, `#BOTTOMRIGHT` | any reference and `at=` | the corners of the slide: `at=#TOPRIGHT` fills the top-right corner, `below=#TOPLEFT` stands a margin below the top edge, on the left one |
| `#VIEWPORT` | any reference and `at=` | the slide's box, or on a slide whose viewport moves the view at the element's step (as the edges and corners then are): `at=top-left:#VIEWPORT.left` |
| `#LAST`, `#id.text` | any reference | the element written just before in the same slide or group; a list item's text without its marker |
| `below`, `above`, `left-of`, `right-of` | elements, children | place beside `#id`, at distance `buff` |
| `above-left-of`, `above-right-of`, `below-left-of`, `below-right-of` | elements, children | place diagonally beyond that corner of `#id`, `buff` away along both axes |
| `buff` alone | blocks that flow down | the space after the block before, as `below=` measures it |
| `left-aligned`, `right-aligned`, `top-aligned`, `bottom-aligned`, `baseline-aligned` | elements, children | align an edge or baseline with `#id` |
| `dx`, `dy` | positioned elements | offset after placement |
| `width`, `height` | elements, children | wrapping width or size; viewport size for children |
| `flow-top`, `flow-left` | slides | where the flow starts, from the top and left edges (`layout.margin` by default) |
| `angle` | elements, groups, children, `animate` | rotation in radians, counterclockwise: an element's about its anchor, a child's about its center, `animate`'s by that much more; an arc's `angle` is its sweep |
| `class` or `.name` | elements, children | styles |

## Motion and interaction

[Fragments and steps](fragments.html) · [Animations](animations.html) · [Focus-only decorations](fragments.html#show-something-only-when-its-slide-fills-the-screen)

| Directive | Form |
| --- | --- |
| `show`, `hide` | `[[show: #id step=N run-time lag enter]]`, `[[hide: #id step=N run-time lag exit]]` |
| `animate` | `[[animate: #id, step=N, x y at dx dy anchor angle scale opacity color, run-time lag rate]]` |
| `effect` | `[[effect: name #id, step=N, color, scale, run-time, lag, rate]]`; a name that is not built in is `effects/name.ts` |
| `transform` | `[[transform: #a -> #b, step=N, copy, run-time, lag, rate]]` |
| `move-along` | `[[move-along: #id, step=N, path=#shape, rotate, run-time, lag, rate]]` |
| `move-viewport` | `[[move-viewport: below=#id, step=N, buff, at, dx, dy, run-time, rate]]`: what the camera shows of a long slide moves right or down ([Move the view along a long slide](animations.html#move-the-view-along-a-long-slide)) |
| `next`, `skip-next` | `[[next: step=N]]`, `[[skip-next: step=N]]` |

| Attribute | On | Meaning |
| --- | --- | --- |
| `step`, `hide` | elements, children (`step`) | reveal and hide clicks; visit step for children; with `layout.steps: sequential`, `+` is the click after the element before |
| `run-time`, `lag`, `rate` | fades and animations | duration, delay, rate function |
| `enter`, `exit` | elements | `fade`, `grow`, `write`, `create`, `draw` / `fade`, `shrink`, `uncreate`, or the name of an effect of the deck's own |
| `tremble`, `tremble-amplitude`, `tremble-rate` | shapes, icons, connections, attachments, math, groups, tables, charts | `true`, `N` or `N-M`: vibration over a range of steps, its size and frequency |
| `focus-only` | static elements | visible only while the slide is focused |
| `debug` | slides, includes, subslides; `slide: debug` in the styles for all | a frame around the slide and faint dots at its coordinates, while it is being designed; never in an export |
| `start-here`, `only-this`, `transition`, `preview` | slides, includes, subslides (`transition` on PDFs too) | opening stop, partial rendering, `zoom`, `cut` or a camera transition of the deck's own, content shown before the first visit; written bare, a flag means `=true` ([Flags of slides and children](manual-markup.html#flags-of-slides-and-children)) |
| `force-return`, `skip-return` | includes, subslides | zooming back to the parent after this child, or leaving it straight for the next stop (by default a child returns only before a step of the parent and after the last child); written bare, `=false` changes nothing ([Leaving a child](slides.html#go-straight-on-or-zoom-back-out-after-a-child)) |

## Names

- **Colors**: palette names (`BLUE`, `TEAL`, `GREEN`, `YELLOW`, `GOLD`, `RED`, `MAROON`, `PURPLE`,
  `PINK`, `ORANGE`, `GRAY`, `WHITE`, `BLACK`, with `_A` … `_E` variants), CSS names, `#rgb`,
  `#rrggbb`, `rgb(…)`, and the deck's own names under `colors:` in its front matter, also in
  formulas (`\textcolor{ok}{…}`).
- **Effects**: `indicate`, `wiggle`, `circumscribe`, `flash`, `focus`, `grow`, `shrink`, `write`,
  `create`, `uncreate`, `draw`, `wave`.
- **Rates**: `smooth`, `linear`, `rush-into`, `rush-from`, `there-and-back`, `ease-in`,
  `ease-out`, `ease-in-out`.
- **Fill styles** (hand-drawn shapes): `hachure`, `solid`, `zigzag`, `cross-hatch`, `dots`,
  `dashed`, `zigzag-line`.
- **Icons**: `user`, `users`, `client`, `desktop`, `phone`, `server`, `database`, `cloud`, `globe`, `document`, `folder`, `message`, `calendar`, `chart`, `check`, `cross`, `question`, `exclamation`, `info`, `warning`, `star`, `flag`, `pin`, `home`, `download`, `upload`, `search`, `arrival`, `departure`, `recycle`, `trash`, `key`, `lock`, `shield`, `bolt`, `gear`, `gears`, `puzzle`, `clock`.
- **Style roles**: `heading`, `h1` … `h6`, `body`, `math`, `code`, `image`, `iframe`, `group`,
  `include`, `shape` and shape kinds, `icon` and `icon-<name>`, `connection`, `arrow`, `line`,
  `attachment`, `brace`, `box`, `blob`, `table`, `chart`.
- **Link targets**: `https://…`, `http://…`, `mailto:…`, `#slide=id`, `#step=N`, absolute (`/…`)
  and relative (`./…`) paths.

## Validation

Mistakes are reported before anything is drawn, with the source line: unknown attributes,
duplicate or missing IDs, conflicting constraints, positioning cycles, references across groups,
inconsistent visibility, animations of hidden elements, invalid colors, unknown classes, effects
and rates, unsupported link targets, and missing images.

## Limitations

- Text is rasterized to canvas textures, redrawn at the screen's resolution whenever the camera
  comes to rest (so it may soften briefly during a zoom); math, SVG and
  shapes stay vector.
- A deck prepares all its steps when it opens; a large deck takes a few seconds.
- A member of a group shows only while its group shows, and `focus-only` belongs to the group alone; `transform` works best between vector content.
- Live pages are not drawn by the pen or spotlight and are absent from exported screenshots.
- The design mode (dragging elements in the browser) is planned; see the roadmap in the repository.
