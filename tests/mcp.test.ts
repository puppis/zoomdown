import { afterEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { McpServer, PROTOCOL_VERSIONS, TOOLS, ZoomdownTools, configText, insideRoots, negotiate, numbered, replaceText } from '../bin/mcp.mjs';
import { findChrome, reloadedUnder, removeOldFolders, sheetGrid, stopLabel } from '../bin/renderer.mjs';

// ZoomDown's tools for AI assistants (zoomdown mcp): the protocol, and the parts that need no browser.

const folders: string[] = [];
const scratch = () => {
  const folder = mkdtempSync(join(tmpdir(), 'zoomdown-mcp-test-'));
  folders.push(folder);
  return folder;
};
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** A server on tools that echo, with what it sends. */
function server(call: (name: string, args: Record<string, unknown>) => Promise<unknown> = async (name, args) => ({ content: [{ type: 'text', text: `${name} ${JSON.stringify(args)}` }] })) {
  const sent: Array<Record<string, any>> = [];
  const tools = { list: [{ name: 'echo', description: 'echo', inputSchema: { type: 'object' as const } }, { name: 'slow', description: 'slow', inputSchema: { type: 'object' as const } }], call };
  return { sent, mcp: new McpServer({ tools, send: (message: Record<string, any>) => void sent.push(message), version: '1.2.3' }) };
}

describe('the protocol', () => {
  it('answers initialize with the version the client asks for when it speaks it, else its newest', async () => {
    const { sent, mcp } = server();
    await mcp.receive(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } }));
    expect(sent[0]).toMatchObject({ id: 1, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'zoomdown', version: '1.2.3' } } });
    expect(sent[0].result.instructions).toMatch(/open_deck/);
    expect(negotiate('1999-01-01')).toBe(PROTOCOL_VERSIONS[0]);
    expect(negotiate('2024-11-05')).toBe('2024-11-05');
  });

  it('lists its tools, answers pings, and leaves notifications unanswered', async () => {
    const { sent, mcp } = server();
    await mcp.receive(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }));
    await mcp.receive(JSON.stringify({ jsonrpc: '2.0', id: 'a', method: 'ping' }));
    await mcp.receive(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }));
    expect(sent).toHaveLength(2);
    expect(sent[0]).toEqual({ jsonrpc: '2.0', id: 'a', result: {} });
    expect(sent[1].result.tools.map((tool: { name: string }) => tool.name)).toEqual(['echo', 'slow']);
  });

  it('refuses unknown methods and lines that are not JSON, as the protocol says', async () => {
    const { sent, mcp } = server();
    await mcp.receive('{ not json');
    await mcp.receive(JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'resources/list' }));
    expect(sent[0].error.code).toBe(-32700);
    expect(sent[1]).toMatchObject({ id: 3, error: { code: -32601 } });
  });

  it('gives a failing or unknown tool back as a result the assistant reads', async () => {
    const { sent, mcp } = server(async () => { throw new Error('No deck is open: call open_deck first.'); });
    await mcp.receive(JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'echo', arguments: {} } }));
    await mcp.receive(JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'nope' } }));
    expect(sent[0].result).toEqual({ content: [{ type: 'text', text: 'No deck is open: call open_deck first.' }], isError: true });
    expect(sent[1].result.isError).toBe(true);
    expect(sent[1].result.content[0].text).toMatch(/no tool nope/);
  });

  it('runs one call at a time, in order, since the calls share one page', async () => {
    const order: string[] = [];
    const { sent, mcp } = server(async (name) => {
      order.push(`start ${name}`);
      if (name === 'slow') await new Promise((done) => setTimeout(done, 30));
      order.push(`end ${name}`);
      return { content: [{ type: 'text', text: name }] };
    });
    await Promise.all([
      mcp.receive(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'slow' } })),
      mcp.receive(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'echo' } })),
    ]);
    expect(order).toEqual(['start slow', 'end slow', 'start echo', 'end echo']);
    expect(sent.map((message) => message.id)).toEqual([1, 2]);
  });
});

