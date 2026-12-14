/**
 * Local scene membership and the Three.js display group of one slide.
 *
 * Logical mobjects keep the engine's own world coordinates as the slide's
 * local coordinates. The display group carries the slide's similarity
 * transform, visibility and opacity multipliers, so content never has to be
 * copied or retargeted. Backgrounds (grids, focus-only decorations) render
 * before content and overlays (design borders) after it; both stay outside
 * local membership, so `clear()` preserves authoring guides.
 */
import * as THREE from 'three';
import {
  Mobject,
  VMobject,
  restructureListToExcludeCertainFamilyMembers,
} from 'manim-web';
import { Transform } from './geometry';
import { DISPLAY_GROUP_FLAG } from './patches';
import type { SlideGuides } from './guides';

/** Scene membership protocol used by engine animation setup and cleanup. */
/** The stroke scale (a display's `_strokeVersion`) each top-level object last took. */
const STROKE_VERSIONS = new WeakMap<object, number>();

export class LocalScene {
  mobjects: Mobject[] = [];

  /** Every local top-level mobject and descendant. */
  getMobjectFamilyMembers(): Mobject[] {
    const result: Mobject[] = [];
    for (const mob of this.mobjects) result.push(...mob.getFamily());
    return result;
  }

  /** Add mobjects using the engine's family-membership semantics. */
  add(...mobjects: Mobject[]): this {
    for (const mob of mobjects) {
      if (!(mob instanceof Mobject)) throw new TypeError('Only engine Mobjects can be added to a slide');
    }
    const families = mobjects.flatMap((mob) => mob.getFamily());
    this.mobjects = restructureListToExcludeCertainFamilyMembers(this.mobjects, families);
    for (const mob of mobjects) if (!this.mobjects.includes(mob)) this.mobjects.push(mob);
    return this;
  }

  /** Remove mobjects and their descendants from local membership. */
  remove(...mobjects: Mobject[]): this {
    this.mobjects = restructureListToExcludeCertainFamilyMembers(this.mobjects, mobjects);
    return this;
  }

  clear(): this {
    this.mobjects = [];
    return this;
  }

  /** Preserve draw order for replacement transforms, including grouped children. */
  replace(oldMobject: Mobject, newMobject: Mobject): this {
    const index = this.mobjects.indexOf(oldMobject);
    if (index >= 0) {
      this.mobjects[index] = newMobject;
      return this;
    }
    for (const mob of this.getMobjectFamilyMembers()) {
      const childIndex = mob.children.indexOf(oldMobject);
      if (childIndex >= 0) {
        mob.remove(oldMobject);
        mob.add(newMobject);
        return this;
      }
    }
    throw new Error('Cannot replace an object absent from the local scene');
  }

  /** Advance updaters for the locally active mobjects by `dt` seconds. */
  updateMobjects(dt: number): void {
    for (const mob of this.mobjects) mob.update(dt);
  }
}

/**
 * A slide is flat: nothing tests depth, and everything is drawn in one pass, the transparent one,
 * in draw order. Three.js draws opaque materials before transparent ones whatever their order, and
 * the engine marks a stroke at full opacity opaque but a fill transparent, so a fill would cover
 * every stroke, even one that follows it. Blending a fully opaque color changes nothing.
 */
function applyFlatDepth(object: THREE.Object3D): void {
  const meshLike = object as THREE.Object3D & { material?: THREE.Material | THREE.Material[] };
  if (!meshLike.material) return;
  const materials = Array.isArray(meshLike.material) ? meshLike.material : [meshLike.material];
  for (const material of materials) {
    if (material.depthTest || material.depthWrite) {
      material.depthTest = false;
      material.depthWrite = false;
    }
    if (!material.transparent) material.transparent = true;
  }
}

function scaleOpacity(object: THREE.Object3D, factor: number): void {
  object.traverse((node) => {
    const meshLike = node as THREE.Object3D & { material?: THREE.Material | THREE.Material[] };
    if (!meshLike.material) return;
    const materials = Array.isArray(meshLike.material) ? meshLike.material : [meshLike.material];
    for (const material of materials) {
      material.opacity *= factor;
      material.transparent = true;
    }
  });
}

