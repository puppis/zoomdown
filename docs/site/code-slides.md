---
title: Slides written in TypeScript
description: A slide written as a TypeScript class with manim-web, the engine ZoomDown draws with; placing it in a markup deck, what its two methods do, its coordinates, its own child slides, a whole deck written in code, and type checking in an editor.
---

<a class="try" href="tour.html#slide=code-slides">Open in the tour ↗</a>

Markup covers most slides. Some slides need a program instead: a simulation, a drawing computed
from data, an animation with many moving parts. Such a slide can be written in TypeScript, with
**manim-web**, the drawing and animation engine ZoomDown is built on. A slide written in code
sits in a markup deck like any child slide, and a whole deck can be written in code as well.

## A first slide in TypeScript

A slide written in code is a class. This one draws a circle and a dot, and moves the dot once
around the circle:

```ts
// code-slides.ts, next to the deck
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

The dot starts at the point `(2.5, 0)`, the right end of the circle: in code, `(0, 0)` is the
center of the slide, as explained below. The class has two methods:

- `build` makes what the slide shows. `ctx.add` puts objects on the slide.
- `construct` is what the slide plays. `await ctx.play(...)` plays animations, all those of one
  call at the same time. `ctx.stop()` ends a step: the presentation waits there for a click.
  `await ctx.wait(1)` holds still for a second.

Both run once, when the deck opens: this is when ZoomDown prepares every step, so that going back
is instant. A program must therefore do the same thing every time it runs. Random numbers need a
fixed seed, and the clock must not decide anything.

## Put a slide written in code in a markup deck

The deck settings name the file that holds the classes, and an include names the class, without
`#`:

```markdown
---
classes: code-slides.ts
---

::: slide {#sky}
## The night sky

[[include: Orbit width=8]]
:::
```

The include takes the same attributes as any include: a position, a size, a step. Each include
makes a new slide of the class, so one class can be placed several times in a deck.

A folder `slides/` next to the deck is the other way to hold classes: one file per class, named
after it, such as `slides/Orbit.ts`. The include then finds the class without any setting.

`zoomdown` and `manim-web` need no installation next to the deck: ZoomDown provides both, wherever
the deck is on the disk.

## Coordinates in a slide written in code

A slide written in code uses the coordinates of manim-web, not those of the markup: the point
`(0, 0)` is the center of the slide, and `y` grows upward. A slide 16 units wide and 9 high goes
from -8 to 8 across, and from -4.5 at the bottom to 4.5 at the top.

```ts
// in build, with Text imported from 'manim-web'
const title = new Text({ text: 'An orbit', fontSize: 36, color: ctx.foreground });
title.moveTo([0, 3.5, 0]);   // near the top of the slide
ctx.add(title);
```

Text in manim-web is white unless it says otherwise, so give it the deck's text color,
`ctx.foreground`, as above.

A slide written in code is 16 by 9 units, like a slide written in markup. To change its size, pass
one to the constructor of the class:

```ts
constructor() {
  super(null, { size: [20, 12] });
}
```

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
`yield ctx.visit(child)` where the visit should happen.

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

## Completion and type checking in an editor

The `zoomdown` command finds `zoomdown` and `manim-web` by itself, but an editor does not. For
completion and type checking, put a `tsconfig.json` next to the deck that points both names at
the ZoomDown folder:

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
