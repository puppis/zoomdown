---
title: Formulas
description: Write inline and display formulas in TeX, adjust their size and color, and define your own commands.
---

<a class="try" href="tour.html#slide=math">Open in the tour ↗</a>

Write TeX formulas between dollar signs. ZoomDown uses MathJax to draw them as shapes, so they stay
sharp as you zoom.

You can use LaTeX math commands and environments from the MathJax `base` and `ams` packages.
Formulas have no preamble or `\usepackage`. Check [MathJax’s list of
commands](https://docs.mathjax.org/en/latest/input/tex/macros/index.html) to see which package
provides a command. Commands from other packages, such as `\cancel`, are unavailable.

## A formula inside a sentence or on its own line

Use `$…$` for a formula inside a sentence and `$$…$$` to give it a line of its own. Compare the two
versions of Euler’s identity.

```zoomdown caption="Euler's identity inside a sentence, then on a line of its own"
::: slide {#formulas}
## Two kinds of formulas

Inside a sentence, $e^{i\pi} + 1 = 0$ sits on the line of the text.

On a line of its own:

$$ e^{i\pi} + 1 = 0 $$
:::
```

An inline formula inherits the surrounding text’s size and color and wraps with the paragraph. To
display a dollar sign, write `\$`.

A display formula is a separate element. For a long formula, put each `$$` on a line of its own.
Place any attributes on the same line as the closing `$$`.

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

Set `color` to change the entire formula. To color just one part, use `\textcolor{name}{…}` or
`{\color{name} …}`.

```zoomdown caption="A formula all in blue, then the same formula with a in red and b squared in blue"
::: slide {#math-colors}
## Colors

$$ a^2 + b^2 = c^2 $$ {color=BLUE_E font-size=56}

$$ \textcolor{BrickRed}{a}^2 + {\color{RoyalBlue} b^2} = c^2 $$ {font-size=56}
:::
```

Inside a formula, the color names are those of LaTeX's `dvipsnames` (`BrickRed`, `RoyalBlue`,
`OliveGreen`, …) and the color names of web pages.

Use `\colorbox{yellow}{5}` for a colored background, `\fbox{5}` for a frame or
`\fcolorbox{red}{yellow}{5}` for both. As in LaTeX, these commands set their contents as text.

## The size of a formula

In a 28-point paragraph, `$x$` matches the surrounding letters. For a display formula, set
`font-size` directly, as in `font-size=56` above. A formula that’s too wide shrinks to fit. Use
`width=6` to limit its width to 6 units.

## Commands of your own

To reuse commands throughout a deck, define them under `macros` in the settings between the two
`---` lines at the top of the file.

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

Map each command name to its replacement. For a command with arguments, supply a list containing
the replacement (with `#1`, `#2` and so on) and the number of arguments. Single quotes preserve
backslashes. A `\newcommand` inside a formula applies only to that formula.

This is also where the commands of an existing LaTeX preamble go. `\newcommand{\R}{\mathbb{R}}`
becomes `R: '\mathbb{R}'`, and `\DeclareMathOperator{\rank}{rank}` becomes
`rank: '\operatorname{rank}'`. A command that needs a package MathJax lacks must be rewritten
with commands it has.

If MathJax can’t read a formula, the preview shows the line and the error message. For example,
`Undefined control sequence \cancel` means that MathJax doesn’t recognize `\cancel`.

All the options: [Display math](manual-markup.html#display-math),
[Inline markup](manual-markup.html#inline-markup) and the `macros` setting under
[Settings](manual-markup.html#settings) in the markup manual.
