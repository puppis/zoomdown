import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findChrome } from '../bin/renderer.mjs';

// zoomdown mcp end to end, as an assistant talks to it, on a copy of the design skill's Euclid
// deck. It draws the deck in Chrome, so it runs only when asked: ZOOMDOWN_MCP_E2E=1 npm test.

const ROOT = join(__dirname, '..');
const SKILL = join(ROOT, 'editing', 'skills', 'zoomdown-slide-design');
const wanted = process.env.ZOOMDOWN_MCP_E2E === '1' && findChrome() !== null;

describe.skipIf(!wanted)('zoomdown mcp on a deck', () => {
  let folder = '';
  let child: ChildProcessWithoutNullStreams;
  let next = 0;
  const waiting = new Map<number, (message: any) => void>();
  const call = (name: string, args: Record<string, unknown> = {}) => new Promise<any>((done) => {
    next += 1;
    waiting.set(next, (message) => done(message.result));
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: next, method: 'tools/call', params: { name, arguments: args } })}\n`);
  });
  const text = (result: any) => result.content.filter((item: any) => item.type === 'text').map((item: any) => item.text).join('\n');
  const images = (result: any) => result.content.filter((item: any) => item.type === 'image');

  beforeAll(async () => {
    folder = mkdtempSync(join(tmpdir(), 'zoomdown-mcp-deck-'));
    cpSync(join(SKILL, 'examples', 'euclid'), join(folder, 'examples', 'euclid'), { recursive: true });
    cpSync(join(SKILL, 'assets'), join(folder, 'assets'), { recursive: true });
    child = spawn(process.execPath, [join(ROOT, 'bin', 'zoomdown.mjs'), 'mcp'], { cwd: folder, stdio: ['pipe', 'pipe', 'pipe'] });
    let buffer = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      buffer += chunk;
      for (let end = buffer.indexOf('\n'); end >= 0; end = buffer.indexOf('\n')) {
        const message = JSON.parse(buffer.slice(0, end));
        buffer = buffer.slice(end + 1);
        waiting.get(message.id)?.(message);
        waiting.delete(message.id);
      }
    });
    await new Promise<void>((done) => {
      waiting.set(0, () => done());
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } })}\n`);
    });
  }, 30_000);

  afterAll(async () => {
    if (child.exitCode === null) {
      child.stdin.end();
      await new Promise((done) => child.once('exit', done));
    }
    rmSync(folder, { recursive: true, force: true });
  }, 30_000);

  it('opens the deck, checks it and pictures a stop of the slide area only', async () => {
    const opened = await call('open_deck', { path: 'examples/euclid/slides.zd' });
    expect(text(opened)).toMatch(/30 stops on 5 slides/);
    expect(text(opened)).toMatch(/#algorithm {2}"One rule, repeated" {2}stops 2–5 {2}line 51/);
    expect(text(opened)).toMatch(/Drawn by (the ZoomDown app|Chrome)/);
    expect(text(await call('check'))).toMatch(/No problem found/);
    const picture = await call('picture', { line: 54, width: 512 });
    expect(text(picture)).toMatch(/Stop 3 of 30: #algorithm/);
    expect(images(picture)).toHaveLength(1);
    // A PNG 512 pixels wide.
    const png = Buffer.from(images(picture)[0].data, 'base64');
    expect(png.readUInt32BE(16)).toBe(512);
  }, 120_000);

  it('shows what an edit changed, and an error the moment it is saved', async () => {
    await call('edit_source', { path: 'slides.zd', old_text: 'is the greatest number that divides both', new_text: 'is the largest number dividing both' });
    const changes = await call('changes');
    expect(text(changes)).toMatch(/3 stop\(s\) changed, 0 new, 0 gone; 27 the same/);
    expect(images(changes)).toHaveLength(3);
    await call('edit_source', { path: 'slides.zd', old_text: '::: slide {#algorithm}', new_text: '::: slide {#algorithm colr=blue}' });
    expect(text(await call('check'))).toMatch(/does not load:\nLine 51: Unknown attributes: colr/);
    expect(text(await call('picture', { stop: 3 }))).toMatch(/does not load/);
    await call('edit_source', { path: 'slides.zd', old_text: '{#algorithm colr=blue}', new_text: '{#algorithm}' });
    expect(text(await call('check'))).toMatch(/No problem found/);
    expect(text(await call('changes'))).toMatch(/Nothing looks different at the 30 stops/);
  }, 120_000);

  it('removes its browser profile and pictures when the assistant closes it', async () => {
    const own = (name: string) => /^zoomdown-(mcp|pictures)-/.test(name) && !/^zoomdown-mcp-(deck|test)-/.test(name);
    const before = readdirSync(tmpdir()).filter(own);
    expect(before.length).toBeGreaterThan(0);
    child.stdin.end();
    await new Promise((done) => child.once('exit', done));
    for (const name of before) expect(existsSync(join(tmpdir(), name)), name).toBe(false);
  }, 30_000);
});
