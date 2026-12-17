import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TALK_MINUTES, TalkTimer, TimerView, sanitizeTalkMinutes, timeLeft, timerNotice, type TimerReading } from '../src/player/timer';
import { actionFor, defaultSettings, loadSettings, saveSettings } from '../src/player/settings';

const MINUTE = 60000;

describe('the talk timer', () => {
  it('starts, pauses and resumes, counting only the time it runs', () => {
    const timer = new TalkTimer();
    expect(timer.on).toBe(false);
    expect(timer.toggle(1000)).toBe('started');
    expect(timer.running).toBe(true);
    expect(timer.elapsed(1000 + 5 * MINUTE)).toBe(5 * MINUTE);
    expect(timer.toggle(1000 + 5 * MINUTE)).toBe('paused');
    expect(timer.on).toBe(true);
    expect(timer.elapsed(1000 + 60 * MINUTE)).toBe(5 * MINUTE);
    expect(timer.toggle(1000 + 60 * MINUTE)).toBe('resumed');
    expect(timer.elapsed(1000 + 62 * MINUTE)).toBe(7 * MINUTE);
  });

  it('fills its bar over the talk and stays full past the end', () => {
    const timer = new TalkTimer();
    timer.toggle(0);
    expect(timer.fraction(25 * MINUTE, 50 * MINUTE)).toBe(0.5);
    expect(timer.fraction(70 * MINUTE, 50 * MINUTE)).toBe(1);
  });

  it('goes back to off on a reset', () => {
    const timer = new TalkTimer();
    timer.toggle(0);
    timer.reset();
    expect(timer.on).toBe(false);
    expect(timer.elapsed(10 * MINUTE)).toBe(0);
    expect(timer.toggle(10 * MINUTE)).toBe('started');
  });

  it('keeps its state through a reload, running or paused, and ignores corrupt states', () => {
    const timer = new TalkTimer();
    timer.toggle(0);
    const running = new TalkTimer();
    running.restore(timer.state());
    expect(running.running).toBe(true);
    expect(running.elapsed(3 * MINUTE)).toBe(3 * MINUTE);
    timer.toggle(4 * MINUTE);
    const paused = new TalkTimer();
    paused.restore(JSON.parse(JSON.stringify(timer.state())));
    expect(paused.running).toBe(false);
    expect(paused.elapsed(40 * MINUTE)).toBe(4 * MINUTE);
    for (const corrupt of [null, 'x', { elapsed: -1, since: null }, { elapsed: 5 }, { elapsed: 5, since: 'now' }]) {
      const fresh = new TalkTimer();
      fresh.restore(corrupt);
      expect(fresh.on).toBe(false);
    }
    timer.reset();
    expect(timer.state()).toBeNull();
  });

  it('says what it did in a few words', () => {
    expect(timerNotice('started', 0, 50 * MINUTE)).toBe('Timer started (50 minutes)');
    expect(timerNotice('paused', 18 * MINUTE, 50 * MINUTE)).toBe('Timer paused (32 minutes left)');
    expect(timerNotice('resumed', 49 * MINUTE, 50 * MINUTE)).toBe('Timer resumed (1 minute left)');
    expect(timerNotice('reset', 0, 50 * MINUTE)).toBe('Timer reset');
    expect(timeLeft(49.8 * MINUTE, 50 * MINUTE)).toBe('less than a minute left');
    expect(timeLeft(50.5 * MINUTE, 50 * MINUTE)).toBe('time is up');
    expect(timeLeft(53.2 * MINUTE, 50 * MINUTE)).toBe('3 minutes over');
  });

  it('takes whole minutes within range for the length, else the default of 50', () => {
    expect(DEFAULT_TALK_MINUTES).toBe(50);
    expect(sanitizeTalkMinutes(45)).toBe(45);
    expect(sanitizeTalkMinutes(12.6)).toBe(13);
    expect(sanitizeTalkMinutes(0)).toBe(1);
    expect(sanitizeTalkMinutes(10000)).toBe(600);
    expect(sanitizeTalkMinutes('50')).toBe(50);
    expect(sanitizeTalkMinutes(Number.NaN)).toBe(50);
  });
});