function markFamilyDirty(mob: Mobject): void {
  for (const member of mob.getFamily()) member._dirty = true;
}

/**
 * Members shown before their slide is first visited (`step=-1`): they sit in a group of the
 * display that the content opacity never scales, so a child's caption shows in the parent's
 * view while the rest of the child waits for the entry fade.
 */
const EARLY_MEMBERS = new WeakSet<Mobject>();

/**
 * Where a member stands in its slide's source: members draw in that order, whenever each one
 * entered the slide, so an element revealed at a later click still lies under what follows it in
 * the source. Members without a rank (an effect's flash, a code-authored slide's objects) keep
 * the order they entered in, after the ranked ones.
 */
const SOURCE_RANKS = new WeakMap<Mobject, number>();

export function setSourceRank(mob: Mobject, rank: number): void {
  SOURCE_RANKS.set(mob, rank);
}

/** A member's place in its slide's source, if it has one. */
export function sourceRank(mob: Mobject): number | undefined {
  return SOURCE_RANKS.get(mob);
}

/** `members` in source order, a stable sort that leaves members without a rank last, in their order. */
export function inSourceOrder(members: Mobject[]): Mobject[] {
  if (!members.some((mob) => SOURCE_RANKS.has(mob))) return members;
  return members
    .map((mob, index) => ({ mob, index, rank: SOURCE_RANKS.get(mob) ?? Infinity }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ mob }) => mob);
}

export function markEarly(mob: Mobject): void {
  EARLY_MEMBERS.add(mob);
}

export function isEarly(mob: Mobject): boolean {
  return EARLY_MEMBERS.has(mob);
}

export interface DisplayOptions {
  contentOpacity: number;
  /** The early members' opacity (default 1): zero until the parent's stop before the visit reveals them. */
  earlyOpacity?: number;
  gridOpacity: number;
  backgrounds?: Mobject[];
  overlays?: Mobject[];
  /** The frame and dots of a slide drawn for its design; absent otherwise. */
  guides?: SlideGuides | null;
}

/**
 * A picture that stands for a slide and every slide inside it: a texture of the rectangle `rect`
 * of the slide, in the slide's own units, drawn as they all would be. Its colors are premultiplied
 * by its alpha, as a drawing on a transparent target leaves them.
 */
export interface DisplayPicture {
  texture: THREE.Texture;
  rect: { left: number; bottom: number; right: number; top: number };
}

/**
 * The bias of the mipmap level a picture is sampled at: the next coarser level, blended in by
 * trilinear filtering as soon as a picture is a little finer than the screen, thins fine strokes;
 * the bias keeps a picture up to about 1.4 times finer on its finest level.
 */
export const PICTURE_LOD_BIAS = -0.5;

/** The unit square every picture is drawn on, scaled to its rectangle. */
const PICTURE_GEOMETRY = new THREE.PlaneGeometry(1, 1);

/** A picture's texels as they are, composed over what lies beneath (their colors are premultiplied). */
function pictureMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: null } },
    vertexShader: 'varying vec2 vUv;\nvoid main() {\n  vUv = uv;\n  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n}',
    fragmentShader: `uniform sampler2D map;\nvarying vec2 vUv;\nvoid main() {\n  gl_FragColor = texture2D(map, vUv, ${PICTURE_LOD_BIAS.toFixed(2)});\n}`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
}

