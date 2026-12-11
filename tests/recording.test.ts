import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appendPart, eventsBetween, formatTime, inCameraLane, repairFileNames, inkUpTo, isTimeline, mediaAt, recordingName, screenAt, screenIntervals, stateAt, stopIndex, stopRef, structureHash, systemAt, timeOfStop, type Timeline, type TimelineEvent, type TimelineMedia } from '../src/player/timeline';
import { PATIENCE_MS, Recorder, initialEvents } from '../src/player/recorder';
import { Playback } from '../src/player/playback';
import type { Player } from '../src/player/player';
import { sanitizeRecording, DEFAULT_RECORDING } from '../src/player/settings';
import { buildIndex, deckFolderFor, isRecordingFile, mediaFileName, recordingFiles, NAME } from '../bin/recordings.mjs';
import { BundleWriter } from '../bin/bundle.mjs';
import type { NavigationData } from '../src/runtime';

const navigation: NavigationData = {
  version: 1,
  slides: [
    { id: 0, name: 'root', key: 'markup:root', parent: null, placeholder: false },
    { id: 1, name: 'a', key: 'markup:a', parent: 0, placeholder: false },
    { id: 2, name: 'b', key: 'markup:b', parent: 0, placeholder: false },
  ],
  clips: [
    { slide: 0, kind: 'entry', loop: false, autoNext: false, notes: '', rate: 1, duration: 0 },
    { slide: 1, kind: 'entry', loop: false, autoNext: false, notes: '', rate: 1, duration: 0 },
    { slide: 1, kind: 'program', loop: false, autoNext: false, notes: '', rate: 1, duration: 1 },
    { slide: 1, kind: 'program', loop: false, autoNext: false, notes: '', rate: 1, duration: 1 },
    { slide: 0, kind: 'return', loop: false, autoNext: false, notes: '', rate: 1, duration: 0 },
    { slide: 2, kind: 'entry', loop: false, autoNext: false, notes: '', rate: 1, duration: 0 },
  ],
  startSlide: null,
};

describe('stops by key', () => {
  it('names a clip by its slide and step and finds it again, clamped when the slide shrank', () => {
    expect(stopRef(navigation, 3)).toEqual({ key: 'markup:a', step: 2 });
    expect(stopRef(navigation, 4)).toEqual({ key: 'markup:root', step: 1 });
    expect(stopRef(navigation, 9)).toBeNull();
    expect(stopIndex(navigation, { key: 'markup:a', step: 2 })).toBe(3);
    expect(stopIndex(navigation, { key: 'markup:a', step: 7 })).toBe(3);
    expect(stopIndex(navigation, { key: 'markup:root', step: 1 })).toBe(4);
    expect(stopIndex(navigation, { key: 'markup:gone', step: 0 })).toBeNull();
    const hash = structureHash(navigation);
    expect(hash).toMatch(/^[0-9a-f]{8}$/);
    expect(structureHash({ ...navigation, clips: navigation.clips.slice(0, 5) })).not.toBe(hash);
  });
});

