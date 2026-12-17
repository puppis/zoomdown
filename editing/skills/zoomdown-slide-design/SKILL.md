---
name: zoomdown-slide-design
description: Design and write ZoomDown decks (zooming slides in .zd markup) that teach well and look clean. Plans the content as a tree of slides, picks a layout for each relationship between ideas (overview and detail, contrast, cases, categories, definition and example, theorem and proof, algorithm and run), and writes markup that places elements relative to one another and to the slide's edges instead of by coordinates. Use it whenever the user asks to create, generate, draft, convert, restructure, revise or review a ZoomDown deck, a .zd file, or a lecture or talk to present with ZoomDown, including when they only describe the technical content (math, computer science, science) and say nothing about design. Use it also for any change to a .zd file, even a small one (a title, a color, a slide that looks cramped), when the request does not say ZoomDown.
---

# Designing ZoomDown decks

A ZoomDown deck is a tree of slides. A parent shows its children as small tiles; the camera
zooms into a tile, plays the child's clicks and zooms back out. This skill turns technical
content into such a deck: a plan first, then a layout for every relationship between ideas, then
markup that a person could have written, then a check of what the audience will see.

The user should be able to give little more than the content. Defaults below cover the rest;
ask a question only when the answer changes the deck's shape (see *Inputs*).

## What a good deck does

- **It keeps the audience oriented.** Zoom exists to show where a detail belongs: the parent
  stays on screen around the child, and coming back out recalls the context. Never zoom for
  show: where a plain next slide or a click would do, use that.
- **The layout carries the logic.** Side by side means "compare". A tile beside a word means
  "this is the detail of that word". Top to bottom means "this follows" or "this refines that".
  A color means one kind of thing, everywhere. A reader who looks only at how things are
  arranged, without reading them, should be able to guess the argument.
- **One idea per view, few words.** At most three or four items visible at once. Phrases, not
  paragraphs. Say what the figures show, not every figure. Pictures, diagrams, tables and
  formulas instead of prose wherever they carry the same facts.
- **It is understood at first reading.** For every block, choose the form the audience grasps
  fastest, with almost no effort spent decoding it. Often that is not a sentence: pseudocode, a
  rule written as condition and action ("**on** receive ⟨marker⟩ **if** no snapshot yet: …"), a
  table or a formula reads faster than prose. Write prose only where the schematic form would
  be longer, because it would have to spell out details that do not matter to the point. Never
  make the reader recall or reread something else: "the same as above", "likewise" and "as
  before" are quick to read but slow to understand. Write the thing out again, or state the two
  cases together in one block.
- **The eye knows where to look.** What changes at a click is marked where it happens (a color,
  a box, a short label beside it), not described in a footer. Everything else stays still.
- **It is consistent.** One set of text sizes, three spacings (`.smallskip`, `.medskip`,
  `.bigskip`), one table look, one meaning per color, the same title placement on every slide.
- **The source reads like a document.** Elements follow one another in reading order and are
  placed relative to one another; coordinates and sizes in the markup are rare. When the content
  changes, the layout follows by itself.

## Inputs

Read what the user gives (notes, a paper, an old PDF, an outline, a list of results). Before
writing, look for what already exists:

