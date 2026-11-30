---
title: Boxes and blobs
description: Surround a set of elements with a rectangle or with a smooth curve that keeps a chosen distance from every member, crisp or hand-drawn.
---

<a class="try" href="tour.html#slide=enclosures">Open in the tour ↗</a>

```markdown
[[icon: server #web at=center:(1.5,6.4) size=1.1 color=GREEN_E label="web" label-side=right]]
[[icon: server #worker at=center:(1.5,8.4) size=1.1 color=GREEN_E label="worker" label-side=right]]
[[icon: database #store at=center:(6.5,7.4) size=1.1 color=GOLD_E label="store" label-side=right]]
[[box: #web #worker, #tier, buff=0.3, corner-radius=0.2, color=GRAY, step=1]]
[[blob: #web #worker #store, #backend, buff=0.45, smoothness=0.7, color=GREEN_E, fill-opacity=0.08, step=2, hide=3]]
[[blob: #store, #attention, buff=0.3, color=RED, sketch=true, step=3, tremble=3]]
```

A `box` or a `blob` encloses one or more elements. The elements come first, separated by
spaces, up to the first comma; the enclosure's own `#id` and attributes follow. Enclosures are
[attachments](shapes.html#attachments): they are created after layout, so they may name elements
defined later, and they cannot anchor other elements.

## Boxes

`[[box: #a #b …, #id, …]]` draws the joint bounding rectangle of its targets, grown by `buff`
(0.15 by default), optionally with `corner-radius`. It takes `color`, `stroke-width`,
`fill-color`, `fill-opacity`, `opacity`, `step`, `hide`, timing and `sketch=true`. A box around
one element is the familiar surrounding rectangle.

## Blobs

`[[blob: #a #b …, #id, …]]` draws a smooth closed curve that stays at distance `buff` (0.3 by
default) from every target, following their arrangement instead of their joint rectangle: an
L-shaped group gets an L-shaped blob. A circle, a dot or an ellipse is enclosed by its own round
outline, so a blob around one dot is a circle.

A blob also follows the arrows and lines of the slide that join two of its targets, with a band
as wide as the members it joins: two joined dots get a capsule, a large node and a small one a
tapered shape, a path of edges a blob that turns with it. Targets that no edge joins and whose
margins do not touch get separate loops. A blob encloses everything inside it, so members around
an empty middle, or a cycle of edges, give one outline without a hole: the triangles of a graph
are filled. The curve is the margin around targets and edges with its hollows rounded, as if a disc
rolled around it from outside: where the curve bulges outward it stays exactly `buff` from them,
however many meet there, and every hollow is an arc of the disc, which `smoothness` sizes. Two
targets join when the disc cannot pass between their margins.

```markdown
[[dot: #p at=center:(6,4.5) radius=0.38]]
[[dot: #q at=center:(9,4) radius=0.38]]
[[line: #p -> #q]]
[[blob: #p #q, #pair, color=GREEN_E]]
```

| Attribute | Default | Meaning |
| --- | --- | --- |
| `buff` | 0.3 | distance between the targets and the curve |
| `smoothness` | 0.5 | from 0 (the plain outline of the margins, with creases where they meet) to 1 (hollows rounded by a disc of radius 2 × `buff`, which also bridges gaps up to 4 × `buff` between margins); at 0.5 hollows are rounded like the corners |
| `color`, `stroke-width` | the layout color, 2 | the curve |
| `fill-color`, `fill-opacity` | `color`, 0 | the enclosed area |
| `sketch` and its tuning | `false` | a [hand-drawn](sketch.html) curve with a hatched or solid fill |
| `tremble`, `tremble-amplitude`, `tremble-rate` | | a [vibrating](animations.html#tremble) curve, which suits hand-drawn blobs well |

A blob flows around the parts of a composite target separately: the members of a
[group](groups.html), or an [icon](icons.html) and its label. Blobs take `opacity`, `step`,
`hide`, `run-time`, `lag` and `href` like other attachments.

## From code

```ts
import { blobMobject, blobOutline, engine } from 'zoomdown';

const rects = [{ x: 0, y: 0, width: 2, height: 1 }, { x: 1.5, y: -1.6, width: 1, height: 1 }];
const curve = blobMobject(rects, { buff: 0.4, smoothness: 0.7 });
curve.setStyle({ strokeColor: engine.GREEN_E, strokeWidth: 2 }).setFill(engine.GREEN_E, 0.1);
```

`blobOutline(rects, options, bridges)` returns the traced loops as arrays of anchor points,
`blobMobject` the smooth engine `VMobject` through them, and `blobField` the underlying distance
field. Rectangles are given by center and size in logical units, with `round: true` for the
ellipse inscribed in one; `bridges` are optional bands `{ from: [x, y, r], to: [x, y, r] }`
between two discs, which the blob follows.
