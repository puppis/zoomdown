/**
 * The rendering surface: an engine Scene whose camera fits the
 * presentation viewport into the available stage, revealing the surrounding
 * canvas when the browser has extra room.
 */
import * as THREE from 'three';
import { Scene } from 'manim-web';
import { TextBatcher } from './textbatch';
import type { Presenter } from '../runtime';
import type { Vec3 } from '../geometry';
import { TEXT_LINES, textBasePxPerWorld, type StyledLine } from '../markup/text';
import { PAGE_IMAGES, pagePixels, type DensityImage, type PictureStack } from '../density';
import { DISPLAY_SLIDE_KEY } from '../patches';
import type { Slide } from '../slides';
import type { CameraState } from '../runtime';
import type { SlidePictures } from './pictures';

export interface StageOptions {
  background: string;
  /** Width over height of the presentation viewport. */
  viewportAspect: number;
  /** Multisampled edges (default on). */
  antialias?: boolean;
  /** Device pixels per CSS pixel of the canvas (default: the screen's, up to 2). */
  pixelRatio?: number;
  /** Half the pixels in each direction while the camera moves (default off). */
  fewerPixelsMoving?: boolean;
}

/** The WebGL stage the player draws on: the renderer, the camera's viewport and the display layers. */
/** What to tell the viewer when the stage cannot be made: for WebGL refused, why and what to do. */
export function drawingError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (!/webgl/i.test(message)) return message;
  // Two causes in Chrome and Chromium: graphics acceleration turned off, or WebGL refused for the
  // graphics driver, as on a Linux computer that draws in software (Mesa's llvmpipe).
  return `This browser cannot draw the deck: it does not let ZoomDown use WebGL (${message.replace(/\.$/, '')}). `
    + 'In Chrome and Chromium, the page chrome://gpu says why. If graphics acceleration is off, turn on "Use graphics acceleration when available" in Settings, System, and restart the browser. '
    + 'If WebGL is off for this graphics card or driver, as on a Linux computer without a graphics driver, set "Override software rendering list" to Enabled in chrome://flags and relaunch. '
    + 'Another browser, or the ZoomDown app, may draw it where this one does not.';
}

export class Stage {
  readonly scene: Scene;
  readonly container: HTMLElement;
  readonly viewportAspect: number;
  presenter: Presenter | null = null;
  /** Callbacks run after every render, e.g. DOM layers that follow the camera. */
  readonly afterRender: Array<() => void> = [];
  /** Callbacks run after the canvas changed size. */
  readonly afterResize: Array<() => void> = [];
  private _observer: ResizeObserver | null = null;
  private _width: number;
  private _height: number;
  /** The canvas's own device pixels per CSS pixel, the count it draws with whenever the camera is still. */
  private readonly _pixelRatio: number;
  /** Half the pixels in each direction while the camera moves; set from the settings, applies at once. */
  fewerPixelsMoving: boolean;
  /** Between the start of a motion (`unrestText`) and the next rest (`refreshText`). */
  private _moving = false;
  /** The camera of the last render, to tell a frame of a moving camera from a still one. */
  private _lastCamera: [number, number, number] | null = null;
  /** Captures under way (a video made in this page): every frame is drawn as at rest, at the full count. */
  private _captures = 0;
  /** The color behind the slides, which a letterbox draws in. */
  private readonly _background: string;