- An existing deck or a course theme (`course.yaml`, a deck's front matter with `extends:`).
  If there is one, its colors, sizes and styles take precedence over this skill's theme, and new
  slides must look as if they had always been part of it.
- The ZoomDown documentation, if the checkout is at hand: `docs/markup.md` (compact reference),
  `docs/site/*.md` (one page per topic). The docs follow the engine's changes more closely than
  this skill: when the two disagree, follow the docs. Report engine bugs or missing features to the user with a minimal repro rather than
  working around them silently.

Directives the user may give, with the defaults when they do not:

| Directive | Default |
| --- | --- |
| audience and level | students who know the prerequisites of the topic |
| length | about one stop per minute of talk. A child costs more stops than its own clicks: the click that shows its caption, and the return to the parent when the parent has more to show after it or the child is the last. On a map with many children, `preview` on the includes shows the children and their captions from the start, which saves the caption clicks. A full proof or a run takes about one stop per sentence or step; to stay within the length, save stops elsewhere (preview a map; let a viewport move bring the next block at the same click), and say so in the report |
| aspect | 16 × 9 (`viewport: 16x9`); an existing course keeps its own |
| map | progressive: each tile shows its title just before its visit (`step=-1`) |
| theme | `assets/theme.yaml` of this skill, copied next to the deck |
| language and notation | the user's; macros for every recurring notation |

## The process

### 1. Understand the content

List the units of content: definitions, results, proofs, algorithms, examples, counterexamples,
models, assumptions. Mark each as **core** (the talk fails without it), **support** (an example,
a proof step) or **optional** (a side remark, a backup detail). Find the one message of the
talk, and keep every unit that serves it. When converting existing slides, nothing
substantive may disappear silently: encode it, nest it, split it or demote it (see
`references/patterns.md`, *Lossless compression*), and list what you dropped.

### 2. Name the relationships

For each pair of related units, say how they relate. This vocabulary covers almost everything:

| Relationship | Typical mechanism |
| --- | --- |
| B details, proves, explains or exemplifies a part of A | B is a **child** of A, its tile beside that part |
| B comes after A at the same level (next topic, phase, theorem) | **siblings**, tiles in visit order |
| B is the next state of the same picture (a run, a derivation) | **steps** on one slide, the picture fixed |
| A and B are one thread too long for a view (a long derivation, listing or run) | **one long slide** whose content runs past its bottom, the viewport moving down at clicks (`[[move-viewport]]`) |
| A and B are compared (models, algorithms, naive and improved) | **columns** side by side, parallel rows |
| A splits into cases or kinds | a **grid** of cells, one per case, with colored heads |
| B is an instance of A, or A a rule and B its run | **columns**: rule left, example right, shared colors |
| A is a claim and B refutes it | B under A, in the `bad` color with a cross |
| A is a question and B its answer | B at the next click, or in a child |
| A is an assumption or convention for a whole slide or section | a muted footnote, or stated once on the section's parent |

### 3. Build the tree

- The root is a **map** of the talk: its title, a hook (a question, a picture of the problem, a
  small drawing) and one tile per part, in visit order (left to right, top to bottom). Three to
  six parts. Each tile fills in when the talk reaches it, so the last return lands on the root
  with every tile filled in: the whole talk at a glance.
- Each part is again a map or a content slide. Keep depth to **three levels below the root**
  at most; a fourth level is rare and must be a detail on demand (a proof step, a backup).
- **A tile sits beside what it details**: next to the list item, under the term, on the branch
  of the tree, at the node of the diagram. A tile in a separate gallery says nothing about
  where it belongs.
- Prefer a click on the same slide over a child when the next thing stays on the same subject
  (the next line of a derivation, the next step of a run). Prefer a sibling over a child when B
  is not part of A.
- **A node too big for one view** but continuous (a derivation of many lines, an algorithm with
  its data, rounds and cost) stays one slide. Do not shrink its text, and do not cut it into
  children. Its content runs past the bottom edge, and `[[move-viewport: below=#x step=+]]`
  moves the view down at the clicks that need it; each new view still shows the last lines of
  the one before. On the parent it is one tall tile, and counts as one node of the plan. See `references/patterns.md`, *A long
  thread*.
- Plan the returns: by default the camera goes from one child straight to the next sibling.
  Use `force-return` only where the parent has something to say between two children.
- Write the plan as a comment at the top of the deck: one line per slide with its role and its
  pattern. It is the deck's table of contents for whoever edits it later.

### 4. Choose a pattern for each slide

Each slide has one job. Pick the pattern for its main relationship from
`references/patterns.md`. That file gives, for each pattern, when to use it, the layout, markup
rendered and checked in `assets/gallery.zd`, and its pitfalls. Then decide:

- **the visual**: a diagram, a table, an icon, a formula with named parts. A slide that is only
  text is the exception, and then it is short.
- **the clicks**: one idea per click, in reading order, revealed cumulatively (what appeared
  stays). Do not use reveals to hide an overfull slide; split it instead.
- **the colors**: which concepts recur across slides and deserve a color of their own (see
  *Color*). Decide them for the whole deck before writing any slide.

### 5. Write the markup

Start from `assets/starter.zd` and `assets/theme.yaml` (or the deck's existing theme). Follow
`references/markup.md`, the cookbook for layouts, relative placement, tiles, steps, styles and
the traps that cost time. The essentials:

- **Placement, in order of preference**: the flow (just write blocks in reading order); a
  layout (`::: columns`, `::: grid`, `::: stack`, `::: multicol`, `::: align`); a relation to
  another element or to the slide's edges (`below=#x`, `right-of=#x`, `left-aligned=#x`,
  `above=#BOTTOM`, `above-left-of=#BOTTOMRIGHT`, `#LAST`); an anchor on an anchor
  (`at=top-left:#x.bottom-right`). Use coordinates only for points inside a drawing's own frame
  (the nodes of a `::: graph`, the members of a `::: group`), and place the drawing itself by a
  relation. The one exception is the row of tiles on a map, placed by its center
  (`at=center:(8,y)`; *Alignment and spacing* below says where). Never fix a text's position by
  coordinates.
- **Sizes**: never set `font-size=` on a block. The theme's sizes are the deck's: body, headings,
  code, one `small` style, and the `title` style. When something does not fit, change the layout
  (split the slide, move a detail into a child, widen a column), never the size.
- **Spacing**: the flow's own, or `.smallskip`, `.medskip`, `.bigskip`. Give an explicit `buff=`
  only where each of the three would make things collide.
- **Titles**: every slide's title, the root's too, is its own caption: `# Title {.title
  step=-1}`. On a child, the title appears on its tile at the click before the visit, and stays
  as the slide's title. The title is not part of the flow: the flow starts below it, at the
  theme's `flow-top`. Keep titles to about 28 characters, which is what one line holds at the
  title size on a slide 16 units wide. Make them specific ("Echo: one wave", not "Algorithm").
  A claim that needs a sentence goes on the slide's first line, under the title; this skill
  calls that line the slide's *lead line*.
- **Names**: ids only where something refers to them; meaningful ones (`#claim`, `#run`).
  Styles named by meaning (`.request`, `.reply`), classes first in the braces.
- **Steps**: decks use `steps: sequential`. An element without `step` appears with the element
  before it; `step=+` puts it at the next click. An include is visited at the click after the
  element before it. An element written after an include, if it has no `step` of its own,
  appears together with the child: at the click that shows the child's caption, just before the zoom in. Give it
  `step=+` to make it appear after the visit instead. So write the slide's persistent content
  (notes, footnotes) before its includes.

**Alignment and spacing.** A deck must come out aligned without someone moving things by hand
afterwards. Near misses (two edges 0.1 apart, two baselines 0.05 apart) look like mistakes, and
the layout check reports them; get them right while writing:

- **Margins**: the title's distance from the top-left corner is the layout margin. (The title
  style is `below-right-of=#TOPLEFT` with no `buff`: a placement at a corner leaves the margin by
  itself.) The right and bottom margins equal the left and top ones. Only tiles go past them,
  with two exceptions: a picture may reach down to the bottom edge, and the content of a slide
  whose viewport moves (or of a page in a chain of pages, see `references/markup.md`) runs on
  past it. The flow starts about 0.6 below the title: `flow-top` = margin + 1.3 ×
  title size / 100 + 0.6, rounded up. That is 2.2 for the theme's title size of 80 and margin
  of 0.5.
