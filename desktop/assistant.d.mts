/** Types of the windows the desktop app lends to AI assistants (assistant.mjs), for the tests. */
export const PARTITION: string;
export function allowedUrl(url: string): boolean;
export function allowedCommand(method: string, params?: Record<string, unknown>): boolean;
export function startAssistantRelay(options: { BrowserWindow: unknown; session: unknown; version: string; log?: (text: string) => void; path?: string }): Promise<{ path: string; closeWindows(): void; close(): void } | null>;
