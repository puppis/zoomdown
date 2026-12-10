---
title: Code listings
description: Program code shown as written, with colors for common languages, keywords of your own for pseudocode, and formulas inside pseudocode.
---

<a class="try" href="tour.html#slide=listings">Open in the tour ↗</a>

A block of code between two lines of three backticks is shown as written, in a typewriter face,
with colors for its language. This is how Markdown writes code, too.

## Show a block of code

````zoomdown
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
The lines are shown exactly as they are written, spaces included. They never wrap: a listing
wider than the slide shrinks until it fits. A tab counts as four spaces.

Attributes go on the opening line, after the language:

````markdown
```python {font-size=18 step=1}
print("shown at the first click")
```
````

A listing is a little smaller than the text around it: 80 % of its size, unless `font-size` says
otherwise. To show code inside a sentence, write it between single backticks, as in
[Text and lists](text.html).

## Languages with colors

Common languages have colors for their keywords, strings, comments and numbers: `python`,
`javascript`, `typescript`, `java`, `c`, `cpp`, `rust`, `go`, `bash`, `json`, `latex`, `html`,
`markdown` (which also colors the markup of ZoomDown decks) and a few more, listed in the manual.

Any other name, or no name, shows the code in a single color, unless the deck has a file for that
name (see the next section). The colors follow the slide: dark text on a light background gets
colors for a light background, and the other way around.

## Pseudocode with keywords of your own

Pseudocode has no fixed keywords: every course writes its own. A deck names them in a small file,
`pseudo.json`, in a folder `languages` next to the deck file:

```json
{
  "keywords": ["procedure", "if", "then", "else", "while", "do", "for", "each", "return"],
  "types": ["integer", "boolean", "set"],
  "lineComment": ["//"]
}
```

A listing then names the file, without `.json`, as its language:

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

````zoomdown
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

The code keeps its columns before and after each formula. `"math": true` in a language file does
the same for every listing in that language. To write a dollar sign in such a listing, write
`\$`.

> **Tip** To show markup that itself contains a listing, open the outer block with four
> backticks, as the examples on this page do.

All the options: [Code listings](manual-markup.html#code-listings) in the markup manual.
