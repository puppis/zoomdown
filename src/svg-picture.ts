import { DensityImage, type DensityImageOptions } from './density';

export const SVG_NS = 'http://www.w3.org/2000/svg';
export const XLINK_NS = 'http://www.w3.org/1999/xlink';

/**
 * A picture drawn by the browser from SVG: `body` is the markup inside the `<svg>` element and
 * `viewBox` the region of it shown, in its own units, which gives the picture its proportions.
 */
export class SvgPicture extends DensityImage {
  readonly body: string;
  readonly viewBox: [number, number, number, number];

  constructor(body: string, viewBox: [number, number, number, number], options: Omit<DensityImageOptions, 'blank'> = {}) {
    super([viewBox[2], viewBox[3]], { ...options, blank: null });
    this.body = body;
    this.viewBox = viewBox;
    this._start();
  }

  protected async _draw(pixels: number): Promise<HTMLCanvasElement | null> {
    const [, , width, height] = this.viewBox;
    const scale = pixels / Math.max(width, height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    // The picture is drawn at the size it is shown, not scaled up from a smaller drawing.
    const svg = `<svg xmlns="${SVG_NS}" xmlns:xlink="${XLINK_NS}" width="${canvas.width}" height="${canvas.height}" viewBox="${this.viewBox.join(' ')}" preserveAspectRatio="none">${this.body}</svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas 2D is required for SVG pictures');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    } finally {
      URL.revokeObjectURL(url);
    }
    return canvas;
  }

  override copy(): SvgPicture {
    const [width, height] = this.worldSize;
    const clone = new SvgPicture(this.body, this.viewBox, { width, height, base: this.basePixels });
    this._copyBaseAttributesInto(clone, { copyChildren: false });
    return clone;
  }
}

