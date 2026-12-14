---
title: Formulas
description: Formulas inside a sentence and on a line of their own, written in TeX as in LaTeX, with colors, sizes and commands of your own.
---

<a class="try" href="tour.html#slide=math">Open in the tour ↗</a>

Formulas are written in TeX, the language of formulas in LaTeX, between dollar signs.
ZoomDown typesets them with MathJax and draws them as shapes, so they stay sharp at any zoom.

A formula is not a LaTeX document: it has no preamble and no `\usepackage`. It may use the
commands and environments of LaTeX's math mode and of the `amsmath` package, which MathJax's
base and `ams` packages provide. [MathJax's list of commands](https://docs.mathjax.org/en/latest/input/tex/macros/index.html)
names the package of each one: the commands of other packages, such as `\cancel`, are not
available.

## A formula inside a sentence or on its own line

`$…$` puts a formula inside a sentence. `$$…$$` puts it on a line of its own. Here is the same
formula both ways:

```zoomdown caption="Euler's identity inside a sentence, then on a line of its own"
::: slide {#formulas}
## Two kinds of formulas

Inside a sentence, $e^{i\pi} + 1 = 0$ sits on the line of the text.

On a line of its own:

$$ e^{i\pi} + 1 = 0 $$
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

```zoomdown caption="A formula all in blue, then the same formula with a in red and b squared in blue"
::: slide {#math-colors}
## Colors

$$ a^2 + b^2 = c^2 $$ {color=BLUE_E font-size=56}

$$ \textcolor{BrickRed}{a}^2 + {\color{RoyalBlue} b^2} = c^2 $$ {font-size=56}
:::
```

Inside a formula, the color names are those of LaTeX's `dvipsnames` (`BrickRed`, `RoyalBlue`,
`OliveGreen`, …) and the color names of web pages.

`\colorbox{yellow}{5}` puts a part on a colored background, and `\fcolorbox{red}{yellow}{5}`
frames it too; `\fbox{5}` only frames it. As in LaTeX, what they hold is set as text.

## The size of a formula

A formula has the size of the text it sits in: `$x$` in a paragraph of 28 points is as large as
the letters around it. `font-size` gives a formula on its own line a size of its own, as
`font-size=56` does in the example above. A formula
wider than the slide shrinks to fit, and `width=6` keeps it at most 6 units wide.

## Commands of your own

A deck can define commands of its own for all its formulas. They go in the deck settings, the
block between two `---` lines at the very top of the deck file, under `macros`:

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

This is also where the commands of an existing LaTeX preamble go. `\newcommand{\R}{\mathbb{R}}`
becomes `R: '\mathbb{R}'`, and `\DeclareMathOperator{\rank}{rank}` becomes
`rank: '\operatorname{rank}'`. A command that needs a package MathJax lacks must be rewritten
with commands it has.

A formula that MathJax cannot read is an error. The preview shows its line and MathJax's own
message, such as `Undefined control sequence \cancel` for a command it does not know.

All the options: [Display math](manual-markup.html#display-math),
[Inline markup](manual-markup.html#inline-markup) and the `macros` setting under
[Settings](manual-markup.html#settings) in the markup manual.
