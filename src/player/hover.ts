/**
 * Popups: an element of a slide that shows while the pointer rests on what opens it, an element
 * with `hover=#id` or a run of words with `[term]{hover=#id}`. Only on the slide the camera is on,
 * and only while the player rests at a stop: a popup closes when a stop plays or the camera moves,
 * so pictures of slides, printing and videos never see one unless a talk recorded it.
 *
 * With a mouse, a popup opens when the pointer comes over its trigger and stays while the pointer
 * is over the trigger or over the popup. A finger or a pencil opens and closes it with a tap (a
 * press and release without movement); a stroke draws, as it always does. A popup without a
 * position of its own is placed below its trigger (above it where there is no room), inside the
 * view; one with a position stays where its slide put it.
 */
import * as THREE from 'three';
import { MarkupSlide, type HoverTrigger, type PopupMobject } from '../markup/slide';
import type { Presenter, SlideContext } from '../runtime';
import { attached, displayGroup, inFocus, worldBounds } from './links';
import type { Stage } from './stage';

/** Which popup is open: the slide, and the trigger it was opened from (its key within the slide). */
export interface PopupState {
  slide: string;
  trigger: string;
}

/** A box of the stage, in pixels from its top-left corner. */
interface PixelBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The space between a trigger and the popup placed by it, and between a popup and the edge of the view, in pixels. */
const GAP_PX = 8;

export class HoverLayer {
  /** Whether popups may open by the pointer: false while a talk is played back, or the whiteboard is shown. */
  enabled = true;
  /** Called when the presenter opens or closes a popup (not when the player closes it at a click), for a talk being recorded. */
  onChange: ((state: PopupState | null) => void) | null = null;
  /** Called after a popup appeared or went, for what keeps pictures of the screen. */
  onShown: ((open: boolean) => void) | null = null;
  private _still = true;
  private _open: { slide: MarkupSlide; ctx: SlideContext; trigger: HoverTrigger; popup: PopupMobject } | null = null;
  private readonly _box = new THREE.Box3();
  private readonly _vector = new THREE.Vector3();

  constructor(private readonly host: HTMLElement, private readonly stage: Stage, private readonly presenter: Presenter) {}

  /** The popup open now, if any. */
  get state(): PopupState | null {
    return this._open ? { slide: this._open.slide.spec.id, trigger: this._open.trigger.key } : null;
  }

  /** Whether the player rests at a stop; when it starts to move, the popup closes. */
  set still(value: boolean) {
    this._still = value;
    if (!value) this.close();
  }

  get still(): boolean {
    return this._still;
  }

  /** The pointer moved, no button pressed: opens the popup of the trigger under it, keeps the one under it or its trigger, closes it elsewhere. Returns whether a trigger is under it. */
  move(clientX: number, clientY: number): boolean {
    // A slide without popups costs a mouse move nothing.
    const focused = this.presenter.focused?.slide;
    if (!this._open && !(focused instanceof MarkupSlide && focused.hoverTriggers.length)) return false;
    const point = this._point(clientX, clientY);
    const over = this._triggerAt(point.x, point.y);
    if (!this._still || !this.enabled) return over !== null;
    // Kept while the pointer is over the popup or its trigger; another trigger of the same popup takes it along.
    if (this._open && (this._overPopup(point.x, point.y) || (over && over.trigger === this._open.trigger))) return over !== null;
    if (over) this._show(over.slide, over.trigger, true);
    else this.close(true);
    return over !== null;
  }

  /**
   * A tap: the popup of the trigger under it opens, or closes when it is open; a tap elsewhere
   * closes the popup open, but on the popup itself. Returns what it did, for the dot a tap leaves.
   */
  tap(clientX: number, clientY: number): 'opened' | 'closed' | null {
    if (!this._still || !this.enabled) return null;
    const point = this._point(clientX, clientY);
    const over = this._triggerAt(point.x, point.y);
    if (over) {
      if (this._open && this._opens(over)) {
        this.close(true);
        return 'closed';
      }
      this._show(over.slide, over.trigger, true);
      return 'opened';
    }
    if (this._open && !this._overPopup(point.x, point.y)) {
      this.close(true);
      return 'closed';
    }
    return null;
  }

