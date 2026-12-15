export function freeName(path: string): string;
export const COPY_MARK: string;
export function setupCopy(folder: string): boolean;
export function placeLink(source: string, target: string, options?: { ours?: (folder: string) => boolean; aside?: string; link?: (source: string, target: string, type?: string) => void }): { action: string; target: string; from?: string };
export function removeLink(source: string, target: string): { action: string; target: string };
export function linksTo(source: string, target: string): boolean;
export function withBlock(text: string, body: string, begin: string, end: string): string;
export function withoutBlock(text: string, begin: string, end: string): string;
export function hasBlock(file: string, begin: string): boolean;
export function writeBlock(file: string, body: string, begin: string, end: string): 'added' | 'updated' | 'kept';
export function removeBlock(file: string, begin: string, end: string): 'removed' | 'absent';
export function onPath(name: string, env?: Record<string, string | undefined>): string | null;
export function short(path: string, home?: string): string;
export function colorEnabled(stream?: { isTTY?: boolean }, env?: Record<string, string | undefined>): boolean;
export function paint(text: string, styles: Array<'green' | 'yellow' | 'bold'>, color: boolean): string;
export function doneText(text: string, color: boolean): string;
export function todoText(text: string, color: boolean): string;
export interface Asker {
  confirm(question: string, prefix?: string): Promise<boolean>;
  skipped(): number;
  close(): void;
}
export function asker(options?: {
  input?: { isTTY?: boolean };
  output?: { write(text: string): unknown };
  prefix?: string;
  createInterface?: ((options: { input: unknown; output: unknown }) => { question(query: string): Promise<string>; on(event: string, listener: () => void): unknown; close(): void }) | null;
}): Asker;
