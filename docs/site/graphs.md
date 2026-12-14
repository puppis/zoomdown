---
title: Graphs, timelines and space-time diagrams
description: Draw a graph (nodes joined by edges: networks, state machines, Petri nets) and a space-time diagram (processes exchanging messages over time), one line per node, edge, message or event.
---

Some diagrams are mostly circles joined by arrows: a network, a state machine, the steps of a
workflow. Others show people or machines that send messages to one another over time. You could
draw each circle and each arrow on its own, but two blocks make it much shorter. A `::: graph`
takes one node or one edge per line. A `::: timeline` takes one message or one event per line.

## Draw a graph: nodes and edges

A graph here is a network: points, called nodes, joined by arrows or lines, called edges.
You give each node its place yourself, as a point: ZoomDown draws the nodes there and the edges
between them, but it does not arrange them for you. To plot numbers instead, as bars, lines or a
pie, see [Charts](tables-charts.html#a-bar-line-or-pie-chart).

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

Each line of the block is one part of the graph:

- `Plan (0,0)` is a **node**: a name and a point. The node is a circle centered on its point.
- `Plan -> Build` is an **edge**: an arrow from the node `Plan` to the node `Build`. `Plan -- Build`
  would draw a line.

The points are measured from the graph's own (0,0), in units, with y downward as on the slide:
`Build` is 5 units right of `Plan`, and `Test` 2.2 units below them. `labels=true` writes each
node's name inside it, and `node-radius=0.6` makes every node large enough for its name (a node
is a small circle, of radius 0.3, unless told otherwise). The graph is an element of the slide:
with no place of its own, it stands at the top left, as a paragraph would.

## Node shapes and labels

A node is a circle unless a shape follows its point: `rectangle`, `ellipse` or `dot`. A text in
quotes is written inside the node, as its label.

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

Attributes in braces at the end of a line change that node, as they would change a shape:
`A (0,0) "1" {radius=0.5 color=RED}`.

## Labels on edges, and edges both ways

A text in quotes after an edge is its label. Attributes in braces change the edge, as they would
change an arrow.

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

Two arrows between the same nodes, one each way, bend apart by themselves, so that both can be
seen. Any curve of an arrow works on an edge too: `A -> A {loop=above}` is a loop on `A`, and
`A -> B {bend=30}` a bent edge.

## Where a graph stands on the slide

A graph is placed like any other element. Without a position, it follows the elements before it.
With `at=`, `below=` or `right-of=`, it is placed against a point or an element. With `x` and `y`,
its own point (0,0) goes there. Other elements can be placed against the graph, by its name:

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

`scale` spreads the nodes out: with `scale=2`, every point is twice as far from (0,0) as it says,
while the nodes and the texts keep their size.

## Space-time diagrams with timelines

A timeline shows a few participants side by side over time: people, teams, computers, called
**processes** here. Each process has a lane, a horizontal line called its **lifeline**, and time
runs along each lane from left to right. A message is an arrow from one lane at one time to another
lane at a later time. In computing, such a picture is called a space-time diagram. A
`::: timeline` block draws it.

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

`processes` names the lifelines, from top to bottom. `length=10` is how much time they cover, here
from 0 to 10. `p@1` is the process `p` at time 1, so `p@1 -> q@3 "m"` is a message `m` sent by `p`
at time 1 and received by `q` at time 3. `--` instead of `->` draws a line. The gray numbers are
plain texts, placed at the points `q@0`, `q@5` and `q@10` and moved a little down; how to place
elements on a timeline is explained below.

### Events and the names of processes

A line with a single `b@3` is an **event**: a dot on the lifeline of `b` at time 3, with its label
under it. A line `d: Design` shows the name Design at the start of the lifeline of `d`, in place of
$d$. Here the processes are two teams, and the message is a handoff from one to the other:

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

The message ends on the border of the event's dot, as an arrow ends on a circle. An event of
another kind may look different: `shape=square` draws its dot as a square of the same area, which
a message meets on its side. A style gives every event of that kind the look:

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

Without `width`, one unit of time takes one unit of the slide, so `length=10` draws lifelines 10
units long. `width` gives them another length, and the times are spread over it: here are the
messages of the first example with `width=5`, ten units of time in 5 units of the slide.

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

Inside a graph or a timeline, the parts are named by their short names: an edge joins `A` and `B`.
On the slide, a part's full name is the block's name, a dot and the part's name: `#g.A` is the node
`A` of the graph `#g`. So two graphs of one slide can both have a node `A`.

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

Each line of a graph or a timeline is an element of the slide. So `{step=1}` at the end of a line
shows that part on the first click, as for any element:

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
