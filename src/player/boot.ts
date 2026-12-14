/**
 * Load a deck definition, run its program once to record clips, and start
 * the interactive player.
 */
import { defineDeck, type DeckDefinition, type ResolvedDeck } from '../deck';
import { Presenter, type NavigationData, type ProgressEvent } from '../runtime';
import { Player } from './player';
import { PlayerUI } from './ui';
import { renderPixelRatio, type Feature } from './settings';
import { loadMarkupDeck } from '../markup/deck';
import type { SlideNamespace } from '../markup/slide';
import { drawingError, Stage } from './stage';
import { SlidePictures } from './pictures';
import { LinkLayer } from './links';
import { HoverLayer } from './hover';
import { IframeLayer } from './iframes';
import { VideoClip } from '../video';
import { loadDefaultFonts } from '../fonts';
import { RASTER_STATS } from '../markup/text';
import type { Bookmark } from '../position';
import { RasterImage } from '../raster';
import { PageImage, pdfDeck } from '../pdfdeck';
import { PadLink, padLinkAvailable, padRoom } from './pad';
import { EditorSync, editorSyncAvailable } from './sync';
import { askServer } from './server';

/** How `runDeck` builds the page: the host element, embedding, the URL, logging and the feature flags. */
export interface RunDeckOptions {
  /** Element that receives the player page. Defaults to `document.body`. */
  host?: HTMLElement;
  /** Honour `#step=` and `?resume=` from the page location. Defaults to true. */
  useLocation?: boolean;
  /** Console progress reporting while slides prepare. Defaults to true. */
  log?: boolean;
  /**
   * The player is one element of a larger page: it fills its host, leaves the document's title,
   * colors and styles alone, and reads keys only while it has the focus. Defaults to false.
   */
  embedded?: boolean;
  /** Show the frame and dots of the slides drawn for their design (`debug`); exports leave them out. Defaults to true. */
  guides?: boolean;
  /** Features to leave out, as `{ camera: false, record: false }`; everything is on by default. */
  features?: Partial<Record<Feature, boolean>>;
}

/** What `runDeck` returns: the player, the presenter, the stage and a way to stop them. */
export interface RunningDeck {
  presenter: Presenter;
  player: Player;
  stage: Stage;
  ui: PlayerUI;
  navigation: NavigationData;
  /** Take the player out of the page: its elements, listeners and rendering resources. */
  destroy: () => void;
}

/** The stages shown on this page: each one redraws when a video or an image decodes. */
const stages = new Set<Stage>();

/** The slide a link names: a markup slide by its ID, a PDF placed in a slide by its ID (its first page), or any slide by its name. */
function slideNamed(navigation: NavigationData, wanted: string): NavigationData['slides'][number] | undefined {
  const byKey = navigation.slides.find((candidate) => candidate.key === `markup:${wanted}`);
  if (byKey) return byKey;
  const target = navigation.targets?.[wanted];
  if (target !== undefined) return navigation.slides.find((candidate) => candidate.id === target);
  return navigation.slides.find((candidate) => candidate.name === wanted);
}

