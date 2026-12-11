---
title: Deck settings
description: The block at the top of a deck: its title, the size of its slides, colors, fonts, spacing, formula macros, styles, and a settings file shared by several decks.
---

<a class="try" href="tour.html#slide=config">Open in the tour ↗</a>

Some settings belong to the whole deck rather than to one slide: its title, the size of its slides,
its colors and its fonts. They sit at the very top of the deck file, between two lines of three
dashes. A deck without them has the default settings.

## The settings block at the top of a deck

```markdown
---
title: Graph algorithms
layout:
  font-size: 24
---

::: slide {#intro}
# Graph algorithms
:::
```

The block starts on the first line of the file, with `---`, and ends at the next `---`. Each line
holds one setting: its name, a colon and its value. A setting that holds other settings, such as
`layout`, has them on the lines below it, indented by two spaces. This way of writing settings is
called YAML. In the manual this block is called the front matter.

The setting `layout` holds the fonts, sizes and spaces of the slides. Despite its name, it has
nothing to do with the layouts of [Rows, columns and grids](layouts.html).

A setting with a wrong name is an error, and the message lists the names allowed. The preview
reloads when you save, as for any change to the deck.

## The title of a deck

`title` names the deck: the browser tab and the outline show it. Without a title, the deck is named
after the folder that holds it.

## The size and shape of the slides

Slides are 16 units wide and 9 high, the shape of a wide screen, unless they say otherwise. Two
settings change shapes for the whole deck, and each one changes a different thing:

- `default-slide-size`, under `layout`, is the size of every slide that gives none: the shape of
  the slides.
- `viewport` is the shape of the picture the player fits each slide into, `16x9` unless it says
  otherwise: the shape of the screen you mean to present on.

When the two shapes differ, the player shows the slide as large as the picture allows, centered,
and the rest of the picture shows what lies around the slide: its parent, for a child slide, or
the background. A 4:3 slide, 12 units wide and 9 high, in a 16:9 picture fills its height and
leaves 2 units free on each side. A 16:9 slide in a 4:3 picture fills its width and leaves room
above and below. That room is still part of the picture: you can draw there with the pen.

A deck for an old 4:3 projector sets both, so that its slides fill the picture:

```markdown
---
viewport: 4x3
layout:
  default-slide-size: [12, 9]
---
```

A slide that gives only a `width`, or only a `height`, keeps the proportions of the default size.

The player's window may have yet another shape. The picture is then centered in it, and the
window shows more of what lies around. `viewport` is also the shape of the pages of a printed
PDF. A video of a talk takes the shape of the window you presented in, unless you choose the
shape of `viewport`, or 16:9, when you make it: see
[Rendering a video of a talk](manual-player.html#rendering-a-video-of-a-talk).

## Colors of the text, the background and color names

```markdown
---
background: '#FFF8E7'
layout:
  color: '#1E293B'
colors:
  ok: '#1E7D32'
  bad: '#C0392B'
---
```

- `background` is the color behind the slides, white unless it says otherwise.
- `color` under `layout` is the color of the text, and of the lines of shapes that give no color.
- `colors` gives names to colors of your own. Every color attribute of the deck may then use them,
  `color=ok`, and so may formulas: `$\textcolor{bad}{x}$`. The text color under `layout` may too:
  `color: ink`.

Write a color that starts with `#` between single quotes. Without them, the rest of the line would
be read as a comment.

## Fonts and text sizes

```markdown
---
layout:
  font: Inter
  font-size: 24
  heading-size: 40
  code-size: 20
---
```

- `font` is the font of the text. `code-font` is the font of code.
- `font-size` is the size of the text, 28 by default. `heading-size` is the size of a level-one
  heading, 42 by default; the deeper levels are a little smaller. `code-size` is the size of code
  listings.

The default fonts come with ZoomDown: Latin Modern, the fonts of LaTeX, so text and formulas look
alike, and a deck that keeps them looks the same on every computer. Inter, in the example, does
not come with ZoomDown. It must be installed on the computer that shows the deck, or its files
kept in a `fonts` folder inside the deck's folder, as
[Use a font that is not installed](extending.html#use-a-font-that-is-not-installed) explains.
Where the font is missing, the text falls back to Latin Modern, and its lines may wrap in other
places.

## Margins and spacing

Three settings under `layout` change the space around and between elements:

- `margin` is the distance between the flow and the edges of a slide: 0.65 units by default.
- `gap` is the space between two elements that are not text, such as two pictures, and between
  two elements placed next to each other when `buff` does not say otherwise: 0.35 units by default.
- `paragraph-spacing` is how far apart two paragraphs are, measured in lines of text: 1.5 by
  default.

## Commands for formulas: macros

`macros` defines LaTeX commands for every formula of the deck, as
[Commands of your own](math.html#commands-of-your-own) showed.

## Styles for the whole deck

`styles` defines styles, as a `::: styles` block does:

```markdown
---
styles:
  footnote: font-size=18 color=GRAY
  heading: color=BLUE_E
---
```

When a `::: styles` block in the deck defines the same name, the block wins.

## Settings for presenting

`presenter` holds the settings of the player. Two of them are often changed:

- `transition-time` is how many seconds each move of the camera takes: 0.7 by default.
- `transition: cut` makes the camera arrive at every slide at once, without moving, as
  `transition=cut` does for one slide in [Slides and child slides](slides.html#arrive-at-a-slide-without-zooming).

`show-outline: true`, outside `presenter`, opens the outline when the deck starts.

```markdown
---
show-outline: true
presenter:
  transition-time: 1
---
```

## Share settings between several decks

The talks of a course often share their settings. Write them once in a file of their own, and name
it with `extends` in each deck. Here each talk has a folder of its own, inside the folder of the
course:

```text
course/
├── course.yaml       the settings every talk shares
├── fonts/
│   └── Inter.woff2   the font of every talk
├── week-1/
│   └── slides.zd     extends: ../course.yaml
└── week-3/
    └── slides.zd     extends: ../course.yaml
```

`../course.yaml` means: go up from the folder of the deck, `week-3`, to the folder that holds it,
`course`, and take `course.yaml` there. This is `course.yaml`:

```yaml
fonts: fonts
layout:
  font: Inter
  font-size: 26
macros:
  N: '\mathbb{N}'
```

`fonts: fonts` names the folder `fonts` next to `course.yaml`, so every talk finds the font Inter
there: a folder or a file named in a settings file is looked for from the folder of that file.
And this is the top of `week-3/slides.zd`:

```markdown
---
extends: ../course.yaml
title: Week 3
layout:
  font-size: 24
---
```

Week 3 takes every setting of `course.yaml`, and its own settings win. The settings that hold
others, such as `layout` and `macros`, are combined one entry at a time: week 3 has the font Inter
in size 24. The file named by `extends` can also be another deck, whose settings are then used.

A set of styles shared by several decks can also be a theme, explained in
[Reusing markup and extending a deck](extending.html#change-the-look-of-a-whole-deck-with-a-theme).

The markup manual lists every setting and every key of `layout` and `presenter`:
[The front matter](manual-markup.html#the-front-matter).
