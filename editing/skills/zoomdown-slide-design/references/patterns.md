# Patterns: relationships between ideas and the layouts that show them

Each pattern names a relationship, says when it applies, and gives a layout with markup. The
markup is taken from `assets/gallery.zd`, where every pattern is rendered and checked; open the
gallery to see one. Snippets assume the theme (`assets/theme.yaml`): its colors (`term`, `good`,
`bad`, `muted`, `faded`, `pale`), its styles (`title`, `small`, `note`, `caption`, `on`,
`smallskip`, `medskip`, `bigskip`, `split`, `inset`, `statement`, `table`) and `steps: sequential`.

## Contents

1. Deck patterns: the map, a detail beside its anchor, peers in order, a long thread, a detail
   on a word, an aside, the return, a running example, a deck in sections
2. Relationship patterns: contrast, cases, categories, definition and example, theorem and proof,
   rules and a run, a pipeline, messages over time, a variant of the previous slide
3. Change patterns: steps on a fixed drawing, a formula rewritten, ask then answer, a claim and
   its counterexample
4. Emphasis patterns: one color one thing, naming the parts of a formula, the statement to
   remember, notation aligned, numbers in a table, pointing at a part, assumptions in a footnote
5. Lossless compression (converting existing slides)
6. Anti-patterns
7. Checklist

---

## 1. Deck patterns

### The map

**When.** The root of every deck, and the parent of every section with several parts.

**Layout.** The title, then one tile per part in visit order: a row for two or three parts, a
grid for four to six. When the tiles start empty (includes without `preview`), the opening view
also needs a hook: a question, a picture of the problem, or a one-line promise with a drawing. Every tile must read from the
parent as a landmark: the child's title (80 on the child shows at about a third of that on a
tile a third as wide) and one recognizable visual (a diagram, an icon, a table). A tile that
shows only small text is a blur.

Two ways to show the map:

- **progressive** (the default): no `preview`; each tile shows its child's `step=-1` title just
  before the visit, so the map fills in as the talk goes. Each such caption costs a click. The
  tiles are empty at first, so the root's opening view needs content of its own besides the
  title: the hook (a question, a picture of the problem, a one-line promise with a drawing), or
  the map becomes a title on a blank page.
- **at once**: `preview` on the includes; the whole map is visible from the start, which suits a
  section index or the opening of a long talk. A `step=-1` caption on a previewed child is shown
  from the start and costs no click.

```markdown
::: slide {#gallery}
# Slide patterns {.title step=-1}

*One relationship between ideas, one layout that shows it.*

<!-- A single row of tiles, centered in the free space under the lead line (from 2.6 to the bottom margin, 8.5). -->
::: grid {columns=4 gap=0.5 at=center:(8,5.55)}
[[include: #structure preview]]
[[include: #relations preview]]
[[include: #change preview]]
[[include: #emphasis preview]]
:::
:::
```

The **lead line** is the slide's first line of text, under the title (here, the italic
sentence). On a map with a **single row of tiles**, put the row's center at a point,
`at=center:(8,y)`, with y halfway between the bottom of the lead line and the bottom margin. The
row then stands in the middle of the free space, not right under the lead line with the bottom
half of the slide empty. A **shorter second row** is centered under the first: write the first
row as a `::: stack {#row1 direction=right gap=0.5}` (or a grid), and the second as a stack
placed `below=#row1`. Like every direction, `below=` centers the element on the other axis, so
the second row comes out centered under the first.

The root map, the deck's front page, can also be a **concept map**: the title's key word
splitting into its readings or kinds, with the tiles under each branch. It can also be a hub: the
central concept with its components around it, each a tile.

The talk ends where it began: the last return lands on the root, every tile now filled in with
the last view of its slide, the whole talk at a glance.

**Pitfalls.** More than six tiles on one map: group them into sections. Tiles of different
sizes for peers: the larger looks more important. A map whose tiles are all text: give each
child one visual, which its tile keeps once visited. A lead line that wraps with a word or two alone on its
second line: shorten it to one line, or rewrite it to fill two.

### A detail beside its anchor

**When.** B proves, explains, details or exemplifies one part of A (a claim, a list item, a
term, a node).

