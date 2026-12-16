/** Types of the windows the desktop app lends to AI assistants (assistant.mjs), for the tests. */
export const PARTITION: string;
export function allowedUrl(url: string): boolean;
export function allowedCommand(method: string, params?: Record<string, unknown>): boolean;
export interface BorrowedWindows {
  handle(message: Record<string, unknown>): Promise<unknown>;
  close(): void;
}
export function assistantWindows(options: { BrowserWindow: unknown; session: unknown }): { connect(write: (message: unknown) => void): BorrowedWindows; closeAll(): void };
export const SCREENSHOT_WAIT: number;
export function pictureSize(params?: { clip?: { x: number; y: number; width: number; height: number; scale?: number } }, metrics?: { width?: number; height?: number; deviceScaleFactor?: number }): { clip: { x: number; y: number; width: number; height: number; scale?: number }; width: number; height: number };