- **One split**: every two-column slide uses the same split: `:::: columns {.split}` with no
  widths, and `gap=1` on a grid of two columns. Then every right column starts at the same x,
  the slide's middle plus the margin.
- **Frames**: a block on a frame (a `.statement` box, a framed listing) is indented by the
  frame's margin (`.inset`) and narrower by twice it (`width=14.5` on a full slide), so the
  frame's edge, not its content, lines up with the text around it. What follows is placed
  against the frame (`below=#frame left-aligned=#frame .medskip`); `references/markup.md`, Relative
  placement, gives the spacing.
- **Rows**: in a row of demos or of labeled pictures, each column keeps one left edge and each
  row's labels share a baseline: `baseline-aligned=` the first label of the row. A label under a
  picture takes both, `below=#picture baseline-aligned=#first` (no `buff`): centered under its
  picture, on the row's baseline, whatever the heights of the pictures and the letters. A block
  that must line up with blocks in both columns is written after the closing `::::`, and placed
  against blocks of either column.
- **Maps**: on a map with a single row of tiles, put the row's center at a point,
  `at=center:(8,y)`, with y halfway between the bottom of the lead line and the bottom margin.
  The row then stands in the middle of the free space, not right under the lead line with the
  bottom half of the slide empty. A shorter second row is a `::: stack {direction=right}` placed
  `below=` the first row, which centers it under the first.
