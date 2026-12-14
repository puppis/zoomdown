/** Types of the desktop app's choice of an editor for source lines, for the tests. */
export interface EditorChoice {
  key: string;
  name: string;
  spec: string;
  keys: boolean;
}

export interface KnownEditor {
  key: string;
  name: string;
  state: () => string;
  elsewhere: () => string | null;
}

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
export function runningEditors(programs: string): Set<string>;
export function pathFolders(env: Record<string, string | undefined>, platform?: string): string[];
