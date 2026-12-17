---
name: zoomdown-slide-design
description: Use for any ZoomDown presentation or .zd file, including small edits to wording, colors or spacing even when the user does not mention ZoomDown. Create a deck from a topic, notes or a paper, convert an existing talk, revise or review slides, and check the layout at each click.
---

# Design and revise ZoomDown decks

Use a zoom to show where a detail belongs. A **tile** is a miniature of a **child** slide
on its **parent**. Place the tile beside the claim, term or picture the child explains.
When the argument simply advances one step, reveal the next line on the current slide.

Keep three terms distinct. A **step** schedules a change within a slide. A **stop** is
one state in the player's sequence, including slide entries, reveals and returns. A
**view** is the part of a slide inside the viewport. Several stops can share one view.

## Start with the request

| Task | What to do |
| --- | --- |
| Create or convert a deck | Follow steps 1–7. Plan the talk before writing markup. |
| Revise a deck | Inspect the original **before editing** (step 6). Apply steps 1–5 to the requested changes, then check the result and report. |
| Make a small edit | Keep the change local. Compare the affected stops and parent tile before and after (step 6). Preserve unrelated wording, layout and timing. |
| Review only | Inspect the source and rendered deck without editing. Identify each problem by slide and stop, explain its effect and suggest a fix. |

Follow the user's instructions first, then the conventions of the existing deck and course
theme. Use the defaults below for the remaining choices. Ask a question only if the answer
would change the content or structure substantially, such as whether to include a full proof.

Resolve `assets/`, `references/`, `examples/` and `scripts/` relative to this file.
If syntax or playback differs from these examples, follow the documentation for the
installed version of ZoomDown. In a source checkout, consult `docs/markup.md` and the
relevant page in `docs/site/`.

## 1. Identify what the audience must understand

Read the supplied material. In an existing deck, check its front matter, imports and
inherited theme (`extends:`, often pointing to `course.yaml`). Before changing a shared
style, check which other slides or decks use it.

- State the main point of the talk in one sentence. Use the user's language and notation.
  For a lecture with no stated audience, assume students who know the topic's prerequisites.
- List the definitions, assumptions, claims, proof steps, algorithms and examples. Distinguish
  what the audience must learn, what helps explain it and what can wait for questions.
- When converting or revising, preserve the substance, including qualifications, bounds,
  edge cases and both directions of a proof. To save space, encode a fact in a diagram or
  formula, move a detail into a child, spread the argument over views or slides, or put
  a secondary remark in a footnote. Keep essential hypotheses visible with the claim.
- If the user asks for an abridgment, account for what you omit. If the time limit leaves
  too little room for required material, explain the tradeoff and keep the material unless
  the user agrees to cut it.

See *Lossless compression* in `references/patterns.md` for examples.

## 2. Choose how to show each relationship

Decide what the audience needs to do next. Use this table to choose the layout or action,
then read the matching pattern in `references/patterns.md`. See `assets/gallery.zd` for
working examples.

| What the audience needs | How to show it |
| --- | --- |
| Examine one part in depth | Place a child beside that part. For a theorem, keep the statement and proof outline on the parent and zoom into the difficult steps. |
| Move to the next topic at the same level | Make the topics siblings. Arrange equal tiles in visit order, left to right, then top to bottom. |
| Follow a change to one object | Keep the drawing or formula in place. Reveal or highlight only what changes at each step. |
| Continue a derivation, listing or run past the bottom of the view | Keep one slide and move its viewport (step 5). |
| Compare alternatives | Use parallel columns with matching rows. Use a table for several criteria. |
| Distinguish cases or categories | Use a grid. Give each cell a heading that names the case or states its condition. |
| Connect a definition to an instance, or rules to a run | Put the definition or rules on the left and the example on the right. Match labels and colors across the two. |
| Understand why a claim fails | Show the claim, then reveal a counterexample below it with a cross and the `bad` color. |
| Think about a question | Pause before revealing the answer. Use a child if the explanation needs its own space. |
| Recall a standing convention | State it on the section map or in a muted footnote on the slide where it applies. |

In `examples/euclid/slides.zd`, the proof that a division preserves the gcd has its own
slide. The three divisions in the run on (1071, 462) are successive states of one
computation. They share a slide, and each click updates the same drawing.