- **The bottom**: a block placed at the bottom edge (a legend, a note) has at least 0.45 of free
  space between it and the content above. When the content does not leave that, cut words or
  split the slide; never shrink text.
- **Lead lines**: when a lead line wraps and leaves a word or two alone on its second line,
  shorten it until it fits on one line, or rewrite it to fill two.

### 6. Check what the audience sees

Do not hand over a deck you have not looked at.

**With ZoomDown's tools** (`open_deck`, `check`, `picture`, `sheet`, `changes`, from
`zoomdown mcp`), use them for all of this step, as `references/viewing.md` explains:

- Open the deck once.
- After each edit, call `check` (errors and layout, as text) and `changes` (pictures of only the
  stops that look different, old beside new).
- Use a sheet to look over many slides, a picture for the stop you work on, and a crop of a
  picture to read small text.
- Text costs less than pictures: until the final full look, look at what changed, not at
  everything.
- `current` says which stop the person is looking at; `show` puts a stop in front of them.

**On a long deck**, whether you use the tools or the steps below, mark the slides you work on
with `only-this`, and one of them with `start-here`. Only the marked slides are drawn, so each
check is quick. `debug` on a slide draws its frame and a dot at every unit, to read positions in
the pictures. Take all of these out before the final full look (the lint lists them as EDIT).

Without the tools, in order:

1. **Lint the source**: `python3 scripts/lint_zd.py deck.zd` flags coordinates on text, sizes on
   blocks, hex colors inside slides, long lists, wordy slides, long titles, deep trees, tiles
   without titles, arrows between tiles, and `only-this`, `start-here` or `debug` left from
   editing. It also flags two mistakes in a chain of pages: a page whose content starts under
   the part of the page before that covers it, and a page whose caption makes the camera zoom
   out between two pages.
2. **Load it**: `zoomdown check deck.zd --shots shots/` does steps 2 to 4 at once, with no
   browser tool: it loads the deck without a window (in the ZoomDown app, or in Chrome while the
   app is closed), prints the lint and the layout check's report, and saves a picture of every
   stop in `shots/`, listed in `shots/stops.txt` (the slide, its view, the source line).
   `--sheets sheets/` saves contact sheets, four slides to a picture, each at its last stop, to
   look over a whole deck at once (with `--shots` or without it). `--slides a,b` takes pictures
   of those slides only, for a fast recheck. Look at the pictures as you would at the stops. A markup
   error shows its line; fix it before anything else.

   **With a browser tool**, `zoomdown open deck.zd` shows the deck in the ZoomDown app and prints
   its address, which the browser tool can open as well (on a ZoomDown checkout, the development
   page with `?deck=path` works too). Where the `zoomdown` command is missing, lint the source,
   and say in the report that the deck was not loaded and that its stops were not seen.
