/**
 * Recordings of talks, kept in a `recordings/` folder next to the deck, one bundle
 * `<name>.zip` each (see bundle.mjs): the media files and the timeline. The player writes a
 * bundle through `POST /__zoomdown/recordings` while the talk runs (open, begin a media file,
 * its chunks, end it, drafts of the timeline, finish), so that stopping leaves nothing to copy;
 * `GET` with a file name streams one entry of a bundle, with ranges, for playback; `PUT` keeps a
 * file the player produced (an exported video) beside the bundle; `DELETE` removes a talk. The
 * folder's `recordings/index.json`, rewritten after every change, is what players read, served
 * here like any file of the deck and copied by the folder export, which also unpacks the
 * bundles for viewers' browsers. Talks saved as plain files by earlier versions are still read.
 */
import { promises as fs } from 'node:fs';
import { createReadStream, existsSync } from 'node:fs';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { documentPath, slashes } from './sync.mjs';
import { BundleWriter, isJournal, readDirectory, readEntry, recoverBundle, writtenElsewhere } from './bundle.mjs';
import { mayAct } from './guard.mjs';

export const FOLDER = 'recordings';

/** Names a recording may have: letters, digits, dots, dashes and underscores, starting with a letter or digit. */
export const NAME = /^[A-Za-z0-9][\w.-]*$/;

/** The files a recording consists of, by its name: its bundle and journal, exported and rendered videos (with a render's working folder), and the plain files of an older talk. */
export function recordingFiles(name, entries) {
  return entries.filter((file) => file === `${name}.json` || file.startsWith(`${name}.`) && file !== 'index.json' || file.startsWith(`.render-${name}.`));
}

/** Whether a file in a recordings folder is a side lane's file, waiting to join its bundle. */
export function isSideFile(file) {
  return file.endsWith('.side');
}

/** The entry in the index for a timeline, read from a bundle (`file` names it) or from a plain file; `movie` is its rendered video, when there is one. */
function indexEntry(name, timeline, file, movie = null) {
  if (timeline?.version !== 1 || !Array.isArray(timeline.events)) return null;
  const media = Array.isArray(timeline.media) ? timeline.media : [];
  return {
    name,
    title: timeline.deck?.title ?? '',
    recorded: timeline.recorded ?? '',
    duration: Number(timeline.duration) || 0,
    media: media.length ? media[0].file : null,
    video: media.some((part) => part?.video),
    // The voice: a camera-lane file recorded with the microphone (one refused gives a silent file, marked voice: false).
    voice: media.some((part) => (!part?.lane || part.lane === 'camera') && part?.voice !== false),
    // Which pictures it has: the camera's (a camera-lane file with a picture), and a filmed screen.
    camera: media.some((part) => part?.video && part?.source !== 'screen'),
    screen: media.some((part) => part?.source === 'screen'),
    ...(media.some((part) => part?.lane === 'system') ? { system: true } : {}),
    parts: media.length,
    ...(file ? { file } : {}),
    ...(movie ? { movie } : {}),
  };
}

/** The rendered video of a talk among a folder's files: `name.video.mp4` as the player names it, or `name.mp4`. */
function movieOf(name, entries) {
  return [`${name}.video.mp4`, `${name}.mp4`, `${name}.video.webm`].find((candidate) => entries.includes(candidate)) ?? null;
}

/** The timeline inside a bundle, or null when the file is not a complete bundle holding one. */
async function bundleTimeline(path, name) {
  const listing = await readDirectory(path);
  const entry = listing?.entries.find((candidate) => candidate.name === `${name}.json`);
  if (!entry) return null;
  try {
    return JSON.parse((await readEntry(path, entry)).toString('utf8'));
  } catch {
    return null;
  }
}