## 3. Plan the slide tree and the timing

Make the root slide a **map**, an overview of the talk. Open with a question, a puzzle,
an example of what can go wrong or a picture of the problem. Use one tile per part,
usually three to six. If you have more than six, group related parts under section maps.
Keep the main talk within three levels below the root. Reserve a fourth level for
optional details.

Choose how the audience first sees the map.

- **Progressive map (default).** Write `[[include: #proof]]`. Each tile starts empty.
  The child's `step=-1` title appears on the parent one click before the visit. Give the
  opening map content of its own so the audience has something to consider.
- **Whole map at once.** Write `[[include: #proof preview]]` to show the child's opening
  view, including its title, from the start. Use this for an index or to save caption clicks.
  The starter uses this option. Remove `preview` for a progressive map.

After a visit, the tile shows the child's final state. By default the camera moves
directly to the next sibling if nothing happens on the parent in between. It returns to
the parent for a new caption or reveal, and after the last child. To show the unchanged
parent between two visits, put `force-return` on the first of the two includes. Let the
final return show the completed map.

Budget roughly one stop per minute. Include captions, visits and returns in the count.
A full proof or run may need one click per line. To save clicks, preview a
map or reveal a block as the viewport moves. Check the actual count in step 6 and explain
any substantial difference from the planned pace.

After the YAML front matter, write the plan in an HTML comment. Give each slide one line
with its ID, purpose and pattern. Indent children under their parents. Update the plan when
you change the structure.

## 4. Write what the audience will see

Give each slide one purpose. In each view, make the current claim, visual or action the
easiest thing to see. Limit each content view to four main items or fewer.

- **Choose the shortest clear form.** Use a formula for a relation, a table for a comparison
  or a drawing for a construction. State the conclusion a figure supports. Keep text-only
  slides short. Use a sentence when a schematic version would add distracting detail.
- **Make each statement self-contained.** Replace “as before” or “likewise” with the actual
  rule, or combine the cases. For example, write “Both rounds end when all replies arrive.”
  Use “this” only when the audience can see what it refers to.
- **Write algorithms as pseudocode or event rules.** Give the trigger, condition and action
  in that order. For example, “**When** a request arrives **and** the lock is free, grant
  the request.” Show a short run alongside the rules.
- **Reuse one example.** Keep the same objects, positions and notation across slides.
  Illustrate proof steps where a drawing helps. For a division `a = qb + r`, divide a bar
  into `q` pieces of length `b` and a remainder of length `r`.
- **Reveal one idea at a time.** Follow reading order and keep earlier material visible
  while it is relevant. Highlight each change where it happens and keep the rest still.
  Animate only changes in the subject. Check that the slide still fits after the last reveal.
- **Use space deliberately.** Let diagrams and charts fill their column or most of the slide
  width. If the final view fills only the top half, enlarge the visual or put it beside the
  text. Check that the last reveal leaves the audience with the result.

### Use color and emphasis consistently

Choose the meanings of colors for the whole deck before styling individual slides. In the
supplied theme, use `ink` on white for ordinary text, `term` for the object being explained,
`good` for success, `bad` for failure, `muted` for secondary text, `faded` for inactive parts
and `pale` for fills.

Define up to four extra concept colors under `colors:` in the front matter, using the
theme's spare hues. Give each a single meaning, such as `request` or `reply`. Keep hex
values in the theme or front matter. Use the same name in text, formulas and diagrams
(`[d(u)]{color=term}`, `$\textcolor{term}{d(u)}$` and `color=term` on the node).
Pair color with a label, symbol, position or line style. Refer to a node by its name
so the audience can identify it without relying on color.

Use bold for a short label or a key phrase. Avoid making a whole sentence both bold and
colored. Reserve the `.statement` frame for at most one claim per slide. Use `sketch=true`
for informal illustrations and clean lines for formal statements.

## 5. Write the markup

For a new deck without a course theme, copy `assets/starter.zd` and `assets/theme.yaml` into
the deck folder. Rename the starter as needed and keep `extends: theme.yaml`. Replace the
sample content and choose the map behavior from step 3. For an existing deck, keep its
viewport, styles and step mode. The examples below assume the supplied 16 × 9 theme.