3. **Run the layout check**: evaluate `scripts/layout_check.js` in the page (any browser tool
   that runs JavaScript). On the development server of a ZoomDown checkout,
   `eval(await (await fetch('/editing/skills/zoomdown-slide-design/scripts/layout_check.js')).text())`
   does it (not `?raw`, which the server turns into a module); elsewhere, paste the file's text.
   It lists texts leaving their slide, texts that overlap while both are on screen, tiles too
   small for their title, and text that appears outside the current view on a slide whose
   viewport moves. It lists the chains of pages with their problems: content of two pages
   crossing, a block cut by the next view, the camera zooming out between two pages. It gives
   the stops and views of each slide. Then come warnings on alignment and spacing, each with the
   slide, the elements and the amount:
   - EDGE: left edges less than 0.3 apart that do not match;
   - LEVEL: frames, panels, tiles or pictures side by side whose tops differ a little;
   - BASELINE: texts of one row on different baselines;
   - MARGIN: something past the right or the bottom margin (a picture may reach the bottom
     edge), or a title not at the margin;
   - CRAMPED: less than 0.45 of space above a block at the bottom edge, or less than 0.4 under a
     panel;
   - OVERLAP: a text touching an icon, a picture, a shape or a panel.

   Fix each warning, or say in the report why it stays. A warning that applies to many slides
   names them all on one line, and usually comes from one style. These warnings leave out the
   parts of drawings and the elements a click moves.
4. **Look at every stop**: step through with `window.zoomdown.player.goTo(i, false)` (the clips
   are `window.zoomdown.navigation.clips`) and screenshot each. Look at each parent at its own
   scale too: every tile must read as a landmark (a title and one recognizable visual), not as a
   blur of small text. Check the neighbors: a child's view must not show half of the next tile,
   unless the two are pages of one chain. On a slide whose viewport moves, look at every view.
5. Fix, reload, recheck the stops you changed.

