# The Markdown dialect

A deck is a `.zd` file, Markdown made of **slides**, each a `::: slide {#id} … :::` container with
its own logical canvas. The extension tells the system to open the file with the desktop app and
tells editors that it is a deck rather than any Markdown; a deck saved as `.md` or `.markdown`,
the extensions before `.zd`, opens as before, and so do imported files, components and themes kept
that way. Slides reference each other with `[[include: #id …]]` directives, which form a
forest, most often a single tree, whose trees the player walks in pre-order while zooming and
whose roots it visits first to last with cuts between them. The tour deck in `examples/tour/` shows
every construct of this page live, each next to the listing that produced it; open it with
`npm run dev` (it is the default deck) and keep it beside this reference.

## Slides and the forest

```markdown
::: slide {#overview title="Lecture overview" width=20}
# Introduction

[[include: #chapter x=14 y=6.625 width=8 angle=0.1 step=2]]
:::

::: slide {#chapter}
## A chapter
:::
```

- IDs start with a letter or underscore and continue with letters, digits, `_`, `.` or `-`; they
  are unique in the document.
- Names are written with hyphens: attributes (`font-size`, `fill-color`, `only-this`, `right-of`),
  directives (`move-along`), values (`ease-in-out`) and settings (`font-size:` under `layout:`); every
  attribute is `key=value` (`below=#a`), and targets are `#id`s. Former spellings (`font_size`,
  `below:#a`, `[[subslide: …]]`) are refused with a message giving the new one, and `zoomdown migrate`
  rewrites a deck; `--from VERSION`, the release it was written for, rewrites what changed meaning
  too (coordinates from the top-left corner since 0.9.0). Containers open with fences of three colons or more and close with as many.
  Definition order and heading levels never determine nesting.
- A deck is a forest: the slides that nothing includes are its roots, visited first to last with
  cuts between them, and every other slide belongs to the tree of one root. Most decks are a
  single tree; a deck whose slides include none of the others is a flat document, as a PDF opened
  in the player is. Unknown references, cycles and including the same slide twice are errors. To
  repeat a component, define it again under a fresh ID.
- `width` / `height` on a **slide** set its canvas (default 16 × 9, or `layout.default-slide-size`).
  One dimension infers the other from the default proportions; two choose a different aspect.
- A slide's coordinates start at its top-left corner, `x` to the right and `y` downward: a 16 × 9
  slide spans (0, 0) to (16, 9).
- `flow-top` / `flow-left` on a **slide** set where its flow starts: the `y` of the top of the first
  flowing block and the `x` of the flow's left edge (both `layout.margin` by default, nonnegative
  and less than the slide's height and width). Paragraphs wrap between `flow-left` and the right
  margin; the slide's coordinates do not change.
