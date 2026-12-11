#!/usr/bin/env node
/**
 * npm's `prepare` step: after `npm install`, build this documentation into docs/html/. `npm link`
 * runs the step again, which `npm run setup:command` skips with ZOOMDOWN_SKIP_PREPARE=1, the
 * documentation being built already by the `npm install` before it.
 */
import { spawnSync } from 'node:child_process';

if (!process.env.ZOOMDOWN_SKIP_PREPARE) {
  const cli = process.env.npm_execpath;
  const [command, prefix] = cli && /\.(c|m)?js$/.test(cli) ? [process.execPath, [cli]] : ['npm', []];
  const result = spawnSync(command, [...prefix, 'run', 'docs'], { stdio: 'inherit', shell: command === 'npm' && process.platform === 'win32' });
  process.exit(result.status ?? 1);
}
