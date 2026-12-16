/**
 * Where the desktop app listens for `zoomdown mcp` (desktop/assistant.mjs): a socket in a folder
 * of the user's own, or on Windows a named pipe in the user's name. Both ends compute it the same
 * way, so that nothing has to be written down for them to meet.
 */
import { homedir, tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';

/** Unix sockets take paths of about 104 bytes at most. */
const SOCKET_PATH_MAX = 100;

export function assistantSocket({ platform = process.platform, env = process.env, home = homedir(), user = safeUser(), uid = process.getuid?.() ?? 0 } = {}) {
  if (platform === 'win32') return `\\\\.\\pipe\\zoomdown-assistant-${String(user).replace(/[^\w.-]/g, '_')}`;
  const folder = platform === 'darwin' ? join(home, 'Library', 'Caches', 'ZoomDown') : env.XDG_RUNTIME_DIR || join(home, '.cache', 'zoomdown');
  const path = join(folder, 'assistant.sock');
  return Buffer.byteLength(path) <= SOCKET_PATH_MAX ? path : join(tmpdir(), `zoomdown-assistant-${uid}.sock`);
}

function safeUser() {
  try {
    return userInfo().username;
  } catch {
    return 'user';
  }
}
