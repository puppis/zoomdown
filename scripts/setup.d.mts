export const ROOT: string;
export function dependenciesStale(root?: string): boolean;
export function ensureDependencies(log?: (line: string) => void, color?: boolean): boolean;
export const PARTS: string[];
export function parseOptions(argv: string[], home?: string): { only: string[]; list: boolean; remove: boolean; yes: boolean; help: boolean; instruction: boolean; tools: boolean; zip: string | null };
export function chosenParts(only: string[]): { editors: boolean; ai: boolean; app: boolean; editorKeys: string[]; assistantKeys: string[]; appNamed: boolean };