describe('the timer in the progress bar', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    sessionStorage.clear();
  });
  afterEach(() => vi.useRealTimers());

  /** A timer view and the readings it gave the progress bar, the last one first. */
  function view(persist = true) {
    const readings: Array<TimerReading | null> = [];
    const timer = new TimerView(50, persist, (reading) => readings.unshift(reading));
    return { timer, readings };
  }

  it('gives the bar its reading every second while running, hands it back to the stops while paused, and fades its notice out', () => {
    const { timer, readings } = view();
    timer.refresh();
    expect(readings[0]).toBeNull();
    timer.toggle();
    expect(readings[0]).toEqual({ share: 0, left: '50 minutes left' });
    expect(timer.notice.textContent).toBe('Timer started (50 minutes)');
    expect(timer.notice.classList.contains('shown')).toBe(true);
    vi.advanceTimersByTime(5 * MINUTE);
    expect(readings[0]).toEqual({ share: 0.1, left: '45 minutes left' });
    expect(timer.notice.classList.contains('shown')).toBe(false);
    timer.toggle();
    expect(timer.notice.textContent).toBe('Timer paused (45 minutes left)');
    expect(readings[0]).toBeNull();
    const count = readings.length;
    vi.advanceTimersByTime(5 * MINUTE);
    expect(readings.length).toBe(count);
    timer.lengthMinutes = 10;
    expect(readings[0]).toBeNull();
    timer.toggle();
    expect(timer.notice.textContent).toBe('Timer resumed (5 minutes left)');
    expect(readings[0]).toEqual({ share: 0.5, left: '5 minutes left' });
    timer.reset();
    expect(readings[0]).toBeNull();
    timer.dispose();
  });

  it('picks up after a reload of the page, but not in a page that embeds decks', () => {
    const first = view();
    first.timer.toggle();
    first.timer.dispose();
    vi.advanceTimersByTime(10 * MINUTE);
    const reloaded = view();
    expect(reloaded.readings).toEqual([]);
    reloaded.timer.refresh();
    expect(reloaded.readings[0]).toEqual({ share: 0.2, left: '40 minutes left' });
    reloaded.timer.dispose();
    const embedded = view(false);
    embedded.timer.refresh();
    expect(embedded.readings[0]).toBeNull();
    // Paused before the reload, it stays paused, and the bar follows the stops.
    sessionStorage.clear();
    const paused = view();
    paused.timer.toggle();
    paused.timer.toggle();
    const after = view();
    after.timer.refresh();
    expect(after.timer.timer.on).toBe(true);
    expect(after.readings[0]).toBeNull();
  });
});

describe('the timer keys', () => {
  beforeEach(() => localStorage.clear());

  it('starts or pauses with T and resets with Shift+T, and keeps the length of the talk', () => {
    const settings = defaultSettings();
    expect(actionFor(settings, 't')).toBe('timer');
    expect(actionFor(settings, 'Shift+t')).toBe('timerReset');
    expect(settings.talkMinutes).toBe(50);
    settings.talkMinutes = 45;
    saveSettings(settings);
    expect(loadSettings().talkMinutes).toBe(45);
  });

  it('gives settings saved before the timer its keys, unless they gave T to another action', () => {
    const saved = defaultSettings() as unknown as { bindings: Record<string, string[]> };
    delete saved.bindings.timer;
    delete saved.bindings.timerReset;
    localStorage.setItem('zoomdown:settings', JSON.stringify(saved));
    expect(actionFor(loadSettings(), 't')).toBe('timer');
    saved.bindings.replay = ['a', 't'];
    localStorage.setItem('zoomdown:settings', JSON.stringify(saved));
    const loaded = loadSettings();
    expect(actionFor(loaded, 't')).toBe('replay');
    expect(loaded.bindings.timer).toEqual([]);
    expect(actionFor(loaded, 'Shift+t')).toBe('timerReset');
  });
});
