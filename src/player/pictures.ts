/**
 * Slide pictures: a slide other than the one shown and those that hold it is drawn, with every
 * slide inside it, from a picture of them, one textured square instead of all their members.
 *
 * What a picture shows is never guessed. The presenter records every stop once, when the deck
 * loads, and the history knows for each slide the stops after which its drawing changed, its
 * versions (`History.versionAt`), and the slides each clip changes while it plays
 * (`History.liveSlides`). A picture is a slide and those inside it drawn alone, as the stage draws
 * them, in one pass: what overlaps inside it is blended sample by sample, as on the canvas. It
 * stands in only where all of them show the versions it was drawn in and nothing changes them:
 *
 * - at rest, only a picture drawn for exactly the view on screen, texel for pixel, after the text
 *   was sharpened: it looks the same as the slides drawing themselves;
 * - while the camera moves, any picture of those versions with at least as many pixels as the
 *   slide covers on screen, never enlarged;
 * - never for the slide the camera is on and those that hold it, for slides the clip under way
 *   changes, while a capture is under way (printing, a video), for a slide drawn for its design,
 *   nor for one holding something that changes by itself (a video, an animated picture, a page of
 *   a PDF).
 *
 * Every slide without a picture draws itself, as it always did, so a missing picture costs time,
 * never a wrong drawing. Pictures are drawn in the background while the camera rests: first the
 * slides on screen exactly as they are (they stand in when the camera comes back to the same
 * stop, and while it leaves), then those the next click and the click back will show larger, at
 * the size they will reach. Their memory is bounded; the pictures used longest ago go first.
 */
import * as THREE from 'three';
import { VMobject } from 'manim-web';
import type { Display, DisplayPicture } from '../display';
import { FocusOp, type CameraState, type Presenter, type SlideContext } from '../runtime';
import type { Slide } from '../slides';
import { VideoClip } from '../video';
import { RasterImage } from '../raster';
import { DensityImage } from '../density';
import { DISPLAY_SLIDE_KEY } from '../patches';
import type { Stage } from './stage';

/** The longest side of a picture, in pixels: a slide shown larger draws itself. */
export const MAX_PICTURE_PIXELS = 2048;
/** The GPU memory pictures may take, in bytes. */
export const PICTURE_BUDGET = 192 * 2 ** 20;
/** The time the background work may take per frame, in milliseconds. */
const WORK_BUDGET_MS = 4;
/** A picture less than this many times finer than another of the same slide stands for it. */
const NEXT_STEP = 1.5;
/** Camera positions sampled along each camera move of a clip to size the pictures it needs. */
const CLIP_SAMPLES = 24;

interface Picture extends DisplayPicture {
  slide: Slide;
  /** The versions of the slide and those inside it it shows (`History.versionAt`), as one key. */
  versions: string;
  /** Device pixels per unit of the slide it was drawn at. */
  density: number;
  /** For a picture drawn texel for pixel as the screen shows the slide: the view it matches; null for one drawn larger. */
  exact: string | null;
  target: THREE.WebGLRenderTarget;
  bytes: number;
  used: number;
}

/** What one render needs to choose: the stop the scene shows, the slides left out, the view. */
interface Frame {
  stop: number;
  excluded: Set<Slide>;
  resting: boolean;
  /** Device pixels per world unit. */
  pxPerWorld: number;
  /** The view on screen, for exact pictures. */
  view: string;
}

/** A rectangle in a slide's own units. */
interface Rect {
  left: number;
  bottom: number;
  right: number;
  top: number;
}

/** Whether a transform keeps the slide flat in the screen's plane: a rotation about the axis of view at most. */
function flat(ctx: SlideContext): boolean {
  const m = ctx.transform.matrix;
  const s = ctx.transform.scale;
  const tolerance = 1e-9 * Math.max(1, s);
  return Math.abs(m[2]) <= tolerance && Math.abs(m[5]) <= tolerance && Math.abs(m[6]) <= tolerance && Math.abs(m[7]) <= tolerance && Math.abs(m[8] - s) <= tolerance;
}

