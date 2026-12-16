/** Types of the setup of ZoomDown's tools for assistants (tools.mjs), for the tests and the desktop app. */
export const SERVER: string;
export const TOML_BEGIN: string;
export const TOML_END: string;
export interface ToolsCommand { command: string; args: string[]; env?: Record<string, string> }
export interface ToolTarget { key: 'claude' | 'codex' | 'claude-app'; name: string; kind: 'claude' | 'toml' | 'json'; installed: boolean; file: string }
export type ToolsState = 'ours' | 'outdated' | 'other' | 'none' | 'unreadable';
type Run = (file: string, args: string[], options?: Record<string, unknown>) => unknown;
export function toolsCommand(options?: { execPath?: string; script?: string; electron?: boolean }): ToolsCommand;
export function toolTargets(options?: { env?: Record<string, string | undefined>; home?: string; platform?: string; exists?: (path: string) => boolean; chatgpt?: boolean }): ToolTarget[];
export function tomlBody(command: ToolsCommand): string;
export function toolsState(target: ToolTarget, command: ToolsCommand): ToolsState;
export function claudeAdd(command: ToolsCommand): string[];
export function claudePlaces(options?: { home?: string; env?: Record<string, string | undefined>; platform?: string }): string[];
export function toolsPlan(target: ToolTarget, command: ToolsCommand, home?: string): string[];
export function addTools(target: ToolTarget, command: ToolsCommand, options?: { env?: Record<string, string | undefined>; run?: Run; places?: string[] }): { done?: 'added' | 'updated' | 'kept'; left?: string };
export function removeTools(target: ToolTarget, options?: { env?: Record<string, string | undefined>; run?: Run; places?: string[] }): 'removed' | 'absent' | 'left';
