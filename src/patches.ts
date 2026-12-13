/**
 * Small runtime adjustments to engine so logical mobjects can live under
 * a transformed Three.js display group while keeping local coordinates.
 *
 * Logical mobjects are never parented to another Mobject by the presenter,
 * so every engine world-space method already works in slide-local
 * coordinates. The only place the display transform leaks back is
 * Three.js-based bounds for textured mobjects (Text, images), which read
 * `matrixWorld`. Those measurements neutralize the display groups first.
 */
import * as THREE from 'three';
import { Arrow, DoubleArrow, Mobject, VMobject } from 'manim-web';

/** Marker stored in `userData` of every display group created by this library. */
export const DISPLAY_GROUP_FLAG = 'zoomdownDisplay';
/** `userData` key under which a display group names the slide it draws. */
export const DISPLAY_SLIDE_KEY = 'zoomdownSlide';

let installed = false;

function withNeutralDisplay<T>(mobject: Mobject, measure: () => T): T {
  const object = mobject._threeObject;
  const groups: THREE.Object3D[] = [];
  for (let node = object?.parent ?? null; node; node = node.parent) {
    if (node.userData[DISPLAY_GROUP_FLAG]) groups.push(node);
  }
  if (groups.length === 0) return measure();
  const saved = groups.map((group) => group.matrix.clone());
  // A display group's matrix is set by hand (no automatic update), and Three.js recomputes a world
  // matrix only when it is flagged: without the flag the measurement would read the matrices of the
  // last render, in world coordinates, as soon as one has been drawn.
  for (const group of groups) {
    group.matrix.identity();
    group.matrixWorldNeedsUpdate = true;
  }
  try {
    return measure();
  } finally {
    groups.forEach((group, index) => {
      group.matrix.copy(saved[index]);
      // The measurement pushed the neutral matrix into the world matrices; restore the group's own
      // at once (callers read it) and let the next render refresh the subtree.
      group.matrixWorldNeedsUpdate = true;
      group.updateWorldMatrix(true, false);
      group.matrixWorldNeedsUpdate = true;
    });
  }
}

/** The extent of an object's points, for one that draws nothing; null when its points span nothing either. */
function pointExtent(mobject: Mobject): { width: number; height: number; depth: number } | null {
  const points = (mobject as unknown as { getAllPoints?: () => number[][] }).getAllPoints?.() ?? [];
  if (points.length < 2) return null;
  let [minX, minY, minZ, maxX, maxY, maxZ] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const [x, y, z = 0] of points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return maxX > minX || maxY > minY ? { width: maxX - minX, height: maxY - minY, depth: maxZ - minZ } : null;
}

/** Install the patches once. Safe to call repeatedly. */
export function installPatches(): void {
  if (installed) return;
  installed = true;
  const proto = Mobject.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
  const originalBounds = proto.getBounds;
  const originalBox = proto.getBoundingBox;
  proto.getBounds = function (this: Mobject, ...args: unknown[]) {
    return withNeutralDisplay(this, () => originalBounds.apply(this, args));
  };
  proto.getBoundingBox = function (this: Mobject, ...args: unknown[]) {
    const size = withNeutralDisplay(this, () => originalBox.apply(this, args)) as { width: number; height: number; depth: number };
    // The engine measures what it draws: a shape that draws nothing (no stroke, no fill), the
    // anchor of a picture, would have no size and every edge at its center. It is as large as its points.
    if (size.width > 0 || size.height > 0) return size;
    return pointExtent(this) ?? size;
  };
  // An arrow keeps its ends apart from its points, and the engine's arrows bake only their own
  // transform: in a group that moves or scales, the group's transform reached their points, then
  // the arrow was made again from its old ends. They take the transform given, as a group's
  // members do, and their ends go with it.
  for (const kind of [Arrow, DoubleArrow]) {
    const arrow = kind.prototype as unknown as ArrowEnds & { normalizeTransform(matrix?: THREE.Matrix4): unknown };
    const base = (Object.getPrototypeOf(arrow) as { normalizeTransform(this: unknown, matrix?: THREE.Matrix4): unknown }).normalizeTransform;
    arrow.normalizeTransform = function (this: ArrowEnds, matrix?: THREE.Matrix4) {
      const transform = matrix ?? this._ownMatrix();
      const moved = (point: number[]): number[] => {
        const v = new THREE.Vector3(point[0], point[1], point[2] ?? 0).applyMatrix4(transform);
        return [v.x, v.y, v.z];
      };
      const [start, end] = [moved(this._start), moved(this._end)];
      base.call(this, transform);
      this._start = start;
      this._end = end;
      return this;
    };
  }
  // A line thinner than a pixel on screen is drawn a pixel wide and as much fainter, as a browser
  // draws a hairline: thinner, it would cover the centers of a few pixels only, a dotted line. The
  // strokes are measured again whenever the camera zooms, so a line grows back as it gets wider.
  const stroked = VMobject.prototype as unknown as {
    _applyStrokeMaterialVisual?: (this: HairlineStroke, material: { linewidth: number }) => void;
  };
  const applyStroke = stroked._applyStrokeMaterialVisual;
  if (applyStroke) {
    stroked._applyStrokeMaterialVisual = function (this: HairlineStroke, material: { linewidth: number }) {
      const width = this._computeLinewidth(this.strokeWidth);
      if (!(width > 0 && width < 1)) {
        applyStroke.call(this, material);
        return;
      }
      const opacity = this._opacity;
      this._opacity = opacity * width;
      try {
        applyStroke.call(this, material);
      } finally {
        this._opacity = opacity;
      }
      material.linewidth = 1;
    };
  }
}

/** What the arrow patch reads of an engine arrow: its ends, in its own coordinates. */
interface ArrowEnds {
  _start: number[];
  _end: number[];
  _ownMatrix(): THREE.Matrix4;
}

/** What the hairline patch reads of a stroked shape. */
interface HairlineStroke {
  strokeWidth: number;
  _opacity: number;
  _computeLinewidth(width: number): number;
}
