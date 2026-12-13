import { describe, expect, it } from 'vitest';
import { VMobject } from 'manim-web';
import { installPatches } from '../src/patches';

installPatches();

/** What the engine sets on a line's material, as a stand-in object. */
const material = () => ({ color: { set: () => undefined }, resolution: { set: () => undefined }, opacity: 0, linewidth: 0, transparent: false, depthWrite: true, stencilWrite: false });

describe('lines thinner than a pixel', () => {
  it('are drawn a pixel wide and as much fainter, and wider ones as they are', () => {
    const line = (width: number) => {
      const shape = new VMobject();
      shape.setStyle({ strokeWidth: width });
      // 1600 pixels across a 16-unit frame: a hundred pixels a unit, a stroke width of 1 a pixel.
      (shape as unknown as { _setSceneContext(w: number, h: number, f: number): void })._setSceneContext(1600, 900, 16);
      const drawn = material();
      (shape as unknown as { _applyStrokeMaterialVisual(m: unknown): void })._applyStrokeMaterialVisual(drawn);
      return { drawn, opacity: (shape as unknown as { _opacity: number })._opacity };
    };
    const thin = line(0.25);
    expect(thin.drawn.linewidth).toBe(1);
    expect(thin.drawn.opacity).toBeCloseTo(0.25, 6);
    expect(thin.opacity).toBe(1);
    const wide = line(4);
    expect(wide.drawn.linewidth).toBeCloseTo(4, 6);
    expect(wide.drawn.opacity).toBe(1);
  });
});
