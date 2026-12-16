/** The files and folders of the checkout the app is built from, whose fingerprint tells whether the installed app is up to date. */
export const PACKED: readonly string[];
export interface InstallPlan {
  kind: 'mac' | 'nsis' | 'deb' | 'appimage';
  target: string;
  sudo?: boolean;
}
export function sourceFingerprint(root: string): string;
export function installPlan(options?: { platform?: string; env?: Record<string, string | undefined>; home?: string; exists?: (path: string) => boolean; writable?: (path: string) => boolean; uid?: number | null }): InstallPlan;
export function installedApp(target: string, kind: InstallPlan['kind']): { version: string | null; source: string | null } | null;
export function buildArguments(kind: InstallPlan['kind'], fingerprint: string, arch?: string): string[];
export function planLines(plan: InstallPlan, installed: { version: string | null; source: string | null } | null, home?: string): string[];
export function setupApp(options?: { root: string; list?: boolean; remove?: boolean; confirm?: ((question: string) => Promise<boolean>) | null; prepare?: () => boolean; log?: (line: string) => void; color?: boolean; platform?: string; home?: string; plan?: InstallPlan }): Promise<boolean>;
