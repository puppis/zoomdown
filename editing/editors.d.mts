export const EMACS_BEGIN: string;
export const EMACS_END: string;
export const EDITOR_KEYS: string[];

export interface Editor {
  key: string;
  name: string;
  found: boolean;
  absent?: string;
  state(): 'set up' | 'not set up';
  setup(): string[];
  remove(): string[];
}
export function editors(options?: { env?: Record<string, string | undefined>; home?: string; platform?: string }): Editor[];
export function setupEditors(options?: { only?: string[]; remove?: boolean; list?: boolean; log?: (line: string) => void; env?: Record<string, string | undefined>; home?: string; platform?: string }): { chosen: string[] };
export function registerExtension(folder: string, target: string | null, version: string | null): boolean;