/** Build the index of a recordings folder from the bundles and timelines it holds; a bundle cut short is closed first. */
export async function buildIndex(folder) {
  const recordings = [];
  let entries = [];
  try {
    entries = await fs.readdir(folder);
  } catch {
    return { recordings };
  }
  const bundled = new Set();
  for (const file of entries.sort()) {
    if (extname(file) !== '.zip' || isSideFile(file)) continue;
    const name = basename(file, '.zip');
    const path = join(folder, file);
    // A talk being recorded right now has no directory yet and is not to be closed by the index.
    if (sessions.has(path)) continue;
    if (!(await readDirectory(path))) {
      // Another ZoomDown is recording it: not ours to close.
      if (await writtenElsewhere(path)) continue;
      await recoverBundle(path).catch(() => false);
    }
    const entry = indexEntry(name, await bundleTimeline(path, name), file, movieOf(name, entries));
    if (!entry) continue;
    recordings.push(entry);
    bundled.add(name);
  }
  for (const file of entries) {
    if (extname(file) !== '.json' || file === 'index.json' || bundled.has(basename(file, '.json'))) continue;
    try {
      const entry = indexEntry(basename(file, '.json'), JSON.parse(await fs.readFile(join(folder, file), 'utf8')), null, movieOf(basename(file, '.json'), entries));
      if (entry) recordings.push(entry);
    } catch {
      /* not a timeline */
    }
  }
  recordings.sort((a, b) => a.name.localeCompare(b.name));
  return { recordings };
}

/** The index being written, by folder: one at a time, so that two never close the same talk. */
const indexing = new Map();

export function writeIndex(folder) {
  const run = (indexing.get(folder) ?? Promise.resolve()).catch(() => undefined).then(async () => {
    const index = await buildIndex(folder);
    await fs.mkdir(folder, { recursive: true });
    await fs.writeFile(join(folder, 'index.json'), JSON.stringify(index, null, 2));
    return index;
  });
  indexing.set(folder, run);
  void run.catch(() => undefined).finally(() => {
    if (indexing.get(folder) === run) indexing.delete(folder);
  });
  return run;
}

/**
 * Close the talks of a recordings folder that were cut short (the app closed, the computer
 * stopped, the page stuck while recording) and list them again: true when the list was
 * rewritten. A talk this server or another ZoomDown still writes is left alone.
 */
export async function repairRecordings(folder) {
  let files;
  try {
    files = await fs.readdir(folder);
  } catch {
    return false;
  }
  let left = false;
  for (const file of files) {
    if (!isJournal(file)) continue;
    const bundle = join(folder, file.slice(0, -'.journal'.length));
    if (sessions.has(bundle) || (await writtenElsewhere(bundle))) continue;
    left = true;
  }
  if (!left) return false;
  await writeIndex(folder);
  return true;
}

/** The deck folder a request names, when it lies inside one of the served roots; null otherwise. */
export function deckFolderFor(deck, roots, root) {
  const path = documentPath(deck, root);
  if (!path) return null;
  // A folder is named with a trailing slash (the deck's base URL); a file by its document.
  const folder = /[\/\\]$/.test(deck) ? path.replace(/\/$/, '') : slashes(dirname(path));
  const allowed = roots.map((candidate) => slashes(resolve(candidate)));
  if (!allowed.some((candidate) => folder === candidate || folder.startsWith(`${candidate}/`))) return null;
  return folder.split('/').join(sep);
}

function reply(response, status, payload) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json');
  response.setHeader('Cache-Control', 'no-store');
  response.end(JSON.stringify(payload));
}

function readBody(request, limit) {
  return new Promise((done, fail) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        fail(new Error('The request is too large'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => done(Buffer.concat(chunks)));
    request.on('error', fail);
  });
}

const MEDIA_EXTENSIONS = { 'video/webm': 'webm', 'audio/webm': 'webm', 'video/mp4': 'mp4', 'audio/mp4': 'm4a' };
const CONTENT_TYPES = { webm: 'video/webm', mp4: 'video/mp4', m4a: 'audio/mp4', json: 'application/json' };

/** The name of a talk's media file inside its bundle: `name.webm` for the first part, `name.part2.webm` from the second on. */
export function mediaFileName(name, type, part) {
  return `${name}.${part > 1 ? `part${part}.` : ''}${MEDIA_EXTENSIONS[type] ?? 'webm'}`;
}

/** Whether a changed file belongs to a recordings folder, which must not reload the preview. */
export function isRecordingFile(file) {
  return slashes(file).includes(`/${FOLDER}/`);
}

