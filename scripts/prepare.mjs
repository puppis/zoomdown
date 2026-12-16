#!/usr/bin/env node
/**
 * npm's `prepare` step: after `npm install`, build this documentation into docs/html/.
 * ZOOMDOWN_SKIP_PREPARE=1 skips it, for an install whose documentation is built already.
 */
import { spawnSync } from 'node:child_process';

if (!process.env.ZOOMDOWN_SKIP_PREPARE) {
  const cli = process.env.npm_execpath;
  const [command, prefix] = cli && /\.(c|m)?js$/.test(cli) ? [process.execPath, [cli]] : ['npm', []];
  const result = spawnSync(command, [...prefix, 'run', 'docs'], { stdio: 'inherit', shell: command === 'npm' && process.platform === 'win32' });
  process.exit(result.status ?? 1);
}