/** Whether the slide is upright: its axes those of the screen. */
function upright(ctx: SlideContext): boolean {
  return flat(ctx) && Math.abs(ctx.transform.matrix[3]) <= 1e-9 * Math.max(1, ctx.transform.scale) && ctx.transform.matrix[0] > 0;
}

export class SlidePictures {
  /** Off: every slide draws itself, and the pictures are let go. */
  private _enabled = true;
  private readonly _pictures = new Map<Slide, Picture[]>();
  private _bytes = 0;
  private _clock = 0;
  private _frame: Frame | null = null;
  /** The shared target every picture is drawn into first, multisampled as the canvas is, then copied to its own texture. */
  private _scratch: THREE.WebGLRenderTarget | null = null;
  /** Whether each slide's own drawing may go into a picture, by version: nothing in it changes by itself. */
  private readonly _still = new Map<Slide, { version: number; still: boolean; rasters: boolean }>();
  /** Each slide and every slide inside it, parents first. */
  private _subtrees: Map<Slide, SlideContext[]> | null = null;
  /** The frame callback of the background work, or null while it waits for the next rest. */
  private _work: number | null = null;
  private _queue: Array<() => void> = [];
  /** Pictures drawn since the page loaded, for the measurements. */
  drawn = 0;

  constructor(private readonly stage: Stage, private readonly presenter: Presenter, private readonly antialias: boolean) {
    presenter.pictureFor = (ctx) => this._choose(ctx);
  }

  get enabled(): boolean {
    return this._enabled;
  }

  set enabled(value: boolean) {
    if (value === this._enabled) return;
    this._enabled = value;
    if (!value) this.clear();
  }

  /** The memory the pictures take, in bytes, and how many there are. */
  get usage(): { bytes: number; count: number } {
    let count = 0;
    for (const list of this._pictures.values()) count += list.length;
    return { bytes: this._bytes, count };
  }

  // -------------------------------------------------------------------------------------------
  // Choosing, at each render
  // -------------------------------------------------------------------------------------------

  /** Gather what the next render's choices depend on; the stage calls it before every render. */
  beginFrame(): void {
    this._frame = this._makeFrame(this.stage.resting);
  }

  /**
   * Choose again for the slides in view, as the next render would, without drawing: the camera
   * has just come to rest, and the text sharpening that follows leaves out the slides that will
   * be drawn from pictures.
   */
  chooseNow(): void {
    this.beginFrame();
    const pictureFor = this.presenter.pictureFor;
    const covered = new Set<Slide>();
    for (const ctx of this.presenter.contexts.values()) {
      const display = ctx.display;
      const inside = ctx.slide.parent !== null && covered.has(ctx.slide.parent);
      display.setCovered(inside);
      const picture = inside || display.culled || !display.drawsSomething || !pictureFor ? null : pictureFor(ctx);
      display.usePicture(picture);
      if (inside || picture) covered.add(ctx.slide);
    }
  }

  private _makeFrame(resting: boolean): Frame | null {
    const presenter = this.presenter;
    const stop = presenter.sceneStop;
    if (!this._enabled || stop === null || this.stage.capturing || presenter.selectedRender) return null;
    const excluded = this._excluded(presenter.sceneClip);
    return { stop, excluded, resting, pxPerWorld: this.stage.devicePixelsPerWorld(), view: this.stage.viewKey() };
  }

  /** The slides never drawn from a picture while clip `clip` plays (null: at rest): the slide the camera is on and those holding it, and those the clip changes. */
  private _excluded(clip: number | null): Set<Slide> {
    const presenter = this.presenter;
    const excluded = new Set<Slide>();
    const withAncestors = (slide: Slide | null) => {
      for (let s = slide; s; s = s.parent) excluded.add(s);
    };
    withAncestors(presenter.focused?.slide ?? null);
    if (clip !== null) {
      for (const slide of presenter.history.liveSlides(clip)) withAncestors(slide);
      for (const op of presenter.history.clips[clip]?.ops ?? []) {
        if (op instanceof FocusOp) withAncestors(op.destination.slide);
      }
    }
    return excluded;
  }

