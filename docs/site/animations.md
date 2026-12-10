---
title: Animations
description: Move, turn, scale, recolor or fade an element on a click, draw attention to it, turn one element into another, move it along a path, make it tremble, set the speed, play animations one after another, and move the tile of a child slide.
---

<a class="try" href="tour.html#slide=animations">Open in the tour ↗</a>

Steps show and hide elements. An **animation** changes an element that is already on the slide: it
moves it, turns it, changes its color, or turns it into another element. Each animation is a line
in double brackets. The line names the element by its name and says at which step it plays.

## Move an element on a click

```zoomdown caption="The ball moves 8 units right at the first click, then 4 more at the second: 12 units in all."
::: slide {#roll}
## A rolling ball

[[circle: #ball radius=0.5 color=BLUE fill-opacity=0.5]]

[[animate: #ball step=1 dx=8]]
[[animate: #ball step=2 dx=4]]
:::
```

At the first click, the ball moves 8 units to the right. `dx` moves an element to the right (to
the left when negative), and `dy` moves it down (up when negative). Moves add up: each one starts
from where the element stands at that moment. So at the second click the ball goes 4 units
further, and ends 12 units right of where it started. With `dx=-3` at the second click, it would
come back 3 units instead, and end 5 units right of its start.

An animation can also say where the element ends up, rather than how far it goes:

- `x=12` and `y=5` move the element's top-left corner to that point of the slide.
  `anchor=center` on the line moves its center there instead.
