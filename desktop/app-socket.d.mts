/** Types of the running app's socket (app-socket.mjs), for the tests. */
import type { BorrowedWindows } from './assistant.mjs';

export function startAppSocket(options: {
  version: string;
  show: (request: Record<string, unknown>) => Promise<unknown> | unknown;
  windows?: { connect(write: (message: unknown) => void): BorrowedWindows; closeAll(): void } | null;
  assistants?: (count: number) => void;
  log?: (text: string) => void;
  path?: string;
}): Promise<{ path: string; close(): void } | null>;