describe('the tools', () => {
  it('describe each input with a schema, and name the deck and the stops as the player does', () => {
    expect(TOOLS.map((tool) => tool.name)).toEqual(['open_deck', 'decks', 'close_deck', 'stops', 'check', 'picture', 'sheet', 'changes', 'locate', 'current', 'show', 'read_source', 'edit_source', 'write_source']);
    for (const tool of TOOLS) {
      expect(tool.inputSchema.type, tool.name).toBe('object');
      expect(tool.description.length, tool.name).toBeGreaterThan(40);
      // Every tool that works on a deck may name one of those open.
      if (!['open_deck', 'decks'].includes(tool.name)) expect(Object.keys(tool.inputSchema.properties ?? {}), tool.name).toContain('deck');
    }
    expect(stopLabel({ number: 12, slide: 'intro', view: 1 })).toBe('12 #intro');
    expect(stopLabel({ number: 13, slide: 'proof', view: 2 })).toBe('13 #proof (view 2)');
    expect(sheetGrid(5, 9)).toEqual({ columns: 3, rows: 2 });
    expect(sheetGrid(30, 16)).toEqual({ columns: 4, rows: 4 });
    expect(sheetGrid(2, 2)).toEqual({ columns: 2, rows: 1 });
  });

  it('need an open deck, and say so', async () => {
    const tools = new ZoomdownTools({ presence: false });
    await expect(tools.call('check', {})).rejects.toThrow(/open_deck first/);
    await expect(tools.call('read_source', { path: 'slides.zd' })).rejects.toThrow(/open_deck first/);
    await expect(tools.call('open_deck', { path: '/no/such/deck.zd' })).rejects.toThrow(/no file/);
  });

  it('keep several decks open, work on the one named or the one used last, and close the one used longest ago', async () => {
    const root = scratch();
    for (const name of ['a', 'b', 'c']) writeFileSync(join(root, `${name}.zd`), '');
    const closed: string[] = [];
    const fake = (deckPath: string) => ({
      deckPath,
      browser: { closed: false, kind: 'app' },
      info: { title: deckPath, stops: [{ number: 1, slide: 'x', nth: 1, kind: 'enter', view: 1, source: null }], slides: [{ id: 'x', name: 'X', depth: 0, first: 1, last: 1, source: null }], width: 16, height: 9, root: '/' },
      looked: new Map(),
      deck: async function deck(this: { info: unknown }) { return this.info; },
      look: async () => new Map(),
      pageErrors: () => [],
      close: async () => { closed.push(deckPath); },
    });
    const tools = new ZoomdownTools({ cwd: root, maxDecks: 2, presence: false, openSession: async (deckPath: string) => fake(deckPath) as never });
    await tools.call('open_deck', { path: 'a.zd' });
    const second = await tools.call('open_deck', { path: 'b.zd' });
    expect(second.content[0].text).toMatch(/2 decks are open/);
    expect(tools.session?.deckPath).toBe(join(root, 'b.zd'));
    // Naming a deck makes it the one in use; opening it again opens nothing.
    await tools.call('stops', { deck: join(root, 'a.zd') });
    expect(tools.session?.deckPath).toBe(join(root, 'a.zd'));
    expect((await tools.call('open_deck', { path: 'a.zd' })).content[0].text).toMatch(/open already/);
    // A third deck, over the limit of two: b, used longest ago, closes.
    await tools.call('open_deck', { path: 'c.zd' });
    expect(closed).toEqual([join(root, 'b.zd')]);
    expect([...tools.sessions.keys()]).toEqual([join(root, 'a.zd'), join(root, 'c.zd')]);
    await expect(tools.call('check', { deck: 'b.zd' })).rejects.toThrow(/not open: open it with open_deck first/);
    expect((await tools.call('decks', {})).content[0].text).toMatch(/c\.zd \(in use\)/);
    await tools.call('close_deck', { deck: 'c.zd' });
    expect(tools.session?.deckPath).toBe(join(root, 'a.zd'));
  });

  it('read, edit and write files only inside the deck folder or a folder given with --root', async () => {
    const root = scratch();
    const outside = scratch();
    writeFileSync(join(root, 'slides.zd'), '# One {.title}\r\nSome text.\r\n');
    writeFileSync(join(outside, 'secret.txt'), 'no');
    symlinkSync(outside, join(root, 'link'));
    const tools = new ZoomdownTools({ roots: [root], presence: false });
    const read = await tools.call('read_source', { path: 'slides.zd' });
    expect(read.content[0].text).toBe('1\t# One {.title}\n2\tSome text.');
    const edited = await tools.call('edit_source', { path: 'slides.zd', old_text: '{.title}\nSome', new_text: '{.title}\nOther' });
    expect(edited.content[0].text).toMatch(/one replacement, the first at line 1/);
    // A file written with Windows line ends keeps them.
    expect(readFileSync(join(root, 'slides.zd'), 'utf8')).toBe('# One {.title}\r\nOther text.\r\n');
    await tools.call('write_source', { path: 'parts/new.zd', text: 'hello\n' });
    expect(readFileSync(join(root, 'parts', 'new.zd'), 'utf8')).toBe('hello\n');
    await expect(tools.call('read_source', { path: join(outside, 'secret.txt') })).rejects.toThrow(/outside/);
    await expect(tools.call('write_source', { path: '../escape.zd', text: 'x' })).rejects.toThrow(/outside/);
    // A link inside the folder that leads out of it is outside too.
    await expect(tools.call('read_source', { path: 'link/secret.txt' })).rejects.toThrow(/outside/);
  });

  it('replace text only where it is once, unless asked to replace it everywhere', () => {
    expect(replaceText('a b a', 'b', 'c')).toEqual({ text: 'a c a', line: 1, count: 1 });
    expect(() => replaceText('a b a', 'a', 'c')).toThrow(/2 times/);
    expect(replaceText('a\nb a', 'a', 'c', true)).toEqual({ text: 'c\nb c', line: 1, count: 2 });
    expect(() => replaceText('abc', 'x', 'y')).toThrow(/not in the file/);
    expect(() => replaceText('abc', '', 'y')).toThrow(/empty/);
    expect(replaceText('one\ntwo\nthree', 'three', '3').line).toBe(3);
  });

  it('number the lines they read, and say where to read on', () => {
    expect(numbered('a\nb\nc\n')).toBe('1\ta\n2\tb\n3\tc');
    expect(numbered('a\nb\nc', 2, 1)).toBe('2\tb\n(lines 2 to 2 of 3: read on with offset 3)');
    expect(numbered(Array.from({ length: 10 }, (_, i) => `l${i + 1}`).join('\n'), 9)).toBe(' 9\tl9\n10\tl10');
  });

  it('keep source tools to the roots, following links', () => {
    const root = scratch();
    mkdirSync(join(root, 'deck'));
    expect(insideRoots(join(root, 'deck', 'new', 'file.zd'), [root])).toBe(true);
    expect(insideRoots(root, [root])).toBe(true);
    expect(insideRoots(`${root}-other/file.zd`, [root])).toBe(false);
    expect(insideRoots(join(root, '..', 'x.zd'), [root])).toBe(false);
  });
});

