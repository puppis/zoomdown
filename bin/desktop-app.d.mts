/** Types of the finding and starting of the installed ZoomDown app (desktop-app.mjs). */
export interface FoundApp {
  path: string;
  own: boolean;
}
export function appPlaces(options?: { platform?: string; env?: Record<string, string | undefined>; home?: string }): string[];
export function findApp(options?: { platform?: string; env?: Record<string, string | undefined>; home?: string; execPath?: string; versions?: Record<string, string | undefined>; exists?: (path: string) => boolean }): FoundApp | null;
export function launchCommand(path: string, args: string[], platform?: string): { command: string; args: string[] };
export function launchApp(app: FoundApp, args: string[], options?: { platform?: string; env?: Record<string, string | undefined> }): Promise<void>;