**Revising a deck** ("improve the spacing and alignment"): save its geometry first,
`zoomdown check deck.zd --geometry before.json --sheets sheets/`, look at the sheets
and the warnings, fix the source (the theme's numbers, then the slides), and compare:
`node scripts/compare_geometry.mjs before.json after.json` lists what moved and by how much, so
nothing moves that should not. In the page, `scripts/geometry.js` gives the same boxes.

The full checklist is at the end of `references/patterns.md`.

### 7. Report

Give the user the tree (slides and stops), the patterns used, the colors and what each means,
anything dropped or demoted, deliberate deviations from their material, engine problems found,
and the open questions. Say what you checked and what you could not.

## Engagement

Engagement comes from content, not decoration:

- **Open with a reason to care**: a question, a puzzle, a failure story, a picture of the
  problem. It goes on the root, or in the first child.
- **Use a running example**: one small instance that comes back on several slides, always drawn
  the same way.
- **Show things happening**: a run that unfolds click by click, a formula that morphs, a message
  that travels. Animate only what changes in the subject itself, never for show.
- **Use icons as words** (a server, a cross, a clock), each with one meaning, and pictures that
  carry content. Use the hand-drawn style (`sketch=true`) for intuitions, and the normal style
  for formal statements.
- **Ask**: a quiz in a corner tile, a question with its answer at the next click.
- **Draw the proofs too**: a proof step that a picture explains gets a small diagram beside it
  (a bar cut into $q$ copies of $b$ and a remainder, two sets inside each other, the two runs an
  adversary keeps apart), in the colors of its formulas.

## Composition

The checks find collisions and near misses. What they cannot judge is whether a view looks
finished: the eye lands at once on one thing, and everything else stays quieter.

- **One focal point per view**: the visual, the statement or the step being explained. It is the
  largest or the darkest thing in the view; what supports it (notes, labels, assumptions) is
  `muted` or `small`.
- **Visuals at full size**: a diagram, a picture or a chart takes all the room it has: the
  whole column beside text, most of the width when it stands alone. A small drawing among text
  reads as decoration, and its labels are too small to read.
- **A balanced last view**: when the last view of a slide fills only its top half, enlarge the
  visual, set it beside the text instead of under it, or give the room to a picture. Empty space
  is good around one thing, not as a strip left over at the bottom.
- **Quiet emphasis**: bold for a run-in head (**Lemma.**, **Case $r \le b/2$.**) or for a word or
  two, a color for a meaning, one `statement` frame per slide at most. A whole sentence is never
  both bold and colored.
- **Drawings of one family**: every drawing of the deck has the same line width, node size,
  arrowheads and label size, in the deck's colors. Set them once with the styles of their kinds
  (`node`, `edge`, `arrow`, `line`, `rectangle`) in the front matter, not element by element.
- **Clean line ends**: a paragraph, a list item or a lead line that leaves a word or two alone on
  its last line is rephrased or given more width, and a formula stays on the line of the words
  it belongs to.

## House style

These come from the lecture decks of ZoomDown's author and from reviews of them; apply them
unless the user or an existing deck says otherwise.

- **Text sizes**: body 27, headings 40.5, code 20, one `small` 20, titles 80 (the `title` style,
  at the top-left corner). A step never changes the size of a text, and a caption has the same size
  on the tile as in the slide.
- **Openings**: a content slide opens on its title alone, its first block at the first click
  (`step=+`), so that the speaker introduces the topic before anything else is on screen. A map
  opens with its tiles already on screen.
- **Tiles**: no arrows or lines between tiles, nor from text to a tile: the zoom already shows
  the connection. No caption on the parent that repeats the child's title: the child's `step=-1`
  title is the caption.
- **Tables**: one look for the whole deck (the theme's `table` style: grey cells, white row gaps,
  black column rules, italic header cells written `| *Name* |`). A table drawn from rectangles is
  a mistake; so is an icon drawn from ellipses: use `[[icon: …]]` or an artwork.
- **Colors** by name, defined in the front matter, never hex inside slides.
- **Line breaks**: `\\` only where the line break matters; none at the end of a paragraph.
- **Prose**: succinct, plain words, no clumsy phrasing; never verbose. Say what the figures show,
  not every figure. Each sentence reads on its own: no "the same" or "as before", and no "this"
  unless what it points to is on screen.
- **Algorithms**: in pseudocode, or as schematic rules, one per event, the trigger and its
  precondition first, as `if`/`when` constructs ("**When** p receives ⟨token⟩ **and** p is
  passive: …"). Describe an algorithm in sentences only where pseudocode would be longer,
  because it would have to spell out details that do not matter to the point.

## Color

- Black text on white; color only to encode meaning or to point. Define meanings before
  writing: the theme has `term` (the object a slide is about), `good` (what works), `bad` (what
  fails), `muted` and `faded` (secondary), `pale` (quiet fills). Add the deck's own concepts
  (`crash`, `leader`, `request`) from the theme's spare hues, at most three or four.
- One meaning per color for the whole deck, on the parent and in the child alike. The same
  object keeps its color in the formula, in the diagram and in the text
  (`$\textcolor{term}{d(u)}$`, `[d(u)]{color=term}`, `color=term` on the node).
- Gray says "inherited, assumed, secondary": what a variant shares with the version before,
  standing assumptions, side remarks.
- Color is never the only cue: pair it with an icon (check, cross), a label, a position, a
  dashed line. Never say "the red node".

## References

- `references/patterns.md`: the catalog of slide and deck patterns, with markup, pitfalls and
  the final checklist. Read the patterns you are about to use.
- `references/markup.md`: the markup cookbook: layouts, relative placement, tiles, steps, styles,
  drawings, and the traps.
- `references/viewing.md`: how to look at a deck with ZoomDown's tools (`zoomdown mcp`): the loop
  of edit, check and changes, and a budget of pictures.
- `examples/euclid/`: a deck this skill wrote from a one-sentence request (a map shown at once,
  a run on a fixed drawing, two long proofs whose viewport moves). Look at it for the level of
  result to aim at.
- `references/evidence.md`: why these rules hold: published advice on scientific talks,
  multimedia learning, color and zooming presentations, and what the author's earlier zooming
  lectures do. Read it when a rule seems arguable or a case is not covered.
- `assets/theme.yaml`, `assets/starter.zd`: the theme and the skeleton of a new deck.
- `assets/gallery.zd`: every pattern, rendered; open it to see one before using it.
- `scripts/lint_zd.py`, `scripts/layout_check.js`: the two checks above; `scripts/geometry.js` and
  `scripts/compare_geometry.mjs`: the boxes of a deck, before and after a revision. `zoomdown
  check` runs them and takes the pictures of the stops when there is no browser tool.