**Layout.** The tile sits right beside that part: in a column next to the claim, right of the
list item, under the term. The child's title says what it is ("Proof idea").

```markdown
::: slide {#overview-detail}
# A tile beside its claim {.title step=-1}

:::: columns {.split}
::: column
**Theorem.** Every connected graph has a spanning tree. {#claim}

The proof is one zoom away, next to the claim it proves. {.note .medskip}
:::
::: column
[[include: #proof-idea]]
:::
::::
:::
```

For a list whose items each have a detail, place each tile against its item:
`[[include: #echo right-of=#item-echo]]`, or make the list a `::: grid {columns=2}` of item,
tile, item, tile.

**Pitfalls.** No arrow from the claim to the tile: the zoom shows the link. Text written after
the include, if it has no `step` of its own, appears with the visit: at the click that shows the
tile's caption (sequential steps). Give `step=+` to what should come after the visit, and write
the slide's persistent text first.

### Peers in order

**When.** Parts at the same level, visited one after the other (the phases of an algorithm, the
sections of a chapter).

**Layout.** A row or a grid of equal tiles, in visit order, left to right then top to bottom.
Numbering the titles ("1. Partition", "2. Merge") makes the order explicit when it matters.

```markdown
::: grid {columns=3 gap=0.6}
[[include: #contrast preview]]
[[include: #cases preview]]
[[include: #categories preview]]
[[include: #definition-example preview]]
[[include: #rules-run preview]]
[[include: #pipeline preview]]
:::
```

**Pitfalls.** The camera goes from one sibling straight to the next; if the parent should be
seen between two of them (to recall the plan), put `force-return` on the first one's include.

### A long thread

**When.** One node of the plan holds more than a view can (a derivation of many lines, an
algorithm with its data, its rounds and its cost, a long run of an example, a list of many
items), yet it is one continuous thread: cut into topics, it would lose its flow, and shrunk
into one view, it would be unreadable. The author's lectures use it often for long sections.

**Layout.** One slide whose content goes on past its bottom edge, and `[[move-viewport]]` at
the clicks where the audience has read to the bottom, as a page is scrolled: each view keeps the
end of what came before above what is new. On the parent the slide is one tall tile, the whole
thread as a page, which the camera's return to the parent shows whole.

- Move by what the audience has just read: `below=#x` moves the view down until #x is just out
  of sight above it; `top-aligned=#y` moves it until #y is at the top. Give the move `step=+`; what follows it without a step
  appears with it, after the pan, inside the new view.
- Never let a block appear outside the view of its click, or cut by its edge: the layout check
  reports it (VIEW). Move first, then show.
- A box drawn around #x (`[[box]]`, `.statement`) reaches past #x's own box, so with `below=#x`
  and no `buff`, the box's lower edge stays visible at the top of the next view. Give the move a
  `buff` larger than the box's margin, or move below the block written after #x.
- On such a slide, `#TOP`, `#BOTTOMLEFT` and the slide's other edge and corner names refer to
  the view shown at the click where the element appears, so a footnote or a cue placed
  `above-right-of=#BOTTOMLEFT` stays in view. `[[move-viewport: at=top-left:#VIEWPORT.left]]`
  moves the view down by half its height.
- On the parent, the include's `width` is the first view's width and the tile is as tall as the
  thread: give it a column of its own, or room below. What is placed `below=` the tile goes under
  the whole thread.
- In practice, move the view down, because the flow runs down. A move `right-of=#x` works too,
  but the flow does not reach content further right, so place that content by relations.

```markdown
::: slide {#long-thread}
# A long thread {.title step=-1}

**Claim.** $1 + 2 + \dots + n = \frac{n(n+1)}{2}$ {#claim}

Write the sum twice, the second time backwards: {.bigskip step=+}

$$ \begin{aligned} S &= 1 + 2 + \dots + n \\ S &= n + (n-1) + \dots + 1 \end{aligned} $$ {step=+}

[[move-viewport: below=#claim step=+]]

Add them column by column: each column sums to $n+1$. {#add .bigskip}

$$ 2S = \underbrace{(n+1) + (n+1) + \dots + (n+1)}_{n \text{ columns}} = n(n+1) $$ {step=+}

[[move-viewport: top-aligned=#add step=+]]

Halve: {.bigskip}

$$ S = \frac{n(n+1)}{2} \qquad \blacksquare $$ {step=+}

The same trick sums any arithmetic sequence. {.note above-right-of=#BOTTOMLEFT step=+}
:::
```