Consult `references/markup.md` for the syntax of each construct you use. Write blocks in
reading order. Give slides and referenced elements meaningful IDs such as `#claim` and
`#proof`. Put classes first in attribute lists. Name styles by purpose (`.request`, `.reply`)
and define macros for recurring notation.

### Titles and reveals

Write each title as a heading with `{.title step=-1}`, including the root title. Use a
specific title such as `# One round keeps the gcd {.title step=-1}`. Keep it on one line
(about 28 characters at size 80). Put a longer claim in the **lead line**, the first line
of text below the title.

The child's title doubles as its caption on the parent. Omit duplicate labels on the
parent. Use proximity to connect the tile to its subject. Never draw lines or arrows
between tiles or from text to a tile.

The supplied theme sets `steps: sequential` under `layout:`. In this mode, a block
without `step` inherits the previous step, even across columns. At the top of a slide
it appears on entry. A `step=-1` caption does not advance the count.

- Open a content slide on the title alone. Give its first content block `step=+`. On a
  map, show the opening question or picture immediately.
- Use `step=+` for the next click. Omit `step` to appear with the preceding block.
  Give distant blocks the same step number to show them together. A frame can appear
  before the text it surrounds, so give both the same step.
- Write anything that should stay visible on the parent before its includes. Write the
  includes in visit order. An include without `step` schedules the visit one step after
  the preceding element.

**Watch the first block after an include.** Without `step`, it shares the visit step.
If the child has a separate caption click, the block appears with the caption, before
the zoom. To reveal a conclusion **after** the visit, use `step=+` as in this fragment
of a parent slide.

```markdown
[[include: #proof]]

Each round preserves the gcd. {step=+}
```

The `+` shorthand requires sequential steps. In a deck with explicit steps, schedule the
visit and the conclusion separately, for example `[[include: #proof step=2]]` followed by
a conclusion with `{step=3}`.

### Placement and spacing

Try these methods in order. Stop at the first one that expresses the intended relationship.

1. **Flow.** Write consecutive blocks with a blank line between them. Use `\\` only for
   an intentional line break within a paragraph.
2. **Layout.** Use `::: columns` for parallel material, `::: grid` for cases, `::: stack`
   for a sequence, `::: multicol` for a long list and `::: align` for matching terms or
   equations. Use `::: group` to place a drawing and its labels as a unit.
3. **Relative placement.** Use `below=#claim left-aligned=#claim` for a block under a
   claim, `right-of=#run` for a neighbor and `above=#BOTTOM` for a footer. Use `#LAST`
   for the previous element in the source, skipping arrows, lines and attachments.
4. **Anchor to anchor.** Use `at=top-left:#box.bottom-right` when two particular points
   must coincide.

Use coordinates for points inside a drawing, graph nodes and times on a timeline.
Place the drawing itself by a relation whenever possible. Keep prose, headings, lists
and formulas free of coordinates. A single row of map tiles has its own centering rule below.

Keep the theme's sizes throughout. The supplied sizes are 27 for body text, 40.5 for
headings, 20 for code and `.small`, and 80 for titles. Never set `font-size=` on a block
or shrink text to fit. Rephrase, rearrange, split independent topics or move the viewport
for a continuous argument. Shorten long lines of code before the renderer scales them
down. Keep formulas with the words they qualify. If the last line contains only one or
two words, rephrase the text or widen the block.

Use the flow's normal spacing or `.smallskip`, `.medskip` and `.bigskip`. Set `buff=`
explicitly only if the named gaps cannot give the required clearance.

- **Margins.** Keep the title at the layout margin from the top left. The `.title` style
  uses `below-right-of=#TOPLEFT` without `buff`. The flow skips this caption and starts at
  `flow-top=2.2`. When designing a theme with different sizes, leave about 0.6 below the
  title. Set `flow-top` to `margin + 1.3 × title size / 100 + 0.6` rounded up to one decimal.
  Respect the same margin on all four sides. Tiles may enter the margins, pictures may
  reach the bottom, and a continuous argument may extend into the next view.