  /** Each slide with every slide inside it, parents first (the order the presenter walks them in). */
  private _subtree(slide: Slide): SlideContext[] {
    if (!this._subtrees) {
      const all = [...this.presenter.contexts.values()];
      const subtrees = new Map<Slide, SlideContext[]>();
      all.forEach((ctx, index) => {
        const list = [ctx];
        for (let k = index + 1; k < all.length; k++) {
          let inside = false;
          for (let s = all[k].slide.parent; s; s = s.parent) {
            if (s === ctx.slide) {
              inside = true;
              break;
            }
          }
          if (!inside) break;
          list.push(all[k]);
        }
        subtrees.set(ctx.slide, list);
      });
      this._subtrees = subtrees;
    }
    return this._subtrees.get(slide) ?? [];
  }

  /**
   * The versions a picture of `ctx` would show at stop `stop`, as one key, or null when the slide
   * cannot be drawn from a picture there: one inside it is left out (`excluded`), drawn for its
   * design, or holds something that changes by itself.
   */
  private _versions(ctx: SlideContext, stop: number, excluded: ReadonlySet<Slide>): string | null {
    const history = this.presenter.history;
    const parts: number[] = [];
    for (const inner of this._subtree(ctx.slide)) {
      if (excluded.has(inner.slide) || inner.debug || inner.display.guides) return null;
      const version = history.versionAt(inner.slide, stop);
      if (version === null || !this._isStill(inner, version)) return null;
      parts.push(version);
    }
    return parts.join('/');
  }

  private _choose(ctx: SlideContext): DisplayPicture | null {
    const frame = this._frame;
    if (!frame) return null;
    const slide = ctx.slide;
    if (frame.excluded.has(slide) || slide.hidden || !flat(ctx)) return null;
    const list = this._pictures.get(slide);
    if (!list) return null;
    const versions = this._versions(ctx, frame.stop, frame.excluded);
    if (versions === null) return null;
    let best: Picture | null = null;
    if (frame.resting) {
      const key = this._exactKey(ctx, frame.view);
      best = list.find((picture) => picture.versions === versions && picture.exact === key) ?? null;
    } else {
      // Never enlarged: at least as many pixels as the slide covers, and of those the fewest.
      const needed = frame.pxPerWorld * ctx.transform.scale * (1 - 1e-6);
      for (const picture of list) {
        if (picture.versions !== versions || picture.density < needed) continue;
        if (!best || picture.density < best.density) best = picture;
      }
    }
    if (best) best.used = ++this._clock;
    return best;
  }

  /** The view a picture drawn texel for pixel matches: the camera and canvas (`view`) and where the slide lies. */
  private _exactKey(ctx: SlideContext, view: string): string {
    const t = ctx.transform;
    return `${view}|${t.matrix.join(',')}|${t.offset.join(',')}`;
  }

  /** Whether nothing a slide draws itself changes by itself in this version: no video, no animated picture, no page drawn at the density it is shown at. */
  private _isStill(ctx: SlideContext, version: number): boolean {
    const known = this._still.get(ctx.slide);
    if (known && known.version === version) return known.still;
    let still = true;
    let rasters = false;
    for (const root of ctx.display.members()) {
      for (const member of root.getFamily()) {
        if (member instanceof VideoClip || member instanceof DensityImage) still = false;
        else if (member instanceof RasterImage) {
          rasters = true;
          if (member.source.animated) still = false;
        }
      }
    }
    this._still.set(ctx.slide, { version, still, rasters });
    return still;
  }

  // -------------------------------------------------------------------------------------------
  // Drawing a picture
  // -------------------------------------------------------------------------------------------