- `at=center:#goal` moves its center onto the center of the element named `goal`, as `at=` does
  in [Placing elements](positioning.html#put-a-point-of-an-element-on-a-point-of-another-at).

Only the element named moves. Arrows, lines, braces, boxes and blobs drawn to it do not follow:
they stay where they were drawn, around the place the element had. To keep a brace or a box with
an element that moves, give the brace or the box a name and the same move, on a line of its own:

```markdown
[[animate: #ball step=1 dx=8]]
[[animate: #ball-box step=1 dx=8]]
```

## Turn, scale, recolor or fade an element

The same `[[animate]]` line changes more than the place of an element:

```zoomdown caption="A blue square turns at the first click, grows and turns red at the second, and fades at the third."
::: slide {#square}
## A square that changes

[[rectangle: #box width=2 height=2 color=BLUE]]

[[animate: #box step=1 angle=0.8]]
[[animate: #box step=2 scale=1.5 color=RED]]
[[animate: #box step=3 opacity=0.3]]
:::
```

| Attribute | The element |
| --- | --- |
| `angle=0.8` | turns about its center, by an angle in radians (3.14 is half a turn), counterclockwise |
| `scale=1.5` | grows to one and a half times its size, about its center (`0.5` halves it) |
| `color=RED` | takes another color |
| `opacity=0.3` | becomes see-through: 0 is invisible, 1 is solid |

One line may change several things at once, as at step 2 above. An element takes one animation
per step, and only while it is shown. Turns add up as moves do: two lines with `angle=0.8` turn an
element by 1.6 in all. `color` and `opacity`, on the other hand, give the final look, whatever
the look before.

## Draw attention to an element

An **effect** draws the eye to an element for a moment and leaves it as it was:

```zoomdown caption="Three clicks, three effects on the same text: indicate, circumscribe and wiggle."
::: slide {#look}
## Look here

The **key** idea of the talk {#idea}

[[effect: indicate #idea step=1]]
[[effect: circumscribe #idea step=2]]
[[effect: wiggle #idea step=3]]
:::
```

| Effect | What happens |
| --- | --- |
| `indicate` | the element grows a little and turns yellow, then goes back |
| `circumscribe` | a yellow rectangle is drawn around it, then fades |
| `wiggle` | it rocks back and forth |
| `flash` | yellow lines burst out from its center |
| `focus` | gray rings close in on it |
| `wave` | a wave runs through it |

`color=` changes the color of an effect: `[[effect: indicate #idea step=1 color=RED]]`. The
manual lists a few more effects.

## Turn one element into another

`[[transform: #a -> #b step=N]]` turns the element `#a` into the element `#b`: its shape bends,
little by little, into the shape of the other. Give `#b` the same step, so that it appears through
the transformation:

```zoomdown
::: slide {#expand}
## Expanding a square

$$ (a+b)^2 $$ {#before}

$$ a^2 + 2ab + b^2 $$ {#after at=center:#before step=1}

[[transform: #before -> #after step=1]]
:::
```

At the first click the formula changes into its expansion, in place. Afterward `#before` counts as
hidden and `#after` as shown. Transformations look best between formulas and between shapes.

With `copy=true`, a copy of `#a` turns into `#b`, and `#a` itself stays where it is.

## Move an element along a path

`[[move-along: #a step=N path=#shape]]` moves an element along the outline of a shape: a circle,
an arc, an ellipse, a rectangle, a polygon or a polyline.

```zoomdown caption="At the first click the blue planet goes once around the gray orbit, from the point marked start and back to it."
::: slide {#planet}
## Around the sun

[[circle: #orbit at=center:#CENTER radius=2.5 color=GRAY]]

[[dot: at=center:#orbit.right color=GRAY sublabel="start" sublabel-side=right sublabel-buff=0.3]]

[[dot: #planet at=center:#orbit.right radius=0.25 color=BLUE]]

[[move-along: #planet step=1 path=#orbit run-time=3]]
:::
```

A circle's outline starts at its rightmost point, marked by the small gray dot, so the planet is
placed there before it moves. It goes counterclockwise and comes back to that point.
`rotate=true` also turns the element so that it faces the way it goes.

## Make a drawing tremble

`tremble=` makes the lines of a drawing quiver, as in an animated sketch. It is an attribute of
the element, not a line of its own, and its value says at which steps the element trembles:

| Written | The element trembles |
| --- | --- |
| `tremble=true` | from the moment it appears, at every step after it |
| `tremble=1` | from the first click on, at every step after it |
| `tremble=1-2` | after the first click, and stops for good at the second |

The trembling fills the time the slide waits for your next click. At each click, the step's own
changes play first; then the element quivers until you click again, if its range still covers
that step. Once a range ends, the element stays still.

```zoomdown caption="At the first click a red warning appears and the server starts to tremble; at the second click it stops, and the warning gives way to Back to normal."
::: slide {#server}
## A server under load

[[icon: server #api size=2 tremble=1-2]]

Too many requests! {step=1 hide=2 color=RED}

Back to normal. {step=2}
:::
```

Here the server trembles while the warning is on the slide, between the first and the second
click, and stays still before and after.

Shapes, arrows and lines, icons, formulas, tables, charts and groups can tremble. It goes well
with the hand-drawn style.

## Set the speed of an animation

An animation lasts as long as a fade, about a third of a second, unless it says otherwise.
`run-time=` sets its length in seconds, and `lag=` delays its start, as for fades. `rate=` sets
how the speed changes on the way:

```zoomdown caption="Two dots cross the slide in two seconds: the blue one, labeled smooth, starts and ends slowly; the red one, labeled linear, keeps the same speed."
::: slide {#rates}
## Two ways to move

[[dot: #smooth at=center:(3,4) radius=0.3 color=BLUE]]

[[dot: #steady at=center:(3,6) radius=0.3 color=RED]]

[smooth]{left-of=#smooth color=BLUE}

[linear]{left-of=#steady color=RED}

[[animate: #smooth step=1 dx=12 run-time=2]]
[[animate: #steady step=1 dx=12 run-time=2 rate=linear]]
:::
```

The blue dot starts slowly, speeds up and slows down at the end: that is the default, `smooth`.
The red one keeps the same speed all the way, with `rate=linear`. The other rates are
`ease-in`, `ease-out`, `ease-in-out`, `rush-into`, `rush-from` and `there-and-back`.

## Play animations one after another

All the animations of a step play at the same time. To play them one after another with a
single click, either delay the later ones with `lag=`, or put them on steps of their own and let
the slide go on by itself with `[[next]]`:

```zoomdown caption="One click moves the ball right, then down."
::: slide {#corner}
## Right, then down

[[circle: #ball radius=0.4 color=BLUE fill-opacity=0.5]]

[[animate: #ball step=1 dx=6]]
[[animate: #ball step=2 dy=3]]
[[next: step=1]]
:::
```

One click moves the ball right and then down. Two moves of the same element need two steps,
since an element takes one animation per step.

## Move the tile of a child slide

`[[animate]]` can also move, turn or scale the tile of a child slide: give it the name of the
child slide. Everything inside the tile moves with it.

```zoomdown caption="The first click slides and tilts the tile, the second zooms into the child slide."
::: slide {#moving}
## A tile on the move

[[include: #inside width=5 preview]]

[[animate: #inside step=1 dx=8 angle=0.2]]
:::

::: slide {#inside}
## The child slide

It moved with its tile.
:::
```

The first click slides and tilts the tile, and the second visits the child where the tile now
stands. `preview` matters here: without it the tile would be empty before the visit, and the move
would not be seen.

## All the options

The markup manual lists every animation with all its attributes: [Steps and
motion](manual-markup.html#steps-and-motion), from `[[animate]]` to `tremble`.
