// When a start of the app's program runs the zoomdown command instead of showing decks.
import { existsSync, realpathSync } from 'node:fs';
import { posix, win32 } from 'node:path';

/** The zoomdown command's words, which a start may name first in place of a deck. */
export const COMMAND_WORDS = new Set(['open', 'serve', 'jump', 'check', 'build', 'mcp', 'migrate', 'editors', 'help', '--help', '-h']);

/**
 * The arguments of the zoomdown command when a start of the program asks for it, else null.
 *
 * - One of the command's words first, as `zoomdown open slides.zd` reaches the program where the
 *   Linux package puts it on the PATH as zoomdown. A file of that name in the folder is a deck, as
 *   before.
 * - The command's own script first (`script`, bin/zoomdown.mjs), as the settings of the AI tools
 *   name it. Those settings also set ELECTRON_RUN_AS_NODE, so that the program runs the script as
 *   Node.js would, but some launchers drop the variable. The script is never a deck.
 */
export function commandArguments(args, { script, cwd = process.cwd(), exists = existsSync, platform = process.platform } = {}) {
  const first = args[0];
  if (!first) return null;
  const { resolve } = platform === 'win32' ? win32 : posix;
  if (!first.startsWith('-') && sameFile(resolve(cwd, first), script, platform)) return args.slice(1);
  if (COMMAND_WORDS.has(first) && !exists(resolve(cwd, first))) return args;
  return null;
}

/** Whether two paths name the same file: through links too, and in any case on Windows. */
function sameFile(a, b, platform) {
  const real = (path) => {
    try {
      return realpathSync(path);
    } catch {
      return path;
    }
  };
  const fold = (path) => (platform === 'win32' ? path.toLowerCase() : path);
  return fold(real(a)) === fold(real(b));
}
