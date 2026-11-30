---
title: Shapes, connections and attachments
description: Rectangles, circles, dots, ellipses, polygons, arcs and polylines; arrows and lines; braces, boxes and blobs.
---

<a class="try" href="tour.html#slide=shapes">Open in the tour ↗</a>

```markdown
[[rectangle: #box at=center:(4,8.025) width=3.4 height=1.8 corner-radius=0.3 color=BLUE fill-color=BLUE fill-opacity=0.15]]
[[circle: #disk right-of=#box buff=2.2 radius=0.9 color=GREEN stroke-width=4]]
[[dot: #p at=center:(1.5,8.025) color=YELLOW]]
[[ellipse: #e at=center:(4.5,8.025) width=3.4 height=1.6 color=TEAL fill-color=TEAL fill-opacity=0.2]]
[[polygon: #tri points="(7.5,8.825) (9.5,6.825) (10.5,8.825)" color=ORANGE fill-color=ORANGE fill-opacity=0.3]]
[[arc: #a x=13.5 y=8.425 radius=1.4 start-angle=0 angle=2.4 color=RED stroke-width=4]]
[[polyline: #zigzag points="(12,9.825) (14,7.925) (16,9.425) (18,7.625)" color=ORANGE stroke-width=3]]
```

## Shapes

A shape takes an `#id` when something refers to it, as any element does. All accept `color` (the layout color by default), `stroke-width`
(default 2), `fill-color` and `fill-opacity` (0 by default; polylines have no fill), `opacity`,
the placement attributes of [Positioning](positioning.html), `step`, `hide` and `focus-only`.

`fill-gradient` fills a shape with a linear gradient through two colors or more, from the first
to the last in `gradient-direction` (`right`, `left`, `up` or `down`). Its colors may be
translucent (`#RRGGBBAA`, `#RGBA`), so a picture can fade under a white gradient as in Figma:

```markdown
[[rectangle: #fade at=center:(8,6.5) width=8 height=2 stroke-width=0 fill-gradient="#ffffff00 #ffffff" gradient-direction=down]]
```

| Directive | Required | Optional |
| --- | --- | --- |
| `rectangle` | `width`, `height` | `corner-radius` |
| `ellipse` | `width`, `height` | |
| `circle` | `radius` | |
| `dot` | | `radius` (0.08; filled by default) |
| `polygon` | `points` (three or more) | |
| `arc` | `radius`, `angle` | `start-angle` (radians; `x`, `y` are the center of its circle; `angle` is the sweep) |
| `polyline` | `points` (two or more) | |

### Labels

A shape takes a `label`, written in its middle, and a `sublabel`, written beside it: a node's
letter and the name under it, without a text of their own placed against the shape.

```markdown
[[circle: .node at=center:(9,4.5) label="A" sublabel="Alice"]]
[[dot: at=center:(11,4.5) sublabel="$p_1$" sublabel-side=right]]
```

| Attribute | Default | Meaning |
| --- | --- | --- |
| `label`, `sublabel` | none | the texts, with emphasis, links and formulas |
| `label-side`, `sublabel-side` | `center`, `below` | where each goes: `center`, `above`, `below`, `left` or `right` |
| `label-buff`, `sublabel-buff` | 0.1 | the space between the shape and a text beside it |
| `label-width`, `sublabel-width` | none | the width the text wraps at; it does not wrap by default |
| `font-size`, `sublabel-font-size` | `layout.font-size` | their sizes (the sublabel's is the label's unless set) |
| `label-color`, `sublabel-color` | the shape's `color` | their colors |
| `font` | the prose font | their face |

A text beside the shape is centered on it along that side, its box `buff` away, as
`at=top:#shape.bottom` places a text under it. The shape alone places the whole: `x`, `y`, its
anchors and `at=` are the shape's, and arrows, lines and blobs reach the shape, while the labels
move, fade and turn with it. A class sets how the labels of its shapes look
(`node: radius=0.34 label-color=#1f3d7a sublabel-font-size=20 sublabel-color=#555555`).

Point-defined shapes (`polygon`, `polyline`, `arc`) keep their coordinates unless they are
positioned; `points` is a quoted, space-separated list of `(x,y)` pairs. Shapes serve as
positioning anchors and as connection endpoints. Every shape, connection and attachment also
takes `sketch=true`, which draws it [by hand](sketch.html) with a hatched or solid fill. Ready-made
symbols for diagrams (people, servers, databases, clouds, …) are [icons](icons.html), which behave
like shapes.

## Connections

<a class="try" href="tour.html#slide=shapes">Open in the tour ↗</a>