and on the parent, a tall tile in a column of its own:

```markdown
:::: columns {gap=0.6}
::: column {width=2fr}
::: grid {columns=2 gap=0.6}
[[include: #overview-detail preview]]
…
:::
:::
::: column
[[include: #long-thread preview width=4.8]]
:::
::::
```

**Variant: pages that are slides of their own.** Sometimes the parts must be separate slides: a
row of stages read across, or parts with children of their own. Then make each part a child
slide, here called a page. Give the pages one size and include them as a chain of siblings, each
starting halfway along (or down) the one before. The camera pans from page to page, as it moves
along a long slide:

- place each page's top-left corner on the middle of the top edge of the page before
  (`at=top-left:#page.top`); for a chain that goes down, use the middle of its left edge
  (`.left`). Either way, each page overlaps half of the one before;
- every page after the first starts its flow past its own middle plus the margin (`flow-left=8.5`
  on 16 × 9; `flow-top=5` in a chain that goes down) and has no `step=-1` caption, which would make the camera zoom
  out between two pages; a plain heading in its flow may name its part;
- nothing of the parent changes between two pages (text after the chain takes `step=+`), and
  `force-return` on the last page's include when other tiles follow.

```markdown
[[include: #parse-1 width=5]]
[[include: #parse-2 at=top-left:#parse-1.top width=5]]
[[include: #parse-3 at=top-left:#parse-2.top width=5 force-return]]

A thread that reads across: each view shows the last stage beside the next one. {.note .bigskip step=+}
```

```markdown
::: slide {#parse-2 flow-left=8.5}
# Tree

::: graph {scale=1.1 node-radius=0.32 .medskip}
m (1.2,0) "$\times$"
two (0,1.3) "2"
p (2.4,1.3) "+"
…
:::
:::
```

**Pitfalls.** A long thread is one node of the plan: keep it to three or four views; a longer one
is a section of its own. In a chain that goes right, the first page's title, at the title size,
must fit in the page's left half (about 13 characters on a 16-wide slide). `layout_check.js` lists the views of each
slide and the chains of pages, and reports text appearing outside its view, content of two pages
that crosses, a block cut by the next page's view, and a camera that zooms out between pages.

### A detail on a word

**When.** A single word or phrase of the parent's text opens onto its detail (a term in a table
row, an item in an example list). The author's earlier zooming lectures used it often.

**Layout.** The tile sits on or right next to the word, and the child's title repeats the word
exactly, so the zoom reads as diving into it. Place the tile relative to the word's text
(`at=top-left:#row.bottom-left`, `right-of=#row`), never by coordinates.

**Pitfalls.** A title wider than the tile is cut: keep such titles to one or two words. Do not
also leave a caption on the parent: the word itself is the caption.

### An aside in a corner

**When.** Optional material: a backup proof, a historical remark, a quiz, details for questions.

**Layout.** A small tile in a corner (`above-left-of=#BOTTOMRIGHT`), visited last or skipped in
a short version of the talk (`[[skip-next: step=N]]` on the click before it).

```markdown
::: slide {#aside}
# An aside in a corner {.title step=-1}

The main claim fills the slide: **sorting $n$ keys by comparisons needs $\Omega(n \log n)$ of them.**

Assumes distinct keys; ties change nothing. {.caption above-right-of=#BOTTOMLEFT}

[[include: #aside-detail width=3.6 above-left-of=#BOTTOMRIGHT]]
:::
```

### The return

**When.** After a child, the parent should continue the argument (the next step of a proof that
used the lemma, the next phase).

**Layout.** The parent's next element, with `step=+`, comes at the click after the visit; the
camera zooms back out for it. The parent's own text takes the argument on from the child
("Hence …").

### A running example

**When.** One example threads through several slides (the same network, the same formula, the
same program).

**Layout.** Draw it once and reuse it: define a `::: component net {…}` whose parameters are
what varies, and use it as `[[net: id=… highlight=…]]`, always at the same scale and in the same colors, so the audience
recognizes it at a glance. Highlight what changes from one slide to the next (a color, a blob),
not the whole drawing.

