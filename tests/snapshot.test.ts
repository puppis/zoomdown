import { describe, expect, it } from 'vitest';
import { VMobject } from 'manim-web';
import { captureMember, memberChanged, restoreMember } from '../src/snapshot';

/** A glyph of two contours, an outer one and a hole: 4 + 4 points. */
function glyph(): VMobject {
  const shape = new VMobject();
  shape.setPoints([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 0, 0], [0.2, 0.2, 0], [0.4, 0.2, 0], [0.4, 0.4, 0], [0.2, 0.2, 0]]);
  shape.setBaseSubpathLengths([4, 4]);
  return shape;
}

describe('a snapshot of a shape', () => {
  it('undoes the contours a morph gave it, so that its holes stay holes', () => {
    const shape = glyph();
    const before = captureMember(shape);
    // A morph begun ahead of its step splits the points its own way.
    shape.setTransformSubpathLengths([8]);
    expect(memberChanged(shape, before)).toBe(true);
    expect(shape.getEffectiveSubpathLengths()).toEqual([8]);
    restoreMember(shape, before);
    expect(shape.getEffectiveSubpathLengths()).toEqual([4, 4]);
  });

  it('keeps the contours of a morph under way', () => {
    const shape = glyph();
    shape.setTransformSubpathLengths([3, 5]);
    const during = captureMember(shape);
    shape.setTransformSubpathLengths(undefined);
    restoreMember(shape, during);
    expect(shape.getEffectiveSubpathLengths()).toEqual([3, 5]);
  });
});