  /** Whether a trigger is under a point of the page, on the slide the camera is on. */
  over(clientX: number, clientY: number): boolean {
    const point = this._point(clientX, clientY);
    return this._triggerAt(point.x, point.y) !== null;
  }

  /** Show what a talk recorded: the popup of a trigger, or none. */
  show(state: PopupState | null): void {
    if (!state) {
      this.close();
      return;
    }
    if (this._open && this._open.slide.spec.id === state.slide && this._open.trigger.key === state.trigger) return;
    for (const ctx of this.presenter.contexts.values()) {
      const slide = ctx.slide;
      if (!(slide instanceof MarkupSlide) || slide.spec.id !== state.slide) continue;
      const trigger = slide.hoverTriggers.find((candidate) => candidate.key === state.trigger);
      if (trigger) this._show(slide, trigger, false);
      return;
    }
    this.close();
  }

  /** Close the popup open, if any; `byHand` when the presenter closed it (a talk records it). */
  close(byHand = false): void {
    const open = this._open;
    if (!open) return;
    this._open = null;
    open.ctx.remove(open.popup);
    this.stage.render();
    if (byHand) this.onChange?.(null);
    this.onShown?.(false);
  }

  private _show(slide: MarkupSlide, trigger: HoverTrigger, byHand: boolean): void {
    const popup = slide.popup(trigger.popup);
    const ctx = this.presenter.contexts.get(slide);
    if (!popup || !ctx) return;
    if (this._open && this._open.popup !== popup) this._open.ctx.remove(this._open.popup);
    if (popup.markupPopup === 'follows') this._place(slide, popup, trigger);
    ctx.add(popup);
    this._open = { slide, ctx, trigger, popup };
    this.stage.render();
    if (byHand) this.onChange?.(this.state);
    this.onShown?.(true);
  }

  /** Whether a trigger opens the popup open now. */
  private _opens(over: { slide: MarkupSlide; trigger: HoverTrigger }): boolean {
    return Boolean(this._open && this._open.slide === over.slide && this._open.trigger.popup === over.trigger.popup);
  }

  /** A point of the page in the stage's pixels. */
  private _point(clientX: number, clientY: number): { x: number; y: number } {
    const bounds = this.host.getBoundingClientRect();
    return { x: clientX - bounds.left, y: clientY - bounds.top };
  }

  /** The topmost trigger under a point of the stage, on the slide the camera is on, among those shown now. */
  private _triggerAt(x: number, y: number): { slide: MarkupSlide; trigger: HoverTrigger } | null {
    const slide = this.presenter.focused?.slide;
    if (!(slide instanceof MarkupSlide) || !slide.hoverTriggers.length) return null;
    const root = this.stage.scene.threeScene;
    let found: HoverTrigger | null = null;
    for (const trigger of slide.hoverTriggers) {
      const object = trigger.object.getThreeObject();
      if (!attached(object, root) || !inFocus(object, slide) || trigger.object.opacity <= 0.02) continue;
      const box = this._triggerBox(trigger);
      if (box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) found = trigger;
    }
    return found ? { slide, trigger: found } : null;
  }

  /** Where a trigger is on the stage, in pixels. */
  private _triggerBox(trigger: HoverTrigger): PixelBox | null {
    const object = trigger.object.getThreeObject();
    const run = trigger.line && trigger.index !== undefined ? trigger.line.hovers[trigger.index] : null;
    if (run) {
      object.updateWorldMatrix(true, false);
      return this._pixels([[run.left, run.top], [run.right, run.top], [run.right, run.bottom], [run.left, run.bottom]].map(([x, y]) => this._vector.set(x, y, 0).applyMatrix4(object.matrixWorld).clone()));
    }
    if (!worldBounds(object, this._box)) return null;
    const { min, max } = this._box;
    return this._pixels([new THREE.Vector3(min.x, min.y, 0), new THREE.Vector3(max.x, max.y, 0)]);
  }