- **Two columns.** Use `:::: columns {.split}` without column widths, or `gap=1` on a
  two-column grid. The right column then starts at 8.5. To align a block with elements
  in different columns, write it after the closing `::::` and reference those elements.
- **Frames.** Align the outside of the frame with the surrounding text. Indent its
  contents by the frame's padding (0.25 for `.statement`). Use `.inset` after a block
  on the desired left edge. Subtract twice the padding from the available width,
  giving `width=14.5` for a full-width block.
  Place the next block against the frame, as in `{.medskip below=#frame left-aligned=#frame}`.
- **Rows.** Align the tops of adjacent panels or pictures. Place the first label below
  its picture and give it an ID. For each later label use `below=#picture baseline-aligned=#first`
  with its own picture ID and the first label's ID. Omit `buff`.
- **Map tiles.** Center a single row horizontally and halfway between the bottom of the
  lead line and the bottom margin. If these are at 2.6 and 8.5, use `at=center:(8,5.55)`.
  Recalculate the midpoint if the lead line wraps or a footer needs space. Center a
  shorter second row under the first with `::: stack {direction=right below=#row1}`.
- **Clearance.** Leave at least 0.45 units above a bottom note or legend and aim for
  at least 0.4 below a panel. Make room by shortening or moving content.

Set line widths, node sizes, arrowheads and labels once in the theme or deck styles.
Use the same table style throughout. With the supplied theme, write a Markdown table in
`::: element` with italic header cells (`| *Name* |`). Use `[[icon: clock]]` or an artwork
for an icon. Give each icon one meaning.

### Continuous arguments

For a long proof, listing or run, let content flow past the bottom. Move the viewport
before revealing a block outside the current view. Keep the last lines the audience
still needs in sight.

For example, if a lemma follows `#setup`, use `[[move-viewport: below=#setup step=+]]`
to scroll the setup out of sight while keeping the lemma visible. Omit `step` on the
first line of the proof to reveal it as the pan finishes. On the parent, allow space
for the full height of the resulting tile.

If the parts need separate slides, for instance because each has children, use a **chain
of pages**. These are sibling tiles that deliberately overlap. Keep the new text in the
uncovered half of each continuation. Omit the `step=-1` title on continuation pages and
keep the parent unchanged between visits so the camera pans directly. See *A long thread*
in `references/patterns.md` and *Tiles* in `references/markup.md`.

## 6. Check what the audience sees

**Before editing an existing deck**, record how it looks. For a new deck, start with the
first draft. After each save, inspect what changed, including any shifts in layout or
timing. Use the first available method below. If a check is unavailable, report the gap.

1. **Lint the source.** Check the files you changed, including imported files.
2. **Load the deck.** Fix any markup error at the reported line before judging layout.
3. **Check the layout.** Read the problems and warnings. Resolve them as described below.
4. **Inspect the stops.** Look at the actual images, including intermediate reveals.
   Repeat the checks after each fix.

### Choose a way to check the deck

**ZoomDown's assistant tools (`zoomdown mcp`).** See `references/viewing.md`. Call
`open_deck` once with the deck path. Use `check` for the text report and `stops` for the
playback order. After each save, call `check` and then `changes`. The first comparison
uses the deck as opened. Later comparisons use the previous call to `changes`. Inspect
changed, added and removed stops. If any stops remain unchecked, call `changes` again.

Use `sheet` for an overview, `picture` for one stop and `region` to enlarge small text.
These tools count stops from 1. In `picture`, `{"slide":"proof"}` selects the last stop
of `#proof` and `{"slide":"proof","step":1}` the first, even if the opening has no
numbered reveal. Use `current` to identify the slide the user is looking at. Use `show`
only when you intend to change the view in the user's window.

**Command line.** Run the examples from the deck folder. Substitute the actual deck
path for `deck.zd` and set `SKILL_DIR` to the absolute path of the folder containing
`SKILL.md`. Use a fresh output directory for each set of pictures you want to keep.

```sh
zoomdown check deck.zd --shots shots/ --sheets sheets/
```

Read the report even if the command exits successfully. A zero exit status means the
deck loaded. It may still have layout problems. Use `shots/stops.txt` to find the image
for each stop and `sheets/sheets.txt` to find the overview sheets. During editing, add
`--slides proof,example` with the actual slide IDs to limit which pictures are saved.
Remove the filter for the full check.