  constructor(container: HTMLElement, options: StageOptions) {
    this.container = container;
    this.viewportAspect = options.viewportAspect;
    this._width = Math.max(2, Math.round(container.clientWidth || 800));
    this._height = Math.max(2, Math.round(container.clientHeight || 450));
    this._pixelRatio = options.pixelRatio ?? (typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    this.fewerPixelsMoving = options.fewerPixelsMoving ?? false;
    this._background = options.background;
    this.scene = new Scene(container, {
      width: this._width,
      height: this._height,
      backgroundColor: options.background,
      autoRender: false,
      autoResize: false,
      frustumCulling: false,
      pauseRenderingWhenHidden: false,
      antialias: options.antialias ?? true,
      pixelRatio: this._pixelRatio,
      // Captures (printing, the video export) read the canvas right after a render, in the same
      // task, so the buffer need not survive compositing: keeping it costs a copy every frame.
      preserveDrawingBuffer: false,
    });
    this.textBatcher = new TextBatcher(this.scene.threeScene);
    const canvas = this.scene.getCanvas();
    canvas.style.display = 'block';
    // A lost WebGL context (a driver reset, a graphics card switched, a browser restarting its GPU
    // process) comes back empty. three.js uploads the meshes and canvas textures again, but what
    // was drawn into textures (the slides' pictures, the text batches) is gone: draw it all again.
    // The clear color goes with the context: keep it, to set it again.
    const renderer = this.scene.renderer.getThreeRenderer();
    const clearColor = new THREE.Color();
    let clearAlpha = 1;
    canvas.addEventListener('webglcontextlost', () => {
      renderer.getClearColor(clearColor);
      clearAlpha = renderer.getClearAlpha();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      renderer.setClearColor(clearColor, clearAlpha);
      this._contextRestored();
    });
    if (typeof ResizeObserver !== 'undefined') {
      this._observer = new ResizeObserver(() => this.fit());
      this._observer.observe(container);
    }
  }

  /** Draw everything again after the WebGL context came back: nothing drawn into a texture survived it. */
  private _contextRestored(): void {
    this.pictures?.clear();
    this.textBatcher.clear();
    this.render();
    this.refreshText();
  }

  /** Draws runs of text lines with one call each; rebuilt whenever the text has settled. */
  readonly textBatcher: TextBatcher;

  /** The pictures slides may be drawn from (set by the player), or null: every slide draws itself. */
  pictures: SlidePictures | null = null;

  /** Whether the camera rests: from the end of a motion (`refreshText`) to the start of the next (`unrestText`). */
  get resting(): boolean {
    return !this._moving;
  }

  attach(presenter: Presenter): void {
    this.presenter = presenter;
    this.scene.threeScene.add(presenter.root3D);
  }

  get width(): number {
    return this._width;
  }

  get height(): number {
    return this._height;
  }

  /** Match the canvas to the container size. */
  fit(): void {
    if (this._printing) return;
    const width = Math.max(2, Math.round(this.container.clientWidth));
    const height = Math.max(2, Math.round(this.container.clientHeight));
    if (width === this._width && height === this._height) return;
    this._resize(width, height);
  }

  /** Give the canvas another size in CSS pixels (the engine applies the device pixel ratio) and redraw. */
  private _resize(width: number, height: number): void {
    this._width = width;
    this._height = height;
    this.scene.resize(width, height);
    if (this.presenter) for (const ctx of this.presenter.contexts.values()) ctx.display.invalidateStrokes();
    this.render();
    for (const callback of this.afterResize) callback();
  }

  private _printing = false;

  /**
   * Run `body` with the canvas sized to `width × height` device pixels and the proportions of
   * the presentation viewport, so that the viewport fills it; `capture` renders the current
   * state with its text drawn at that density and returns a copy of the picture. The screen
   * size and its text come back afterwards.
   */
  async atPrintSize(width: number, height: number, body: (capture: () => HTMLCanvasElement) => Promise<void>): Promise<void> {
    this._setPixelRatio(this._pixelRatio);
    const canvas = this.scene.getCanvas();
    const ratio = canvas.width && this._width ? canvas.width / this._width : 1;
    const saved = { width: this._width, height: this._height };
    this._printing = true;
    const presenter = this.presenter;
    const guides = presenter?.guides ?? true;
    if (presenter) presenter.guides = false;
    this._resize(Math.max(2, Math.round(width / ratio)), Math.max(2, Math.round(height / ratio)));
    const capture = (): HTMLCanvasElement => {
      this.refreshText(Infinity);
      this.render();
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      const context = copy.getContext('2d');
      if (!context) throw new Error('No drawing context');
      context.drawImage(canvas, 0, 0);
      return copy;
    };
    try {
      await body(capture);
    } finally {
      this._printing = false;
      if (presenter) presenter.guides = guides;
      this._resize(saved.width, saved.height);
      this.fit();
      this.refreshText();
    }
  }

  /** The camera view (world units) that contains the presentation viewport. */
  private _view(): { width: number; height: number } {
    const camera = this.presenter?.camera ?? { center: [0, 0, 0] as Vec3, width: 16 };
    const stageAspect = this._width / this._height;
    const viewportHeight = camera.width / this.viewportAspect;
    if (stageAspect >= this.viewportAspect) {
      return { width: viewportHeight * stageAspect, height: viewportHeight };
    }
    return { width: camera.width, height: camera.width / stageAspect };
  }

  /** The view (world units) a camera `camera` would show on this stage. */
  viewSizeFor(camera: CameraState): { width: number; height: number } {
    const stageAspect = this._width / this._height;
    const viewportHeight = camera.width / this.viewportAspect;
    if (stageAspect >= this.viewportAspect) return { width: viewportHeight * stageAspect, height: viewportHeight };
    return { width: camera.width, height: camera.width / stageAspect };
  }

  /** The canvas's drawing area in device pixels, as the renderer draws to it. */
  private _deviceViewport(): { width: number; height: number } {
    const viewport = this.scene.renderer.getThreeRenderer().getCurrentViewport(new THREE.Vector4());
    return { width: viewport.z, height: viewport.w };
  }

  /** The canvas's drawing area in device pixels. */
  deviceSize(): { width: number; height: number } {
    return this._deviceViewport();
  }

  /** Device pixels per world unit with the camera as it is. */
  devicePixelsPerWorld(): number {
    return this._deviceViewport().width / this._view().width;
  }

  /** Device pixels per world unit with the camera at `camera`, the canvas as it is. */
  devicePixelsPerWorldFor(camera: CameraState): number {
    return this._deviceViewport().width / this.viewSizeFor(camera).width;
  }

  /** The view on the canvas, camera and pixels: two renders with the same key put every world point on the same pixel. */
  viewKey(): string {
    const camera = this.presenter?.camera ?? { center: [0, 0, 0], width: 16 };
    const device = this._deviceViewport();
    return `${camera.center[0]},${camera.center[1]},${camera.width}|${device.width}x${device.height}|${this._width}x${this._height}`;
  }

  /** Between world units and device pixels of the canvas, x from the left and y from the bottom (as drawing counts them). */
  deviceMapping(): { pxPerWorld: number; x(world: number): number; y(world: number): number; worldX(px: number): number; worldY(px: number): number } {
    const view = this._view();
    const device = this._deviceViewport();
    const center = this.presenter?.camera.center ?? [0, 0, 0];
    const left = center[0] - view.width / 2;
    const bottom = center[1] - view.height / 2;
    const perX = device.width / view.width;
    const perY = device.height / view.height;
    return {
      pxPerWorld: perX,
      x: (world) => (world - left) * perX,
      y: (world) => (world - bottom) * perY,
      worldX: (px) => left + px / perX,
      worldY: (px) => bottom + px / perY,
    };
  }

  /** Map a world point to canvas pixels (origin at the top-left corner of the stage). */
  worldToPixel(x: number, y: number): { x: number; y: number } {
    const view = this._view();
    const center = this.presenter?.camera.center ?? ([0, 0, 0] as Vec3);
    return {
      x: ((x - center[0]) / view.width + 0.5) * this._width,
      y: (0.5 - (y - center[1]) / view.height) * this._height,
    };
  }

  /** Map canvas pixels (origin at the top-left corner of the stage) to a world point. */
  pixelToWorld(x: number, y: number): { x: number; y: number } {
    const view = this._view();
    const center = this.presenter?.camera.center ?? ([0, 0, 0] as Vec3);
    return { x: center[0] + (x / this._width - 0.5) * view.width, y: center[1] + (0.5 - y / this._height) * view.height };
  }

  /** Pixel rectangle of the central presentation viewport inside the canvas. */
  viewportRect(): { left: number; top: number; width: number; height: number } {
    const view = this._view();
    const camera = this.presenter?.camera ?? { center: [0, 0, 0] as Vec3, width: 16 };
    const scale = this._width / view.width;
    const width = camera.width * scale;
    const height = (camera.width / this.viewportAspect) * scale;
    return { left: (this._width - width) / 2, top: (this._height - height) / 2, width, height };
  }

  private readonly _resting = new Set<StyledLine>();
  /** The frame scheduled to go on with a sharpening pass that ran out of its time budget. */
  private _refreshFrame: number | null = null;

  /**
   * The camera is about to move: visible lines go back to mipmapped, unaligned sampling. Nothing
   * is drawn here: the motion that follows draws its first frame in the same task.
   */
  unrestText(): void {
    this._moving = true;
    this._cancelRefresh();
    this.pictures?.pause();
    this.textBatcher.setMotion(true);
    if (this._resting.size === 0) return;
    for (const line of this._resting) line.unrest();
    this._resting.clear();
  }

  private _cancelRefresh(): void {
    if (this._refreshFrame === null) return;
    cancelAnimationFrame(this._refreshFrame);
    this._refreshFrame = null;
  }

  /**
   * Redraw the text lines in view at the screen's own pixel density, so that prose is sharp
   * wherever the camera has come to rest, and send the lines out of view back to the base
   * density. The result is the same whatever the budget: a pass spends at most `budgetMs`
   * rasterizing, the largest lines on screen first, and goes on next frame, so a stop that
   * shows a great deal of text (the front page of a deck, say) appears at once, as the camera
   * left it, and sharpens within a few frames. The stage is drawn once, when the last pass is
   * done: drawing after every pass would show the text half sharpened, at the price of a whole
   * frame each time, which on such a stop is most of the work. `Infinity` does it all at once,
   * for a capture.
   */
  refreshText(budgetMs = 6): void {
    this._cancelRefresh();
    const presenter = this.presenter;
    if (!presenter) return;
    this._moving = false;
    this.pictures?.pause();
    // Back to the full count of pixels, drawn at once: a canvas given another size is blank until drawn.
    if (this._setPixelRatio(this._pixelRatio)) this.render();
    // The slides drawn from pictures at rest: their lines need no sharpening.
    this.pictures?.chooseNow();
    const view = this._view();
    const center = presenter.camera.center;
    // The canvas's own ratio: the screen's, or the one the settings force.
    const canvas = this.container.querySelector('canvas');
    const deviceRatio = canvas && this._width ? canvas.width / this._width : (typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    const pxPerWorld = (this._width * deviceRatio) / view.width;
    this._refreshPages(view, center, pxPerWorld);
    if (!TEXT_LINES.size) {
      this.pictures?.rest();
      return;
    }
    const toDevicePixel = (x: number, y: number) => {
      const pixel = this.worldToPixel(x, y);
      return { x: pixel.x * deviceRatio, y: pixel.y * deviceRatio };
    };
    const marginX = view.width * 0.25;
    const marginY = view.height * 0.25;
    const root = this.scene.threeScene;
    // What each line needs, the lines in view first and the largest of them before the rest.
    const jobs: Array<{ line: StyledLine; outside: boolean; density: number; size: number }> = [];
    for (const line of TEXT_LINES) {
      const object = line.getThreeObject();
      let ancestor = object.parent;
      // A line of a slide drawn from a picture is not drawn: it goes back to the base density, as one out of view.
      let pictured = false;
      while (ancestor && ancestor !== root) {
        const slide = ancestor.userData[DISPLAY_SLIDE_KEY] as Slide | undefined;
        const display = slide ? presenter.contexts.get(slide)?.display : undefined;
        if (display && (display.picture || display.covered)) pictured = true;
        ancestor = ancestor.parent;
      }
      if (ancestor !== root) continue;
      const m = object.matrixWorld.elements;
      const scale = Math.hypot(m[0], m[1], m[2]);
      const x = m[12];
      const y = m[13];
      const halfWidth = (line.getWidth() * scale) / 2;
      const halfHeight = (line.getHeight() * scale) / 2;
      const outside = pictured || x + halfWidth < center[0] - view.width / 2 - marginX || x - halfWidth > center[0] + view.width / 2 + marginX
        || y + halfHeight < center[1] - view.height / 2 - marginY || y - halfHeight > center[1] + view.height / 2 + marginY;
      // Lines out of view go back to the base density, so zooming around never accumulates large canvases.
      jobs.push({ line, outside, density: outside ? textBasePxPerWorld() : pxPerWorld * scale, size: outside ? -1 : halfWidth * halfHeight });
    }
    jobs.sort((a, b) => b.size - a.size);
    const started = performance.now();
    let left = 0;
    const redrawn: StyledLine[] = [];
    for (const job of jobs) {
      if (performance.now() - started > budgetMs) {
        left += 1;
        continue;
      }
      const changed = job.line.rasterizeAt(job.density);
      if (job.outside) {
        if (this._resting.delete(job.line)) job.line.unrest();
        continue;
      }
      // At rest, the texels of a visible line sit on the screen's pixels, sampled without mipmaps.
      job.line.restOnScreen(toDevicePixel);
      this._resting.add(job.line);
      if (changed) redrawn.push(job.line);
    }
    if (left) {
      // The browser may only record a canvas's drawing and rasterize it when the canvas is first
      // used; sending this pass's rasters of the lines in view to the GPU now spreads that work
      // over the passes rather than leaving all of it to the last one. Lines out of view are
      // left alone: they may not be drawn at all before they are redrawn again.
      const renderer = this.scene.renderer.getThreeRenderer();
      for (const line of redrawn) {
        const texture = line.lineTexture;
        if (texture) renderer.initTexture(texture);
      }
      this._refreshFrame = requestAnimationFrame(() => {
        this._refreshFrame = null;
        this.refreshText(budgetMs);
      });
      return;
    }
    // Settled: the lines in view are drawn in batches from now on, until the camera moves again.
    this.textBatcher.rebuild(presenter);
    this.render();
    // The text is sharp: pictures of what is on screen can be drawn in the background.
    this.pictures?.rest();
  }

  /**
   * Ask the pages of a PDF on this stage for pictures at the screen's density while they are
   * in view, the nearest first, and for the small base picture once they are out of view. The
   * pages draw in the background and the stage redraws as each arrives.
   *
   * The pages of a document placed in a slide stand one over another (a `PictureStack`): only the
   * top one shown is seen, and it is asked for as any page; the one under it and the next two not
   * shown yet, which the click back and the next clicks show at the same place, are drawn ahead
   * while it is in view. The others draw nothing and give their pictures back, so a document of
   * hundreds of pages costs its few pages in sight, and the documents of a slide appear together.
   */
  private _refreshPages(view: { width: number; height: number }, center: Vec3, pxPerWorld: number): void {
    if (!PAGE_IMAGES.size) return;
    const root = this.scene.threeScene;
    const marginX = view.width * 0.25;
    const marginY = view.height * 0.25;
    interface Seen { page: DensityImage; shown: boolean; outside: boolean; distance: number; pixels: number; box: [number, number, number, number] }
    const stacks = new Map<PictureStack, Seen[]>();
    const ask = (seen: Seen) => {
      if (seen.outside) seen.page.request(seen.page.basePixels, 1 + seen.distance, false);
      else seen.page.request(seen.pixels, 0, true);
    };
    for (const page of PAGE_IMAGES) {
      const object = page.getThreeObject();
      let shown = object.visible;
      let ancestor = object.parent;
      while (ancestor && ancestor !== root) {
        if (!ancestor.visible) shown = false;
        ancestor = ancestor.parent;
      }
      if (ancestor !== root) continue;
      const m = object.matrixWorld.elements;
      const scale = Math.hypot(m[0], m[1], m[2]);
      const x = m[12];
      const y = m[13];
      const halfWidth = (page.getWidth() * scale) / 2;
      const halfHeight = (page.getHeight() * scale) / 2;
      const outside = x + halfWidth < center[0] - view.width / 2 - marginX || x - halfWidth > center[0] + view.width / 2 + marginX
        || y + halfHeight < center[1] - view.height / 2 - marginY || y - halfHeight > center[1] + view.height / 2 + marginY;
      const distance = Math.hypot(x - center[0], y - center[1]);
      const seen: Seen = { page, shown, outside, distance, pixels: pagePixels(2 * Math.max(halfWidth, halfHeight), pxPerWorld, page.basePixels), box: [x - halfWidth, y - halfHeight, x + halfWidth, y + halfHeight] };
      if (!page.stack) {
        ask(seen);
        continue;
      }
      let members = stacks.get(page.stack);
      if (!members) stacks.set(page.stack, (members = []));
      members.push(seen);
    }
    const covers = (above: Seen['box'], below: Seen['box']) => above[0] <= below[0] + 1e-6 && above[1] <= below[1] + 1e-6 && above[2] >= below[2] - 1e-6 && above[3] >= below[3] - 1e-6;
    for (const members of stacks.values()) {
      members.sort((a, b) => a.page.stackIndex - b.page.stackIndex);
      // The top page shown, or the first while none is: what the document shows next.
      let top = -1;
      for (let i = members.length - 1; i >= 0 && top < 0; i--) if (members[i].shown) top = i;
      const front = top < 0 ? 0 : top;
      const inSight = !members[front].outside;
      // A first page not shown yet (a document without a preview) is drawn ahead while in sight.
      if (top >= 0) ask(members[front]);
      else if (inSight) members[front].page.request(members[front].pixels, 0.5, false, true);
      else members[front].page.release();
      // The pages shown under the top one are seen where no page above covers them.
      const above: Array<Seen['box']> = [members[front].box];
      for (let i = front - 1; i >= 0; i--) {
        const seen = members[i];
        if (!seen.shown) {
          seen.page.release();
          continue;
        }
        const covered = above.some((box) => covers(box, seen.box));
        if (i === front - 1 && inSight) seen.page.request(seen.pixels, 0.5, false, true);
        else if (covered) seen.page.release();
        else ask(seen);
        if (!covered) above.push(seen.box);
      }
      for (let i = front + 1; i < members.length; i++) {
        const seen = members[i];
        if (i <= front + 2 && inSight) seen.page.request(seen.pixels, 0.5, false, true);
        else seen.page.release();
      }
    }
  }

  /** How many times the stage was drawn; a capture that finds the count unchanged knows the picture is the same. */
  renders = 0;

  /**
   * Begin a capture: until `endCapture`, every frame is drawn at the full count of pixels, as at
   * rest, whatever the settings say about motion. Printing and the videos made off the clock
   * draw at a size of their own (`atPrintSize`) and need not call it.
   */
  beginCapture(): void {
    this._captures += 1;
  }

  endCapture(): void {
    this._captures = Math.max(0, this._captures - 1);
  }

  /** Whether a capture is under way: printing, or a video being made from the canvas. */
  get capturing(): boolean {
    return this._printing || this._captures > 0;
  }

  /** Apply the rendering settings that take effect at once. */
  applyRendering(rendering: { fewerPixelsMoving: boolean; slidePictures: boolean }): void {
    this.fewerPixelsMoving = rendering.fewerPixelsMoving;
    let redraw = !this.fewerPixelsMoving && this._setPixelRatio(this._pixelRatio);
    if (this.pictures && this.pictures.enabled !== rendering.slidePictures) {
      this.pictures.enabled = rendering.slidePictures;
      redraw = true;
    }
    if (redraw) this.refreshText();
  }

  /** Give the canvas another count of device pixels per CSS pixel; true when it changed (the canvas is then blank until drawn). */
  private _setPixelRatio(ratio: number): boolean {
    const renderer = this.scene.renderer.getThreeRenderer();
    if (renderer.getPixelRatio() === ratio) return false;
    renderer.setPixelRatio(ratio);
    return true;
  }

  /** Draw the current presenter state. */
  render(): void {
    const presenter = this.presenter;
    if (!presenter) return;
    this.renders += 1;
    const view = this._view();
    const camera = presenter.camera;
    // While the camera moves, and the settings ask for it, half the pixels in each direction; a
    // frame of a still camera (an animation inside the slide shown) has them all.
    const last = this._lastCamera;
    const moved = last !== null && (last[0] !== camera.center[0] || last[1] !== camera.center[1] || last[2] !== camera.width);
    this._lastCamera = [camera.center[0], camera.center[1], camera.width];
    const fewer = this.fewerPixelsMoving && this._moving && moved && !this.capturing;
    this._setPixelRatio(fewer ? this._pixelRatio / 2 : this._pixelRatio);
    this.pictures?.beginFrame();
    const threeCamera = this.scene.camera;
    threeCamera.frameWidth = view.width;
    threeCamera.frameHeight = view.height;
    threeCamera.moveTo([camera.center[0], camera.center[1], threeCamera.position.z]);
    const bounds = {
      min: [camera.center[0] - view.width / 2, camera.center[1] - view.height / 2, 0] as Vec3,
      max: [camera.center[0] + view.width / 2, camera.center[1] + view.height / 2, 0] as Vec3,
    };
    presenter.prepareRender(this._width, this._height, bounds, view.width);
    this._drawLetterbox(presenter);
    this.textBatcher.sync();
    this.scene.render();
    this.textBatcher.release();
    for (const callback of this.afterRender) callback();
  }

  /** The band a letterbox draws around the slide the camera rests on, made when first needed. */
  private _letterbox: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;

  /**
   * Cover what lies around the frame of the slide the camera rests on, when it asks for a
   * letterbox: a band of the color behind the slides, from its frame far past the screen's edges,
   * over everything drawn (outside the slides' own groups, so that no picture of a slide holds it).
   */
  private _drawLetterbox(presenter: Presenter): void {
    const frame = presenter.letterbox();
    if (!frame) {
      if (this._letterbox) this._letterbox.visible = false;
      return;
    }
    if (!this._letterbox) {
      const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(this._background), transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
      // Four sides, each a quad from an edge of the frame out to the far edge.
      const index: number[] = [];
      for (let k = 0; k < 4; k += 1) {
        const [a, b] = [k, (k + 1) % 4];
        index.push(a, b, b + 4, a, b + 4, a + 4);
      }
      geometry.setIndex(index);
      this._letterbox = new THREE.Mesh(geometry, material);
      this._letterbox.frustumCulled = false;
      // Three.js orders what it draws by the group it is in first: a group of its own, drawn last.
      const holder = new THREE.Group();
      holder.renderOrder = Number.MAX_SAFE_INTEGER;
      holder.add(this._letterbox);
      this.scene.threeScene.add(holder);
    }
    const mesh = this._letterbox;
    const [p0, p1, p2, p3] = frame.corners;
    const center = [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2];
    // The far edge, the frame grown about its center past any screen around it.
    const far = (p: Vec3) => [center[0] + (p[0] - center[0]) * 200, center[1] + (p[1] - center[1]) * 200];
    const position = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    [p0, p1, p2, p3].forEach((p, k) => {
      position.setXYZ(k, p[0], p[1], 0);
      const [x, y] = far(p);
      position.setXYZ(k + 4, x, y, 0);
    });
    position.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
    mesh.material.opacity = frame.opacity;
    mesh.visible = true;
  }

  dispose(): void {
    this.pictures?.dispose();
    this._observer?.disconnect();
    this.textBatcher.clear();
    this.textBatcher.release();
    this.scene.dispose();
  }
}
