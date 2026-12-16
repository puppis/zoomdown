export const ROOT: string;
export function dependenciesStale(root?: string): boolean;
export function ensureDependencies(log?: (line: string) => void, color?: boolean): boolean;
