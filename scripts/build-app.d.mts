export function builderArguments(platform?: string, arch?: string): string[];
export function clearEarlierBuilds(folder: string, since: number): { removed: string[]; megabytes: number };
