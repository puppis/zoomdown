# Markup cookbook: placing, stepping and styling without coordinates

How to write what `patterns.md` designs. Everything here is the current canonical syntax:
hyphenated names (`font-size`, `right-of`), `key=value` attributes, `#id` targets, containers
opened by `:::` and closed by as many colons. Former spellings (`font_size`, `below:#a`,
`[[subslide:]]`, `::: tiles`) are refused with a message. When in doubt, the ZoomDown docs
(`docs/markup.md`, `docs/site/*.md`) are the authority.

## Contents

1. A deck's skeleton
2. The flow
3. Layouts: columns, grid, stack, multicol, align, group
4. Relative placement
5. When a coordinate is right
6. Tiles: includes, sizes, captions, order, returns
7. Steps
8. Styles and colors
9. Drawings: graphs, timelines, shapes, arrows, attachments, icons, tables, code, math
10. Traps

---

## 1. A deck's skeleton

```markdown
---
title: Euclid's algorithm
extends: theme.yaml
colors:
  rem: '#0e7490'
macros:
  CD: '\mathrm{CD}'
---

<!-- Plan: one line per slide, its role and its pattern. -->

::: styles
claim: color=term
proved: .claim color=good
:::

::: slide {#front}
# Euclid's algorithm {.title step=-1}
...
:::
```

- `extends: theme.yaml` takes the theme's colors, layout, macros and styles. Where the deck
  defines an entry with the same name as one of the theme's, the deck's entry is used. Unknown
  settings are errors.
- A `::: styles` block between slides holds the deck's own styles, one per line. A style may build
  on other styles (`proved: .claim color=good`), as long as they are defined before it.
