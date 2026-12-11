/**
 * Who may act through the preview server. The server listens on the network when asked (`--host`,
 * and the desktop app unless `--local`), so that a tablet can pair and other devices can watch the
 * deck and its recorded talks. Saving, deleting, rendering, exporting and opening a file in the
 * editor are for this computer only: a request under `/__zoomdown/` that does one of these is
 * refused when it comes from another address, or from a page of another site open in a browser
 * of this computer (its `Origin` or `Sec-Fetch-Site` says so). Reading stays open to every
 * device the server lets in.
 *
 *   GET /__zoomdown/actions     { ok: true, local }: whether this page may act (the player asks once)
 */
import { networkInterfaces } from 'node:os';

const PREFIX = '/__zoomdown/';
const ACTIONS = '/__zoomdown/actions';
/** Requests that act although they are read with GET: the editor sync's jump and edit. */
const ACTING_READS = '/__zoomdown/sync/';

/** An address as the socket and the interfaces give it: lowercase, without an IPv4-mapped prefix or a zone. */
function plain(address) {
  return String(address ?? '').toLowerCase().replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, '').replace(/%.*$/, '');
}

/** Every address of this computer, the loopback and the network ones alike. */
export function ownAddresses() {
  const own = new Set(['::1']);
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) own.add(plain(entry.address));
  }
  return own;
}

/** Whether a client address is this computer's: the loopback, or one of its own network addresses. */
export function isLocalAddress(address, own = ownAddresses()) {
  const value = plain(address);
  if (!value) return false;
  return value.startsWith('127.') || own.has(value);
}

/** Whether a request under `/__zoomdown/` asks the server to do something rather than to read. */
export function isAction(method, path) {
  const lower = path.toLowerCase();
  if (!lower.startsWith(PREFIX)) return false;
  if (!['GET', 'HEAD', 'OPTIONS'].includes(String(method ?? 'GET').toUpperCase())) return true;
  return lower.startsWith(ACTING_READS) && lower.length > ACTING_READS.length;
}

/** Whether the request comes from a page of another site (or from no site at all, such as a sandboxed frame). */
export function fromOtherSite(headers) {
  const site = headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return true;
  const origin = headers.origin;
  if (!origin) return false;
  try {
    return new URL(origin).host !== String(headers.host ?? '').toLowerCase();
  } catch {
    return true;
  }
}

/** Whether this client may act through the server: it is this computer, and not a page of another site. */
export function mayAct(request, own) {
  return isLocalAddress(request.socket?.remoteAddress, own) && !fromOtherSite(request.headers ?? {});
}

/** Why the server refuses the request, or null when it may go on. */
export function refusal(request, own) {
  const path = (request.url ?? '/').split('?')[0];
  if (!isAction(request.method, path)) return null;
  if (!isLocalAddress(request.socket?.remoteAddress, own)) return 'Only the computer that runs ZoomDown can save, delete or open files through it';
  if (fromOtherSite(request.headers ?? {})) return 'A page of another site cannot act through ZoomDown';
  return null;
}

function reply(response, status, payload) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json');
  response.setHeader('Cache-Control', 'no-store');
  response.end(JSON.stringify(payload));
}

/** The Vite plugin that refuses actions from other devices and other sites; it goes first among the plugins. */
export function localActions() {
  return {
    name: 'zoomdown-local-actions',
    configureServer(server) {
      // The computer's addresses change when a cable or a network comes and goes: read them again now and then.
      let own = ownAddresses();
      let read = Date.now();
      server.middlewares.use((request, response, next) => {
        const url = request.url ?? '/';
        if (!url.toLowerCase().startsWith(PREFIX)) {
          next();
          return;
        }
        if (Date.now() - read > 5000) {
          own = ownAddresses();
          read = Date.now();
        }
        if (url.split('?')[0].toLowerCase() === ACTIONS && (request.method === 'GET' || request.method === 'HEAD')) {
          reply(response, 200, { ok: true, local: mayAct(request, own) });
          return;
        }
        const reason = refusal(request, own);
        if (reason) {
          reply(response, 403, { ok: false, error: reason });
          return;
        }
        next();
      });
    },
  };
}