/** Stream one entry of a bundle, honoring a byte range, as the player's media element asks for it. */
async function serveEntry(response, path, file, range, headOnly = false) {
  const listing = await readDirectory(path);
  const entry = listing?.entries.find((candidate) => candidate.name === file);
  if (!entry || !entry.stored) {
    reply(response, 404, { ok: false, error: `${file} is not in the bundle` });
    return;
  }
  let from = 0;
  let to = entry.size - 1;
  const match = /^bytes=(\d*)-(\d*)$/.exec(range ?? '');
  const partial = Boolean(match) && entry.size > 0;
  if (partial) {
    if (match[1]) from = Math.min(Number(match[1]), entry.size);
    if (match[2]) to = Math.min(Number(match[2]), entry.size - 1);
    else if (!match[1]) from = 0;
    if (from > to) {
      response.statusCode = 416;
      response.setHeader('Content-Range', `bytes */${entry.size}`);
      response.end();
      return;
    }
  }
  response.statusCode = partial ? 206 : 200;
  response.setHeader('Content-Type', CONTENT_TYPES[extname(file).slice(1)] ?? 'application/octet-stream');
  response.setHeader('Accept-Ranges', 'bytes');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Length', String(entry.size ? to - from + 1 : 0));
  if (partial) response.setHeader('Content-Range', `bytes ${from}-${to}/${entry.size}`);
  if (!entry.size || headOnly) {
    response.end();
    return;
  }
  const stream = createReadStream(path, { start: entry.dataOffset + from, end: entry.dataOffset + to });
  stream.on('error', () => response.destroy());
  stream.pipe(response);
}

/** The bundles being written, by path: a talk is written by one page at a time. */
const sessions = new Map();

/** Let go of every bundle being written (the server stops); their journals keep them recoverable. */
export async function releaseBundles() {
  for (const [path, writer] of sessions) {
    sessions.delete(path);
    await writer.release().catch(() => undefined);
  }
}

/**
 * Serve the recordings endpoints. `roots` are the folders whose decks may receive
 * recordings (the deck folder and the watched paths, or the examples folder).
 */