- Slides are 16 × 9 by default (the theme's viewport). A slide that needs more room gets
  `width=` and `height=` on its `::: slide` line; its tile on the parent keeps the child's
  proportions.

## 2. The flow

Blocks without a position follow one another from the top-left. Each one goes under the block
written before it and starts at that block's left edge, wherever that block stands: after a block
placed beside something, the flow goes on under that block. So a column needs a position only at its top, and the source written in
reading order lays itself out.

- The theme's `slide: flow-top=2.2` makes every slide's flow start about 0.6 below the title.
  Every title, the root's too, is a `step=-1` caption that the title style places at the top-left
  corner. The flow passes over such a placed caption: the blocks after it are laid out as if it
  were not there, so the flow starts at `flow-top` on every slide. (A title in the flow would
  push the flow down by a title's line.) For another title size or margin, set `flow-top` =
  margin + 1.3 × title size / 100 + 0.6, rounded up to one decimal. A slide with no title sets
  its own `flow-top=` on its `::: slide` line.
- Paragraphs wrap at the flow's width (the slide less its margins) or at the `width` of the block
  placed at the top of their column.
- On a block in the flow, `buff=` with no direction sets the space above the block. Prefer
  `.smallskip`, `.medskip` and `.bigskip` to a number.
- Lines written without a blank line between them merge into one paragraph. A forced line break
  is `\\` at the end of a line; spaces collapse unless written `&nbsp;` or `&emsp;`.
- What the flow passes over: pictures, drawings and tiles placed at a point; blocks placed by
  their right end or middle (an anchor on the right or in the middle, `left-of=`,
  `right-aligned=`, `above-left-of=`, `below-left-of=`); `step=-1` captions placed out of the
  flow; and an element placed against the block written after it (a mark written before what it
  marks). These do not move the flow: a corner note or a tile written in the middle of a slide
  leaves the text after it where it would be without them.

## 3. Layouts

A layout places what it holds; its members take no position of their own. A layout is placed as
one block: in the flow, by a relation, or at a point. Write a block that holds other blocks with
four colons (`::::`) and the blocks inside with three, so that the nesting is easy to see (the
engine also accepts three colons for both).

| Layout | For |
| --- | --- |
| `::: columns` / `::: column` | blocks you assign to columns: two lists side by side, text beside a drawing |
| `::: grid {columns=N}` | cells in rows and columns, filled row by row: cases, categories, tiles |
| `::: stack {direction=right}` | elements one after another, equally spaced: icons of a pipeline, pieces of a formula |
| `::: multicol {columns=N}` | one long list poured over columns |
| `::: align` | texts sharing columns across rows: glossaries, `term && gloss`, case tables |
| `::: group` | a block made of several elements, placed and stepped as one |

```markdown
:::: columns {gap=1}
::: column {width=3fr}
Text on the left, three fifths of the width.
:::
::: column {width=2fr}
[[include: #detail]]
:::
::::
```

- Columns: `width=` as `2fr` (a share), units, or a percentage; `gap` between them; `align` for
  their vertical alignment (`align=baseline` when a first line holds a taller formula, `$2^\ell$`,
  so that the columns' first lines still share a baseline).
- Every two-column slide of a deck uses the same split, `:::: columns {.split}`: the theme's
  `gap=1`, with no widths. Every right column then starts at the slide's middle plus the margin.
- Each column is laid out as a small flow of its own. Inside a column, an element can be placed
  only against elements of that column. To line up a block with one in another column (two
  framed listings side by side), write it after the closing `::::`, and give it `top-aligned=` its
  neighbor and `left-aligned=` the first block of the column it belongs to.
- Grid: `columns=3` or `columns="3 1fr 1fr"`; `gap`, `column-gap`, `row-gap`; `justify=center`
  (centers each cell in its column) and `align=center` (in its row), `align=baseline` for rows of text whose
  first lines must share a baseline; `span=2` on a member. A cell holding several elements is a
  `::: group`. To leave a cell empty, write a paragraph holding only `&nbsp;`: it draws as a
  blank line.
- Stack: `direction=right|down|left|up`, `gap`, `align=start|center|end` (and `baseline` going
  right or left), `wrap`. When the members of a stack going right or left would not fit in its width, they
  divide it: a member with a `width` keeps it, and the others take equal parts of the rest.
- Multicol: `columns`, `gap`, `height`; an item is never split.
- Align: rows written with `&&`; a line ending with `{…}` ends its row; rows may carry their own
  `step`; anything may stand between rows. Consecutive lines that do not end with `{…}` form one
  element and appear together, so for one row per click end each row with `{step=+}`. A row with an empty first cell starts with
  `&&`. `width=` on a row makes its last column wrap so that the row fits that width (a glossary of
  long glosses); without one, rows that are too wide shrink, so give long glosses a width. A
  relation or `at=` on the block places all its rows together, list items included. In plain text a single line with `&&` is two ampersands, not columns. In a
  stack or a grid the whole block is one member.
- A layout's `step` and `hide` pass to what it holds; a member with a `step` of its own appears
  at that step instead.
- A group's `step` and `hide` apply to all its members. A member may take a later `step` of its
  own (or an earlier `hide`); it then appears (or disappears) at that step, in its place inside
  the group.

## 4. Relative placement

```markdown
$$ a^2 + b^2 = c^2 $$ {#pythagoras}
[the theorem of Pythagoras]{right-of=#pythagoras color=muted}
[Euler's identity]{below=#LAST}
```

- Directions: `below`, `above`, `left-of`, `right-of` (centered on the other axis; a text beside
  a text shares its baseline); diagonals `below-right-of`, `above-left-of`, … past a corner.
- Alignments: `left-aligned`, `right-aligned`, `top-aligned`, `bottom-aligned`,
  `baseline-aligned`, combined with a direction on the other axis (`below=#a left-aligned=#a`).
  `baseline-aligned=` may also be combined with `below=` or `above=`: the direction then only
  centers the element under (or over) the element it names, and `baseline-aligned=` sets its
  vertical position. In a row of labels under pictures, each label takes `below=#pic
  baseline-aligned=#first` without `buff`, where `#first` is the row's first label. With `below=`
  alone, each label's baseline follows the bottom of its own picture.
- Every line of a text has a box of the same height, whatever characters the line holds: the
  box reaches as high and as low as the font's letters and digits do (for a listing, as any
  ASCII character does). So two texts in one font placed with `top-aligned=` share their first
  baselines, and a panel (a box drawn around a text) leaves the same margin above any first line:
  two framed listings side by side placed with `top-aligned=` line up both their panels and their
  first lines.
- `buff` is the distance (0.3 in the theme); a negative one overlaps. Between two texts it is
  space beyond ordinary line spacing: `below=#a buff=0` puts a text one line under `#a`.
- A box drawn around a single text is spaced as that text is, with the box's margin added to
  `buff`. For a panel `#panel` with a margin of 0.25 around a listing `#listing`, a text placed
  `below=#panel buff=0.25` stands where `below=#listing buff=0.5` would put it.
- **A listing on a frame.** Write the frame before the listing: `[[box: #code, #code-frame,
  .statement]]`. In a box, the ids before the first comma are what it surrounds, and the id after
  that comma names the box itself. The frame's edge, not the code, should line up with the text
  around it, so indent the listing by the frame's margin (0.25). After a label, give the listing
  `left-aligned=#LAST dx=0.25 buff=0.3`, or the theme's `.inset` (`left-aligned=#LAST dx=0.25`)
  plus one of the three skips. At the slide's left margin, give it `x=` the slide's margin plus
  0.25 (in a column, `x` counts from the column's left edge). A block too wide for its column
  once indented also takes `width=` the column's width less twice the frame's margin. The same
  holds for a `.statement` frame around a paragraph. Write such a statement as one paragraph, not
  as a `::: group`: a box around a single paragraph is spaced by the paragraph's lines, as a text
  is. When a framed listing is the first block of a column and another column stands beside it,
  also give the listing `dy=0.25`, so that its frame's top is level with the other column's first
  line.
- **Space under a frame.** Place what follows against the frame, not against the listing. Text
  placed `below=#code-frame` with `.medskip` ends up about as far from the listing as text that
  flows after the listing with `.bigskip`: the frame's margin makes up the difference. So text
  under a frame looks the same whether it flows or is placed. A second framed listing placed
  `below=#code-frame buff=0.5` leaves about 0.4 between the two frames (each with a margin of
  0.25), ordinary line spacing included. A frame around several blocks (a grid of listings) is
  not a text, so its spacing counts from its drawn edge: a listing under such a frame takes
  `buff=0.65` for the same 0.4, the gap plus the margin of the listing's own frame. Where a
  drawing placed at fixed points leaves less room, use a smaller skip and look at the picture of
  the stop.
- The slide's edges and corners: `#TOP`, `#BOTTOM`, `#LEFTMOST`, `#RIGHTMOST`, `#CENTER`,
  `#TOPLEFT`, `#TOPRIGHT`, `#BOTTOMLEFT`, `#BOTTOMRIGHT`. Next to an edge an element keeps the
  margin: `above=#BOTTOM` is a footer centered at the bottom, `above-right-of=#BOTTOMLEFT` a
  footnote in the corner, `above-left-of=#BOTTOMRIGHT` a corner tile. Inside a group these names refer
  to the group's frame instead: `#TOP`, `#TOPLEFT` and `#TOPRIGHT` work in any group, the others
  need a `height` on the group.
- `#LAST` is the element written just before (arrows, lines, attachments passed over), so a
  style can hold a placement: `caption: below=#LAST font-size=20 color=muted`.
- `#item.text` is a list item's text without its marker: `left-aligned=#item.text` lines a block
  up with the item's words.
- `at=anchor:#id.anchor` puts one point on another: `at=top-left:#box.bottom-right`,
  `at=center:#node`. `dx`, `dy` nudge a placed element (`dy` downward); keep them small and rare.
- Parts of a block from outside: `#graph.A` (a node), `#timeline.p` (a lifeline).

## 5. When a coordinate is right

Only in these cases:

- the nodes of a `::: graph` (`A (2,0)`, measured from the graph's origin, `scale` its unit) and
  the times of a `::: timeline` (`p@3`);
- the members of a `::: group` that form a picture (a hand-made icon, a construction);
- the origin of such a drawing when nothing else can place it (`::: graph {#g x=1 y=3.4}`);
- the center of a map's single row of tiles. A slide's lead line is its first line of text,
  under the title. The row's center goes in the middle of the free space under the lead line: x
  is the slide's middle, and y is halfway between the bottom of the lead line and the bottom
  margin (`::: grid {columns=4 gap=0.5 at=center:(8,5.55)}`).

Then the text around the drawing is placed against it (`right-of=#g`,
`at=top-left:#g.top-right dx=1.6`), and labels of the drawing go inside its block, so they move
with it. Never a coordinate on a paragraph, a heading, a list or a formula: if you reach for one,
the slide wants a layout or a relation.

## 6. Tiles

```markdown
[[include: #detail]]
[[include: #detail preview width=5 right-of=#claim]]
```

- An include places the child's whole slide as a tile. Without a width a tile is 6 wide (or the
  width of its column or grid cell); tiles written one after another form a row and share the
  width. A slide appears in one tile only.
- **Legibility**: a child's 80-point title shows at about `80 × tile width / child width` points
  on the parent: a 4.6-wide tile of a 16-wide child shows it at 23, readable; at 2 units wide it is
  10, a smudge. Body text (27) on a tile is never readable: tiles are read by their title and
  their shapes.
- **Caption**: the child's title, written `# Title {.title step=-1}`, is its caption. It appears
  on the tile at a click of the parent's own, just before the visit. Once the camera is on the
  child, the same text is the slide's title. With `preview` on the include, the child's first
  view shows on the tile from the start, caption included, and the caption costs no click.
- **Order**: without `step`, a child is visited at the click after the element written before it
  (sequential steps). An element written after an include, if it has no `step` of its own,
  appears together with the child: at the click that shows the child's caption, just before the
  zoom in. Give `step=+` to what should appear after the visit. Put the
  slide's lasting content before its includes, and the includes in visit order.
- **Returns**: from a child the camera goes straight to the next sibling; it zooms back to the
  parent when the parent plays a step before the next child, and after the last child.
  `force-return` on an include zooms back after that child anyway; `skip-return` never does. Both
  are written bare, on the include.
- **The child's view**: the camera shows the child's whole box. A child narrower or flatter
  than the 16 × 9 window is shown centered in it, so its neighbors on the parent show around it:
  keep siblings apart enough, or give children the full 16 × 9 shape. When a row of tiles cannot
  spare the gaps (a 4 × 3 deck in a wide window), set `letterbox: true` under `presenter:` in the
  front matter. It covers what lies around the slide the camera rests on; during the camera's
  moves between slides, the neighbors still show.
- `focus-only` elements of a child appear only while it fills the screen, never on the tile.
  Use them for a background or a long note.
- **A long slide**: a child whose viewport moves at clicks (written with `[[move-viewport]]`)
  shows on the parent as one tall tile. The include's `width` is the width of the child's first
  view on the tile; the tile shows all the views at that scale, and an element placed
  `below=#child` goes under the whole tile.
- **A chain of pages**: parts that must be slides of their own but read as one thread. Each part
  is a child slide, here called a page, and the camera pans from one page to the next as it moves
  along a long slide. Include the pages as tiles of one width. Put each page's top-left corner on
  the middle of the top edge of the page before; for a chain that goes down, use the middle of
  its left edge instead. Each page then overlaps half of the one before. Every page after the
  first starts its flow past its own middle plus the margin, and has no caption. When other tiles
  follow the chain, the last page's include says `force-return`. For an overlap other than half
  a page, place the pages with a negative `buff`.

  ```markdown
  [[include: #parse-1 width=5]]
  [[include: #parse-2 at=top-left:#parse-1.top width=5]]
  [[include: #parse-3 at=top-left:#parse-2.top width=5 force-return]]
  ```

  with `::: slide {#parse-2 flow-left=8.5}` on 16 × 9 (`flow-top=5` in a chain that goes down).
- An include whose slide does not exist yet draws a red placeholder: useful while writing.
- `[[skip-next: step=N]]` drops the event after click N (a visit, a step, a return): a short
  version of the talk without deleting slides.

## 7. Steps

The theme sets `steps: sequential`:

| Written | The element |
| --- | --- |
| nothing | comes with the element before (at the top of a slide, from the start) |
| `step=+` | comes one click after the element before |
| `step=3` | comes at click 3, and the elements after it without a step come with it |
| `hide=+` | goes one click after it came |
| `step=-1` | a child's caption, shown on its tile just before the visit |

**A slide longer than a view**: keep writing its content past the bottom edge, and move the
viewport at a click with `[[move-viewport: below=#x step=+]]`. Other ways to place the view are
`top-aligned=#y`, `at=top-left:#VIEWPORT.left` (half a view down), `dx` and `dy`. The view keeps
the slide's size and moves only right or down. An axis that the move does not name stays where it
was, and `buff` is 0 unless given. The pan plays before what its step shows, so what follows the
move without a step appears inside the new view. On such a slide, `#TOP`, `#BOTTOMLEFT` and the
slide's other names refer to the view shown at the click where the element appears, and
`#VIEWPORT` to that view itself.

- `[[show: #x step=+]]` and `[[hide: #x step=+]]` for an element that appears or disappears more
  than once; showing an element that is already shown is an error. Both also take a tile:
  `[[hide: #child step=+]]`, written after the child's visit, removes that close-up from the
  parent and leaves its place empty. On an `::: align {#rows}` block, they show or hide all its
  rows at once.
- Elements are drawn in source order: a background box is written before the text it sits under.
- A step never moves or resizes the rest: what appears already had its place.
- `[[next: step=N]]` goes on without a click after step N; use it rarely (a sequence the
  presenter does not want to click through).
- Attachments (braces, boxes, blobs) and connections take their own `step`; they do not follow
  their targets'.
- Animations: `[[animate: #x, step=+, color=term]]`, which also takes `x`, `y`, `at=`, `dx`,
  `scale`, `angle` and `opacity`. `scale` and `angle` keep in place the anchor that `anchor=` or
  `at=` names: `scale=0.5 at=top-right:#frame.top-right` shrinks the element into that corner. An
  element that fades in at a click may also slide in at that click: give it its `step=` and add an
  `[[animate]]` with `dx=` at the same step. Effects: `[[effect: circumscribe #x, step=+]]` (also
  `indicate`, `flash`, `wiggle`, …). Morphs: `[[transform: #a -> #b]]` with `step=` on `#b`.
  Paths: `[[move-along: #token, path=#ring, step=+]]`. Entrances and exits:
  `enter=write|grow|create|draw` and `exit=shrink|uncreate` on elements. Animate only to show
  change; never animate the camera for effect.
- Popups: `hover=#id` on an element or on words (`[term]{hover=#def}`) shows the element `#id`
  (usually a `::: group`, written on the slide outside groups and layouts, with no step) while the
  pointer rests there; `hover="a short note"` is a text popup. The popup appears below what opens
  it, unless it is placed against `#HOVERED` (for example `right-of=#HOVERED`). Use them for a definition, a formula or a
  listing a curious viewer may want, not for what the talk needs: a popup costs no click, but
  the audience sees it only if the presenter rests the pointer there.

## 8. Styles and colors

- Roles style every element of a kind: `heading`, `h1`…`h6`, `body`, `math`, `code`, `table`,
  `shape`, `rectangle`, `arrow`, `line`, `connection`, `brace`, `box`, `blob`, `include`,
  `slide`, and the parts of blocks (`node`, `edge`, `lifeline`, `process`, `message`, `event`).
- Classes: `{.note .medskip step=+}`, classes first. A class gives an element only the
  attributes its kind takes (a radius goes to a circle, not to a text). A placement from a style
  is used only where the element's own placement leaves it free, and a direction written on the
  element replaces the style's direction.
- Name styles after meaning (`request`, `leader`, `invariant`), never after looks (`blue20`).
- A block names its parts' classes and passes them attributes: `::: graph {node=tree-node
  edge=tree-edge node-radius=0.2}`, `::: timeline {message=request process-font-size=20}`.
- Colors by name, from the front matter's `colors:`, usable in attributes, styles, spans
  (`[word]{color=term}`) and formulas (`$\textcolor{term}{x}$`), and by `layout.color` too
  (`color: ink`).
- Macros for recurring notation: `macros: { pair: ['\langle #1, #2 \rangle', 2] }`.

## 9. Drawings

**Graphs.** One node or edge per line; nodes are circles unless `rectangle`, `ellipse`, `dot`;
`labels=true` writes names inside; a quoted text is a label; attributes in braces.

```markdown
::: graph {#g scale=1.4 labels=true node-radius=0.3}
i (0,0)
p (2.5,0) {color=term}
i -> p "request" {color=term step=+}
p -> i {color=good bend=35}
:::
[start]{.small below=#g.i}
```

A node may be drawn by a directive (`A (0,0) [[icon: server]]`). Two arrows between the same
nodes, one each way, bend apart by themselves. An edge's `step` reveals it; a run is a sequence
of edges with `step=+`.

**Timelines.** `::: timeline {processes="p q" length=10 spacing=1.1}`; `p@1 -> q@3 "m"` a
message, `q@5 "decides"` an event, `p: Name` a lifeline's name, `direction=down` for time
downward; other elements written inside may be placed at a point `p@t` (`at=center:q@5`). `q@4 .. q@8 "waits" {dashed=true}`
draws a stretch of a lifeline its own way (waiting, crashed); with a step, the stretch is drawn
plain until its click, then changes (with sequential steps, that click counts from where the line
stands in the source).

A graph or a timeline with an id is reached by it from anywhere on the slide (`#run.i`, `#t.q`),
also when it stands in a column or a grid cell.

**Shapes.** `[[rectangle: …]]`, `circle`, `ellipse`, `dot`, `polygon`, `arc`, `polyline`, with
`label=` inside or `label-side=` beside, `sublabel=`, `fill-color`, `fill-opacity`,
`corner-radius`, `sketch=true` (a hand-drawn look: use it for intuition, never for a formal statement), `dashed=true` or
`dotted=true` (not on a dot).

**Arrows and lines** between elements: `[[arrow: #a -> #b, label="…", step=+]]`; ends may name
anchors (`#a.right -> #b.left`); `<->` puts a tip at both ends; curves `bend=`, `loop=above`,
`via=`; `dashed=true` or `dotted=true` (also on a timeline's stretch); `label-side=on` writes the
label on the line, which breaks under it (an edge's weight). Never between tiles.

**Attachments**: `[[brace: #x, label="…"]]` (`side=`; along a line or an arrow too),
`[[box: #a #b, .statement]]` (`dashed=true` for a tentative frame),
`[[blob: #g.a #g.b, color=term fill-opacity=0.08]]` (follows the lines between its members).
They surround their targets' places, shown or not; an element may be placed against one (see
Relative placement).

**Icons**: `[[icon: name size=1 color=… label="…"]]`, names: user, users, client, desktop, phone,
server, database, cloud, globe, document, folder, message, calendar, chart, check, cross,
question, exclamation, info, warning, star, flag, pin, home, download, upload, search, arrival,
departure, recycle, trash, key, lock, shield, bolt, gear, gears, puzzle, clock. A drawing of the
deck's own is an artwork (`artworks/name.svg` with `currentColor`, `[[artwork: name #id size=…]]`).

**Tables** inside `::: element {…}`; write the header cells in italics (`| *Algorithm* |`); the theme's `table` style gives the
look; `col-width`, `padding`, `width` when needed; a table takes no `height`. **Charts** are a
`chart` fence (`type=bar|line|pie`).

**Code** in fences with the language (`python {width=9}`); `math=true` for formulas in
pseudocode; lines never wrap, a listing too wide shrinks: keep listings short.

**Math**: `$…$` inline, `$$…$$` display, attributes after the closing `$$`. Inline `\frac` is
tall: use `\tfrac` or a slash. Subscripts of text are `x~i~`, not Unicode.

**Pictures**: a paragraph holding only `![what it shows](figures/plot.png){#plot width=6}` is an
image, its path relative to the deck's file; PNG, JPEG, GIF, WebP and SVG (an SVG's `<text>` is
not drawn: write labels in the markup), videos with `play=once|loop`. The description is for
those who cannot see the picture, not a caption: a caption is a text placed `below=#plot`.

**Notes**: `::: notes` in a slide holds what the presenter says and the slide does not show (the
prose cut to keep the slide short, the demoted remark); `::: notes {step=2}` for one click. They
go to the companion tablet, never on the slide.

**Marks in text**: `**bold**`, `*italic*`, `` `code` ``, `~~struck through~~` (for example, a step
of an algorithm that a variant drops), `[word]{color=term}`, `[word]{underline=true}`.

## 10. Traps

- A `step=-1` title placed by the title style is passed over by the flow: the theme's `slide: flow-top=2.2` keeps the first
  paragraph clear of it, about 0.6 below. A title without `step=-1` is in the flow, which then
  starts a title's line lower than on the other slides.
- Text written after an include, if it has no `step` of its own, appears with the visit (at the
  click that shows the child's caption), not after it: `step=+` puts it after the visit.
- In a chain of pages, a `step=-1` caption on a page, or anything of the parent shown between
  two pages (text written after the chain without `step=+`), makes the camera zoom out between
  them, which breaks the pan.
- A title over about 28 characters wraps at 80 points on a 16-wide slide and runs into the text
  below.
- A span inside text, `[word]{…}`, takes only `color`, `underline` and `hover`: no classes, so
  `[YES]{.yes}` is refused; write `[YES]{color=good}`.
- A `::: grid` placed outside the flow (by a relation or at a point) takes the flow's width
  unless it gives one: beside another block, give it a `width`. `columns="0.8 1fr"` is a list of
  column widths, not a count.
- A layout passes its `font-size` to what it holds; the house style uses the theme's sizes, so
  write none, on a layout or a block.
- With sequential steps, an element without a step comes with the element written before it in
  the source, whatever layout holds them: the first element of a second `::: column` comes with
  the last one of the first column, a click late for a picture meant to be there from the start.
  Write the column that does not change first, or give its first element `step=0`.
- A brace, box or blob is drawn around where its targets stand, even before they appear: give it
  the step of its targets.
- Arrows and lines cannot be references for placement. A brace, box or blob can: place a note
  against a panel (`[[box: #listing, #panel]]`, then `{top-aligned=#panel}`), not against what the
  panel surrounds shifted by its margin.
- `buff=` is the gap of a direction or of the flow: with `top-aligned=`, `y=` or `at=` and no
  direction it is refused; use `dy=` to move the element.
- IDs are unique within a slide, including inside groups; parts of graphs and timelines are local
  to their block.
- The layout check reports a transform's two ends as overlapping only if they are shown together.