For a spacing or alignment revision, compare element positions and sizes. Run the first
command before editing. Read the warnings and inspect the sheets. Run the other two
commands after editing and investigate any movement you did not intend.

```sh
zoomdown check deck.zd --geometry before.json --sheets before/
zoomdown check deck.zd --geometry after.json --sheets after/
node "$SKILL_DIR/scripts/compare_geometry.mjs" before.json after.json
```

**Browser preview.** Use the address printed by `zoomdown open deck.zd` or the
development page with `?deck=path/to/deck.zd`. If the browser allows page scripts,
run the contents of `scripts/layout_check.js` in the loaded page. Use `scripts/geometry.js`
to record element positions and sizes before and after a revision. The player API uses
zero-based indices. For each index `i` in `window.zoomdown.navigation.clips`, run
`await window.zoomdown.player.goTo(i, false)` and inspect the resulting view.
If you cannot run page scripts, step through the preview manually.

**Source only.** If you cannot render the deck, review the markup and run the linter
with Python 3 if available. State that appearance and playback remain unverified.

```sh
python3 "$SKILL_DIR/scripts/lint_zd.py" deck.zd
```

The linter reads only the named files. The assistant tools and `zoomdown check` lint
the main deck when Python is available. Run the linter separately on changed `.zd`
imports, or on the main file if the report contains no lint results.

### Interpret the report

| Finding | What to check or fix |
| --- | --- |
| `OUT` or `MARGIN` | Bring the block inside the slide and its margins. Check the title offset and the outside edge of any frame. |
| `OVERLAP` | Find the stop where both elements are visible. Separate them, align the label inside its shape or correct their timing. |
| `TILE` | Check for a missing title, an arrow between tiles or a title too small to read at parent scale. Enlarge a cramped tile or group siblings into sections. |
| `VIEW` | Move the viewport earlier or reveal the block later so the entire block is visible when it appears. |
| `CHAIN` | Check the uncovered half of each page, the cut between views and any caption or parent step that interrupts the pan. |
| `EDGE`, `LEVEL` or `BASELINE` | Align left edges, tops or text baselines respectively. |
| `CRAMPED` | Restore space above the footer or below the panel. |
| `COORD`, `SIZE` or `HEX` | Replace text coordinates with a layout or relation. Move sizes and colors into named styles or the theme. |
| `TITLE`, `WORDS`, `LIST` or `TREE` | Shorten the title, reduce the prose per view, split the list or regroup the topics. |
| `EDIT` | Check for temporary `only-this`, `start-here` or `debug` flags. |

Fix problems within the requested scope. For a repeated warning, check whether one
shared style accounts for all occurrences before editing individual slides. Explain any
exception or remaining problem. For an engine bug or missing feature, give the smallest
example that shows it.

### Inspect the final result

When editing a long deck, you can speed up intermediate checks by putting `only-this`
on the slides under revision and `start-here` on one of them. This omits the other
slides and renumbers the stops. Use `debug` to see a slide's frame and unit grid.
Remove the temporary flags you added, list the stops again and check the complete deck.

- Inspect every stop. Default sheets show only the last stop of each slide. Use `sheet`
  with explicit stop numbers or the individual shots to cover intermediate states.
  Enlarge anything too small to judge.
- Check every parent at its own scale. After a visit, the tile should be recognizable
  from its title and one visual even when the body text is too small to read.
- Check the first stop of each child for pieces of neighboring tiles. The deliberate
  overlap in a chain of pages is an exception. Inspect every view of a moving viewport
  for clipped lines and missing context.
- Check the final view for balance, readable labels and a clear conclusion. Use the
  checklist at the end of `references/patterns.md`. For the reasoning behind a design
  choice, see `references/evidence.md`.

## 7. Report the result

For a full deck, summarize the tree, slide and stop counts, main patterns and color
meanings. Identify any material shortened, moved out of the main talk or omitted, and
any assumptions or open questions. For a small edit, say what changed and where.

Say which checks ran, which stops you inspected and what remains unverified. Distinguish
a successful load, a clean layout report and a visual review.
