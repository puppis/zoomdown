/** Types of ZoomDown's tools for AI assistants (mcp.mjs), for the tests. */
export interface ToolContent { type: 'text' | 'image'; text?: string; data?: string; mimeType?: string }
export interface ToolResult { content: ToolContent[]; isError?: boolean }
export interface ToolInfo { name: string; description: string; inputSchema: { type: 'object'; properties?: Record<string, unknown>; required?: string[] } }
export const PROTOCOL_VERSIONS: string[];
export const TOOLS: ToolInfo[];
export function negotiate(requested: unknown): string;
export class McpServer {
  constructor(options: { tools: { list: ToolInfo[]; call(name: string, args: Record<string, unknown>): Promise<unknown> }; send: (message: Record<string, any>) => void; name?: string; version?: string; instructions?: string });
  queue: Promise<unknown>;
  receive(line: string): Promise<unknown>;
}
export class ZoomdownTools {
  constructor(options?: { chrome?: string | null; roots?: string[]; log?: (text: string) => void; cwd?: string; openSession?: ((deckPath: string) => Promise<unknown>) | null });
  list: ToolInfo[];
  call(name: string, args: Record<string, unknown>): Promise<ToolResult>;
  close(): Promise<void>;
}
export function insideRoots(path: string, roots: string[]): boolean;
export function numbered(text: string, offset?: number, limit?: number): string;
export function replaceText(text: string, oldText: string, newText: string, all?: boolean): { text: string; line: number; count: number };
export function configText(options?: { node?: string; script?: string; electron?: boolean }): string;
export function main(argv: string[]): Promise<void>;
