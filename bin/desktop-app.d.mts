/** Types of the finding and starting of the installed ZoomDown app (desktop-app.mjs). */
export interface FoundApp {
  path: string;
  own: boolean;
}
export function appPlaces(options?: { platform?: string; env?: Record<string, string | undefined>; home?: string }): string[];
export function findApp(options?: { platform?: string; env?: Record<string, string | undefined>; home?: string; execPath?: string; versions?: Record<string, string | undefined>; exists?: (path: string) => boolean }): FoundApp | null;
export function launchCommand(path: string, args: string[], platform?: string): { command: string; args: string[] };
export function launchApp(app: FoundApp, args: string[], options?: { platform?: string; env?: Record<string, string | undefined> }): Promise<void>;
export const NO_APP: string;
export interface ShowRequest {
  deck: string;
  editor?: string | null;
  scene?: string | null;
  watch?: string[];
  port?: number | null;
  local?: boolean;
}
export interface ShowAnswer {
  url: string;
  network: string[];
  port: number;
  opened: boolean;
  started: boolean;
}
export function appArguments(request: ShowRequest): string[];
export function showInApp(request: ShowRequest, options?: {
  ask?: (message: Record<string, unknown>, options?: { connectTimeout?: number }) => Promise<Record<string, unknown> | null>;
  find?: () => FoundApp | null;
  launch?: (app: FoundApp, args: string[]) => Promise<void>;
  wait?: number;
  interval?: number;
}): Promise<ShowAnswer>;
