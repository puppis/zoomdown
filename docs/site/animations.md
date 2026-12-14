---
title: Animations
description: Move, rotate and transform elements. Combine animations, control their timing and scroll through long slides.
---

<a class="try" href="tour.html#slide=animations">Open in the tour ↗</a>

Steps reveal and hide elements. An **animation** can move an element, rotate it, change its color
or turn it into another element. Write each animation in double brackets and specify the element ID
and step.

## Move an element on a click

```zoomdown caption="The ball moves 8 units right at the first click, then 4 more at the second: 12 units in all."
::: slide {#roll}
## A rolling ball

[[circle: #ball radius=0.5 color=BLUE fill-opacity=0.5]]

[[animate: #ball step=1 dx=8]]
[[animate: #ball step=2 dx=4]]
:::
```

Positive `dx` moves right and positive `dy` moves down. Use negative values to move left or up.
Each move starts where the previous one ended. The first click moves the ball 8 units right and the
second moves it 4 more, for a total of 12. With `dx=-3` on the second click, it would move back 3
units.

You can also specify a destination.

- `x=12` and `y=5` move the element's top-left corner to that point of the slide.
  `anchor=center` on the line moves its center there instead.
- `at=center:#goal` moves its center onto the center of the element named `goal`, as `at=` does
  in [Placing elements](positioning.html#put-a-point-of-an-element-on-a-point-of-another-at).

Only the named element moves. Arrows, lines, braces, boxes and blobs stay in their original
positions. To move a box or brace along with its contents, give it an ID and repeat the same move
on a separate line.

```markdown
[[animate: #ball step=1 dx=8]]
[[animate: #ball-box step=1 dx=8]]
```

## Turn, scale, recolor or fade an element

Use `[[animate]]` to change other properties too.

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

Set `anchor=top-right` to rotate or scale around the top-right corner. When you also set a
destination with `x`, `y` or `at=`, the chosen anchor moves to that point.

Each element can have one animation per step, but a single animation can change several properties
at once. The element must be visible, appearing or disappearing during that step. To slide a card
into view, use the same step for the card’s entrance and an `[[animate]]` directive with `dx=`.

Rotations add up just like moves. Two rotations of `angle=0.8` give a total of 1.6 radians. The
values of `color` and `opacity` specify the final appearance directly.

## Draw attention to an element

An **effect** briefly highlights an element, then restores its original appearance.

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

Use `[[transform: #a -> #b step=N]]` to morph the shape of `#a` into `#b`. Assign the same step to
`#b` so it appears as part of the transformation.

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

A circle’s path begins at its rightmost point, marked by the gray dot. Start the planet there. It
travels counterclockwise and returns to the dot. Set `rotate=true` to turn the planet as it moves
so it faces the direction of travel.

## Make a drawing tremble

Add `tremble=` to an element to make its lines quiver like an animated sketch. The value specifies
the steps during which it trembles.

| Written | The element trembles |
| --- | --- |
| `tremble=true` | from the moment it appears, at every step after it |
| `tremble=1` | from the first click on, at every step after it |
| `tremble=1-2` | after the first click, and stops for good at the second |

The step’s animations play first. If the step falls within the specified range, the drawing then
trembles until the next click. It stays still after the range ends.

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

The default duration is about a third of a second, as for fades. Use `run-time=` for the duration
in seconds, `lag=` for the delay before starting and `rate=` to control how the speed changes.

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

The blue dot uses the default `smooth` rate. It starts slowly, speeds up and slows down again. The
red dot moves at a constant speed with `rate=linear`. Other options include `ease-in`, `ease-out`,
`ease-in-out`, `rush-into`, `rush-from` and `there-and-back`.

## Play animations one after another

Animations on the same step start together. To play a sequence with one click, stagger their starts
with `lag=` or use separate steps linked by `[[next]]`.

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

To move, rotate or scale a tile, use `[[animate]]` with the child slide’s ID. The contents move
with the tile.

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

The first click moves and tilts the tile. The second zooms into the child at its new position. Use
`preview` so the audience can see the contents move before the visit.

## Move the view along a long slide

A long derivation or a detailed run of an algorithm may need more than one screen. Keep it on one
slide and let the content extend past the bottom. Use `[[move-viewport]]` to scroll down on a
click.

```zoomdown caption="The view stays on the claim for two clicks, then moves down twice: each time the end of what came before stays in view, above what is new."
::: slide {#sum}
## The first n numbers

**Claim.** $1 + 2 + \dots + n = \frac{n(n+1)}{2}$ {#claim}

Write the sum twice, the second time backwards: {step=1}

$$ \begin{aligned} S &= 1 + 2 + \dots + n \\ S &= n + (n-1) + \dots + 1 \end{aligned} $$ {step=2}

[[move-viewport: below=#claim step=3]]

Add them column by column: each column sums to $n+1$. {#add step=3}

$$ 2S = (n+1) + (n+1) + \dots + (n+1) = n(n+1) $$ {step=4}

[[move-viewport: top-aligned=#add step=5]]

Halve: $S = \frac{n(n+1)}{2}$. {step=5}

The same trick sums any arithmetic sequence. {above-right-of=#BOTTOMLEFT step=6}
:::
```

With `below=#claim`, the view moves down until the claim is just out of sight. With
`top-aligned=#add`, it stops with “Add them” at the top. New content for that step appears once the
camera arrives.

The view keeps the slide’s dimensions. It can move right or down. A direction changes only its own
coordinate. You can also use `at=`, `dx` and `dy`. Add `buff` for extra space after a directional
move.

On a scrolling slide, `#TOP`, `#BOTTOM`, the corners and `#CENTER` refer to the view at the
element’s step. Here the last line sits at the bottom of the final view. The name `#VIEWPORT`
refers to the current view itself. For instance, `[[move-viewport: at=top-left:#VIEWPORT.left]]`
scrolls down by half a screen.

The parent’s tile shows the entire slide at the scale set for the first view. Content below the
tile starts after the full slide. Printing produces one page per stopping point.

## All the options

The markup manual lists every animation with all its attributes: [Steps and
motion](manual-markup.html#steps-and-motion), from `[[animate]]` to `tremble`.
