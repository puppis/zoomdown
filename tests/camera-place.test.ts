import { describe, expect, it } from 'vitest';
import { placeBox, placeKey, placeOnScreen } from '../src/player/camera-place';
import { cameraPlaceIntervals, placedBoxes, renderPlan } from '../src/player/render';
import { stateAt, type CameraPlace, type Timeline, type TimelineEvent } from '../src/player/timeline';
import { ffmpegArguments } from '../bin/render.mjs';

// Two screens side by side, as the Window Management API gives them: one on the left of the main one.
const screens = [
  { left: -1920, top: 0, width: 1920, height: 1080 },
  { left: 0, top: 0, width: 1920, height: 1080 },
];

describe('the camera\'s place over a filmed screen', () => {
  it('is the floating window\'s box as fractions of the screen that holds its center', () => {
    expect(placeOnScreen({ x: 1440, y: 810, width: 384, height: 216 }, screens)).toEqual({ x: 0.75, y: 0.75, w: 0.2, h: 0.2 });
    // On the screen to the left, its own fractions, whatever the coordinates of the screens.
    expect(placeOnScreen({ x: -1920 + 96, y: 54, width: 384, height: 216 }, screens)).toEqual({ x: 0.05, y: 0.05, w: 0.2, h: 0.2 });
    // A window dragged half off the screens counts on the nearest one.
    expect(placeOnScreen({ x: 1800, y: 1000, width: 384, height: 216 }, screens)?.x).toBeCloseTo(0.9375, 4);
    expect(placeOnScreen({ x: 0, y: 0, width: 384, height: 216 }, [])).toBeNull();
    expect(placeOnScreen({ x: 0, y: 0, width: 0, height: 216 }, screens)).toBeNull();
  });

  it('is drawn over the filmed screen\'s picture for a whole screen, and over the frame for a window', () => {
    const place: CameraPlace = { x: 0.75, y: 0.75, w: 0.2, h: 0.2, within: 'screen', aspect: 16 / 10 };
    // A screen as wide as the frame fills it: the box is the window's own box, scaled.
    expect(placeBox(place, 1920, 1080, { width: 3840, height: 2160 })).toEqual({ x: 1440, y: 810, width: 384, height: 216 });
    // A 16:10 screen in a 16:9 frame stands between bars at the sides: the box follows the picture.
    expect(placeBox(place, 1920, 1080, { width: 2560, height: 1600 })).toEqual({ x: 96 + 0.75 * 1728, y: 810, width: 0.2 * 1728, height: 216 });
    // Without the picture at hand (the server's video), the aspect noted with the place gives the same box.
    expect(placeBox(place, 1920, 1080)).toEqual(placeBox(place, 1920, 1080, { width: 2560, height: 1600 }));
    // A window or a tab filmed: the camera keeps its place on the frame, wherever the window's picture is.
    expect(placeBox({ ...place, within: 'frame' }, 1920, 1080, { width: 800, height: 1000 })).toEqual({ x: 1440, y: 810, width: 384, height: 216 });
  });

  it('is noted in the timeline and followed by the state at any time', () => {
    const place: CameraPlace = { x: 0.1, y: 0.2, w: 0.2, h: 0.2, within: 'frame' };
    const events: TimelineEvent[] = [{ t: 100, type: 'camera-place', place }, { t: 900, type: 'camera-place', place: null }];
    expect(stateAt(events, 50).cameraPlace).toBeNull();
    expect(stateAt(events, 500).cameraPlace).toEqual(place);
    expect(stateAt(events, 900).cameraPlace).toBeNull();
    expect(placeKey(null)).toBeNull();
    expect(placeKey(place)).not.toBe(placeKey({ ...place, x: 0.11 }));
  });
});