describe('timelines', () => {
  const events: TimelineEvent[] = [
    { t: 0, type: 'go', stop: { key: 'markup:root', step: 0 }, autoplay: false },
    { t: 1000, type: 'ink', surface: 'slide', op: { op: 'begin', stroke: { id: 's1', tool: 'pen', color: '#000', size: 3, pressure: false, samples: [{ x: 0, y: 0, p: 0.5 }] } } },
    { t: 1100, type: 'ink', surface: 'slide', op: { op: 'end', id: 's1' } },
    { t: 2000, type: 'go', stop: { key: 'markup:a', step: 0 }, autoplay: true },
    { t: 2500, type: 'pointer', mode: 'laser', x: 10, y: -20, r: 90 },
    { t: 3000, type: 'board', on: true },
    { t: 3200, type: 'pan', x: 400, y: 0 },
    { t: 3300, type: 'pointer-off' },
    { t: 4000, type: 'speed', value: 1.5 },
    { t: 4500, type: 'camera', on: true },
    { t: 5000, type: 'rewind', stop: { key: 'markup:root', step: 0 } },
  ];

  it('folds the events before a time into the state a seek must rebuild', () => {
    const early = stateAt(events, 2600);
    expect(early.stop).toEqual({ key: 'markup:a', step: 0 });
    expect(early.animated).toBe(true);
    expect(early.pointer).toEqual({ mode: 'laser', x: 10, y: -20, r: 90 });
    expect(early.board).toBe(false);
    const late = stateAt(events, 5000);
    expect(late.stop).toEqual({ key: 'markup:root', step: 0 });
    expect(late.animated).toBe(false);
    expect(late.board).toBe(true);
    expect(late.pan).toEqual({ x: 400, y: 0 });
    expect(late.pointer).toBeNull();
    expect(late.speed).toBe(1.5);
    expect(late.camera).toBe(true);
    // The corner picture set aside by the pointer, and back: shown unless an event says otherwise.
    expect(late.cornerHidden).toBe(false);
    const aside: TimelineEvent[] = [{ t: 100, type: 'corner', hidden: true }, { t: 900, type: 'corner', hidden: false }];
    expect(stateAt(aside, 500).cornerHidden).toBe(true);
    expect(stateAt(aside, 900).cornerHidden).toBe(false);
    const inScreen: TimelineEvent[] = [{ t: 100, type: 'camera-in-screen', on: true }, { t: 900, type: 'camera-in-screen', on: false }];
    expect(stateAt(inScreen, 50).cameraInScreen).toBe(false);
    expect(stateAt(inScreen, 500).cameraInScreen).toBe(true);
    expect(stateAt(inScreen, 900).cameraInScreen).toBe(false);
    expect(inkUpTo(events, 1050).map((event) => event.op.op)).toEqual(['begin']);
    expect(inkUpTo(events, 9000).length).toBe(2);
    expect(eventsBetween(events, 2000, 3200).map((event) => event.type)).toEqual(['pointer', 'board', 'pan']);
  });

  it('formats times and names recordings', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(61_400)).toBe('1:01');
    expect(recordingName(new Date(2026, 10, 13, 9, 5))).toBe('talk-2026-11-13-0905');
    expect(isTimeline({ version: 1, events: [], duration: 3, deck: { title: 't', hash: 'x' }, media: [] })).toBe(true);
    expect(isTimeline({ version: 2, events: [] })).toBe(false);
  });

  it('appends a part recorded later, shifting its events and keeping its media as a further file', () => {
    const first: Timeline = { version: 1, deck: { title: 't', hash: 'x' }, recorded: '2026-11-13T09:00:00.000Z', duration: 0, media: [], pip: { corner: 'bottom-right', size: 0.25 }, events: [] };
    const one = appendPart(first, { events: [{ t: 0, type: 'board', on: true }, { t: 900, type: 'board', on: false }], duration: 1000, media: [{ file: 'a.webm', type: 'video/webm', video: true, start: 0, duration: 1000 }] });
    expect(one.duration).toBe(1000);
    expect(one.events.map((event) => event.t)).toEqual([0, 900]);
    const two = appendPart(one, { events: [{ t: 0, type: 'camera', on: true }, { t: 400, type: 'camera', on: false }], duration: 500, media: [{ file: 'a.part2.webm', type: 'video/webm', video: true, start: 0, duration: 500 }] });
    expect(two.duration).toBe(1500);
    expect(two.events.map((event) => [event.t, event.type])).toEqual([[0, 'board'], [900, 'board'], [1000, 'cut'], [1000, 'camera'], [1400, 'camera']]);
    expect(two.media.map((part) => [part.file, part.start, part.duration])).toEqual([['a.webm', 0, 1000], ['a.part2.webm', 1000, 500]]);
    expect(mediaAt(two.media, 999)?.file).toBe('a.webm');
    expect(mediaAt(two.media, 1000)?.file).toBe('a.part2.webm');
    expect(mediaAt(two.media, 1500)?.file).toBe('a.part2.webm');
    expect(mediaAt([], 3)).toBeNull();
    // The original is untouched.
    expect(first.events.length).toBe(0);
  });

  it('keeps the files of a part in a row when the camera was turned on or off while recording', () => {
    const first: Timeline = { version: 1, deck: { title: 't', hash: 'x' }, recorded: '2026-11-13T09:00:00.000Z', duration: 0, media: [], pip: { corner: 'bottom-right', size: 0.18 }, events: [] };
    const sound = { file: 'a.webm', type: 'audio/webm', video: false, start: 0, duration: 800 };
    const picture: TimelineMedia = { file: 'a.part2.webm', type: 'video/webm', video: true, source: 'screen', start: 800, duration: 1200 };
    const one = appendPart(first, { events: [{ t: 800, type: 'camera', on: false }], duration: 2000, media: [sound, picture] });
    expect(one.media.map((part) => [part.file, part.start, part.duration, part.video, part.source])).toEqual([['a.webm', 0, 800, false, undefined], ['a.part2.webm', 800, 1200, true, 'screen']]);
    expect(mediaAt(one.media, 799)?.file).toBe('a.webm');
    expect(mediaAt(one.media, 800)?.file).toBe('a.part2.webm');
    // A later part's files shift after the talk so far, as its events do.
    const two = appendPart(one, { events: [], duration: 500, media: [{ ...sound, file: 'a.part3.webm', start: 0, duration: 500 }] });
    expect(two.media.map((part) => [part.file, part.start])).toEqual([['a.webm', 0], ['a.part2.webm', 800], ['a.part3.webm', 2000]]);
  });

  it('stamps events on a clock that skips pauses, without any media', async () => {
    const recorder = new Recorder({ stream: null });
    await recorder.start();
    for (const event of initialEvents({ key: 'markup:root', step: 0 }, true, { x: 10, y: 0 }, false, 1, 1.6)) recorder.mark(event);
    await new Promise((resolve) => setTimeout(resolve, 30));
    recorder.pause();
    const paused = recorder.elapsed;
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(recorder.elapsed).toBe(paused);
    recorder.mark({ type: 'board', on: false });
    recorder.resume();
    recorder.mark({ type: 'camera', on: true });
    const result = await recorder.stop();
    const types = result.part.events.map((event) => event.type);
    // The board toggle during the pause is dropped; the cut marks where the gap was; the stage's proportions come first.
    expect(types).toEqual(['stage', 'go', 'board', 'pan', 'cut', 'camera']);
    expect(result.part.events[0]).toMatchObject({ type: 'stage', aspect: 1.6 });
    expect(result.part.duration).toBeGreaterThanOrEqual(30);
    expect(result.part.duration).toBeLessThan(80);
    expect(result.media).toEqual([]);
    expect(recorder.capturing).toBe(false);
    const camera = result.part.events[5];
    expect(camera.t).toBeGreaterThanOrEqual(result.part.events[4].t);
  });

  it('keeps valid recording settings and drops the rest', () => {
    expect(sanitizeRecording(null)).toEqual(DEFAULT_RECORDING);
    // The corner picture steps aside under the pointer unless turned off.
    expect(DEFAULT_RECORDING.hideCameraOnHover).toBe(true);
    expect(sanitizeRecording({ hideCameraOnHover: false }).hideCameraOnHover).toBe(false);
    expect(sanitizeRecording({ hideCameraOnHover: 'no' }).hideCameraOnHover).toBe(true);
    const fixed = sanitizeRecording({ camera: 'none', corner: 'top-left', size: 0.5, mirror: false, microphone: 7 });
    expect(fixed.camera).toBe('none');
    expect(fixed.corner).toBe('top-left');
    expect(fixed.size).toBe(DEFAULT_RECORDING.size);
    // The screen is filmed by itself while the deck is left unless said otherwise; the old hidden-page setting asked for the screen at the start of a recording.
    expect(fixed.screenOnRecord).toBe(false);
    expect(sanitizeRecording({ screenWhenHidden: true }).screenOnRecord).toBe(true);
    expect(sanitizeRecording({ screenWhenHidden: true, screenOnRecord: false }).screenOnRecord).toBe(false);
    // The video size: 1080p by default, one of the standard heights or the display (null) when chosen, anything else dropped; the earlier width maps over.
    expect(fixed.renderHeight).toBe(1080);
    expect(sanitizeRecording({ renderHeight: 1440 }).renderHeight).toBe(1440);
    expect(sanitizeRecording({ renderHeight: null }).renderHeight).toBeNull();
    expect(sanitizeRecording({ renderHeight: 1000 }).renderHeight).toBe(1080);
    expect(sanitizeRecording({ renderWidth: 2560 }).renderHeight).toBe(1440);
    expect(sanitizeRecording({ renderWidth: null }).renderHeight).toBe(1080);
    expect(fixed.renderAspect).toBe('presented');
    expect(sanitizeRecording({ renderAspect: 'wide' }).renderAspect).toBe('wide');
    expect(sanitizeRecording({ renderAspect: 'square' }).renderAspect).toBe('presented');
    expect(fixed.mirror).toBe(false);
    expect(fixed.microphone).toBeNull();
  });
});

