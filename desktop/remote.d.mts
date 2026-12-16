/** Types of the desktop app's remote test page, for the tests. */
export const REMOTE_PAGE: string;
export function remotePage(previewUrl: string | null | undefined, packageRoot: string): { url: string } | { file: string };
export function isRemotePage(url: string, deckUrl: string): boolean;