describe('setting it up', () => {
  it('prints the lines for Claude Code, Codex and the ChatGPT app, and the Claude app, with this computer\'s paths', () => {
    const text = configText({ node: '/usr/local/bin/node', script: '/Users/a b/ZoomDown/bin/zoomdown.mjs', electron: false });
    expect(text).toContain('claude mcp add --scope user zoomdown -- /usr/local/bin/node "/Users/a b/ZoomDown/bin/zoomdown.mjs" mcp');
    expect(text).toContain('[mcp_servers.zoomdown]');
    expect(text).toContain('args = ["/Users/a b/ZoomDown/bin/zoomdown.mjs", "mcp"]');
    expect(text).toContain('"zoomdown": {"command":"/usr/local/bin/node","args":["/Users/a b/ZoomDown/bin/zoomdown.mjs","mcp"]}');
    expect(text).not.toContain('ELECTRON_RUN_AS_NODE');
    // The desktop app's own command runs its program as Node.
    const app = configText({ node: '/Applications/ZoomDown.app/Contents/MacOS/ZoomDown', script: '/x/zoomdown.mjs', electron: true });
    expect(app).toContain('--env ELECTRON_RUN_AS_NODE=1');
    expect(app).toContain('env = { ELECTRON_RUN_AS_NODE = "1" }');
    expect(app).toContain('"env":{"ELECTRON_RUN_AS_NODE":"1"}');
  });

  it('finds the browser named, and none when it is missing', () => {
    expect(findChrome({ given: '/opt/chrome', exists: (path: string) => path === '/opt/chrome' })).toBe('/opt/chrome');
    expect(findChrome({ given: '/opt/missing', exists: () => false })).toBeNull();
    expect(findChrome({ env: { CHROME: '/opt/env-chrome' }, exists: (path: string) => path === '/opt/env-chrome' })).toBe('/opt/env-chrome');
    expect(findChrome({ env: { PATH: '' }, home: '/nowhere', platform: 'linux', exists: () => false })).toBeNull();
  });

  it('tells a page that reloaded under a command from other errors', () => {
    expect(reloadedUnder(new Error('Page.captureScreenshot: Not attached to an active page'))).toBe(true);
    expect(reloadedUnder(new Error('Runtime.evaluate: Execution context was destroyed.'))).toBe(true);
    expect(reloadedUnder(new Error('There is no stop 99'))).toBe(false);
  });

  it('removes profiles and pictures that stopped runs left over a day ago, and nothing else', () => {
    const folder = scratch();
    for (const name of ['zoomdown-mcp-old', 'zoomdown-pictures-old', 'zoomdown-mcp-new', 'other-old']) mkdirSync(join(folder, name));
    const old = new Date(Date.now() - 2 * 24 * 3600 * 1000);
    for (const name of ['zoomdown-mcp-old', 'zoomdown-pictures-old', 'other-old']) utimesSync(join(folder, name), old, old);
    removeOldFolders(undefined, folder);
    expect(readdirSync(folder).sort()).toEqual(['other-old', 'zoomdown-mcp-new']);
  });
});
