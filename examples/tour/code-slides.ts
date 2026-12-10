/** Code-authored slides included by the tour through `[[include: Orbit ...]]`. */
import { BLUE_E, Circle, Dot, GOLD_E, GRAY, MoveAlongPath, Text, linear } from 'manim-web';
import { Slide, type SlideContext } from 'zoomdown';

/** A point of the circle of the given radius, at an hour of a clock face (0 at the right, counterclockwise). */
function onCircle(hour: number, radius = 2.5): [number, number, number] {
  const angle = (Math.PI / 6) * hour;
  return [radius * Math.cos(angle), radius * Math.sin(angle), 0];
}

/** Twelve marks placed by a loop, and a dot travelling once around them, then a stop. */
export class Orbit extends Slide {
  override build(ctx: SlideContext): void {
    const path = new Circle({ radius: 2.5, color: BLUE_E });
    const marks = [];
    for (let hour = 0; hour < 12; hour++) marks.push(new Dot({ point: onCircle(hour), radius: 0.07, color: GRAY }));
    const dot = new Dot({ point: onCircle(0), radius: 0.2, color: GOLD_E });
    const title = new Text({ color: ctx.foreground, text: 'Orbit: a Slide subclass', fontSize: 28 }).moveTo([0, 3.6, 0]);
    const start = new Text({ color: GRAY, text: 'start', fontSize: 20 }).moveTo([3.3, 0, 0]);
    const hint = new Text({ color: ctx.foreground, text: '→ runs one orbit', fontSize: 22 }).moveTo([0, -3.6, 0]);
    ctx.add(title, path, ...marks, start, hint, dot);
    Object.assign(ctx.objects, { path, dot });
  }

  override async construct(ctx: SlideContext): Promise<void> {
    await ctx.play(new MoveAlongPath(ctx.objects.dot as Dot, { path: ctx.objects.path as Circle }), { runTime: 2, rateFunc: linear });
    ctx.stop();
  }
}
