---
title: Styles and classes
description: Give elements a common look by name: a style defined once and used with .name, styles that apply to every heading or paragraph, and which setting wins.
---

<a class="try" href="tour.html#slide=styles">Open in the tour ↗</a>

A style is a name for a set of attributes. Instead of writing `font-size=18 color=GRAY` on every
footnote, you define a style named `footnote` once, and write `.footnote` on each footnote. To
change the look of all the footnotes, you change one line.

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

The `::: styles` block defines the style: its name, a colon, then its attributes, one style per
line. The block stands outside the slides, before them or between two of them, and serves the
whole deck.

`.footnote` among the attributes of an element applies the style. We say that the element has
the **class** `footnote`. An element can have several classes, `{.footnote .remark}`: when two of
them set the same attribute, the last one wins. A class that no style defines is an error.

A slide can have classes too, `::: slide {#proof .tall}`. It takes from them what a slide has in
common with others: its size, where its flow starts (`flow-top`, `flow-left`), its transition,
`preview` and `debug`. A style named `slide` gives these to every slide, and a class wins over it.

## Style every heading or every paragraph

A style named after a kind of element applies to every element of that kind, with no class to
write:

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

The names you will use most:

| Name | Applies to |
| --- | --- |
| `heading` | every heading; `h1` to `h6` for the headings of one level |
| `body` | paragraphs and list items |
| `math`, `code`, `image`, `table`, `chart` | formulas, code listings, images, tables, charts |
| `group`, `include` | groups, tiles |
| `slide` | every slide: `slide: width=20` makes every slide 20 units wide, unless it gives a size of its own |

The drawings of the Diagrams section, such as shapes and arrows, have such names too. The manual
lists them all.

## Which attribute wins

An element can get the same attribute from several places. The closest one wins:

1. what is written on the element itself;
2. its classes, and among them the last one written;
3. the styles of its kind, the more specific first: `h2` before `heading`;
4. the `font`, `font-size` and `color` of the group it is in, seen on the previous page;
5. the settings of the deck, explained on the next page.

So `[A remark]{.footnote color=RED}` is red, whatever the `footnote` style says. Here the styles of
a kind and a group set the same attributes:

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

The heading is red: `h2` is more specific than `heading`, so its color wins. Its size, 36, comes
from the `heading` style, which comes before the group. The paragraph has no style of its kind
here, so it takes the color and the size of the group.

A style gives an element only the attributes that fit it, and leaves out the others without a
word. A formula takes no `font`, for instance, so a style `hand: font=Zeyada color=BLUE` makes a
formula blue and leaves its font alone. Written on the formula itself, `font=Zeyada` is an error,
and so is a class that no style defines.

## Styles that place elements

A style can hold any attribute, a place too. With `#LAST`, a caption style hangs each caption
under the element written just before it:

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

Each `#LAST` names the element before that caption: the first formula for the first caption, the
second formula for the second one. A caption with a place of its own keeps it: a place from a style only
fills in what the element leaves free. So `[a caption]{.caption right-of=#euler}` stands right of
the formula, not below it: the element's own direction wins over the style's.

## Build a style on another one

A style can start from another one, by naming its class: `warning: .footnote color=RED` is a
footnote in red. The style it starts from must be defined before it.

## Where else styles can be written

Styles can also be written in the settings at the top of a deck, explained on the next page. A set
of styles shared by several decks can be kept in a file of its own, a theme, explained in
[Reusing markup and extending a deck](extending.html#change-the-look-of-a-whole-deck-with-a-theme).

The markup manual has the full list of names and rules:
[Style roles and classes](manual-markup.html#style-roles-and-classes) and
[::: styles](manual-markup.html#styles).
