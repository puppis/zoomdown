import { describe, expect, it } from 'vitest';
import { join, resolve, sep } from 'node:path';
import { clipForLine, documentPath, sourceOfClip } from '../src/player/sync';
import { documentPath as serverDocumentPath, editorCommand, fsAddress, previewsFor, splitCommand } from '../bin/sync.mjs';
import { MarkupParser, ASTTransformer } from '../src/markup/parser';
import type { NavigationData } from '../src/runtime';

const ROOT = '/home/me/ZoomDown';
const MAIN = 'http://127.0.0.1:8000/@fs/home/me/decks/talk/slides.zd';
const PART = 'http://127.0.0.1:8000/@fs/home/me/decks/talk/parts/end.md';
const at = (file: string, line: number) => ({ file, line });

/** A root with two children; the second is written in an imported file. */
const navigation: NavigationData = {
  version: 1,
  slides: [
    { id: 0, name: 'root', key: 'markup:root', parent: null, placeholder: false, source: at(MAIN, 1), placement: null },
    { id: 1, name: 'a', key: 'markup:a', parent: 0, placeholder: false, source: at(MAIN, 20), placement: at(MAIN, 4) },
    { id: 2, name: 'end', key: 'markup:end', parent: 0, placeholder: false, source: at(PART, 1), placement: at(MAIN, 6) },
    { id: 3, name: 'Code', key: 'code:x', parent: 0, placeholder: false, source: at(MAIN, 8), placement: at(MAIN, 8) },
  ],
  clips: [
    { slide: 0, kind: 'entry', loop: false, autoNext: false, notes: '', rate: 1, duration: 0, source: at(MAIN, 1) },
    { slide: 0, kind: 'program', loop: false, autoNext: false, notes: '', rate: 1, duration: 0, source: at(MAIN, 3) },
    { slide: 1, kind: 'entry', loop: false, autoNext: false, notes: '', rate: 1, duration: 0, source: at(MAIN, 20) },
    { slide: 1, kind: 'program', loop: false, autoNext: false, notes: '', rate: 1, duration: 0, source: at(MAIN, 24) },
    { slide: 1, kind: 'program', loop: false, autoNext: false, notes: '', rate: 1, duration: 0, source: null },
    { slide: 1, kind: 'program', loop: false, autoNext: false, notes: '', rate: 1, duration: 0, source: at(MAIN, 22) },
    { slide: 0, kind: 'return', loop: false, autoNext: false, notes: '', rate: 1, duration: 0, source: at(MAIN, 4) },
    { slide: 2, kind: 'entry', loop: false, autoNext: false, notes: '', rate: 1, duration: 0, source: at(PART, 1) },
    { slide: 2, kind: 'program', loop: false, autoNext: false, notes: '', rate: 1, duration: 0, source: at(PART, 5) },
    { slide: 0, kind: 'return', loop: false, autoNext: false, notes: '', rate: 1, duration: 0, source: at(MAIN, 6) },
    { slide: 3, kind: 'entry', loop: false, autoNext: false, notes: '', rate: 1, duration: 0, source: null },
  ],
  startSlide: null,
};

describe('document paths', () => {
  it('turns the server URLs of a deck into file paths', () => {
    expect(documentPath(MAIN, ROOT)).toBe('/home/me/decks/talk/slides.zd');
    expect(documentPath('http://localhost:5173/examples/tour/slides.zd', ROOT)).toBe('/home/me/ZoomDown/examples/tour/slides.zd');
    expect(documentPath('http://localhost:5173/@fs/C:/Users/me/a%20b/slides.zd', 'C:/ZoomDown')).toBe('C:/Users/me/a b/slides.zd');
    expect(documentPath('/already/a/path.md', ROOT)).toBe('/already/a/path.md');
    expect(documentPath('', ROOT)).toBeNull();
    expect(serverDocumentPath(MAIN, ROOT)).toBe('/home/me/decks/talk/slides.zd');
    // The server resolves its root first: D:/home/me/… on Windows.
    expect(serverDocumentPath('http://localhost:5173/examples/tour/slides.zd', ROOT)).toBe(resolve(ROOT, 'examples/tour/slides.zd').split(sep).join('/'));
    expect(serverDocumentPath(null, ROOT)).toBeNull();
  });
});

