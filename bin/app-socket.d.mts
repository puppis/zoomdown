/** Types of where the desktop app listens for the zoomdown command (app-socket.mjs). */
export function appSocket(options?: { platform?: string; env?: Record<string, string | undefined>; home?: string; user?: string; uid?: number }): string;
export function askApp(request: Record<string, unknown>, options?: { path?: string; connectTimeout?: number; timeout?: number }): Promise<Record<string, unknown> | null>;