/** The clip a `#step=N` or `#slide=id` hash points at (see `slideNamed`), or null. */
function clipForHash(hash: string, navigation: NavigationData, player: Player): number | null {
  const step = hash.match(/^#step=(\d+)$/);
  if (step) return Number(step[1]) - 1;
  const slideLink = hash.match(/^#slide=(.+)$/);
  if (!slideLink) return null;
  const slide = slideNamed(navigation, decodeURIComponent(slideLink[1]));
  const first = slide ? player.firstEntry(slide.id) : -1;
  return first >= 0 ? first : null;
}

/** The share of the loading done, for the bar: the slides are prepared, then the presentation is recorded. */
function progressShare(event: ProgressEvent): { index: number; total: number } | null {
  const total = event.total ?? 0;
  if (event.phase === 'build' || event.phase === 'visit') return { index: event.index ?? 0, total };
  if (event.phase === 'prepared') return { index: total, total };
  return null;
}

function progressMessage(event: ProgressEvent): string | null {
  if (event.phase === 'build') {
    const label = event.id !== undefined ? ` ${typeof event.id === 'string' ? `id="${event.id}"` : `#${event.id}`} "${event.name}"` : '';
    return `Preparing slide ${event.index}/${event.total}${label}`;
  }
  if (event.phase === 'prepared') return `Prepared ${event.total} slides; recording the presentation…`;
  if (event.phase === 'visit') return `Recording slide ${event.index}/${event.total} "${event.name}"`;
  if (event.phase === 'traversed') return null;
  return null;
}

/** Resolve the clip a saved bookmark refers to, falling back to surviving ancestors. */
export function resumedClip(position: Bookmark | null, navigation: NavigationData): number | null {
  if (!position || typeof position.key !== 'string' || !Number.isInteger(position.step)) return null;
  const parents = Array.isArray(position.ancestors) ? position.ancestors.filter((key) => typeof key === 'string') : [];
  for (const key of [position.key, ...parents]) {
    const slide = navigation.slides.find((item) => item.key === key);
    const choices = slide ? navigation.clips.flatMap((clip, index) => (clip.slide === slide.id ? [index] : [])) : [];
    if (choices.length) {
      return choices[key === position.key ? Math.min(Math.max(position.step, 0), choices.length - 1) : 0];
    }
  }
  return navigation.clips.length ? 0 : null;
}

/** Build the page, record the deck and start playback. */
export async function runDeck(definition: DeckDefinition | ResolvedDeck, options: RunDeckOptions = {}): Promise<RunningDeck> {
  const deck = 'presenter' in definition && definition.presenter && 'transitionTime' in (definition.presenter as object) && 'title' in definition && typeof definition.title === 'string' && 'background' in definition
    ? (definition as ResolvedDeck)
    : defineDeck(definition as DeckDefinition);
  const host = options.host ?? document.body;
  const embedded = options.embedded ?? false;
  // A page that holds the player as one of its elements keeps its own URL and history.
  const useLocation = options.useLocation ?? !embedded;
  const log = options.log ?? true;
  // Whether this page may save, render and export through the preview server: on this computer only.
  await askServer();
  const ui = new PlayerUI(host, deck, { useLocation, embedded, features: options.features });
  const abort = new AbortController();
  const signal = abort.signal;
  const started = performance.now();
  const rendering = ui.settings.rendering;
  let stage: Stage;
  try {
    stage = new Stage(ui.stageHost, {
      background: deck.background,
      viewportAspect: deck.viewport.width / deck.viewport.height,
      antialias: rendering.antialias,
      pixelRatio: renderPixelRatio(rendering),
      fewerPixelsMoving: rendering.fewerPixelsMoving,
    });
  } catch (error) {
    // The stage draws with WebGL: a browser that refuses it gets told how to allow it, not a page that loads for ever.
    ui.showError(drawingError(error));
    throw error;
  }
  await loadDefaultFonts();
  const presenter = new Presenter({
    config: deck.presenter,
    viewportAspect: deck.viewport.width / deck.viewport.height,
    foreground: deck.foreground,
    progress: (event) => {
      const share = progressShare(event);
      if (share) ui.setLoading(share);
      const message = progressMessage(event);
      if (message && log) console.info(`[zoomdown] [+${((performance.now() - started) / 1000).toFixed(1)}s] ${message}`);
    },
  });
  presenter.guides = options.guides ?? true;
  stage.attach(presenter);
  const links = new LinkLayer(ui.stageHost, stage, presenter);
  const iframes = new IframeLayer(ui.stageHost, stage, presenter);
  iframes.onPageKey = (event) => ui.pageKey(event);
  stage.afterRender.push(() => links.update(), () => iframes.update());
  try {
    const root = await deck.deck();
    await presenter.play(root);
  } catch (error) {
    ui.showError(error instanceof Error ? `${error.message}` : String(error));
    throw error;
  }
  const navigation = presenter.navigation();
  const player = new Player(stage, presenter, navigation);
  // Slides other than the one shown drawn from pictures of themselves, made in the background.
  const pictures = new SlidePictures(stage, presenter, rendering.antialias);
  pictures.enabled = rendering.slidePictures;
  stage.pictures = pictures;
  // Popups (`hover=`): an element shown while the pointer rests on what opens it, or after a tap on
  // it; only while the player rests at a stop, and recorded in a talk as the presenter opens them.
  const hover = new HoverLayer(ui.stageHost, stage, presenter);
  // A stop that loops (an element trembling, a video looping) replays itself over and over: no popup there.
  const resting = new Set(['paused', 'finished']);
  player.on('state', ({ state }) => {
    hover.still = resting.has(state);
  });
  player.on('navigate', () => hover.close());
  hover.onChange = (state) => ui.notePopup(state);
  hover.onShown = (open) => {
    pictures.held = open;
    if (!open) pictures.rest();
    ui.refreshPadFrame();
  };
  ui.onPopup = (state) => hover.show(state);
  ui.onPadTap = (x, y) => {
    hover.enabled = !ui.playingBack && !ui.boardOn;
    return hover.tap(x, y) !== null;
  };
  // Slides decoded after a settled state is shown must reach the screen, on every stage of the page.
  stages.add(stage);
  const players = new WeakMap<Stage, Player>();
  players.set(stage, player);
  let redraw: number | null = null;
  VideoClip.onUpdate = () => { for (const shown of stages) shown.render(); };
  const redrawLater = () => {
    if (redraw !== null) return;
    redraw = requestAnimationFrame(() => {
      redraw = null;
      for (const shown of stages) if (!players.get(shown)?.runner.running) shown.render();
    });
  };
  RasterImage.onUpdate = (image) => {
    // A picture decoded or a frame shown: the slide pictures holding it showed it otherwise.
    for (const shown of stages) shown.pictures?.forgetImage(image ?? null);
    redrawLater();
  };
  PageImage.onUpdate = redrawLater;
  // Text is redrawn at the screen's resolution whenever the camera comes to rest or the stage is resized.
  player.on('state', ({ state }) => {
    if (state === 'playing') stage.unrestText();
    else stage.refreshText();
  });
  // Every visible line is redrawn after a resize; wait for the window to settle rather than redraw on each step.
  let refresh: number | null = null;
  stage.afterResize.push(() => {
    if (refresh !== null) clearTimeout(refresh);
    refresh = window.setTimeout(() => {
      refresh = null;
      stage.refreshText();
    }, 150);
  });
  ui.bind(player, stage, navigation);
  // Under the preview or development server a tablet can pair with this page (settings, Tablet).
  if (useLocation && padLinkAvailable()) ui.connectPad(new PadLink(padRoom()));
  // There too, a whiteboard saved beside the deck comes back.
  if (useLocation) void ui.restoreBoard();
  // There, the editor and the player also follow each other: a line's stop, a stop's (or an element's) line.
  if (useLocation && editorSyncAvailable()) {
    const sync = new EditorSync(navigation, player);
    sync.listen();
    ui.editSource = (at) => {
      const location = at ? links.sourceAt(at.x, at.y) : null;
      void sync.open(location ?? undefined).then((problem) => {
        if (problem) ui.notice(problem);
      });
    };
  }
  if (log) console.info(`[zoomdown] [+${((performance.now() - started) / 1000).toFixed(1)}s] Ready: ${navigation.clips.length} clips; ${RASTER_STATS.count} text rasters in ${Math.round(RASTER_STATS.ms)} ms`);

  // The same-origin editing shell transfers a logical bookmark across reloads.
  const windowWithPosition = window as Window & { zoomdownPosition?: () => Bookmark | null };
  const position = () => {
    const current = player.index;
    const slide = navigation.slides.find((item) => item.id === navigation.clips[current]?.slide);
    if (!slide) return null;
    const ancestors: string[] = [];
    for (let parent = slide.parent; parent !== null; ) {
      const next = navigation.slides.find((item) => item.id === parent);
      if (!next) break;
      ancestors.push(next.key);
      parent = next.parent;
    }
    return {
      key: slide.key,
      ancestors,
      step: navigation.clips.slice(0, current).filter((clip) => clip.slide === slide.id).length,
      atEnd: player.atEnd,
    };
  };
  if (useLocation) windowWithPosition.zoomdownPosition = position;
  let resume: Bookmark | null = null;
  let hashStep: number | null = null;
  const storageKey = `zoomdown:${location.pathname}${location.search}`;
  if (useLocation) {
    try {
      resume = JSON.parse(new URLSearchParams(location.search).get('resume') ?? 'null');
    } catch {
      resume = null;
    }
    // A reload the preview server asks for after an edit restores the slide and step the page
    // stood at, saved just before it; a URL opened or reloaded by hand starts where its hash
    // says, or at the first stop.
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (resume === null && saved) resume = JSON.parse(saved) as Bookmark;
      sessionStorage.removeItem(storageKey);
    } catch {
      /* storage unavailable */
    }
    import.meta.hot?.on('vite:beforeFullReload', () => {
      try {
        const bookmark = position();
        if (bookmark) sessionStorage.setItem(storageKey, JSON.stringify(bookmark));
      } catch {
        /* storage unavailable */
      }
    });
    hashStep = clipForHash(location.hash, navigation, player);
    // A hash typed or pasted into the address bar of the open page moves the deck as a fresh load would.
    window.addEventListener('hashchange', () => {
      // A recording being played moves the deck itself; a hash changed meanwhile waits for the viewer to leave it.
      if (ui.playingBack) return;
      const index = clipForHash(location.hash, navigation, player);
      if (index !== null && index !== player.index) void player.goTo(index, false);
    }, { signal });
  }
  // `href=#slide=id` and `href=#step=N` on elements move within the deck instead of opening a page.
  links.navigate = (hash) => {
    const index = clipForHash(hash, navigation, player);
    if (index === null) return false;
    void player.goTo(index, false);
    return true;
  };
  // A tap (a press and release without movement) on an element with an href follows the link:
  // inside the deck by moving to the stop, elsewhere in a new tab. A drag over it still draws,
  // and the dot a tap would leave is taken back. A double-click still works as it did.
  const follow = (href: string): boolean => {
    if (href.startsWith('#')) return Boolean(links.navigate?.(href));
    window.open(href, '_blank', 'noopener,noreferrer');
    return true;
  };
  let tap: { x: number; y: number; at: number; href: string } | null = null;
  ui.stageHost.addEventListener('pointerdown', (event) => {
    tap = null;
    if (ui.playingBack || ui.drawingOn || event.button !== 0 || (event.target as Element | null)?.closest?.('iframe, button, select, input')) return;
    const href = links.linkAt(event.clientX, event.clientY);
    if (href) tap = { x: event.clientX, y: event.clientY, at: performance.now(), href };
  });
  document.addEventListener('pointerup', (event) => {
    const started = tap;
    tap = null;
    if (!started || event.button !== 0) return;
    if (performance.now() - started.at > 500 || Math.hypot(event.clientX - started.x, event.clientY - started.y) > 6) return;
    if (follow(started.href)) ui.dropTaps(1);
  }, { signal });
  ui.stageHost.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    // While drawing is on, links are inert and the pointer stays a pencil over them.
    ui.stageHost.classList.toggle('over-link', !ui.playingBack && !ui.drawingOn && !(event.buttons & 1) && links.linkAt(event.clientX, event.clientY) !== null);
    // A mouse resting on what opens a popup opens it; a stroke (a button held) changes nothing.
    if (event.pointerType !== 'mouse' || event.buttons & 1) return;
    hover.enabled = !ui.playingBack && !ui.boardOn;
    ui.stageHost.classList.toggle('over-hover', hover.move(event.clientX, event.clientY) && hover.enabled && !ui.drawingOn);
  });
  ui.stageHost.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse' || event.buttons & 1) return;
    hover.move(-1e6, -1e6);
    ui.stageHost.classList.remove('over-hover');
  });
  // A finger or a pencil on the page opens and closes a popup with a tap, and leaves no dot then; a stroke draws.
  let hoverTap: { x: number; y: number; at: number; pointer: number } | null = null;
  ui.stageHost.addEventListener('pointerdown', (event) => {
    hoverTap = event.pointerType !== 'mouse' && event.button === 0 && !ui.playingBack ? { x: event.clientX, y: event.clientY, at: performance.now(), pointer: event.pointerId } : null;
  });
  document.addEventListener('pointerup', (event) => {
    const started = hoverTap;
    hoverTap = null;
    if (!started || event.pointerId !== started.pointer) return;
    if (performance.now() - started.at > 500 || Math.hypot(event.clientX - started.x, event.clientY - started.y) > 6) return;
    hover.enabled = !ui.playingBack && !ui.boardOn;
    if (hover.tap(event.clientX, event.clientY)) ui.dropTaps(1);
  }, { signal });
  ui.stageHost.addEventListener('dblclick', (event) => {
    if (ui.playingBack || ui.drawingOn || event.button !== 0) return;
    const hash = links.deckLinkAt(event.clientX, event.clientY);
    if (hash && links.navigate?.(hash)) {
      event.preventDefault();
      ui.dropTaps();
    }
  });
  const restored = resumedClip(resume, navigation);
  const startClip = navigation.startSlide === null ? null : player.firstEntry(navigation.startSlide);
  const initial = restored ?? (startClip !== null && startClip >= 0 ? startClip : hashStep ?? 0);
  stage.fit();
  await player.goTo(initial >= 0 && initial < navigation.clips.length ? initial : 0, false);
  stage.refreshText();
  // `?render=<talk>&as=<name>`: the page renders the talk off the clock for the server instead of presenting (src/player/render.ts).
  if (useLocation) {
    const params = new URLSearchParams(location.search);
    const talk = params.get('render');
    if (talk) {
      const size = params.get('size') === 'display' ? 'display' : Number(params.get('size')) || 1080;
      const aspect = params.get('aspect');
      void ui.renderTalkOffline(talk, params.get('as') || `${talk}.video`, Number(params.get('fps')) || 30, size, aspect === 'deck' || aspect === 'wide' ? aspect : 'presented');
    }
  }
  let destroyed = false;
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    abort.abort();
    stages.delete(stage);
    if (useLocation && windowWithPosition.zoomdownPosition === position) delete windowWithPosition.zoomdownPosition;
    player.dispose();
    ui.dispose();
    links.dispose();
    iframes.dispose();
    stage.dispose();
  };
  return { presenter, player, stage, ui, navigation, destroy };
}

