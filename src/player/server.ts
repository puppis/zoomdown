/**
 * What this page may ask of the preview server. Every page the server serves may read through it
 * (the recorded talks, the whiteboard, its status); saving, deleting, rendering, exporting and
 * opening a file in the editor are for a page opened on the computer that runs the server, which
 * refuses them to the other devices of the network (see bin/guard.mjs). A page asks once, as it
 * starts; another device then records and exports as an exported deck does, by downloads.
 */

let acting = false;
let asked: Promise<boolean> | null = null;

/** Whether this page runs under the preview or development server, which it can read through. */
export function serverAvailable(): boolean {
  return Boolean(import.meta.hot);
}

/** Whether this page may save, delete, render, export or open files through the server (known once `askServer` is done). */
export function serverActions(): boolean {
  return serverAvailable() && acting;
}

/** Ask the server, once, whether this page may act through it. */
export function askServer(): Promise<boolean> {
  asked ??= (async () => {
    if (!serverAvailable()) return false;
    try {
      const response = await fetch('/__zoomdown/actions', { cache: 'no-store' });
      const answer = response.ok ? ((await response.json()) as { local?: unknown }) : null;
      acting = answer?.local === true;
    } catch {
      acting = false;
    }
    return acting;
  })();
  return asked;
}
