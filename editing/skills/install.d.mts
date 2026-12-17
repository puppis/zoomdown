export const SKILL_NAME: string;
export const SKILL_DIR: string;
export const INSTRUCTION_FILE: string;
export const DOCS_PAGE: string;
export const BEGIN: string;
export const END: string;

export interface Assistant {
  key: 'claude' | 'codex';
  name: string;
  installed: boolean;
  skills: string;
  instructions: string;
  everyInstructions: string[];
}
export function assistants(options?: { env?: Record<string, string | undefined>; home?: string }): Assistant[];

export interface SkillResult {
  action: 'kept' | 'linked' | 'relinked' | 'moved' | 'copied' | 'removed' | 'absent' | 'left';
  target: string;
  from?: string;
}
export function linkSkill(skills: string, source?: string, options?: { link?: (source: string, target: string, type?: string) => void }): SkillResult;
export function unlinkSkill(skills: string, source?: string): SkillResult;

export function withInstruction(text: string, instruction: string): string;
export function withoutInstruction(text: string): string;
export function writeInstruction(file: string, instruction: string): 'added' | 'updated' | 'kept';
export function removeInstruction(file: string): 'removed' | 'absent';

export function packSkill(zipPath: string, source?: string): Promise<{ files: number; bytes: number }>;
export const APP_ZIP: string;
export function skillFingerprint(source?: string): string;
export interface KeptZip { zip: string; made: boolean; changed: boolean; since?: Date | null }
export interface Upload { state: 'current' | 'old' | 'unknown'; updated: Date | null }
export function syncedCopies(options?: { home?: string }): Array<{ folder: string; updated: Date | null }>;
export function claudeUpload(options?: { home?: string; source?: string }): Upload;
export function uploadWarning(upload: Upload | null | undefined): string | null;
export interface AppStep { text: string; kind: 'warn' | 'todo' | 'done' | 'plain' }
export function appWarning(steps: AppStep[]): string[];
export function printWarning(warning: string[], options?: { log?: (line: string) => void; color?: boolean }): void;
export function keepAppZip(zipPath?: string, source?: string): Promise<KeptZip>;

export function programs(env?: Record<string, string | undefined>): Array<{ name: string; use: string; found: boolean; fix: string }>;

export function apps(options?: { home?: string }): Array<{ name: string; installed: boolean }>;
export interface AssistantOptions { only?: string[]; remove?: boolean; list?: boolean; instruction?: boolean; tools?: boolean; zip?: string | null; appZip?: string | null; yes?: boolean }
export function assistantPlan(assistant: Assistant, options?: { instruction?: boolean; source?: string; home?: string }): string[];
export function setupAssistants(options?: AssistantOptions & { confirm?: ((question: string) => Promise<boolean>) | null; log?: (line: string) => void; color?: boolean; env?: Record<string, string | undefined>; home?: string; found?: Array<{ name: string; installed: boolean }>; upload?: Upload | null; toolOptions?: Record<string, unknown> }): Promise<{ chosen: string[]; setUp: string[]; apps: string[]; tools: string[]; warning: string[] }>;
export function setupTools(options?: { only?: string[]; remove?: boolean; list?: boolean; confirm?: ((question: string) => Promise<boolean>) | null; log?: (line: string) => void; color?: boolean; env?: Record<string, string | undefined>; home?: string; command?: import('./tools.mjs').ToolsCommand; targets?: import('./tools.mjs').ToolTarget[]; run?: (file: string, args: string[], options?: Record<string, unknown>) => unknown }): Promise<string[]>;
export { addTools, removeTools, toolTargets, toolsCommand, toolsPlan, toolsState } from './tools.mjs';
export function joinNames(names: string[], word?: string): string;
export function appSteps(found: Array<{ name: string }>, kept?: KeptZip | null, home?: string, upload?: Upload | null): AppStep[];
export function parseOptions(argv: string[], home?: string): Required<AssistantOptions>;
export const HELP: string;
