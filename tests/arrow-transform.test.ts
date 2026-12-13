import { describe, expect, it } from 'vitest';
import { Arrow, Group } from 'manim-web';
import { installPatches } from '../src/patches';

installPatches();

describe('an arrow in a group', () => {
  it('keeps the move and the scale of its group once they are baked in', () => {
    const arrow = new Arrow({ start: [0, 0, 0], end: [10, 0, 0] });
    const inner = new Group(arrow);
    const outer = new Group(inner);
    inner.shift([-6, 2, 0]);
    outer.normalizeTransform();
    outer.scale(0.5, { aboutPoint: [0, 0, 0] });
    outer.normalizeTransform();
    const [start, end] = [arrow.getStart(), arrow.getEnd()];
    expect(start[0]).toBeCloseTo(-3, 6);
    expect(start[1]).toBeCloseTo(1, 6);
    expect(end[0]).toBeCloseTo(2, 6);
    // Made again from its ends, as the engine does when its tip changes, it stays where it is.
    arrow.setTipLength(arrow.getTipLength());
    expect(arrow.getStart()[0]).toBeCloseTo(-3, 6);
    expect(arrow.getWidth()).toBeCloseTo(5, 1);
  });
});