// ---------------------------------------------------------------------------
// A deck as one element of a larger page
// ---------------------------------------------------------------------------

/** What `mountDeck` shows: a deck definition, or the URL of a Markdown file (its settings in its front matter) or of a PDF. */
export type DeckSource = DeckDefinition | ResolvedDeck | string;

/** What `mountDeck` takes besides the deck: the element to mount into, the first stop, the features and the colors. */
export interface MountDeckOptions {
  /** Features to leave out, as `{ camera: false, record: false }`; everything is on by default. */
  features?: Partial<Record<Feature, boolean>>;
  /** Follow `#step=` in the page's URL and write it on every stop. Defaults to false: the page keeps its URL. */
  useLocation?: boolean;
  /** Console progress reporting while slides prepare. Defaults to false. */
  log?: boolean;
  /** The stop to show first: an index from 0, or a slide, by its id or its name as `DeckHandle.goTo` takes it; the deck's own start otherwise, and when nothing matches. */
  start?: number | string;
}

/**
 * The events a mounted deck emits, to listen to with `DeckHandle.on`: `stop` and `state`. Readiness
 * and errors have no event: `mountDeck` resolves once the deck is ready on its first stop, and
 * rejects when it cannot be shown (a file that cannot be read, or an error in the deck, which the
 * player then also shows in its place). A `<zoom-down>` element's `ready` resolves with the
 * handle, or with null when its deck could not be shown (the error goes to the console).
 */