```markdown
[[arrow: #box -> #disk, #edge, label="**labeled** $\to$", color=YELLOW]]
[[line: #disk -> (8.8,10.625), #drop, color=GRAY, stroke-width=2]]
[[arrow: (1.2,10.625) -> #box, #pointer, color=RED, step=1]]
```

An arrow or line goes from one endpoint to another: an element ID, attached where the line
between the two meets its border (the outline of a circle, a dot or an ellipse, the facing
bounding edge of anything else), an element at one of its anchors, or a literal `(x,y)` point:

```markdown
[[arrow: #a0.top-right -> #b1.top-left]]
[[line: #a0.bottom -> #b1]]
[[arrow: #p -> (11,6.5), buff-start=0.2, buff-end=0]]
```

The anchors are those of [`at=`](positioning.html#anchor-expressions): `top-left`, `top`,
`top-right`, `left`, `center`, `right`, `bottom-left`, `bottom`, `bottom-right`, and the
baseline ones of text. A line ends right on its endpoints; an arrow stops a little short of each,
0.08 away, so that its tip does not touch the element. `buff` sets the space left at both ends,
between the connection and what it joins, and `buff-start` and `buff-end` the space at one end
only, as TikZ's `shorten <` and `shorten >`: `buff-end=0` makes an arrow touch its target, and a
message that ends on a bare process line can keep its start clear with `buff-start` alone. The
space applies to elements, anchors and points alike and is measured along the path, cut from a
curve itself, so a tip points along the stretch that remains; labels (`label-pos`) run along the
shortened path, and halo bridges test crossings against the ends as drawn. An arrow's tip grows and shrinks with its
`stroke-width` (0.3 long at the default 4) and is at most a quarter of the arrow, so a short thin
arrow keeps a small tip, unless its size is given. Arrows and lines also take an optional `#id`, a
`label` with inline styling and math (sized by `font-size`, set in `font`), `color` for the
line and its label, `label-color` for a label in another color, `stroke-width`, `opacity`,
`step`, `hide` and timing.

The label sits at the middle of the edge, above it by default: upright, and clear of the line
on a slanted or vertical edge. `label-pos` moves it along the edge, from its start (0) to its
end (1), like `pos` in TikZ: `label-pos=0.25` is a quarter of the way. `label-buff` (0.1)
sets its distance from the edge. Labels are placed by their lines, as their font measures them,
not by their ink, so a label with descenders and one without share a baseline. `slanted=true` turns it along the edge, and `label-side=below`
puts it on the other side. Above and below are taken in the label's own frame along the edge,
which reads from left to right, or from bottom to top on a vertical edge, so that a label is never
upside down: above a vertical edge is its left, whichever way the arrow points.

```markdown
[[arrow: #a -> #b, #rise, label="slanted", slanted=true]]
[[arrow: #b -> #c, #fall, label="below", slanted=true, label-side=below]]
```

`dashed=true` draws a line, or an arrow's shaft, in dashes. The dashes begin and end the line
and grow longer with a thicker `stroke-width`; an arrow's tip stays solid, and a hand-drawn
connection (`sketch=true`) gets hand-drawn dashes.

```markdown
[[line: #a -> #c, #link, dashed=true]]
[[arrow: #c -> #a, #back, dashed=true, stroke-width=6, label="optional"]]
```

`tip` sets an arrow's tip: `triangle`, the filled default; `open`, two strokes in the arrow's
color and width meeting at its point, which the shaft reaches; or `none`. An open tip is 0.2 long
at the default width, its sides spreading 0.7 of its length to each side. `tip-length` sets a
tip's length along the arrow and `tip-width` how far it spreads on each side of the line (half
its width). A size given this way is kept however short the arrow, and the other follows in the
tip's proportions, so a short bold arrow keeps its tip. `arrow: tip=open` in a `::: styles`
block gives every arrow of a deck an open tip; a dashed arrow keeps a solid one, and a
hand-drawn arrow sketches its two strokes.

```markdown
[[arrow: #a -> #b, #next, tip=open]]
[[arrow: #p -> #path, #hop, stroke-width=7, tip=open, tip-length=0.17, tip-width=0.15]]
[[arrow: #c -> #d, #plain, tip=none]]
```

### Curves

A connection may curve instead of running straight:

- `bend` leaves at that angle, in degrees, to the line between its ends and arrives at the
  mirrored one, an arc as TikZ's `bend left` draws it: a positive angle bends to the left of the
  way, a negative one to the right. `looseness` (1) stretches the arc or flattens it.