  /**
   * Where a trigger is on its slide, in the slide's own units, y up: from the renderer's
   * transforms, since a shape inside an element (a line of a text, a member of a group) gives its
   * place relative to that element.
   */
  private _slideBox(trigger: HoverTrigger): { left: number; right: number; top: number; bottom: number } | null {
    const object = trigger.object.getThreeObject();
    const group = displayGroup(object);
    if (!group) return null;
    group.updateWorldMatrix(true, false);
    object.updateWorldMatrix(true, false);
    const inverse = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const run = trigger.line && trigger.index !== undefined ? trigger.line.hovers[trigger.index] : null;
    let corners: THREE.Vector3[];
    if (run) corners = [[run.left, run.top], [run.right, run.bottom]].map(([x, y]) => new THREE.Vector3(x, y, 0).applyMatrix4(object.matrixWorld));
    else if (worldBounds(object, this._box)) corners = [this._box.min.clone(), this._box.max.clone()];
    else return null;
    const local = corners.map((corner) => corner.applyMatrix4(inverse));
    return {
      left: Math.min(local[0].x, local[1].x), right: Math.max(local[0].x, local[1].x),
      bottom: Math.min(local[0].y, local[1].y), top: Math.max(local[0].y, local[1].y),
    };
  }

  /** The box of world points on the stage, in pixels. */
  private _pixels(points: THREE.Vector3[]): PixelBox {
    const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    for (const point of points) {
      const pixel = this.stage.worldToPixel(point.x, point.y);
      box.left = Math.min(box.left, pixel.x);
      box.right = Math.max(box.right, pixel.x);
      box.top = Math.min(box.top, pixel.y);
      box.bottom = Math.max(box.bottom, pixel.y);
    }
    return box;
  }

  /** The popup's box on the stage, in pixels, from its place on its slide. */
  private _popupBox(popup: PopupMobject, toPixel: (x: number, y: number) => { x: number; y: number }): PixelBox {
    const a = toPixel(popup.getLeft()[0], popup.getTop()[1]);
    const b = toPixel(popup.getRight()[0], popup.getBottom()[1]);
    return { left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y) };
  }

  /** From the coordinates of the slide whose display holds `object` to the stage's pixels. */
  private _slideToPixel(object: THREE.Object3D): ((x: number, y: number) => { x: number; y: number }) | null {
    const group = displayGroup(object);
    if (!group) return null;
    group.updateWorldMatrix(true, false);
    return (x, y) => {
      this._vector.set(x, y, 0).applyMatrix4(group.matrixWorld);
      return this.stage.worldToPixel(this._vector.x, this._vector.y);
    };
  }

  /** Whether a point of the stage is over the popup open now. */
  private _overPopup(x: number, y: number): boolean {
    const open = this._open;
    if (!open) return false;
    const toPixel = this._slideToPixel(open.trigger.object.getThreeObject());
    if (!toPixel) return false;
    const box = this._popupBox(open.popup, toPixel);
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  }

  /**
   * Place a popup that goes by its trigger, as its slide says (its own placement against
   * `#HOVERED`, or below the trigger by default, above it where there is no room below), then
   * inside the view.
   */
  private _place(slide: MarkupSlide, popup: PopupMobject, trigger: HoverTrigger): void {
    const toPixel = this._slideToPixel(trigger.object.getThreeObject());
    if (!toPixel) return;
    const origin = toPixel(0, 0);
    const unit = toPixel(1, 0);
    const scale = Math.hypot(unit.x - origin.x, unit.y - origin.y);
    if (!(scale > 0)) return;
    const [stageWidth, stageHeight] = [this.host.clientWidth, this.host.clientHeight];
    const where = this._slideBox(trigger);
    if (!where) return;
    let box: PixelBox;
    if (slide.placePopup(trigger, where) === 'default') {
      box = this._popupBox(popup, toPixel);
      if (box.bottom > stageHeight - GAP_PX) {
        slide.placePopup(trigger, where, true);
        const above = this._popupBox(popup, toPixel);
        // No more room above: below, as far up as the view lets it.
        if (above.top < GAP_PX) slide.placePopup(trigger, where);
      }
    }
    box = this._popupBox(popup, toPixel);
    const [width, height] = [box.right - box.left, box.bottom - box.top];
    const left = Math.max(GAP_PX, Math.min(box.left, stageWidth - GAP_PX - width));
    const top = Math.max(GAP_PX, Math.min(box.top, stageHeight - GAP_PX - height));
    if (left !== box.left || top !== box.top) popup.shift([(left - box.left) / scale, -(top - box.top) / scale, 0]);
  }
}