- On an **include**, `x`, `y` place the viewport's top-left corner, `width` / `height` size it
  (one dimension keeps the child's aspect, two letterbox it), `angle` rotates it in radians.
  Without `width` and `height` the viewport is at most six units wide. `[[include: #id]]` is the
  same as `[[include: #id]]`; with a class name it places a code-authored child.
- An include written after another include, with nothing that flows between them (a label placed
  by a point does not count, a paragraph without a position does), without a position, goes right of it,
  top-aligned, `buff` apart (`layout.gap` by default) and as wide; `::: tiles {cols=N}` places its
  includes as a grid from the container's position, `width` and `buff`. `verdict="…"` on an
  include writes a line under its tile (`#child-verdict`, the `verdict` style), wrapped at the
  tile's width and shown at the click after the visit.
- `title="…"` names the slide in the outline; otherwise its first heading, then its ID, is used.
- An include referring to an undefined slide draws a red placeholder rather than failing; the
  placeholder is never a stop, so the deck keeps running while the slide is still unwritten.
- `start-here=true` on a slide, include or subslide opens playback at that slide (at most one).
  `only-this=true` draws and plays only the slides that say so while editing; nothing of any other is
  drawn, but for a frame around each child of a slide that is.
- When a child ends, the camera goes straight to the next sibling when nothing happens in between,
  and zooms back to the parent when the parent has a step of its own before the next child, and
  after the last one. `force-return` on the include or subslide that places a child zooms back
  after it even when a sibling follows at once; `skip-return` leaves it straight for the next stop
  even when the parent plays first or it is the last one. They are written bare and cannot both be
  given; `=false` changes nothing (`skip-return=false` leaves the default, it does not force the
  way back). They say how the parent is left, so `::: slide` refuses them; `force-return` is
  the former name of `force-return`.
- `preview=true` on a slide, include or subslide shows its content before its first visit instead of
  fading it in on entry.
- `debug` on a slide, include or subslide draws a frame around it and faint dots at its whole
  coordinates (larger on the axes and every five units), to lay it out by; the style `slide: debug`
  does so for every slide and `debug=false` leaves one out. Only the slide the camera is on shows its
  dots, its frame and its children's frames. Exports, printouts and videos never
  draw them.
- `transition=cut` on a slide, include, subslide or `[[pdf]]` replaces the view at once when the
  camera moves into that slide (a PDF's first page), like turning a PDF page (the move out of it follows the next destination);
  `transition=zoom` restores the animation for one slide when `presenter.transition` is `cut` for
  the whole deck, and any other name is a camera transition of the deck's own.
- Includes and subslides accept `.class` styles, `anchor=`, `at=` and `dx`/`dy` like elements.
- `[[pdf: file.pdf #id …]]` places a PDF inside a slide as a document is read: a child of a
  page's size, zoomed into once (or cut into, with `transition=cut`) and then turned page by page
  with cuts (docs/site/existing-slides.md). Its first page shows from the start, so it takes no
  `preview`.
  Without a size it fills the flow's width, sharing it with the PDFs of its row, and no lower than
  a margin above the bottom edge; `#slide=id` links to its first page.
- `::: notes … :::` inside a slide, or `::: notes {step=N}`, holds the presenter's notes in
  Markdown; they are shown on the companion tablet under the picture of the current stop, never
  on the canvas, and `zoomdown build --without-notes` leaves them out of an export.
- Includes without `step` are visited in source order after all numbered steps of their parent;
  `step=N` interleaves a visit with the parent's fragments. On return the parent resumes with its
  previous state, and children keep their final appearance.

## Importing files

```markdown
::: slide {#intro}
## Introduction
[[import: parts/footer.zd]]
:::

[[import: parts/appendix.zd]]
```

`[[import: path.zd]]` splices another Markdown file into the document before parsing. Between
slides it contributes slides and `::: styles` blocks; inside a slide it contributes elements and
directives. Paths are relative to the importing file, imported files may import others (cycles
are errors), import lines inside fenced code are left alone, and error messages name the
imported file and line. Asset paths in imported files resolve relative to the main document.
Exports embed the imported files.

## Code-authored children

```markdown
[[include: Orbit x=8 y=7.5 width=4 angle=0 step=5]]
```

`[[include: Name]]`, a class name without `#`, instantiates a `Slide` subclass exported by the module named by
`classes` in the front matter (or passed as `classes` to `markupDeck`). The class must be
constructible without arguments and return a fresh slide; put object creation in `build(ctx)` and animations in
`construct(ctx)`. Qualified names (`helpers.Orbit`) traverse namespaces. Each occurrence creates
its own instance, with the same placement and relative-positioning attributes as an include.

## Text

```markdown
Normal text with **bold**, *italic*, ***both***, `inline code` and [blue **emphasis**]{color=BLUE}.

[CSS colors too]{color=#ff0000} and inline math $E=mc^2$; a literal dollar: \$5.

~~read-after-write consistency~~, [Erlang]{underline=true}, WWW,&nbsp;&nbsp;Wikipedia&emsp;Google

H~2~O, the 1^st^ round, T~max\ load~

First line.\\
Second line.

Upon receiving m: \\
    if m is new: \\
        forward m to all neighbours

- Bullet items are prose with a marker
  - Nested items indent, with a hanging indent
    1. Numbered lists nest too
```

Paragraphs, headings (`#` to `######`), bold, italic, nested emphasis, code spans and bullet or
numbered lists are supported; headings only change the size. Lists nest by indentation: each item
is one element whose marker (`•`, `–`, `◦` by depth, or the item's own number) sits in a column
of `layout.list-indent` and whose prose wraps with a hanging indent; nested items shift one column
per level, also under an explicit `x`. A block indented under an item after a blank line (a
paragraph, `$$…$$`, a listing, an image or a table) continues the item and starts where its text
starts, past the marker. Blank lines separate elements. HTML comments are
discarded and raw HTML is shown as text. `href=` on any element, group, connection or attachment
makes the whole element a link that opens in a new tab. `hover=#id` on an element or on words
(`[term]{hover=#id}`) opens the element `#id` of the slide (often a `::: group`, shown only so,
outside groups and layouts, with no step) as a popup while the pointer rests on it, below it by
default or as its placement against `#HOVERED` says; `hover="…"` is a text popup in the `hover`
and `hover-box` styles. Links (`[label](https://…)`, also `mailto:` and relative
URLs) are underlined and clickable in the player, opening in a new tab. Explicit line breaks take two
trailing spaces, a backslash before the newline, or `\\`. Prose wraps to the element's `width`,
mixed prose and math share one baseline, and a paragraph with inline math stays one element.

The spaces that start the source line after a `\\` indent the line it begins: each by a plain
space of the font, and a tab to the next multiple of four. The lines an indented
line wraps to keep its indent, within the rest of the width (an indent leaves a quarter of it at
least). Spaces after any other line end collapse (`&&` makes columns, a row per source line, in a block
of two lines or more; in a single line it is two ampersands; in a `::: align` block the texts with
`&&`, of one line too, share their columns, each an element with its own `step` and attributes, a
line that ends with `{…}` ending its row; the block's `gap` is the space between columns, its
`id` names its rows together, for references and `show`/`hide`, and its
other attributes are its rows' defaults), those in a block with `&&` columns align only
the source, and in a list item they count from the column of the item's text, so a continuation
aligned under the text is not indented.

`H~2~O` and `x^2^` set a subscript and a superscript of text, as in Pandoc: 0.7 as large,
lowered 0.15 em or raised 0.363 em, as LaTeX's `\textsubscript` and `\textsuperscript`, in the
style around them. A script holds no space but an escaped one (`T~max\ load~`, a no-break space),
and no formula, code or bracket, so `~5 ms`, `2^n and 3^m` and a `~` in a link's text and target
stay as they are; emphasis works inside, and `\~` and `\^` are literal.

`~~text~~` strikes text through, at the middle of its lowercase letters, and `[text]{underline=true}`
underlines it without making it a link; inside a paragraph a `[text]{…}` span takes `color` and
`underline` (a strike or an underline covers the spaces between its words, not inline math). HTML
entities give spaces Markdown would collapse: `&nbsp;` (a space that never breaks a line), `&ensp;`,
`&emsp;` (an em) and `&thinsp;` keep their width, so `WWW,&nbsp;&nbsp;Wikipedia` sets two spaces
between the words, at the start of a line too, a paragraph's or a list item's first one included,
as entities or as the characters themselves; only plain spaces, tabs and line ends separate words
and collapse. A formula of space alone indents a line it starts: `$\phantom{X}$` is as wide as
`$X$`, and `$\quad$` or `$\hspace{2em}$` as wide as it is typeset, as is the space a formula starts
or ends with (`$\qquad\Downarrow$`), the space TeX puts next to an empty group there included
(`$m \in {}$`, `${}= b$`). The lines a line that starts with space wraps to start under
its first word. A character MathJax's fonts lack, such as `$☞$`, is drawn in the prose face.

The interline, the distance between the baselines of two lines of a paragraph, is the font's reach
above and below the baseline plus `layout.line-gap` (0.12). `layout.line-height` replaces it with a
distance in ems of the text's size, as CSS's `line-height` (`1.15` sets lines closer than most
fonts' own interline), and `line-height=` sets it for one text, a heading or a list item. Paragraph
spacing is counted in that interline, and a line's reach is its share of it, so text placed by
lines stays evenly spaced. Listings keep their own spacing.

Colors are palette names (`BLUE`, `RED`, `TEAL`, `ORANGE`, `YELLOW`, `GRAY`, …), CSS names, hex
values or `rgb(…)`, or names the deck gives under `colors:` in its front matter (`ok: '#1e7d32'`),
which formulas may name too (`\textcolor{ok}{…}`), written as `color=…` or `color=…` (not both). Nested emphasis and
math inherit the span's color.

## Math

```markdown
Inline math shares the baseline: $\int_0^1 x^2\,dx = \tfrac13$.

$$
\sum_{k=0}^{n} \binom{n}{k} = 2^n
$$


$$ \textcolor{Orange}{a}^2 + {\color{Cerulean} b^2} = c^2 $$ {#formula x=8 y=6.5 width=12 font-size=34 step=2}

```

Single dollars give inline math, `$$` on its own lines (or `$$…$$` on one line) a display formula.
LaTeX renders through MathJax with the ams, newcommand and configmacros packages; `macros` in
the front matter defines extra commands, with arguments as in MathJax
(`pair: ['\langle #1, #2 \rangle', 2]`). `\textcolor{…}{…}` and `{\color{…} …}` accept
dvipsnames and CSS colors. A formula takes its attributes after its closing `$$`: `$$ x^2 $$ {#f x=1}`.

## Images, animated images and videos

```markdown
![Illustration](assets/diagram.svg){#image at=center:(11,3.5) width=4}
![Animated model](assets/model.png){#model width=6 play=loop step=1 hide=2}
![Explanation](assets/explanation.gif){#explanation width=4 play=once step=3}
![A recording](assets/clip.mp4){#movie width=8 play=once step=4 muted=false}
```

An image occupies a block of its own and is centered on `x`, `y`; paths resolve relative to the
Markdown file. SVG files keep nested transforms and inherited styles, but `<text>` is not rendered
(outline it first). Raster files may be PNG, JPEG, GIF or WebP. Multi-slide APNG and GIF files take
`play=once` (one cycle, keeping the last frame) or `play=loop` (the reveal is its own stop that
advances into a browser loop; the next click leaves it). A hidden image shown again restarts; images
sharing a step play together, finite ones before loops.

A video file (`.mp4`, `.webm`, `.ogv`, `.mov`) uses the same syntax and plays through the
browser's decoder: `play=once` is one pass as its own stop, `play=loop` keeps looping until the
next click, and without `play` the first frame is shown. Videos start muted so that playback is
never blocked; `muted=false` turns the sound on (the first click of the deck counts as the user
gesture browsers require). Playback follows the clip's clock, so the speed control resyncs rather
than slows the video, and backward navigation jumps over it instead of rewinding. `--one-file`
exports embed videos as data URIs, which grows the file quickly.

## Live pages

```markdown
[[iframe: https://example.org/demo, #demo, at=center:(12,5.5), width=8, height=4.5, step=2, title="Demo"]]
[[iframe: assets/embedded.html, #local, below=#heading, width=10, height=6]]
```

An `[[iframe: url, #id, …]]` embeds a web page. On the canvas it is a placeholder: the
`poster=` image fitted to the page's box, or a tinted box labeled with the `title` (or the URL).
It takes the usual placement attributes plus `width` and `height`, `step`/`hide` and `color`. The
live page appears over the placeholder only once the camera has come to rest on its slide: in
parent previews, during zooms in and out, and after the camera leaves, the placeholder stands in. Interaction inside the page is real, but the deck's own keys (its
shortcuts, the arrows included) go to the deck alone, and a page from another site gives the keys
back when the pointer leaves it; with drawing on, a stroke can cross the page. URLs must be `http(s)` or relative to the Markdown file; pages that forbid
framing stay blank. The page is not drawn by the pen or spotlight overlays and is absent from
exported screenshots.

## Shapes, connections and attachments

```markdown
[[rectangle: #box at=center:(5,4.5) width=4 height=2 corner-radius=0.2 fill-color=BLUE fill-opacity=0.1 step=1]]
[[circle: #state right-of=#box buff=1 radius=0.5 step=1]]
[[dot: #p at=center:(9,2.5) color=YELLOW]]
[[ellipse: #e at=center:(12,4.5) width=3 height=1.5]]
[[polygon: #tri points="(8,4.5) (10,4.5) (9,3)" fill-color=ORANGE fill-opacity=0.3]]
[[arc: #a x=8 y=6.5 radius=1.2 start-angle=0 angle=2.4]]
[[polyline: #plot points="(4,6.5) (7,5.5) (10,3.5)" color=RED stroke-width=2 step=2]]
[[arrow: #box -> #state, #edge, label="$a$", color=YELLOW, step=3]]
[[line: (5,6.5) -> (11,6.5), #baseline, color=GRAY, stroke-width=2]]
[[brace: #e, #eb, side=bottom, label="an ellipse"]]
[[box: #tri, #tb, buff=0.2, corner-radius=0.1, color=GREEN]]
```

Shapes take an `#id` when something refers to them. Rectangles take `width`, `height` and optional `corner-radius`; ellipses
`width` and `height`; circles `radius`; dots an optional `radius` (0.08, filled by default);
polygons at least three `points` (closed, fillable); arcs `radius`, `angle` and optional
`start-angle` (radians; `x`, `y` are the center of its circle, which its anchor `center` and `at=`
name too, while its other anchors are on the arc's box); polylines at least two distinct `points`. All accept
`color` (the layout color by default), `stroke-width` (default 2), `fill-color` and `fill-opacity`
(0 by default; polylines have no fill), `opacity`, `dashed`/`dotted` (`dash-length`,
`dash-gap`: the outline broken, as boxes and blobs take it too), the positioning attributes below, `step`,
`hide` and `focus-only`. Point-defined shapes without positioning keep their coordinates. Shapes
serve as anchors and connection endpoints. A shape's `label` goes in its middle (or beside it,
`label-side=above|below|left|right`) and its `sublabel` beside it (`sublabel-side`, below by
default), `label-buff`/`sublabel-buff` (0.1) away, at `font-size` and `sublabel-font-size`, in
the shape's color unless `label-color`/`sublabel-color` say otherwise; the shape alone places the
whole and is what connections reach.

`[[move-viewport: below=#x step=+]]` moves what the camera shows of a long slide at a step: a box of
the first view's size, placed by the relations elements use (an axis not named stays), `buff` 0, `at=`,
`dx`, `dy`; only right or down; the slide's edges (`#TOP`, `#BOTTOMRIGHT`, …) and `#VIEWPORT` then name
the view of each element's step, the canvas is the union of the views (the parent's tile shows it all),
and printing gives a page per view.

`::: timeline {processes="p q" length=10}` draws a space-time diagram: a lifeline per process from
its origin over `width` units, time flowing right or as `direction=left|down|up` says, `spacing`
apart (one gap or a list), names at their start (`$p$`, or a line
`p: name`, none with `p:` or the block's `names=false`, `{length=9}` ending that lifeline,
`{color=RED}` coloring the name);
`lifeline-tip=true` ends the lifelines in a tip (sized from the whole lifeline, a line's width),
a timeline or a graph takes classes and the deck's `timeline` or `graph` style, `p@2 .. p@4 {dashed=true}` draws a part of one its
own way (with a step, it changes the lifeline at its click, where it is written; with sequential steps, one without a step at the click of the line before it); lines `p@1 -> q@3 "m"` draw messages (`--` a line), `q@2 "label"` events (dots; `shape=square`
for a square of the dot's area, `dot=false`
or the block's `event-dot=false` for the label alone, `sublabel-width` to wrap it), and
any other element may write `p@t` for the point of `p` at time `t`; where an event stands there,
`p@t` names the event (`p@t.top` one of its anchors), so messages and arrows stop at its border. `::: graph {x y scale}` draws
nodes `A (x,y) [rectangle|ellipse|dot] ["label"]` (or nameless, `(x,y)`) and edges `A -> B "3"`
(`--` a line, `p.right -> t.left` between anchors); a node may be drawn by any directive after its
point (`A (0,0) [[icon: server]]`, a deck's own `[[process: value=1]]`, which sees the node's name as
its `id`), and two arrows between the
same nodes, one each way, bend apart when they are on screen together and neither curves by itself. `offset=` shifts any straight arrow or line sideways. The names a block's lines write are local to it:
`#A` inside the block, `#block.A` outside (or a bare `#A` when one block alone on the slide has an
`A`), so two graphs of a slide may share names. Both blocks are containers: their lines' points
stand in their frame, from the origin (a timeline's first lifeline at time 0, a graph's `(0,0)`,
`scale` a graph's unit), and the block stands by its origin at `x`, `y`, or as any element is placed
(`at=`, `below=#title`, the flow without a position); its box takes references (`below=#run`).
Lines end
with an optional `"label"`, bare style names and `{attributes}`; the parts are elements of the
slide, styled by the roles `lifeline`, `process`, `message`, `event`, `node` and `edge`, unless
the block names their classes (`node=place edge=arc`, `message=request`); `<role>_<attribute>` on
the block (`message-buff=0.09`, `process-font-size=20`, `node-radius=0.2`) passes to its parts as
an anonymous class (each part takes what fits its kind) under what a line writes, as `verdict_<attribute>` on an include (or on `::: tiles`) passes to its
verdicts and `label_`/`sublabel_` on a shape to its labels. A block
(timeline, graph or tiles) is stepped as a whole, line by line, whatever each line is: with
sequential steps its `step` is where its first line starts (unless that line has its own) and
the lines after it follow; with numbered steps it goes to every line without its own; its `hide`
goes to every line without its own.

`fill-gradient` fills a shape with a linear gradient through two colors or more, spaced evenly
from the first to the last in `gradient-direction` (`right` by default, `left`, `up` or `down`).
Its colors may be translucent (`#RRGGBBAA`, `#RGBA`, `rgba(r,g,b,a)` written without spaces), so
that a picture fades under a white gradient as in Figma; `fill-opacity` (1 here) scales them all.
A hand-drawn shape takes no gradient.

```markdown
[[rectangle: #fade at=center:(8,6.5) width=8 height=2 stroke-width=0 fill-gradient="#ffffff00 #ffffff" gradient-direction=down]]
```

A `brace` is **attached** to one element, named first: `[[brace: #target, #id, …]]`; it takes
`side` (`bottom` by default, or `left`, `right`, `top`), `buff`, an optional inline `label` with
`font-size` and `font`, `color` and `stroke-width`. A `box` (a surrounding rectangle) and a `blob`
(a smooth enclosing curve) surround one or several elements, listed before the first comma:
`[[box: #a #b, #id, …]]`. Boxes take `buff`, `corner-radius`, `color`, `stroke-width`,
`fill-color` and `fill-opacity`; blobs `buff` (the distance kept from every member, 0.3),
`smoothness` (0 to 1, the radius of the disc that rounds the hollows, up to twice `buff`;
members join when it cannot pass between them, distant members get separate loops), `color`, `stroke-width`, `fill-color` and `fill-opacity`. A blob flows around the members
of a group, and around an icon and its label, separately. All attachments accept `step`, `hide`,
`opacity` and timing. Like connections they are created after layout, so they cannot anchor other
elements or serve as endpoints.

Arrows and lines go from one endpoint to another: an element ID (attached at the facing bounding
edge) or a literal `(x,y)` point. They take an optional `#id`, `label` (inline text and math,
placed above the connection, wrapping at `label-width`, by default as long as the connection and
4 units at least), `color`, `stroke-width`, `step` and `hide`. `buff` (0.08 on an
arrow, 0 on a line) is the space left at both ends, `buff-start` and `buff-end` at one, measured
along the path whatever the end joins. An arrow's `tip` is
`triangle` (filled, the default), `open` (two strokes meeting at the point, which the shaft
reaches) or `none`; `tip-length` and `tip-width` (half its width) set its size, uncapped;
`tip-start` puts one at the start too, as `#a <-> #b` does (a graph's `a <-> b`). `dashed=true`
or `dotted=true` breaks the stroke (`dash-length`, `dash-gap`); `label-side=on` centers the label
on the line, over a patch of the background that breaks it; `dx`, `dy` move it whole. A
connection curves with one of `bend` (degrees, as TikZ's `bend left`; `looseness`), `loop`
(`above`, `below`, `left`, `right` or degrees, from an element back to itself; `looseness`),
`wavy` (a number of waves; `amplitude`, 0.1) and `via` (points `+(x,y)` from the start,
`++(x,y)` from the point before, `(x,y)` on the slide); a curve stops at each element's border
along its own way, its tip follows its last stretch, and labels, dashes and `halo-bridge` follow
it. Connections are created after all other elements, cannot anchor other elements (a brace may
run along one), and are not hidden implicitly when an endpoint disappears.

### Icons

```markdown
[[icon: user #alice at=center:(2,4.5) size=1.4 color=BLUE_E fill-color=BLUE_E fill-opacity=0.2 label="Alice"]]
[[icon: server #api right-of=#alice buff=2 size=1.4 label="api" label-side=above]]
[[icon: database #db right-of=#api buff=2 size=1.4 color=GOLD_E sketch=true]]
[[arrow: #alice -> #api, #req, label="HTTPS"]]
```

`[[artwork: name #id …]]` draws an artwork of the deck's own, `name.svg` or a `name.js`/`.ts` module
in its `artworks/` folder (or the folders `artworks` and `paths` name in the front matter), with any
attributes the module reads; `paths` are also searched for imports, images, videos and pages.
The folders `components/`, `directives/`, `fonts/`, `effects/`, `transitions/`, `charts/`,
`languages/`, `code-themes/`, `themes/` and `slides/` next to the Markdown extend the player the
same way, by name: `[[name: …]]` uses the component `name` (a `::: component name {…}` block or
`components/name.zd`, markup with `{{placeholders}}`), any other `[[name: …]]` the dialect does not
know is drawn by `directives/name.ts`, and a font family, an
effect or enter/exit name, a `transition`, a chart `type` (or its `src=` data file), a fence
language, `layout.code-theme`, `theme` (styles, layout, presenter settings, background) and
`[[include: Name]]` that are not built in are looked up there (docs/site/extending.md).
`[[icon: name #id …]]` draws one of thirty-nine symbols built from geometry: people and machines
(`user`, `users`, `client`, `desktop`, `phone`, `server`, `database`, `cloud`, `globe`), files
(`document`, `folder`, `message`, `calendar`, `chart`), marks and places (`check`, `cross`,
`question`, `exclamation`, `info`, `warning`, `star`, `flag`, `pin`, `home`) and actions
(`download`, `upload`, `search`, `arrival`, `departure`, `recycle`, `trash`, `key`, `lock`,
`shield`, `bolt`, `gear`, `gears`, `puzzle`, `clock`). `size` (1) is the height of its box; `color`, `stroke-width`, `fill-color` and
`fill-opacity` (0) style it, the fill applying to the silhouette parts only; `label` adds inline
text on `label-side` (`below`, `above`, `left`, `right`) with `font-size` and `font`. Icons take
the positioning attributes, `step`, `hide`, `opacity`, `enter`/`exit`, `sketch=true` and
`tremble=`, serve as anchors, endpoints and attachment targets, and receive the style roles
`shape`, `icon` and `icon-<name>`.

### Hand-drawn shapes

```markdown
[[rectangle: #hr at=center:(2,4.5) width=3.4 height=1.8 corner-radius=0.3 fill-color=BLUE fill-opacity=0.5 sketch=true]]
[[circle: #hc right-of=#hr buff=1 radius=0.9 fill-color=GREEN fill-opacity=0.6 fill-style=cross-hatch sketch=true]]
[[polygon: #hp points="(8,6.5) (9.5,4.5) (11,6.5)" fill-color=ORANGE fill-opacity=1 fill-style=solid roughness=2 sketch=true]]
[[arrow: #hr -> #hc, #ha, sketch=true]]
[[brace: #hc, #hb, side=bottom, label="by hand", sketch=true]]
```

Every shape, icon, connection and attachment takes `sketch=true` and is then drawn as if by hand
(through Rough.js): a wobbly outline traced twice and a fill made of hatching lines. `fill-style`
chooses `hachure` (default; dots default to `solid`), `solid`, `zigzag`, `cross-hatch`, `dots`,
`dashed` or `zigzag-line`; `roughness` (1), `bowing` (1), `hachure-angle` (degrees, -41),
`hachure-gap` (logical units), `fill-weight` (like `stroke-width`) and `seed` (an integer; by
default derived from the element's ID and line, so the drawing is stable across reloads) tune it.
`fill-opacity` becomes the opacity of the hatching and survives fades; a filled arc is drawn as a
pie slice; braces become a single stroke on their side; icons are sketched part by part; a
hand-drawn `move-along` path moves the follower along the exact geometry. A `shape: sketch=true` style (also `connection`, `attachment`)
sketches a whole deck, and `sketch=false` opts an element out. Paragraphs, headings and labels
take `font=Zeyada` for the bundled handwriting face (or any loaded font family).

## Tables and charts

````markdown
::: element {#sales at=center:(8,3.5) rules=rows border-color=BLUE_E header-opacity=0.25 stripe-opacity=0.08}
| Region | 2023 | 2024 |
| :--- | ---: | ---: |
| North | 3.2 | **5.0** |
| South | 2.1 | $\pi$ |
:::

```chart {#bars at=center:(8,6.5) width=6 height=3 type=bar values=true}
Region, 2023, 2024
North, 3.2, 5.0
South, 2.1, 3.1
```
````

A pipe table (header, delimiter row with `:---`/`:---:`/`---:` alignments, body rows) becomes a
grid of cells holding inline markup; a `::: element {…}` container positions it and takes
`rules` (`all`, `rows`, `cols`, `outer`, `none`), `border-color`, `stroke-width`, `row-rule-color`/`row-rule-width`,
`col-rule-color`/`col-rule-width`, `header-col-rules` (`true` carries the vertical rules, the sides of the frame
included, through the header row, where they start under it otherwise) with `header-col-rule-color`/`header-col-rule-width`, `header`
(`false` makes the first row ordinary), `header-color`/`header-opacity` (0.12), `stripe-opacity`,
`fill-color`/`fill-opacity`, `padding` (0.15; two values, vertical first, as in CSS),
`padding-x`/`padding-y`, `col-width` (one width for every column, or one per column, `auto` for a
natural one), `font-size`, `header-font-size` (the header row's), `col-font-size` (the body
cells' size per column, one for every column or one each, `auto` keeping `font-size`, as
`col-font-size="18 14 14"`), `font`, `color`, `opacity`, `width` (columns shrink and wrap beyond it)
and `sketch=true`. A cell may end with its own `{fill-color=… fill-opacity=… color=…}`. Every row is at least as tall as the font's letters, ascenders and descenders
included (a TeX strut), plus the vertical padding; a taller formula makes its row taller. A fence with language `chart` holds rows
separated by commas, semicolons or tabs (the first row names the series unless it is plain
numbers; `header=` overrides) and takes `type` (`bar`, `line`, `pie`), `width`/`height` of the
plot (6 × 3.5), `colors`, `fill-opacity` (0.85), `border-color`, `stroke-width`, `axis-color`,
`grid`, `legend`, `values`, `min`/`max`, `scale` (`linear`, or `log` with ticks at the powers of
ten), `x-title`/`y-title`, `font-size`, `font`, `color`, `opacity` and `sketch=true`.
Both are centered on `x`, `y` (or placed by `anchor=` and the relative constraints), fade with
`step`/`hide`, and carry the style roles `table` and `chart`.

## Code listings

````markdown
```python {#listing x=1 y=1.5 width=9 font-size=20 step=2}
def visit(slide):
    yield slide
    for child in slide.children:
        yield from visit(child)
```
````

A fenced block (`` ``` `` or `~~~`, or an indented block) is a verbatim listing. The info string
names the language, optionally followed by the usual `{…}` attributes: `#id`, `x`/`y` (left edge
and first baseline, like prose), `width` (the block shrinks uniformly if a line is wider),
`height`, `font-size` (default `layout.code-size`, 80 % of the text size), `color`, `anchor`,
`step`/`hide`, `focus-only` and relative placement. Lines never wrap, tabs become four spaces, and
its attributes go on the opening fence (```` ```python {#listing x=-7} ````).

A listing's `$…$` are formulas when its language profile has `"math": true` (pseudocode) or the
fence has `math=true`; `math=false` keeps them code. A formula is typeset at the listing's size on
the line's baseline, between runs of code that keep their columns, in the color of the code it
starts in (a comment's in a comment); `\$` is a dollar, and a `$` left open on its line is an
error. Such a listing also reads `~…~` and `^…^` as a subscript and a superscript of its code, by
the rules of text (no unescaped space inside), so `a ^ b` stays code.

Tokens are colored for `python`, `javascript`/`typescript`/`jsx`/`tsx`, C-like languages (`c`,
`cpp`, `java`, `cs`, `rust`, `go`, `kotlin`, `swift`, …), `bash`/`sh`, `json`, `latex`/`tex`,
`html`/`xml`/`svg` and `markdown` (this dialect: containers, directives, attributes, math, code
spans). Other names, or no name, give plain text. The palette depends on the slide's text color, so
light text on a dark background and dark text on a light background both stay readable;
`layout.code-font` picks the monospace family.

## Positioning and layout

```markdown
[**Positioned label**]{#label x=10 y=6 width=5 font-size=32 color=RED}

A complete paragraph can also carry attributes. {#paragraph x=8 y=2.5 width=12}


$$ E=mc^2 $$ {#formula x=8 y=6.5 step=3}

```

Attributes at the end of a block describe that block; brackets around the whole block are optional.
A `[text]{…}` inside text is an inline span, which takes `color` and `underline` only, and an
`::: element` container gives a table its attributes.
IDs are unique within their slide; omitted IDs become `element-N`.

`x`, `y` position the element's **anchor**, in the slide's coordinates (from its top-left corner,
`y` downward): its top-left corner by default, for text as for images, shapes and child viewports;
a group's `origin`, its local `(0,0)` with `y` downward too; an arc's center of its circle.
`anchor=` chooses another point: `center`, `top`, `bottom`, `left`, `right`, `top-left`,
`top-right`, `bottom-left`, `bottom-right`, or `left-baseline` / `right-baseline` for text-like
elements (`layout.text-anchor` changes the text default). Blocks
without coordinates flow downward from the top-left margin (or from `flow-top` and `flow-left` on
the slide), each after the block written before it wherever that one is placed: under it, at its
left edge (text, formulas, listings, tables, charts and groups; pictures, drawings, a block placed
by its right end or its middle (an anchor on its right or middle, `left-of=`, `right-aligned=`,
`above-left-of=`, `below-left-of=`), a `step=-1` caption placed out of the flow and an overlay of
the block are passed over), lists keeping their bullets in one column, `buff=` alone setting the space
after the block before as `below=` does, and the paragraphs of a column wrapping at the `width` of
the block placed at its top. Text with only `x` stands in a
column of its own that the flow fills from where it stands, or, written right after a block
placed by a point (`y`, `at=` a point) and right of it, beside that block at its top, starting a
column the blocks after it go on in; an explicit `y` or a vertical
constraint sets the height and keeps the flow's left edge; any other element takes an omitted axis
from the flow too. `dx` and `dy` shift the final position of any positioned element, `dy`
downward. `angle` then turns it by that many radians, counterclockwise as seen, about its center
(or the anchor `anchor=` or `at=` names, which stays on its point): the flow keeps the
room of the upright element, later references see the box around it as drawn, and arrows and
lines meet its turned sides. An arc's `angle` is its sweep, not a turn; iframes take no `angle`. `width` controls wrapping, image width and the maximum formula
or listing width; `height` scales the result; `font-size` overrides the layout size; `opacity` (0
to 1) makes any element translucent.

### Anchor expressions

```markdown
[[rectangle: #ref at=center:(2,6.5) width=3 height=1.6]]
[My top-left at its bottom-right]{at=top-left:#ref.bottom-right dx=0.2}
[[dot: #d at=#ref.top]]
[Centered on a point]{at=center:(13,7.5)}
```

`at=[anchor:]#id[.text][.anchor]` or `at=[anchor:](x,y)` puts one anchor of the element (the prefix, or
`anchor=`, or, on a literal point, its top-left corner, an arc's center, or on an element its default) on
an anchor of another element (`center` when omitted) or on a literal point: `at=(3,-2)` puts the
element's top-left corner there, `at=center:(3,-2)` its center. It replaces `x`, `y` and the relative constraints below, combines with `dx`/`dy`, leaves
the flow, and follows the same reference rules (same slide, its own group or a group inside it, no
arrows or lines).

### Relative positioning

```markdown
# A heading {#heading x=8 y=1.5}

[An explanation]{#explanation below=#heading left-aligned=#heading buff=0.4 width=8}

[A side note]{#note right-of=#explanation top-aligned=#explanation buff=0.5 width=3}

[Large label]{#label x=2 y=2.5 font-size=48}
[Small explanation]{x=9 baseline-aligned=#label font-size=24}

[[include: #diagram below=#heading left-aligned=#heading width=6 step=1]]
```

`below`, `above`, `left-of` and `right-of` place an element beyond the reference's bounding edge,
centered on the other axis, at distance `buff` (default `layout.gap`); `above-left-of`,
`above-right-of`, `below-left-of` and `below-right-of` place it diagonally beyond that corner, `buff`
away along both axes, and set both coordinates. `left-aligned`,
`right-aligned`, `top-aligned` and `bottom-aligned` match an edge without moving the other axis.
`baseline-aligned` matches the typographic baseline of text, math or listings. A text's bounding box
is as tall as its lines, each line as tall as its font's letters and digits reach (a listing's, any
printable ASCII character), whatever characters it holds, widened where its ink reaches further:
texts of one font aligned by their tops share their first baselines. One direction and at
most one constraint per axis are allowed; an explicit coordinate may set the free axis. References
target elements of the same slide, including later ones and hidden fragments; sizes are measured
once during preparation, so show/hide never reflows. Includes and subslides accept the same
attributes against local elements.

`#TOP`, `#BOTTOM`, `#LEFTMOST`, `#RIGHTMOST` and `#CENTER` name the edges of the slide and its
center, and `#TOPLEFT`, `#TOPRIGHT`, `#BOTTOMLEFT` and `#BOTTOMRIGHT` its corners, in any reference
and in `at=` (`above=#BOTTOM` stands `layout.margin` above the bottom edge, `left-aligned=#LEFTMOST`
against the left one, `at=#TOPRIGHT` fills the top-right corner, `below=#TOPLEFT` stands a margin
below the top edge, on the left one); they are reserved, and the elements of a group cannot
reference them.

`#LAST` names the element written just before in the same slide or group, in any reference
(constraints, `at=`, arrow ends, attachment targets), arrows, lines, attachments and subslides
passed over; it is resolved for each element, so a list's or a style's `#LAST` names the element
before each one, and with nothing before it, it is an error. `#id.text` names a list item's text
without its marker (any other element itself), before an optional anchor:
`[Note]{below=#LAST left-aligned=#LAST.text}`, `at=top-left:#item.text.bottom-left`.

## Styles

```markdown
---
styles:
  footnote: { font-size: 18, color: GRAY }
  heading: color=#93C5FD
---
```

```markdown
::: styles
callout: color=ORANGE font-size=30
:::

[A side remark]{.footnote below=#body}
[Look here]{#c .callout x=8 y=6.5}
```

A style may name classes among its attributes, which it builds on (`note: .smallsep color=muted`);
in a `::: styles` block, naming itself builds on its earlier definition (`verdict: .verdict width=4`).
A style is a named attribute set, defined in the front matter (`styles`, as maps or attribute
strings) or in a `::: styles` block of the Markdown file, which wins for the same name. Elements, includes and subslides opt in with `.name` tokens (several allowed, later ones
win). Styles named after a **role** apply automatically: `heading` (also `h1` … `h6`), `body`,
`math`, `code`, `image`, `shape` (also `rectangle`, `circle`, …), `connection` (`arrow`, `line`),
`attachment` (`brace`, `box`), `group` and `include`; `slide` gives every slide its size, `flow-top`,
`flow-left`, `transition`, `preview` and `debug`. Resolution order: the element's own
attributes, then its classes, then its roles, then the layout defaults. Styles fill in only what
fits: a class or a role gives an element only the attributes its kind takes (a radius to a circle,
a width to a rectangle, an anchor its kind has), and a placement only where the element's own and
a stronger style's leave room (`at=` on an element placed by nothing else, a coordinate or an
alignment on a free axis and never with `at=` or a direction along it, `buff` on one placed by a
direction or flowing down, `dx`/`dy` on one placed at all). Only the attributes written on the
element itself can conflict or be refused.

## Groups

```markdown
::: group {#automaton x=10 y=5 step=1}
[[circle: #q0 at=center:(0,0) radius=0.6]]
[$q_0$]{at=#q0.center anchor=center}
[[circle: #q1 at=center:(3,0) radius=0.6]]
[[arrow: #q0 -> #q1, #t, label="$a$"]]
:::

[[box: #automaton, #slide, buff=0.3, step=2]]
```

A `::: group {#id …}` container holds elements, shapes, connections, attachments, nested groups and
includes; the directives written in it play on its slide's timeline. Members are laid out in the
group's own coordinates: flow starts at the local origin, `y` downward, explicit coordinates and
`at=` are local, `#TOP`… name the group's frame (`width`, and `height` for its bottom, sides and
center), and `scale=` sizes its units. Members take steps of their own, shown in their group,
which stays one element. They may reference the members of their group and of the groups inside
it, and what is outside it when the group stands by its origin at a point (`x` and `y`, or `at=`,
unscaled and unturned); elements outside a group may reference its members, at any depth, which
stand where the group put them. The group is then one element of the slide: `x`, `y` place
its `origin` (the local `(0,0)`) unless `anchor=` names a bounding-box point; relative constraints,
`at=`, `dx`/`dy`, `width` (the members' wrapping width), `opacity`, `step`, `hide` and
`focus-only` apply to the whole; it can be an `at=` or relative reference, an arrow endpoint and a
brace or box target. `font-size`, `font`, `color` and `line-height` on a group pass to its members
(nested groups included) that take them and do not set their own, as CSS inherits them: a list of
items in one size needs no style on every item, and a shape takes the color only.

```markdown
::: group {#models below=#in-practice font-size=22.5 step=2}
- Client-server
- Peer-to-peer
:::
```

Members cannot carry `step`, `hide`, `focus-only` or `play`, and `show`/`hide`
cannot target them. Member IDs without an explicit `#id` are prefixed with the group ID.

## Fragments and click steps

```markdown
[An initial hint]{#hint x=8 y=6.5 hide=3}

[First state]{#q0 x=5 y=4.5 step=1}

[Second state]{#q1 x=11 y=4.5 step=2}
[[next: step=2]]

[[show: #hint step=4]]
[[hide: #hint step=5]]
[[skip-next: step=5]]
```

An omitted `step` (or `step=0`) makes an element part of the initial content; `step=N` fades it in
at click N and `hide=M` fades it out later. `[[show: #id step=N]]` and `[[hide: #id step=N]]`
repeat changes; showing a visible element or hiding a hidden one is an error. They also take an
included slide's id, which fades out (or in) its tile with the slide and its children there,
the tile keeping its place (it cannot be visited while hidden), and an `::: align` block's id,
which shows or hides each of its rows. All changes sharing a
number play together, followed by a pause. A fade in ends at the element's own opacity, from
`opacity=` or its style, each part of a group at its own. Each fade lasts `layout.animation-time` unless the element
sets `run-time=S`; `lag=S` delays its start inside the step, so one click can stagger several
elements. A `show`/`hide` directive may carry its own `run-time` and `lag`. Numbers are local to the slide
and need not be consecutive. Only the root is visible at the start; each descendant fades in on its
first entry and stays visible afterwards.

With `layout.steps: sequential` steps follow the source: an element or a directive without `step`
takes the step of the element before it (0 at the top of the slide), `step=+` is the click after
that one, an explicit `step=N` is taken by the elements after it without a step, `hide=+` is the
click after the element's own step, and a child without `step` is visited at the click after the
element before it; what is written after it without a step comes with the visit, at the click
that shows its caption (`step=+` puts it after the visit). Captions (`step=-1`) and `focus-only` decorations without a step are left out
of the count; a group's members count on from the group's step. `+` is refused without sequential
steps.

`[[next: step=N]]` advances automatically once step N (and the child visits it triggers) has
finished. `[[skip-next: step=N]]` omits exactly one following event: a fragment step, a child visit
(with its whole subtree) or the return to the parent, even across numeric gaps. `step=0` applies
either directive to the slide's entry.

## Animations

```markdown
[[animate: #ball, step=1, x=14.5, run-time=1.2, rate=ease-in-out, anchor=center]]
[[animate: #card, step=2, angle=0.4, scale=1.3, color=ORANGE, opacity=0.6]]
[[animate: #label, step=2, at=top-left:#card.bottom-left, dy=0.2]]
[[effect: indicate #title, step=3, color=YELLOW, scale=1.2]]
[[transform: #before -> #after, step=4]]
[[move-along: #ball, step=5, path=#orbit, run-time=2, rate=linear, rotate=true]]
[[animate: #diagram, step=6, x=11, angle=0.2, anchor=center]]
[A formula]{#f step=7 enter=write exit=shrink}
```

Animation directives play at a numbered step, together with the fades of that step, and share the
timing attributes `run-time`, `lag` and `rate` (`smooth`, `linear`, `rush-into`, `rush-from`,
`there-and-back`, `ease-in`, `ease-out`, `ease-in-out`). Targets must be visible at that step; a
target may be changed only once per step, except that an `animate` (without `opacity`) may move
an element that fades in or out at that step, the two playing together.

- **`animate`** interpolates toward a target state: `x`, `y` or `at=` move the element's anchor
  (`anchor=` picks another point), `dx`/`dy` add an offset, `angle` rotates by that many radians,
  `scale` scales by that factor (both about the center, or about the anchor that `anchor=` names
  or that `x`, `y` or `at=` move), `opacity` and `color` set final values. The ID may name an
  **included slide**: its viewport then moves, rotates or scales, and the whole subtree follows
  (give the include `preview=true` so the child, otherwise hidden until visited, is seen moving).
- **`effect`** plays a named engine effect on an element: `indicate`, `wiggle`, `circumscribe`,
  `flash`, `focus`, `grow`, `shrink`, `write`, `create`, `uncreate`, `draw`, `wave`; `color` and
  `scale` tune the ones that take them. Effects do not change the visibility state.
- **`transform`** morphs a visible element into a hidden one, which becomes the visible element
  afterwards (so later `hide`/`show` directives address the new element). Give the target element
  `step=N` for the transform's own step: the morph then reveals it instead of a fade. It works best
  between formulas and shapes. With `copy=true` a copy of the element moves into the target and the
  element stays where it is, shown (as manim's `TransformFromCopy`); a copy does not change the
  element, so the same step may also transform it, copy it again or hide it.
- **`move-along`** moves an element along a shape (`circle`, `arc`, `polyline`, `polygon`, …);
  `rotate=true` turns it along the path.
- **`enter=`** and **`exit=`** on an element (or on `show`/`hide` directives) replace the default
  fades: `enter` takes `fade`, `grow`, `write`, `create` or `draw`; `exit` takes `fade`, `shrink`
  or `uncreate`. `write`, `create`, `draw` and `uncreate` suit vector content (math, shapes).

- **`tremble=`** is an attribute of shapes, icons, connections, attachments, formulas and groups:
  the points of the element's vector geometry vibrate, a few times per second jumping to nearby
  positions with neighbouring points moving together. `tremble=true` trembles from the element's
  appearance on, `tremble=N` from step N, `tremble=N-M` from step N until step M;
  `tremble-amplitude` (0.04) and `tremble-rate` (12 per second) tune it. A trembling stop loops
  like `play=loop`: the step's fades play once, the deck advances by itself into a looping clip,
  and the next click leaves it; the left key jumps over such loops.

Group members cannot be animated individually; animate the group.

## Decorations visible only in focus

```markdown
[[rectangle: #paper at=center:(8,4.5) width=16 height=9 fill-color=white fill-opacity=1 stroke-width=0 focus-only=true]]

## Detail {#heading x=8 y=-0.5 focus-only=true}
```

Static text, math, images, listings and shapes with `focus-only=true` fade in when their slide is
focused and out when the camera leaves, including to a child. They are drawn behind the ordinary
content, still take part in layout and can anchor other elements. They cannot carry `step`, `hide`
or `play`, and `show`/`hide` directives cannot target them.

## Front matter

```markdown
---
title: A dark deck
classes: code-slides.ts
root: overview
background: '#0F172A'
viewport: 16x9
layout: { color: '#F1F5F9', font-size: 26, heading-size: 40, code-size: 19, font: Georgia }
presenter: { transition-time: 0.8, padding: 1, show-slide-borders: false, show-slide-grid: false }
macros: { N: '\mathbb{N}' }
---
```

The deck's settings are the YAML front matter at the top of its Markdown, between a first line
`---` and the next `---` or `...`; its lines are left blank when the slides are parsed, so line
numbers stay the same. Single quotes keep backslashes as written and keep a `#` color from
starting a YAML comment. `extends: path` builds on the settings of another Markdown file's front
matter or of a `.yaml` file: `layout`, `presenter`, `macros`, `styles` and `colors` merge entry by
entry, the file's own entries winning, folder settings add up, and every other setting is replaced.
Paths are relative to the file that names them, or absolute paths of the disk; an unknown setting
is an error. Without a `title`, the title is the name of the folder that holds the Markdown.

A deck is black text on a white canvas unless `background` and `layout.color` say otherwise.
Prose is set in the bundled Latin Modern Roman and code in Latin Modern Mono (the LaTeX text and
typewriter faces) unless `layout.font` or `layout.code-font` name other families, and formula sizes
are calibrated so that a `font-size` means the same em for text, code and math. `layout` takes `font-size`, `heading-size`, `code-size`, `color`, `font`, `code-font`, `margin`,
`gap`, `line-gap`, `line-height` (unset; see [Text](#text)), `paragraph-spacing`, `list-indent`, `animation-time`, `default-slide-size`, `text-anchor` and `steps` (`explicit`, or `sequential`: see [Fragments and click steps](#fragments-and-click-steps)). `presenter` takes
`transition-time`, `transition` (`zoom` or `cut`), `padding`, `pause-on-entry`, `pause-on-return`, `show-slide-borders`,
`slide-border-color`, `slide-border-width`, `show-slide-grid`, `reveal-on-entry` (default true: children fade in
when first entered; false shows them from the start), `letterbox` (default false: while the camera
rests on a slide, what lies around its frame is covered in the background color; a slide's own
`letterbox=` overrides it) and `reverse-playback` (default true: the
left key plays the current stop backwards, camera moves included; ops that cannot run backwards,
such as videos and updater-driven waits, are passed over; `false` restores instant jumps). `viewport` sets the proportions the
camera fits; `root` names the root slide explicitly; `show-outline` opens the outline at start.

## Errors

Syntax and reference problems are reported with the source line: unknown attributes, duplicate or
missing IDs, conflicting constraints, positioning cycles, inconsistent visibility, invalid colors,
unknown classes and missing images. Validation happens before any text, image or formula is
created, so a broken deck fails fast.
