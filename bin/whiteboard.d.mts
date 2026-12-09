import type { Plugin } from 'vite';

/** The end of a whiteboard file's name, after the deck's own name without its extension. */
export const BOARD_SUFFIX: string;
/** The whiteboard file of the deck at `deck` (its URL under the server, or a path); null for a deck not served from `roots`. */
export function boardFileFor(deck: string, roots: string[], root: string): string | null;
/** Whether a file is a deck's whiteboard, which the player writes itself: saving one reloads nothing. */
export function isBoardFile(file: string): boolean;
/** Serves `/__zoomdown/whiteboard` (read, save and remove a deck's whiteboard) for the decks under `roots`. */
export function boardStore(options?: { roots?: string[]; limit?: number }): Plugin;
