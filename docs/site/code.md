---
title: Code listings
description: Program code shown as written, with colors for common languages, keywords of your own for pseudocode, and formulas inside pseudocode.
---

<a class="try" href="tour.html#slide=listings">Open in the tour ↗</a>

A block of code between two lines of three backticks is shown as written, in a typewriter face,
with colors for its language. This is how Markdown writes code, too.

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

The name after the opening backticks, `python` here, is the language: it chooses the colors.
The lines are shown as they are written, spaces included, except that each tab becomes four
spaces. Attributes go on the opening line, after the language:

````markdown
```python {font-size=18 step=1}
print("shown at the first click")
```
````

A listing is a little smaller than the text around it: 80 % of its size, unless `font-size` says
otherwise. To show code inside a sentence, write it between single backticks, as in
[Text and lists](text.html).

## Long lines make the whole listing smaller

The lines of a listing never wrap. A listing wider than the slide shrinks as a whole until it
fits: every line gets smaller, not only the long one. On a projector, a shrunk listing can be hard
to read. Compare the same code with one long line, and with that line broken by hand:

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

`width` on a listing sets the width it may take, and shrinks it in the same way:
`{width=8}` keeps a listing at most 8 units wide.

## Languages with colors

Common languages have colors for their keywords, strings, comments and numbers: `python`,
`javascript`, `typescript`, `java`, `c`, `cpp`, `rust`, `go`, `bash`, `json`, `latex`, `html`,
`markdown` (which also colors the markup of ZoomDown decks) and a few more, listed in the manual.

Any other name, or no name, shows the code in a single color, unless the deck has a file for that
name (see the next section). The colors follow the slide: dark text on a light background gets
colors for a light background, and the other way around.

## Pseudocode with keywords of your own

Pseudocode has no fixed keywords: every course writes its own. A deck names them in a small file,
`pseudo.json`, in a folder `languages` inside the deck's folder:

```text
talk/
  slides.zd
  languages/
    pseudo.json
```

`pseudo.json` lists the words to color:

```json
{
  "keywords": ["procedure", "if", "then", "else", "while", "do", "for", "each", "return"],
  "types": ["integer", "boolean", "set"],
  "lineComment": ["//"]
}
```

A listing in `slides.zd` then names the file, without `.json`, as its language:

````markdown
```pseudo
procedure gcd(a, b)
  while b ≠ 0 do            // Euclid
    (a, b) := (b, a mod b)
  return a
```
````

Keywords take the color of keywords, types the color of types, and `//` starts a comment. Add
the words of your own algorithms (`send`, `receive`, `parent`) to the lists. Such a file can say
more, such as which characters start a string: the
[markup manual](manual-markup.html#library-folders) lists everything it may hold.

## Formulas in pseudocode

A listing shows `$L_i$` as it is typed, dollars included. `math=true` on a listing typesets what
is between dollars as formulas, on the lines of the code. In such a listing, `~…~` and `^…^`
also make a subscript and a superscript, as in
[text](text.html#subscripts-and-superscripts):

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

The code keeps its columns before and after each formula. To write a dollar sign in such a
listing, write `\$`.

### Keywords and formulas together

The language file can turn on formulas too: with `"math": true` in `pseudo.json`, every `pseudo`
listing colors its keywords and typesets its formulas, without `math=true` on each one. This is
the whole setup, in the same two files as above. `languages/pseudo.json`:

```json
{
  "keywords": ["procedure", "if", "then", "else", "while", "do", "return"],
  "lineComment": ["//"],
  "math": true
}
```

`slides.zd`:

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

And the result, with `procedure`, `while`, `do` and `return` in the color of keywords and the
formulas typeset:

```zoomdown src=live/pseudocode.zd caption="Euclid's algorithm in pseudocode: keywords in color, formulas typeset, a comment at the end of the second line"
```

> **Tip** To show markup that itself contains a listing, open the outer block with four
> backticks, as the examples on this page do.

All the options: [Code listings](manual-markup.html#code-listings) in the markup manual.
