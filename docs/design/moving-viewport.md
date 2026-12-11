# A slide's viewport that moves

A thread longer than a view (a long derivation, an algorithm with its data, rounds and cost, a
long run of an example) used to need a chain of sibling slides, each overlapping the one before
by half, each starting its flow past its middle. This design lets the thread stay one slide: the
content is laid out as usual, past the slide's bottom edge if need be, and `[[move-viewport: …]]`
moves what the camera shows at a step.

## The directive

```markdown
[[move-viewport: below=#claim]]
[[move-viewport: top-aligned=#rounds buff=0.2 step=4]]
[[move-viewport: at=top-left:#VIEWPORT.left run-time=1.5]]
```

- A step directive, numbered as the others: with sequential steps a move without `step` comes
  with the element written before it, `step=+` is the next click.
- The viewport keeps the size of the slide's first view. The move places it by the relations
  elements use, each fixing one edge on its own axis; an axis the move does not mention stays
  where it was:
  - `below=#x`: its top edge `buff` under #x (#x has just left the view); `above=#x` its bottom
    edge `buff` over #x; `right-of=#x`, `left-of=#x` likewise across; the diagonal directions
    both at once;
  - `top-aligned=#x`, `bottom-aligned=#x`, `left-aligned=#x`, `right-aligned=#x`: that edge on
    the same edge of #x;
  - `at=anchor:#x.anchor` or `at=anchor:(x,y)`: one of its anchors (top-left by default) on a
    point;
  - `dx`, `dy`: a shift after the rest, `dy` downward.
- `buff` is 0 unless given: `below=#x` means #x has just scrolled out.
- A viewport moves right or down from the slide's first view, never above or left of it: the
  slide's coordinates keep their origin at the first view's top-left corner.
- `run-time` and `rate` time the pan; it plays before what the same step shows, so new content
  appears inside the view.
- One move per step.

## The viewport's edges

`#TOP`, `#BOTTOM`, `#LEFTMOST`, `#RIGHTMOST`, `#CENTER` and the corners name the edges of the
viewport current at the element's own step (an include: at its visit); `#VIEWPORT` names the
viewport itself, with its anchors (`#VIEWPORT.bottom-left`). A footnote placed
`above-right-of=#BOTTOMLEFT` with `step=7` stands at the bottom of the view the audience sees at
click 7. In a move, they name the viewport before it: `[[move-viewport: below=#BOTTOM]]` is the
next page, `at=top-left:#VIEWPORT.left` half a page down. On a slide that never moves its
viewport they mean what they always meant.

## The slide's extent

The slide's canvas becomes the union of the views it moves through, its top-left corner the first
view's. The parent sees that whole extent: its tile shows the whole thread at the scale the include
gives the first view (`width=5` makes the first view 5 wide), its box is what the parent's flow
and relations see (`below=#thread` goes under the whole thread), and the camera entering the slide
goes to its first view. Culling and the slide pictures use the extent, so a part of the thread far
from the first view is drawn while the camera is on it.

To know its extent before its parent places its tile, a slide that moves its viewport lays itself
out when its parent does; a slide without moves is laid out as before.

## Checking a deck

The design skill's layout check lists each slide's views and reports a text that appears at a
click outside the view the audience sees then (VIEW).

## Playing, seeking, printing

- A move is a camera pan recorded in the step's clip: stepping back pans back, a link to a step
  and a return from a child find the camera on that step's viewport.
- Printing every stage prints each stop as the camera shows it. Printing the last stage of each
  slide prints the last stage at each viewport position: a thread of four views gives four pages,
  all under the slide in the outline.

## Errors

- a move that names nothing, or two moves at one step;
- a viewport placed above or left of the first view;
- a move that names an element placed against the viewport of that step or later (a cycle).

Inside a group with a frame, `#VIEWPORT` names the frame, as the other names do there.
