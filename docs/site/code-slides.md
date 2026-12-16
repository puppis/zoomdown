---
title: Slides written in TypeScript
description: Write a slide in TypeScript with manim-web. Add it to a Markdown deck, control what each click does, or write the entire deck in code.
---

<a class="try" href="tour.html#slide=code-slides">Open in the tour ↗</a>

For a simulation, a diagram drawn from data or a complex animation, you can write a slide in
TypeScript. ZoomDown uses **manim-web** to draw and animate objects. Include your slide in a
Markdown deck like any other child slide, or write the whole deck in code.

## A first slide in TypeScript

Each slide is a TypeScript class. For this example, create two files in the same folder. One
defines the class and the other includes it in a Markdown deck.

```text
sky/
├── slides.zd         the deck, in markup
└── code-slides.ts    the slide, in TypeScript
```

In markup, `x=0 y=0` is the top-left corner and `y` increases downward. In TypeScript, manim-web
places `(0, 0)` at the center and `y` increases upward. Compare these three points on a slide 16
units wide and 9 high.

| Point | In markup | In code |
| --- | --- | --- |
| the top-left corner | `x=0 y=0` | `[-8, 4.5, 0]` |
| the center | `x=8 y=4.5` | `[0, 0, 0]` |
| the bottom-right corner | `x=16 y=9` | `[8, -4.5, 0]` |

In code, each point has three coordinates. Set the third to 0 for points on the slide.

This slide draws a circle around the origin, places a dot at the rightmost point `[2.5, 0, 0]` and
moves the dot once around the circle.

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

Name the file in the deck settings. Include the class by name, without `#`.

```markdown
---
classes: code-slides.ts
---

::: slide {#sky}
## The night sky

[[include: Orbit width=8]]
:::
```

Run the following command in the `sky` folder.

```bash
zoomdown open slides.zd
```

The deck opens on “The night sky”. Like other tiles without a preview, the orbit tile is empty
until the first visit.

1. Press → to zoom in. The circle and dot fade in.
2. Press → again. The dot travels once around the circle in two seconds.
3. Press → to zoom back out to “The night sky”. The circle and dot stay visible in the tile.

The `zoomdown` command supplies both modules, wherever you save the deck. You don’t need to install
anything for the two `import` lines. If your editor flags the imports, the last section shows how
to tell it where to find the modules.

## What the two methods do, and when

The class has two methods.

- `build` creates the objects on the slide. Place them with `ctx.add`.
- `construct` defines the steps. Animations in one `await ctx.play(...)` call run together. Use
  `await ctx.wait(1)` to pause for a second and `ctx.stop()` to end the step and wait for a click
  during the talk.

ZoomDown runs both methods once when the deck opens. Here’s what happens from then on.

1. **Build.** ZoomDown calls `build` on each slide to create and position the objects.
2. **Prepare the steps.** ZoomDown runs `construct` on each slide in presentation order, without
   displaying the results or waiting for the animations. It records each `ctx.play` and `ctx.wait`.
   Each `ctx.stop()` marks the end of a step.
3. **Present.** Click to play the next recorded step or press ← to go back. ZoomDown reuses the
   recording throughout the talk.

In this example, `build` creates the circle and dot. The motion that `construct` records up to
`ctx.stop()` lasts two seconds and plays on the second click.

Your code must produce the same result every time the deck opens. Use a fixed seed for random
numbers and avoid relying on the clock.

## Put a slide written in code in a markup deck

You can set the position, size and step on `[[include: …]]` as usual. Each inclusion creates a new
instance of the class, so you can use the same class several times.

You can also put each class in its own file under `slides/` next to the deck. Name the file after
the class, for example `slides/Orbit.ts`. ZoomDown then finds the class without a `classes`
setting.

## Coordinates in a slide written in code

On a 16-by-9 slide, `x` runs from −8 to 8 and `y` runs from −4.5 at the bottom to 4.5 at the top.
This places a title near the top.

```ts
// in build, with Text imported from 'manim-web'
const title = new Text({ text: 'An orbit', fontSize: 36, color: ctx.foreground });
title.moveTo([0, 3.5, 0]);   // the center of the title, 1 unit below the top edge
ctx.add(title);
```

Both Markdown and TypeScript slides measure 16 by 9 units by default. To change the size, pass the
dimensions to the constructor.

```ts
constructor() {
  super(null, { size: [20, 12] });
}
```

This slide spans −10 to 10 horizontally and −6 to 6 vertically.

## The color of text in code

By default, manim-web draws white text and ZoomDown uses a white background. To keep text visible,
use `ctx.foreground` as in the title above. In a Markdown deck, this reads `color` under `layout:`
and defaults to black. You can give shapes their own colors, such as `BLUE` for the circle.

## Child slides of a slide written in code

To place a child slide in a tile, call `addChild` in `build`. Specify the tile’s center and width
in the parent’s coordinates.

```ts
override build(ctx: SlideContext) {
  this.addChild(new Orbit(), { center: [4, 0, 0], width: 6 });
}
```

By default, the camera visits children in the order you added them, after the parent’s steps. To
visit a child partway through, declare `async *construct` and insert `yield ctx.visit(child)` where
you want the visit. The parent resumes just after the `yield`.

## A whole deck written in TypeScript

To write the entire deck in TypeScript, export the result of `defineDeck`. Give it a title and a
function that returns the top slide.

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

Run `zoomdown open sky.ts` to show the deck in the app or `zoomdown build` to export it. If the
module exports several named decks, select one with `--scene Name`.

You can also set `foreground` and `background` in `defineDeck`. The foreground color, available as
`ctx.foreground`, defaults to black. The background defaults to white.

## Completion and type checking in an editor

ZoomDown finds `zoomdown` and `manim-web` automatically. For code completion and type checking, add
a `tsconfig.json` to the deck folder that points your editor to both modules in the ZoomDown
folder. This step is optional.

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

manim-web provides text, formulas, shapes, images and groups. Its animations include `FadeIn`,
`Transform`, `Rotate`, `MoveAlongPath`, `Indicate` and `Write`. Use `Succession` to play them in
sequence. ZoomDown adds `PropertyAnimation` to move, rotate, resize and recolor an object at once,
and `sketch` for hand-drawn shapes.

## All the details

See [Slide](api.html#slide), [SlideContext](api.html#slidecontext), [addChild
options](api.html#addchildoptions) and [defineDeck](api.html#definedeck) in the [API
manual](api.html).
