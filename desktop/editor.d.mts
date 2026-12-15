/** Types of the choice of an editor for source lines (the desktop app, zoomdown serve without --editor). */
export interface EditorChoice {
  key: string;
  name: string;
  spec: string;
  keys: boolean;
}

export interface KnownEditor {
  key: string;
  name: string;
  state?: () => string;
  elsewhere?: () => string | null;
}
export const KNOWN_EDITORS: KnownEditor[];

export interface LauncherContext {
  platform: string;
  home: string;
  env?: Record<string, string | undefined>;
  path?: string[];
  exists?: (path: string) => boolean;
}

export function findLauncher(key: string, context: LauncherContext): string | null;
export function editorChoices(context: LauncherContext & { list?: KnownEditor[] | null }): EditorChoice[];
export function chosenEditor(choices: EditorChoice[], saved: string | null | undefined, running?: Set<string>): EditorChoice | null;
export function runningPrograms(platform?: string): string;
export function taskNames(csv: string): string;
export function runningEditors(programs: string): Set<string>;
export function pathFolders(env: Record<string, string | undefined>, platform?: string): string[];