describe('forward search', () => {
  const main = '/home/me/decks/talk/slides.zd';
  const part = '/home/me/decks/talk/parts/end.md';

  it('finds the stop at which everything written up to a line has appeared', () => {
    expect(clipForLine(navigation, main, 1, ROOT)).toBe(0);
    expect(clipForLine(navigation, main, 2, ROOT)).toBe(0);
    expect(clipForLine(navigation, main, 3, ROOT)).toBe(1);
    // After the include of #a the root is shown again, returning from the child.
    expect(clipForLine(navigation, main, 5, ROOT)).toBe(6);
    // Inside the child: its definition, its steps (the step named on line 22 appears last), and the lines after them.
    expect(clipForLine(navigation, main, 20, ROOT)).toBe(2);
    expect(clipForLine(navigation, main, 21, ROOT)).toBe(2);
    expect(clipForLine(navigation, main, 22, ROOT)).toBe(5);
    expect(clipForLine(navigation, main, 23, ROOT)).toBe(5);
    expect(clipForLine(navigation, main, 30, ROOT)).toBe(3);
  });

  it('handles imported files, lines before the first slide and unknown files', () => {
    expect(clipForLine(navigation, part, 1, ROOT)).toBe(7);
    expect(clipForLine(navigation, part, 9, ROOT)).toBe(8);
    // A fragment imported inside a slide defines no slide of its own; the earliest stop of the file is chosen before its first line.
    expect(clipForLine({ ...navigation, slides: navigation.slides.filter((slide) => slide.id !== 2) }, part, 1, ROOT)).toBe(7);
    expect(clipForLine(navigation, '/home/me/decks/other.md', 3, ROOT)).toBeNull();
  });
});

describe('inverse search', () => {
  it('names the source of a stop, falling back along the slide and to its placement', () => {
    expect(sourceOfClip(navigation, 3)).toEqual(at(MAIN, 24));
    // A stop without a source of its own (a loop after an animation) shows the previous one.
    expect(sourceOfClip(navigation, 4)).toEqual(at(MAIN, 24));
    expect(sourceOfClip(navigation, 6)).toEqual(at(MAIN, 4));
    expect(sourceOfClip(navigation, 10)).toEqual(at(MAIN, 8));
    expect(sourceOfClip(navigation, 99)).toBeNull();
  });

  it('builds editor commands from presets and templates without splitting paths', () => {
    const file = '/Users/me/My Decks/slides.zd';
    expect(editorCommand('emacs', file, 12)).toEqual(['emacsclient', '--no-wait', '+12', file]);
    expect(editorCommand('Sublime', file, 12)).toEqual(['subl', `${file}:12`]);
    expect(editorCommand('code', file, 12)).toEqual(['code', '--goto', `${file}:12`]);
    expect(editorCommand('webstorm', file, 12)).toEqual(['webstorm', '--line', '12', file]);
    expect(editorCommand('"/Applications/My Editor.app/bin/edit" --line {line} {file}', file, 3)).toEqual(['/Applications/My Editor.app/bin/edit', '--line', '3', file]);
    expect(editorCommand("nvim --server /tmp/nvim.sock --remote-send \"<C-\\><C-N>:call zoomdown#Open({line}, '{file}')<CR>\"", file, 3))
      .toEqual(['nvim', '--server', '/tmp/nvim.sock', '--remote-send', `<C-\\><C-N>:call zoomdown#Open(3, '${file}')<CR>`]);
    expect(editorCommand('', file, 1)).toBeNull();
    expect(editorCommand(null, file, 1)).toBeNull();
    expect(() => editorCommand('notepad', file, 1)).toThrow(/Unknown editor/);
    expect(splitCommand(`a "b c" d'e f' g\\h`)).toEqual(['a', 'b c', 'de f', 'g\\h']);
    expect(() => splitCommand('a "b')).toThrow(/quotes/);
  });

  it('sends a jump to the previews watching the file, else to every running one', () => {
    // The roots as registerPreview writes them on this system (D:/home/me/… on Windows).
    const abs = (path: string) => resolve(path).split(sep).join('/');
    const entries = [
      { port: 8001, pid: 1, roots: [abs('/home/me/decks/talk')], deck: null, editor: null, started: 2 },
      { port: 8000, pid: 1, roots: [abs('/home/me/decks/other'), abs('/home/me/shared')], deck: null, editor: null, started: 1 },
    ];
    expect(previewsFor('/home/me/decks/talk/slides.zd', entries).map((entry) => entry.port)).toEqual([8001]);
    expect(previewsFor('/home/me/shared/footer.md', entries).map((entry) => entry.port)).toEqual([8000]);
    expect(previewsFor('/home/me/decks/talkative/x.md', entries).map((entry) => entry.port)).toEqual([8001, 8000]);
    if (process.platform === 'win32') expect(previewsFor(abs('/home/me/decks/talk/slides.zd').toLowerCase(), entries).map((entry) => entry.port)).toEqual([8001]);
  });

  it('sends a jump to the window that shows the file, when another deck of its folder is open too', () => {
    const abs = (path: string) => resolve(path).split(sep).join('/');
    const entries = [
      { port: 8766, pid: 1, roots: [abs('/home/me/course')], deck: abs('/home/me/course/lecture2.zd'), editor: null, started: 2 },
      { port: 8765, pid: 1, roots: [abs('/home/me/course')], deck: abs('/home/me/course/lecture1.zd'), editor: null, started: 1 },
    ];
    expect(previewsFor('/home/me/course/lecture1.zd', entries).map((entry) => entry.port)).toEqual([8765]);
    // A file the decks share goes to both.
    expect(previewsFor('/home/me/course/notation.zd', entries).map((entry) => entry.port)).toEqual([8766, 8765]);
  });
});