  /** The rectangle of the slide that it and the slides inside it cover, with room for their strokes. */
  private _bounds(ctx: SlideContext): Rect | null {
    const box = new THREE.Box3();
    const part = new THREE.Box3();
    let margin = 0;
    for (const inner of this._subtree(ctx.slide)) {
      const display = inner.display;
      if (!display.drawsSomething) continue;
      display.group.updateWorldMatrix(true, true);
      for (const group of [display.gridGroup, display.contentGroup, display.earlyGroup, display.overlayGroup]) {
        if (!group.children.length) continue;
        part.setFromObject(group);
        if (!part.isEmpty()) box.union(part);
      }
      // Strokes reach half their width past the paths, and corners and caps further.
      let stroke = 0;
      for (const root of display.members()) {
        for (const member of root.getFamily()) {
          if (member instanceof VMobject) stroke = Math.max(stroke, member.strokeWidth ?? 0);
        }
      }
      margin = Math.max(margin, stroke * 0.01 * 2 * inner.transform.scale);
    }
    if (box.isEmpty()) return null;
    // The world box back into the slide's own units: its corners, mapped back.
    const t = ctx.transform;
    let left = Infinity;
    let bottom = Infinity;
    let right = -Infinity;
    let top = -Infinity;
    for (const x of [box.min.x - margin, box.max.x + margin]) {
      for (const y of [box.min.y - margin, box.max.y + margin]) {
        const [lx, ly] = t.inverse([x, y, 0]);
        left = Math.min(left, lx);
        right = Math.max(right, lx);
        bottom = Math.min(bottom, ly);
        top = Math.max(top, ly);
      }
    }
    // Never past the bounds a slide is culled by.
    return {
      left: Math.max(-ctx.width, left),
      right: Math.min(ctx.width, right),
      bottom: Math.max(-ctx.height, bottom),
      top: Math.min(ctx.height, top),
    };
  }

