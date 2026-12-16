// The page that shows what the buttons of a presenter remote send (remote.html, beside index.html),
// in a window of the app.
import { join } from 'node:path';

/** The page's address on the deck's preview server: the page then reads the keys the deck's page saved. */
export const REMOTE_PAGE = '/remote.html';

/**
 * Where the app loads the page from: the preview server when it runs, so that the page reads
 * the keys saved there; else the file, which shows what the remote sends only.
 */
export function remotePage(previewUrl, packageRoot) {
  if (previewUrl) return { url: new URL(REMOTE_PAGE, previewUrl).href };
  return { file: join(packageRoot, 'remote.html') };
}

/** Whether a page the deck opens (a link to a new window) is the remote's test, on the deck's own server. */
export function isRemotePage(url, deckUrl) {
  try {
    const page = new URL(url);
    return page.origin === new URL(deckUrl).origin && page.pathname === REMOTE_PAGE;
  } catch {
    return false;
  }
}
