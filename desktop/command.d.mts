/** Types of the desktop app's command starts, for the tests. */
export const COMMAND_WORDS: Set<string>;
export function commandArguments(
  args: string[],
  options: { script: string; cwd?: string; exists?: (path: string) => boolean; platform?: NodeJS.Platform },
): string[] | null;