describe('the screen lane', () => {
  it('is skipped when a camera-lane file runs out: the lane\'s next file follows, not the overlapping screen file', async () => {
    class FakeMedia extends EventTarget {
      currentTime = 0;
      src = '';
      paused = true;
      load(): void {}
      pause(): void { this.paused = true; }
      play(): Promise<void> { this.paused = false; return Promise.resolve(); }
    }
    const media = new FakeMedia();
    const screen = new FakeMedia();
    const player = { goTo: async () => undefined, rewindTo: async () => undefined, speed: 1, runner: { cancel: () => undefined } } as unknown as Player;
    const timeline: Timeline = {
      version: 1, deck: { title: 't', hash: 'x' }, recorded: '2026-11-15T09:00:00.000Z', duration: 9000,
      media: [
        { file: 'a.webm', type: 'video/webm', video: true, start: 0, duration: 2000 },
        { file: 'a.part2.webm', type: 'video/webm', video: true, source: 'screen', lane: 'screen', start: 1900, duration: 5000 },
        { file: 'a.part3.webm', type: 'video/webm', video: true, start: 2000, duration: 7000 },
      ],
      pip: { corner: 'bottom-right', size: 0.18 }, events: [],
    };
    const playback = new Playback(timeline, { navigation, player, media: media as unknown as HTMLMediaElement, screen: screen as unknown as HTMLVideoElement, apply: () => undefined, resetInk: () => undefined });
    await playback.play();
    expect(playback.part?.file).toBe('a.webm');
    // The first file ends a little short of its stretch: the next file of the lane takes over at its own start.
    media.currentTime = 1.95;
    media.dispatchEvent(new Event('ended'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(playback.part?.file).toBe('a.part3.webm');
    expect(playback.playing).toBe(true);
    expect(media.currentTime).toBe(0);
    // The screen lane's file covers this moment in its own element.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(playback.screenPart?.file).toBe('a.part2.webm');
    playback.dispose();
  });

  it('runs beside the camera lane: the camera lane covers the talk, the screen lane overlaps it', () => {
    const media: TimelineMedia[] = [
      { file: 'a.webm', type: 'video/webm', video: true, start: 0, duration: 5000 },
      { file: 'a.part2.webm', type: 'video/webm', video: true, source: 'screen', lane: 'screen', start: 1000, duration: 2500 },
      { file: 'a.part3.webm', type: 'audio/webm', video: false, start: 5000, duration: 3000 },
      // An earlier recording's screen file, in the camera lane, one picture at a time.
      { file: 'a.part4.webm', type: 'video/webm', video: true, source: 'screen', start: 8000, duration: 1000 },
    ];
    expect(mediaAt(media, 2000)?.file).toBe('a.webm');
    expect(mediaAt(media, 6000)?.file).toBe('a.part3.webm');
    expect(mediaAt(media, 8500)?.file).toBe('a.part4.webm');
    expect(screenAt(media, 2000)?.file).toBe('a.part2.webm');
    expect(screenAt(media, 500)).toBeNull();
    expect(screenAt(media, 8500)).toBeNull();
    expect(screenIntervals(media)).toEqual([[1000, 3500], [8000, 9000]]);
  });
});

describe('the files of a recording', () => {
  it('are numbered as they begin, whatever order they end in, for the sink and the timeline alike', async () => {
    /** Stand-ins for the browser's recorder and streams: a recorder yields one chunk when it stops. */
    class FakeStream {
      constructor(private readonly tracks: Array<{ kind: string; id: string }> = []) {}
      getTracks() { return this.tracks; }
      getAudioTracks() { return this.tracks.filter((track) => track.kind === 'audio'); }
      getVideoTracks() { return this.tracks.filter((track) => track.kind === 'video'); }
    }
    class FakeRecorder extends EventTarget {
      static isTypeSupported() { return true; }
      state = 'inactive';
      start() {
        this.state = 'recording';
        queueMicrotask(() => this.dispatchEvent(new Event('start')));
      }
      stop() {
        const chunk = Object.assign(new Event('dataavailable'), { data: new Blob(['x']) });
        this.dispatchEvent(chunk);
        this.state = 'inactive';
        this.dispatchEvent(new Event('stop'));
      }
      pause() {}
      resume() {}
    }
    vi.stubGlobal('MediaRecorder', FakeRecorder);
    vi.stubGlobal('MediaStream', FakeStream);
    try {
      const voice = { kind: 'audio', id: 'mic' };
      const camera = { kind: 'video', id: 'cam' };
      const begun: Array<[string, number]> = [];
      const recorder = new Recorder({
        stream: new FakeStream([voice, camera]) as unknown as MediaStream,
        sink: { begin: (capture) => { begun.push([capture.lane, capture.index]); }, write: () => undefined, end: () => undefined },
      });
      await recorder.start();
      // The computer's sound from the start, the screen for a while, the camera turned off meanwhile.
      await recorder.startSystem(new FakeStream([{ kind: 'audio', id: 'system' }]) as unknown as MediaStream);
      await recorder.startScreen(new FakeStream([{ kind: 'video', id: 'screen' }]) as unknown as MediaStream);
      await recorder.switchStream(new FakeStream([voice]) as unknown as MediaStream, 'camera');
      await recorder.stopScreen();
      const result = await recorder.stop();
      expect(begun).toEqual([['camera', 0], ['system', 1], ['screen', 2], ['camera', 3]]);
      // They ended in another order: each keeps the number it began with, which names it where it is written and in the timeline.
      expect(result.media.map((media) => [media.lane ?? 'camera', media.index])).toEqual([['camera', 0], ['screen', 2], ['camera', 3], ['system', 1]]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('a talk that the browser or the server leaves hanging', () => {
  it('still ends, and hands over every file, when a recorder never says it started and the server never answers', async () => {
    class FakeStream {
      constructor(private readonly tracks: Array<{ kind: string; id: string }> = []) {}
      getTracks() { return this.tracks; }
      getAudioTracks() { return this.tracks.filter((track) => track.kind === 'audio'); }
      getVideoTracks() { return this.tracks.filter((track) => track.kind === 'video'); }
    }
    /** A recorder that runs without a start event, as some browsers do with a filmed screen. */
    class SilentRecorder extends EventTarget {
      static isTypeSupported() { return true; }
      state = 'inactive';
      start() { this.state = 'recording'; }
      stop() {
        this.dispatchEvent(Object.assign(new Event('dataavailable'), { data: new Blob(['x']) }));
        this.state = 'inactive';
        this.dispatchEvent(new Event('stop'));
      }
      pause() {}
      resume() {}
    }
    vi.useFakeTimers();
    vi.stubGlobal('MediaRecorder', SilentRecorder);
    vi.stubGlobal('MediaStream', FakeStream);
    try {
      // The server answers the camera lane, and never anything about the screen's.
      const never = new Promise<void>(() => undefined);
      const recorder = new Recorder({
        stream: new FakeStream([{ kind: 'audio', id: 'mic' }]) as unknown as MediaStream,
        sink: { begin: (capture) => (capture.lane === 'screen' ? never : undefined), write: () => undefined, end: (lane) => (lane === 'screen' ? never : undefined) },
      });
      const started = recorder.start();
      await vi.advanceTimersByTimeAsync(PATIENCE_MS);
      await started;
      expect(recorder.capturing).toBe(true);
      const filming = recorder.startScreen(new FakeStream([{ kind: 'video', id: 'screen' }]) as unknown as MediaStream);
      await vi.advanceTimersByTimeAsync(3 * PATIENCE_MS);
      await filming;
      expect(recorder.filming).toBe(true);
      const stopped = recorder.stop();
      await vi.advanceTimersByTimeAsync(3 * PATIENCE_MS);
      const result = await stopped;
      expect(result.media.map((media) => media.lane ?? 'camera')).toEqual(['camera', 'screen']);
      expect(recorder.state).toBe('idle');
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
});

describe('a talk recorded before files were numbered as they began', () => {
  it('gets the names its bundle gave the files, by the order the files began in', () => {
    // The media of a real talk of 0.5.0: listed and named in the order the files ended.
    const recorded: TimelineMedia[] = [
      { file: 't.webm', type: 'video/webm;codecs=vp9,opus', video: true, start: 0, duration: 14093 },
      { file: 't.part2.webm', type: 'audio/webm;codecs=opus', video: false, start: 14093, duration: 6458 },
      { file: 't.part3.webm', type: 'video/webm;codecs=vp9,opus', video: true, start: 13923, duration: 6778, source: 'screen', lane: 'screen' },
      { file: 't.part4.webm', type: 'video/webm;codecs=vp9,opus', video: true, start: 20551, duration: 159 },
      { file: 't.part5.webm', type: 'video/webm;codecs=vp9,opus', video: true, start: 20710, duration: 934 },
      { file: 't.part6.webm', type: 'audio/webm;codecs=opus', video: false, start: 0, duration: 21644, lane: 'system' },
    ];
    const timeline: Timeline = { version: 1, deck: { title: 'T', hash: 'h' }, recorded: '2026-11-16T22:15:00.000Z', duration: 21644, media: recorded, pip: { corner: 'bottom-right', size: 0.18 }, events: [] };
    const repaired = repairFileNames(timeline);
    // What the bundle holds under each name: the camera first, then the computer's sound begun right after it, the screen, the camera's later files.
    expect(repaired.media.map((part) => [part.file, part.lane ?? 'camera', part.start])).toEqual([
      ['t.webm', 'camera', 0],
      ['t.part4.webm', 'camera', 14093],
      ['t.part3.webm', 'screen', 13923],
      ['t.part5.webm', 'camera', 20551],
      ['t.part6.webm', 'camera', 20710],
      ['t.part2.webm', 'system', 0],
    ]);
    expect(repaired.naming).toBe('begin');
    // Named so already, or with the camera lane alone: nothing to put right.
    expect(repairFileNames(repaired)).toBe(repaired);
    const plain = { ...timeline, media: [recorded[0], { ...recorded[1], file: 't.part2.webm' }] };
    expect(repairFileNames(plain)).toBe(plain);
    // A part recorded now is named by the order its files began, and says so.
    expect(appendPart(repaired, { events: [], duration: 1000, media: [] }).naming).toBe('begin');
  });
});

describe('the system lane', () => {
  it('carries the computer\'s sound beside the camera lane, all along, and never drives the clock', async () => {
    const media: TimelineMedia[] = [
      { file: 'a.webm', type: 'audio/webm', video: false, start: 0, duration: 4000 },
      { file: 'a.part2.webm', type: 'audio/webm', video: false, lane: 'system', start: 0, duration: 9000 },
      { file: 'a.part3.webm', type: 'video/webm', video: true, source: 'screen', lane: 'screen', start: 2000, duration: 1500 },
      { file: 'a.part4.webm', type: 'audio/webm', video: false, start: 4000, duration: 5000 },
    ];
    expect(media.map(inCameraLane)).toEqual([true, false, false, true]);
    expect(mediaAt(media, 5000)?.file).toBe('a.part4.webm');
    expect(systemAt(media, 5000)?.file).toBe('a.part2.webm');
    expect(systemAt(media, 9000)).toBeNull();
    expect(screenAt(media, 5000)).toBeNull();
    // No picture in it: the filmed stretches are the screen lane's alone.
    expect(screenIntervals(media)).toEqual([[2000, 3500]]);
    class FakeMedia extends EventTarget {
      currentTime = 0;
      src = '';
      paused = true;
      load(): void {}
      pause(): void { this.paused = true; }
      play(): Promise<void> { this.paused = false; return Promise.resolve(); }
      removeAttribute(): void { this.src = ''; }
    }
    const voice = new FakeMedia();
    const system = new FakeMedia();
    const player = { goTo: async () => undefined, rewindTo: async () => undefined, speed: 1, runner: { cancel: () => undefined } } as unknown as Player;
    const timeline: Timeline = { version: 1, deck: { title: 't', hash: 'x' }, recorded: '2026-11-15T09:00:00.000Z', duration: 9000, media, pip: { corner: 'bottom-right', size: 0.18 }, events: [] };
    const playback = new Playback(timeline, { navigation, player, media: voice as unknown as HTMLMediaElement, system: system as unknown as HTMLMediaElement, apply: () => undefined, resetInk: () => undefined });
    await playback.play();
    await new Promise((resolve) => setTimeout(resolve, 0));
    // The sound element follows the clock in its own file, from the start.
    expect(playback.systemPart?.file).toBe('a.part2.webm');
    expect(system.src).toBe('a.part2.webm');
    expect(system.paused).toBe(false);
    // The camera lane's first file runs out: the next camera-lane file follows, the system lane's file is skipped as a candidate and stays loaded.
    voice.currentTime = 3.98;
    voice.dispatchEvent(new Event('ended'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(playback.part?.file).toBe('a.part4.webm');
    expect(playback.systemPart?.file).toBe('a.part2.webm');
    expect(Math.abs(system.currentTime - 4)).toBeLessThan(0.5);
    playback.pause();
    expect(system.paused).toBe(true);
    playback.dispose();
  });
});

describe('where a talk reached a stop', () => {
  it('finds the first move to the stop, forwards or backwards, or nothing', () => {
    const events: TimelineEvent[] = [
      { t: 0, type: 'go', stop: { key: 'markup:a', step: 0 }, autoplay: false },
      { t: 1500, type: 'go', stop: { key: 'markup:a', step: 1 }, autoplay: true },
      { t: 4000, type: 'rewind', stop: { key: 'markup:a', step: 0 } },
      { t: 6000, type: 'go', stop: { key: 'markup:a', step: 1 }, autoplay: true },
    ];
    expect(timeOfStop(events, { key: 'markup:a', step: 1 })).toBe(1500);
    expect(timeOfStop(events, { key: 'markup:a', step: 0 })).toBe(0);
    expect(timeOfStop(events, { key: 'markup:b', step: 0 })).toBeNull();
  });
});

describe('playing a talk back', () => {
  class FakeMedia extends EventTarget {
    currentTime = 0;
    src = '';
    load(): void {}
    pause(): void {}
    play(): Promise<void> { return Promise.resolve(); }
  }
  const player = { goTo: async () => undefined, rewindTo: async () => undefined, speed: 1, runner: { cancel: () => undefined } } as unknown as Player;

  it('stands at the end when the last media file stops a little short of the timeline', async () => {
    const media = new FakeMedia();
    const timeline: Timeline = {
      version: 1, deck: { title: 't', hash: 'x' }, recorded: '2026-11-13T09:00:00.000Z', duration: 1000,
      media: [{ file: 'a.webm', type: 'audio/webm', video: false, start: 0, duration: 1000 }], pip: { corner: 'bottom-right', size: 0.18 },
      events: [{ t: 0, type: 'board', on: false }],
    };
    let ends = 0;
    const playback = new Playback(timeline, { navigation, player, media: media as unknown as HTMLMediaElement, apply: () => undefined, resetInk: () => undefined, onEnd: () => { ends += 1; } });
    await playback.play();
    expect(playback.playing).toBe(true);
    // The file ran out 50 ms before the stretch it covers: the browser says ended, the clock must agree.
    media.currentTime = 0.95;
    media.dispatchEvent(new Event('ended'));
    expect(playback.playing).toBe(false);
    expect(playback.ended).toBe(true);
    expect(playback.time).toBe(1000);
    expect(ends).toBe(1);
    // A seek leaves the end behind.
    playback.seek(200);
    expect(playback.ended).toBe(false);
    expect(playback.time).toBe(200);
    playback.dispose();
  });
});

describe('the recordings folder', () => {
  let folder: string;
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  it('indexes the timelines it holds, checks names and keeps the preview from reloading on them', async () => {
    folder = mkdtempSync(join(tmpdir(), 'zoomdown-rec-'));
    const recordings = join(folder, 'recordings');
    mkdirSync(recordings);
    const timeline: Timeline = { version: 1, deck: { title: 'Deck', hash: 'x' }, recorded: '2026-11-13T09:05:00.000Z', duration: 1234, media: [{ file: 'a.webm', type: 'video/webm', video: true, start: 0, duration: 1234 }], pip: { corner: 'bottom-right', size: 0.25 }, events: [] };
    writeFileSync(join(recordings, 'a.json'), JSON.stringify(timeline));
    writeFileSync(join(recordings, 'a.webm'), 'x');
    writeFileSync(join(recordings, 'notes.json'), '{"not":"a timeline"}');
    const index = await buildIndex(recordings);
    // A camera-lane file with a picture is the camera's, with the voice; no screen was filmed.
    expect(index.recordings).toEqual([{ name: 'a', title: 'Deck', recorded: '2026-11-13T09:05:00.000Z', duration: 1234, media: 'a.webm', video: true, voice: true, camera: true, screen: false, parts: 1 }]);
    // A talk recorded with the microphone refused: its camera-lane file is silence, so no voice.
    writeFileSync(join(recordings, 'b.json'), JSON.stringify({ ...timeline, recorded: '2026-11-13T10:00:00.000Z', media: [{ file: 'b.webm', type: 'audio/webm', video: false, start: 0, duration: 1234, voice: false }] }));
    writeFileSync(join(recordings, 'b.webm'), 'x');
    const both = await buildIndex(recordings);
    expect(both.recordings.find((entry: { name: string }) => entry.name === 'b')).toMatchObject({ voice: false, camera: false });
    expect(recordingFiles('a', ['a.json', 'a.webm', 'a.video.webm', 'ab.json', 'index.json'])).toEqual(['a.json', 'a.webm', 'a.video.webm']);
    expect(NAME.test('talk-2026-11-13-0905')).toBe(true);
    expect(NAME.test('../etc')).toBe(false);
    expect(isRecordingFile(join(folder, 'recordings', 'a.webm'))).toBe(true);
    expect(isRecordingFile(join(folder, 'slides.zd'))).toBe(false);
    expect(deckFolderFor(`${folder}/slides.zd`, [folder], '/x')).toBe(folder);
    expect(deckFolderFor(`${folder}/`, [folder], '/x')).toBe(folder);
    expect(deckFolderFor('/elsewhere/slides.zd', [folder], '/x')).toBeNull();
  });

  it('indexes the talks kept as bundles, names their file, and closes a bundle cut short on the way', async () => {
    folder = mkdtempSync(join(tmpdir(), 'zoomdown-rec-'));
    const recordings = join(folder, 'recordings');
    const timeline: Timeline = { version: 1, deck: { title: 'Deck', hash: 'x' }, recorded: '2026-11-14T09:05:00.000Z', duration: 2000, media: [{ file: 'b.webm', type: 'video/webm', video: true, start: 0, duration: 2000 }], pip: { corner: 'bottom-right', size: 0.25 }, events: [] };
    const writer = await BundleWriter.open(join(recordings, 'b.zip'), 'b.json');
    await writer.putFile('b.webm', Buffer.from('media'));
    await writer.putFile('b.json', Buffer.from(JSON.stringify(timeline)));
    await writer.finish();
    // A second talk whose server went away mid-way, with a draft in its journal.
    const cut = await BundleWriter.open(join(recordings, 'c.zip'), 'c.json');
    await cut.begin('c.webm');
    await cut.write(Buffer.from('some media'));
    await cut.draft({ ...timeline, recorded: '2026-11-14T10:00:00.000Z', duration: 700, media: [{ file: 'c.webm', type: 'audio/webm', video: false, start: 0, duration: 700 }] });
    await cut.release();
    // A plain-file talk from an earlier version sits beside them, and a plain file shadowed by a bundle of the same name is ignored.
    writeFileSync(join(recordings, 'a.json'), JSON.stringify({ ...timeline, recorded: '2026-11-13T09:05:00.000Z', media: [] }));
    writeFileSync(join(recordings, 'b.json'), '{"version":1,"events":[],"deck":{"title":"stale"}}');
    const index = await buildIndex(recordings);
    expect(index.recordings.map((entry) => [entry.name, entry.file ?? null, entry.title, entry.duration, entry.video])).toEqual([
      ['a', null, 'Deck', 2000, false],
      ['b', 'b.zip', 'Deck', 2000, true],
      ['c', 'c.zip', 'Deck', 700, false],
    ]);
    expect(existsSync(join(recordings, 'c.zip.journal'))).toBe(false);
    expect(recordingFiles('b', ['b.zip', 'b.zip.journal', 'b.json', 'b.video.webm', 'bc.zip', 'index.json'])).toEqual(['b.zip', 'b.zip.journal', 'b.json', 'b.video.webm']);
    expect(mediaFileName('talk', 'video/webm', 1)).toBe('talk.webm');
    expect(mediaFileName('talk', 'audio/mp4', 3)).toBe('talk.part3.m4a');
  });
});