describe('the video of a talk with the camera floating over a filmed screen', () => {
  const at: CameraPlace = { x: 0.75, y: 0.75, w: 0.2, h: 0.2, within: 'screen', aspect: 16 / 9 };
  const moved: CameraPlace = { ...at, x: 0.05, y: 0.05 };
  const timeline: Timeline = {
    version: 1, deck: { title: 'T', hash: 'h' }, recorded: '2026-12-14T09:00:00.000Z', duration: 10_000,
    media: [
      { file: 'a.webm', type: 'video/webm', video: true, start: 0, duration: 10_000 },
      { file: 'a.screen1.webm', type: 'video/webm', video: true, lane: 'screen', source: 'screen', start: 2000, duration: 6000 },
    ],
    pip: { corner: 'bottom-right', size: 0.25 },
    events: [
      { t: 0, type: 'go', stop: { key: 'markup:root', step: 0 }, autoplay: false },
      { t: 2000, type: 'camera-place', place: at },
      { t: 4000, type: 'camera-place', place: moved },
      { t: 6000, type: 'camera-place', place: at },
      { t: 8000, type: 'camera-place', place: null },
    ],
  };

  it('takes the stretches at each place, and joins the stretches of one place into one box', () => {
    expect(cameraPlaceIntervals(timeline.events, timeline.duration).map(({ from, to }) => [from, to])).toEqual([[2000, 4000], [4000, 6000], [6000, 8000]]);
    const boxes = placedBoxes(timeline.events, timeline.duration, 1920, 1080);
    expect(boxes).toEqual([
      { box: { x: 1440, y: 810, width: 384, height: 216 }, intervals: [[2000, 4000], [6000, 8000]] },
      { box: { x: 96, y: 54, width: 384, height: 216 }, intervals: [[4000, 6000]] },
    ]);
    // A place still open at the end lasts to the end.
    expect(cameraPlaceIntervals([{ t: 9000, type: 'camera-place', place: at }], 10_000)).toEqual([{ from: 9000, to: 10_000, place: at }]);
  });

  it('lays the camera at its place over the screen, and in its corner only outside those stretches', () => {
    const plan = renderPlan(timeline, 16 / 9, 1920, 30);
    expect(plan.places).toHaveLength(2);
    const args = ffmpegArguments(plan, '/w/frames.txt', plan.media.map((part) => ({ ...part, path: `/w/${part.file}`, audio: false })), '/w/v.mp4');
    const graph = args[args.indexOf('-filter_complex') + 1];
    // One camera file, three uses: the corner, and the two places.
    expect(graph).toMatch(/split=3\[/);
    expect(graph).toContain("overlay=main_w-overlay_w-29:main_h-overlay_h-29:eof_action=repeat:enable='between(t,0.000,2.000)+between(t,8.000,10.000)'");
    expect(graph).toContain('scale=384:216:force_original_aspect_ratio=increase,crop=384:216');
    expect(graph).toContain("overlay=1440:810:eof_action=repeat:enable='between(t,2.000,4.000)+between(t,6.000,8.000)'");
    expect(graph).toContain("overlay=96:54:eof_action=repeat:enable='between(t,4.000,6.000)'");
    // The screen goes under the camera: its overlay comes first in the graph.
    expect(graph.indexOf('force_original_aspect_ratio=decrease')).toBeLessThan(graph.indexOf('overlay=1440:810'));
  });

  it('leaves the camera out while the pointer is over its floating window, and never puts it in its corner meanwhile', () => {
    const hovered = { ...timeline, events: [...timeline.events, { t: 2500, type: 'corner' as const, hidden: true }, { t: 3000, type: 'corner' as const, hidden: false }].sort((a, b) => a.t - b.t) };
    const plan = renderPlan(hovered, 16 / 9, 1920, 30);
    const args = ffmpegArguments(plan, '/w/frames.txt', plan.media.map((part) => ({ ...part, path: `/w/${part.file}`, audio: false })), '/w/v.mp4');
    const graph = args[args.indexOf('-filter_complex') + 1];
    expect(graph).toContain("overlay=1440:810:eof_action=repeat:enable='between(t,2.000,2.500)+between(t,3.000,4.000)+between(t,6.000,8.000)'");
    expect(graph).toContain("overlay=main_w-overlay_w-29:main_h-overlay_h-29:eof_action=repeat:enable='between(t,0.000,2.000)+between(t,8.000,10.000)'");
  });

  it('has no place in a talk recorded before places were noted', () => {
    const old = { ...timeline, events: [timeline.events[0], { t: 2000, type: 'camera-in-screen' as const, on: true }, { t: 8000, type: 'camera-in-screen' as const, on: false }] };
    const plan = renderPlan(old, 16 / 9, 1920, 30);
    expect(plan.places).toEqual([]);
    expect(plan.cornerHidden).toEqual([[2000, 8000]]);
  });
});
