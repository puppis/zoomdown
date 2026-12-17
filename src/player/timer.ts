/**
 * The talk timer. While it runs, the player's progress bar, which otherwise follows the stops,
 * fills up as the talk's time passes instead; paused, the bar follows the stops again. The presenter starts and pauses it with a key; a
 * short line of small text says so and fades out. Nothing else shows, so that the audience is
 * not distracted by it.
 */

/** The talk's length when the settings say nothing, in minutes. */
export const DEFAULT_TALK_MINUTES = 50;
/** The lengths the settings accept, in minutes. */
export const MIN_TALK_MINUTES = 1;
export const MAX_TALK_MINUTES = 600;

/** A talk length read from the settings: whole minutes within the accepted range, else the default. */
export function sanitizeTalkMinutes(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_TALK_MINUTES;
  return Math.min(MAX_TALK_MINUTES, Math.max(MIN_TALK_MINUTES, Math.round(value)));
}

/** What a press of the timer key did. */
export type TimerChange = 'started' | 'resumed' | 'paused';

/** The timer's state, as kept in the page's session storage so that a reload (a save, say) keeps it. */
export interface TimerState {
  /** Milliseconds counted before the current run. */
  elapsed: number;
  /** When the current run began (milliseconds since the epoch), or null while paused. */
  since: number | null;
}

/**
 * The time counted: off until the first start, then running or paused; a reset turns it off again.
 * Times are milliseconds since the epoch, so that a state saved before a reload stays right after it.
 */
export class TalkTimer {
  private _elapsed = 0;
  private _since: number | null = null;
  private _on = false;

  /** Whether the timer was started since the last reset: the bar shows while it is. */
  get on(): boolean {
    return this._on;
  }

  get running(): boolean {
    return this._since !== null;
  }

  /** The time counted, in milliseconds. */
  elapsed(now: number): number {
    return this._elapsed + (this._since === null ? 0 : Math.max(0, now - this._since));
  }

  /** Start the timer, pause it, or resume it. */
  toggle(now: number): TimerChange {
    if (this._since !== null) {
      this._elapsed = this.elapsed(now);
      this._since = null;
      return 'paused';
    }
    const change = this._on ? 'resumed' : 'started';
    this._on = true;
    this._since = now;
    return change;
  }

  /** Turn the timer off, back to no time counted. */
  reset(): void {
    this._elapsed = 0;
    this._since = null;
    this._on = false;
  }

  /** The share of the talk's length gone by, from 0 to 1. */
  fraction(now: number, lengthMs: number): number {
    return lengthMs > 0 ? Math.min(1, this.elapsed(now) / lengthMs) : 1;
  }

  state(): TimerState | null {
    return this._on ? { elapsed: this._elapsed, since: this._since } : null;
  }

  restore(state: unknown): void {
    this.reset();
    if (!state || typeof state !== 'object') return;
    const { elapsed, since } = state as Partial<TimerState>;
    if (typeof elapsed !== 'number' || !Number.isFinite(elapsed) || elapsed < 0) return;
    if (since !== null && (typeof since !== 'number' || !Number.isFinite(since))) return;
    this._elapsed = elapsed;
    this._since = since;
    this._on = true;
  }
}

/** A number of minutes in words: "1 minute", "32 minutes". */
function minutes(count: number): string {
  return `${count} minute${count === 1 ? '' : 's'}`;
}

/** What is left of the talk, or how far past its end it is, in words. */
export function timeLeft(elapsedMs: number, lengthMs: number): string {
  const left = lengthMs - elapsedMs;
  if (left > 0) {
    const count = Math.round(left / 60000);
    return count < 1 ? 'less than a minute left' : `${minutes(count)} left`;
  }
  const over = Math.floor(-left / 60000);
  return over < 1 ? 'time is up' : `${minutes(over)} over`;
}

