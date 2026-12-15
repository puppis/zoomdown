export const ROOT: string;
export function dependenciesStale(root?: string): boolean;
export function ensureDependencies(log?: (line: string) => void, color?: boolean): boolean;
export function setupCommand(options?: { list?: boolean; remove?: boolean; confirm?: ((question: string) => Promise<boolean>) | null; log?: (line: string) => void; color?: boolean }): Promise<boolean>;
