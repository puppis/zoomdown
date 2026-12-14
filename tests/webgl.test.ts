import { describe, expect, it } from 'vitest';
import { drawingError } from '../src/player/stage';

describe('a browser that refuses WebGL', () => {
  it('is told why the deck does not draw and how to let it, other errors as they are', () => {
    const told = drawingError(new Error('Error creating WebGL context.'));
    expect(told).toMatch(/can’t display this deck because the browser blocked WebGL/);
    expect(told).toMatch(/Error creating WebGL context\)/);
    expect(told).toMatch(/graphics acceleration/);
    expect(told).toMatch(/chrome:\/\/gpu/);
    // A driver Chromium refuses, as on Linux drawing in software, has its own way out.
    expect(told).toMatch(/Override software rendering list/);
    expect(drawingError(new Error('Line 5: Expected ::: slide'))).toBe('Line 5: Expected ::: slide');
    expect(drawingError('plain')).toBe('plain');
  });
});
