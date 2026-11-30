import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MeasureOverlay, measureNumber, measureText } from '../src/player/measure';
import { validGesture, describeGesture, DEFAULT_POINTER_BINDINGS } from '../src/player/settings';

describe('measuring on a slide', () => {
  it('writes numbers with two decimals and a true minus sign', () => {
    expect([measureNumber(2), measureNumber(-1.234), measureNumber(-0.001), measureNumber(3.456)]).toEqual(['2.00', '−1.23', '0.00', '3.46']);
  });

  it('gives a point\'s coordinates, or the top-left corner, width and height of a drag\'s rectangle', () => {
    expect(measureText({ x: 1.5, y: -2 })).toBe('x 1.50   y −2.00');
    // A deck's y grows downward: the top is the smaller.
    expect(measureText({ x: 4, y: 6 }, { x: 1, y: 2 })).toBe('x 1.00   y 2.00   width 3.00   height 4.00');
    // Dragged up and to the left, the same rectangle.
    expect(measureText({ x: 1, y: 2 }, { x: 4, y: 6 })).toBe('x 1.00   y 2.00   width 3.00   height 4.00');
    // In a slide written in code, y grows upward: the top is the larger.
    expect(measureText({ x: 4, y: 2, up: true }, { x: 1, y: -2 })).toBe('x 1.00   y 2.00   width 3.00   height 4.00');
  });

  it('is held with Control by default, a gesture of its own that takes the main button only', () => {
    expect(DEFAULT_POINTER_BINDINGS.measure).toBe('Control');
    expect(validGesture('measure', 'Shift+Meta')).toBe(true);
    expect(validGesture('measure', 'Right')).toBe(false);
    expect(describeGesture('Control', 'hold')).toMatch(/^Hold (⌃|Ctrl)$/);
  });
});

describe('the measure overlay', () => {
  let host: HTMLElement;
  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
  });
  afterEach(() => host.remove());
  // y grows downward, as on the page.
  const at = (x: number, y: number, clientX = x * 10, clientY = y * 10) => ({ x, y, clientX, clientY });

  it('shows the coordinates and guides through the pointer, and the rectangle of a drag until the pointer moves on', () => {
    const overlay = new MeasureOverlay(host);
    overlay.show(at(1, 2), '#s');
    expect(overlay.label.hidden).toBe(false);
    expect(overlay.label.textContent).toBe('#sx 1.00   y 2.00');
    // The guides show, the rectangle does not.
    expect(overlay.drawing.style.display).toBe('');
    const rectangle = overlay.drawing.querySelector('rect') as SVGRectElement;
    expect(overlay.drawing.querySelectorAll('line.guide')).toHaveLength(2);
    expect(rectangle.style.display).toBe('none');
    overlay.begin(at(1, 2));
    overlay.show(at(4, 6), '#s');
    expect(overlay.label.textContent).toContain('x 1.00   y 2.00   width 3.00   height 4.00');
    expect(rectangle.style.display).toBe('');
    expect([rectangle.getAttribute('width'), rectangle.getAttribute('height')]).toEqual(['30', '40']);
    overlay.end();
    // A little jitter keeps the measure; moving on shows the coordinates again.
    overlay.show(at(4, 6, 41, 59), '#s');
    expect(overlay.label.textContent).toContain('width 3.00');
    overlay.show(at(5, 6), '#s');
    expect(overlay.label.textContent).toBe('#sx 5.00   y 6.00');
    expect(rectangle.style.display).toBe('none');
    overlay.hide();
    expect(overlay.label.hidden).toBe(true);
    expect(overlay.drawing.style.display).toBe('none');
  });
});
