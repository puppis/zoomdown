---
title: Reusing markup and extending a deck
description: Reuse markup with components. Add your own fonts, themes, artwork, code highlighting and TypeScript extensions, and share them across decks.
---

If you use the same layout for every definition, write it once as a component. You can also add
fonts, syntax highlighting and drawings to a deck without changing ZoomDown.

## Write a piece of markup once: components

A **component** is a named block of markup with placeholders. Define it once with `::: component`.
Each time you use it, supply the values for that particular example.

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

Write placeholders in double braces. Here, `term="tree"` supplies the value of `{{term}}`, and the
lines inside the block replace `{{content}}`. Other attributes, such as `step=1`, an ID (`#id`) or
a position, apply to the resulting element. If the component produces several elements, ZoomDown
groups them and applies the attributes to the group.

In this example, the component produces two paragraphs. The second gets `step=1`. Here’s the same
slide written out in full.

```zoomdown caption="The second definition appears on the first click."
::: slide {#graphs}
## Graphs

**Definition (graph).** A set of nodes, and edges between pairs of nodes.

**Definition (tree).** A graph that is connected and has no cycles. {step=1}
:::
```

Both versions give the same result.

- You can use a component on one line, as in `[[definition: term="tree" content="A connected graph
  without cycles."]]`.
- Give a placeholder a default value in the definition, as in `::: component definition
  {term="Term"}`. The preview reports an error if you omit a value that has no default.
- A component can contain entire slides.

Define components before the first slide or between slides. To share them across decks, save each
one in a separate file such as `components/definition.zd` next to the deck.

## Add files of your own in folders next to the deck

ZoomDown looks for extensions in folders next to your `.zd` file. Each folder holds one kind of
extension, with one file per name. When ZoomDown encounters a name it doesn’t recognize, it looks
for a matching file in the corresponding folder. You don’t need to register it.

The first set of folders holds markup, fonts, settings and images. Each row shows a file and how to
use it in a deck.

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

The remaining folders hold TypeScript programs. We’ll look at those below.

```text
talk/
├── directives/   gauge.ts            [[gauge: #load level=0.7]]
├── effects/      pulse.ts            [[effect: pulse #box step=1]]
├── transitions/  swoop.ts            transition=swoop
├── charts/       donut.ts            ```chart {type=donut}
└── slides/       Orbit.ts            [[include: Orbit]]
```

If ZoomDown can’t find a file, the preview lists the folders it searched. For fonts, it also checks
your computer. The preview reloads when you change a file, and exports include the files your deck
uses.

## Use a font that is not installed

Put your font files in `fonts/`. Name them after the family, for example `Inter.woff2`. If you have
other weights or styles, add `Inter-Bold.woff2`, `Inter-Italic.woff2` and `Inter-BoldItalic.woff2`.
You can also use `.woff`, `.ttf` and `.otf` files. Set the family in the deck settings.

```markdown
---
layout:
  font: Inter
---
```

Use `font=Inter` on a single element or set `code-font` under `layout:` for code listings. ZoomDown
includes the fonts in exports, so the deck looks the same on computers that don’t have them
installed.

## Change the look of a whole deck with a theme

A **theme** defines colors, sizes and fonts separately from your slides. Save it in `themes/` and
use the same `::: styles` block you’d use in a deck.

```markdown
::: styles
heading: color=BLUE_E
footnote: font-size=20 color=GRAY
layout: font=Inter font-size=30
:::
```

Save this file as `themes/lecture.zd` and add `theme: lecture` to the deck settings. Headings turn
blue and text with the class `.footnote` becomes small and gray. The theme’s `layout:` section sets
the font and text size. Any settings you specify in the deck override the theme.

## Colors for code listings: new languages and code themes

To highlight a language ZoomDown doesn’t recognize, add a file to `languages/`. See [Pseudocode
with keywords of your own](code.html#pseudocode-with-keywords-of-your-own) for an example and
[Library folders](manual-markup.html#library-folders) for the full list of keys.

To change the colors in code listings, assign a color to each kind of token in a file under
`code-themes/`.

```json
{ "keyword": "#884400", "string": "#A0522D", "comment": "#8B8378" }
```

Save the file as `code-themes/sepia.json`. Set `code-theme: sepia` under `layout:` to apply it to
every listing in the deck.

## Pictures of your own as artworks

Save an SVG as `artworks/rocket.svg` and place it like an icon with `[[artwork: rocket #r
size=2]]`. See [Symbols of your own](icons.html#symbols-of-your-own). You can also draw the symbol
in code by writing `artworks/rocket.ts`.

## Small programs: directives, effects, camera transitions, chart types

To add a new kind of drawing or camera movement, write a function in TypeScript or JavaScript. Put
each function in its own file. ZoomDown calls it when you use its name in the deck.

| File | The deck writes | The function |
| --- | --- | --- |
| `directives/gauge.ts` | `[[gauge: #load level=0.7]]` | draws a new kind of element, from the attributes of the line |
| `effects/pulse.ts` | `[[effect: pulse #box step=1]]`, or `enter=pulse` | returns an animation of the element |
| `transitions/swoop.ts` | `transition=swoop` on a slide or an include | says where the camera is at each moment of a move |
| `charts/donut.ts` | `type=donut` on a chart | draws a chart from its rows |
| `slides/Orbit.ts` | `[[include: Orbit]]` | a whole slide written in code |

The `pulse` effect enlarges an element and then shrinks it back to its original size.

```ts
// effects/pulse.ts
import { thereAndBack, type Mobject } from 'manim-web';
import { PropertyAnimation, type EffectOptions } from 'zoomdown';

export default function pulse(target: Mobject, options: EffectOptions) {
  const scale = options.scale ?? 1.3;
  return new PropertyAnimation(target, { scale }, { duration: options.duration, rateFunc: thereAndBack });
}
```

The function takes the element and its options, including `scale=`, `color=` and duration. It
returns an animation built with manim-web, the engine introduced on the next page. You can also use
an effect when an element appears or disappears. For example, `enter=pulse` plays the effect when
the element appears.

You can name, position and animate the result of a directive or assign it to a step, just like any
other element. ZoomDown provides `manim-web` and `zoomdown` and bundles them with exported decks.
You don’t need to install them separately.

The API manual lists the arguments and return values for [directives](api.html#directiveoptions),
[effects](api.html#effectoptions), [camera transitions](api.html#cameratransition), [chart
types](api.html#chartmodule) and [artworks](api.html#artworkmodule).

## Share one library between several talks

To search other folders, list them in the deck settings under the corresponding key. Paths are
relative to the deck.

```markdown
---
effects: ../shared/effects
fonts: ../shared/fonts
---
```

Use the keys `components`, `fonts`, `themes`, `languages`, `code-themes`, `artworks`, `directives`,
`effects`, `transitions`, `charts` and `slides`. To use the same folders for an entire course,
[share settings between several decks](configuration.html#share-settings-between-several-decks).

## All the details

See [Library folders](manual-markup.html#library-folders), [Theme
files](manual-markup.html#theme-files) and [::: component and its
uses](manual-markup.html#component-and-its-uses) in the markup manual. The [API manual](api.html)
describes the functions each extension exports.
