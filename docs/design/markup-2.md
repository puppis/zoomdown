# ZoomDown markup 2: design

Status: proposal, 2026-11-29. Phases A (§5), B (§2, §3), C (§4), D (§6) and F (§8) are
implemented; the rest is not yet. It answers the five proposed
improvements (containers, layouts, syntax, components, unifying abstractions) with a concrete
model, concrete syntax, a migration path and a list of decisions to take before any code is
written. Numbers of uses come from the thirteen Distributed Systems decks and the tour.

## 1. Where the dialect stands

The markup grew one construct at a time, and each container carries rules of its own:

| Construct | Own coordinates | Own namespace | May contain | Members step on their own | Other rules |
| --- | --- | --- | --- | --- | --- |
| `::: slide` | yes (canvas, flow) | yes | anything | yes | top level only; placed by `[[include]]` |
| `::: group` | yes (origin, flow) | yes (`g.a`) | elements, shapes, connections, groups | **no** | no includes, subslides or actions inside; members cannot see outside; no `#TOP`… inside |
| `::: element` | no | no | exactly one block | n/a | a wrapper for attributes a trailing `{…}` cannot hold |
| `::: align` | no | no | text rows, anything | yes | `&&` columns shared by its texts |
| `::: tiles` | no (grid of the slide) | no | includes only | line by line | verdicts, sizes from the container |
| `::: graph` | scaled (`x`, `y`, `scale`) | yes (`g.A`) | node and edge lines, elements | line by line | a line syntax of its own; roles `node`, `edge` |
| `::: timeline` | its own (time axis) | yes | message and event lines | line by line | `p@t` points; roles `lifeline`, `process`, `message`, `event` |
| `::: notes`, `::: styles`, `::: snippet` | none | none | text, style lines, markup | n/a | not elements |

Besides containers, the syntax has special forms that a general rule could replace:

| Special form | Uses (decks / tour) | Note |
| --- | --- | --- |
| `below:#id` beside `below=#id` | 770 / 31 | two spellings of one attribute |
| `[text]{…}` as a whole block vs an inline span, told apart by which attributes it carries | 92 / 7 | a span with `x=` is an error, with `color=` a span |
| `step=-1` (a caption shown before the visit) | 262 / 3 | a number that is no step |
| `[[subslide: #id]]` = `[[include: #id]]`; `[[subslide: Name]]` a code class | 0 / 3 | two names, one meaning for ids |
| `move_along`, `skip_next`, `rate=ease_in_out` | 0 / 7 | the only underscored names left |
| `codeFont`, `fontSize`, `defaultSlideSize`… in `layout:` | every deck | camelCase settings |
| `style="color: …"` | 0 / 2 | CSS for one property only |
| fences: exactly `:::` | n/a | `::::` is read as a container named `:` |
| snippets: text substitution before parsing | 36 / 36 | no namespacing, no slots |

## 2. The model: elements, containers, actions

Everything a slide holds is one of three things, and all three share one attribute system, one
style system and one scoping rule.

**Elements** are drawn: text, formulas, listings, images, tables, charts, shapes, icons,
connections, attachments, iframes, a child's viewport (an include). Every element has:

- identity: `#id`, classes, roles;
- placement: `x`, `y`, `anchor`, `at`, the relative references, `dx`, `dy`, `angle`, `width`, `height`;
- appearance: color, opacity, fonts, stroke and fill, sketch;
- timing: `step`, `hide`, `enter`, `exit`, `run-time`, `lag`, `focus-only`.

**Containers** are elements that hold elements, containers and actions. A container adds three
things to an element: a **frame** (a local origin, optionally a `scale`), a **namespace** (the
ids inside it), and a **layout** (how members without a position are placed). A slide is a
container whose frame is its canvas; an include shows a slide's frame inside another container.

**Actions** change elements or the presentation at a step: `show`, `hide`, `animate`, `effect`,
`transform`, `move-along`, `next`, `skip-next`. An action names its target by reference and
belongs to the container it is written in, whose step numbering it uses.

Shared rules:

- **Scoping.** An id is local to the innermost container that holds it. A reference is looked up
  from the container where it is written outward (lexical scope): its own members first, then the
  enclosing container's, up to the slide. A member of an inner container is reached by a path,
  `#outer.inner.leaf`. `#LAST` and the slide's edges (`#TOP`, `#CENTER`, …) resolve in the nearest
  container, so inside a group `#TOP` is the group's top edge.
- **Coordinates.** Positions inside a container are in its frame. A reference to an element of an
  outer container is converted into the inner frame; this requires the container to be placed
  without depending on its members (an explicit `x`, `y` or `at`), otherwise it is a cycle and an
  error names it.
- **Steps.** One numbering per slide. A member's `step` counts on the slide's timeline; a member
  never shows before its container (it is shown with the container when its step is earlier) and
  disappears with it. Actions inside a container target its members or anything in scope.
- **Styles.** Every container kind is a role (`group`, `grid`, `graph`, …), so a style named after
  it applies to all of them; classes apply to containers as to elements.

## 3. Proposal 1: one container, several kinds

Every container kind (`group`, the layout kinds of §4, `graph`, `timeline`, `align`)
obeys the same rules, so the restrictions in the first table disappear:

| Today | In markup 2 |
| --- | --- |
| a group cannot hold includes or subslides | it can: the child's viewport lives in the group's frame and moves, turns and fades with it; the camera zooms to where the viewport is at the moment of the visit |
| group members take no `step`, `hide`, `focus-only`, `play` | they do (§2, Steps) |
| no actions inside a group | allowed; they belong to the group's slide timeline |
| members cannot reference outside the group | lexical scope (§2) |
| no `#TOP`… inside a group | the container's own edges |
| tiles hold includes only | a grid holds anything, includes with their verdicts among them; `tiles` goes (D3) |
| graph and timeline parts are styled by `node=`, `edge_…=` attributes | parts are elements with roles and classes; `node=` stays as sugar for a class |

A container also takes `scale=` (the size of one local unit, 1 by default), which today only a
graph has, so a diagram drawn in its own units is placed and resized as one piece:

```markdown
::: group {#network x=4 y=-1 scale=0.6 step=1}
[[circle: #a x=0 y=0 radius=0.4]]
[[circle: #b x=3 y=0 radius=0.4 step=2]]
[[arrow: #a -> #b, step=3]]
[[include: #routing at=top:#b.bottom width=3 step=4]]
:::

[[animate: #network, step=5, x=-4]]
```

Use cases covered: relocatable diagrams (move `#network` and everything follows), animated
networks (members with steps inside a container that also moves), compound objects, independent
regions of a slide (a container with its own flow), nested layouts (§4).

## 4. Proposal 2: layout containers

A container's **layout** places the members that have no position of their own; members with
`x`, `y`, `at` or a relative reference keep them, in the container's frame. Four layouts cover the
cases asked for, after CSS Flexbox and Grid, Quarto's columns and LaTeX's multicol:

| Container | Places its members | Main attributes |
| --- | --- | --- |
| `::: group` | the flow, top to bottom, as a slide does (today's behaviour) | `width` |
| `::: stack` | one after another along a direction (Flexbox) | `direction=down\|right\|up\|left`, `gap`, `align=start\|center\|end\|baseline`, `wrap`, `width` |
| `::: grid` | in cells, row by row (CSS Grid auto-placement) | `columns=N` or `columns="2fr 1fr 1fr"`, `rows`, `gap`, `column-gap`, `row-gap`, `align`, `justify`; on a member `span=2`, `row-span=2` |
| `::: columns` | its `::: column` children side by side (Quarto) | `gap`; on a column `width=40%` or `width=2fr` |
| `::: multicol` | the flow, continued into the next column when one is full (LaTeX) | `columns=2`, `gap`, `height`, `balance` |

Sizes in a layout may be written in units, in `%` of the container's width, or in `fr`
(fractions of what remains), as in CSS Grid.

````markdown
:::: columns {gap=0.6}
::: column {width=3fr}
### Algorithm

```python {#code}
def echo(initiator): …
```
:::
::: column {width=2fr}
![](assets/wave.png){#picture}
:::
::::

::: grid {columns=3 gap=0.4 step=+}
[[include: #echo]]
[[include: #tarry]]
[[include: #tree]]
:::

::: multicol {columns=2 balance}
- reflexive
- symmetric
- transitive
- …
:::
````

The specialized constructions become shorthand:

- `::: tiles {cols=N}` goes in favour of `::: grid {columns=N}` (decided, D3). What tiles do
  for includes becomes what a grid does for any member: the members take their size from the
  grid's `width` or `height` unless they give one, an include's verdict counts in its box (the
  next row goes under it), the grid passes `verdict-…` attributes to the includes it holds, and
  the grid places its members, which take no position of their own. `::: tiles` is then refused
  with a message naming the grid, and `zoomdown migrate` rewrites it, with the layout check.
- `::: align` keeps its meaning (texts that share `&&` columns); in markup 2 it is a `stack` with
  `align-columns=true`, so a grid or a column can share columns too.

All layouts measure their members first and place them after, as the slide's flow does now, so
text, images, diagrams, groups and includes behave alike.

## 5. Proposal 3: one syntax

Rules, each with what replaces the special forms of §1:

1. **`key=value` only.** `below=#id`; the colon form is refused: "`below:#id` is now written
   `below=#id`". (Values keep their own syntax: `at=top:#id.bottom`.)
2. **Hyphenated names everywhere**: attributes (done), directives (`move-along`, `skip-next`),
   values (`ease-in-out`, `rush-into`, `there-and-back`), settings (`font-size: 27`,
   `default-slide-size: [16, 12]`, `text-anchor`, `code-font` under `layout:`, and the presenter's).
3. **Containers are named, classes are classes**: `::: group {.frame #g}` (done).
4. **Fences of any length** from three colons, as in Pandoc and Quarto; a closing fence must be as
   long as the one it closes, so `::::` around `:::` reads as nesting and a mismatch is reported.
5. **Inline or block by position, not by attributes.** Block attributes are a trailing `{…}` at the
   end of the block, after its text (as Pandoc writes them on headings). A `[text]{…}` inside text
   is an inline span and takes inline attributes only (`color`, `underline`, `href`; an error
   names what is not inline). A paragraph that is one span and nothing else, `[Caption]{#c x=2}`,
   is that paragraph with those attributes, so the form keeps working where it is used now.
6. **Special forms reviewed:**

   | Form | Proposal |
   | --- | --- |
   | `step=-1` | stays: decided (D6), as more suggestive than `step=before` |
   | `[[subslide: #id]]` | goes; `[[include: #id]]` for slides, `[[include: Orbit]]` for a code class (D7) |
   | `::: element` | stays as the wrapper for blocks that cannot end in `{…}` (tables); display math takes `$$ … $$ {#id}` and fences take ```` ```lang {#id} ```` as now (D8) |
   | `style="color: …"` | goes; `color=` (D9) |
   | `#LAST`, `#TOP`… | stay; uppercase marks reserved names |
   | `at=anchor:#id.anchor`, `p@t`, `A -> B`, `&&` | stay: they are values or line syntaxes of their own containers |

**Old spellings are refused**, as you asked, each with a message giving the new spelling and the
line. A `zoomdown migrate <deck>` command rewrites a deck in place to the canonical syntax, and
checks that the deck parses to the same document before and after (the check used for the
hyphen and container changes, which caught every look-alike). The documentation shows one
syntax only.

## 6. Proposal 4: components

Snippets substitute text before parsing; components are parsed. A component is defined once in
markup and used like a container or a directive:

```markdown
::: component theorem {kind=Theorem title=""}
::: group {.frame}
**{{kind}}** {{title}} {#head}

{{content}}
:::
:::

::: theorem {#fermat title="(Fermat)" x=-7 y=2 step=1}
No three positive integers satisfy $a^n + b^n = c^n$ for $n > 2$.
:::

[[theorem: kind=Lemma, content="Every tree has a leaf."]]
```

- **Parameters** are the attributes of the definition, with their defaults; a use passes any of
  them; `{{name}}` stands for one inside the body; an unknown parameter is an error naming the
  component.
- **Slots**: `{{content}}` is the body of a use; named slots take `::: slot name … :::` blocks
  inside the use (`{{caption}}`).
- **Namespacing**: an instance is a container, so its ids are local: `#head` inside the
  definition is `#fermat.head` outside, and two instances never clash. An instance without `#id`
  is named `theorem-N`.
- **Attributes of the instance** that are not parameters (placement, steps, classes) apply to the
  instance as a container.
- **Composition**: components may use components; recursion is an error.
- **Where they live**: in the deck, in imported files, in `components/name.zd`, or in the library
  folders a course shares, so the decks of a course use one set.

A snippet is a component whose body is pasted as text: snippets are migrated to components (36
uses in the decks, 36 in the tour), and `::: snippet` is refused with a message giving the new form.

## 7. Proposal 5: specialized constructions as shorthand

Each specialized construction is defined as what it generates, so it inherits everything general:

- **graph**: a container (frame with `scale`) whose node lines generate shapes `#graph.A` with the
  class the line names and the role `node`, whose edge lines generate connections with the role
  `edge`; a line's `{…}` are the generated element's attributes. Positioning, styling, steps and
  references are then those of any element; `node=place` is a class applied to every node.
- **timeline**: a container whose frame is time by process; lifelines, messages and events are
  generated elements with their roles.
- **tiles**: gone; a `grid` holds includes as any other member (§4, D3).
- **align**: a `stack` whose texts share `&&` columns (§4).

"Line by line" stepping becomes ordinary member steps, computed by the same sequential rule as any
other element.

## 8. Proposal 6: coordinates from the top-left corner

Today a slide's origin is its center and y points up, as in manim-web, so coordinates are negative
on three quarters of a slide and the origin plays no part in its layout. An element without a
position flows, whatever its kind: below the block before it, aligned with its left edge. Given
one axis, a text takes the other from the flow, while any other element puts it at 0, the slide's
middle line. Given a point, a text stands by its left baseline (`text-anchor`), an include or a
layout by its top-left corner, a group by its origin, anything else by its center.

Decided (2026-11-30, D12):

1. **Origin.** A slide's origin is its top-left corner; x grows to the right and y downward, so a
   16×9 slide spans (0,0) to (16,9). A group's coordinates start where its flow starts, its
   top-left corner, with y downward too, and so do a graph's node coordinates in the graph's
   frame. The origin does not move: an element copied to another slide of the same size keeps
   its place, and a block that needs an origin of its own is a group.
2. **Flow start.** `flow-top` and `flow-left` stay, in name and value: they always measured from
   the top-left corner, so they are now the coordinates where the flow starts. There is no
   `origin-dx`/`origin-dy`: 151 slides of the Teaching decks set `flow-top=2.7` under a title
   placed at `#TOPLEFT`, and moving their origin with the flow would give each of them
   coordinates of its own.
3. **One axis.** Every element takes from the flow each axis it does not set, as text does.
4. **Anchor.** An element placed by a point stands by its top-left corner; a group, a graph and a
   timeline by their origin. An arc's `x` and `y` stay the center of its circle, and a polyline
   or a polygon stands at its points.

Decided as recommended when phase F started (D13 to D15):

5. **Text** stands by its top-left corner too: `text-anchor` defaults to `top-left`, as the
   Distributed Systems decks already set it, and may still be `left-baseline`.
6. **Turning.** `angle=` turns an element about its center, or about the anchor written
   (`anchor=`, or `at=anchor:…`). Today it turns about its default anchor, which would now be a
   corner. Angles stay counterclockwise as seen (`start-angle=0` points right, 90 up), as Figma
   shows them, so no angle changes; `dy` grows downward, as y does.
7. **Code.** Slides written in TypeScript keep manim-web's coordinates (centered, y up): the
   conversion belongs to the markup.

**Implementation.** Inside, the engine keeps manim-web's space. Each scope (the slide, a group, a
graph) gets a frame, the internal point of its origin (a slide's is (−W/2, H/2), a group's its
local origin) with y reversed, and the markup's coordinates are converted where they enter: `x`
and `y`, the points of `at=`, `points=` and connection ends, `dx` and `dy`, the coordinates of
`animate`, an arc's center, an include's place, a graph's nodes. References, relations, layouts,
the camera, and the internal coordinates the tests check do not change. The measuring overlay
(Control) and the debug grid show the new coordinates, and the Figma converter writes Figma's own
coordinates, scaled, without centering or reversing them.

**Migration.** In a slide of W×H (its `width` and `height`, else `default-slide-size`), x′ = x +
W/2 and y′ = H/2 − y; in a group or a graph, y′ = −y; dy′ = −dy; every point of `at=`, `points=`,
connection ends and `animate` likewise. An element that stood by its center gets
`at=center:(x′,y′)` (`anchor=center` with one axis), as includes did; an element that put a
missing axis at 0 gets that axis written; a deck whose text stood by its baseline gets
`text-anchor: left-baseline`; a turned element whose pivot was its default anchor gets that
anchor written. A snippet or a style with coordinates is converted by the size of the slides that
use it, and refused when their sizes differ. The legacy reading converts the old numbers in the
same way, so both readings must make the same document, and the harness's layout dumps must be
identical on every deck, the tour and the document. In the Teaching decks about 2,400 `x`/`y`,
189 points of `at=`, 58 point lists and 410 `dx`/`dy` change; the 291 `flow-top`/`flow-left` and
about 1,300 references and relations do not.

**Migrating once.** A rewrite that changes numbers or anchors cannot tell a deck it already
converted from one it has not: run again, it converts again. This is already true of 0.8.22's
include rewrite. `zoomdown migrate` turns `[[include: #child x=1 y=2]]`, written for 0.8.22 (as the
Figma converter now writes includes), into `at=center:(1,2)`, which moves the include, and the
check passes because the legacy reading reads both the same way. So these rewrites run only with
`zoomdown migrate --from VERSION`, the release the deck was written for, each rewrite tagged with
the release that changed the meaning (the include's corner 0.8.22, coordinates the next one). The
rewrites of former spellings recognize what they rewrite, so they always run (D16).

## 9. Phases

| Phase | Content | Size | Risk | Check |
| --- | --- | --- | --- | --- |
| A (done) | Syntax (§5): `key=value` only, hyphenated directives, values and settings, fences, inline/block rule, `include` for code classes, `::: element` for tables; `zoomdown migrate` | medium | low | parse equivalence on every deck; refusals tested |
| B (done) | Containers (§2, §3): one container model in parser and layout; lexical scope; member steps; includes and actions inside containers; `scale` | large | high (layout, camera into moving frames) | layout dumps before/after on every deck; render speed A/B of the tour |
| C (done) | Layouts (§4): `stack`, `grid`, `columns`, `multicol`, `%` and `fr`; `align` on top; `tiles` migrated to `grid` | large | medium | new tests per layout; the 14 tiles migrated with layout dumps before/after; other decks unchanged |
| D (done) | Components (§6), snippets migrated | medium | medium | migration by parse equivalence |
| E (done) | graph, timeline as generated containers (§7) | medium | medium | layout dumps of the 126 diagrams |
| F (done) | Coordinates (§8): the origin at the top-left corner with y downward, one rule for a missing axis, the top-left anchor; `zoomdown migrate --from` | large | medium (every coordinate of every deck is rewritten) | layout dumps identical on every deck, the tour and the document; the migration's parse check |

A first: it is mechanical, it shrinks what later phases must handle, and the decks move once.
B is the foundation of C, D and E, which are then independent of each other.

C was built before B (2026-11-30). A layout container is an element of its slide (or group) that
is not drawn: what it holds is written into the slide's items before it and stays elements of the
slide, with their own steps, ids and references, includes among them; the container measures them
and places them, and its box stands for it in the flow and in references. So the restrictions of
§3 hold inside a layout only as far as they hold where it is written (a layout inside a group
follows the group's rules), and B lifts them for layouts and groups alike. `::: align` is
unchanged, not yet a `stack` with `align-columns`. `::: tiles` is a former spelling, read as the
grid that replaces it to migrate (`columns=N column-width=W gap=B`), and all 14 uses were
migrated with identical layout and steps; a grid's rows clear the tallest cell of the row before,
where tiles took the first one. The `row-span` of a grid member and `align=baseline` are not
built.

B was built on 2026-11-30, after C and F, for groups (layout containers already held anything,
and are placed by the slide's or the group's flow they stand in):

- A member's steps play in its group, which stays one object of the slide: a member shown later
  than its group waits in it at opacity 0 (`hideMember`) and fades in and out in place
  (`MemberFade`), since adding a group's member to the slide on its own would break the group up.
  Members are numbered on the slide's one timeline; one shown with its group changes nothing.
- The directives written in a group go to the slide's items after it (`_hoistDirectives`), their
  steps counted where they were written; any directive may aim at a member.
- An include in a group is a member: its viewport is drawn with the group and moves, turns and
  scales with it, the child's view following it as a top-level include's follows its viewport.
  It is visited once the group shows and shows no preview before. Code-written children stay at
  the slide's top level (their key is their index among the slide's items).
- References reach outward from a group that is pinned: placed by its origin at a point given
  before its members (`x` and `y`, `at=`), unscaled and unturned. Such a group waits in its
  slide's layout for what its members reference, then is made where it stands, its members laid
  out on the canvas from its origin (`_pinnedOrigin`, `outwardReferences`).
- `#TOP`… inside a group are its frame's (`frameEdges`): `width`, and a `height` for the bottom,
  the sides and the center. `scale=` scales the group about its origin once laid out
  (`scaleAbout`, which sets again the sizes that the engine's rectangles and arcs keep of their
  own and do not scale).

Not done: lexical paths (`#outer.inner.leaf`; ids are unique per slide, so a bare id reaches any
member), `focus-only` on members, a member coming back with its group after the group is hidden
and shown again (it comes back as it was when the group was first shown), and steps for the
members of layout containers beyond what they had.

D was built on 2026-11-30 as snippets were: a component's use is replaced by its body before
parsing, line for line, so the ids the parser makes from lines (`graph-215`) stay where the deck
expects them and a migrated snippet expands to the very text it did. What makes it a component:

- `::: component name {key=default}` defines it (in the deck, an imported file, or
  `components/name.zd`, which holds the block or the body alone; the `components:` setting names
  library folders). Its parameters are the definition's keys and its body's placeholders.
- `[[name: …]]` and `::: name {…} … :::` use it; a container's lines fill `{{content}}`, its
  `::: slot name` blocks `{{name}}`.
- The use's other attributes are the instance's: merged into the body's element when it holds one,
  else on a group holding the body, whose ids it prefixes (`#head` is `#fermat.head`), named
  `name-N` without an `#id`.
- A component may not take a directive's or a container's name of the dialect; it hides a deck
  directive of its name.
- `zoomdown migrate` rewrites snippets as components (a former spelling, so without `--from`):
  `{{key|default}}` becomes a default of the definition, `[[snippet: name …]]` `[[name: …]]`, and
  an argument that filled no placeholder, which the snippet ignored, is dropped. The 4 snippets of
  the Teaching decks (32 uses) and the tour's (34) expand as before.

Not done: an unknown argument is not an error naming the component (it goes on the element, whose
checks name it), and components are expanded before parsing rather than parsed.

E was built on 2026-11-30, after D, on the model of the layout containers rather than of groups:
a graph or a timeline is an undrawn `LayoutSpec` (`graph`, `timeline`: `FRAME_KINDS`, `holdsFrame`)
written after the lines it made, which stay elements of the slide with their steps, their order
and so their animations and depths unchanged. What it adds:

- A frame: its lines' points are measured from its origin (a graph's `(0,0)`, a timeline's first
  lifeline at time 0), `scale` a graph's unit (a `Frame` has a `unit` now, which `onCanvas`,
  `canvasAxis` and `viaPoints` apply), so the generator writes a node's own point and `p@t` the
  frame's, and any element written in the block reads its coordinates there too.
- Placement as any element's: `x`, `y` place the origin (anchor `origin`, as a group's), `at=` and
  relative references place it, and without a position it flows (`_frame` lays the lines out at
  the canvas's origin; the box holds them and the points the lines join, and remembers the origin).
  Placed by a point it is a drawing beside the flow, as before (not one of `FLOW_BLOCKS`).
- Its lines (edges, messages, lifelines) are drawn with the slide's or the group's connections,
  after placement, in the frame where the container then stands (`_frameOf`), so bridges, blob
  edges and connections between two diagrams are as before.
- References: `#graph-215` (or its `#id`) is the container's box, `#LAST` right after the block
  names it, a reference to what any layout container holds waits for the container, and a
  directive aimed at it is refused (it is not drawn).

`zoomdown migrate --from 0.8.22` now writes a graph's or a timeline's `x` and `y` in a group too
(it would flow without them) and the points its lines write in its frame (`FrameScope` in
corner.ts; the check reads the former document's lines in their frames, `inFrame`). The Teaching
decks, already in corner coordinates, were brought there by a one-off script: 23 graphs without a
position got `x=0 y=0`, and 44 lines of diagrams moved the points they write into their frames
(rounded to three decimals in 4 scaled graphs). Their layout dumps are identical but for points within
0.001. Not done: a container's box ignores its lines' labels and curves, and a member may not
reference what is outside the container (a line between two diagrams may).

F touches where placement reads its numbers, not the container model, so it can come before or
after B. It was built on 2026-11-30, after A and C: scopes carry a frame (`slideFrame`,
`LOCAL_FRAME`, `onCanvas` in the renderer), the timeline's generator counts y downward and graph
nodes and events stand by their centers, and `src/markup/corner.ts` holds the migration: one
conversion of an element's attributes (`formerPlacement`, `formerAnimation`) applied to the
document read as written (`formerDocument`, what the check compares with) and to the text
(`formerText`, which also rewrites snippet bodies for the slides that use them, parts for the slides
that import them, positional arrow ends, `p@t` naming an event, and an arc placed by another
anchor). The 13 Teaching decks, the tour and the document read the same after it, and their layout
dumps under the 0.8.22 engine and under this one are identical (the tour's but for listings whose
text changed and readings of headings caught mid-draw). An anchor is written only where it differs
along the axes an element gives: with `x` alone, left-baseline and top-left are both its left. Not
done: slides written in code keep manim-web's coordinates (D15), and the docs' text examples were
moved to top-left anchors rather than given `anchor=left-baseline`.

## 10. Decisions

Each comes with a recommendation.

- **D1 Layout names.** `stack`, `grid`, `columns`/`column`, `multicol` (recommended: Quarto's
  `columns`, CSS's `grid`, LaTeX's `multicol`, and `stack` for Flexbox), or one `layout=` attribute
  on `group`.
- **D2 Units.** `%` and `fr` in layouts (recommended), or units only.
- **D3 tiles.** Decided: `::: tiles` goes, migrated to `::: grid` (14 uses in seven decks), so a
  grid of slides and a grid of anything else are one construction.
- **D4 Scope.** Lexical (recommended), or strict as today with explicit paths.
- **D5 Components.** Decided and built: `::: component name {params}` with `{{param}}`,
  `{{content}}` and `::: slot`, used as `::: name {…}` or `[[name: …]]`, replacing snippets.
- **D6 Captions.** Decided: `step=-1` stays.
- **D7 subslide.** Drop it for `[[include: Name]]` (recommended), or keep both names.
- **D8 element.** Keep `::: element` for tables only (recommended), or let tables take a trailing
  attribute line.
- **D9 style=.** Drop it (recommended).
- **D10 Migration.** `zoomdown migrate` rewrites decks automatically with the parse check
  (recommended), and old forms are refused with a message.
- **D11 Settings keys.** Hyphenated in YAML (`font-size:`), as attributes are (recommended).
- **D12 Coordinates.** Decided: the origin is the slide's top-left corner and y points down;
  every element takes a missing axis from the flow and stands by its top-left corner; `flow-top`
  and `flow-left` stay as the flow's start, and the origin takes no offset (§8).
- **D13 Text anchor.** Decided: `top-left` by default; `left-baseline` stays a setting.
- **D14 Turning and angles.** Decided: about the center unless an anchor is written, and
  counterclockwise as seen.
- **D15 Code slides.** Decided: they keep manim-web's coordinates.
- **D16 Migrating once.** Decided: rewrites that change meaning run only with `--from VERSION`.