### A deck in sections

**When.** A long lecture (more than about 25 stops).

**Layout.** The root map holds three to six section tiles; each section is a map of its own
slides. The camera returns to the root only between sections, which is when the audience
should see the plan again. Keep each section self-contained: recall the notation it needs on its
first slide, since the parent's text is off screen.

---

## 2. Relationship patterns

### Contrast: two things side by side

**When.** Two models, two algorithms, naive and improved, before and after, theory and practice.

**Layout.** Two columns with parallel structure: the same kind of head, the same rows in the
same order, so the eye compares row by row. The columns are the deck's one split,
`:::: columns {.split}`, so the right column starts where it does on every other slide. Each side has its color and an icon; the head is in
that color. For three or more items against three or more criteria, use a table instead. Gray
marks what a variant shares with the one before (inherited assumptions), black what is new.

```markdown
:::: columns {.split}
::: column
[[icon: clock size=1 color=sync]]

**Synchronous** {color=sync .smallskip}

- known bound on delays
- rounds, in lockstep
- timeouts detect crashes
:::
::: column
[[icon: question size=1 color=async]]

**Asynchronous** {color=async .smallskip}

- no bound on delays {step=+}
- events, in any order
- a slow process looks crashed
:::
::::
```

**Pitfalls.** Unequal rows: if one side has a point the other lacks, say so ("no bound" against
"known bound"), do not leave a hole. Red against green as the two sides: pick two hues that
color-blind viewers tell apart (the theme's spare hues).

### Cases

**When.** A proof by cases, a case analysis in an algorithm, the outcomes of a test.

**Layout.** The claim on top; a grid with one cell per case, each with a colored head stating
its condition; the conclusion under the grid, at the click after the last case. When a case
needs more than two lines, its cell holds a tile instead, under its head.

```markdown
**Claim.** $n^2 - n$ is even for every integer $n$.

:::: grid {columns=2 gap=1 .medskip}
::: group {step=+}
**$n$ even** {color=term}

$n = 2k$, so $n^2 - n = 2(2k^2 - k)$.
:::
::: group {step=+}
**$n$ odd** {color=term}

$n = 2k+1$, so $n^2 - n = 2(2k^2 + k)$.
:::
::::

In both cases the result is twice an integer. {.medskip step=+}
```

A long case analysis with conditions and consequences is an aligned block, one row per case:
see *Notation aligned*.

### Categories

**When.** A definition with several kinds, a classification, a taxonomy, the components of a
model.

**Layout.** A grid of cells, one per category, each with an icon, the term in its color and a
one-line gloss. The colors introduced here mark the same categories for the rest of the deck. A
hierarchy (kinds of kinds) is a tree: a `::: graph` with the categories as nodes, or a branching
drawn with lines, with tiles under the leaves.

```markdown
A process may fail in three ways, each harder to tolerate than the one before:

:::: grid {columns=3 gap=0.6 justify=center .medskip}
::: group
[[icon: cross size=0.9 color=crash]]

**Crash** {color=crash}

stops for good
:::
::: group
[[icon: warning size=0.9 color=omission]]

**Omission** {color=omission}

loses messages
:::
::: group
[[icon: bolt size=0.9 color=bad]]

**Byzantine** {color=bad}

does anything
:::
::::
```

**Pitfalls.** More than six categories in one grid: group them. Icons used as decoration: each
icon should mean the category, and mean it again wherever it reappears.

### Definition and example

**When.** Any definition that a picture or a small instance can make concrete.

**Layout.** Two columns: the definition (the term in bold, the defined object in `term` color),
and the smallest example that shows every condition, with the defined parts drawn in the same
color.

```markdown
:::: columns {.split}
::: column
A **spanning tree** of a connected graph $G$ is a tree that contains [every node]{color=term} of $G$ and only edges of $G$.
:::
::: column
::: graph {scale=1.3 node-radius=0.18}
a (0,0) {fill-color=term fill-opacity=1 color=term}
b (2,0) {fill-color=term fill-opacity=1 color=term}
c (4,0) {fill-color=term fill-opacity=1 color=term}
d (1,1.8) {fill-color=term fill-opacity=1 color=term}
e (3,1.8) {fill-color=term fill-opacity=1 color=term}
a -- b {color=term stroke-width=5}
b -- c {color=faded}
a -- d {color=term stroke-width=5}
d -- e {color=faded}
b -- e {color=term stroke-width=5}
c -- e {color=term stroke-width=5}
:::
:::
::::
```

When several nodes or edges share attributes, a style holds them (`tree-node: fill-color=term
fill-opacity=1 color=term`) and the graph names it (`::: graph {node=tree-node}`).

### Theorem and proof

**When.** A result with a proof worth showing.

**Layout.** The statement in the `statement` box on the parent; the proof's skeleton as a few
lines revealed one per click ("Induction on $n$", "Base", "Step"); each step that needs detail
has its tile beside it, visited at its click. The proof's structure is the slide; the details
are one zoom away, as in a hierarchical proof. A step that a picture explains gets a small
diagram beside it, in the colors of its formulas. Name results ("Lemma (merge)"), do not number
them.

```markdown
**Theorem (FLP).** No deterministic algorithm solves consensus in an asynchronous system with one crash. {#thm .inset .bigskip width=14.5}

[[box: #thm, .statement]]
```

**Pitfalls.** The whole proof on one slide. A lemma proved before the audience knows why it is
needed: state the theorem first, then zoom into the lemma from the step that uses it.

### Rules and a run

**When.** An algorithm or protocol: its rules, then what they do on an example.

**Layout.** Two columns. On the left go the rules: five to eight short lines, numbered or as
compact pseudocode. Each rule starts with its trigger and precondition, as in "**on** receive m
**if** passive: …". Write a rule as a sentence only where pseudocode would be longer, because it
would have to spell out details that do not matter to the idea. On the right goes a small
example whose state changes at each click. Use
one color per kind of action, the same in the rules and in the run (a request in `term`, a
reply in `good`). Keep the example fixed; color or add only what changes.

```markdown
:::: columns {.split}
::: column
**Echo**

1. The initiator sends to all neighbors.
2. A first message makes its sender the parent; forward to the others.
3. When all neighbors answered, reply to the parent.
:::
::: column
::: graph {#run scale=1.4 labels=true node-radius=0.3}
i (0,0)
p (2.5,0)
q (1.25,2)
i -- p {color=faded}
i -- q {color=faded}
p -- q {color=faded}
i -> p {color=term step=+}
i -> q {color=term}
p -> q {color=term step=+}
q -> i {color=good bend=-35 step=+}
p -> i {color=good bend=35}
:::
:::
::::
```

Messages between processes over time are a timeline (*Messages over time*). A long run is a
child ("A run on a ring"), so the rules stay on the parent.

### A pipeline

**When.** Stages in order: a request through a system, a compiler's phases, a data flow.

**Layout.** A row of icons or boxes, left to right, with labeled arrows between them; one click
per stage when the order matters.

```markdown
::: stack {#flow direction=right gap=2.2 align=center .bigskip}
[[icon: user #client size=1.3 label="client"]]
[[icon: server #web size=1.3 label="web server"]]
[[icon: database #store size=1.3 label="store"]]
:::

[[arrow: #client -> #web, label="request"]]
[[arrow: #web -> #store, label="query", step=+]]

Each stage sees only its neighbors. {.note .bigskip step=+}
```

Arrows between elements of a slide are fine; arrows between tiles are not.

### Messages over time

**When.** Processes exchanging messages: protocols, distributed algorithms, causality.

**Layout.** A timeline; one message per line, revealed in order; replies in their own color.

```markdown
::: timeline {processes="p q r" length=10 spacing=1.1 .medskip}
p@1 -> q@3 "request"
p@1 .. p@9 "waits" {dashed=true step=+}
q@4 -> r@6 "forward" {step=+}
r@7 -> p@9 "reply" {color=good step=+}
:::

Time flows right; each arrow is one message. {.note .bigskip}
```

A stretch of a lifeline drawn its own way (`p@1 .. p@9 "waits" {dashed=true}`) shows a process
waiting, blocked or crashed; with a step it changes at its click, the lifeline plain until then.

`direction=down` makes time flow down, for tall diagrams beside a text column. Events, crosses
and labels go inside the block (`q@5 "decides"`, `[$\times$]{at=center:q@5}`), so they move
with it.

### A variant of the previous slide

**When.** The next model weakens an assumption, the next algorithm fixes a problem of the
previous one.

**Layout.** The same template as the previous slide (same columns, same rows, same drawing):
gray for what is inherited, black or color for what changes, and the problem that motivates the
change struck through or marked in `bad` once it is solved. The audience sees the difference
instead of reading two slides.

---

## 3. Change patterns

### Steps on a fixed drawing

**When.** Successive states of one picture: the phases of a run, the parts of a structure, a
construction. This is a click, not a zoom: the scope does not change.

**Layout.** The drawing never moves; each click adds a highlight (a blob, a colored edge, a
label) where the change is, and a short text beside the drawing names it in the same color.

```markdown
::: graph {#g x=1 y=3.4 scale=1.6 labels=true node-radius=0.32}
a (0,0)
b (2,0)
c (4,0)
d (1,2)
e (3,2)
a -- b
b -- c
a -- d
d -- e
b -- e
c -- e
:::

[[blob: #g.a #g.b #g.d, color=term fill-opacity=0.08 step=+]]
[[blob: #g.c #g.e, color=good fill-opacity=0.08 step=+]]

::: stack {at=top-left:#g.top-right dx=1.6 width=6}
The drawing never moves.

Each click marks a part: [first the left cluster]{color=term}, [then the right one]{color=good}.
:::
```

Here the graph's `x`, `y` place its own origin: the drawing's points need a frame, and the text
beside it is placed against the drawing, not by coordinates.

### A formula rewritten

**When.** A derivation where each line replaces the previous one, an equation simplified.

**Layout.** The new form takes the place of the old one through a morph, so the eye follows the
terms; or the lines stack down, aligned on `=`, one per click, when the audience needs to see
the whole chain.

```markdown
$$ (a+b)^2 $$ {#before .bigskip}

$$ a^2 + 2ab + b^2 $$ {#after at=top-left:#before.top-left step=+}

[[transform: #before -> #after]]
```

**Pitfall.** A morph moves the symbols the two forms share; when they share few, it scrambles
instead of explaining. Then a crossfade reads better: `[[hide: #before step=+]]` and `#after`
with the same step.

### Ask, then answer

**When.** A question the audience should think about for a moment; a quiz.

**Layout.** The question in bold; the answer at the next click, in `good`, under it. A longer
answer goes into a child ("Quiz: complexity?" as the tile, the answer inside).

```markdown
**How many edges does a tree with $n$ nodes have?**

$n - 1$: each node but the root has one edge to its parent. {.bigskip color=good step=+}
```

### A claim and its counterexample

**When.** A plausible statement that fails; a misconception.

**Layout.** The claim with a question icon, then at the next click the counterexample in a row
with a cross icon, the failing value in `bad` and the right one in `good`.

```markdown
[[icon: question size=0.8 color=muted]]

**Claim:** a greedy choice of coins always gives the fewest coins. {right-of=#LAST}

::: stack {direction=right gap=0.4 align=center .bigskip step=+}
[[icon: cross size=0.8 color=bad]]

Coins 1, 3, 4 and the amount 6: greedy takes [4 + 1 + 1]{color=bad}, but [3 + 3]{color=good} is fewer.
:::
```

---

## 4. Emphasis patterns

### One color, one thing

**When.** A formula talks about parts of a drawing, or a definition about parts of an example.

**Layout.** Each symbol takes the color of what it denotes in the drawing; a small label under
the drawn part repeats the symbol.

```markdown
$$ \dist(v) = \min_{u} \big( \textcolor{term}{\dist(u)} + \textcolor{good}{w(u,v)} \big) $$

::: graph {#sp scale=1.6 labels=true node-radius=0.3 .medskip}
s (0,0)
u (2.5,0) {color=term}
v (5,0)
s -- u
u -> v "w(u,v)" {color=good}
:::

[$\dist(u)$, known]{.small color=term below=#sp.u}
```

### Naming the parts of a formula

**When.** A formula whose terms each mean something (a recurrence, a bound, a cost).

**Layout.** The formula in pieces, in a row; a brace with a short name under each piece that
matters, revealed in the order you explain them.

```markdown
::: stack {#parts direction=right gap=0.15 align=center .bigskip}
$T(n)$

$=$

$2\,T(n/2)$ {#halves}

$+$

$\Theta(n)$ {#merge}
:::

[[brace: #halves, label="two halves"]]
[[brace: #merge, label="merging", step=+]]
```

### The statement to remember

**When.** The one definition or theorem of the slide that the audience must keep. At most one
box per slide; boxes everywhere mean nothing.

```markdown
**Theorem (FLP).** No deterministic algorithm solves consensus in an asynchronous system with one crash. {#thm .inset .bigskip width=14.5}

[[box: #thm, .statement]]
```

### Notation aligned

**When.** A glossary of symbols, "term = gloss" definitions, cases with a condition column and a
consequence column.

```markdown
::: align {gap=0.5}
$N$ && the number of processes
$E$ && the number of channels
$D$ && the diameter of the network
:::
```

Rows of one `::: align` share their columns even when other blocks stand between them, and each
row may have its own `step`.

### Numbers in a table

**When.** A comparison of several items on several criteria. Show the ideas the numbers
support, not every number.

```markdown
::: element {.medskip}
| *Algorithm* | *Messages* | *Time* |
| --- | --- | --- |
| Echo | $2E$ | $O(N)$ |
| Tarry | $2E$ | $O(E)$ |
| DFS | $2E$ | $O(N)$ |
:::
```

The theme's `table` role style gives every table the deck's look; write the header cells in
italics (`*Algorithm*`).

### Pointing at a part

**When.** You speak about one part of what is on screen and want every eye on it.

**Layout.** An effect on that part at the click where you talk about it (`circumscribe`,
`indicate`), or a highlight that stays (a blob, a color change with `[[animate: #x, step=+,
color=term]]`). Never a moving camera.

```markdown
$$ \sum_{k=1}^{n} k = \frac{n(n+1)}{2} $$ {#sum .medskip}

[[effect: circumscribe #sum, step=+, color=term]]
```

### Assumptions in a footnote

**When.** Standing assumptions, conventions, references: true for the whole slide, not the
point of it.

**Layout.** One `caption` line at the bottom-left corner, written before any include of the
slide so that it shows from the start:

```markdown
Assumes distinct keys; ties change nothing. {.caption above-right-of=#BOTTOMLEFT}
```

An assumption that holds for a whole section is said once, on the section's parent.

---

## 5. Lossless compression (converting existing slides)

When the source is an existing lecture, every definition, hypothesis, edge case, bound, example,
remark and proof idea is load-bearing. Reduce text with four operations only, and list anything
you leave out:

1. **Encode** it visually or symbolically: a diagram, a label on the drawing, a table, a formula
   that carries the same facts as the prose.
2. **Nest** it: move subordinate detail (a derivation, an example, a case, a subroutine) into a
   child beside what it details.
3. **Split** it: spread sequential material over clicks, sibling slides or the views of one long
   slide (*A long thread*) instead of trimming it.
4. **Demote** it: secondary caveats, conventions and references go to a muted footnote.

Refactoring triggers:

- a paragraph explaining an algorithm: a few rules plus a run on a small example;
- a long verbal definition: a formula or a compact statement plus an annotated example;
- bullets comparing models: two columns, or a table with every criterion;
- a theorem with a long proof: statement and skeleton on the parent, details in children;
- bullets describing a diagram: labels on the diagram itself;
- too many concepts on one slide: a map with children, or siblings, or clicks;
- one long derivation, listing or run that fills more than a view: one long slide whose viewport
  moves.

## 6. Anti-patterns

- **Walls of text**, or text the presenter will read aloud.
- **Bullets more than four deep or more than four long**, nested lists hiding cause and effect.
- **Topic-label titles** ("Results", "Algorithm") where a specific one fits.
- **Gratuitous zoom**: a child for one sentence, a tree deeper than three levels, camera moves
  that mean nothing, tilted tiles or text.
- **Unreadable maps**: tiles showing only small text; tiles of the same rank in different sizes.
- **Views without a landmark**: a view of a long thread showing only the tail of a paragraph; a
  map whose tiles start empty, with no hook beside them.
- **Clipped or crowded edges**: text leaving its slide (it shows in the parent's view), a
  neighbor tile peeking into a child's view, a title wider than its tile.
- **Arrows between tiles, parent captions repeating a child's title.**
- **Decorative pictures, memes and icons** that carry no content.
- **Reveals used for suspense** or to hide an overfull slide.
- **Color as the only cue**, red against green, more than four hues, a color whose meaning drifts.
- **Labels far from what they label**: a legend or a footer describing a drawing.
- **Mixed examples**: a demonstration that changes several things at once (shape, color and
  fill together), so the reader cannot tell which setting does what.
- **Hand placement**: `x=`/`y=` on text, a column of blocks each with its own coordinates, a
  `font-size=` on a paragraph to make it fit.
- **A long thread squeezed or chopped**: smaller text to fit one view, or a continuous
  argument cut into unrelated children; let it run past the bottom and move the viewport.
- **Unrelated things in a row**: proximity says "related" and order says "sequence"; separate
  what is not a sequence with space, a drawn line or a heading.
- **Near misses** (EDGE, LEVEL, BASELINE): two left edges 0.1 apart, a title at 0.5 over text
  at 0.65, two framed listings side by side whose frames' tops differ, labels of one row on two
  baselines. Edges that almost match look like mistakes: make them match.
- **Frames sticking out** (EDGE, MARGIN): a box or a framed listing placed at the text's left
  edge, so that its frame sticks out past the column by the frame's margin. Indent the framed block by the margin (`.inset`).
- **A different split on every slide**: right columns at 6.9 here, 8.4 there. Use `.split`.
- **Off the margins** (MARGIN): a title off the layout margin, a block past the right margin, a
  last line that runs into the bottom margin.
- **Crowded bottom** (CRAMPED): content ending just above a block placed at the bottom edge
  (a legend, a note), or text squeezed under a panel. Cut words or split; never shrink the text.
- **Touching** (OVERLAP): a label touching an icon, a picture or a shape it is not inside.
- **A map's row stuck under the lead line**, the bottom half of the slide empty; a shorter second
  row starting at the left.
- **A widow in a lead line**: a word or two alone on its second line.

## 7. Checklist

Before handing over a deck:

- [ ] The plan comment at the top matches the deck.
- [ ] The root is a map; every parent shows where each child belongs; depth at most three.
- [ ] Every tile reads as a landmark from its parent (title and one visual).
- [ ] Every slide has one job, a short specific title (about 28 characters at most), at most
      three or four items visible at once; content slides open on their title alone.
- [ ] Every view has one focal point; drawings and pictures fill the room they have; no last view fills only
      the top half of its slide; no word or two alone on the last line of a paragraph.
- [ ] Every relationship has its layout (columns for contrast, grid for cases and kinds, tile
      beside its anchor for detail, a moving viewport for a thread longer than a view).
- [ ] Colors: defined once by meaning, at most three or four concept hues, never the only cue.
- [ ] No `font-size=` on blocks, no hex colors in slides, no coordinates on text; spacing by
      the three skips.
- [ ] Clicks reveal in reading order, cumulatively; what changes is marked where it changes.
- [ ] `lint_zd.py` is clean or every warning is deliberate.
- [ ] The deck loads; `layout_check.js` reports no OUT, OVERLAP, VIEW or CHAIN.
- [ ] Margins: every title at the layout margin from the corner, nothing but tiles past the right
      margin, the flow starting about 0.6 below the title (`flow-top`); MARGIN reports none.
- [ ] Left edges that should match do (EDGE): titles, text, panels (framed blocks indented by the
      frame's margin), tiles; one split for every two-column slide (`.split`).
- [ ] Side by side, frames and pictures share their top (LEVEL), and each row's labels share a
      baseline (BASELINE: `baseline-aligned=` the first).
- [ ] At least 0.45 of free space above a block at the bottom edge (a legend, a note), and 0.4
      under a panel (CRAMPED); no text
      touching an icon, a picture or a shape (OVERLAP).
- [ ] A map's single row of tiles centered in the free space under the lead line; a shorter second row
      centered under the first; no lead line with a word or two alone on its second line.
- [ ] Every warning of the layout check fixed, or explained in the report.
- [ ] Every stop was looked at, parents at their own scale too.