export interface DeckEvents {
  /** The deck moved to a stop: its index from 0, the name of the slide it belongs to (its title, as the outline shows it), the step within that slide from 0, and the number of stops. */
  stop: { index: number; slide: string; step: number; total: number };
  /** The player's state changed: paused, playing, looping or finished. */
  state: { state: Player['state']; message: string };
}

/** A deck mounted in an element of the page, and the handle the page drives it with. */
export interface DeckHandle {
  readonly element: HTMLElement;
  readonly player: Player;
  readonly ui: PlayerUI;
  readonly stage: Stage;
  readonly navigation: NavigationData;
  /** The stop shown, from 0. */
  readonly index: number;
  /** How many stops the deck has. */
  readonly length: number;
  /** The slides, in outline order: their names, their nesting and the first stop of each. */
  readonly slides: ReadonlyArray<{ name: string; key: string; depth: number; first: number }>;
  /**
   * Show a stop by its index from 0, or the first stop of a slide: by its id (the `#id` of a
   * markup slide), else by its name, as the outline shows it (a markup slide's `title=`, else its
   * first heading; a code slide's class name by default). Rejects when nothing matches. `play` plays the
   * stop's animation from its start instead of showing its end at once.
   */
  goTo(target: number | string, play?: boolean): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
  home(): Promise<void>;
  replay(): Promise<void>;
  speed: number;
  toggleDrawing(on?: boolean): void;
  toggleWhiteboard(on?: boolean): void;
  toggleOutline(): void;
  fullscreen(): Promise<void>;
  /** Listen to `stop` or `state` (see `DeckEvents`); returns the function that removes the listener. */
  on<K extends keyof DeckEvents>(event: K, listener: (event: DeckEvents[K]) => void): () => void;
  /** Take the deck out of the page and free its resources. */
  destroy(): void;
}

