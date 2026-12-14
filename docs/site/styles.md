---
title: Styles and classes
description: Define reusable styles, apply them to individual elements or entire categories, and see which settings take precedence.
---

<a class="try" href="tour.html#slide=styles">Open in the tour ↗</a>

A style gives a name to a set of attributes. Define `footnote` once with `font-size=18 color=GRAY`,
then use `.footnote` on each footnote. Edit one line to change them all.

## Define a style and use it

```zoomdown caption="A sentence and a formula, then two smaller gray footnotes."
::: styles
footnote: font-size=18 color=GRAY
:::

::: slide {#styled width=16 height=4.5}

The sum of the first n numbers:

$$ 1 + 2 + \dots + n = \frac{n(n+1)}{2} $$

Gauss is said to have found it as a schoolboy. {.footnote}

The proof pairs the first number with the last one. {.footnote}

:::
```

Define one style per line inside `::: styles`. Write the name, a colon and the attributes. Place
the block before the first slide or between slides. It applies to the whole deck.

Add `.footnote` to an element’s attributes to give it the **class** `footnote`. You can combine
classes, as in `{.footnote .remark}`. If both set the same attribute, the last class wins. An
undefined class causes an error.

Slides can use classes too, as in `::: slide {#proof .tall}`. A slide style can set dimensions,
`flow-top`, `flow-left`, the transition, `preview` and `debug`. The style named `slide` supplies
defaults for every slide. Classes override those defaults.

## Style every heading or every paragraph

Name a style after an element type to apply it to all elements of that type automatically.

```zoomdown caption="A blue heading, then a paragraph and a list item in a smaller size."
::: styles
heading: color=BLUE_E
body: font-size=22
:::

::: slide {#roles width=16 height=3.6}

## Every heading is blue

Every paragraph is a little smaller.

- and so is every item of a list

:::
```

The table lists common style names.

| Name | Applies to |
| --- | --- |
| `heading` | every heading; `h1` to `h6` for the headings of one level |
| `body` | paragraphs and list items |
| `math`, `code`, `image`, `table`, `chart` | formulas, code listings, images, tables, charts |
| `group`, `include` | groups, tiles |
| `slide` | every slide: `slide: width=20` makes every slide 20 units wide, unless it gives a size of its own |

Shapes and arrows also have style names. See the manual for the complete list.

## Which attribute wins

When several settings specify the same attribute, ZoomDown uses the first match in this list.

1. An attribute on the element itself.
2. A class on the element, starting with the last class listed.
3. A style for the element type, starting with the most specific (`h2` before `heading`).
4. The containing group’s `font`, `font-size` or `color`.
5. The deck’s settings.

For example, `[A remark]{.footnote color=RED}` is always red. The example below shows what happens
when a group and an element type both set the same attributes.

```zoomdown caption="In a group written in green, a large red heading and a small green paragraph."
::: styles
heading: color=BLUE font-size=36
h2: color=RED
:::

::: slide {#wins width=16 height=2.8}

::: group {color=GREEN font-size=22}
## A heading of level 2

A paragraph of the group.
:::

:::
```

The heading gets its red color from `h2`, which takes precedence over `heading`. Its size, 36,
comes from `heading`, which takes precedence over the group. With no paragraph style defined, the
paragraph inherits both settings from the group.

ZoomDown ignores style attributes that don’t apply to an element. For example, `hand: font=Zeyada
color=BLUE` turns a formula blue without changing its font. Setting `font=Zeyada` directly on the
formula causes an error, as does using an undefined class.

## Styles that place elements

Styles can also specify positions. Use `#LAST` in a caption style to place each caption below the
preceding element.

```zoomdown caption="Two formulas side by side, each with a small gray caption under it."
::: styles
caption: below=#LAST font-size=18 color=GRAY
:::

::: slide {#captions width=16 height=2.6}

$$ e^{i\pi} + 1 = 0 $$ {#euler}

[Euler's identity]{.caption}

$$ a^2 + b^2 = c^2 $$ {right-of=#euler buff=3}

[the theorem of Pythagoras]{.caption}

:::
```

For each caption, `#LAST` refers to the formula just above it. Explicit positioning overrides the
style. For instance, `[a caption]{.caption right-of=#euler}` places the caption to the right of the
formula.

## Build a style on another one

To build on an existing style, use its class name. For instance, `warning: .footnote color=RED`
makes a red footnote. Define `footnote` first.

## Where else styles can be written

You can define styles in the [deck settings](configuration.html) or share them across decks in a
[theme file](extending.html#change-the-look-of-a-whole-deck-with-a-theme).

The markup manual has the full list of names and rules:
[Style roles and classes](manual-markup.html#style-roles-and-classes) and
[::: styles](manual-markup.html#styles).
