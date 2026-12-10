---
title: Formulas
description: Formulas inside a sentence and on a line of their own, written in LaTeX, with colors, sizes and commands of your own.
---

<a class="try" href="tour.html#slide=math">Open in the tour ↗</a>

Formulas are written in LaTeX, between dollar signs, as in a LaTeX document. ZoomDown typesets
them with MathJax and draws them as shapes, so they stay sharp at any zoom.

## A formula inside a sentence or on its own line

`$…$` puts a formula inside a sentence. `$$…$$` puts it on a line of its own:

```zoomdown
::: slide {#formulas}
## Two kinds of formulas

Inside a sentence: $\int_0^1 x^2\,dx = \tfrac13$, on the line of the text.

$$ \sum_{k=0}^{n} \binom{n}{k} = 2^n $$

A formula on its own line is an element, like a paragraph.
:::
```

A formula inside a sentence sits on the line of the text, takes its size and its color, and
wraps with the paragraph. To write a dollar sign in text, write `\$`.

A formula on its own line is an element of the slide, below the element before it. `$$` may also
stand on lines of their own around a longer formula. Its attributes go right after the closing
`$$`, on the same line:

```markdown
$$ E = mc^2 $$ {font-size=40}

$$
\begin{aligned}
(a+b)^2 &= (a+b)(a+b) \\
        &= a^2 + 2ab + b^2
\end{aligned}
$$ {step=1}
```

The environments of LaTeX's `amsmath` package, such as `aligned` and `cases`, are available.

## Colors in a formula

`color` on a formula colors all of it. Inside the formula, `\textcolor{name}{…}` and
`{\color{name} …}` color a part:

```zoomdown
::: slide {#math-colors}
## Colors

$$ a^2 + b^2 = c^2 $$ {color=TEAL}

$$ \textcolor{Orange}{a}^2 + {\color{Cerulean} b^2} = c^2 $$
:::
```

Inside a formula, the color names are those of LaTeX's `dvipsnames` (`Orange`, `Cerulean`,
`OliveGreen`, …) and the color names of web pages.

## The size of a formula

A formula has the size of the text it sits in: `$x$` in a paragraph of 28 points is as large as
the letters around it. `font-size` gives a formula on its own line a size of its own. A formula
wider than the slide shrinks to fit, and `width=6` keeps it at most 6 units wide.

## Commands of your own

A deck can define LaTeX commands for all its formulas. They go in the deck settings, the block
between two `---` lines at the very top of the deck file, under `macros`:

```markdown
---
macros:
  N: '\mathbb{N}'
  R: '\mathbb{R}'
  pair: ['\langle #1, #2 \rangle', 2]
---

::: slide {#sets}
$\N \subset \R$ and $\pair{x}{y} \in \R^2$.
:::
```

A command is its name and what it stands for. One that takes arguments is a list: what it stands
for, with `#1`, `#2`, … for the arguments, and how many arguments it takes. The single quotes keep
the backslashes as they are written. `\newcommand` inside a formula works too, but only in that
formula.

A formula that LaTeX cannot read, for instance one with an unknown command, is an error: the
preview shows its line and the reason.

All the options: [Display math](manual-markup.html#display-math),
[Inline markup](manual-markup.html#inline-markup) and the `macros` setting under
[Settings](manual-markup.html#settings) in the markup manual.
