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
  stays on screen around the child, and coming back out recalls the context. Zoom is never an
  effect, and it never replaces a plain next slide or a click.
- **The layout carries the logic.** Side by side means "compare". A tile beside a word means
  "this is the detail of that word". Top to bottom means "this follows" or "this refines that".
  A color means one kind of thing, everywhere. A reader who skims only the shapes should guess
  the argument.
- **One idea per view, few words.** At most three or four items visible at once. Phrases, not
  paragraphs. Ideas, not numbers. Pictures, diagrams, tables and formulas instead of prose
  wherever they carry the same facts.
- **It is understood at first reading.** For every block, choose the form the audience grasps
  fastest, with almost no effort spent decoding it. Often that is not a sentence: pseudocode, a
  rule written as condition and action ("**on** receive ⟨marker⟩ **if** no snapshot yet: …"), a
  table or a formula reads faster than prose. Use prose where a schematic form would add details
  that do not matter. Never make the reader recall or reread something else: "the same as
  above", "likewise" and "as before" are quick to read but slow to understand. Write the thing
  itself, or merge the two cases under one head.
- **The eye knows where to look.** What changes at a click is marked where it happens (a color,
  a box, a short label beside it), not described in a footer. Everything else stays still.
- **It is consistent.** One set of text sizes, three spacings, one table look, one meaning per
  color, the same title placement on every slide.
- **The source reads like a document.** Elements flow and relate to one another; numbers in the
  markup are rare. When the content changes, the layout follows by itself.

## Inputs

Read what the user gives (notes, a paper, an old PDF, an outline, a list of results). Before
writing, look for what already exists:

- An existing deck or a course theme (`course.yaml`, a deck's front matter with `extends:`).
  Then **its** colors, sizes and styles win over this skill's theme, and new slides must look
  native to it.
- The ZoomDown documentation, if the checkout is at hand: `docs/markup.md` (compact reference),
  `docs/site/*.md` (one page per topic). The engine changes; the docs beat this skill when they
  disagree. Report engine bugs or missing features to the user with a minimal repro rather than
  working around them silently.

Directives the user may give, with the defaults when they do not:

| Directive | Default |
| --- | --- |
| audience and level | students who know the prerequisites of the topic |
| length | about one stop per minute of talk; each child also costs its caption click and a return, so use `preview` on a big map to save the captions. A full proof or a run costs about one stop per sentence or step: save stops elsewhere (a previewed map, a pan with the first block of its view), and say so in the report |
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
| A is an assumption or convention for everything here | a muted footnote, or stated once on the section's parent |

### 3. Build the tree

- The root is a **map** of the talk: its title, a hook (a question, a picture of the problem, a
  small drawing) and one tile per part, in visit order (left to right, top to bottom). Three to
  six parts. The tiles fill in as the talk goes, and the last return lands on the root with every
  tile filled in: the whole talk at a glance.
- Each part is again a map or a content slide. Keep depth to **three levels below the root**
  at most; a fourth level is rare and must be a detail on demand (a proof step, a backup).
- **A tile sits beside what it details**: next to the list item, under the term, on the branch
  of the tree, at the node of the diagram. A tile in a separate gallery says nothing about
  where it belongs.
- Prefer a click on the same slide over a child when the scope does not change (the next line of
  a derivation, the next step of a run). Prefer a sibling over a child when B is not part of A.
- **A node too big for one view** but continuous (a derivation of many lines, an algorithm with
  its data, rounds and cost) stays one slide, not smaller text and not unrelated children: its
  content runs past the bottom edge and `[[move-viewport: below=#x step=+]]` moves the view down
  at the clicks that need it, each view keeping the end of what came before. On the parent it is
  one tall tile, and counts as one node of the plan. See `references/patterns.md`, *A long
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
  (`at=top-left:#x.bottom-right`). Coordinates only for points inside a drawing's own frame (the
  nodes of a `::: graph`, the members of a `::: group`), and then the drawing itself is placed by
  relation; the one exception is a map's row of tiles, centered on the room under the lead line
  by its center (`at=center:(8,y)`). Never fix a text's position by coordinates.
- **Sizes**: never set `font-size=` on a block. The theme's sizes are the deck's: body, headings,
  code, one `small` style, and the `title` style. When something does not fit, change the layout
  (split the slide, move a detail into a child, widen a column), never the size.
- **Spacing**: the flow's own, or `.smallskip`, `.medskip`, `.bigskip`. An explicit `buff=` only
  where a style would make things collide.
