---
title: Slides written in TypeScript
description: A slide written as a TypeScript class with manim-web, the engine ZoomDown draws with; a first slide with its deck and what each click shows, when its two methods run, placing it in a markup deck, its coordinates and the color of its text, its own child slides, a whole deck written in code, and type checking in an editor.
---

<a class="try" href="tour.html#slide=code-slides">Open in the tour ↗</a>

Markup covers most slides. Some slides need a program instead: a simulation, a drawing computed
from data, an animation with many moving parts. Such a slide can be written in TypeScript, with
**manim-web**, the drawing and animation engine ZoomDown is built on. A slide written in code
sits in a markup deck like any child slide, and a whole deck can be written in code as well.

## A first slide in TypeScript

A slide written in code is a class in a TypeScript file. A first example takes two files in one
folder: the slide, and a deck in markup that shows it.

```text
sky/
├── slides.zd         the deck, in markup
└── code-slides.ts    the slide, in TypeScript
```

One thing works differently in code: the coordinates. In markup, the point `x=0 y=0` is the
top-left corner of the slide, and `y` grows downward. In code, as in manim-web, `(0, 0)` is the
center of the slide, and `y` grows upward. Here are the same three points of a slide 16 units wide
and 9 high in both:

| Point | In markup | In code |
| --- | --- | --- |
| the top-left corner | `x=0 y=0` | `[-8, 4.5, 0]` |
| the center | `x=8 y=4.5` | `[0, 0, 0]` |
| the bottom-right corner | `x=16 y=9` | `[8, -4.5, 0]` |

In code, a point is a list of three numbers, and the third is 0 on a slide.

This slide draws a circle around the center and a dot at its right end, `[2.5, 0, 0]`, and moves
the dot once around the circle:

```ts
// code-slides.ts
import { BLUE, Circle, Dot, MoveAlongPath, YELLOW, linear } from 'manim-web';
import { Slide, type SlideContext } from 'zoomdown';

export class Orbit extends Slide {
  path!: Circle;
  dot!: Dot;

  override build(ctx: SlideContext) {
    this.path = new Circle({ radius: 2.5, color: BLUE });
    this.dot = new Dot({ point: [2.5, 0, 0], color: YELLOW });
    ctx.add(this.path, this.dot);
  }

  override async construct(ctx: SlideContext) {
    await ctx.play(new MoveAlongPath(this.dot, { path: this.path }), { runTime: 2, rateFunc: linear });
    ctx.stop();
  }
}
```

The deck names that file in its settings, and includes the class by its name, without `#`:

```markdown
---
classes: code-slides.ts
---

::: slide {#sky}
## The night sky

[[include: Orbit width=8]]
:::
```

In the folder `sky`, run:

```bash
zoomdown serve slides.zd
```

The deck opens on the slide "The night sky". The tile of the orbit is still empty, as every tile is
until its first visit. Then:

1. The first press of → zooms into the tile, and the circle and the dot fade in.
2. The second press moves the dot once around the circle, in two seconds.
3. The third press zooms back out to "The night sky". The circle and the dot stay in their tile.

The two `import` lines need nothing installed. When the `zoomdown` command runs the deck, it
provides `zoomdown` and `manim-web` itself, wherever the deck is on the disk. An editor may still
mark the two names as unknown. Telling it where they are only helps while you write, and is
optional: the last section of this page shows how.

## What the two methods do, and when

The class has two methods:

- `build` makes what the slide shows. `ctx.add` puts objects on the slide.
- `construct` is what the slide plays. `await ctx.play(...)` plays animations, all those of one
  call at the same time. `await ctx.wait(1)` holds still for a second. `ctx.stop()` ends a step:
  the presentation waits there for a click.

Neither method runs during the talk. Both run once, when the deck opens, in three stages:

1. **Build.** ZoomDown calls `build` on every slide. The objects are made and placed.
2. **Prepare the steps.** ZoomDown runs `construct` on every slide, in the order of the
   presentation, at once and without showing anything. It records what each `ctx.play` and
   `ctx.wait` does, and each `ctx.stop()` cuts the recording into steps.
3. **Present.** Each click plays the next recorded step, and ← goes back to the one before. The
   programs do not run again.

In the example, `build` makes the circle and the dot. `construct` records two seconds of motion
that end at `ctx.stop()`: that step is the second click.

