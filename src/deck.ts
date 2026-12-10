/** Deck definitions: a deck as a program describes it, and the same with its defaults filled in. */
import type { Slide } from './slides';
import { PresenterConfig, type PresenterConfigOptions } from './runtime';

/** The proportions the camera fits, as a width and a height. */
export interface ViewportSize {
  width: number;
  height: number;
}

/** A deck as a program defines it: a title, a factory of slides, the presenter options, the colors and the viewport. */
export interface DeckDefinition {
  /** Title shown in the player outline and the browser tab. */
  title?: string;
  /** Return a fresh, unattached root slide. Called once per load. */
  deck: () => Slide | Promise<Slide>;
  /** Camera transitions and automatic stops for the whole deck. */
  presenter?: PresenterConfig | PresenterConfigOptions;
  /**
   * The deck's text color: the pen's Default color, and `ctx.foreground` for the slides written in
   * code. Text made in code is white unless it is given a color (manim-web's default), and the
   * default white background hides it: give it `ctx.foreground`, as [The color of text in
   * code](code-slides.html#the-color-of-text-in-code) explains. Defaults to black, `#000000`.
   */
  foreground?: string;
  /** The color behind the slides. Defaults to white, `#FFFFFF`. */
  background?: string;
  /** Presentation viewport proportions; the camera fits slides into this rectangle. */
  viewport?: ViewportSize;
  /** Open the slide outline when the player starts. */
  showOutline?: boolean;
  /** URL of the folder the deck's files are loaded from, where recordings of talks are kept. */
  base?: string | null;
  /** The deck's own file, when the page that loaded it knows it: the player's Export builds the deck as a web page from it, where a preview server serves it. */
  file?: DeckFile | null;
}

/** The file a deck was loaded from: a Markdown file, a PDF or a module, and for a module the named export shown. */
export interface DeckFile {
  url: string;
  scene?: string | null;
}

/** A deck definition with every default filled in, as `defineDeck` returns it. */
export interface ResolvedDeck {
  title: string;
  deck: () => Slide | Promise<Slide>;
  presenter: PresenterConfig;
  foreground: string;
  background: string;
  viewport: ViewportSize;
  showOutline: boolean;
  base: string | null;
  file?: DeckFile | null;
}

/** Normalize a deck definition, applying defaults. */
export function defineDeck(definition: DeckDefinition): ResolvedDeck {
  if (typeof definition.deck !== 'function') throw new TypeError('defineDeck requires a deck() factory');
  const presenter =
    definition.presenter instanceof PresenterConfig ? definition.presenter : new PresenterConfig(definition.presenter ?? {});
  const viewport = definition.viewport ?? { width: 16, height: 9 };
  if (!(viewport.width > 0) || !(viewport.height > 0)) throw new Error('viewport dimensions must be positive');
  return {
    title: definition.title ?? 'ZoomDown',
    deck: definition.deck,
    presenter,
    foreground: definition.foreground ?? '#000000',
    background: definition.background ?? '#FFFFFF',
    viewport: { width: viewport.width, height: viewport.height },
    showOutline: Boolean(definition.showOutline),
    base: definition.base ?? null,
    file: definition.file ?? null,
  };
}
