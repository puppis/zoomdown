---
title: Deck settings
description: Set the title, slide size, colors, fonts, spacing, formulas and styles for one deck or an entire course.
---

<a class="try" href="tour.html#slide=config">Open in the tour ↗</a>

Put settings that apply to the whole deck between two lines of three dashes at the top of the file.
Omit this block to use the defaults.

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

This YAML block is called the **front matter**. Start the file with `---` and end the block with
another `---`. Write one setting per line, with a colon between its name and value. Indent nested
settings by two spaces, as shown under `layout`.

Use `layout` for fonts, sizes and spacing. To arrange elements side by side, see [Rows, columns and
grids](layouts.html).

Save to update the preview. If a setting name is invalid, the error message lists the valid names.

## The title of a deck

The browser tab and outline display the deck’s `title`. If you omit it, ZoomDown uses the name of
the deck folder.

## The size and shape of the slides

By default, slides are 16 units wide and 9 high. Two settings control how they fit on screen.

- `default-slide-size` under `layout` sets the dimensions of slides that don’t specify their own
  size.
- `viewport` sets the shape of the area the player fits each slide into. It defaults to `16x9`.
  Choose a value that matches your screen.

If the shapes differ, the player centers the largest slide that fits. The extra space shows the
parent slide or the background. You can draw there with the pen.

For example, a 12 × 9 slide fills the height of a 16 × 9 view and leaves 2 units on each side. A
16:9 slide in a 4:3 view fills the width and leaves space above and below.

For a 4:3 projector, set both values so the slides fill the screen.

```markdown
---
viewport: 4x3
layout:
  default-slide-size: [12, 9]
---
```

A slide that gives only a `width`, or only a `height`, keeps the proportions of the default size.

If the player window has different proportions, it centers the view and shows more of the
surroundings. PDF pages use the `viewport` shape. A video uses the window shape from the
presentation unless you select `viewport` or 16:9 when [rendering the
video](manual-player.html#rendering-a-video-of-a-talk).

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

- `background` sets the color behind the slides. It defaults to white.
- `color` under `layout` sets the default text and shape outline color.
- `colors` lets you name your own colors. Use the names in attributes (`color=ok`), formulas (`$
  extcolor{bad}{x}$`) and settings under `layout` (`color: ink`).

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

- `font` sets the text font and `code-font` sets the code font.
- `font-size` defaults to 28 points. `heading-size` defaults to 42 points for the largest heading.
  Lower levels use progressively smaller sizes. Use `code-size` for listings.

ZoomDown includes the Latin Modern fonts used by LaTeX. They keep text and formulas consistent
across computers. To use another font, such as Inter, install it on the presenting computer or [put
its files in the deck’s `fonts` folder](extending.html#use-a-font-that-is-not-installed). If the
font is missing, ZoomDown uses Latin Modern and line breaks may change.

## Margins and spacing

Adjust spacing with three settings under `layout`.

- `margin` sets the distance from the flow to the slide edges (default 0.65 units).
- `gap` sets the space between non-text elements, such as images, and between neighboring elements
  without an explicit `buff` (default 0.35 units).
- `paragraph-spacing` sets the distance between paragraphs in lines of text (default 1.5).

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

Use `presenter` to adjust the player. Two common settings control camera movement.

- `transition-time` sets the duration of a camera move in seconds (default 0.7).
- `transition: cut` skips camera movement throughout the deck. To do this for [one
  slide](slides.html#arrive-at-a-slide-without-zooming), use `transition=cut`.

`show-outline: true`, outside `presenter`, opens the outline when the deck starts.

```markdown
---
show-outline: true
presenter:
  transition-time: 1
---
```

## Share settings between several decks

To share settings across a course, save them in a separate file and refer to it with `extends` in
each deck. In this example, each lecture has a folder inside the course folder.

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

The path `../course.yaml` goes up one level from `week-3` to `course`. Save these settings in
`course.yaml`.

```yaml
fonts: fonts
layout:
  font: Inter
  font-size: 26
macros:
  N: '\mathbb{N}'
```

Paths in a settings file are relative to that file. Here, `fonts: fonts` points to the `fonts`
folder beside `course.yaml`, so all lectures can use Inter. Start `week-3/slides.zd` with the
following block.

```markdown
---
extends: ../course.yaml
title: Week 3
layout:
  font-size: 24
---
```

Week 3 inherits the course settings and overrides individual entries. ZoomDown combines nested
settings such as `layout` and `macros` one entry at a time, so week 3 uses Inter at 24 points. You
can also use `extends` to inherit settings from another deck.

A set of styles shared by several decks can also be a theme, explained in
[Reusing markup and extending a deck](extending.html#change-the-look-of-a-whole-deck-with-a-theme).

The markup manual lists every setting and every key of `layout` and `presenter`:
[The front matter](manual-markup.html#the-front-matter).
