---
title: Reusing markup and extending a deck
description: Components for markup you write again and again, and the folders next to a deck that add fonts, themes, colors for listings, artworks and small programs of its own (directives, effects, camera transitions, chart types, slide classes), shared between several talks.
---

As a deck grows, the same pieces come back: the same box around a definition, the same layout of
a slide. Sometimes a deck also needs something ZoomDown does not have: a font, colors for the
listings of a language, a new kind of drawing. This page shows how to write a piece of markup once
and use it many times, and how a deck adds what it needs, without changing ZoomDown.

## Write a piece of markup once: components

A **component** is a piece of markup with a name and a few blanks to fill. It is defined once,
in a `::: component` block, and used as often as needed. Each use fills the blanks in its own way:

```markdown
::: component definition
**Definition ({{term}}).** {{content}}
:::

::: slide {#graphs}
## Graphs

::: definition {term="graph"}
A set of nodes, and edges between pairs of nodes.
:::

::: definition {term="tree" step=1}
A graph that is connected and has no cycles.
:::
:::
```

The blanks are written in double braces. `{{term}}` takes the value the use gives, `term="tree"`,
and `{{content}}` takes the lines the use holds. The other attributes of a use, such as `step=1`,
a name (`#id`) or a place, go on the element the component makes. When the component makes
several elements, a group holds them all and takes these attributes.

So the two uses become two paragraphs, and `step=1` goes on the second one. Written out by hand,
the slide above is this one:

```zoomdown caption="What the two uses make: two definitions, the second one at the first click."
::: slide {#graphs}
## Graphs

**Definition (graph).** A set of nodes, and edges between pairs of nodes.

**Definition (tree).** A graph that is connected and has no cycles. {step=1}
:::
```

The deck with the component and its two uses shows exactly this slide.

- A use can also be one line, like a directive: `[[definition: term="tree" content="A connected
  graph without cycles."]]`.
- A blank can have a default, given in braces after the name: `::: component definition
  {term="Term"}`. A use that gives no value and has no default is a mistake that the preview
  points out.
- A component may hold whole slides as well as a few elements.

A component block can stand anywhere in the deck, before or between the slides. To share
components between several decks, put each one in a file of its own, `components/definition.zd`,
in a folder next to the deck.

## Add files of your own in folders next to the deck

That `components/` folder is one of several. Next to its `.zd` file, a deck can have folders that
add to what ZoomDown offers. Each folder holds one kind of thing, one file per name, and the deck
uses it by that name. Nothing needs to be registered: when the deck uses a name that ZoomDown does
not know, it looks for a file of that name in the folder of that kind.

These folders hold plain files, which need no programming: markup, fonts, settings and pictures.
Each line shows a folder, a file in it, and how the deck uses that file:

```text
talk/
├── slides.zd
├── components/   definition.zd       ::: definition {…}
├── fonts/        Inter.woff2         font: Inter
├── themes/       lecture.zd          theme: lecture
├── languages/    pseudo.json         ```pseudo
├── code-themes/  sepia.json          code-theme: sepia
└── artworks/     rocket.svg          [[artwork: rocket #r]]
```

These folders hold small programs, written in TypeScript and explained further down:

```text
talk/
├── directives/   gauge.ts            [[gauge: #load level=0.7]]
├── effects/      pulse.ts            [[effect: pulse #box step=1]]
├── transitions/  swoop.ts            transition=swoop
├── charts/       donut.ts            ```chart {type=donut}
└── slides/       Orbit.ts            [[include: Orbit]]
```

A name that no folder has is a mistake, and the preview names the folders it looked in. A font is
the exception: it is then looked for on the computer. The preview reloads when a file in these
folders changes, and the exports take the files along.

## Use a font that is not installed

Put the font files in `fonts/`, named after the family: `Inter.woff2`, and for the variants
`Inter-Bold.woff2`, `Inter-Italic.woff2` and `Inter-BoldItalic.woff2` if you have them
(`.woff`, `.ttf` and `.otf` files work too). Then name the family in the deck settings:

```markdown
---
layout:
  font: Inter
---
```

`font=Inter` on one element uses it there only, and `code-font` under `layout:` sets the font of
listings. The exports carry the files, so the deck keeps its look on a computer that never
installed the font.

## Change the look of a whole deck with a theme

A **theme** holds the look of a deck apart from its slides: colors, sizes and fonts. It is a file
in `themes/` with a `::: styles` block, written as in a deck:

```markdown
::: styles
heading: color=BLUE_E
footnote: font-size=20 color=GRAY
layout: font=Inter font-size=30
:::
```

With this file saved as `themes/lecture.zd`, the line `theme: lecture` in the deck settings
applies it. Every heading of the deck turns blue, and the class `.footnote` becomes small and
gray. A line `layout:` sets what `layout:` sets in the deck settings, here the font and the size
of the text. What the deck sets itself wins over its theme, so one deck can still differ from the
others.

## Colors for code listings: new languages and code themes

A file in `languages/` adds a language that ZoomDown does not color, such as the pseudocode of a
course: [Pseudocode with keywords of your own](code.html#pseudocode-with-keywords-of-your-own)
showed one. Every key such a file may hold is in the markup manual, under
[Library folders](manual-markup.html#library-folders).

The colors of listings can change too. A file in `code-themes/` gives a color to each kind of word:

```json
{ "keyword": "#884400", "string": "#A0522D", "comment": "#8B8378" }
```

Saved as `code-themes/sepia.json`, it applies to every listing of a deck with `code-theme: sepia`
under `layout:` in the deck settings.

## Pictures of your own as artworks

An SVG file in `artworks/`, such as `artworks/rocket.svg`, is placed like an icon with
`[[artwork: rocket #r size=2]]`, as [Symbols of your own](icons.html#symbols-of-your-own) showed.
A file `artworks/rocket.ts` instead draws the symbol with a small program, of the kind the next
section describes.

## Small programs: directives, effects, camera transitions, chart types

Some things cannot be written in markup: a new kind of drawing, a new way of moving the camera.
For these, a deck can hold small programs, written in TypeScript (or JavaScript). Each is a file
with one function in it. ZoomDown calls the function when the deck uses its name.

| File | The deck writes | The function |
| --- | --- | --- |
| `directives/gauge.ts` | `[[gauge: #load level=0.7]]` | draws a new kind of element, from the attributes of the line |
| `effects/pulse.ts` | `[[effect: pulse #box step=1]]`, or `enter=pulse` | returns an animation of the element |
| `transitions/swoop.ts` | `transition=swoop` on a slide or an include | says where the camera is at each moment of a move |
| `charts/donut.ts` | `type=donut` on a chart | draws a chart from its rows |
| `slides/Orbit.ts` | `[[include: Orbit]]` | a whole slide written in code |

Here is the effect `pulse`, which makes an element swell and shrink back:

```ts
// effects/pulse.ts
import { thereAndBack, type Mobject } from 'manim-web';
import { PropertyAnimation, type EffectOptions } from 'zoomdown';

export default function pulse(target: Mobject, options: EffectOptions) {
  const scale = options.scale ?? 1.3;
  return new PropertyAnimation(target, { scale }, { duration: options.duration, rateFunc: thereAndBack });
}
```

The function receives the element and the options of the line (`scale=`, `color=`, the length),
and returns an animation made with manim-web, the drawing and animation engine ZoomDown is built
on. The next page, Slides written in TypeScript, introduces that engine. An effect also serves as
a way to appear or to go: `enter=pulse` plays it when the element appears.

The element a directive draws is an element like any other: it takes a name, a place, a step
and animations. The programs need no installation of their own: `manim-web` and `zoomdown` come
from ZoomDown itself. The exports bundle them with the deck.

What each function receives and returns is in the API manual: [directives](api.html#directiveoptions),
[effects](api.html#effectoptions), [camera transitions](api.html#cameratransition),
[chart types](api.html#chartmodule) and [artworks](api.html#artworkmodule).

## Share one library between several talks

The folders do not have to sit next to the deck. In the deck settings, a key with the name of the
kind lists other folders to search, relative to the deck:

```markdown
---
effects: ../shared/effects
fonts: ../shared/fonts
---
```

The keys are `components`, `fonts`, `themes`, `languages`, `code-themes`, `artworks`,
`directives`, `effects`, `transitions`, `charts` and `slides`. Written in a settings file that
several decks extend, as in
[Share settings between several decks](configuration.html#share-settings-between-several-decks),
the same lines serve a whole course.

## All the details

The markup manual describes the folders in [Library folders](manual-markup.html#library-folders),
themes in [Theme files](manual-markup.html#theme-files) and components in [::: component and its
uses](manual-markup.html#component-and-its-uses). The [API manual](api.html) has the functions
that the programs of a deck export.
