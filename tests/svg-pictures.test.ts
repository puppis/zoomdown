import { describe, expect, it } from 'vitest';
import { svgDrawing, type SvgImage } from '../src/svg';

const DOT = 'data:image/png;base64,AAAA';
const pictures = (body: string): SvgImage[] => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="200" height="100" viewBox="0 0 200 100">${body}</svg>`;
  return svgDrawing(svg, { width: 20 }).parts.flatMap((part) => part.items.filter((item): item is SvgImage => !('getAllPoints' in item)));
};

describe('pictures an SVG places', () => {
  it('fill their box as preserveAspectRatio says', () => {
    const [stretched] = pictures(`<image x="0" y="0" width="200" height="100" preserveAspectRatio="none" xlink:href="${DOT}"/>`);
    expect(stretched.fit).toEqual({ stretch: true, x: 0.5, y: 0.5 });
    expect([stretched.width, stretched.height]).toEqual([20, 10]);
    const [fitted] = pictures(`<image x="0" y="0" width="200" height="100" xlink:href="${DOT}"/>`);
    expect(fitted.fit).toEqual({ stretch: false, x: 0.5, y: 0.5 });
    const [left] = pictures(`<image x="0" y="0" width="200" height="100" preserveAspectRatio="xMinYMax meet" xlink:href="${DOT}"/>`);
    expect(left.fit).toEqual({ stretch: false, x: 0, y: 1 });
    expect(left.axes).toEqual([[1, 0], [0, -1]]);
  });

  it('are drawn by the browser under a mask or a clip path, with their definitions', () => {
    const [masked] = pictures(`<defs><mask id="m"><rect width="100" height="100" fill="white"/></mask></defs><g opacity="0.5" mask="url(#m)"><image x="0" y="0" width="200" height="100" xlink:href="${DOT}"/></g>`);
    expect(masked.drawn?.viewBox).toEqual([0, 0, 200, 100]);
    expect(masked.drawn?.body).toContain('<mask id="m"');
    expect(masked.drawn?.body).toMatch(/<g[^>]*opacity="0.5"[^>]*mask="url\(#m\)"/);
    expect(masked.opacity).toBe(1);
    // A clip path defined after its use, outside <defs>, comes along; read without cutting to the
    // frame (as svgDrawing reads), the box is the picture's whole box.
    const [crossing] = pictures(`<g clip-path="url(#c)"><image x="-50" y="0" width="300" height="200" xlink:href="${DOT}"/></g><clipPath id="c"><rect width="10" height="10"/></clipPath>`);
    expect(crossing.drawn?.viewBox).toEqual([-50, 0, 300, 200]);
    expect(crossing.drawn?.body).toMatch(/<clipPath[^>]*id="c"/);
    // Without a mask or a clip path, a picture is loaded as a raster.
    expect(pictures(`<image x="0" y="0" width="20" height="10" xlink:href="${DOT}"/>`)[0].drawn).toBeUndefined();
  });
});
