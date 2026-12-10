---
title: Graphs, timelines and space-time diagrams
description: Draw a graph (nodes joined by edges: networks, state machines, Petri nets) and a space-time diagram (processes exchanging messages over time), one line per node, edge, message or event.
---

Some diagrams are mostly circles joined by arrows: a network, a state machine, an automaton.
Others show processes that send messages to one another over time. You could draw each circle and
each arrow on its own, but two blocks make it much shorter. A `::: graph` takes one node or one
edge per line. A `::: timeline` takes one message or one event per line.

## Draw a graph: nodes and edges

```zoomdown
::: slide {#first-graph width=16 height=3.5}
::: graph {labels=true}
A (0,1)
B (3,0)
C (3,2)
A -> B
A -> C
B -> C
:::
:::
```

Each line of the block is one part of the graph:

- `A (0,1)` is a **node**: a name and a point. The node is a small circle centered on its point.
- `A -> B` is an **edge**: an arrow from the node `A` to the node `B`. `A -- B` would draw a line.

The points are measured from the graph's own (0,0), in units, with y downward as on the slide: `B`
is 3 units right of `A` and 1 unit above it. `labels=true` writes each node's name inside it. The
graph is an element of the slide: with no place of its own, it stands at the top left, as a
paragraph would.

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

A space-time diagram shows processes that run side by side and send each other messages. Each
process has a horizontal line, its **lifeline**, and time flows from left to right. A message is an
arrow from one process at one time to another process at a later time. A `::: timeline` block
draws such a diagram.

```zoomdown
::: slide {#first-timeline width=16 height=2.8}
::: timeline {processes="p q" length=10}
p@1 -> q@3 "m"
q@5 -> p@8 "ack"
:::
:::
```

`processes` names the lifelines, from top to bottom. `length=10` is how much time they cover: one
unit of time is one unit of the slide, unless `width` gives the lifelines another length. `p@1` is
the process `p` at time 1, so `p@1 -> q@3 "m"` is a message `m` sent by `p` at time 1 and received
by `q` at time 3. `--` instead of `->` draws a line.

### Events and the names of processes

A line with a single `q@3` is an **event**: a dot on the lifeline of `q` at time 3, with its label
under it. A line `p: Alice` shows the name Alice at the start of the lifeline of `p`, in place of
$p$.

```zoomdown
::: slide {#events width=16 height=3}
::: timeline {processes="p q" length=10}
p: Alice
q: Bob
p@1 -> q@3
q@3 "received"
p@6 "done"
:::
:::
```

The message ends on the border of the event's dot, as an arrow ends on a circle.

### Spacing and direction

`spacing=1.5` puts the lifelines 1.5 units apart (1 by default). `direction=down` makes time flow
downward, and the lifelines then stand side by side. `left` and `up` work too.

### Other elements on a timeline

Any other element may be written in a timeline, and there `p@t` names the point of `p` at time `t`:
`[$\times$]{at=center:q@5}` writes a cross on `q` at time 5.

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