- **Titles**: every slide's title is its own caption, `# Title {.title step=-1}`, the root's
  too: on a child it shows on the tile just before the visit and stays as the slide's title, and
  on every slide the flow passes over it and starts at the theme's `flow-top`. Keep titles to
  about 28 characters: at the title size a 16-unit slide holds no more on one line. Make them
  specific ("Echo: one wave", not "Algorithm"); a claim that needs a sentence goes on the
  slide's first line, under the title.
- **Names**: ids only where something refers to them; meaningful ones (`#claim`, `#run`).
  Styles named by meaning (`.request`, `.reply`), classes first in the braces.
- **Steps**: decks use `steps: sequential`. No `step` means "with the element before", `step=+`
  the next click. An include is visited at the click after the element before it. What is
  written after an include without a step comes with its visit, at the click that shows its
  caption (a label over the tile); what should come after the visit takes `step=+`. Write the
  slide's persistent content (notes, footnotes) before its includes.

**Alignment and spacing.** A deck must come out aligned without someone moving things by hand
afterwards. Near misses (two edges 0.1 apart, two baselines 0.05 apart) look like mistakes, and
the layout check reports them; get them right while writing:

- **Margins**: the title's offset from the top-left corner is the layout margin (the title style
  is `below-right-of=#TOPLEFT` with no `buff`: a corner placement keeps the margin), the right and
  bottom margins mirror the left and the top (nothing but a tile passes them; a picture may reach
  down to the bottom edge, and a page of a chain runs on past it), and the flow
  starts about 0.6 below the title: `flow-top` = margin + 1.3 × title size / 100 + 0.6, rounded
  up, 2.2 for the theme's title of 80 at a margin of 0.5.
- **One split**: every two-column slide uses the same split, `:::: columns {.split}` with no
  widths (and `gap=1` on a grid of two columns), so that every right column starts at the same
  x, the slide's middle plus the margin.
- **Frames**: a block on a frame (a `.statement` box, a framed listing) is indented by the
  frame's margin (`.inset`) and narrower by twice it (`width=14.5` on a full slide), so the
  frame's edge, not its content, lines up with the text around it. What follows is placed
  against the frame (`below=#frame left-aligned=#frame .medskip`); `references/markup.md`, Relative
  placement, gives the spacing.
- **Rows**: in a row of demos or of labeled pictures, each column keeps one left edge and each
  row's labels share a baseline: `baseline-aligned=` the first label of the row. A label under a
  picture takes both, `below=#picture baseline-aligned=#first` (no `buff`): centered under its
  picture, on the row's baseline, whatever the heights of the pictures and the letters. Blocks lined up
  across two columns are written after the `::::`, against blocks of either column.
- **Maps**: a single row of tiles stands centered on the room under the lead line (by its center
  at a point, `at=center:(8,y)`), not right under it with the bottom half empty; a shorter second
  row is a `::: stack {direction=right}` placed `below=` the first, which centers it.
- **The bottom**: a key line or a note at the bottom edge has at least 0.45 of room above it. When
  the content does not leave that, cut words or split the slide; never shrink text.
- **Lead lines**: a lead line that wraps with a word or two alone on its second line is
  shortened until it fits on one line, or rewritten to fill two.

### 6. Check what the audience sees

Do not hand over a deck you have not looked at.

**With ZoomDown's tools** (`open_deck`, `check`, `picture`, `sheet`, `changes`, from
`zoomdown mcp`), use them for all of this step, as `references/viewing.md` explains: open the deck
once; after each edit, `check` (errors and layout, as text) and `changes` (only the stops that look
different, old beside new); a sheet to look over many slides, a picture for the stop you work on,
a crop to read small text. Text is cheaper than pictures: look at what changed, not at everything,
until the end. `current` says which stop the person looks at; `show` puts a stop in front of them.

**On a long deck**, with any of the ways below too, mark the slides you work on with `only-this`
and one of them with `start-here`: only they are drawn, so each check is quick. `debug` on a slide
draws its frame and unit dots, to read positions in the pictures. Take them all out before the
last full look (the lint lists them as EDIT).

Otherwise, in order:

1. **Lint the source**: `python3 scripts/lint_zd.py deck.zd` flags coordinates on text, sizes on
   blocks, hex colors inside slides, long lists, wordy slides, long titles, deep trees, tiles
   without titles, arrows between tiles, pages of a chain whose flow starts where the page
   before shows or whose caption breaks the pan, and `only-this`, `start-here` or `debug` left
   from editing.