  /** The shared multisampled target, at least `width × height` pixels. */
  private _scratchFor(width: number, height: number): THREE.WebGLRenderTarget {
    let scratch = this._scratch;
    if (scratch && scratch.width >= width && scratch.height >= height) return scratch;
    const w = Math.max(width, scratch?.width ?? 0);
    const h = Math.max(height, scratch?.height ?? 0);
    scratch?.dispose();
    scratch = new THREE.WebGLRenderTarget(w, h, {
      samples: this.antialias ? 4 : 0,
      depthBuffer: true,
      stencilBuffer: true,
      generateMipmaps: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
    // The canvas's own pipeline: colors written in sRGB by the shaders, stored as they are, and
    // blended there. Three.js writes sRGB only to the canvas and to an XR target, so the target
    // says it is one; its storage is plain RGBA8, never converted.
    scratch.texture.colorSpace = THREE.SRGBColorSpace;
    scratch.texture.internalFormat = 'RGBA8';
    (scratch as THREE.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    this._scratch = scratch;
    return scratch;
  }

  /**
   * Draw the slide and every slide inside it alone into a new picture of `width × height` pixels
   * covering `rect`, as the stage draws them. With `prepare`, their strokes are first sized for
   * the picture's own scale (a picture drawn larger than the slide is on screen); without, they
   * are drawn exactly as the last render left them (a picture texel for pixel). Nothing else
   * changes: every other object, the renderer's target, viewport and clear color are as they were.
   */
  private _draw(ctx: SlideContext, rect: Rect, width: number, height: number, prepare: boolean): THREE.WebGLRenderTarget {
    const stage = this.stage;
    const renderer = stage.scene.renderer.getThreeRenderer();
    const scene = stage.scene.threeScene;
    const presenter = this.presenter;
    const t = ctx.transform;
    const scale = t.scale;
    const pixelRatio = renderer.getPixelRatio();
    const cssWidth = width / pixelRatio;
    const cssHeight = height / pixelRatio;
    const worldWidth = (rect.right - rect.left) * scale;
    const worldHeight = (rect.top - rect.bottom) * scale;
    const main = stage.scene.camera.getCamera();
    const camera = new THREE.OrthographicCamera(-worldWidth / 2, worldWidth / 2, worldHeight / 2, -worldHeight / 2, main.near, main.far);
    const center = t.apply([(rect.left + rect.right) / 2, (rect.bottom + rect.top) / 2, 0]);
    camera.position.set(center[0], center[1], main.position.z);
    camera.rotation.set(0, 0, t.angle);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    const inner = this._subtree(ctx.slide);
    const displays = new Set<Display>(inner.map((c) => c.display));
    const saved = inner.map((c) => ({ display: c.display, picture: c.display.picture, culled: c.display.culled, covered: c.display.covered }));
    for (const c of inner) {
      c.display.usePicture(null);
      c.display.setCovered(false);
      c.display.setCulled(false);
      if (prepare) presenter.prepareDisplay(c, cssWidth, cssHeight, worldWidth);
    }
    const hidden: Array<[THREE.Object3D, boolean]> = [];
    const hide = (object: THREE.Object3D) => {
      hidden.push([object, object.visible]);
      object.visible = false;
    };
    for (const child of scene.children) if (child !== presenter.root3D) hide(child);
    for (const group of presenter.root3D.children) if (![...displays].some((display) => display.group === group)) hide(group);

    const scratch = this._scratchFor(width, height);
    scratch.viewport.set(0, 0, width, height);
    scratch.scissor.set(0, 0, width, height);
    scratch.scissorTest = true;
    const savedViewport = renderer.getViewport(new THREE.Vector4());
    const savedColor = renderer.getClearColor(new THREE.Color());
    const savedAlpha = renderer.getClearAlpha();
    const savedTarget = renderer.getRenderTarget();
    const target = new THREE.WebGLRenderTarget(width, height, {
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
    });
    target.texture.internalFormat = 'RGBA8';
    target.texture.colorSpace = THREE.NoColorSpace;
    try {
      stage.textBatcher.only(displays, () => {
        // Lines read the renderer's viewport, in CSS pixels, for their widths: the picture's own.
        renderer.setViewport(0, 0, cssWidth, cssHeight);
        renderer.setRenderTarget(scratch);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, true, true);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
      });
      renderer.initRenderTarget(target);
      renderer.copyTextureToTexture(scratch.texture, target.texture, new THREE.Box2(new THREE.Vector2(0, 0), new THREE.Vector2(width, height)));
    } finally {
      renderer.setRenderTarget(savedTarget);
      renderer.setViewport(savedViewport);
      renderer.setClearColor(savedColor, savedAlpha);
      for (let i = hidden.length - 1; i >= 0; i--) hidden[i][0].visible = hidden[i][1];
      for (let i = saved.length - 1; i >= 0; i--) {
        const { display, picture, culled, covered } = saved[i];
        display.setCulled(culled);
        display.setCovered(covered);
        display.usePicture(picture);
      }
    }
    this.drawn += 1;
    return target;
  }

  private _keep(ctx: SlideContext, versions: string, rect: Rect, density: number, exact: string | null, target: THREE.WebGLRenderTarget): void {
    const bytes = Math.ceil((target.width * target.height * 4 * 4) / 3);
    const picture: Picture = { slide: ctx.slide, versions, density, exact, rect, texture: target.texture, target, bytes, used: ++this._clock };
    let list = this._pictures.get(ctx.slide);
    if (!list) this._pictures.set(ctx.slide, (list = []));
    // A larger picture of the same versions makes one nearly as large redundant (not one half as large: the next step down).
    for (const old of [...list]) {
      if (old.versions !== versions || exact !== null || old.exact !== null) continue;
      if (old.density <= density && old.density * NEXT_STEP > density) this._drop(old);
    }
    list.push(picture);
    this._bytes += bytes;
    this._evict();
  }

  /** Let pictures go, those used longest ago first, until the memory is within the budget; none a display shows. */
  private _evict(): void {
    if (this._bytes <= PICTURE_BUDGET) return;
    const all = [...this._pictures.values()].flat().sort((a, b) => a.used - b.used);
    const inUse = new Set<DisplayPicture>();
    for (const ctx of this.presenter.contexts.values()) {
      const shown = ctx.display.picture;
      if (shown) inUse.add(shown);
    }
    for (const picture of all) {
      if (this._bytes <= PICTURE_BUDGET) break;
      if (inUse.has(picture)) continue;
      this._drop(picture);
    }
  }

  private _drop(picture: Picture): void {
    const list = this._pictures.get(picture.slide);
    if (!list) return;
    const index = list.indexOf(picture);
    if (index < 0) return;
    list.splice(index, 1);
    if (!list.length) this._pictures.delete(picture.slide);
    this._bytes -= picture.bytes;
    // A display still showing it draws itself again, and the slides inside it with it.
    const ctx = this.presenter.contexts.get(picture.slide);
    if (ctx && ctx.display.picture === picture) {
      ctx.display.usePicture(null);
      for (const inner of this._subtree(ctx.slide).slice(1)) inner.display.setCovered(false);
    }
    picture.target.dispose();
  }

  /** While a popup is open (`hover=`), no picture is drawn: the view on screen is not a slide's own. */
  held = false;

  /** Let every picture go. */
  clear(): void {
    this.pause();
    for (const list of [...this._pictures.values()]) for (const picture of [...list]) this._drop(picture);
    this._pictures.clear();
    this._bytes = 0;
  }

  /**
   * A raster image was decoded or changed its frame: let the pictures holding its slide go (or,
   * when the image is not known, those holding any slide with raster images).
   */
  forgetImage(image: RasterImage | null): void {
    let changed: Slide[];
    if (image) {
      let slide: Slide | null = null;
      for (let node = image.getThreeObject().parent; node && !slide; node = node.parent) slide = (node.userData[DISPLAY_SLIDE_KEY] as Slide | undefined) ?? null;
      if (!slide) return;
      changed = [slide];
    } else {
      changed = [...this._still].filter(([, info]) => info.rasters).map(([slide]) => slide);
    }
    if (!changed.length) return;
    for (const [slide, list] of [...this._pictures]) {
      if (!this._subtree(slide).some((inner) => changed.includes(inner.slide))) continue;
      for (const picture of [...list]) this._drop(picture);
    }
  }

  dispose(): void {
    this.clear();
    this._scratch?.dispose();
    this._scratch = null;
    this.presenter.pictureFor = null;
  }

  // -------------------------------------------------------------------------------------------
  // The background work, while the camera rests
  // -------------------------------------------------------------------------------------------

  /** The camera is about to move: the background work waits for the next rest. */
  pause(): void {
    if (this._work !== null) cancelAnimationFrame(this._work);
    this._work = null;
    this._queue = [];
  }

  /**
   * The camera rests and the text is sharp: plan the pictures worth drawing now and draw them a
   * few per frame. Exact pictures of the slides on screen first, then the larger pictures the
   * next click (and the click back) will need.
   */
  rest(): void {
    this.pause();
    // A popup is open: what is on screen now is no picture of a slide.
    if (this.held) return;
    const frame = this._makeFrame(true);
    if (!frame) return;
    const presenter = this.presenter;
    const jobs: Array<() => void> = [];

    // Exact pictures of the outermost slides on screen that can have one and draw themselves now, the fullest first.
    const exact: Array<{ ctx: SlideContext; weight: number }> = [];
    const taken = new Set<Slide>();
    for (const ctx of presenter.contexts.values()) {
      const slide = ctx.slide;
      if (slide.parent && taken.has(slide.parent)) {
        taken.add(slide);
        continue;
      }
      if (!this._exactCandidate(ctx, frame)) continue;
      taken.add(slide);
      exact.push({ ctx, weight: this._subtree(slide).reduce((sum, inner) => sum + inner.display.members().reduce((n, root) => n + root.getFamily().length, 0), 0) });
    }
    exact.sort((a, b) => b.weight - a.weight);
    for (const { ctx } of exact) jobs.push(() => this._drawExact(ctx, frame));

    // Larger pictures for the clips on either side of the stop, as large as the slide gets there;
    // smaller, its mipmaps serve. Never below the size a slide on screen has now: its text is
    // sharpened for that size and sampled without mipmaps, and would be shrunk unfiltered; smaller,
    // the slide is drawn from its exact picture.
    const history = presenter.history;
    const stop = frame.stop;
    for (const clip of [stop + 1, stop]) {
      if (clip < 1 || clip >= history.clips.length) continue;
      for (const need of this._needs(clip, stop)) {
        const now = need.ctx.display.culled ? 0 : frame.pxPerWorld * need.ctx.transform.scale;
        if (need.most < now * 0.999) continue;
        jobs.push(() => this._drawLarger(need.ctx, need.versions, need.most));
      }
    }
    this._queue = jobs;
    this._schedule();
  }

  /** Whether a slide could have an exact picture now: on screen, upright, every slide of it drawing itself and none left out. */
  private _exactCandidate(ctx: SlideContext, frame: Frame): boolean {
    const display = ctx.display;
    if (frame.excluded.has(ctx.slide) || ctx.slide.hidden || !upright(ctx)) return false;
    if (!display.drawsSomething || display.culled || display.covered) return false;
    for (const inner of this._subtree(ctx.slide)) {
      if (inner.display.picture || inner.display.covered) return false;
      if (inner.display.drawsSomething && inner.display.culled) return false;
    }
    return this._versions(ctx, frame.stop, frame.excluded) !== null;
  }

  private _schedule(): void {
    if (this._work !== null || !this._queue.length) return;
    this._work = requestAnimationFrame(() => {
      this._work = null;
      const started = performance.now();
      while (this._queue.length && performance.now() - started < WORK_BUDGET_MS) {
        const job = this._queue.shift() as () => void;
        try {
          job();
        } catch (error) {
          console.error('[zoomdown] slide picture failed', error);
        }
      }
      this._schedule();
    });
  }

  /** Whether the scene still rests at the stop a job was planned for. */
  private _restsAt(stop: number): boolean {
    const presenter = this.presenter;
    return this.stage.resting && presenter.sceneStop === stop && presenter.sceneClip === null && this._enabled && !this.stage.capturing;
  }

  /** The exact picture of a slide on screen now, texel for pixel, unless it has one. */
  private _drawExact(ctx: SlideContext, frame: Frame): void {
    if (!this._restsAt(frame.stop) || !this._exactCandidate(ctx, frame)) return;
    const versions = this._versions(ctx, frame.stop, frame.excluded);
    if (versions === null) return;
    const key = this._exactKey(ctx, this.stage.viewKey());
    if ((this._pictures.get(ctx.slide) ?? []).some((picture) => picture.versions === versions && picture.exact === key)) return;
    const local = this._bounds(ctx);
    if (!local) return;
    // The slide's rectangle on the canvas, widened to whole pixels: the picture's texels are the canvas's pixels.
    const mapping = this.stage.deviceMapping();
    const t = ctx.transform;
    const a = t.apply([local.left, local.bottom, 0]);
    const b = t.apply([local.right, local.top, 0]);
    const x0 = Math.floor(mapping.x(a[0]));
    const x1 = Math.ceil(mapping.x(b[0]));
    const y0 = Math.floor(mapping.y(a[1]));
    const y1 = Math.ceil(mapping.y(b[1]));
    const width = x1 - x0;
    const height = y1 - y0;
    if (width < 1 || height < 1 || width > MAX_PICTURE_PIXELS || height > MAX_PICTURE_PIXELS) return;
    // Only within the canvas: the slides inside it out of view were not drawn for this view.
    const device = this.stage.deviceSize();
    if (x0 < 0 || y0 < 0 || x1 > device.width || y1 > device.height) return;
    const lower = t.inverse([mapping.worldX(x0), mapping.worldY(y0), 0]);
    const upper = t.inverse([mapping.worldX(x1), mapping.worldY(y1), 0]);
    const rect: Rect = { left: lower[0], bottom: lower[1], right: upper[0], top: upper[1] };
    const target = this._draw(ctx, rect, width, height, false);
    this._keep(ctx, versions, rect, mapping.pxPerWorld * t.scale, key, target);
  }

  /** A picture of the slide in `versions` with `density` pixels per unit of it, unless one as large, and not much larger, is at hand. */
  private _drawLarger(ctx: SlideContext, versions: string, density: number): void {
    const presenter = this.presenter;
    const stop = presenter.sceneStop;
    if (stop === null || !this._restsAt(stop)) return;
    if (this._versions(ctx, stop, this._excluded(null)) !== versions) return;
    if ((this._pictures.get(ctx.slide) ?? []).some((picture) => picture.versions === versions && picture.density >= density * (1 - 1e-6) && picture.density < density * NEXT_STEP)) return;
    const local = this._bounds(ctx);
    if (!local) return;
    const w = local.right - local.left;
    const h = local.top - local.bottom;
    // At most the largest picture: a slide shown larger draws itself.
    const fitted = Math.min(density, MAX_PICTURE_PIXELS / Math.max(w, h));
    const width = Math.max(1, Math.ceil(w * fitted));
    const height = Math.max(1, Math.ceil(h * fitted));
    // The rectangle widened to whole texels at that density.
    const rect: Rect = { left: local.left, bottom: local.bottom, right: local.left + width / fitted, top: local.bottom + height / fitted };
    const target = this._draw(ctx, rect, width, height, true);
    this._keep(ctx, versions, rect, fitted, null, target);
  }

  /**
   * The pictures clip `clip` will want, played from stop `stop` or back to it: for each slide it
   * shows and leaves unchanged (with those inside it), the most pixels per unit the slide covers
   * along the camera's way while it is in view and small enough for a picture. A slide inside one
   * that is too large there counts at those positions.
   */
  private _needs(clip: number, stop: number): Array<{ ctx: SlideContext; versions: string; most: number }> {
    const presenter = this.presenter;
    const history = presenter.history;
    const ops = history.clips[clip]?.ops ?? [];
    const before = history.cameraAt(clip - 1);
    if (!before) return [];
    // The camera along the clip: each camera move from where the one before it left it.
    const cameras: CameraState[] = [before];
    let start = before;
    for (const op of ops) {
      if (!(op instanceof FocusOp)) continue;
      for (let k = 1; k <= CLIP_SAMPLES; k++) cameras.push(op.cameraAt(start, k / CLIP_SAMPLES));
      start = op.cameraAt(start, 1);
    }
    if (cameras.length < 2) return [];
    const excluded = this._excluded(clip);
    const views = cameras.map((camera) => ({ camera, size: this.stage.viewSizeFor(camera), density: this.stage.devicePixelsPerWorldFor(camera) }));
    // For each slide and camera position: whether a picture of it would stand in there.
    const fits = new Map<Slide, boolean[]>();
    const needs: Array<{ ctx: SlideContext; versions: string; most: number }> = [];
    for (const ctx of presenter.contexts.values()) {
      const slide = ctx.slide;
      const parentFits = slide.parent ? fits.get(slide.parent) : undefined;
      const versions = slide.hidden || !flat(ctx) ? null : this._versions(ctx, stop, excluded);
      const bounds = ctx.transform.boundsOfCanvas(ctx.width * 2, ctx.height * 2);
      const longest = Math.max(ctx.width, ctx.height);
      let most = 0;
      const mine = views.map(({ camera, size, density: perWorld }, i) => {
        if (versions === null) return false;
        const inView = bounds.max[0] >= camera.center[0] - size.width / 2 && bounds.min[0] <= camera.center[0] + size.width / 2
          && bounds.max[1] >= camera.center[1] - size.height / 2 && bounds.min[1] <= camera.center[1] + size.height / 2;
        if (!inView) return false;
        const d = perWorld * ctx.transform.scale;
        // Larger than the largest picture there: the slide draws itself.
        if (d * longest > MAX_PICTURE_PIXELS) return false;
        // Its parent's picture draws it there already.
        if (parentFits?.[i]) return true;
        most = Math.max(most, d);
        return true;
      });
      fits.set(slide, mine);
      if (versions !== null && most > 0) needs.push({ ctx, versions, most });
    }
    return needs;
  }
}