A program runs every time the deck opens, and must then do the same thing. Random numbers need a
fixed seed, and the clock must not decide anything.

## Put a slide written in code in a markup deck

The include of a class takes the same attributes as any include: a position, a size, a step. Each
include makes a new slide of the class, so one class can be placed several times in a deck.

A folder `slides/` inside the deck's folder is the other way to hold classes: one file per class, named
after it, such as `slides/Orbit.ts`. The include then finds the class without the `classes`
setting.

## Coordinates in a slide written in code

Every position in code uses the coordinates of the table above. A slide 16 units wide and 9 high
goes from -8 to 8 across, and from -4.5 at the bottom to 4.5 at the top. This title goes near the
top:

```ts
// in build, with Text imported from 'manim-web'
const title = new Text({ text: 'An orbit', fontSize: 36, color: ctx.foreground });
title.moveTo([0, 3.5, 0]);   // the center of the title, 1 unit below the top edge
ctx.add(title);
```

A slide written in code is 16 by 9 units, like a slide written in markup. To change its size, pass
one to the constructor of the class:

```ts
constructor() {
  super(null, { size: [20, 12] });
}
```

This slide goes from -10 to 10 across, and from -6 to 6 up.

## The color of text in code

Text in manim-web is white unless it says otherwise, and a deck's background is white unless the
deck settings change it. So text made in code without a color cannot be seen. Give it the deck's
text color, `ctx.foreground`, as the title above does. In a markup deck, this is the text color of
the deck settings (`color` under `layout:`), black unless they change it. Shapes take colors of
their own, such as the `BLUE` of the circle.

## Child slides of a slide written in code

A slide written in code can show other slides inside it, as tiles. `build` places them with
`addChild`, at a center and a width in the parent's coordinates:

```ts
override build(ctx: SlideContext) {
  this.addChild(new Orbit(), { center: [4, 0, 0], width: 6 });
}
```

The camera visits the children after the program of the parent, in the order they were added. To
visit a child in the middle of the program, write `construct` as `async *construct` and
`yield ctx.visit(child)` where the visit should happen. The camera then visits the child there,
and the program goes on after the `yield`.

## A whole deck written in TypeScript

A deck can be a module too. It exports what `defineDeck` makes: a title, and a function that
returns the top slide.

```ts
// sky.ts
import { defineDeck, Slide } from 'zoomdown';
import { Orbit } from './code-slides';

export default defineDeck({
  title: 'The night sky',
  deck: () => {
    const top = new Slide('Overview');
    top.addChild(new Orbit(), { center: [-4, 0, 0], width: 7 });
    return top;
  },
});
```

`zoomdown serve sky.ts` opens it like any deck, and `zoomdown build` exports it like any deck. A
module may export several decks by name: `--scene Name` picks one.

`defineDeck` also takes the colors of the deck: `foreground`, the text color that
`ctx.foreground` gives, black by default, and `background`, white by default.

## Completion and type checking in an editor

This is optional: a deck runs the same without it. The `zoomdown` command finds `zoomdown` and
`manim-web` by itself, but an editor does not. For completion and type checking, put a
`tsconfig.json` in the deck's folder that points both names at the ZoomDown folder:

```json
{
  "compilerOptions": {
    "target": "es2022", "module": "esnext", "moduleResolution": "bundler", "strict": true, "noEmit": true,
    "paths": {
      "zoomdown": ["/path/to/ZoomDown/src/index.ts"],
      "manim-web": ["/path/to/ZoomDown/node_modules/manim-web"]
    }
  },
  "include": ["*.ts"]
}
```

## Objects and animations to use in code

manim-web has text and formulas, shapes, images, groups, and many animations: `FadeIn`,
`Transform`, `Rotate`, `MoveAlongPath`, `Indicate`, `Write`, and `Succession` to chain them, among
others. ZoomDown adds a few of its own, such as `PropertyAnimation`, which moves, turns, scales and
recolors in one go, and `sketch`, which draws shapes in the hand-drawn style.

## All the details

The [API manual](api.html) describes every member of [Slide](api.html#slide) and of
[SlideContext](api.html#slidecontext), the options of [addChild](api.html#addchildoptions), and
[defineDeck](api.html#definedeck).