/** One persistent Three.js group per slide, synchronized from local membership. */
export class Display {
  readonly local: LocalScene;
  readonly group = new THREE.Group();
  readonly gridGroup = new THREE.Group();
  readonly contentGroup = new THREE.Group();
  /** The members shown before the first visit, outside the entry fade. */
  readonly earlyGroup = new THREE.Group();
  readonly overlayGroup = new THREE.Group();
  contentOpacity: number;
  /** The opacity of the members shown before the first visit, faded in by the stop that precedes it. */
  earlyOpacity: number;
  gridOpacity: number;
  backgrounds: Mobject[];
  overlays: Mobject[];
  /** The frame and dots of a slide drawn for its design, if any. */
  guides: SlideGuides | null = null;
  transform = new Transform();
  /** True until the next render assigns draw order to new Three.js objects. */
  orderDirty = true;
  private _attached = { grid: [] as Mobject[], content: [] as Mobject[], early: [] as Mobject[], overlay: [] as Mobject[] };
  private _strokeContext: { width: number; height: number; slide: number } | null = null;
  /** Bumped whenever the strokes are scaled anew; each object remembers the scale it took (`STROKE_VERSIONS`). */
  private _strokeVersion = 0;
  private _needsOpacityReset = false;
  private _baseVisible = true;
  private _culled = false;
  /** How much of the slide shows through the tiles that hold it: 0 while one of them is hidden. */
  private _tileOpacity = 1;
  /** Which of the grid, content and early groups have something to draw, as the last `sync` found. */
  private _layers = { grid: false, content: false, early: false };
  /** The picture drawn instead of everything the display and those inside it draw, or null. */
  private _picture: DisplayPicture | null = null;
  /** Drawn by the picture of a slide that holds it: nothing of it is drawn. */
  private _covered = false;
  private _pictureMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;
  /** The draw order of the picture: the first of the members', after the guides' dots. */
  private _pictureOrder = 0;

  constructor(local: LocalScene, options: DisplayOptions) {
    this.local = local;
    for (const [name, value] of [['contentOpacity', options.contentOpacity], ['gridOpacity', options.gridOpacity]] as const) {
      if (!Number.isFinite(value) || value < 0 || value > 1) throw new Error(`${name} must be between zero and one`);
    }
    this.contentOpacity = options.contentOpacity;
    this.earlyOpacity = options.earlyOpacity ?? 1;
    this.gridOpacity = options.gridOpacity;
    this.backgrounds = [...(options.backgrounds ?? [])];
    this.overlays = [...(options.overlays ?? [])];
    this.group.userData[DISPLAY_GROUP_FLAG] = true;
    this.group.matrixAutoUpdate = false;
    this.group.add(this.gridGroup, this.contentGroup, this.earlyGroup, this.overlayGroup);
    this.setGuides(options.guides ?? null);
  }

  /** Draw these guides instead of those the slide has, or none. */
  setGuides(guides: SlideGuides | null): void {
    const old = this.guides;
    if (old) {
      this.overlays = this.overlays.filter((mob) => mob !== old.frame);
      if (old.dots) this.group.remove(old.dots);
      old.dispose();
    }
    this.guides = guides;
    if (!guides) return;
    this.overlays.push(guides.frame);
    if (guides.dots) this.group.add(guides.dots);
    this.orderDirty = true;
  }

  /** The members that fade in with the slide, and those shown before its first visit. */
  private _split(): { content: Mobject[]; early: Mobject[] } {
    const content: Mobject[] = [];
    const early: Mobject[] = [];
    for (const mob of inSourceOrder(this.local.mobjects)) (isEarly(mob) ? early : content).push(mob);
    return { content, early };
  }

  /** Point the display at a transform and reconcile Three.js children with membership. */
  sync(transform: Transform): void {
    if (!transform.equals(this.transform)) {
      this.transform = transform;
      this.group.matrix.copy(transform.toMatrix4());
      this.group.matrixWorldNeedsUpdate = true;
      this._strokeContext = null;
    }
    const { content, early } = this._split();
    this._reconcile(this.gridGroup, this.backgrounds, 'grid');
    this._reconcile(this.contentGroup, content, 'content');
    this._reconcile(this.earlyGroup, early, 'early');
    this._reconcile(this.overlayGroup, this.overlays, 'overlay');
    this._layers = {
      grid: this.gridOpacity > 0 && this.backgrounds.length > 0,
      content: this.contentOpacity > 0,
      early: early.length > 0 && this.earlyOpacity > 0,
    };
    this._applyLayers();
    this._baseVisible = this._layers.grid || this._layers.content || this._layers.early || this.overlays.length > 0;
    this._updateVisible();
  }

