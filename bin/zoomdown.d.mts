/** Types of the command's module, for the tests and the desktop app. */
export function parseArgs(argv: string[]): Record<string, unknown>;
export function stripNotes(text: string): string;
export function resolveDeckPath(path: string): string;
/** The extensions of markup files: `.zd`, then the Markdown ones decks had before it. */
export const MARKUP_EXTENSIONS: string[];
export function deckKind(deckPath: string): 'markdown' | 'pdf' | 'module' | 'slajdomat' | null;
/** The manifest of a Slajdomat presentation given by its folder, its index.html or its manifest.json; null otherwise. */
export function slajdomatManifestPath(path: string): string | null;
export const LIBRARY_KINDS: ReadonlyArray<{ key: string; folder: string | null; modules: boolean }>;
export function deckFolders(deckPath: string): Promise<{ paths: string[]; artworks: string[]; fonts: string[]; effects: string[]; charts: string[]; languages: string[]; codeThemes: string[]; themes: string[]; slides: string[]; directives: string[]; components: string[]; transitions: string[]; all: string[]; extended: string[] }>;
/** The settings of a Markdown deck on disk: its front matter over the files it extends, paths absolute; the Markdown with its front matter blank; the files extended. */
export function deckSettings(deckPath: string): Promise<{ settings: import('../src/markup/frontmatter.mjs').DeckSettings; body: string; extended: string[] }>;
/** What a preview reloads for: the files the deck's pages opened since the last reload, its source and the files it extends, its library folders and --watch paths. */
export class ReloadWatch {
  constructor(options: { deckPath: string; extra?: string[] });
  readonly deckPath: string;
  readonly base: Set<string>;
  readonly opened: Set<string>;
  readonly libraries: string[];
  load(): Promise<ReloadWatch>;
  open(url: string | undefined): string | null;
  concerns(file: string): boolean;
  reset(): Promise<ReloadWatch>;
}
/** Whether a preview ignores a change to a file in a watched folder: packages, Git files, exports, by its path below the root that holds it. */
export function ignoredByPreview(file: string, roots: string[]): boolean;
/** Where Vite keeps its dependency cache: null for the package's own folder where it may be written, else a folder of the user's cache. */
export function viteCacheDir(root?: string, platform?: string, env?: Record<string, string | undefined>, home?: string): string | null;
export function startPreview(options: Record<string, unknown>): Promise<{ server: unknown; url: string; port: number; deckPath: string; kind: string; watchRoots: string[] }>;
/** Build a deck into a static folder, or with `oneFile` into one `offline.html`; resolves with the page written and the files of the deck's folder left out. Throws on errors. */
export function buildDeck(options: Record<string, unknown>): Promise<{ target: string; leftOut: string[] }>;
/** The names a deck uses for its files (in the parsed deck, its settings, its code and pages), and whether they name a file. */
export class FileNames {
  addText(text: string, scripted?: boolean): void;
  addValue(value: unknown): void;
  mentions(file: { key: string; inside: string }): boolean;
}
/** The files of a deck folder that may travel with an export, as absolute paths; links are followed. */
export function collectAssets(deckDir: string): Promise<string[]>;
/** The existing files inside `root` that a web page of the deck loads by a relative path. */
export function pageReferences(page: string, root: string): Promise<string[]>;
/** The editor found for source lines when none is named: a function giving the spec at each opening, with the editors found. */
export function automaticEditor(options?: { platform?: string; home?: string; env?: Record<string, string | undefined> }): Promise<(((() => string | null) & { choices: Array<{ key: string; name: string; spec: string; keys: boolean }> }) | null)>;
export function previewOf(deckPath: string, since: number, options?: { timeout?: number; list?: () => Array<{ port: number; pid: number; roots: string[]; deck: string | null; editor: string | null; started: number }>; interval?: number }): Promise<{ port: number; pid: number; roots: string[]; deck: string | null; editor: string | null; started: number } | null>;
