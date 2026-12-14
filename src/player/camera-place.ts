/**
 * Where the camera goes while a screen is filmed. Away from the deck the camera floats in a window
 * of its own, which the presenter places where it hides nothing that matters; a recording notes
 * that place as fractions of the screen the window is on (see `CameraPlace`), and playback and the
 * videos draw the camera there from its own track. The filmed screen is never counted on to show
 * the camera: a window or a tab filmed leaves the floating window out, and so does a whole screen
 * other than the one it floats on.
 */
import type { CameraPlace } from './timeline';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A screen in the coordinates of `window.screenX` and `screenY`. */
export interface ScreenArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

const round = (value: number): number => Math.round(value * 10_000) / 10_000;

/**
 * The floating window's box as fractions of the screen that holds its center, or of the nearest
 * screen when none does (a window dragged half off the screens); null without screens.
 */
export function placeOnScreen(window: Box, screens: ScreenArea[]): Omit<CameraPlace, 'within' | 'aspect'> | null {
  if (!screens.length || window.width <= 0 || window.height <= 0) return null;
  const cx = window.x + window.width / 2;
  const cy = window.y + window.height / 2;
  const distance = (s: ScreenArea) => Math.hypot(Math.max(s.left - cx, 0, cx - (s.left + s.width)), Math.max(s.top - cy, 0, cy - (s.top + s.height)));
  const screen = screens.reduce((best, s) => (distance(s) < distance(best) ? s : best));
  if (screen.width <= 0 || screen.height <= 0) return null;
  return {
    x: round((window.x - screen.left) / screen.width),
    y: round((window.y - screen.top) / screen.height),
    w: round(window.width / screen.width),
    h: round(window.height / screen.height),
  };
}

/**
 * The camera's box in a frame `width` by `height`, in the frame's pixels: over the filmed screen's
 * picture, fitted in the frame and centered as the screen is drawn (`within: 'screen'`, the
 * picture's own size when known, else the aspect noted with the place), or over the whole frame.
 */
export function placeBox(place: CameraPlace, width: number, height: number, picture?: { width: number; height: number } | null): Box {
  let left = 0;
  let top = 0;
  let w = width;
  let h = height;
  if (place.within === 'screen') {
    const aspect = picture && picture.width > 0 && picture.height > 0 ? picture.width / picture.height : place.aspect && place.aspect > 0 ? place.aspect : width / height;
    if (width / height > aspect) {
      h = height;
      w = height * aspect;
    } else {
      w = width;
      h = width / aspect;
    }
    left = (width - w) / 2;
    top = (height - h) / 2;
  }
  return { x: left + place.x * w, y: top + place.y * h, width: place.w * w, height: place.h * h };
}

/** A key that tells two places apart, for noting a place only when it changes. */
export function placeKey(place: CameraPlace | null): string | null {
  return place ? `${place.within} ${place.x} ${place.y} ${place.w} ${place.h} ${place.aspect ?? ''}` : null;
}