  private _updateVisible(): void {
    this.group.visible = this._baseVisible && !this._culled && !this._covered && this._tileOpacity > 0;
  }

  /** How much of the slide shows through the tiles that hold it (1, all of it; 0, nothing: it is not drawn). */
  get tileOpacity(): number {
    return this._tileOpacity;
  }

  setTileOpacity(opacity: number): void {
    if (opacity === this._tileOpacity) return;
    this._tileOpacity = opacity;
    this._updateVisible();
  }

  /** The picture the display is drawn from, or null when its members draw themselves. */
  get picture(): DisplayPicture | null {
    return this._picture;
  }

  /** Whether the picture of a slide that holds this one draws it. */
  get covered(): boolean {
    return this._covered;
  }

  /**
   * Draw the slide, and every slide inside it, from a picture, or (null) themselves again: its
   * members and overlays give way to the picture, and the displays inside it are covered. While a
   * picture stands in, the members are neither synchronized nor rescaled: the first render that
   * draws them again does it.
   */
  usePicture(picture: DisplayPicture | null): void {
    if (picture === this._picture) return;
    this._picture = picture;
    this._applyLayers();
  }

  /** Leave the display undrawn, or draw it again: a picture of a slide holding it draws it. */
  setCovered(covered: boolean): void {
    if (covered === this._covered) return;
    this._covered = covered;
    this._updateVisible();
  }

  private _applyLayers(): void {
    const drawn = this._picture === null;
    this.gridGroup.visible = drawn && this._layers.grid;
    this.contentGroup.visible = drawn && this._layers.content;
    this.earlyGroup.visible = drawn && this._layers.early;
    this.overlayGroup.visible = drawn;
    const picture = this._picture;
    if (!picture) {
      if (this._pictureMesh) this._pictureMesh.visible = false;
      return;
    }
    if (!this._pictureMesh) {
      this._pictureMesh = new THREE.Mesh(PICTURE_GEOMETRY, pictureMaterial());
      this._pictureMesh.frustumCulled = false;
      this.group.add(this._pictureMesh);
    }
    const mesh = this._pictureMesh;
    const { left, bottom, right, top } = picture.rect;
    mesh.material.uniforms.map.value = picture.texture;
    mesh.position.set((left + right) / 2, (bottom + top) / 2, 0);
    mesh.scale.set(right - left, top - bottom, 1);
    mesh.renderOrder = this._pictureOrder;
    mesh.visible = true;
  }

  /** Whether the display lies outside the camera view, as the last render found. */
  get culled(): boolean {
    return this._culled;
  }

  /** Whether the display has anything to draw, wherever the camera is. */
  get drawsSomething(): boolean {
    return this._baseVisible;
  }

  /** Hide the whole display while it lies outside the camera view. */
  setCulled(culled: boolean): void {
    if (culled === this._culled) return;
    this._culled = culled;
    this._updateVisible();
  }

  private _reconcile(group: THREE.Group, members: Mobject[], key: keyof Display['_attached']): void {
    const previous = this._attached[key];
    const same = previous.length === members.length && previous.every((mob, i) => mob === members[i]);
    if (same) return;
    for (const child of [...group.children]) group.remove(child);
    for (const mob of members) group.add(mob.getThreeObject());
    this._attached[key] = [...members];
    this.orderDirty = true;
  }

  /** All mobjects whose Three.js objects this display shows. */
  members(): Mobject[] {
    return [...this.backgrounds, ...this.local.mobjects, ...this.overlays];
  }

