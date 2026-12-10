---
title: Animations
description: Move, turn, scale, recolor or fade an element on a click, draw attention to it, turn one element into another, move it along a path, make it tremble, set the speed, play animations one after another, and move the tile of a child slide.
---

<a class="try" href="tour.html#slide=animations">Open in the tour ↗</a>

Steps show and hide elements. An **animation** changes an element that is already on the slide: it
moves it, turns it, changes its color, or turns it into another element. Each animation is a line
in double brackets. The line names the element by its name and says at which step it plays.

## Move an element on a click

```zoomdown
::: slide {#roll}
## A rolling ball

[[circle: #ball radius=0.5 color=BLUE fill-opacity=0.5]]

[[animate: #ball step=1 dx=8]]
:::
```

At the first click, the ball moves 8 units to the right. `dx` moves an element to the right (to
the left when negative), and `dy` moves it down (up when negative).

An animation can also say where the element ends up, rather than how far it goes:

- `x=12` and `y=5` move the element's top-left corner to that point of the slide.
  `anchor=center` on the line moves its center there instead.
- `at=center:#goal` moves its center onto the center of the element named `goal`, as `at=` does
  in [Placing elements](positioning.html#put-a-point-of-an-element-on-a-point-of-another-at).

## Turn, scale, recolor or fade an element

The same `[[animate]]` line changes more than the place of an element:

```zoomdown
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
per step, and only while it is shown.

## Draw attention to an element

An **effect** draws the eye to an element for a moment and leaves it as it was:

```zoomdown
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

```zoomdown
::: slide {#planet}
## Around the sun

[[circle: #orbit at=center:#CENTER radius=2.5 color=GRAY]]

[[dot: #planet at=center:#orbit.right radius=0.25 color=BLUE]]

[[move-along: #planet step=1 path=#orbit run-time=3]]
:::
```

A circle's outline starts at its rightmost point, so the planet is placed there before it moves.
`rotate=true` also turns the element so that it faces the way it goes.

## Make a drawing tremble

`tremble=` makes the lines of a drawing quiver, as in an animated sketch. It is an attribute of
the element, not a line of its own:

```zoomdown
::: slide {#server}
## A server under load

[[icon: server #api size=2 tremble=1-2]]

Too many requests! {step=1 hide=2 color=RED}

Back to normal. {step=2}
:::
```

`tremble=1-2` trembles from step 1 until step 2. `tremble=1` trembles from step 1 on, and
`tremble=true` from the moment the element appears. Like a looping picture, a trembling element
keeps moving until the next click.

Shapes, arrows and lines, icons, formulas, tables, charts and groups can tremble. It goes well
with the hand-drawn style.

## Set the speed of an animation

An animation lasts as long as a fade, about a third of a second, unless it says otherwise.
`run-time=` sets its length in seconds, and `lag=` delays its start, as for fades. `rate=` sets
how the speed changes on the way:

```zoomdown
::: slide {#rates}
## Two ways to move

[[dot: #smooth radius=0.3 color=BLUE]]

[[dot: #steady radius=0.3 color=RED]]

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

```zoomdown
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

```zoomdown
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
