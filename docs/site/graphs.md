---
title: Graphs, timelines and space-time diagrams
description: Draw networks, state machines and Petri nets with graphs. Show events and messages over time with timelines.
---

Use `::: graph` for networks, state machines or workflows. Write one node or edge per line. To show
how people or machines exchange messages over time, use `::: timeline` and write one message or
event per line.

## Draw a graph: nodes and edges

A graph consists of **nodes** connected by lines or arrows called **edges**. You choose the
coordinates of each node. ZoomDown draws the nodes and connects them. To plot numerical data, see
[Charts](tables-charts.html#a-bar-line-or-pie-chart).

```zoomdown caption="A workflow of three phases: Plan, Build and Test, joined in a cycle."
::: slide {#first-graph width=16 height=4.6}
::: graph {labels=true node-radius=0.6}
Plan (0,0)
Build (5,0)
Test (2.5,2.2)
Plan -> Build
Build -> Test
Test -> Plan
:::
:::
```

Each line adds a node or an edge.

- `Plan (0,0)` places a node named `Plan` at the origin. The circle is centered on that point.
- `Plan -> Build` draws an arrow from `Plan` to `Build`. Use `Plan -- Build` for a line.

Coordinates start at the graph’s own origin (0,0). As on a slide, y increases downward. Here
`Build` is 5 units to the right of `Plan`, and `Test` is 2.2 units below them.

Set `labels=true` to show node names. We increased `node-radius` from 0.3 to 0.6 so the names fit.
The graph follows the flow like a paragraph, starting at the top left here.

## Node shapes and labels

To change the default circle, add `rectangle`, `ellipse` or `dot` after the coordinates. Put the
node label in quotes.

```zoomdown
::: slide {#node-shapes width=16 height=2}
::: graph
A (0,0) "1"
B (3,0) rectangle "2"
C (6,0) ellipse "3"
D (9,0) dot
A -> B
B -> C
C -> D
:::
:::
```

Add attributes in braces to style a node, as in `A (0,0) "1" {radius=0.5 color=RED}`.

## Labels on edges, and edges both ways

Put an edge label in quotes after the endpoints. Use the same attributes as for an arrow, enclosed
in braces.

```zoomdown
::: slide {#edges width=16 height=3.5}
## Send and reply

::: graph {labels=true}
A (0,0)
B (4,0)
A -> B "send"
B -> A "reply"
:::
:::
```

Arrows in opposite directions between two nodes bend apart automatically. Edges support all the
arrow curves. Use `A -> A {loop=above}` for a loop or `A -> B {bend=30}` for a bend.

## Where a graph stands on the slide

A graph follows the flow by default. Position it with `at=`, `below=` or `right-of=`, or set `x`
and `y` to place its origin. Name the graph to position other elements relative to it.

```zoomdown
::: slide {#graph-place width=16 height=3.3}
A graph, right under this paragraph:

::: graph {#g labels=true}
A (0,0)
B (2,0)
C (4,0)
A -- B
B -- C
:::

[and a text under the graph]{below=#g}
:::
```

Use `scale=2` to double each node’s distance from the origin. The nodes and labels keep their size.

## Space-time diagrams with timelines

A timeline shows participants, called **processes**, exchanging messages. Each process has a
horizontal line called a **lifeline**. Time runs from left to right. An arrow connects the time a
process sends a message to the time another process receives it.

```zoomdown caption="Two lifelines, p above and q below: a message m from p to q, then an answer ack from q to p. The gray numbers mark the times 0, 5 and 10."
::: slide {#first-timeline width=16 height=3}
::: timeline {processes="p q" length=10}
p@1 -> q@3 "m"
q@5 -> p@8 "ack"
[0]{at=top:q@0 dy=0.3 color=GRAY}
[5]{at=top:q@5 dy=0.3 color=GRAY}
[10]{at=top:q@10 dy=0.3 color=GRAY}
:::
:::
```

List the lifelines from top to bottom in `processes`. Here `length=10` covers times 0 through 10.
The notation `p@1` means process `p` at time 1. So `p@1 -> q@3 "m"` shows `p` sending message `m`
at time 1 and `q` receiving it at time 3. Use `--` for a line without an arrowhead. The gray
numbers are text labels just below `q@0`, `q@5` and `q@10`.

### Events and the names of processes

Write `b@3` on its own line to mark an **event** with a dot on the lifeline of `b` at time 3. Its
label appears below it. Use `d: Design` to display “Design” at the start of lifeline `d`. Here a
message marks a handoff between two teams.

```zoomdown caption="Two teams, Design and Build: Design hands the work over at time 2, Build starts at time 3, and Design moves on at time 6."
::: slide {#events width=16 height=3}
::: timeline {processes="d b" length=10}
d: Design
b: Build
d@2 -> b@3 "handoff"
b@3 "build starts"
d@6 "next project"
:::
:::
```

A message ends at the edge of the event marker. Use `shape=square` for a square with the same area
as the dot. To mark all events of one type this way, define a style.

```zoomdown caption="A basic message m between round events, and a control message (red, dashed) between square events."
::: styles
control: shape=square color=RED
control-message: dashed=true color=RED
:::

::: slide {#square-events width=16 height=3}
::: timeline {processes="p q" length=10}
p@1 -> q@3 "m"
p@1
q@3
p@5 control
p@5 -> q@7 control-message
q@7 control
:::
:::
```

### Length, spacing and direction

By default, one unit of time occupies one slide unit. Set `width` to fit a different scale. Here,
`length=10` and `width=5` fit ten units of time into five slide units.

```zoomdown caption="The first timeline again, with width=5: the same times, half as long."
::: slide {#timeline-width width=16 height=3}
::: timeline {processes="p q" length=10 width=5}
p@1 -> q@3 "m"
q@5 -> p@8 "ack"
[0]{at=top:q@0 dy=0.3 color=GRAY}
[5]{at=top:q@5 dy=0.3 color=GRAY}
[10]{at=top:q@10 dy=0.3 color=GRAY}
:::
:::
```

`spacing=1.5` puts the lifelines 1.5 units apart (1 by default). `direction=down` makes time flow
downward, and the lifelines then stand side by side. `left` and `up` work too.

### Other elements on a timeline

Any other element may be written in a timeline, as the gray times of the first example were, and
there `p@t` names the point of `p` at time `t`: `[$\times$]{at=center:q@5}` writes a cross on `q`
at time 5, and `[5]{at=top:q@5 dy=0.3}` puts the top of the text 5 on that point, then 0.3 units
lower.

## Refer to a node or a process from outside the block

Within a graph or timeline, use short names such as `A` and `B`. Elsewhere on the slide, prefix the
name with the block ID and a dot. For example, `#g.A` identifies node `A` in graph `#g` even if
another graph has a node with the same name.

```zoomdown
::: slide {#local-names width=16 height=2.5}
::: graph {#g labels=true}
A (0,0)
B (3,0)
A -> B
:::

[start here]{below=#g.A}
:::
```

The text is placed below the node `A` of the graph `#g`. A plain `#A` works as well when only one
block of the slide has a part called `A`. The lifeline of a process `p` is `#t.p` in a timeline
`#t`.

## Show a part of a graph on a click

Each line in a graph or timeline defines a separate element. Add `{step=1}` at the end of a line to
reveal it on the first click.

```markdown
A -> C {step=1}
```

## The same look for every node and edge

Styles named `node` and `edge` apply to the nodes and edges of every graph. In a timeline, the
styles `lifeline`, `process` (the names), `message` and `event` do the same. A block can also pass
an attribute to all its parts of one kind, with the kind before it:

```markdown
::: graph {node-radius=0.4 edge-color=GRAY}
A (0,0)
B (2,0)
A -> B
:::
```

All the options of both blocks are in the markup manual:
[`::: timeline` and `::: graph`](manual-markup.html#timeline-and-graph).
