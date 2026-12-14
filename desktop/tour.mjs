/**
 * The tour deck as a starting point, downloaded from the documentation site into a folder of
 * the user's, where it can be read, edited and record talks. The app does not carry the tour:
 * the site publishes it, as `tour.zip` with `tour.json` beside it, from the same commit as the
 * tour it shows, so a copy is always the tour of the site.
 */
import { promises as fs, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { BundleWriter, crc32, readDirectory, readEntry } from '../bin/bundle.mjs';

/**
 * The deck of a copy of the tour: `slides.zd`, or the `slides.md` of a copy made before decks
 * took the `.zd` extension.
 */
export function tourDeck(target) {
  const deck = join(target, 'slides.zd');
  const older = join(target, 'slides.md');
  return !existsSync(deck) && existsSync(older) ? older : deck;
}

/** The folder the copy gets inside the one chosen. */
export const TOUR_FOLDER = 'zoomdown-tour';

/** Where the tour is published: the documentation site, which holds `tour.json` and `tour.zip`. */
export const TOUR_SITE = 'https://puppis.github.io/zoomdown/';

/** Whether a file of the tour's folder belongs to the deck: not its talks, its builds, its saved whiteboard or a system file. */
function deckFile(path) {
  const parts = path.split('/');
  if (parts.some((part) => part.startsWith('.') || part === 'recordings' || part === 'build' || part === 'node_modules')) return false;
  return !/\.whiteboard\.json$/.test(path);
}

/** Every file of `folder` that belongs to the deck, as paths relative to it with forward slashes, sorted. */
async function deckFiles(folder) {
  const found = [];
  const walk = async (dir) => {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      const name = relative(folder, path).split(sep).join('/');
      if (!deckFile(name)) continue;
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile()) found.push(name);
    }
  };
  await walk(folder);
  return found.sort();
}

/**
 * Pack the tour folder `source` into the zip `zipPath` (files stored as they are, under their
 * paths in the folder) and describe it: the version of ZoomDown it is written for, how many files
 * and bytes, and the zip's SHA-256, for `tour.json`.
 */
export async function packTour(source, zipPath, version) {
  await fs.rm(zipPath, { force: true });
  const writer = await BundleWriter.open(zipPath, null);
  const files = await deckFiles(source);
  for (const name of files) await writer.putFile(name, await fs.readFile(join(source, ...name.split('/'))));
  await writer.finish();
  const zip = await fs.readFile(zipPath);
  return { version, files: files.length, bytes: zip.length, sha256: createHash('sha256').update(zip).digest('hex') };
}

/** A path from the zip as a path under `target`, or null when it would land anywhere else (absolute, `..`, a drive). */
function safeTarget(target, name) {
  if (!name || name.endsWith('/') || name.includes('\\') || name.startsWith('/') || /^[A-Za-z]:/.test(name)) return null;
  const parts = name.split('/');
  if (parts.some((part) => part === '' || part === '.' || part === '..')) return null;
  const path = resolve(target, ...parts);
  return path.startsWith(resolve(target) + sep) ? path : null;
}

/**
 * Unpack the tour's zip into `target`, files written over any already there (the talks and the
 * whiteboard of an earlier copy are not in the zip, so they stay). Every file is checked against
 * its checksum. Resolves with the number of files.
 */
export async function unpackTour(zipPath, target) {
  const listing = await readDirectory(zipPath);
  if (!listing || !listing.entries.length) throw new Error('the downloaded file is not a ZoomDown tour');
  let count = 0;
  for (const entry of listing.entries) {
    const path = safeTarget(target, entry.name);
    if (!path || !deckFile(entry.name)) continue;
    const data = await readEntry(zipPath, entry);
    if ((crc32(data) >>> 0) !== (entry.crc >>> 0)) throw new Error(`${entry.name} is damaged in the download`);
    await fs.mkdir(dirname(path), { recursive: true });
    await fs.writeFile(path, data);
    count += 1;
  }
  if (!existsSync(join(target, 'slides.zd'))) throw new Error('the downloaded tour is missing slides.zd');
  return count;
}

/** Compare two versions `a.b.c`: negative when `a` is older than `b`, positive when newer, 0 when equal. */
export function compareVersions(a, b) {
  const parts = (version) => String(version).replace(/^v/, '').split(/[.-]/).slice(0, 3).map((part) => Number.parseInt(part, 10) || 0);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

/** What the site says of the tour it publishes: `tour.json`. */
export async function tourInfo({ site = TOUR_SITE, fetch = globalThis.fetch } = {}) {
  const response = await fetch(new URL('tour.json', site).href, { cache: 'no-store' });
  if (!response.ok) throw new Error(`the site answered ${response.status}`);
  const info = await response.json();
  if (!info || typeof info.version !== 'string' || typeof info.sha256 !== 'string') throw new Error('the website has no tour information');
  return info;
}

/**
 * Download the tour the site publishes into `parent`/zoomdown-tour and return the deck's path.
 * A copy there already is left alone (an error with code EEXIST and the `target` path) unless
 * `replace`, which writes the deck's files over it again and keeps anything else there, such as
 * recorded talks. `info` is the site's `tour.json`, read before (to compare versions first);
 * `scratch` a folder for the download.
 */
export async function downloadTour(parent, { replace = false, info, scratch, site = TOUR_SITE, fetch = globalThis.fetch } = {}) {
  const target = join(parent, TOUR_FOLDER);
  if (existsSync(target) && !replace) throw Object.assign(new Error(`${target} exists already`), { code: 'EEXIST', target });
  const described = info ?? await tourInfo({ site, fetch });
  const response = await fetch(new URL('tour.zip', site).href, { cache: 'no-store' });
  if (!response.ok) throw new Error(`the site answered ${response.status}`);
  const zip = Buffer.from(await response.arrayBuffer());
  if (createHash('sha256').update(zip).digest('hex') !== described.sha256) throw new Error('the download is incomplete or damaged. Try again');
  await fs.mkdir(scratch, { recursive: true });
  const zipPath = join(scratch, `tour-${process.pid}-${Date.now()}.zip`);
  await fs.writeFile(zipPath, zip);
  try {
    await fs.mkdir(target, { recursive: true });
    await unpackTour(zipPath, target);
  } finally {
    await fs.rm(zipPath, { force: true });
  }
  return join(target, 'slides.zd');
}