  /**
   * Prepare for one render: sync dirty mobjects, rescale strokes for the
   * camera, apply opacity multipliers and assign draw order.
   */
  prepareRender(rendererWidth: number, rendererHeight: number, cameraWidth: number, nextOrder: () => number): void {
    if (!this.group.visible) return;
    const effectiveFrame = cameraWidth / this.transform.scale;
    const context = this._strokeContext;
    const contextChanged =
      !context || context.width !== rendererWidth || context.height !== rendererHeight ||
      Math.abs(context.slide - effectiveFrame) > 1e-9 * Math.max(1, effectiveFrame);
    if (contextChanged) {
      this._strokeContext = { width: rendererWidth, height: rendererHeight, slide: effectiveFrame };
      this._strokeVersion += 1;
    }
    const version = this._strokeVersion;
    // A tile fading in or out takes the slide's layers with it.
    const tile = this._tileOpacity;
    const opacities = { grid: this.gridOpacity * tile, content: this.contentOpacity * tile, early: this.earlyOpacity * tile };
    const partial = {
      grid: this.gridGroup.visible && opacities.grid < 1,
      content: this.contentGroup.visible && opacities.content < 1,
      early: this.earlyGroup.visible && opacities.early < 1,
    };
    const visit = (members: Mobject[], visible: boolean, forceDirty: boolean) => {
      for (const mob of members) {
        // An object added since the strokes were scaled (a tile put in its final state by a jump,
        // never played) takes the current scale too, not only those present when it changed.
        const unscaled = STROKE_VERSIONS.get(mob) !== version;
        if (contextChanged || forceDirty || unscaled) {
          for (const member of mob.getFamily()) {
            if ((contextChanged || unscaled) && member instanceof VMobject) {
              member._setSceneContext(rendererWidth, rendererHeight, effectiveFrame);
            }
            member._dirty = true;
          }
          STROKE_VERSIONS.set(mob, version);
        }
        if (!visible) continue;
        if (mob._dirty) {
          mob._syncToThree();
          this.orderDirty = true;
        }
      }
    };
    const { content, early } = this._split();
    const pictured = this._picture !== null;
    // Members multiplied last render must be resynchronized from their logical styles; while a
    // picture stands in for them, they wait for the first render that draws them again.
    const reset = this._needsOpacityReset;
    if (!pictured) {
      visit(this.backgrounds, this.gridGroup.visible, reset);
      visit(content, this.contentGroup.visible, reset);
      visit(early, this.earlyGroup.visible, reset);
      this._needsOpacityReset = false;
      visit(this.overlays, true, false);
    }
    if (this.orderDirty) {
      // Each member draws after the ones before it, and inside it every shape after the shapes
      // before it in the family (an SVG's paths in document order): a fill never covers a stroke
      // that follows it. The family is listed parents first, so each Three.js node ends with the
      // order of the innermost mobject it belongs to. A picture of the members takes the place of
      // the first of them.
      const attached = this._attached;
      if (this.guides?.dots) this.guides.dots.renderOrder = nextOrder();
      this._pictureOrder = nextOrder();
      if (this._pictureMesh) this._pictureMesh.renderOrder = this._pictureOrder;
      for (const members of [attached.grid, attached.content, attached.early, attached.overlay]) {
        for (const mob of members) {
          const order = nextOrder();
          const family = mob.getFamily();
          family.forEach((member, index) => {
            const own = order + index / (family.length + 1);
            member.getThreeObject().traverse((node) => {
              node.renderOrder = own;
              applyFlatDepth(node);
            });
          });
        }
      }
      this.orderDirty = false;
    }
    if (pictured) return;
    if (partial.grid) {
      scaleOpacity(this.gridGroup, opacities.grid);
      this._needsOpacityReset = true;
    }
    if (partial.content) {
      scaleOpacity(this.contentGroup, opacities.content);
      this._needsOpacityReset = true;
    }
    if (partial.early) {
      scaleOpacity(this.earlyGroup, opacities.early);
      this._needsOpacityReset = true;
    }
    if (partial.grid || partial.content || partial.early) {
      for (const mob of partial.grid ? this.backgrounds : []) markFamilyDirty(mob);
      for (const mob of partial.content ? content : []) markFamilyDirty(mob);
      for (const mob of partial.early ? early : []) markFamilyDirty(mob);
    }
  }

  /** Force stroke widths to be recomputed at the next render. */
  invalidateStrokes(): void {
    this._strokeContext = null;
  }

  dispose(): void {
    this.guides?.dispose();
    this._pictureMesh?.material.dispose();
    this.group.parent?.remove(this.group);
  }
}
