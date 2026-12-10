import { describe, expect, it } from 'vitest';
import { promises as fs, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BundleWriter } from '../bin/bundle.mjs';
import { compareVersions, downloadTour, packTour, unpackTour, TOUR_FOLDER } from '../desktop/tour.mjs';

async function scratch(): Promise<string> {
  return fs.mkdtemp(join(tmpdir(), 'zoomdown-tour-test-'));
}

async function write(path: string, text: string): Promise<void> {
  await fs.mkdir(join(path, '..'), { recursive: true });
  await fs.writeFile(path, text);
}

/** A small tour folder: the deck, nested files, and what never travels (talks, builds, a saved whiteboard, system files). */
async function tourFolder(): Promise<string> {
  const dir = await scratch();
  await write(join(dir, 'slides.zd'), '::: slide {#s}\n# Hello\n:::\n');
  await write(join(dir, 'parts', 'appendix.zd'), '::: slide {#appendix}\n:::\n');
  await write(join(dir, 'assets', 'note.txt'), 'a file in a folder');
  await write(join(dir, 'recordings', 'talk.zip'), 'a recorded talk');
  await write(join(dir, 'build', 'tour.html'), 'an export');
  await write(join(dir, 'slides.whiteboard.json'), '{}');
  await write(join(dir, '.DS_Store'), 'system');
  return dir;
}

/** A fetch that serves `files` by the last part of the address, as a site would. */
function site(files: Record<string, Buffer | string>): typeof fetch {
  return (async (url: string) => {
    const name = String(url).split('/').pop() as string;
    const body = files[name];
    if (body === undefined) return new Response('missing', { status: 404 });
    return new Response(typeof body === 'string' ? body : new Uint8Array(body));
  }) as unknown as typeof fetch;
}

describe('the tour as a download', () => {
  it('is packed with its folders and without talks, builds, whiteboards or system files, and unpacked as it was', async () => {
    const source = await tourFolder();
    const out = await scratch();
    const info = await packTour(source, join(out, 'tour.zip'), '1.2.3');
    expect(info).toMatchObject({ version: '1.2.3', files: 3 });
    expect(info.sha256).toBe(createHash('sha256').update(await fs.readFile(join(out, 'tour.zip'))).digest('hex'));
    const target = join(out, 'copy');
    await fs.mkdir(target);
    expect(await unpackTour(join(out, 'tour.zip'), target)).toBe(3);
    expect(await fs.readFile(join(target, 'parts', 'appendix.zd'), 'utf8')).toContain('#appendix');
    expect(await fs.readFile(join(target, 'assets', 'note.txt'), 'utf8')).toBe('a file in a folder');
    for (const left of ['recordings', 'build', 'slides.whiteboard.json', '.DS_Store']) expect(existsSync(join(target, left)), left).toBe(false);
  });

  it('never writes outside the folder it is unpacked into', async () => {
    const out = await scratch();
    const zip = join(out, 'evil.zip');
    const writer = await BundleWriter.open(zip, null as unknown as string);
    await writer.putFile('slides.zd', Buffer.from('::: slide {#s}\n:::\n'));
    for (const name of ['../outside.txt', 'a/../../outside2.txt', '/absolute.txt', 'C:/drive.txt', 'back\\slash.txt']) await writer.putFile(name, Buffer.from('no'));
    await writer.finish();
    const target = join(out, 'inside');
    await fs.mkdir(target);
    expect(await unpackTour(zip, target)).toBe(1);
    expect(existsSync(join(out, 'outside.txt'))).toBe(false);
    expect(existsSync(join(out, 'outside2.txt'))).toBe(false);
    expect((await fs.readdir(target)).sort()).toEqual(['slides.zd']);
  });

  it('is downloaded into a folder of its own, kept when there already, written afresh on request with the talks left alone', async () => {
    const source = await tourFolder();
    const out = await scratch();
    const info = await packTour(source, join(out, 'tour.zip'), '1.2.3');
    const fetch = site({ 'tour.json': JSON.stringify(info), 'tour.zip': await fs.readFile(join(out, 'tour.zip')) });
    const parent = join(out, 'documents');
    await fs.mkdir(parent);
    const deck = await downloadTour(parent, { scratch: join(out, 'tmp'), site: 'https://example.org/zoomdown/', fetch });
    expect(deck).toBe(join(parent, TOUR_FOLDER, 'slides.zd'));
    expect(existsSync(deck)).toBe(true);
    await expect(downloadTour(parent, { scratch: join(out, 'tmp'), site: 'https://example.org/zoomdown/', fetch })).rejects.toMatchObject({ code: 'EEXIST' });
    // A talk recorded in the copy, and an edit to the deck: downloading afresh restores the deck and keeps the talk.
    await write(join(parent, TOUR_FOLDER, 'recordings', 'mine.zip'), 'my talk');
    await fs.writeFile(deck, 'edited');
    await downloadTour(parent, { replace: true, scratch: join(out, 'tmp'), site: 'https://example.org/zoomdown/', fetch });
    expect(await fs.readFile(deck, 'utf8')).toContain('# Hello');
    expect(await fs.readFile(join(parent, TOUR_FOLDER, 'recordings', 'mine.zip'), 'utf8')).toBe('my talk');
  });

  it('refuses a damaged download and says when the site has no tour', async () => {
    const source = await tourFolder();
    const out = await scratch();
    const info = await packTour(source, join(out, 'tour.zip'), '1.2.3');
    const zip = await fs.readFile(join(out, 'tour.zip'));
    const damaged = Buffer.from(zip);
    damaged[40] ^= 0xff;
    const parent = join(out, 'documents');
    await fs.mkdir(parent);
    await expect(downloadTour(parent, { scratch: join(out, 'tmp'), site: 'https://example.org/z/', fetch: site({ 'tour.json': JSON.stringify(info), 'tour.zip': damaged }) })).rejects.toThrow(/damaged/);
    await expect(downloadTour(parent, { replace: true, scratch: join(out, 'tmp'), site: 'https://example.org/z/', fetch: site({}) })).rejects.toThrow(/404/);
  });

  it('compares versions, so that a tour newer than the app is noticed', () => {
    expect(compareVersions('0.9.4', '0.9.0')).toBeGreaterThan(0);
    expect(compareVersions('0.9.0', '0.9.4')).toBeLessThan(0);
    expect(compareVersions('v0.10.0', '0.9.12')).toBeGreaterThan(0);
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
  });

  it('packs the real tour with its deck, pictures and parts, and none of its talks', async () => {
    const out = await scratch();
    const info = await packTour(join(__dirname, '..', 'examples', 'tour'), join(out, 'tour.zip'), '0.0.0');
    const target = join(out, 'copy');
    await fs.mkdir(target);
    await unpackTour(join(out, 'tour.zip'), target);
    for (const file of ['slides.zd', 'parts/appendix.zd', 'parts/footer.zd', 'assets/slides.pdf', 'code-slides.ts', 'samples/talk.zd']) expect(existsSync(join(target, ...file.split('/'))), file).toBe(true);
    expect(existsSync(join(target, 'recordings'))).toBe(false);
    expect(info.bytes).toBeLessThan(2 * 1024 * 1024);
  });
});
