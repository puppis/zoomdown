---
title: Markup manual
description: Every construct of the dialect and every attribute it takes, with values, defaults and the rules the parser enforces; the reference to search when the guide has shown the idea.
---

The guide and the tour show what the dialect can do; this manual lists all of it. Each
construct has its syntax, a table of its attributes with their values and defaults, and the
rules that make a document invalid. The search box at the top finds any name on this page, and
the [index](manual-index.html) lists every construct and attribute alphabetically. The
[API manual](api.html) covers the same ground for a page or a program that drives the player.

## Syntax

### Attribute lists

Attributes follow a construct in braces (`[A caption]{#cap x=2 y=-1}`, `::: slide {#intro width=20}`)
or come after the name of a directive (`[[rectangle: #frame x=0 y=0 width=4 height=2]]`). Inside a
directive they are separated by spaces or commas; elsewhere by spaces. Each attribute is one of:

| Form | Meaning |
| --- | --- |
| `key=value` | a value; quote it with `"…"` or `'…'` when it holds spaces or commas. Inside the quotes a backslash before the quote escapes it and any other backslash stays, so `label="a \\ b"` breaks the line and `label="$\to$"` keeps its formula |
| `key="(x,y) (x,y)"` | parentheses keep a tuple whole, quoted or not: `at=center:(3,-2)` |
| `#name` | the identifier of the element, slide or child: the same as `id=name` |
| `.name` | a [style class](#style-roles-and-classes) to apply; several are allowed, in order |
| `below=#id` | a reference: the value names an element by its id, in the [relative placements](#relative-placement) and `at=` |
| `flag` | a bare flag means `flag=true`: `start-here`, `only-this`, `skip-return`, `force-return`, `preview`, `debug`, `focus-only`, and `wrap` and `balance` of the [layouts](#layouts) |

Names are written with hyphens: attributes (`font-size`, `fill-color`, `only-this`, `right-of`),
directives (`move-along`, `skip-next`), values (`ease-in-out`) and settings (`font-size:` under
`layout:`). An attribute given twice is an error, and so is a name a construct does not take
("Unknown attributes: …"). Booleans are `true` or `false`. A trailing `{…}` on a paragraph is read
as attributes when it holds a `#id`, a `.class` or a `key=value` token; any other braces are
literal text.

### Fences

A container opens with a fence of three colons or more followed by its kind, `::: group {…}`, and
closes with a fence of as many colons, so a longer outer fence shows the nesting:

````markdown
:::: group {#outer x=10 y=3.5}
::: group {#inner}
[[circle: #c at=center:(0,0) radius=0.5]]
:::
::::
````

A closing fence that is not as long as the one it closes is an error naming both lines.

A container may be indented, and what it holds is read relative to its opening fence: as much
indentation as the fence has comes off each line inside, so an indented container reads as if it
were written flush. Indenting the contents a little further than the fence shows the nesting:

````markdown
::: slide {#methods}
  ::: group {#theory}
    **In theory**

    - theory and practice agree
  :::
:::
````

Here the text is a paragraph and a list. As in Markdown, a line four spaces further in than its
fence is code: `    **In theory**` under a fence at the margin is shown as written, in the code
font. The same holds for `::: notes`, `::: component` and `::: styles` blocks.

### Former spellings

Each spelling below is refused, with a message that gives the new one and the line:

| Former | Now |
| --- | --- |
| `below:#a`, and the colon after every relative placement | `below=#a` |
| `font_size=20`, `start_here`, any name with underscores | `font-size=20`, `start-here` |
| `return-to-parent` | `force-return` (and `return-to-parent=false` was `skip-return`) |
| `[[move_along: …]]`, `[[skip_next: …]]` | `[[move-along: …]]`, `[[skip-next: …]]` |
| `rate=ease_in_out`, any rate with underscores | `rate=ease-in-out` |
| `style="color: red"` | `color=red` |
| `[[subslide: #a]]`, `[[subslide: Orbit]]` | `[[include: #a]]`, `[[include: Orbit]]` |
| `[[include: a]]`, `[[show: a]]`, any target without `#` | `[[include: #a]]`, `[[show: #a]]` |
| `Some text [more]{x=1}`, a span inside text with a block's attributes | `Some text more {x=1}`: a block's attributes go at its end |
| `::: element` around a formula, a listing, a paragraph or an image | `$$ … $$ {…}`, `` ```lang {…} ``, `… {…}`, `![…](…){…}` |
| `::: {.group …}`, `::: {.element …}` | `::: group {…}`, `::: element {…}` |
| `::: tiles {cols=3 width=3.2 buff=0.5}` | `::: grid {columns=3 column-width=3.2 gap=0.5}`: a [grid](#grid) holds anything, included slides among them |
| `fontSize:`, `transitionTime:`, any setting in camelCase | `font-size:`, `transition-time:` |
| `::: snippet name` with `{{key\|default}}` placeholders | `::: component name {key=default}` with `{{key}}` |
| `[[snippet: name key=value]]` | `[[name: key=value]]` |
| `snippets:` in the front matter, a `snippets/` folder | `components:`, a `components/` folder |
| `[[pdf: a.pdf #a preview]]` | `[[pdf: a.pdf #a]]`: a PDF always shows its first page |

`zoomdown migrate <deck> [parts…] [course.yaml] [--from VERSION]` rewrites a deck with its
imported parts, its components and the YAML it extends: it reads every deck among the files before
(the former spellings read as what replaced them, and with `--from` what changed meaning read as
it was) and after, and writes nothing unless each makes the same document. Line numbers do not
move, so the ids made from them (`graph-120`) stay valid.

What changed meaning, rather than spelling, is rewritten only for a deck written for an earlier
release, which `zoomdown migrate --from VERSION` names: a deck already rewritten cannot be told
from one that is not. Written before 0.8.22, an include stood by its center: the migration writes
the center out where an include relied on it, `x=-4 y=2.9` as `at=center:(-4,2.9)`, `at=(1,2)` as
`at=center:(1,2)`, one coordinate beside a relative placement with `anchor=center`, and the same
for an `[[animate]]` that moves an include. Written before 0.9.0, coordinates started at the
slide's center with `y` upward, and an element placed by a point stood by its center (a text by
its left baseline): the migration moves every coordinate to the top-left corner with `y` downward
(on a 16 × 9 slide `x=-4 y=2` becomes `x=4 y=2.5`, a `dy` changes sign, a group's `y` too), writes
an anchor that was a default (`[[circle: #c x=-4 y=2 …]]` as `[[circle: #c at=center:(4,2.5) …]]`),
writes an axis an element left at 0, and keeps a turned element turning about the anchor it turned
about. A graph or a timeline gets its `x` and `y` written (it would flow without them), and the
points its lines write move into its frame, from its origin over its `scale`. A style's coordinates
are rewritten for the slides that use it, and a part's for the slides that import it.

### Identifiers

An identifier starts with a letter or `_` and continues with letters, digits, `_`, `.` or `-`.
Slide identifiers are unique in the document; element identifiers are unique within their slide.
Elements without an explicit `#id` are named `element-N` in source order, group members
`groupid.element-N`; these names are not meant to be referenced. Shapes, icons, artworks,
includes and chart or code fences you refer to need an explicit `#id`.

### Numbers and units

Lengths and coordinates are in **logical units** of the slide's canvas, which is 16 × 9 units
by default (`layout.default-slide-size`), the origin at its top-left corner, `x` to the right and
`y` down: a 16 × 9 slide spans (0, 0) to (16, 9). An element stands by its top-left corner at a
point unless it names another anchor, and angles turn counterclockwise as seen. Three other
measures appear beside the units:

| Measure | Unit | Attributes | Range |
| --- | --- | --- | --- |
| lengths, coordinates | logical units | `x`, `y`, `width`, `height`, `size`, `radius`, `buff`, `gap`, `tip-length`, … | `width`, `height`, `size`, `radius` positive; a placement's `buff` may be negative, to overlap |
| font sizes | points, the engine's convention: `font-size=28` is about 0.47 units tall | `font-size` | positive |
| stroke widths | engine units, one hundredth of a logical unit | `stroke-width`, `row-rule-width`, `col-rule-width`, `halo-width` | 0 or more |
| opacities | fraction | `opacity`, `fill-opacity`, `header-opacity`, `stripe-opacity`, `smoothness` | 0 to 1 |
| angles | radians; degrees for `bend`, `loop` and `hachure-angle` | `angle`, `start-angle` | any; an arc's `angle` nonzero |
| times | seconds | `run-time`, `lag`, … | `run-time` positive, `lag` 0 or more |
| steps | clicks of the slide | `step`, `hide` | an integer 0 or more; `step=-1` for a caption ([step and hide](#step-and-hide)); `step=+` and `hide=+` with [sequential steps](#sequential-steps) |

Every numeric attribute must be a finite number. Besides those in the table, `hachure-gap`,
`tremble-rate`, `looseness` and `wavy` must be positive; `corner-radius`, `roughness`, `bowing`,
`fill-weight`, `seed`, `tremble-amplitude`, a table's `padding`, `padding-x` and `padding-y`, and
the `buff` of an arrow, a line or an attachment must not be negative; `seed` is an integer.

### Colors

A color is an engine palette name, a CSS color name, `#rgb`, `#rrggbb` (an `#rrggbbff` form is
accepted when opaque) or `rgb(…)` with integer or percentage channels, opaque only. The palette
names are listed under [Color names](#color-names). Everywhere a color is taken (`color`,
`fill-color`, `border-color`, `header-color`, `axis-color`, `colors`, inline spans) the same
forms apply.

A deck names colors of its own under `colors:` in its front matter (or a theme's `colors:` line):
`ok: '#1e7d32'`, `bad: '#c0392b'`, `ink: BLUE_E`, each any color above or a name given before it.
Every color of the deck may then be written by name, in attributes and styles (`color=ok`),
inline spans (`[x]{color=bad}`) and labels, and in formulas (`$\textcolor{ok}{x}$`,
`{\color{bad} y}`), case aside; a deck's name wins over a palette name it repeats.

### Fonts and sizes

`font=` names a family: the bundled text face Latin Modern Roman (the default), the bundled
typewriter face Latin Modern Mono (the default for code), the bundled handwriting face Zeyada,
a family in the deck's `fonts/` folder, or a family installed on the viewer's machine.
`font-size=` is in points; the defaults are `layout.font-size` (28) for body text, lists, tables
and the labels of connections, `layout.heading-size` (42) for a level-one heading, shrinking by
12 % of that size for each deeper level, and `layout.code-size` (80 % of the body size) for
listings. Formulas take the size of the text they sit in.

### Links

`href=` on an element, a group, a connection or an attachment makes it clickable; an inline link
`[text](target)` does the same for part of a paragraph. A target is `https://…` or `http://…`,
`mailto:…`, `#…` (a stop of this deck, as the player writes it in the address bar: `#slide=id`,
`#step=N`), `/…` or a relative path. Anything else is rejected. `#slide=id` names a slide, or a
PDF placed with [`[[pdf]]`](#pdf), whose first page it goes to; a bare `#id` naming one of them
is refused, with the form to write.

A link responds only on the slide the camera is on, not in a tile.

### Popups

`hover=#id` on an element, a group, a connection or an attachment (anything that takes `href`,
but a live page), or on words inside a text (`[term]{hover=#id}`), opens a popup while the
pointer rests on it: the element `#id` of the same slide, often a `::: group`. `hover="…"` gives
the popup's text instead: a text in the deck's `hover` style on a box in its `hover-box` style
(thin and gray, filled with the slide's background, by default); a value without `#` is such a
text.

- A popup stands on the slide itself, outside groups and layouts. It is an element or a group,
  not a layout or a drawing block (put one in a group). Several elements may name one popup.
- A popup is not on the slide and takes no click: no `step`, `hide` or `focus-only` on it or in
  it, and its place in the flow is not kept. It opens no popup of its own.
- Without a position, it goes below what opens it, left-aligned with it, above it when there is
  no room below. Placed against `#HOVERED`, what opened it, it goes where its placement says
  (`right-of=#HOVERED buff=0.3`, `at=top-left:#HOVERED.bottom-right`); only a popup is placed
  against `#HOVERED`, and `HOVERED` is no element's name. With any other position
  (`right-of=#sum`), it shows at that place whichever element opened it. In every case it is kept
  inside the view.
- Popups open only on the slide the camera is on, while it rests at a stop that does not loop;
  what the player does with them is in the [player manual](manual-player.html#popups).

## Document structure

### ::: slide

```markdown
::: slide {#id title="Shown in the outline" width=20 height=11.25}
…content…
:::
```

A slide is a container opening with `::: slide {…}` and closing with a line holding `:::`.
Everything in the document is inside a slide, except `::: styles` and `::: component` blocks,
comments, imports and component uses. Nested containers close with their own `:::`, so a slide
may hold `::: group`, `::: element` and `::: notes` blocks.

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `id` | identifier | required | the slide's name, used by `[[include: #id]]`, by the outline links and by `#slide=id` in the address bar |
| `title` | text | the first heading, else the id | the name shown in the outline and the breadcrumb |
| `width`, `height` | units | `layout.default-slide-size`, 16 × 9 | the canvas; one of them keeps the default proportions |
| `flow-top`, `flow-left` | units | `layout.margin`, 0.65 | where the flow starts: the `y` of the top of the first flowing block and the `x` of the flow's left edge, the distances from the top and left edges; nonnegative and less than the height and width |
| `start-here` | flag | false | playback opens at this slide's entry; at most one slide (or include) may say so; an export keeps it, and it overrides a `#slide=` link when the page loads |
| `only-this` | flag | false | render only the slides that say so (a partial render while editing); nothing of any other is drawn, but for a frame around each child of a slide that is, in the style of [debug](#debug) and like it never in an export; the starting slide must be among them |
| `transition` | `zoom`, `cut`, a name | unset | how the camera arrives at this slide; a name is a module of the deck's `transitions/` folder |
| `preview` | flag | false | show the content before the first visit instead of fading it in on entry |
| `debug` | flag | false | draw the slide for its design: a frame around its canvas and faint dots at its coordinates, never in an export; see [debug](#debug) |
| `letterbox` | `true`, `false` | the presenter's `letterbox` | while the camera rests on the slide, cover what lies around its frame in the color behind the slides |
| `class` (`.name`) | style names | | give the slide what the `slide` style may: `width`, `height`, `flow-top`, `flow-left`, `transition`, `preview`, `debug`; over the `slide` style and under the slide's own attributes, a size taken whole from the last that gives one; a style's other attributes, which elements take, are passed over |

Rules: a slide identifier is unique; every slide is included by at most one other; the slides
nothing includes are the **roots**, visited first to last with a cut between them, and a deck
with one root is a tree. `root` in the front matter names the root of a single tree and is an
error on a forest. Including a slide that is not defined makes a red placeholder.

The order of the slides in the file and the levels of their headings never make one slide the child of another: only includes do. Top-level slides lie side by side, so `transition=zoom` on one makes the camera glide to it from the one before; the move back out to a parent follows the parent's `transition`.

### [[include]]

```markdown
[[include: #child x=8 y=1.5 width=8 step=2 preview]]    a slide of the deck, by its #id, its top-left corner at (8,1.5)
[[include: #child, #tile, below=#intro color=GRAY]]      the same, its tile named #tile and framed in grey
[[include: Orbit at=center:(13,4.5) width=6]]            a class of the deck's classes module or slides/ folder, centered on (13,4.5)
```

An include places another slide as a child inside this one, as a viewport of the given width or
height in the parent's units, its top-left corner at `x`, `y` unless `anchor` names another point:
`at=center:(4,-1)` centers it there. Without any position, an include flows like a block, under
the block before it at the flow's left edge ([Flow](#flow)), or right of the include before it, as
below. With `x` alone, its top comes from the flow; with `y` alone, its left edge is the flow's. It takes the layout
attributes `x`, `y`, `width`, `height`, `angle`, `anchor`, `at`, `dx`, `dy`, `buff`, `class`
and the relative references, plus:

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `width`, `height` | units | width 6, or the parent's width minus the margins when smaller; in a row of tiles, a share of the flow's width ([Default widths](#default-widths)) | the child's size in the parent; one of them keeps the child's proportions; for a child whose viewport moves, the size of its first view, the tile showing all its views at that scale |
| `angle` | radians | 0 | rotation of the child's viewport |
| `step` | integer ≥ 1 | after the numbered steps, in source order | the step at which the child is visited; children without a step are visited after the last numbered one, in order |
| `start-here`, `only-this`, `transition`, `preview`, `debug` | as for slides | | the same flags, set from the parent's side |
| `force-return` | flag | unset | after the child's own program, zoom back to the parent before the next stop even when a sibling follows at once; includes only, never `::: slide`; `=false` changes nothing |
| `skip-return` | flag | unset | after the child's own program, go straight on to the next stop, never zooming back to the parent; not together with `force-return`; `=false` changes nothing |
| `verdict` | inline text | none | a line under the tile, `#child-verdict`, centered and wrapped at the tile's width, shown at the click after the visit; styled by the `verdict` style, which may place it elsewhere (includes only) |
| `href` | link | none | makes the tile a link, as on an element: `href=#slide=child` jumps to the child, a web address opens in a new tab |
| `color` | color | none | draws the tile's frame in this color, over what the child shows, so that a child with an opaque page keeps its frame; without it the frame is invisible |
| `stroke-width` | number ≥ 0 | 2 | the width of the frame `color` draws |

A tile is referenced by the id of the slide it shows. A second `#id`, written after the slide's as a
box's own name is written after its targets (`[[include: #child, #tile, …]]`), names the tile too:
`below=#tile`, `at=center:#tile.center`, `left-aligned=#tile` and an `[[animate]]` then mean the same
as with `#child`. The tile's name is unique among the slide's element ids and differs from the slides
it includes. A slide written in code has no id to reference its tile by: `[[include: Orbit, #orbit,
…]]` gives it a name, and `right-of=#orbit` then places against it. The
`include` style reaches every tile, so that `include: color=GRAY stroke-width=1` frames them all.

An include written after another include, with nothing that flows between them (directives,
arrows, lines, pictures, drawings, parts of blocks and anything placed by a point, by `at=` or
against another element do not count; a block without a position does), without a position of its own goes right of it, top-aligned, `buff` apart (`layout.gap` by
default), and as wide as it unless it gives a size; the tiles of a row without a size share the
flow's width, none wider than 6 ([Default widths](#default-widths)). A [`::: grid`](#grid) lays includes out in
rows and columns, each as wide as its column unless it gives a size, its verdict counted in its
cell. See [Rows and grids of tiles](slides.html#rows-and-grids-of-tiles).

A child may be included once in the whole deck. A `[[include: Name]]` with a class name, written
without `#`, takes the same attributes; the class comes from the module `classes` names in the front matter or
from `slides/Name.ts`, and a dotted name (`helpers.Orbit`) walks namespaces.

The red placeholder of an undefined slide is never a step. After its visit, a child stays in its tile as it was at its last step. A class named by an include must be constructible without arguments; each include makes its own instance.

### [[pdf]]

```markdown
[[pdf: assets/paper.pdf #pages at=center:(8,5.5) width=18]]
```

A PDF placed inside a slide: an include whose child is the document, a hidden slide of a page's
size that is never a stop, with the pages stacked in it, the first shown and every next one
appearing over the previous when it is visited. The file comes first, relative to the Markdown
and then searched in the `paths` folders; `#id` is required and must not name a slide of the
document; the other attributes are those of an include, except `preview`: the first page shows
from the start anyway. The camera zooms into the first page, cuts from each page to the next, and
zooms back out after the last, the slide then showing the last page; `transition=cut` on the PDF
puts the camera on its first page at once instead, and with `presenter.transition` set to `cut`,
`transition=zoom` brings the zoom back for that PDF. The outline lists the
pages, by the document's bookmarks when it has them. The exports copy or embed the file.

- Without `width` or `height`, a PDF is as wide as the flow, the PDFs of a row sharing it, and
  made smaller when needed to end a margin above the slide's bottom edge
  ([Default widths](#default-widths)).
- A link names it by its ID, as it names a slide: `href=#slide=pages` goes to its first page.
- Only the pages in sight are drawn: the top page of each document, and the page under it and
  the next two, which the click back and the next clicks show at once. A document of hundreds of
  pages costs no more than one of three.

### Flags of slides and children

`start-here`, `only-this`, `skip-return`, `force-return`, `preview`, `debug` and `focus-only`
may be written bare: `only-this` means `only-this=true`. `skip-return` and `force-return` override
the default way back from a child (back to the parent before a step of its own and after the last
child, straight on from child to child otherwise); they go on the include that places
the child, since the parent is the one left, and `::: slide` refuses them. Written bare, as they are meant to be, they force their choice; `=false` changes nothing and
leaves the default: `skip-return=false` does not make the camera zoom back, nor does
`force-return=false` keep it in the child.
The two cannot both be given; `return-to-parent` is the former name of `force-return`. At most one slide of the deck may say `start-here`, whether on the slide itself, on the
include that places it, or on a code-authored child.

### debug

`debug` on a slide or an include draws that slide for its design: a **frame** around its
canvas, in `presenter.slide-border-color` and `slide-border-width`, seen while the camera is on the slide
or on its parent; and faint **dots** at its coordinates, under its content, seen while the camera is
on it. Both fade as the camera moves away, so only one slide's dots, its frame and its children's
frames are seen at a time. A dot stands at each pair of whole coordinates, counted from the slide's top-left corner (from its center in a slide written in code);
the dots on the axes are larger, and those at multiples of five largest. A canvas more than 64
units wide has one dot every 2, 5, 10, … units. The dots take the deck's text color.

The style of the `slide` role turns it on for every slide, child slides included, with no mark on any
of them, and `debug=false` leaves one out:

```markdown
::: styles
slide: debug
:::
```

The same line in the front matter (`styles: { slide: debug }`), or in a file the deck
[extends](#extends), serves one deck or all those of a course. Exports never draw any of it, nor do
printouts and videos, so a deck can be handed out with its `debug` in place; a talk presented
from the preview or the desktop app shows it. The pages of a PDF and the placeholders of undefined
slides have none of their own.

### ::: styles

```markdown
::: styles
callout: color=ORANGE font-size=30
heading: color=BLUE_E
:::
```

A style block sits at the top level, before or between slides, one `name: attributes` line per
style. Names are identifiers; the attributes are any the styled construct takes, except `id`;
a class (`.name`) among them makes the style build on that one. The same names may be defined under `styles` in the front matter, as attribute
strings or maps; the `::: styles` definition wins. How styles are applied is under
[Style roles and classes](#style-roles-and-classes).

### ::: component and its uses

````markdown
::: component card {note="A note"}
::: slide {#{{id}} width=20}
## {{title}}
[{{note}}]{#{{id}}-note x=10 y=7.625}
:::
:::

[[card: id=one title="First"]]

::: component theorem {kind=Theorem title=""}
**{{kind}}** {{title}}

{{content}}
:::

::: theorem {#fermat title="(Fermat)" x=1 y=2 step=1}
No three positive integers satisfy $a^n + b^n = c^n$ for $n > 2$.
:::
````

A component is markup written once and used wherever `[[name: key=value …]]` stands on a line
of its own, or a `::: name {…}` container: its body, its placeholders filled, takes the use's place
before anything is parsed. It is defined in a `::: component name {key=default …}` block anywhere
(in the document or an imported file), whose lines run to the `:::` that closes it, nested
containers included, or in `components/name.zd`, which holds such a block (with comments around it,
if any) or the body alone.

- **Parameters** are the keys of its definition, with their defaults, and its body's
  placeholders. `{{key}}` takes the use's value, else the default; a key with neither is an error
  naming the component.
- **Content and slots.** Used as a container, what the use holds fills `{{content}}`, and its
  `::: slot name … :::` blocks fill `{{name}}`. A directive's use gives `content="…"`.
- **The instance.** The use's other attributes (`#id`, classes, placement, steps) go on the body's
  element when it holds one, merged over its own; a body of several elements is held in a group
  that takes them, its ids its own: `#head` in the body is `#fermat.head` on the slide, so two
  uses never collide (an instance without `#id` is `name-N`).
- A component's name is no directive's or container's of the dialect; one of the deck's own
  directives with its name is hidden by it. Components may use imports and other components,
  eight levels deep; one that uses itself is an error. Errors inside an expansion name the block
  and its line.

### ::: notes

```markdown
::: notes
The presenter's notes for the slide, in Markdown.
:::

::: notes {step=2}
Notes for step 2 only.
:::
```

Notes blocks inside a slide hold the presenter's notes. They are never laid out: they go to
the [companion tablet](manual-player.html#a-tablet-as-a-drawing-pad), under the picture, the slide's
notes first and the current step's after them. `step=N` is the only attribute. `zoomdown build
--without-notes` leaves them out of an export.

Formulas in notes are shown as written, not typeset.

### [[import]]

```markdown
[[import: parts/footer.zd]]
```

An import, on a line of its own, splices another markup file in before parsing (`.zd`, or
any other extension, `.md` included): between slides it
adds slides and style blocks, inside a slide it adds elements and directives. The path is
relative to the importing file, then searched in the `paths` folders; it may be quoted. Imports
nest eight levels deep and may not form a cycle. Errors in an imported file name the file and
its line. The path of the import itself is relative to the file that has the import line, but the
pictures, videos and other files named inside an imported file are relative to the main deck, the
`.zd` file that was opened, as if the imported lines were written there. The settings files
named by `extends` are again relative to the file that names them ([The front matter](#the-front-matter)).
In this folder:

```text
course/
├── course.yaml           settings shared by the lectures
├── figures/tree.png
└── week-1/
    ├── slides.zd         extends: ../course.yaml, and [[import: parts/intro.zd]]
    └── parts/intro.zd    ![A tree](../figures/tree.png)
```

the image line in `parts/intro.zd` is read as if it stood in `week-1/slides.zd`, so it names
`course/figures/tree.png`; written as in `parts/`, `../../figures/tree.png` would leave the
`course` folder.

An import line inside a fenced code block is left alone.

### Comments

`<!-- … -->` is discarded wherever it stands, over several lines too; the lines it covered keep
their numbers for error messages and editor jumps.

## Content blocks

A slide's body is CommonMark with the additions below. Blank lines separate blocks; a line
starting with `:::`, `[[` or `$$` ends the block before it. Each block is one element.

### Paragraphs and headings

A paragraph is a text element; `# Heading` to `###### Heading` are text elements of levels
one to six, in `layout.heading-size` shrinking per level. The attributes of a block go in
braces at the end of its last line, either after the text or around it as `[text]{…}`, which
keeps the braces off the text when the paragraph ends in a bracket:

```markdown
A caption under the figure. {#cap below=#figure font-size=20 color=GRAY}
[Shown on the second click]{#later step=2}
## A heading placed by hand {x=1 y=0.5}
```

Text elements take the common attributes:

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `id` | identifier | `element-N` | the name other constructs refer to |
| `x`, `y` | units | flow | the position of the anchor; see [Positioning](#positioning) |
| `width` | units | the width available in the flow | the wrapping width |
| `height` | units | | scale the laid-out block to this height |
| `anchor` | `center`, `top`, `bottom`, `left`, `right`, `top-left`, `top-right`, `bottom-left`, `bottom-right`, `left-baseline`, `baseline`, `right-baseline` | `layout.text-anchor`, top-left | the point of the block that `x`, `y`, `at` and the alignments place |
| `at`, `dx`, `dy`, `buff`, `below`, `above`, `left-of`, `right-of`, `above-left-of`, `above-right-of`, `below-left-of`, `below-right-of`, `left-aligned`, `right-aligned`, `top-aligned`, `bottom-aligned`, `baseline-aligned` | | | relative placement, see [Positioning](#positioning) |
| `angle` | radians | 0 | turn the placed block counterclockwise about its anchor; see [Turning](#turning) |
| `color` | color | `layout.color` | the text color; inline spans may override parts |
| `font` | family | `layout.font` | the typeface (text only; code and formulas have their own) |
| `font-size` | points | by level | the size |
| `line-height` | ems | `layout.line-height`, else the font's own | the distance between the baselines of two lines; see [Line height](#line-height) |
| `text-align` | `left`, `center`, `right` | `left` | how the lines of a text stand against its widest one: from its left end, centered, or flush with its right end |
| `opacity` | 0 to 1 | 1 | uniform opacity |
| `step`, `hide`, `enter`, `exit`, `run-time`, `lag` | | | visibility and its timing, see [Steps and motion](#steps-and-motion) |
| `focus-only` | flag | false | a decoration shown only while the slide is focused |
| `class` | names | | style classes, the same as `.name` tokens |
| `href` | link | | makes the block a link |
| `hover` | `#id` or text | | opens a popup while the pointer rests on the block; see [Popups](#popups) |

A text placed by a point stands by its top-left corner unless `anchor` (or `layout.text-anchor`
for the whole deck) names another point. Here each line is placed at a red dot: the first by its
top-left corner, so it hangs below its dot, the second by its left baseline, so it sits on its dot
as on a ruled line.

```zoomdown
::: slide {#anchors}
[[dot: #p at=center:(3,3) color=RED]]
[[dot: #q at=center:(3,6) color=RED]]

Top-left at (3, 3) {x=3 y=3}

Left baseline at (3, 6) {x=3 y=6 anchor=left-baseline}
:::
```

### Inline markup

Inside a paragraph, a heading, a list item, a table cell or the `label` of a connection, brace
or icon:

| Markup | Meaning |
| --- | --- |
| `**bold**`, `*italic*` | emphasis, nested as in CommonMark |
| `` `code` `` | inline code, in the code face |
| `$x^2$` | an inline formula, rendered by MathJax with the deck's `macros`; a dollar needs a backslash to stay literal; space it starts or ends with (`$\qquad x$`, `$m \in {}$`) keeps its width, and a character MathJax's fonts lack (`$☞$`) is drawn in the prose face |
| `[text](https://…)` | a link; targets as under [Links](#links) |
| `[text]{color=RED}` | a colored span; an inline span takes `color`, `underline` and `hover` only |
| `[text]{underline=true}` | underlined text that is no link |
| `[text]{hover=#id}`, `[text]{hover="…"}` | words that open a popup while the pointer rests on them; see [Popups](#popups) |
| `~~text~~` | text struck through the middle of its lowercase letters |
| `H~2~O`, `x^2^` | a subscript and a superscript of text, as in Pandoc: 0.7 as large, lowered 0.15 em or raised 0.363 em, as LaTeX's `\textsubscript` and `\textsuperscript`; it holds no space but an escaped one (`T~max\ load~`, a no-break space) and no formula, code or bracket, takes emphasis inside (`y~*i*~`) and the style around it (`**x^2^**`); `\~` and `\^` are literal |
| `&nbsp;`, `&ensp;`, `&emsp;`, `&thinsp;` | a space that keeps its width: no-break, half an em, an em, thin; Markdown collapses runs of plain spaces, and a no-break space never breaks a line; at the start of a line, a paragraph or a list item, such spaces (as entities or characters) and a formula of space alone indent it: `$\phantom{X}$` as wide as `$X$`, `$\quad$` and `$\hspace{…}$` as wide as they are typeset; a paragraph, a list item or a cell of them alone is a blank line, as tall as a line of its text (an empty cell of a grid: `&nbsp;`) |
| `\\` | a hard line break; the spaces that start the next source line indent it, each a plain space of the font and a tab to the next multiple of four (not in a block with `&&` columns; in a list item, counted from the item's text), and the lines it wraps to keep the indent; a lone newline inside a paragraph is a space |
| `&&` | a column separator: in a block of two lines or more that contains one (in a single line it is two ampersands), every source line is a row and the cells align in columns across the rows, each as wide as its widest cell, an em apart ([Columns](text.html#line-up-text-in-columns)); the texts of a [`::: align`](#align) block share their columns, those of one line too; `\&&` is a literal |

A `[text]{…}` inside text is an inline span and takes `color`, `underline` and `hover` only; a paragraph
that is one span and nothing else, `[Caption]{#c x=2}`, is that paragraph with those attributes; a
block's attributes otherwise go at its end, after its text. A strike or an underline covers the
spaces between its words, not inline formulas. Raw HTML is not interpreted; its entities are.

Two spaces at the end of a line, or a backslash right before its end, also break the line; an indent leaves at least a quarter of the width for the text. Emphasis and formulas inside a colored span take its color.

In a block of `&&` columns, a row with fewer cells leaves the rest empty; an empty cell (a line starting with `&&`, or two `&&` in a row) skips a column; a row without `&&` is one cell of the first column and counts toward its width; cells do not wrap, so a block too wide shrinks as a whole; `\\` also ends a row.

### Line height

The interline, the distance between the baselines of two lines of a paragraph, is the font's
reach above and below the baseline plus `layout.line-gap` (0.12). `layout.line-height` sets it
instead in ems of the text's size, as CSS's `line-height`, and `line-height=` sets it for one
text, heading or list item (or a group's text). A font with a tall natural interline, such as EB
Garamond's 1.37 em, can so match a design set at 1.1 to 1.2 em. A line then reaches above and
below its baseline its share of the interline, half the difference each way, so paragraphs stay
`layout.paragraph-spacing` interlines apart and text placed by its lines stays evenly spaced.
Listings keep their own spacing.

### Lists

```markdown
- A bullet item
  - nested, indented by two spaces
1. A numbered item {#first step=1}
2. The next one {step=2}
```

Bullet (`-`, `*`, `+`) and numbered (`1.`, `1)`) lists nest by indentation. Every item is a text
element of its own, with the attributes written at the end of its line, so items appear one
click at a time. Bullets cycle through •, – and ◦ by depth; numbers keep the delimiter written.
Each level indents by `layout.list-indent` (0.6) and wraps within what remains of the width. A
blank line between items keeps the list together. A block indented under an item after a blank
line continues it: a paragraph, display math (`$$…$$`), a listing, an image or a table starts
where the item's text starts, past the bullet or number, as an element of its own.

A numbered item shows the number written before it: lists are never renumbered.

### ::: align

```markdown
::: align {gap=0.4 step=+}
**selected** && = && an edge of the spanning tree
{color=GREEN}
**rejected** && = && an edge that would close a cycle {color=RED}

Anything may stand between two rows.

**undecided** && = && any other edge
:::
```

The texts with `&&` in the block, its **rows**, share their columns: a column is as wide as its
widest cell in any row. Each is an element of the slide of its own, as anything else in the block
is, and a text of one line has columns too. A line that ends with `{…}` ends its row: the next line
starts another, one line below; rows separated by a blank line are paragraphs. At least one row is
required. A list item's columns count from its text, and a group's content is not the block's.
A row whose first cell is empty starts with its `&&`, indented or not. In a `::: stack` or a
`::: grid` the block is one member, its rows laid out as in the flow.

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `gap` | units, nonnegative | an em of the largest row | the space between two columns |
| `step`, `hide` | as for elements | | for each row that writes none (`+` counts for each) |
| `buff` | units | the flow's | the space before each row after the first, unless it writes its own |
| `color`, `font-size`, `font`, `line-height`, `opacity`, `width`, `href`, `hover`, `enter`, `exit`, `run-time`, `lag` | as for text | | for each row that writes none |
| `x`, `y`, `at`, `dx`, `dy`, `anchor`, the relative references | as for elements | | the first row's, under which the others flow; an `x` alone is every row's. A reference or `at=` places the block as a whole, its rows together (`above-right-of=#BOTTOMLEFT` puts its last row above the bottom margin), as it places a block of one text |
| `id` | an identifier | | names the rows together: an element placed against it stands against all of them (`below=#rows`), a box or an arrow reaches all of them, and `[[show]]` and `[[hide]]` of it show or hide each row; its rows move one by one |
| `class` | names | | fills in what the block does not write, of the above |

Rows too wide for the flow shrink all alike, so that they stay aligned. A row with a `width` of its
own (or of the block's) wraps its last column within that width instead, its lines under that
column's start, at the text's size.

### ::: element

```markdown
::: element {#sales at=center:(13,2.9) rules=rows}
| Region | 2023 |
| --- | --- |
| North | 3.2 |
:::
```

A wrapper for a table, which cannot end in `{…}`, giving it attributes. Anything else takes its
attributes itself: a formula after its closing `$$`, a listing on its opening fence, a paragraph or
a heading at its end, an image after it. The table's own attributes, if any, merge with the
wrapper's, which win.

### Display math

```markdown
$$ e^{i\pi} + 1 = 0 $$ {#euler x=6 y=3.5}

$$
\int_0^1 f(x)\,dx
$$ {step=2}
```

`$$` on one line or around several lines is a math element; its attributes follow the closing `$$`,
on its line. It stands at the left edge of the flow, like other
blocks. It must not be empty. It takes the text attributes except `font`. Its color is `color=`
or the text color; `\color` and similar commands inside the formula are honored. The macros of
the front matter apply.

Formulas are typeset by MathJax with its `ams`, `newcommand` and `configmacros` packages; `\textcolor` and `\color` take the `dvipsnames` names, CSS names and the deck's colors, as do `\colorbox{color}{text}` and `\fcolorbox{frame}{background}{text}`, whose argument is set as text, as in LaTeX; `\boldsymbol` and `\bm` give bold italic unless the deck defines them; a `\newcommand` inside a formula holds in that formula only; a macro's argument is a `{group}`, a command or a single character.

### Images and video

```markdown
![alt text](figures/plot.png){#plot at=center:(12,4.5) width=6}
![a clip](assets/clip.mp4){#clip width=8 play=loop muted=true}
```

A paragraph holding only an image is an image element. The path is relative to the deck's `.zd`
file, also in a file it imports ([[[import]]](#import)), then searched in the `paths` folders; a URL is taken as it is. PNG, JPEG, GIF, WebP,
APNG and SVG are images; an SVG keeps its own colors, `currentColor` becoming the text color.
A file ending in `.mp4`, `.m4v`, `.webm`, `.ogv`, `.ogg` or `.mov` is a video. The extension
names the container; the browser must also decode the codec inside, and H.264 with AAC in an MP4
is the safe choice. Images take the
common attributes except `font`, plus:

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `width` | units | the available width | the displayed width; `height` instead scales to a height, both distort nothing (the first given wins) |
| `play` | `once`, `loop` | | play a video, an animated GIF, APNG or WebP, or a multi-page TIFF when the element appears: once, or in a loop until the next click |
| `muted` | `true`, `false` | `true` | videos only: silence the sound |

Without `play=`, a video shows its poster frame and an animated image its first frame.
`play=` on a still image is an error.

Text (`<text>`) inside an SVG is not drawn. An SVG is placed and measured by its frame, its `viewBox` (else its `width` and `height`), and what it draws beyond the frame is cut away. Its clip paths and masks are applied when it loads, holes included (`clip-rule`, `fill-rule`), except those in `objectBoundingBox` units, whose content is drawn in full with a warning. Dashes (`stroke-dasharray`), pattern fills and the pictures it places (`<image>`) are drawn; a line's `butt` end, the default, stops where the line ends, its corners rounded. A hidden animated image shown again restarts; pictures appearing at one step play together, those played once before loops. Going back jumps over a video. A video the browser cannot play stays blank and is named in the console.

### Code listings

````markdown
```python {#listing x=1 y=1.5 font-size=18 width=9}
def f(x):
    return x * x
```
````

A fenced block (three or more backticks or tildes, closed by at least as many) is a verbatim
listing with syntax colors. The info string is the language name, then optional attributes;
the attribute `lang` inside the braces is accepted when no name precedes them. Listings take the common
attributes except `font` (the family is `layout.code-font`), at `layout.code-size` by default;
lines never wrap, `width` scales the block down to fit, and each tab becomes four spaces. The languages built in are `python`
(`py`), the C-like family (`javascript`, `typescript`, `js`, `ts`, `jsx`, `tsx`, `java`, `c`,
`cpp`, `c++`, `cs`, `rust`, `go`, `kotlin`, `swift`, `scala`, `dart`, `php`), `bash` (`sh`,
`zsh`, `shell`, `console`, `fish`), `json` (`json5`, `jsonc`), `latex` (`tex`), `html`
(`xml`, `svg`, `xhtml`), `markdown` (`md`, `slides`, `zs`, this dialect) and plain `text`; any
other name is looked for as `languages/<name>.json` and shown plain when absent. Token colors
follow the text color, or `layout.code-theme`. A language profile with `"math": true`, or
`math=true` on a fence, typesets the listing's `$…$` as formulas on its lines and its `~…~`, `^…^`
as subscripts and superscripts, as in text (`\$`, `\~` and `\^` are those characters, and
`math=false` keeps them all code); see [Formulas in pseudocode](code.html#formulas-in-pseudocode).
A fence named `chart` is a chart, not a listing;
`zoomdown` fences exist only in this documentation.

A formula in a listing takes the color of the code it starts in (the comment color in a comment) and the deck's macros; an unclosed `$` on its line is an error; the lines keep one spacing, the font's or the tallest formula's. A character the code font lacks is drawn in another face.

### Tables

```markdown
::: element {#t at=center:(8,4.5) rules=rows stripe-opacity=0.08 header=true}
| Left | Center | Right |
| :-- | :-: | --: |
| a | b | c |
:::
```

A pipe table with a delimiter row is a table element. The delimiter row sets the alignment of
each column (`:--` left, `:-:` center, `--:` right). Cells hold inline markup. Every row is at
least as tall as the letters of the table's font, a capital or an ascender above the baseline and
a descender below, as TeX's strut makes them, so that rows of plain text in one size are equal,
empty ones included; a formula reaching beyond the letters makes its row taller. The vertical
padding comes on top. A column takes its widest cell, at least a line height, unless `col-width`
fixes it. Braces at the end of a cell, not right after a `]`, are the cell's own: `fill-color`
and `fill-opacity` (1 by default) shade it over the table's and the row's backgrounds, and `color`
colors its text (`| 2201 {fill-color=pale} |`). Tables take the common attributes except
`height` and `font`, the hand-drawn attributes, and:

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `header` | `true`, `false` | true | whether the first row is a header |
| `padding` | units, one or two | 0.15 | space between a cell's text and its rules on all four sides; two values give the vertical then the horizontal space, as in CSS: `padding="0.02 0.07"` |
| `padding-x`, `padding-y` | units | `padding` | the space beside a cell's text, and above and below it |
| `header-font-size` | points | the column's size | the size of the header row's text |
| `col-font-size` | points, one or one per column, `auto` | `font-size` | the size of the body cells' text, one for every column or a list with one per column, where `auto` keeps `font-size`: `col-font-size="18 14 14"` |
| `col-width` | units, one or one per column, `auto` | the natural widths | a fixed width for every column, rules to rules, or a list with one per column where `auto` keeps a natural one; a cell wraps to its column, a line height wide at the narrowest, and a column too narrow for that and its padding widens |
| `rules` | `all`, `rows`, `cols`, `outer`, `none` | `all` | which rules are drawn |
| `valign` | `baseline`, `center`, `top`, `bottom` | `baseline` | how the cells of a row line up: on their first baseline, so that text, formulas and descenders share a line, or by the middle, top or bottom of their box |
| `border-color` | color | the text color | color of every rule |
| `stroke-width` | engine units | 1.5 | width of every rule |
| `row-rule-color`, `row-rule-width` | color, engine units | `border-color`, `stroke-width` | the horizontal rules, between rows and at the top and bottom; width 0 leaves them out |
| `col-rule-color`, `col-rule-width` | color, engine units | `border-color`, `stroke-width` | the vertical rules, between columns and at the sides; width 0 leaves them out |
| `header-col-rules` | `true`, `false` | false | whether the vertical rules, the sides of the frame included, cross the header row; they start under it otherwise |
| `header-col-rule-color`, `header-col-rule-width` | color, engine units | `col-rule-color`, `col-rule-width` | the vertical rules in the header row, the sides included, when they cross it; width 0 leaves them out |
| `fill-color`, `fill-opacity` | color, 0 to 1 | none | background of the whole table |
| `header-color`, `header-opacity` | color, 0 to 1 | the rule color at 0.12 | background of the header row |
| `stripe-opacity` | 0 to 1 | 0 | background of every second body row, in the rule color |
| `width` | units | the available width | the width the table must fit in; columns shrink and wrap beyond it |

Where row and column rules cross, the row rules lie on top.

### Charts

````markdown
```chart {#visits at=center:(12,4.5) width=7 height=3.5 type=line colors="RED_E TEAL_E" values=true}
Month, Visits, Signups
Jan, 12, 3
Feb, 18, 5
```
````

A fence named `chart` holds the data, its info string the options. Each line is a row, its
cells separated by commas, semicolons or tabs; lines starting with `#` are comments. The first
row names the series (its first cell is ignored) unless its cells after the first are plain
numbers; numbers of four digits between 1900 and 2100 count as names, as years, so a first row
`Year, 2023, 2024` names two series. `header=` settles it either way. Each later row is a category
followed by one value per series. Here every value is a number that looks like a year, so
`header=false` keeps the first row as data:

````markdown
```chart {#sold header=false}
Spring, 1950
Summer, 2040
```
````

Charts take the common attributes, the hand-drawn attributes, and:

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `type` | `bar`, `line`, `pie`, a name | `bar` | the kind; a name is a module of the deck's `charts/` folder |
| `src` | path | | a CSV, TSV or JSON file with the rows instead of the fence's own, which is then empty; JSON is `{ "categories", "series": [{ "name", "values" }] }`, `{ "labels", "datasets": [{ "label", "data" }] }` or an array of rows |
| `header` | `true`, `false` | detected | whether the first row names the series |
| `width`, `height` | units | 6, 3.5 | the plot area (bars, lines) or the box a pie fits in; labels and the legend add to it |
| `colors` | colors, space- or comma-separated | a built-in palette | series or slice colors |
| `color` | color | the text color | axes, ticks and labels |
| `axis-color` | color | `color` | axes and gridlines |
| `border-color` | color | each series' own | outline of bars and slices |
| `stroke-width` | engine units | 2 | lines and outlines |
| `fill-opacity` | 0 to 1 | 0.85 | bar and slice fills |
| `grid` | `true`, `false` | true for bars and lines | horizontal gridlines at the ticks |
| `legend` | `true`, `false` | true with several series | a legend above the plot |
| `values` | `true`, `false` | false (pies always) | value labels on bars and points, percentages on slices |
| `min`, `max` | numbers | from the data, zero included | fixed bounds of the value axis; `max` must exceed `min` |
| `scale` | `linear`, `log` | `linear` | the value axis: logarithmic, with its ticks at the powers of ten, needs values (and `min`, `max`) above zero; bars then stand on its foot |
| `x-title`, `y-title` | text | none | titles of the axes: under the category labels, and left of the value labels, turned to read upward; written as prose is, with math (`x-title="$n$ agents"`) and emphasis |

A chart needs rows, from the fence or from `src=`, not both. Negative values extend below the
baseline. An empty cell or a short row is an error (`value N is not a number`). Quotes are not
understood: each line is split at tabs if it has one, else at semicolons, else at commas, so a
label holding a comma needs semicolons or tabs. A JSON array of rows is read the same way; use
`{ "categories", "series" }` for such labels.

## Diagram directives

Directives are `[[kind: …]]` on a line of their own. Those below draw; the directives of
[Steps and motion](#steps-and-motion) change what is shown.

### Shapes

```markdown
[[rectangle: #frame at=center:(8,4.5) width=6 height=3 corner-radius=0.3 fill-color=BLUE_E fill-opacity=0.2]]
[[circle: #c at=center:(4,3.5) radius=1.2 color=TEAL_E]]
[[dot: #p at=center:(10,2.5)]]
[[ellipse: #e at=center:(12,4.5) width=3 height=1.5]]
[[polygon: #tri points="(8,2.5) (6,5.5) (10,5.5)" sketch=true]]
[[polyline: #path points="(2,4.5) (5,2.5) (8,4.5)" stroke-width=3]]
[[arc: #a x=8 y=6.5 radius=2 start-angle=3.14 angle=-3.14]]
```

A shape needs an `#id` only to be referred to, as any element. Shapes take the common attributes except
`width` and `height` (which some of them redefine), the hand-drawn attributes, `tremble`, the
labels below, and:

| Shape | Required | Own attributes |
| --- | --- | --- |
| `rectangle` | `width`, `height` | `corner-radius` (0; at most half the smaller side), `fill-color`, `fill-opacity` |
| `circle` | `radius` | `fill-color`, `fill-opacity` |
| `dot` | | `radius` (0.08), `fill-color`, `fill-opacity` (1: a dot is filled) |
| `ellipse` | `width`, `height` | `fill-color`, `fill-opacity` |
| `polygon` | `points`, at least three `(x,y)` | `fill-color`, `fill-opacity`; the points are absolute coordinates |
| `polyline` | `points`, at least two `(x,y)`, consecutive ones distinct | no fill; the points are absolute coordinates |
| `arc` | `radius`, `angle` (nonzero) | `start-angle` (0), `fill-color`, `fill-opacity`; its circle is centered on `x`, `y` (its anchor `center`, which `at=` uses too; the other anchors are on the arc's box), counter-clockwise for a positive angle; its `angle` is the sweep, in radians (3.14 a half circle), not a turn, and `start-angle` is in radians too |

Common to all: `color` (the stroke, `layout.color` by default), `stroke-width` (2, in engine
units: one hundredth of a logical unit), `fill-color` (the stroke color by default),
`fill-opacity` (0 unless noted), `opacity`, and but for a dot `dashed`, `dotted`, `dash-length` and
`dash-gap`, which break the outline as they break a connection's stroke (the fill stays whole). A shape with
neither stroke nor fill still counts in its group's box. `x`, `y` place the top-left corner of the shape's box, as for
any element (an arc's are the center of its circle), or the point `anchor` names; `at=center:(x,y)`
places it by its center;
polygons, polylines and arcs stay at their own coordinates unless positioned.

A shape's `label` is written in its middle (`label-side=center`) or beside it (`above`, `below`,
`left`, `right`), and its `sublabel` beside it (`below` by default, or any of the five sides),
each its box `label-buff` or `sublabel-buff` (0.1) away and centered on the shape along that
side, as `at=top:#shape.bottom` places a text. The label is `font-size` (`layout.font-size`) and
the sublabel `sublabel-font-size` (the label's size), both in `font`, in the shape's `color`
unless `label-color` or `sublabel-color` say otherwise; both may hold emphasis, links and
formulas. `x`, `y`, the anchors and `at=` place the shape itself; relative placement
(`right-of=`, `below=`, …), the flow and layouts use the box of the shape with its labels. Arrows
and lines reach the shape; braces and boxes enclose it with its labels; a blob flows around the
shape and each label separately. The labels move, fade and turn with it. The `sublabel_…` attributes need a
`sublabel`, unless a style sets them.

Every shape but a polyline takes `fill-gradient`, a linear gradient through two colors or more,
evenly spaced from the first to the last in `gradient-direction`: `right` (the default), `left`,
`up` or `down`. Its colors may be translucent, `#RRGGBBAA`, `#RGBA` or `rgba(r,g,b,a)` without
spaces, and `fill-opacity` (1 with a gradient) scales them all; the fill color is then unused. A
hand-drawn shape takes no gradient.

```markdown
[[rectangle: #fade at=center:(8,6.5) width=8 height=2 stroke-width=0 fill-gradient="#ffffff00 #ffffff" gradient-direction=down]]
```

### [[arrow]] and [[line]]

```markdown
[[arrow: #alice -> #api, #req, label="HTTPS", color=GRAY]]
[[line: (2,4.5) -> (14,4.5), #axis, stroke-width=1]]
```

A connection runs between two endpoints, each an element `#id`, met where the straight line
crosses its border (the outline of a circle, a dot or an ellipse, the bounding box of anything
else), an element at one of its anchors `#id.anchor` (the anchors of [`at=`](#at), such as
`#a.top-right`), or a point `(x,y)`; a line ends right there, an arrow a little short of it, and
`buff`, `buff-start` and `buff-end` set that space. The
endpoints come first, then `#id` and the attributes, comma-separated (the `#id` may also come
before the endpoints: `[[line: #l (1,1) -> (1,4)]]`); `<->` between them draws an
arrow with a tip at each end. Connections are laid out after the elements they join and cannot
be the reference of a position or the target of another connection, box or blob; a brace may run along one.

A connection is straight unless it takes one of `bend`, `loop`, `wavy` and `via`. A curve stops
at each element's border along its own way, and an arrow's tip points along its last stretch;
labels, `label-pos`, `slanted`, dashes, hand-drawn strokes and `halo-bridge` follow the curve.

```markdown
[[arrow: #p -> #q, bend=20, tip=open]]
[[arrow: #q -> #q, loop=above, dashed=true]]
[[arrow: #p -> #r, wavy=2.5, amplitude=0.3]]
[[arrow: #p -> #s, via="+(0.4,0.3) +(0.1,0.9) +(0.8,1.1)"]]
```

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `id` | identifier | `element-N` | |
| `from`, `to` | `#id`, `#id.anchor`, `(x,y)` | required, written before the attributes | the endpoints |
| `buff` | units, nonnegative | 0.08 on an arrow, 0 on a line | the space left at both ends, between the connection and what it joins (an element's border, an anchor or a point), measured along its path; on an arrow by default at most a third of its length |
| `buff-start`, `buff-end` | units | `buff` | the space at one end only, as TikZ's `shorten <` and `shorten >` |
| `offset` | units | 0 | shifts a straight arrow or line sideways, to the left of its way (negative: to the right), its ends still on the outlines it joins; not with `bend`, `loop` or `via` |
| `dx`, `dy` | units | 0 | move the whole arrow or line right and down, as they move any element, its ends with it |
| `label` | inline markup | | text at the middle of the connection |
| `label-width` | units | the connection's length, 4 at least | the width the label wraps at |
| `label-side` | `above`, `below`, `on` | `above` | the side of the edge the label sits on, in the label's own frame along the edge: it reads from left to right (bottom to top on a vertical edge), and `above` is the side its letters stand on, so the left of a vertical edge; `on` centers it on the line, which it breaks (a patch of the slide's background, `label-buff` wider than its lines, lies under it), turned with the line when `slanted` |
| `slanted` | `true`, `false` | `false` | turn the label along the edge; otherwise it stays upright, beside the middle of the edge and clear of the line |
| `font`, `font-size` | | the text face, `layout.font-size` | the label's face and size |
| `color` | color | the text color | stroke and label |
| `label-color` | color | `color` | the label alone, in a color other than the stroke's |
| `label-pos` | 0 to 1 | 0.5 | where along the edge the label sits, from its start (0) to its end (1), as `pos` in TikZ |
| `label-buff` | units | 0.1 | the distance between the edge and the label's lines; labels are measured by their font, so labels with and without descenders share a baseline |
| `stroke-width` | engine units | 4 on an arrow, 2 on a line | |
| `dashed` | `true`, `false` | `false` | draw the line, or the arrow's shaft, in dashes that begin and end it; they grow longer with `stroke-width`, the tip stays solid, and a hand-drawn connection gets hand-drawn dashes |
| `dotted` | `true`, `false` | `false` | draw it in round dots as wide as the stroke; not with `dashed` |
| `dash-length`, `dash-gap` | units, positive | from `stroke-width` | the length of the dashes (or dots) and of the gaps between them, stretched a little so that the stroke begins and ends with one |
| `halo-bridge` | `true`, `false`, a color | `false` | pass over the arrows and lines written before it that it crosses, as elements draw in source order: each is broken beside it by a patch in the deck's background (`true`) or in the color named; paths that join the same element, end close together (`layout.halo-bridge-tolerance`), meet in a T or cross at a narrow angle are left alone. Crossings so near an end that the gap would reach it are left alone. A hand-drawn path is bridged where its strokes cross, an arrow along its shaft and never its tip, and a bridge shows, hides and fades with its path |
| `halo-width` | engine units | `stroke-width` + 12 | the width of the halo around the line, the gap it leaves in the paths it crosses; requires `halo-bridge` |
| `tip` | `triangle`, `open`, `none` | `triangle` | an arrow's tip: a filled triangle over the end of the shaft; two strokes in the arrow's color and width meeting at its point, which the shaft reaches; or none. Arrows only |
| `tip-start` | `triangle`, `open`, `none` | `none`; `tip` with `<->` | a tip at the start too, pointing back: an arrow both ways, written `[[arrow: #a <-> #b]]` (a graph's edge `a <-> b`). Arrows only |
| `tip-length`, `tip-width` | units, positive | for the stroke width, at most a quarter of the arrow | the tip's length along the arrow, and how far it spreads on each side of the line (half its width); a size given is kept however short the arrow, the other following in the tip's proportions (a third for a triangle, 0.7 for an open tip). Arrows only |
| `bend` | degrees (unlike `angle` and `start-angle`, in radians) | | an arc leaving at that angle to the line between the ends and arriving at the mirrored one, as TikZ's `bend left` (negative bends right) |
| `loop` | `above`, `below`, `left`, `right`, degrees | | a loop from an element back to itself (`from` and `to` the same element), on the side named or toward that angle (0 right, 90 above), leaving 35 degrees to one side of its direction and returning 35 degrees to the other |
| `looseness` | positive number | 1 | how far a bend or a loop reaches; requires `bend` or `loop` |
| `wavy` | positive number of waves | | a regular wave along the straight line, growing from it over the first quarter wave and settling back over the last; a wavy arrow keeps the ends of the straight one, and its tip points the same way |
| `amplitude` | units | 0.1 | how far the wave reaches from the line, to the left of the way first (negative: to the right); requires `wavy` |
| `via` | `(x,y)`, `+(x,y)`, `++(x,y)` … | | a smooth curve through the points: `+(x,y)` from the start (the center or anchor it leaves), so that it moves with its elements, `++(x,y)` from the point before, `(x,y)` on the slide |
| `opacity` | 0 to 1 | 1 | |
| `step`, `hide`, `run-time`, `lag`, `href`, `hover` | | | as for elements; connections fade only |
| `sketch` and the hand-drawn attributes, `tremble`, `tremble-amplitude`, `tremble-rate` | | | see [Appearance](#appearance) and [tremble](#tremble) |

### [[brace]]

```markdown
[[brace: #formula, #under, side=bottom, label="the whole sum", buff=0.2]]
```

A brace hugs one element, or several, on one side: under several it spans their joint bounding
box. It may run along a line or an arrow too (`[[brace: #span, side=right, label="CS"]]` beside a
vertical line). The targets come first, then `#id` and the attributes.

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `side` | `left`, `right`, `top`, `bottom` | `bottom` | |
| `buff` | units, nonnegative | 0.15 | distance from the element |
| `label`, `font`, `font-size` | | | text beyond the brace, in the brace's `color` |
| `label-font-size` | points | `font-size` | the label's size, written as `label-color` and `label-buff` are |
| `label-color` | color | `color` | the label in a color of its own |
| `label-buff` | units | 0.1 | the distance between the brace and the label's lines |
| `color`, `stroke-width`, `opacity`, `step`, `hide`, `run-time`, `lag`, `href`, `hover` | | | as for connections |
| the hand-drawn attributes, `tremble` | | | |

Braces, boxes and blobs are made once the elements they surround are placed, so they may name elements written after them, and may be the reference of a position: an element placed against one waits for it, unless the attachment surrounds that element.

### [[box]] and [[blob]]

```markdown
[[box: #a #b #c, #frame, buff=0.3, corner-radius=0.2, fill-color=GOLD_E, fill-opacity=0.15]]
[[blob: #store #cache, #cloud, buff=0.4, smoothness=0.6, color=RED, sketch=true]]
```

Enclosures surround one or more elements, listed before the first comma: a box is a rounded
rectangle around their bounds, a blob a smooth outline flowing around them (a group's members
and an icon's label count separately). An enclosure is laid out once, from where its elements are
placed, shown yet or not; it does not follow `[[animate]]` or `[[move-along]]` of an element.

A box around one text spaces like that text: placed `below`, `above`, `left-of` or `right-of`
it, an element stands where it would against the text with the box's `buff` added to its own, by
the rules of [relative placement](#relative-placement) (a text below it a line apart, a text beside
it on the text's first baseline). A box around several elements, or around something that is not
text, and a blob or a brace, are met at their drawn edge.

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `buff` | units, nonnegative | 0.15 for a box, 0.3 for a blob | the margin around the elements |
| `corner-radius` | units | 0 | box only |
| `smoothness` | 0 to 1 | 0.5 | blob only: the radius of the disc that rounds the outline's hollows, up to twice `buff` |
| `fill-color`, `fill-opacity` | | the stroke color, 0 | |
| `dashed`, `dotted`, `dash-length`, `dash-gap` | | | the outline in dashes or dots, as for connections |
| `color`, `stroke-width`, `opacity`, `step`, `hide`, `run-time`, `lag`, `href`, `hover` | | | as for connections |
| the hand-drawn attributes, `tremble` | | | |

Targets must be text, image, math, code, shapes, icons or groups of the same scope or of a group
inside it (a member of a group may be targeted from outside the group, not the reverse). The listed ids are the attachment's
`target`, which is not written as an attribute.

A blob follows the arrows and lines that join two of its targets, with a band as wide as the targets it joins. Targets that no edge joins and whose margins do not meet get separate loops. A circle, a dot or an ellipse is enclosed by its own round outline. A blob has no holes: targets around an empty middle give one outline. At `smoothness=1` the disc's radius is 2 × `buff`, which also joins margins up to 4 × `buff` apart. Like braces, boxes and blobs are made once the elements they surround are placed, so they may name elements written after them, and may be the reference of a position.

### [[icon]] and [[artwork]]

```markdown
[[icon: database #db at=center:(11,4.5) size=1.4 label="Store" label-side=right color=GOLD_E]]
[[artwork: rocket #r at=center:(5,4.5) size=1.6 color=BLUE_E]]
```

An icon is one of the built-in symbols, drawn from geometry in the current stroke: `user`,
`users`, `database`, `server`, `client`, `desktop`, `phone`, `cloud`, `document`, `folder`,
`lock`, `gear`, `gears`, `message`, `globe`, `question`, `exclamation`, `info`, `warning`,
`check`, `cross`, `download`, `upload`, `puzzle`, `search`, `clock`, `calendar`, `arrival`,
`departure`, `recycle`, `trash`, `pin`, `key`, `shield`, `bolt`, `star`, `chart`, `home`,
`flag`. An artwork is one of the deck's own, `name.svg` or `name.ts` in its `artworks/`
folder; `[[icon: name]]` with a name that is not built in is the same as `[[artwork: name]]`.
Both need an `#id` only to be referenced, by an arrow or a placement, as any element. They take
the common attributes except `width` and `height`, the hand-drawn attributes, `tremble`, and:

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `size` | units | 1 | the height |
| `label` | inline markup | | a caption at 80 % of the font size |
| `label-side` | `below`, `above`, `left`, `right` | `below` | where the label sits; requires a label |
| `label-color` | color | `color` | the label in a color of its own; requires a label |
| `label-buff` | units | 0.15 | the distance between the symbol and the label's lines; requires a label |
| `color`, `stroke-width`, `fill-color`, `fill-opacity` | | the text color, 2, the stroke color, 0 | |

With a label, an icon is placed by the box of symbol and label; arrows and lines reach the
symbol alone. An SVG artwork keeps its colors except `currentColor`, which takes `color=` (the
text color without it); its `<text>` is not drawn, so convert text to paths. An artwork module
reads any further attribute it likes, so no attribute name is rejected on one; a module that returns a list of mobjects gives the artwork parts, which a blob flows
around separately. The icon's style role is `icon-<name>`.

### Directives of the deck's own

```markdown
[[gauge: #load at=center:(12,4.5) level=0.7 label="load" step=2]]
```

Any `[[name: …]]` the dialect does not know is drawn by `directives/name.ts` of the deck. It
takes the common attributes, which position and animate it, and any attribute of its own; see
[Reusing markup and extending a deck](extending.html#small-programs-directives-effects-camera-transitions-chart-types). Without the module, the deck fails to build
with a message naming the folder.

The module receives the attributes as strings, with underscores in their names (`fill-color` is `attributes.fill_color`); drawing a graph's node, it receives the node's name as `id`. Colors (`color`, `fill-color`, `stroke-color`, any attribute whose name ends in `color`) arrive as CSS values, a name of the deck's `colors:` or of the palette resolved as the built-in shapes resolve it; `resolveColor(name)` does the same for a color the module reads elsewhere.

### [[iframe]]

```markdown
[[iframe: https://example.org/demo #demo at=center:(11,4.5) width=8 height=4.5 title="A live page" poster=assets/demo.png]]
```

A live web page inside the slide; see [Web pages inside a slide](live-pages.html) for how it behaves while
the camera moves. The URL comes first and must be `http(s)://`, a root-relative or relative
path, or a `.html` file. `width` and `height` are required.

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `url` | address | required, written first | the page to show |
| `width`, `height` | units | required | the frame's size |
| `title` | text | the URL | the accessible name |
| `poster` | path | | an image shown until the page is live, and in exports |
| `stroke-width` | engine units | 0 | a border around the frame, in `color`; none by default |
| `x`, `y`, `anchor`, `at`, `dx`, `dy`, `buff`, the relative references, `class`, `step`, `hide`, `color`, `href`, `hover`, `run-time`, `lag` | | | as for elements |

### ::: timeline and ::: graph

```markdown
::: timeline {processes="p q" length=10 x=8 y=4.5}
p@1 -> q@3 "m1"
q@2 "(0,1)" snap
:::

::: graph {x=4 y=4.5 scale=1.5}
A (0,0)
B (2,-1) "Bob"
A -> B "3" {bend=20}
:::
```

**A timeline** draws a lifeline per process (`processes`, names of letters, digits and `_`), time
flowing from its origin (the start of the first lifeline) over `width` units for `length` units of
time (either alone gives both), `right` by default or as `direction` says (`left`, `down`, `up`),
the lifelines `spacing` apart (1, or a list of the gaps between each two), the next below (or right
of) the one before. Each name stands at the start of its lifeline: `$p$`, or the text of a line
`p: name`; none with an empty `p:` or the block's `names=false`. `p: name {length=9}` ends that
lifeline at time 9, and `{color=RED}` colors the name, `lifeline-tip=true` (or `open`) ends the lifelines in a tip, and
`p@2 .. p@4 {dashed=true}` draws a part of a lifeline its own way, the lifeline then in pieces
(`#id.p`, `#id.p-2`, …, or `#p-2` when no other block has one), with the line's `"label"`. A part
with a step changes the lifeline at its click, taken where it is written among the lines: until
then that stretch is drawn as the rest of the lifeline. With sequential steps a part without a
step does the same at the click of the line before it, as any element without a step.

Its lines draw:

- **messages** `p@1 -> q@3`, an arrow (`--` a line), where `p@t` is the point of `p` at time `t`,
  or, where an event stands, that event (`p@t.top` one of its anchors): messages then end at its
  border;
- **events** `q@2`, a dot with the line's label as its sublabel; `shape=square` draws a square of
  the dot's area (a dot written anywhere takes it too); an event with `dot=false` (or the
  block's `event-dot=false`) is its label alone, which `sublabel-width` wraps;
- any element.

**A graph**'s lines draw:

- **nodes** `A (x,y)`: a circle, or the `rectangle`, `ellipse` or `dot` written after it, centered
  at its point of the block's frame, `scale` to a unit, `y` downward as on the slide. A node's
  radius is 0.3, a square 0.6 and an ellipse 0.8 by 0.5 unless styled. It is labeled by `"…"`, or
  by its name with `labels=true`, or drawn by any directive after the point,
  `A (0,0) [[icon: server]]`. A node line may have no name: `(3,1)`.
- **edges** `A -> B`, an arrow (`--` a line, `<->` an arrow with a tip at each end). Two arrows,
  one each way, bend apart, 20 degrees each to its own right, when they are on screen together and
  neither curves or shifts by itself. An edge may join anchors: `p.right -> t.left`. A weight that
  breaks its edge is a label on it: `A -- B "5" {label-side=on}`.
- any element.

A line of either block ends with an optional `"label"`, bare style names and `{attributes}`.
A container (`::: stack`, `::: group`, …) or a listing written in a block takes its lines to its
closing fence, and is drawn as in the slide: a label made of pieces may stand against an event,
`::: stack {direction=right at=left:q@2.right}`, `p@t` naming points in its lines too.

**Placing a block.** Both blocks are containers: what their lines make stands in their frame,
whose origin is the start of a timeline's first lifeline and a graph's `(0,0)`, every point a line
writes measured from it (a graph's `scale` is its unit, which spaces points, not sizes). The block
stands by that origin at `x`, `y`, or is placed as any element (`at=`, `below=#title`), in the
flow without a position. Its box (its elements and the points its lines join) takes references
(`below=#run`, `#LAST` right after it); it is not drawn itself.

**Names.** The parts are elements of the slide whose names are local to the block: inside it,
`#A` names its node, process, event or element `A`; on the slide the ID is `<block>.A` (`#id.p` a
lifeline, `#id.p-name` its name, `#id.k` the line `k`, the block being `graph-<line>` or
`timeline-<line>` without an `#id`). A bare `#A` outside the block names it when one block alone on
the slide has an `A` and no element is `A` itself.

**Steps.** Both blocks take `#id`, `step` and `hide`, and are stepped as a whole, line by line,
every line alike (a node, a message, an event or a plain element). With sequential steps the
block's `step` is where its first line starts, unless that line has a step of its own, and the
lines after it follow; with numbered steps it goes to every line without its own. The block's
`hide` goes to every line without its own.

**Styles.** The parts take the extra style roles `lifeline`, `process`, `message`, `event`, `node`
and `edge`, from which each takes only what its kind takes. A block names the classes of a role's
parts in place of its style (`node=place edge=arc`, `message=request`), and passes
`<role>-<attribute>` to them as an anonymous class, which fills in only what fits each part, under
what a line writes (`message-buff=0.09`, `process-font-size=20`, `node-radius=0.2`). In the same
way an include passes `verdict-<attribute>` to its verdict (`verdict-width`, `verdict-at`,
`verdict-class`), and a `::: grid` to the verdicts of all the includes it holds. See
[Space-time diagrams](graphs.html#space-time-diagrams-with-timelines) and [Graphs](graphs.html#draw-a-graph-nodes-and-edges).

### ::: group

```markdown
::: group {#pair x=12 y=4.5 width=6 step=1}
[[circle: #c at=center:(0,0) radius=0.5]]
A caption {below=#c}
:::
```

A group lays out its members in coordinates of its own, flow starting at the local origin
`(0,0)`, `y` downward, and is then one element: positioned, shown, hidden, animated and enclosed
as a whole. Its members are elements, shapes, connections, attachments, nested groups and includes
(a slide written in code stands at its slide's top level), and the directives written in it play
on its slide's timeline.

- **Steps.** A member takes `step`, `hide`, `enter`, `exit`, `play` and the timing options of its
  own: it shows in its group at its step, the group staying one element, and hides at its `hide`.
  One whose step is not later than the group's shows with it; none shows while the group is
  hidden. With sequential steps the members count on from the group's step, and what follows the
  group goes on from the last of theirs. `[[show]]`, `[[hide]]`, `[[animate]]` and the other
  directives may target a member. `focus-only` is the group's alone.
- **Includes.** An include stands in the group's frame and moves, turns and fades with it; the
  camera finds its view where it is when the slide is visited, once the group shows. It shows no
  preview before its group does.
- **References.** A member may reference the members of its group and of the groups inside it. It
  may reference what is outside the group too, when the group stands by its origin at a point
  given before its members are placed: `x` and `y`, or `at=` a point or an element, with no other
  anchor, no relative placement, no `scale` and no `angle`; the group is then made after what its
  members reference. Elements outside a group may reference its members, at any depth.
- **Frame.** Inside a group `#TOP`, `#TOPLEFT` and `#TOPRIGHT` name its frame's top edge and
  corners, `width` wide; with a `height`, `#BOTTOM`, `#LEFTMOST`, `#RIGHTMOST`, `#CENTER` and the
  bottom corners too.
- **Order.** Its members draw in the order they are written, as a slide's elements do: a filled
  box written before what it surrounds draws under it. A `[[transform]]` between members leaves
  both in the group, the target shown where it stands and the source hidden.

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `id` | identifier | `element-N` | members are named `id.element-N` when they have no id |
| `x`, `y` | units | flow | place the group's origin, unless `anchor` names another point |
| `anchor` | the anchors, or `origin` | `origin` | `origin` is the local (0, 0), where the members' flow starts |
| `width` | units | the available width | the flow width inside the group, the width of its frame |
| `height` | units | | the height of its frame, for `#BOTTOM`, `#LEFTMOST`, `#RIGHTMOST`, `#CENTER` and the bottom corners inside it |
| `scale` | positive number | 1 | the size of one of its units in its slide's, about its origin: `0.5` draws it half as large |
| `at`, `dx`, `dy`, `buff`, the relative references, `angle`, `class`, `opacity`, `step`, `hide`, `enter`, `exit`, `run-time`, `lag`, `focus-only`, `href`, `hover` | | | as for elements; a group turns about its center, or the anchor it names |
| `font-size`, `font`, `color`, `line-height` | | | passed to the members, nested groups included, that take them and do not set their own (a shape takes the color only), as CSS inherits them |
| `tremble`, `tremble-amplitude`, `tremble-rate` | | | shake the group's geometry |

## Layouts

A layout container places what it holds, rows and columns of anything: text, pictures, groups,
included slides, other layouts.

````markdown
::: grid {columns=2 gap=1 step=1}
  ::: group {#theory}
    **In theory**

    - theory and practice agree
  :::
  ::: group {#practice}
    **In practice**

    - they do not
  :::
:::
````

What a layout holds stays an element of its slide (or of its group): each keeps its own `step`,
`hide` and references, `[[show]]` and arrows reach it by its id, and an include in a layout is a
child of the slide as any other. The container passes its `step` and its `hide` down to what it
holds, at any depth: a member without a `step` of its own takes the container's, and one without a
`hide` takes the container's `hide`. Like a group, it also passes its `font-size`, `font`,
`color` and `line-height` to what it holds that takes them and sets none, the innermost
container's first. The container itself is placed as a block: in the flow, by
`x`, `y` (its top-left corner, unless `anchor` names another point), `at` or a relative placement,
and `below=#grid` places something under it; it is not drawn, so it takes no `[[show]]`,
`[[hide]]` or `[[animate]]` of its own. What it holds takes no position (`x`, `y`, `at`, `anchor`,
a relative placement): the layout gives it one. `dx` and `dy` still move a member, and a
member's references stay inside the container. What a `::: column` holds may be placed against what
the same column holds only, not against the slide's edges (`#RIGHTMOST`, …): each column is laid
out on its own, before the columns stand side by side. To line up something with what another column holds, write it after the `::: columns`, where
it may reference what every column holds (`top-aligned=#a left-aligned=#first`). A layout without an id is named by its kind and
line (`grid-12`), its members without one `grid-12.element-1`.

Every layout container takes these attributes:

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `id`, `class` | | | as for elements; a style named after the kind (`grid`, `stack`) applies to all of them |
| `x`, `y`, `anchor`, `at`, `dx`, `dy`, `buff`, the relative references | | top-left | where the container stands, as for an element; its anchor is its top-left corner by default |
| `width` | units | the available width | the width its columns share and its texts wrap at |
| `step`, `hide` | | | passed to what it holds |

### Sizes

A layout's columns are sized in units (`3.2`), in percent of its `width`, gaps included (`40%`), in fractions of
the width that remains once the others are taken (`2fr`), or `auto`, as wide as their widest
content. `columns="2fr 1fr"` makes the first column twice the second; `"3 25% 1fr"` gives 3
units, a quarter of the width, and the rest.

### Default widths

An element without a `width` takes the width it is given: the flow's (the canvas less its margins,
from `flow-left` to the right margin), a group's, a column's or a cell's. A text wraps at it,
pictures and tables take it, and a formula or a listing keeps its own width, shrunk to it when wider.
Others have a size of their own: a chart is 6 × 3.5, a shape or an icon takes its own defaults,
and an include is 6 wide, or as wide as the parent less its margins when that is narrower. A
[`[[pdf]]`](#pdf) without a size is as wide as the flow, or smaller so as to end a margin above
the slide's bottom edge.
Heights are never shared: a picture or an include keeps its proportions, a row of a grid is as
tall as its tallest cell.

Elements side by side share the width. What gives a width keeps it, the spaces between them come
off, and the others share what remains in equal parts:

- **A `::: grid` or a `::: columns`** shares it by its columns, as [Sizes](#sizes) says: units and
  percentages first, `auto` columns as wide as their content, and the fractions the rest. Every row
  has the same columns, and a cell's own `width` does not change its column: give the column
  a size (`columns="3 1fr 1fr"`) or make it `auto`. An include without a size takes its column's
  width.
- **A stack going right or left** without `wrap`, when what it holds would not fit in its `width`:
  a member that gives a `width` (or a `height`, for an include or a picture, which keep their
  proportions) keeps it, and the others take equal parts. One that needs less than its part, a
  short text or a small shape, keeps its own width and leaves the rest to the others; a text
  wraps at its part, a picture or an include takes it. What fits is left as it is, and a stack
  that wraps lays each member out at its whole width.
- **A row of tiles**, includes written one after another: those that give no size share the
  flow's width with the others, none wider than 6, so a row of two keeps tiles 6 wide on a
  16-wide slide and a row of three makes each about 4.7. A tile after one with a size takes that
  size, as [`[[include]]`](#include) says.
- **A row of PDFs**, `[[pdf]]` lines one after another, a single one included, all without a
  size: they share the whole flow's width, with no bound of 6. When the row would reach below a
  margin above the slide's bottom edge, its PDFs are made smaller alike, keeping their
  proportions, so that it ends there.

### ::: grid

```markdown
::: grid {columns=3 gap=0.4}
[[include: #echo]]
[[include: #tarry]]
[[include: #tree]]
Under the three of them {span=3}
:::
```

The cells fill the rows from left to right, one element or include each, a row as tall as its
tallest cell. An include in a grid is as wide as its column unless it gives a size, and its
verdict counts in its cell, so the next row clears it.

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `columns` | a count, or one [size](#sizes) per column, quoted | `1` | `columns=3` makes three equal columns; `columns="2fr 1fr auto"` sizes each |
| `column-width` | units | none | with a count of columns, the width of each: `columns=5 column-width=2.6` |
| `gap` | units | `layout.gap` (0.35) | the space between rows and between columns |
| `column-gap`, `row-gap` | units | `gap` | the space between columns, between rows |
| `justify` | `start`, `center`, `end` | `start` | where a cell's content stands across its column |
| `align` | `start`, `center`, `end`, `baseline` | `start` | where a cell's content stands in the height of its row; `baseline` puts the first lines of a row's texts on one baseline, a taller formula in one notwithstanding, and a cell without text at the row's top |
| `verdict-…` | | | passed to the verdicts of the includes it holds, as an include passes them |

What a grid holds takes `span`, the number of columns it covers (`span=2`); a cell that does not
fit in what remains of a row starts the next.

### ::: stack

```markdown
::: stack {direction=right gap=0.6 align=center}
[[icon: server size=0.8]]
[[icon: client size=0.8]]
Clients and a server
:::
```

What a stack holds follows one another, `gap` apart, along a direction. Going right or left
without `wrap`, it shares its `width` among what it holds when that would not fit: what gives a
width keeps it, the others take equal parts of the rest ([Default widths](#default-widths)).

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `direction` | `down`, `right`, `up`, `left` | `down` | the way the stack goes; `up` and `left` take what it holds in reverse |
| `gap` | units | `layout.gap` (0.35) | the space between two of them; a member's own `buff` is the space before it |
| `align` | `start`, `center`, `end`, `baseline` | `start` | where each stands across the stack: left, middle or right of a stack going down, top, middle or bottom of one going right; `baseline`, for a stack going right or left, puts the first lines of its texts on one baseline |
| `wrap` | flag | `false` | a stack going right or left starts a new row where the next would pass its `width` |

### ::: columns and ::: column

````markdown
:::: columns {gap=0.8}
::: column {width=2fr}
### Algorithm

```python
def echo(initiator): …
```
:::
::: column
![](assets/wave.png)
:::
::::
````

A `::: columns` holds `::: column` blocks only, side by side, their tops aligned; each column is a flow
of its own, as a slide is, its texts wrapping at its width. A longer outer fence (`::::`) shows the
nesting.

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `gap` | units | `layout.gap` (0.35) | the space between two columns |
| `align` | `start`, `center`, `end`, `baseline` | `start` | where each column stands in the height of the tallest; `baseline` puts the first lines of the columns' first texts on one baseline |
| `width` of a `::: column` | a [size](#sizes) | `1fr` | the column's share of the width |

A `::: column` takes `id`, `class` and `width`, and stands for its part of the container in
references (`below=#left`).

### ::: multicol

```markdown
::: multicol {columns=2}
- reflexive
- symmetric
- transitive
- total
:::
```

What a multicol holds flows as one column of text would, then goes on into the next column when
one is full, block by block, as LaTeX's multicol does: a paragraph, a list item or a picture stays
whole.

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `columns` | a whole number | `2` | how many columns |
| `gap` | units | `layout.gap` (0.35) | the space between two columns |
| `height` | units | none | the height of a column: what does not fit goes on in the next column; past the last, further columns are added on the right, beyond the multicol's width; a block taller than the height takes a column of its own |
| `balance` | flag | `true` without `height` | columns as even as can be, the first ones the fuller |

## Positioning

### Flow

Elements without a position flow from the top-left corner of the canvas inside
`layout.margin` (0.65), downward, as wide as the canvas minus the margins. `flow-top` and
`flow-left` on the slide move the start: the first flowing block's top is `flow-top` below the top
edge, and the flow runs from `flow-left` right of the left edge to the right margin. Text is spaced as in
LaTeX: the baselines of two paragraphs (blocks separated by a blank line) are
`layout.paragraph-spacing` interlines apart (1.5; the interline is the distance between the
baselines of two lines of one paragraph), the items of a list written without blank lines one
interline apart, and a text and any other block (a table, a shape, an image) keep the space two
paragraphs have between their lines. Two blocks that are not text are `layout.gap` (0.35) apart. Text wraps at that width; images and tables take it unless they say
otherwise. Nested list items indent. A block without a position goes on after the block written
before it, wherever that one is placed: under it, at its left edge (its column), wrapping at the
`width` of the block placed at the column's top, else at the flow's; `buff=` alone sets the space
after the block before, as `below=` measures it. The block before is text, a formula, a listing, a table, a
chart or a group, or anything that flowed down; pictures and drawings placed at a point, a block
placed by its right end or its middle (an anchor on its right or middle, `left-of=`, `right-aligned=`,
`above-left-of=`, `below-left-of=`), a `step=-1` caption placed out of the flow and an element
placed against the next one are passed over. A text block with only `x` stands in a column of its
own, filled by the flow from where it stands; written right after a block placed by a point (`y`
or `at=` a point, by its left edge) and right of that block's right edge, it starts a column
beside it instead, its top at that block's top, and the blocks after it go on in its column
(see [Columns side by side](positioning.html#start-a-column-of-text-at-a-point)). An explicit `y` or a vertical alignment sets the
height, keeping the flow's left edge; a direction (`below`, `above`, `left-of`, `right-of`, or a
diagonal one such as `below-right-of`) or `at` places the element entirely.

A horizontal alignment on a block that flows down (`left-aligned=#q`) keeps it under the block before, aligned with `#q`, and the blocks after it go on at that edge. A column started beside another heads the next one, so a row of columns needs a position only on the first: `{y=5.25 width=3.6}`, then `{x=4.35 width=3.6}`, `{x=8.45 width=3.6}`. `buff` alone does nothing at the start of the flow.

### Coordinates and anchors

`x` and `y` place the element's **anchor** at that point, in the slide's coordinates (from its
top-left corner, `y` downward; in a group, from the group's origin): its top-left corner by
default, for text, formulas and listings as for anything else (`layout.text-anchor` changes it for
text), the local origin for groups, and for an arc the center of its circle. `anchor=` names
another point: `center`, `top`, `bottom`, `left`, `right`, `top-left`, `top-right`, `bottom-left`,
`bottom-right`, `left-baseline`, `baseline` (its middle) or `right-baseline` (the first baseline,
for text, formulas and listings only), and `origin`, the local (0, 0) of a group. An omitted
coordinate is the flow position, for every element.

### Relative placement

| Attribute | Meaning |
| --- | --- |
| `below=#id`, `above=#id`, `left-of=#id`, `right-of=#id` | put the element next to `#id` on that side, centered on it across the other axis, at distance `buff` (`layout.gap` by default); one direction at most. Between two texts, side by side they share the first baseline, and one below the other they are a line apart: the gap between their lines (font ascent and descent, not ink) is the line gap plus `buff`, so `buff` is the space beyond ordinary line spacing and `buff=0` sets the second text one line below the first. A box around one text spaces like that text, its margin added to `buff` |
| `above-left-of=#id`, `above-right-of=#id`, `below-left-of=#id`, `below-right-of=#id` | put the element diagonally beyond that corner of `#id`, its opposite corner `buff` away from it along both axes (`above-right-of=#id buff=0` makes the two boxes touch at a corner). A diagonal sets both coordinates, so it takes no alignment nor `x`, `y`; `dx`, `dy` move it. Beside a corner of the slide it keeps `layout.margin` from both sides: `below-right-of=#TOPLEFT` |
| `left-aligned=#id`, `right-aligned=#id`, `top-aligned=#id`, `bottom-aligned=#id` | align that edge with the edge of `#id` |
| `baseline-aligned=#id` | align the first baselines; both elements must be text, formulas or listings. It may join `below` or `above`, which then only centers the element under or over its picture, so labels of one row under pictures of different heights share one baseline: `[name server]{below=#dns baseline-aligned=#first}`, without `buff`, which has nothing to set there |
| `buff` | the distance of a direction (of a diagonal, along each axis), or alone, the space after the block before of a block that flows down; negative, the element overlaps the other by that much (`above=#id buff=-0.5`). With an alignment of the other axis it stays the distance of the direction; with `at=`, a `y` or a vertical alignment and no direction it is refused, the element's height being set already: `dy` moves it |
| `x` or `y` with a reference | overrides the axis the reference leaves centered |

A reference names an element of the same slide and scope that is not an arrow or a line or, at
the slide's top level, a slide it includes, by that slide's id (an element of the same id comes
first). A brace, a box or a blob may be a reference: it is made as soon as what it surrounds is
placed, so `[[box: #listing, #panel]]` then `[note]{top-aligned=#panel}` lines the note up with the
panel's edge, its margin included; an element cannot be placed against one that surrounds it. A
box around a single text (a paragraph, a heading, a listing) takes that text's lines, pushed out by
its margin: `below=#panel buff=0.25` puts a text where `below=#listing` with `buff` grown by the
panel's margin would, a text beside the panel shares the listing's first baseline, and a tile
under it is set by the listing's line box. Alignments still meet the panel's drawn edge.
`[[include: #b below=#a]]` stacks two includes and `[caption]{#c below=#a}` puts a caption
under one. One horizontal and one vertical constraint at most (`below` or `above` with `baseline-aligned`
counts as one), and not together with the coordinate of the same axis. References may chain; a cycle is an error.

Each element is placed and framed by its box. A text's box (a paragraph, a heading, a label, a
listing) runs across its ink, and up and down over its lines, each line reaching as far above and
below the baseline as the letters and digits of its font do (the top of an A or a d, the bottom of
a g), whatever characters the line holds; a listing's lines reach as far as any printable ASCII
character does (a bracket, a dollar sign), as code lines often start with one. So a line of dashes
is as tall as a line of capitals, two texts in one font with `top-aligned=` or `bottom-aligned=`
share their first or last baselines, and a box around a text leaves the same margin over any first
line. Ink that reaches further, an accent on a capital, a raised script, a bracket in prose, a tall
formula, widens the box there.

`#TOP`, `#BOTTOM`, `#LEFTMOST` and `#RIGHTMOST` name the edges of the slide, lines along the sides
of its canvas, `#TOPLEFT`, `#TOPRIGHT`, `#BOTTOMLEFT` and `#BOTTOMRIGHT` its corners, and `#CENTER`
its center, and `#VIEWPORT` the whole box (`at=top-left:#VIEWPORT.left`), in any reference and in
`at=` (with a box anchor: `at=top-right:#RIGHTMOST.top`); on a slide whose viewport moves, they
name the view of the element's step ([[[move-viewport]]](#move-viewport)). Beside
an edge or a corner an element stands `layout.margin` from it unless `buff` says otherwise, beside a
corner against the side of the slide the two share; aligned with an edge, it is against it; at a
corner (`at=#TOPRIGHT`), it fills the corner. The names are reserved; inside a group they name the
group's frame (see [::: group](#group)). See [The edges of the slide](positioning.html#place-an-element-against-the-edges-of-the-slide).

`#LAST`, in any reference, names the element written just before in the same slide or group
(arrows, lines, attachments and children written in code passed over; at the top level an include
of a slide counts, as the slide it shows), resolved for each element, so in a list or a style it names the element before
each one; with nothing before it, it is an error, and `LAST` is no id. `#id.text` names a list
item's text without its bullet or number (on anything else, the element itself) and takes
anchors after it: `left-aligned=#LAST.text`, `at=top-left:#item.text.bottom-left`,
`[[box: #item.text, #b]]`.

A reference may name an element written later, or one shown at a later step. With `at=`, an edge's anchors are its middle (`#TOP`, `#TOP.center`) and its ends (`#TOP.left`, `#BOTTOM.right`). `.text` is read at the end of a reference, before an anchor, so an id of your own should not end in `.text`.

### at=

```markdown
[Label]{#l at=center:#box.top}      my center on the top of #box
[Label]{#l at=#box}                 my anchor on the center of #box
[Label]{#t at=(3,2)}                my top-left corner on a point
[Label]{#t at=center:(3,2)}         my center on a point
```

`at=[anchor:]#id[.text][.anchor]` or `at=[anchor:](x,y)` lands an anchor of the element on an
anchor of another element (its center when omitted) or on a point. The element's anchor is the
prefix, else `anchor=`, else, on a point, the anchor it stands by (`at=(3,2)` is `x=3 y=2`), and
on an element its center (a text's `text-anchor`, a group's origin, an include's and a layout's
top-left corner).
`at` replaces `x`, `y`, `buff` and the relative references, and may not reference a connection
or an attachment.

### Offsets

`dx` and `dy` shift the element after every other placement, in units, `dy` downward as `y`
grows; they require a coordinate, an `at` or a relative reference.

Elements placed against a shifted element, or `at=` one of its anchors, see it shifted.

### Turning

`angle` turns an element by that many radians, counterclockwise as seen, after every other
placement and the offsets, about its center, or about the anchor `anchor=` names or `at=` lands,
which stays on its point. The flow keeps
the room of the upright element, as it does for an offset. Anything placed against the element
afterward sees it as drawn: its anchors are those of the box around it, whose middle is also
its baseline. Arrows and lines meet its turned sides, or the turned outline of a circle, a dot or
an ellipse, and `move-along` along a turned shape follows it turned. An arc's `angle` is its
sweep, not a turn (`start-angle` turns an arc); iframes, connections and attachments take no
`angle`.

### Sizing

`width` is the wrapping width of text, the displayed width of an image, the width a table must
fit in (its columns shrink and wrap beyond it, and a narrower table keeps its natural width), the
width a chart is drawn in, the scale of a listing, the flow width of a group, the size of a
child's viewport and a shape's own dimension. `height` scales text, images and listings to a
height after layout, sizes charts and children, and is a dimension of rectangles and ellipses; a
table refuses it, since its rows take the height of their letters: `col-width`, `padding` and
`font-size` change its size. `size` is the height of an icon or artwork.

## Steps and motion

### step and hide

`step=N` on an element, a group or a connection makes it appear at click `N` of its slide;
omitted or `step=0`, it is part of the initial content; `step=-1` makes it the caption of a
child slide, faded in at a click of the parent just before the click that visits the child,
with no `enter=`, see [Before the visit](fragments.html#show-a-child-slide-s-title-before-its-visit).
`hide=M` makes it disappear at click `M`, which must be later than its appearance. Numbers are local to the slide and need not be
consecutive: a lone `step=4` is one click. Changes sharing a number play together, then the
slide pauses; a step that also visits children plays the parent's changes first, at the click
that shows the first child's caption when it has one, and the next click zooms in. Children are
visited at their `step` or, without one, after the last numbered step in source order. Elements
are drawn in source order, whichever click shows each.

A fade in ends at the element's own opacity (from `opacity=` or its style), however often it is shown. A `step=-1` caption appears at a step of the parent of its own; jumping straight into the child brings it in with the rest; on a top-level slide or a `preview` child it is the same as no step.

### Sequential steps

With `layout.steps: sequential`, steps follow the source: an element or a directive without
`step` takes the step of the element before it (0 at the top of the slide), `step=+` is the click
after that one, an explicit `step=N` (`step=0` included) is taken by the elements after it without
a step, and `hide=+` is the click after the element's own step. A child without `step` is visited
at the click after the element before it, and what is written after it without a step comes with
the visit, at the click that shows its caption (`step=+` puts it after the visit). Captions
(`step=-1`) and `focus-only` decorations without a step are left out of the count, and a group's members count on from the group's step,
what follows the group going on from the last of theirs. `+` is refused without
sequential steps. See [Steps that follow the source](fragments.html#number-the-clicks-by-the-order-of-the-text).

### [[show]] and [[hide]]

```markdown
[[show: #a step=2 enter=grow run-time=0.6]]
[[hide: #a step=3 exit=shrink lag=0.2]]
```

Visibility directives repeat changes as often as needed. They take `step` (at least 1),
`run-time`, `lag`, and `enter` on `show` or `exit` on `hide`, which win over the element's own.
Showing an element already visible, hiding one already hidden, or changing one twice in the
same step is an error. Group members are shown and hidden through their group.

An included child's tile is shown from the start: `[[hide: #child step=4]]` fades out what the
child draws there (and its grandchildren), and `[[show: #child]]` brings it back. The tile keeps
its place; it cannot be visited while hidden. An `::: align` block with an id is shown and
hidden as a whole: `[[hide: #rows step=2]]` hides each of its rows.

### Enter and exit styles

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `enter` | `fade`, `grow`, `write`, `create`, `draw`, or an effect of the deck's own | `fade` | how the element appears |
| `exit` | `fade`, `shrink`, `uncreate`, or an effect of the deck's own | `fade` | how it disappears |
| `run-time` | seconds | `layout.animation-time`, 0.35 | the duration of the fade or effect |
| `lag` | seconds | 0 | a delay before it, within the step, counted from the click |

A name that is not built in is `effects/<name>.ts` of the deck.

### focus-only and preview

`focus-only` marks a static decoration (no `step`, `hide` or `play`) shown only while its slide
is focused: it fades when the camera leaves and cannot be shown, hidden, transformed or
animated. `preview` on a slide or an include shows the child's content before its
first visit, instead of fading it in on entry; the presenter's `reveal-on-entry: false` does so
for every slide.

A focus-only element is drawn behind the slide's other elements, keeps its place in the layout, can be referenced by others, and also fades when the camera moves into a child.

### [[next]] and [[skip-next]]

`[[next: step=N]]` advances to the following stop by itself once step `N` and the child visits
it triggers have finished; `step=0` is the slide's entry. `[[skip-next: step=N]]` omits exactly
one following event: a step, a child visit with its subtree, or the return to the parent. Each
takes `step` and nothing else, once per step. A skipped step's changes do not happen at all, not
only their animation: what it would show stays hidden, what it would hide stays shown, what it
would move or restyle stays as it was, and later steps play from that state. A skipped step's own
`[[next]]` and `[[skip-next]]` are ignored.

### [[animate]]

```markdown
[[animate: #ball, step=1, x=14.5, run-time=1.2, rate=ease-in-out, anchor=center]]
[[animate: #card, step=2, angle=0.4, scale=1.3, color=ORANGE, opacity=0.6]]
[[animate: #child, step=3, at=center:(12,6.5)]]
```

Moves or restyles a visible element, or an included child by its slide id. At least one target
property is required.

| Attribute | Values | Meaning |
| --- | --- | --- |
| `step` | integer ≥ 1 | required |
| `x`, `y` | units | move the anchor there (an omitted axis keeps its value) |
| `at` | as under [at=](#at) | move an anchor onto a point or another element; not together with `x`, `y` |
| `dx`, `dy` | units | move by this much, on top of `x`, `y` or `at` |
| `anchor` | an anchor | which point `x`, `y` and `at` move; a child viewport takes a box anchor, not a baseline or `origin` |
| `angle` | radians | rotate by this much about the center, or about the anchor that `anchor=` names or that `x`, `y` or `at` move, which stays on its point |
| `scale` | positive | scale likewise: `[[animate: #box, scale=0.5, at=top-right:(15,2)]]` shrinks the box into that corner |
| `opacity` | 0 to 1 | the final opacity |
| `color` | color | the final color |
| `run-time`, `lag`, `rate` | | timing, see below |

A child's tile is empty until its first visit unless its include says `preview`, so a tile moved before its visit needs `preview` for the move to be seen.

An element shown or hidden with a fade at a step may move at that step too: `[[animate]]` then
plays with the fade, a card that slides in as it appears (`opacity=` excepted, which the fade
sets). One shown with another `enter=` style moves at the next step.

Connections and attachments are laid out once, from where their targets are placed, shown yet or
not; they do not follow `[[animate]]` or `[[move-along]]` of a target.

### [[effect]]

```markdown
[[effect: indicate #before, step=3, color=GOLD_E, scale=1.2]]
```

Plays a named effect (the `name`, written first) on a visible element without changing its visibility: `indicate`,
`wiggle`, `circumscribe`, `flash`, `focus`, `grow`, `shrink`, `write`, `create`, `uncreate`,
`draw`, `wave`, or an effect of the deck's own (`effects/<name>.ts`; names may hold digits and
hyphens). `color` and `scale` tune the effects that take them; `step`, `run-time`, `lag` and
`rate` as for the others.

`indicate` enlarges the element and colors it (yellow), then restores it; `circumscribe` draws a yellow rectangle around it that fades; `wiggle` rocks it; `flash` bursts yellow lines from its center; `focus` closes gray rings on it; `wave` runs a wave through it. `scale` sets how much `indicate` and `wiggle` enlarge, the radius of `flash` and the height of `wave`.

### [[transform]]

```markdown
[[transform: #before -> #after, step=4, run-time=1]]
```

Morphs a visible element into a hidden one, which is the visible element afterwards; later
`show` and `hide` directives address the new element. Give the target `step=N` for the
transform's own step: the morph reveals it instead of a fade. Neither may be `focus-only`, and
the two must differ. With `copy=true` a copy of the element morphs into the target and the element
stays shown where it is; the same step may also transform it, copy it again or hide it. Attributes: `step`, `copy`, `run-time`, `lag`, `rate`.

### [[move-along]]

```markdown
[[move-along: #ball, step=5, path=#orbit, run-time=2, rate=linear, rotate=true]]
```

Moves an element along a shape (`circle`, `arc`, `polyline`, `polygon`, `ellipse`,
`rectangle`); `rotate=true` turns it along the path. Attributes: `step`, `path` (required,
`#shape`), `rotate`, `run-time`, `lag`, `rate`.

The element moves to the start of the outline and follows it; a circle's outline starts at its rightmost point and runs counterclockwise. The path is a shape: an arrow or a line cannot be one.

### [[move-viewport]]

```markdown
[[move-viewport: below=#claim step=+]]
[[move-viewport: top-aligned=#rounds buff=0.2 run-time=1.2]]
[[move-viewport: at=top-left:#VIEWPORT.left]]
```

Moves the slide's viewport, what the camera shows of it, at a step: a thread longer than one view
stays one slide, its content going on past the slide's bottom edge. The viewport keeps the size of
the slide's first view and moves right or down from it, never above or left of it: the slide's
coordinates keep their origin at the first view's top-left corner. One move per step; the camera
pans before what the same step shows appears.

The move places the viewport as elements are placed, each relation fixing one of its edges on its
own axis, an axis it does not name kept where the view before left it: `below=#x` puts its top
edge `buff` under #x, `above=#x` its bottom edge over #x, `right-of` and `left-of` across, the
diagonals both; `top-aligned=#x`, `bottom-aligned`, `left-aligned`, `right-aligned` put that edge
on #x's; `at=anchor:#x.anchor` or `at=anchor:(x,y)` one of its anchors (top-left by default) on a
point; `x`, `y` its top-left corner; then `dx`, `dy` (downward) shift it. A reference names an
element, a tile, or the slide's own names, which then name the view before the move.

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| the relative references, `at`, `x`, `y`, `dx`, `dy` | as for elements | | where the viewport goes; at least one |
| `buff` | units | 0 | the gap after a direction (`below`, `right-of`, …) |
| `step` | integer ≥ 1, `+` | as directives | the step of the move |
| `run-time` | seconds | `transition-time` of the presenter | the pan's duration |
| `rate` | as for animations | `smooth` | the pan's easing |

On a slide whose viewport moves, `#TOP`, `#BOTTOM`, `#LEFTMOST`, `#RIGHTMOST`, `#CENTER`, the
corners and `#VIEWPORT` name the view of the element's step (a tile's: of its visit), and an
element placed against them waits for what the moves up to its step are placed against; a move
placed against such an element of its own step is a cycle. The slide's canvas is the union of its
views: a parent's tile shows all of it, at the scale its `width` or `height` gives the first view,
and the parent's flow and references see the whole box. A return from a child, a link to a stop
and the player's seeking find the camera on the view of that stop; printing the last stage of each
slide prints the last stage at each view.

### Timing: run-time, lag, rate

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `run-time` | seconds, positive | `layout.animation-time` (0.35) | the duration of the change |
| `lag` | seconds, nonnegative | 0 | a delay before it, within the step, counted from the click (the start of the step), not from other changes |
| `rate` | `smooth`, `linear`, `rush-into`, `rush-from`, `there-and-back`, `ease-in`, `ease-out`, `ease-in-out` | `smooth` | the easing, for `animate`, `effect`, `transform`, `move-along` and `move-viewport` |

### tremble

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `tremble` | `true`, `false`, `N`, `N-M` | | vibrate the element's geometry: from its appearance on, from step `N` on, or from `N` until `M` (which must follow `N` and come before `hide`) |
| `tremble-amplitude` | units | 0.04 | the size of the vibration; requires `tremble` |
| `tremble-rate` | per second, positive | 12 | its frequency; requires `tremble` |

Only vector geometry trembles: shapes, connections, attachments, icons and artworks, formulas,
groups, tables and charts.

A trembling step loops like `play=loop` until the next click; ← passes over it.

## Appearance

### Hand-drawn rendering (sketch)

`sketch=true` draws a shape, connection, attachment, icon, table or chart as if by hand. The
look is stable across reloads, seeded by the element's id and line unless `seed=` says
otherwise.

| Attribute | Values | Default | Meaning |
| --- | --- | --- | --- |
| `sketch` | `true`, `false` | false | |
| `roughness` | nonnegative | 1 | the wobble: 0 is nearly exact, 2 and above careless |
| `bowing` | nonnegative | 1 | how much straight lines bend |
| `fill-style` | `hachure`, `solid`, `zigzag`, `cross-hatch`, `dots`, `dashed`, `zigzag-line` | `hachure` (`solid` for dots, tables and charts) | the fill pattern when `fill-opacity` is above 0 |
| `hachure-angle` | degrees | | the angle of the hatching |
| `hachure-gap` | positive | | the distance between hatch lines |
| `fill-weight` | nonnegative | | the thickness of hatch lines |
| `seed` | integer | from the element | the random seed |

The defaults of the tuning attributes: `hachure-angle` −41, `hachure-gap` 4 × the outline width, `fill-weight` half the outline width. They are accepted without `sketch=true` and then do nothing, so a style can set the look once. With a fill, a hand-drawn arc is a pie slice. Icons are sketched part by part: the bodies hatched, the details as strokes. The wobble is in slide units and grows with the zoom.

### Style roles and classes

A style is a named attribute set. It applies through `.name` tokens (or `class="a b"`) on
elements and includes, and automatically through **roles**: every construct has
roles, and a style named after one applies to all of them. The roles are `body` (paragraphs
and list items), `heading` and `h1` to `h6`, `image`, `math`, `code`, `table`, `chart`,
`iframe`, `group`, `custom`, `shape` with the shape's kind (`rectangle`, `circle`, `dot`,
`ellipse`, `polygon`, `polyline`, `arc`), `icon` with `icon-<name>`, `connection` with `arrow`
or `line`, `attachment` with `brace`, `box` or `blob`, and `include` for children. The role `slide`
gives every slide what it does not write itself, of `width` and `height` (both, by a slide that
writes neither), `flow-top`, `flow-left`, `transition`, `preview` and `debug`. Layers
apply in this order, each filling in what the earlier ones left unset: the construct's own
attributes win; then its classes, the last written first; then its roles, the most specific
first; then what its group passes down (`font`, `font-size`, `color`, `line-height`): a role style
such as `body: color=RED` wins over a group's `color`. `id` and `class` are never copied from a style. A class that no style defines is an
error. A `::: styles` block wins over `styles` in the front matter, which wins over a
theme.

Icons and artworks also take the role `shape`; the roles `timeline` and `graph` style the blocks themselves. A style may name classes among its attributes and builds on them (`note: .footnote color=RED`); it builds only on styles defined before it, else "names an unknown style"; in a later `::: styles` block a style that names itself builds on its earlier definition.

A style fills in only what fits the element: an attribute its kind does not take is left out; a placement from a style only fills in what the element's own placement leaves free, and a direction from a style (`below`, `right-of`, a diagonal) gives way to any direction of the element's own; `buff` only where a direction or the flow uses it; `dx` and `dy` only on a placed element. Label options (`label-pos`, `label-side`, `slanted`, `label-color`) in a style are ignored on elements without a label; written on such an element they are an error.

### Color names

The engine palette, usable wherever a color is: `WHITE`, `BLACK`, `GRAY` and `GRAY_A` to
`GRAY_E`, `LIGHT_GRAY`, `LIGHTER_GRAY`, `DARK_GRAY`, `DARKER_GRAY`, `BLUE` and `BLUE_A` to
`BLUE_E`, `DARK_BLUE`, `PURE_BLUE`, `TEAL` and `TEAL_A` to `TEAL_E`, `GREEN` and `GREEN_A` to
`GREEN_E`, `PURE_GREEN`, `YELLOW` and `YELLOW_A` to `YELLOW_E`, `GOLD` and `GOLD_A` to
`GOLD_E`, `ORANGE`, `RED` and `RED_A` to `RED_E`, `PURE_RED`, `MAROON` and `MAROON_A` to
`MAROON_E`, `PURPLE` and `PURPLE_A` to `PURPLE_E`, `PINK`, `LIGHT_PINK`, `LIGHT_BROWN`,
`DARK_BROWN`. In each family `_A` is the lightest and `_E` the darkest; the bare name is `_C`.
Names are matched regardless of case. CSS names (`crimson`, `steelblue`, …) and hex values work
alike.

## The front matter

A deck is its `.zd` file (a deck written before `.zd` may keep its `.md`), and its settings are the YAML front matter at its top: the lines
between a first line `---` and the next `---` or `...`. They are left blank when the slides are
parsed, so every line keeps its number. Relative paths in it are relative to the file that names
them; an absolute path (`extends: /talks/course.yaml`) names that file of the disk, for the
command line and `zoomdown serve` alike. An unknown setting is an error that lists the allowed ones.

```markdown
---
title: Lecture 3
viewport: 16x9
layout:
  font-size: 26
macros:
  pair: ['\langle #1, #2 \rangle', 2]
styles:
  footnote: font-size=18 color=GRAY
---
```

### Settings

| Setting | Value | Meaning |
| --- | --- | --- |
| `title` | text | the page title and the outline's root label; by default the name of the folder holding the Markdown |
| `root` | id | the root of a single tree, checked; an error on a forest |
| `classes` | path | a module exporting slide classes for `[[include: Name]]` |
| `layout` | map | typography and spacing, below |
| `presenter` | map | timing and camera policy, below |
| `background` | color | the canvas background (white) |
| `viewport` | `16x9`, `16:9` or `{ width: 16, height: 9 }` | the proportions the camera fits (16 × 9) |
| `show-outline` | `true`, `false` | open the outline at start |
| `colors` | map | named colors of the deck: name to a color (`ok: '#1e7d32'`), which attributes, styles, inline spans and formulas may name; see [Colors](#colors) |
| `macros` | map | LaTeX macros for every formula: name to an expansion, or to `[expansion, number of arguments]`, or to `[expansion, number of arguments, default of the optional first one]`, as in MathJax; single quotes keep backslashes as written, `'\mathbb{N}'` |
| `styles` | map | named styles, a name to an attribute string or a map |
| `theme` | name or list | themes applied under the deck's own settings |
| `extends` | path | a `.zd` or `.md` file (its front matter) or a `.yaml`/`.yml` file (all settings) this one builds on, below |
| `paths` | folder or list of folders | searched, after the Markdown's own folder, for imports, images, videos, pages and data files |
| `artworks`, `fonts`, `effects`, `transitions`, `charts`, `languages`, `code-themes`, `themes`, `slides`, `directives`, `components` | folder or list of folders | the deck's library, besides the folder of the same name next to the Markdown (`code-themes/` for `code-themes`); see [Reusing markup and extending a deck](extending.html) |

Every way of opening a deck (the preview, the desktop app, an export, a page of your own) reads the same settings. Single quotes keep a color like `'#0F172A'` from being read as a comment.

### extends

`extends: ../course.yaml` takes the settings of another file under the file's own: `layout`,
`presenter`, `macros`, `styles` and `colors` merge entry by entry, the file's own entries winning; the
folder settings add up, the file's own first; every other setting is replaced by the file's
own. Paths resolve against the file that names them. An extended file may extend another; a
cycle is an error. Options given in code to `loadMarkupDeck` or `markupDeck` win over the front
matter in the same way.

### layout

| Key | Default | Meaning |
| --- | --- | --- |
| `font-size` | 28 | body text size, in points |
| `heading-size` | 42 | level-one heading size; each deeper level is 12 % of it smaller |
| `code-size` | 80 % of `font-size` | listing size |
| `color` | `#000000` | text and default stroke color |
| `font` | Latin Modern Roman | the prose family |
| `code-font` | Latin Modern Mono | inline code and listings |
| `code-theme` | follows `color` | a code theme of the deck, `code-themes/<name>.json` |
| `margin` | 0.65 | distance of the flow from the canvas edges; a slide's `flow-top` and `flow-left` move its start |
| `gap` | 0.35 | distance between flowing blocks that are not text, and the default `buff` |
| `line-gap` | 0.12 | extra space between wrapped lines |
| `line-height` | unset | the distance between the baselines of two lines of prose in ems, replacing the font's reach plus `line-gap`; see [Line height](#line-height) |
| `paragraph-spacing` | 1.5 | the distance between the baselines of two paragraphs in the flow, in interlines; a text and another block keep the space two paragraphs have between their lines |
| `list-indent` | 0.6 | indentation per list level, and the minimum width of the marker column |
| `halo-bridge-tolerance` | 0.2 | two arrows or lines whose ends lie closer than this never bridge one another with `halo-bridge` |
| `animation-time` | 0.35 | the default `run-time` of fades and effects |
| `default-slide-size` | `[16, 9]` | the canvas of slides without `width` or `height` |
| `text-anchor` | `top-left` | the default anchor of text, formulas and listings placed by a point (`x`, `y`, `at=` a point, `[[animate]]`): any anchor; `left-baseline` places them by the left end of their first baseline |
| `steps` | `explicit` | `sequential`: an element without `step` takes the step of the element before it, and `step=+` and `hide=+` count from it; see [Sequential steps](#sequential-steps) |

### presenter

| Key | Default | Meaning |
| --- | --- | --- |
| `transition-time` | 0.7 | seconds of each camera move; 0 jumps |
| `transition` | `zoom` | the default move: `cut` replaces the view at once, a name is a camera transition of the deck; a slide's own `transition=` overrides it for the moves into that slide |
| `padding` | 1 | camera width multiplier around a focused slide, at least 1 |
| `pause-on-entry` | true | stop after entering a slide, before its first step |
| `pause-on-return` | true | stop after returning to a parent |
| `show-slide-borders` | false | draw every canvas border (a design aid) |
| `slide-border-color`, `slide-border-width` | `#FC6255`, 3 | the border's style |
| `show-slide-grid` | false | draw a coordinate grid, with numbers, on the focused slide, exports included; the [`debug`](#debug) flag draws lighter dots, and never in an export |
| `reverse-playback` | true | play a stop's animations backwards on the left key |
| `reveal-on-entry` | true | children fade in when first entered; `false` shows every slide's content from the start |
| `letterbox` | false | while the camera rests on a slide, cover what lies around its frame (on a screen of another shape than the slide, the edges of the slides beside it) in the color behind the slides; the moves between slides still show it. A slide's own `letterbox=` overrides it |
| `render-canvas`, `still-time` | | accepted for older configurations; without effect |

### Library folders

Next to the Markdown, each of these folders extends the player by name when it exists, as do
the folders the settings above list: `artworks/` (`name.svg`, `name.ts`), `fonts/`
(`Family.woff2` and `-Bold`, `-Italic`, `-BoldItalic`), `effects/`, `transitions/`, `charts/`,
`directives/`, `slides/` (modules), `languages/` (`lang.json`), `code-themes/` (`name.json`),
`themes/` (`name.zd`), `components/` (`name.zd`; for both, a `name.md` is found too). The `paths` folders are
searched last for every kind. [Reusing markup and extending a deck](extending.html) describes each file format.

`artworks/` also takes `name.js` and `name.mjs`. Fonts may also be `.woff`, `.ttf` or `.otf`. A language profile holds the keys of the API's `Language` plus `aliases`, other fence names for it. A code theme maps `keyword`, `type`, `string`, `comment`, `number`, `directive`, `attribute` and `plain` to colors; classes it leaves out keep the default colors.

### Theme files

A Markdown theme is a style sheet: `::: styles` blocks, or every line when it has none, with
four reserved names. `layout:` takes the keys of `layout` above, `presenter:` those of
`presenter`, `deck:` takes `background=` and `viewport=16x9`, and `colors:` names colors
(`colors: ok=#1e7d32 bad=#c0392b`). Later themes of a list
override earlier ones; the deck's own settings override them all.

## Errors

A document that breaks a rule does not build; the message names the line (and the imported
file or component) it comes from. Besides the constraints listed above, the parser rejects:

- a slide without `#id`, a duplicate slide or element id, an invalid identifier;
- a document without slides, or whose slides include one another in a cycle;
- `::: slide` or `::: styles` expected at the top level and something else found; inside a
  slide, a container that is not `group`, `element`, `align`, `grid`, `stack`, `columns`,
  `multicol`, `timeline`, `graph` or `notes`; a closing fence not as long as the one it closes;
- a `::: column` outside a `::: columns`, or anything else inside one; a layout holding nothing;
  a position (`x`, `y`, `at`, `anchor`, a relative placement) on what a layout places; `span` on
  anything a grid does not hold; `[[show]]`, `[[hide]]` or `[[animate]]` aimed at a layout;
- a former spelling (see [Former spellings](#former-spellings)), with the new one in the message;
- an `element` container around anything but a table; a group holding a slide written in code;
  a group member with `focus-only`, or shown at a step when its group is hidden; an include in a
  group with a preview or a visit before the group shows; a member referencing what is outside a
  group that does not stand by its origin at a point; `#BOTTOM`, `#CENTER` and the sides inside
  a group without a `height`;
- an unknown attribute, a duplicate one, a malformed value, an unknown color, an unknown style
  class, an unknown anchor, a baseline anchor on anything but text, `origin` on anything but
  a group;
- a reference to an element that does not exist; a reference from a group member to a member
  of another group than its own or one inside it (outside every group, a reference may reach a
  member at any depth, as [::: group](#group) says); a
  connection used as a reference, endpoint or target, or an attachment used as an endpoint or
  target (a position may name one); conflicting or cyclic positions;
- an element shown when visible, hidden when hidden, changed twice in one step (a fade and a
  move are one change), animated while hidden, a tile visited while hidden, transformed when not visible (or into one not hidden); `hide` not later than
  `step`; a step of zero on a directive or a child visit, except `[[next: step=0]]`, which
  starts the first step as the slide appears ([[[next]]](#next-and-skip-next));
- `tremble` on an element without vector geometry, or starting after its `hide`;
- an unsupported link target, an iframe without `width` and `height` or with another kind of
  URL, `play=` on a still image;
- a chart without rows, with rows and `src=` both, with a type, color or bound that is not
  valid; a table with an unknown `rules`;
- an effect, enter or exit style, camera transition, chart type, directive, artwork
  or theme that is neither built in nor found in the deck's folders.