/** The line shown when the timer key is pressed: "Timer started (50 minutes)", "Timer paused (32 minutes left)". */
export function timerNotice(change: TimerChange | 'reset', elapsedMs: number, lengthMs: number): string {
  if (change === 'reset') return 'Timer reset';
  if (change === 'started' && elapsedMs === 0) return `Timer started (${minutes(Math.round(lengthMs / 60000))})`;
  return `Timer ${change} (${timeLeft(elapsedMs, lengthMs)})`;
}

const STORAGE_KEY = 'zoomdown:talk-timer';
/** How long the notice stays before it fades out, in milliseconds. */
const NOTICE_MS = 1800;

/** What the progress bar shows of the timer: the share of the talk gone by, and the time left in words. */
export interface TimerReading {
  share: number;
  left: string;
}

/**
 * The timer, its notice on the stage, and what it gives the progress bar: `show` is called with a
 * reading every second while the timer runs, and with null when it pauses or is reset, so that the
 * bar follows the stops again.
 */
export class TimerView {
  readonly timer = new TalkTimer();
  /** The line of small text, which goes in the stage. */
  readonly notice: HTMLElement;
  private _lengthMs: number;
  private _tick: number | null = null;
  private _noticeTimer: number | null = null;

  /**
   * `lengthMinutes` is the talk's length; `persist` keeps the timer through a reload of the page
   * (the standalone player; a page embedding several decks would share one timer among them).
   * Nothing is shown until `refresh`, once the progress bar exists.
   */
  constructor(lengthMinutes: number, private readonly _persist: boolean, private readonly _show: (reading: TimerReading | null) => void) {
    this._lengthMs = sanitizeTalkMinutes(lengthMinutes) * 60000;
    this.notice = document.createElement('div');
    this.notice.className = 'timer-notice';
    this.notice.setAttribute('role', 'status');
    if (this._persist) {
      try {
        this.timer.restore(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null'));
      } catch {
        /* storage unavailable or corrupt: the timer starts off */
      }
    }
  }

  /** A new length for the talk, from the settings: the time already counted stays. */
  set lengthMinutes(value: number) {
    this._lengthMs = sanitizeTalkMinutes(value) * 60000;
    this.refresh();
  }

  /** Start, pause or resume, and say so. */
  toggle(): void {
    const now = Date.now();
    const change = this.timer.toggle(now);
    this._save();
    this.refresh();
    this._say(timerNotice(change, this.timer.elapsed(now), this._lengthMs));
  }

  /** Turn the timer off, and say so. */
  reset(): void {
    this.timer.reset();
    this._save();
    this.refresh();
    this._say(timerNotice('reset', 0, this._lengthMs));
  }

  dispose(): void {
    if (this._tick !== null) clearInterval(this._tick);
    if (this._noticeTimer !== null) clearTimeout(this._noticeTimer);
    this._tick = this._noticeTimer = null;
  }

  /** Show the timer's reading now, and tick every second while it runs (the bar moves a pixel every few seconds). */
  refresh(): void {
    const { timer } = this;
    const now = Date.now();
    this._show(timer.running ? { share: timer.fraction(now, this._lengthMs), left: timeLeft(timer.elapsed(now), this._lengthMs) } : null);
    if (timer.running && this._tick === null) this._tick = window.setInterval(() => this.refresh(), 1000);
    else if (!timer.running && this._tick !== null) {
      clearInterval(this._tick);
      this._tick = null;
    }
  }

  private _say(text: string): void {
    this.notice.textContent = text;
    this.notice.classList.add('shown');
    if (this._noticeTimer !== null) clearTimeout(this._noticeTimer);
    this._noticeTimer = window.setTimeout(() => {
      this._noticeTimer = null;
      this.notice.classList.remove('shown');
    }, NOTICE_MS);
  }

  private _save(): void {
    if (!this._persist) return;
    try {
      const state = this.timer.state();
      if (state) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage unavailable: the timer lasts as long as the page */
    }
  }
}