describe('step lines', () => {
  it('gives every planned step the first line that names it', () => {
    const source = ['::: slide {#s}', '## Title', '', '[one]{#one step=1}', '', '[two]{#two step=2}', '[[hide: #one step=2]]', '[[include: #c]]', '[[next: step=4]]', ':::', '::: slide {#c}', 'child', ':::'].join('\n');
    const document = new MarkupParser().parse(source);
    const steps = new ASTTransformer().plan(document.slides[0]);
    // The include without a step comes after the last numbered one (the `next` at step 4), on its own line.
    expect(steps.map((step) => [step.number, step.line])).toEqual([[1, 4], [2, 6], [4, 9], [5, 8]]);
  });
});

import { isBareImport, isInside, resolveFromPackage } from '../bin/resolve.mjs';

describe('resolving a deck\'s imports from the package', () => {
  // The package's folder as this system writes it (D:\checkout\ZoomDown on Windows).
  const root = resolve('/checkout/ZoomDown');
  const plugin = resolveFromPackage(root);
  const resolveId = plugin.resolveId as (this: { resolve: (...args: unknown[]) => Promise<unknown> }, source: string, importer: string | undefined, options: object) => Promise<unknown>;

  it('tells package names from paths', () => {
    expect(isBareImport('manim-web')).toBe(true);
    expect(isBareImport('@scope/pkg/sub')).toBe(true);
    for (const path of ['./a', '../a', '/abs/a', 'C:/a', 'C:\\a', 'file:///a', 'virtual:x', '\0id']) expect(isBareImport(path)).toBe(false);
    expect(isInside(join(root, 'src', 'x.ts'), root)).toBe(true);
    expect(isInside(`${root}-other${sep}x.ts`, root)).toBe(false);
    // Vite writes Windows paths with forward slashes, the package's folder may have backslashes.
    expect(isInside(join(root, 'src', 'x.ts').split(sep).join('/'), root)).toBe(true);
  });

  it('answers zoomdown with the source entry and bare imports from elsewhere as if from the package', async () => {
    const calls: unknown[][] = [];
    const context = { resolve: async (...args: unknown[]) => { calls.push(args); return { id: '/checkout/ZoomDown/node_modules/manim-web/index.js' }; } };
    // The entry as this system writes the path (D:\checkout\… on Windows).
    const entry = resolve(root, 'src/index.ts');
    expect(await resolveId.call(context, 'zoomdown', '/elsewhere/deck/code-slides.ts', {})).toBe(entry);
    expect(await resolveId.call(context, './other', '/elsewhere/deck/code-slides.ts', {})).toBeNull();
    expect(await resolveId.call(context, 'manim-web', entry, {})).toBeNull();
    expect(await resolveId.call(context, 'manim-web', undefined, {})).toBeNull();
    expect(calls.length).toBe(0);
    const resolved = await resolveId.call(context, 'manim-web', '/elsewhere/deck/code-slides.ts', { isEntry: false });
    expect(resolved).toEqual({ id: '/checkout/ZoomDown/node_modules/manim-web/index.js' });
    expect(calls).toEqual([['manim-web', entry, { isEntry: false, skipSelf: true }]]);
  });
});

describe('host names the server answers to', () => {
  it('allows any .local name and the computer\'s own, so a tablet that pairs by name is let in', async () => {
    const { allowedHosts } = await import('../bin/relay.mjs');
    const { hostname } = await import('node:os');
    const names = allowedHosts();
    expect(names[0]).toBe('.local');
    if (hostname() && !/^localhost$/i.test(hostname())) expect(names).toContain(hostname());
    expect(names.every((name: string) => typeof name === 'string' && name.length > 0)).toBe(true);
  });
});

describe('the address of a file served by its path', () => {
  it('is /@fs/ and the path with forward slashes, the drive first on Windows', () => {
    expect(fsAddress('/home/me/talk/slides.zd', '/')).toBe('/@fs/home/me/talk/slides.zd');
    expect(fsAddress('D:\\a\\Ma présentation\\slides.zd', '\\')).toBe('/@fs/D:/a/Ma présentation/slides.zd');
    // The server reads it back as the same file.
    const file = resolve('/talks', 'slides.zd');
    expect(serverDocumentPath(`http://127.0.0.1:8765${encodeURI(fsAddress(file))}`, '/')).toBe(file.split(sep).join('/'));
  });
});
