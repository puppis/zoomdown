/** Building markup slides in tests, with text measured without a browser. */
import type { Mobject } from 'manim-web';
import { MarkupParser } from '../../src/markup/parser';
import { MarkupSlide, SlideBuilder } from '../../src/markup/slide';
import type { LayoutConfig } from '../../src/markup/renderer';
import { Presenter, PresenterConfig } from '../../src/runtime';

/** The drawing calls the fake canvas received, as [method, arguments], with the font set at the time. */
export const CANVAS_CALLS: Array<{ method: string; args: unknown[]; font: string }> = [];

/**
 * A canvas for text layout without a browser: every glyph is half the font size wide, and the
 * font reaches 0.8 of its size above the baseline (a monospaced one 0.75) and 0.2 below. Ink
 * reaches 0.7 above the baseline and 0.1 below (a lowercase x is 0.7 tall), but a line of dashes,
 * plus and equals signs draws only between 0.2 and 0.3 above it, as these signs do in a real font.
 * Spaces, no-break ones too, have no ink. Its drawing calls are recorded in `CANVAS_CALLS`.
 */
export function installFakeCanvas(): void {
  const state: Record<string, unknown> = { font: '10px serif' };
  const measureText = (text: string) => {
    const px = Number(/(\d+(?:\.\d+)?)px/.exec(state.font as string)?.[1] ?? 10);
    const width = 0.5 * px * text.length;
    // The ink runs from the first glyph that is not a space to the last one.
    const first = text.search(/\S/);
    const last = text.length - (text.match(/\s*$/) as RegExpMatchArray)[0].length;
    const signs = /^[\s\-+=]*[-+=][\s\-+=]*$/.test(text);
    const mono = /mono/i.test(state.font as string);
    return {
      width, actualBoundingBoxLeft: first < 0 ? 0 : -0.5 * px * first, actualBoundingBoxRight: first < 0 ? 0 : 0.5 * px * last,
      fontBoundingBoxAscent: (mono ? 0.75 : 0.8) * px, fontBoundingBoxDescent: 0.2 * px,
      actualBoundingBoxAscent: (signs ? 0.3 : 0.7) * px, actualBoundingBoxDescent: (signs ? -0.2 : 0.1) * px,
    };
  };
  const context = new Proxy(state, {
    get: (target, key) => {
      if (key === 'measureText') return measureText;
      if (key in target) return target[key as string];
      return (...args: unknown[]) => {
        CANVAS_CALLS.push({ method: String(key), args, font: String(state.font) });
      };
    },
    set: (target, key, value) => {
      target[key as string] = value;
      return true;
    },
  });
  HTMLCanvasElement.prototype.getContext = (() => context) as never;
}

/** The deck's first slide, built and played, with these layout settings. */
export async function built(source: string, layout?: LayoutConfig): Promise<MarkupSlide> {
  const root = new SlideBuilder(layout ? { layout } : {}).build(new MarkupParser().parse(source)) as MarkupSlide;
  await new Presenter({ config: new PresenterConfig({}) }).play(root);
  return root;
}

/** A slide `#s` with these attributes and this body, built. */
export const slide = (attributes: string, body: string, layout?: LayoutConfig) => built(`::: slide {#s ${attributes}}\n${body}\n:::`, layout);

/** An element of a built slide. */
export const element = (from: MarkupSlide, id: string) => from.elements.get(id) as Mobject;
