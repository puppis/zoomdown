/** Types of the desktop app's setup of the command, the editors and the AI assistants, for the tests. */
export const SCRIPT_MARK: string;

export interface SetupInstall {
  kind: string;
  self: boolean;
  target?: string;
}

export interface SetupContext {
  version: string;
  build?: string | null;
  appPath: string;
  install: SetupInstall | null | unknown;
  env: Record<string, string | undefined>;
  home: string;
  platform: string;
  run: (command: string, args: string[], options?: { timeout?: number }) => string;
  load?: (path: string) => Promise<unknown>;
  userPath: () => string[];
}

export interface CommandPlan {
  how: 'link' | 'script' | 'path' | null;
  reason?: string;
  source?: string;
  folder?: string;
  target?: string;
  admin?: boolean;
}

export interface SetupRow {
  id: string;
  group: 'command' | 'editors' | 'assistants';
  name: string;
  state: 'ours' | 'other' | 'none' | 'unavailable';
  note: string;
  on: boolean;
  /** For the zip row: the Claude app's copy of the skill is out of date, in words. */
  warning?: string | null;
}

export interface SetupLine {
  section?: string;
  text: string;
  kind: 'done' | 'todo' | 'warn' | 'plain' | 'error';
}

export function dataFolder(context: { platform: string; env: Record<string, string | undefined>; home: string }): string;
export function filesFolder(context: { platform: string; env: Record<string, string | undefined>; home: string }): string;
export function refreshFiles(context: SetupContext, options?: { force?: boolean }): string;
export const SHELL_PATH_ARGS: string[];
export const SHELL_PATH_TIMEOUT: number;
export function shellPathOf(output: string | null | undefined): string[];
export function loginPath(context: SetupContext): string[];
export function appImageScript(appImage: string): string;
export function commandPlan(context: { platform: string; home: string; env: Record<string, string | undefined>; appPath: string; install: unknown }): CommandPlan;
export function commandState(context: SetupContext, plan?: CommandPlan, path?: string[]): { state: 'ours' | 'other' | 'none'; found: string | null };
export function setCommand(context: SetupContext, options?: { remove?: boolean; plan?: CommandPlan }): SetupLine[];
export function setupRows(context: SetupContext, remembered?: string[] | null): Promise<SetupRow[]>;
export function applySetup(context: SetupContext, rows: SetupRow[], chosen: string[]): Promise<{ results: SetupLine[]; zip: string | null }>;
export function keepSetUp(context: SetupContext): void;
export function readRecord(file: string): { version: string; chosen?: string[]; answered?: boolean } | null;
export function writeRecord(file: string, record: { version: string; chosen?: string[]; answered?: boolean }): void;
export function setupDue(record: { version: string } | null, version: string): boolean;
export function runProgram(command: string, args: string[], options?: { timeout?: number }): string;
export function appContext(options: { version: string; build?: string | null; appPath: string; install: unknown; env?: Record<string, string | undefined>; home: string; platform?: string; run?: SetupContext['run']; load?: SetupContext['load'] }): SetupContext;
