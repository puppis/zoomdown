/**
 * The whiteboard kept beside a deck: `<deck>.whiteboard.json` in the deck's folder (for
 * `slides.zd`, `slides.whiteboard.json`), which the player writes through
 * `PUT /__zoomdown/whiteboard?deck=<the deck's URL>` when the presenter saves the whiteboard,
 * removes with `DELETE` when the whiteboard saved is empty, and reads with `GET` when the deck
 * opens. The file is the player's (see src/player/board.ts); the server only checks that it holds
 * strokes, and writes it whole, so that a save cut short leaves the previous one in place.
 */
import { promises as fs } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { documentPath } from './sync.mjs';
import { deckFolderFor } from './recordings.mjs';

/** The end of a whiteboard file's name, after the deck's own name without its extension. */
export const BOARD_SUFFIX = '.whiteboard.json';

/** The whiteboard file of the deck at `deck` (its URL under the server, or a path); null for a deck not served from `roots`. */
export function boardFileFor(deck, roots, root) {
  // A folder has no file to name the whiteboard after.
  if (typeof deck !== 'string' || /[/\\]$/.test(deck)) return null;
  const folder = deckFolderFor(deck, roots, root);
  const path = documentPath(deck, root);
  if (!folder || !path) return null;
  const name = basename(path);
  const stem = name.slice(0, name.length - extname(name).length) || name;
  return join(folder, `${stem}${BOARD_SUFFIX}`);
}

/** Whether a file is a deck's whiteboard, which the player writes itself: saving one reloads nothing. */
export function isBoardFile(file) {
  return typeof file === 'string' && file.endsWith(BOARD_SUFFIX);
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
        fail(new Error('The whiteboard is too large to save'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => done(Buffer.concat(chunks)));
    request.on('error', fail);
  });
}

/** Serves `/__zoomdown/whiteboard` for the decks under `roots` (the server's root when empty). */
export function boardStore({ roots = [], limit = 64 * 1024 * 1024 } = {}) {
  return {
    name: 'zoomdown-whiteboard',
    configureServer(server) {
      server.middlewares.use('/__zoomdown/whiteboard', async (request, response) => {
        const url = new URL(request.url ?? '/', 'http://localhost');
        const file = boardFileFor(url.searchParams.get('deck') ?? '', roots.length ? roots : [server.config.root], server.config.root);
        if (!file) {
          reply(response, 400, { ok: false, error: 'The deck is not served from here' });
          return;
        }
        try {
          if (request.method === 'GET' || request.method === 'HEAD') {
            let text;
            try {
              text = await fs.readFile(file, 'utf8');
            } catch (error) {
              if (error?.code === 'ENOENT') {
                reply(response, 404, { ok: false, error: 'No whiteboard is saved for this deck' });
                return;
              }
              throw error;
            }
            response.statusCode = 200;
            response.setHeader('Content-Type', 'application/json');
            response.setHeader('Cache-Control', 'no-store');
            response.end(request.method === 'HEAD' ? undefined : text);
            return;
          }
          if (request.method === 'PUT') {
            const body = await readBody(request, limit);
            let board;
            try {
              board = JSON.parse(body.toString('utf8'));
            } catch {
              board = null;
            }
            if (!board || typeof board !== 'object' || !Array.isArray(board.strokes)) {
              reply(response, 400, { ok: false, error: 'That is not a whiteboard' });
              return;
            }
            const draft = `${file}.${process.pid}.part`;
            await fs.writeFile(draft, `${JSON.stringify(board)}\n`);
            await fs.rename(draft, file);
            console.log(`[zoomdown] Saved the whiteboard (${board.strokes.length} strokes) to ${basename(file)}`);
            reply(response, 200, { ok: true, file: basename(file) });
            return;
          }
          if (request.method === 'DELETE') {
            const removed = await fs.rm(file).then(() => true, (error) => {
              if (error?.code === 'ENOENT') return false;
              throw error;
            });
            if (removed) console.log(`[zoomdown] Removed the whiteboard ${basename(file)}`);
            reply(response, 200, { ok: true, file: basename(file), removed });
            return;
          }
          reply(response, 405, { ok: false, error: 'Not allowed' });
        } catch (error) {
          reply(response, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
      });
    },
  };
}
