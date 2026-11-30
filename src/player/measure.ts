/**
 * Measuring on the slides while designing them: with the measure gesture held (Control by
 * default), the pointer is a crosshair with light guides across the whole stage, and a label beside
 * it gives its coordinates in the slide the camera is on, in that slide's units; a drag draws a
 * rectangle from where it started, the label giving its top-left corner, its width and its height,
 * as `x=`, `y=`, `width=` and `height=` take them (a slide written in code measures from its center, y upward).
 * Nothing of it is recorded, printed or exported: it is the page's own, over the stage.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** A point of a slide, in its own coordinates, and the page point it was read at. */
export interface MeasuredPoint {
  x: number;
  y: number;
  clientX: number;
  clientY: number;
  /** Whether y grows upward, as in a slide written in code; a deck's grows downward from its top-left corner. */
  up?: boolean;
}

/** A number as the label writes it: two decimals, a true minus sign, no negative zero. */
export function measureNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const text = Math.abs(rounded).toFixed(2);
  return rounded < 0 ? `−${text}` : text;
}

/** What the label says: a point's coordinates, or the top-left corner, width and height of the rectangle from `start` to `end`. */
export function measureText(end: Pick<MeasuredPoint, 'x' | 'y' | 'up'>, start: Pick<MeasuredPoint, 'x' | 'y'> | null = null): string {
  if (!start) return `x ${measureNumber(end.x)}   y ${measureNumber(end.y)}`;
  // A deck's y grows downward, its top the smaller one; in a slide written in code, upward.
  const left = Math.min(start.x, end.x);
  const top = end.up ? Math.max(start.y, end.y) : Math.min(start.y, end.y);
  const width = Math.abs(end.x - start.x);
  const height = Math.abs(end.y - start.y);
  return `x ${measureNumber(left)}   y ${measureNumber(top)}   width ${measureNumber(width)}   height ${measureNumber(height)}`;
}

/** The label, the guides through the pointer and the rectangle of a drag, over the stage. */
export class MeasureOverlay {
  readonly label: HTMLElement;
  /** The guides and the rectangle. */
  readonly drawing: SVGSVGElement;
  private readonly _horizontal: SVGLineElement;
  private readonly _vertical: SVGLineElement;
  private readonly _rectangle: SVGRectElement;
  /** Where a drag started, while it lasts and until the pointer moves after it ended. */
  start: MeasuredPoint | null = null;
  /** Whether the last drag ended: the measure stays until the pointer moves on. */
  private _settled = false;
  private _last: MeasuredPoint = { x: 0, y: 0, clientX: 0, clientY: 0 };

  constructor(private readonly host: HTMLElement) {
    this.label = document.createElement('div');
    this.label.className = 'measure-label';
    this.label.hidden = true;
    this.label.setAttribute('aria-live', 'off');
    this.drawing = document.createElementNS(SVG_NS, 'svg');
    this.drawing.setAttribute('class', 'measure-drawing');
    this.drawing.setAttribute('aria-hidden', 'true');
    const guide = () => {
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('class', 'guide');
      return line;
    };
    this._horizontal = guide();
    this._vertical = guide();
    this._rectangle = document.createElementNS(SVG_NS, 'rect');
    this._rectangle.setAttribute('class', 'rectangle');
    this._rectangle.style.display = 'none';
    this.drawing.append(this._horizontal, this._vertical, this._rectangle);
    this.drawing.style.display = 'none';
    host.append(this.drawing, this.label);
  }

  /** Show the coordinates of `point`, or, during a drag (or right after one), the rectangle from where it started. */
  show(point: MeasuredPoint, slide: string): void {
    const bounds = this.host.getBoundingClientRect();
    if (this._settled && this.start && Math.hypot(point.clientX - this._last.clientX, point.clientY - this._last.clientY) > 3) {
      this._settled = false;
      this.start = null;
    }
    const at = this._settled ? this._last : point;
    if (!this._settled) this._last = point;
    const start = this.start;
    this.label.textContent = '';
    const title = document.createElement('span');
    title.className = 'slide';
    title.textContent = slide;
    this.label.append(title, document.createTextNode(measureText(at, start)));
    this.label.hidden = false;
    // Beside the pointer, inside the stage.
    const x = at.clientX - bounds.left + 16;
    const y = at.clientY - bounds.top + 18;
    this.label.style.left = `${Math.min(x, Math.max(0, bounds.width - this.label.offsetWidth - 4))}px`;
    this.label.style.top = `${Math.min(y, Math.max(0, bounds.height - this.label.offsetHeight - 4))}px`;
    // Guides across the whole stage, through the pointer where it is now.
    const px = point.clientX - bounds.left;
    const py = point.clientY - bounds.top;
    MeasureOverlay._line(this._horizontal, 0, py, bounds.width, py);
    MeasureOverlay._line(this._vertical, px, 0, px, bounds.height);
    if (start) {
      const [x1, y1] = [start.clientX - bounds.left, start.clientY - bounds.top];
      const [x2, y2] = [at.clientX - bounds.left, at.clientY - bounds.top];
      this._rectangle.setAttribute('x', String(Math.min(x1, x2)));
      this._rectangle.setAttribute('y', String(Math.min(y1, y2)));
      this._rectangle.setAttribute('width', String(Math.abs(x2 - x1)));
      this._rectangle.setAttribute('height', String(Math.abs(y2 - y1)));
      this._rectangle.style.display = '';
    } else this._rectangle.style.display = 'none';
    this.drawing.style.display = '';
  }

  private static _line(line: SVGLineElement, x1: number, y1: number, x2: number, y2: number): void {
    line.setAttribute('x1', String(x1));
    line.setAttribute('y1', String(y1));
    line.setAttribute('x2', String(x2));
    line.setAttribute('y2', String(y2));
  }

  /** Start measuring from `point`. */
  begin(point: MeasuredPoint): void {
    this.start = point;
    this._settled = false;
    this._last = point;
  }

  /** The drag ended: its measure stays on screen until the pointer moves on. */
  end(): void {
    if (this.start) this._settled = true;
  }

  /** Nothing on screen. */
  hide(): void {
    this.start = null;
    this._settled = false;
    this.label.hidden = true;
    this.drawing.style.display = 'none';
  }
}