export function recordingStore({ roots = [], limit = 4 * 1024 * 1024 * 1024 } = {}) {
  return {
    name: 'zoomdown-recordings',
    configureServer(server) {
      server.httpServer?.on('close', () => void releaseBundles());
      // A talk cut short is closed and listed when the player of this computer next reads the list of talks.
      server.middlewares.use(async (request, response, next) => {
        const path = (request.url ?? '').split('?')[0];
        const listing = `/${FOLDER}/index.json`;
        if ((request.method === 'GET' || request.method === 'HEAD') && path.endsWith(listing) && mayAct(request)) {
          try {
            const folder = deckFolderFor(`http://localhost${path.slice(0, -listing.length)}/`, roots.length ? roots : [server.config.root], server.config.root);
            if (folder) await repairRecordings(join(folder, FOLDER));
          } catch {
            /* the list is served as it is */
          }
        }
        next();
      });
      server.middlewares.use('/__zoomdown/recordings', async (request, response) => {
        const url = new URL(request.url ?? '/', 'http://localhost');
        const name = url.searchParams.get('name') ?? '';
        const folder = deckFolderFor(url.searchParams.get('deck') ?? '', roots.length ? roots : [server.config.root], server.config.root);
        try {
          if (!folder) {
            reply(response, 400, { ok: false, error: 'The deck is not served from here' });
            return;
          }
          if (!NAME.test(name)) {
            reply(response, 400, { ok: false, error: 'Invalid recording name' });
            return;
          }
          const target = join(folder, FOLDER);
          const bundle = join(target, `${name}.zip`);
          if (request.method === 'POST') {
            const op = url.searchParams.get('op') ?? '';
            if (op === 'open') {
              // Starting a talk, or continuing one: the bundle is created, or cut back to its media.
              const previous = sessions.get(bundle);
              if (previous) {
                sessions.delete(bundle);
                await previous.release();
              }
              const writer = await BundleWriter.open(bundle, `${name}.json`);
              sessions.set(bundle, writer);
              console.log(`[zoomdown] ${writer.names.length ? 'Continuing' : 'Recording'} ${join(FOLDER, `${name}.zip`)}`);
              reply(response, 200, { ok: true, file: `${name}.zip`, parts: writer.names.length });
              return;
            }
            const writer = sessions.get(bundle);
            if (!writer) {
              reply(response, 409, { ok: false, error: 'This talk is not being recorded here (the server may have restarted)' });
              return;
            }
            // The filmed screen and the computer's sound are lanes of their own, recorded beside the camera: their chunks wait in files beside the bundle.
            const lane = url.searchParams.get('lane');
            const side = lane === 'screen' || lane === 'system' ? lane : null;
            if (op === 'begin') {
              const part = Number(url.searchParams.get('part') ?? '1');
              const file = mediaFileName(name, (request.headers['content-type'] ?? '').split(';')[0].trim(), part);
              if (side) await writer.beginSide(file, side);
              else await writer.begin(file);
              reply(response, 200, { ok: true, file });
              return;
            }
            if (op === 'chunk') {
              const body = await readBody(request, 256 * 1024 * 1024);
              if (side) await writer.writeSide(body, side);
              else await writer.write(body);
              reply(response, 200, { ok: true });
              return;
            }
            if (op === 'end') {
              if (side) {
                await writer.endSide(side);
                reply(response, 200, { ok: true });
                return;
              }
              const entry = await writer.end();
              reply(response, 200, { ok: true, file: entry?.name ?? null, size: entry?.size ?? 0 });
              return;
            }
            if (op === 'draft' || op === 'finish') {
              const timeline = JSON.parse((await readBody(request, 256 * 1024 * 1024)).toString('utf8'));
              if (timeline?.version !== 1 || !Array.isArray(timeline.events)) throw new Error('Not a timeline');
              if (op === 'draft') {
                await writer.draft(timeline);
                reply(response, 200, { ok: true });
                return;
              }
              sessions.delete(bundle);
              await writer.putFile(`${name}.json`, Buffer.from(JSON.stringify(timeline), 'utf8'));
              await writer.finish();
              const index = await writeIndex(target);
              const { size } = await fs.stat(bundle);
              console.log(`[zoomdown] Saved ${join(FOLDER, `${name}.zip`)} (${(size / 1e6).toFixed(1)} MB, ${writer.names.length - 1} media file${writer.names.length === 2 ? '' : 's'})`);
              reply(response, 200, { ok: true, file: `${name}.zip`, index });
              return;
            }
            reply(response, 400, { ok: false, error: 'Unknown operation' });
            return;
          }
          if (request.method === 'PUT') {
            // A file the player produced (an exported video), kept beside the talk's bundle.
            const kind = url.searchParams.get('kind') ?? '';
            if (!/^[a-z0-9]{1,5}$/.test(kind) || kind === 'zip' || kind === 'json') {
              reply(response, 400, { ok: false, error: 'Unknown kind' });
              return;
            }
            const file = `${name}.${kind}`;
            const body = await readBody(request, limit);
            await fs.mkdir(target, { recursive: true });
            await fs.writeFile(join(target, file), body);
            console.log(`[zoomdown] Saved ${join(FOLDER, file)} (${(body.length / 1e6).toFixed(1)} MB)`);
            reply(response, 200, { ok: true, file });
            return;
          }
          if (request.method === 'DELETE') {
            const writer = sessions.get(bundle);
            if (writer) {
              sessions.delete(bundle);
              await writer.release();
            }
            if (existsSync(target)) {
              for (const file of recordingFiles(name, await fs.readdir(target))) await fs.rm(join(target, file), { recursive: true, force: true });
              await writeIndex(target);
            }
            reply(response, 200, { ok: true });
            return;
          }
          if (request.method === 'GET' || request.method === 'HEAD') {
            const file = url.searchParams.get('file');
            if (file) {
              if (!/^[\w.-]+$/.test(file) || isJournal(file)) {
                reply(response, 400, { ok: false, error: 'Invalid file name' });
                return;
              }
              await serveEntry(response, bundle, file, request.headers.range, request.method === 'HEAD');
              return;
            }
            reply(response, 200, { ok: true, ...(await buildIndex(target)) });
            return;
          }
          reply(response, 405, { ok: false, error: 'Method not allowed' });
        } catch (error) {
          reply(response, 400, { ok: false, error: error.message });
        }
      });
    },
  };
}
