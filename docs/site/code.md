---
title: Code listings
description: Highlight source code, choose keywords for pseudocode and typeset formulas inside a listing.
---

<a class="try" href="tour.html#slide=listings">Open in the tour ↗</a>

Enclose code between two lines of three backticks, as in Markdown. ZoomDown preserves indentation
and displays the listing in a monospace font with syntax highlighting.

## Show a block of code

````zoomdown caption="A Python function of four lines, with its keywords in color"
::: slide {#listing}
## A listing

```python
def visit(slide):
    yield slide
    for child in slide.children:
        yield from visit(child)
```
:::
````

Put the language name (here, `python`) after the opening backticks to select syntax highlighting.
ZoomDown preserves spaces and replaces each tab with four spaces. Add attributes after the language
name.

````markdown
```python {font-size=18 step=1}
print("shown at the first click")
```
````

By default, code uses 80% of the surrounding text size. Set `font-size` to change it. For [inline
code](text.html), use single backticks.

## Long lines make the whole listing smaller

Code never wraps. A single long line can shrink the entire listing, making it hard to read on a
projector. Compare the original with a version where the author splits that line.

````zoomdown caption="Two slides: a listing shrunk by one long line, then the same code at full size with the line broken by hand"
::: slide {#long-line}
## One long line

```python
def visit(slide):
    yield slide
    for child in sorted(slide.children, key=lambda child: (child.step, child.name)): yield from visit(child)  # in the order of their steps
```
:::

::: slide {#broken-line}
## The line broken by hand

```python
def visit(slide):
    yield slide
    # the children, in the order of their steps
    by_step = lambda child: (child.step, child.name)
    for child in sorted(slide.children, key=by_step):
        yield from visit(child)
```
:::
````

Use `width` to limit the width of a listing. For example, `{width=8}` shrinks the listing if it
exceeds 8 units.

## Languages with colors

ZoomDown highlights keywords, strings, comments and numbers in languages including `python`,
`javascript`, `typescript`, `java`, `c`, `cpp`, `rust`, `go`, `bash`, `json`, `latex`, `html` and
`markdown`. The last option also highlights ZoomDown markup. See the manual for the complete list.

If you omit the language or use an unknown name, the listing appears in one color unless you define
the language yourself. Highlight colors adapt to light and dark slides.

## Pseudocode with keywords of your own

Choose the keywords that match your course. Save them in `languages/pseudo.json` inside the deck
folder.

```text
talk/
  slides.zd
  languages/
    pseudo.json
```

List the words to highlight in `pseudo.json`.

```json
{
  "keywords": ["procedure", "if", "then", "else", "while", "do", "for", "each", "return"],
  "types": ["integer", "boolean", "set"],
  "lineComment": ["//"]
}
```

In `slides.zd`, use the filename without `.json` as the language name.

````markdown
```pseudo
procedure gcd(a, b)
  while b ≠ 0 do            // Euclid
    (a, b) := (b, a mod b)
  return a
```
````

Keywords and types appear in different colors, and `//` starts a comment. Add terms from your own
algorithms, such as `send`, `receive` or `parent`. You can also specify how strings begin. See the
[markup manual](manual-markup.html#library-folders) for all options.

## Formulas in pseudocode

By default, a listing displays `$L_i$` literally. Add `math=true` to typeset formulas between
dollar signs. You can then use `~…~` for subscripts and `^…^` for superscripts, just as in
[ordinary text](text.html#subscripts-and-superscripts).

````zoomdown caption="Five lines of pseudocode with formulas typeset on the lines of the code"
::: slide {#pseudo-math}
## Pseudocode with formulas

```text {math=true}
upon receiving $m$ from $q$ do
  if $\mathit{parent}_p = \bot$ then      // the first time
    $\mathit{parent}_p \gets q$
    send $m$ to every $r \in N_p \setminus \{q\}$
  wait for ack~r~ from every r
```
:::
````

Columns stay aligned on either side of a formula. Use `\$` to display a dollar sign.

### Keywords and formulas together

To enable math in every `pseudo` listing, set `"math": true` in the language file. You can then
omit `math=true` on individual listings. Start with `languages/pseudo.json`.

```json
{
  "keywords": ["procedure", "if", "then", "else", "while", "do", "return"],
  "lineComment": ["//"],
  "math": true
}
```

Use the language in `slides.zd`.

````markdown
::: slide {#gcd}
## Euclid's algorithm

```pseudo
procedure gcd($a$, $b$)
  while $b \neq 0$ do              // the remainder shrinks
    $(a, b) \gets (b, a \bmod b)$
  return $a$
```
:::
````

The result combines typeset formulas with highlighting for `procedure`, `while`, `do` and `return`.

```zoomdown src=live/pseudocode.zd caption="Euclid's algorithm in pseudocode: keywords in color, formulas typeset, a comment at the end of the second line"
```

> **Tip** To show markup that itself contains a listing, open the outer block with four
> backticks, as the examples on this page do.

All the options: [Code listings](manual-markup.html#code-listings) in the markup manual.
