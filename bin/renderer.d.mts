/** Types of the deck drawn for AI assistants (renderer.mjs), for the tests. */
export const SKILL_SCRIPTS: string;
export const BASE_WIDTH: number;
export const MAX_WIDTH: number;
export const CHANGED: number;
export function findChrome(options?: { given?: string | null; env?: Record<string, string | undefined>; home?: string; platform?: string; exists?: (path: string) => boolean }): string | null;
export function removeOldFolders(prefixes?: string[], folder?: string, now?: number): void;
export function reloadedUnder(error: unknown): boolean;
export function stopLabel(stop: { number: number; slide: string; view: number }): string;
export function sheetGrid(count: number, per: number): { columns: number; rows: number };
export class DeckSession {
  constructor(deckPath: string, options?: Record<string, unknown>);
  deckPath: string;
  open(): Promise<void>;
  close(): Promise<void>;
}