/** Load a PDF or a Markdown file, the settings of its front matter and the files they name. */
async function loadSource(source: string): Promise<ResolvedDeck> {
  if (/\.json(\?|#|$)/.test(source)) throw new Error(`${source}: a deck is its Markdown file now; move the settings of this JSON file into the front matter at the top of the Markdown (between --- lines) and open the Markdown`);
  if (/\.pdf(\?|#|$)/i.test(source)) return pdfDeck({ url: source });
  return loadMarkupDeck({ url: source });
}

/**
 * Show a deck inside `host`, an element of a larger page, and return the handle that drives it.
 * The player fills the element (give it a size), leaves the rest of the page alone, and reads
 * keys only while it has the focus, which a click on the slides gives it. The promise resolves
 * once the deck is ready on its first stop, and rejects when the deck cannot be shown.
 */
export async function mountDeck(host: HTMLElement, source: DeckSource, options: MountDeckOptions = {}): Promise<DeckHandle> {
  const definition = typeof source === 'string' ? await loadSource(source) : source;
  const running = await runDeck(definition, {
    host,
    embedded: true,
    useLocation: options.useLocation ?? false,
    log: options.log ?? false,
    features: options.features,
  });
  const { player, ui, stage, navigation } = running;
  const depthOf = (id: number | null): number => {
    let depth = 0;
    for (let parent = id === null ? null : navigation.slides.find((slide) => slide.id === id)?.parent ?? null; parent !== null; depth++) {
      parent = navigation.slides.find((slide) => slide.id === parent)?.parent ?? null;
    }
    return depth;
  };
  const slides = navigation.slides.map((slide) => ({ name: slide.name, key: slide.key, depth: depthOf(slide.id), first: player.firstEntry(slide.id) }));
  const indexOf = (target: number | string): number | null => {
    if (typeof target === 'number') return Number.isInteger(target) && target >= 0 && target < navigation.clips.length ? target : null;
    const slide = slideNamed(navigation, target);
    const first = slide ? player.firstEntry(slide.id) : -1;
    return first >= 0 ? first : null;
  };
  if (options.start !== undefined) {
    const start = indexOf(options.start);
    if (start !== null) await player.goTo(start, false);
  }
  const handle: DeckHandle = {
    element: ui.root,
    player,
    ui,
    stage,
    navigation,
    get index() {
      return player.index;
    },
    get length() {
      return navigation.clips.length;
    },
    slides,
    async goTo(target, play = false) {
      const index = indexOf(target);
      if (index === null) throw new Error(`No stop ${JSON.stringify(target)} in this deck`);
      await player.goTo(index, play);
    },
    next: () => player.next(),
    previous: () => player.previous(),
    home: () => player.home(),
    replay: () => player.replay(),
    get speed() {
      return player.speed;
    },
    set speed(value: number) {
      player.speed = value;
    },
    toggleDrawing: (on) => ui.toggleDrawing(on),
    toggleWhiteboard: (on) => ui.toggleWhiteboard(on),
    toggleOutline: () => ui.toggleOutline(),
    fullscreen: () => ui.fullscreen(),
    on(event, listener) {
      if (event === 'stop') {
        return player.on('clipchange', ({ index }) => {
          const clip = navigation.clips[index];
          const slide = navigation.slides.find((candidate) => candidate.id === clip.slide);
          const step = navigation.clips.slice(0, index).filter((other) => other.slide === clip.slide).length;
          (listener as (event: DeckEvents['stop']) => void)({ index, slide: slide?.name ?? '', step, total: navigation.clips.length });
        });
      }
      return player.on('state', listener as (event: DeckEvents['state']) => void);
    },
    destroy: running.destroy,
  };
  return handle;
}