- `loop` joins an element to itself (`from` and `to` the same element): a loop on the side
  named, `above`, `below`, `left` or `right`, or toward an angle in degrees (0 right, 90 above),
  leaving 35 degrees to one side of it and coming back 35 degrees to the other. `looseness` makes
  it larger or smaller.
- `wavy` waves along the straight line: that many waves, at most `amplitude` (0.1) from the line,
  to its left first (a negative amplitude starts to the right). The waves grow from the line over
  their first quarter and settle back on it over their last, at the base of the tip: a wavy arrow
  has the ends and the tip of the straight one, pointing the same way.
- `via` passes smoothly through points (a centripetal Catmull-Rom spline, which never loops
  between close points): `+(x,y)` is an offset from the start, the center or anchor of the
  element it leaves, so the curve moves with its elements; `++(x,y)` is an offset from the point
  before, and `(x,y)` a point of the slide.

```markdown
[[arrow: #p2 -> #q2, bend=20]]
[[arrow: #pq -> #pq, loop=above, dashed=true]]
[[arrow: #p -> #q, wavy=2.5, amplitude=0.3, dashed=true]]
[[arrow: #p3 -> #r3, via="+(0.4,0.3) +(0.1,0.9) +(0.8,1.1)", dashed=true]]
```

A curve stops at each element's border along its own way: a bend and a loop leave and arrive at
their angles, and a curve through points is cut where it first leaves the element it starts
from and where it last enters the other. The tip of any curve but a wave points along the curve's
last stretch, its base on the curve. Labels sit beside the curve at `label-pos` of its length, by its
direction there; dashes, hand-drawn strokes and `halo-bridge` follow it, and a curved connection
is a path that [`[[move-along]]`](animations.html#move-along) follows. One of `bend`, `loop`, `wavy` and
`via` at a time.

### Halo bridges

`halo-bridge=true` makes a line pass over the arrows and lines it crosses that were written
before it: at each crossing the earlier path is broken on both sides of it, as in knot diagrams
and maps. Elements draw in source order, so the path written later is the one on top. The gap is
a small patch in the deck's background, only where the halo around the line, a strip
`halo-width` engine units wide (the line's width plus 12 by default), meets the stroke of the
path it crosses; `halo-bridge=` a color gives the patch that color instead, for paths that cross
on a colored shape. A style bridges every arrow at once: `arrow: halo-bridge=true` in a
`::: styles` block, and `halo-bridge=false` exempts one of them.

```markdown
[[line: #a -> #b, #first]]
[[arrow: #c -> #d, #over, halo-bridge=true]]
[[line: #e -> #f, #thick, halo-bridge=YELLOW, halo-width=20]]
```

Only proper crossings are bridged. Two paths that leave or reach the same element, at the same
anchor or at two, never break one another, nor do two paths whose ends lie closer than
`layout.halo-bridge-tolerance` (0.2). A path that ends on another (a T), paths that cross at a
narrow angle (under about 12 degrees, where the gap would grow long) and crossings so near an end
that the gap would reach it are left alone too, so that an arrow's tip is never notched. A
hand-drawn path is bridged where its strokes cross, a curve along its curve, and an arrow along
its shaft, never its tip. A bridge shows, hides and fades with its path; an animated color leaves
it in the background's color.

Connections are created after all other elements, so forward references work;
they cannot anchor other elements and are not hidden implicitly when an endpoint disappears.

## Attachments

<a class="try" href="tour.html#slide=more-shapes">Open in the tour ↗</a>

```markdown
[[brace: #e, #be, side=bottom, label="an ellipse", color=GRAY]]
[[box: #tri, #bx, buff=0.2, corner-radius=0.1, color=GREEN, step=2]]
```

A `brace` is attached to one element or several, named first: under several it spans their
joint bounding box (`[[brace: #a #b #c, #all, label="the three"]]`). It takes `side` (`bottom`
by default, or `left`, `right`, `top`), `buff`, an inline `label` with `font-size`, `font` and
`label-color`, `color` and `stroke-width`. A `box` (a surrounding rectangle) and a `blob` (a smooth curve at a fixed
distance) enclose one or **several** elements, listed before the first comma; they are described
in [Boxes and blobs](enclosures.html). All attachments accept `step`, `hide`, `opacity` and
timing, may attach to a [group](groups.html) or an [icon](icons.html), and, like connections,
are created after layout. Shapes, icons, connections and attachments can also vibrate over a
range of steps with [`tremble=`](animations.html#tremble).

## Space-time diagrams

A `::: timeline` block draws a space-time diagram from its events, written as data: a horizontal
lifeline for each process, time flowing to the right, the process's name at its left; then, line
by line, what happens on them.

```markdown
::: timeline {#run processes="p q r" x=2.5 y=3 width=11 length=11 spacing=1.3}
r: $r$ (the initiator)
p@0.4 -> q@0.6
p@0.4 "(1,0,0)"
[$\times$]{.snap at=center:q@1.1 step=+}
p@2 -> q@4 "$m_2$" {color=#c0392b}
r@5 -> p@6.5 marker
[[line: q@1.1 -> q@4, .recording]]
:::
```

| Line | Draws |
| --- | --- |
| `p@1 -> q@3 "m1"` | a message: an arrow from process `p` at time 1 to `q` at time 3, labeled; `--` draws a line |
| `q@2 "label"` | an event: a dot on `q` at time 2, its label (optional) as the dot's sublabel; `{dot=false}` writes the label alone (`event-dot=false` on the block, for every event), `sublabel-width` wraps it |
| `p: name` | the name shown for `p` (inline text); `$p$` by default, none when empty (`p:`); `{length=9}` after it, a space apart, ends `p`'s lifeline at time 9 (a `{…}` stuck to a span's `]` is the span's: `P: [proposer]{color=amber} {length=9}`) |
| `p@2 .. p@4 {dashed=true}` | a part of `p`'s lifeline drawn its own way (any attribute or class of a line); the lifeline is drawn in pieces, the first `#id.p`, the others `#id.p-2`, … |
| anything else | any element, in which `p@t` is the point of `p` at time `t` (`at=center:q@1.1`, `[[line: p@0 -> p@2]]`) |

Where an event stands at `p@t`, `p@t` names that event, in a message as in any element: a message
or an arrow ends at its border, as `[[arrow: #a -> #b]]` ends at two circles' (a dot of radius
0.15 is met 0.215 from its center), and an element is placed against it (`at=bottom:p@3.top`,
`p@t` followed by one of its anchors). A point where no event stands stays a point, and an
anchor after it is an error. The events need no `buff=` on the messages that join them.

A message or an event line ends with an optional `"label"`, style names written bare
(`marker`, `snap`: the same as `{.marker}`) and `{attributes}` (`{color=RED step=+}`). The block
takes `processes` (names of letters, digits and `_`), `length` (the time the lifelines span) and
`width` (their length in units; either one alone gives both), `spacing` between lifelines (1;
or a list, one gap between each two: `spacing="1.2 1.4"`), `direction` (time flowing `right`, the
default, `left`, `down` or `up`, the lifelines following one another across it and each name at the
start of its lifeline), `names=false` (no process names), `lifeline-tip=true` (lifelines ending in a tip; `open` for an
open one; the tip as large as the whole lifeline allows, the piece it ends a lifeline still, a
line's width and color unless the `lifeline` style says otherwise), classes (`::: timeline {.waits}`,
under the deck's `timeline` style: settings several timelines share), `#id`, a position (`x`, `y`
for the start of the first lifeline, time 0: see [the frame of a diagram](#the-frame-of-a-diagram)), and `step` and `hide`, which step it
[as a whole, line by line](fragments.html#blocks-step-as-a-whole). Its parts are elements of the slide
whose names are [local to the block](#names-local-to-a-block): the lifelines `#id.p`, the names
`#id.p-name`, an event or a line with an `#e` of its own `#id.e`, and the line `k` of the block
`#id.k`, so each appears at its own click. They take the deck's styles `lifeline`, `process`, `message` and `event` after
those of their kind, each only what its kind takes, unless the block names their classes:
`::: timeline {message=request event=step process=small-name}` gives the messages `.request`,
and so on, in place of the role's style (a class each block can choose, which no other element
of the deck takes by surprise). The block also passes `<part>_<attribute>` to its parts, as an
anonymous class over the classes it names and under what a line writes, so each part takes only
what fits its kind: `message-buff=0.09`, `process-font-size=20`, `event-radius=0.12`,
`lifeline-color=faded`. In a [group](groups.html) the diagram is part of the group.

## Graphs

A `::: graph` block places nodes by coordinates and joins them by name: networks, state machines,
Petri nets.

```markdown
::: graph {#net x=4 y=7.7 scale=1.75}
p1 (0,0) place
t1 (1,0) rectangle transition
p2 (2,0) place
p1 -> t1
t1 -> p2
p2 -> p1 "back" {bend=-40}
[[dot: at=center:#p1 radius=0.09]]
:::
```

| Line | Draws |
| --- | --- |
| `A (x,y)` | a node `A`, a circle at the point `x`, `y` of the graph's [frame](#the-frame-of-a-diagram) (from its origin, `scale` to a unit); `rectangle`, `ellipse` or `dot` after the coordinates changes its shape |
| `(x,y)` | a node without a name, a lattice point say, that no line refers to |
| `A (x,y) "label"` | the same, its [label](#labels) inside |
| `A (x,y) [[icon: server]]` | a node drawn by any directive (an icon, an artwork, a shape, a directive of the deck's own such as `[[process: value=1]]`), centered on its point unless the directive places it; the directive sees the node's name as its `id` (a default label) |
| `A -> B "3"` | an edge: an arrow from `A` to `B`, labeled; `--` draws a line; `p.right -> t.left` joins two anchors |
| anything else | any element, which may name the nodes |

Lines end as in a timeline: a `"label"`, style names written bare, `{attributes}`. Two arrows
between the same nodes, one each way (the arcs of a net, of a state machine), bend apart, each 20
degrees to its own right, when they are on screen together (one's step up to its hide overlaps the
other's) and neither curves or shifts by itself (`bend`, `loop`, `via`, `offset`: the other then
stays straight);
arrows the same way and lines stay on one another, as a highlight drawn over the edge it marks
does. `offset=0.1` shifts any straight arrow or line sideways, its ends still on the outlines. A node is
`radius=0.3` (a rectangle 0.6 square, an ellipse 0.8 by 0.5) unless its attributes or styles size
it. The block takes classes and the deck's `graph` style, as a timeline does. With `labels=true` every node without a label of its own is labeled by its name. Nodes and
edges take the deck's styles `node` and `edge` after those of their kind, each only what its kind
takes, unless the block names their classes (`::: graph {node=place edge=arc}`, in place of the
roles' styles), and the block passes `node_<attribute>` and `edge_<attribute>` to them as an
anonymous class, under what a line writes: `node-radius=0.3 node-width=0.5 node-height=0.5` gives
the circles their radius and the rectangles their width and height. The block's `step` and `hide` step it [as a whole, line by line](fragments.html#blocks-step-as-a-whole).

## The frame of a diagram

A timeline and a graph are containers, as a [group](groups.html) is: what their lines make stands
in their frame, and the block is placed as any element is. The frame's origin is a timeline's
start of the first lifeline, at time 0, and a graph's point `(0,0)`; every point a line writes is
measured from there, y downward as on the slide: a node's, an event's, `p@t`, and those of any
element written in the block (`at=center:(2,1)`, `[[line: (0,1) -> (4,1)]]`, an edge's `via`). A
graph's `scale` is its frame's unit: `scale=1.5` spaces the nodes and those points one and a half
times wider, and leaves the sizes alone (a node's radius, a text's size, `dx` and `dy`).

The block stands by its origin: at `x`, `y`; at a point with `at=` (`at=center:(8,5)` centers the
diagram there instead); against another element (`below=#title`, `right-of=#table`); or, when it
gives no position, in the [flow](positioning.html), its box's top-left corner where the next
block would start, the flow going on under it. Placed by a point, it stands beside the flow, as a
picture does. Its box holds what its lines draw (its elements and the points its lines join, not
their labels), and other elements are placed against it (`below=#run`, `#LAST` written right after
the block); it is not drawn itself, so a directive names its parts, and its `step` and `hide`
reach them all.

```markdown
A run of two processes, under this paragraph:

::: timeline {#run processes="p q" length=4 width=6}
p@1 -> q@3 "m"
:::

[the message $m$ is received at time 3]{below=#run}
```

## Names local to a block

The names a timeline's or a graph's lines write are local to the block: a node `A`, a process `p`,
an event or any element with an `#e` of its own. Inside the block, `#A` names its own `A` (an edge,
`at=center:#A`, a blob around `#A #B`); on the slide its id is `<block>.A`, the block's `#id` (or
`graph-<line>`, `timeline-<line>` without one) before the name. Two graphs of one slide may so use
the same names, and a node needs no name at all (`(3,1) grid-point`).

```markdown
::: graph {#g1 x=8 y=4.5}
A (0,0)
B (1,0)
A -> B
:::

::: graph {#g2 x=12 y=4.5}
A (0,0)
B (1,0)
A -> B
:::

[the left one]{at=bottom:#g1.A.top}
```

From outside the block, `#g1.A` names the node; a bare `#A` names it as well when one block alone
on the slide has an `A` and no element of the slide is called `A` itself, and is an error when
several do. A node or a process may not be called after an anchor (`top`, `left`, `center`, …),
which `#g1.top` would read as one.