2. **Load it**: serve the deck (`zoomdown serve deck.zd --no-open --port 8123`, run in the
   background; `npx --yes zoomdown` when the command is not installed; or the development page
   of a ZoomDown checkout with `?deck=path`). A markup error shows the line; fix it before
   anything else.

   **Without a browser tool**, `node scripts/check_deck.mjs deck.zd --shots shots/` does steps 2
   to 4 at once: it serves the deck, opens it in Chrome, Chromium or Edge without a window,
   prints the layout check's report, and saves a picture of every stop in `shots/`, listed in
   `shots/stops.txt` (the slide, its view, the source line). `--sheets sheets/` saves contact
   sheets, the last stop of each slide four to a picture, to look over a whole deck at once (with
   `--shots` or without it); `--slides a,b` keeps the pictures to those slides, for a fast
   recheck. It needs Node 22 or later and one of those browsers. Look at the pictures as you would at the stops. Where neither a browser
   tool nor the script can run, lint the source, and say in the report that the deck was not
   loaded and that its stops were not seen.
3. **Run the layout check**: evaluate `scripts/layout_check.js` in the page (any browser tool
   that runs JavaScript). On the development server of a ZoomDown checkout,
   `eval(await (await fetch('/editing/skills/zoomdown-slide-design/scripts/layout_check.js')).text())`
   does it (not `?raw`, which the server turns into a module); elsewhere, paste the file's text. It lists texts leaving their slide, texts that overlap while both are on
   screen, tiles too small for their title, text appearing outside the view of its click on a
   slide whose viewport moves, the chains of pages with their problems (content of two pages
   crossing, a block cut by the next view, the camera zooming out between two pages), and the
   stops and views per slide. Then come warnings on alignment and spacing, each with the slide,
   the elements and the amount: EDGE (left edges within 0.3 that do not match), LEVEL (frames,
   panels, tiles or pictures side by side whose tops differ a little), BASELINE (texts of one
   row on several baselines), MARGIN (past the right or the bottom margin, a picture excepted
   at the bottom, or a title off the margin), CRAMPED (less than 0.45 above a block at the
   bottom edge, 0.4 under a panel) and OVERLAP (a text touching an icon, a picture, a shape or
   a panel). Fix each one, or say in the report why it
   stays; a warning on many slides names them all on one line, and usually comes from one style.
   Parts of drawings, and what a click moves, are left out of these.
4. **Look at every stop**: step through with `window.zoomdown.player.goTo(i, false)` (the clips
   are `window.zoomdown.navigation.clips`) and screenshot each. Look at each parent at its own
   scale too: every tile must read as a landmark (a title and one recognizable visual), not as a
   blur of small text. Check the neighbors: a child's view must not show half of the next tile,
   unless the two are pages of one chain. On a slide whose viewport moves, look at every view.
5. Fix, reload, recheck the stops you changed.

**Revising a deck** ("improve the spacing and alignment"): save its geometry first,
`node scripts/check_deck.mjs deck.zd --geometry before.json --sheets sheets/`, look at the sheets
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
  that travels. Each animation shows a change in the subject.
- **Use icons as words** (a server, a cross, a clock), each with one meaning, and pictures that
  carry content. Use the hand-drawn style (`sketch=true`) for intuition, as opposed to the formal
  statement.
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
  opens with its tiles.
- **Tiles**: no arrows or lines between tiles, nor from text to a tile: the zoom already shows
  the connection. No caption on the parent that repeats the child's title: the child's `step=-1`
  title is the caption.
- **Tables**: one look for the whole deck (the theme's `table` style: grey cells, white row gaps,
  black column rules, italic header cells written `| *Name* |`). A table drawn from rectangles is
  a mistake; so is an icon drawn from ellipses: use `[[icon: …]]` or an artwork.
- **Colors** by name, defined in the front matter, never hex inside slides.
- **Line breaks**: `\\` only where the line break matters; none at the end of a paragraph.
- **Prose**: succinct, plain words, no clumsy phrasing; never verbose. Ideas, not numbers. Each
  sentence reads on its own: no "the same", "as before", "this" without a referent on screen.
- **Algorithms**: in pseudocode, or as schematic rules, one per event, the trigger and its
  precondition first, as `if`/`when` constructs ("**When** p receives ⟨token⟩ **and** p is
  passive: …"). Use a description in sentences only where pseudocode would be longer and full
  of details that do not matter.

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
  `scripts/compare_geometry.mjs`: the boxes of a deck, before and after a revision; `scripts/check_deck.mjs`
  runs the second one and takes the pictures of the stops when there is no browser tool.
