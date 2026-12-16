/** Types of `zoomdown check` (check.mjs), for the tests. */
export interface CheckStop {
  number: number;
  slide: string;
  nth: number;
  kind: string;
  view: number;
  source: { file: string; line: number } | null;
}
export function checkArguments(argv: string[]): Promise<{ deck: string; shots: string | null; sheets: string | null; slides: Set<string> | null; geometry: string | null; chrome: string | null }>;
export function stopLine(file: string, stop: CheckStop): string;
export function lastStops(stops: CheckStop[], wanted?: (slide: string) => boolean): CheckStop[];
export function main(argv: string[], options?: { log?: (line: string) => void }): Promise<void>;
