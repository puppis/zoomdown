/**
 * The whiteboard kept beside a deck: `<deck>.whiteboard.json` in the deck's folder, written by the
 * preview server when the presenter saves the whiteboard, and read when the deck opens, so that a
 * drawing made in one session is there in the next. The strokes are kept as they were drawn, in
 * surface units, with their samples packed as flat lists of numbers.
 */
import type { InkSample, InkStroke, InkTool } from './ink';
import { serverActions, serverAvailable } from './server';

const ENDPOINT = '/__zoomdown/whiteboard';

/** A whiteboard as saved: its strokes, oldest first, and where it was scrolled to. */
export interface SavedBoard {
  strokes: InkStroke[];
  pan: { x: number; y: number };
}

interface PackedStroke {
  id: string;
  tool: InkTool;
  color: string;
  size: number;
  pressure: boolean;
  /** x, y and pressure of each sample in turn. */
  points: number[];
}

interface BoardFile {
  version: 1;
  saved: string;
  pan: { x: number; y: number };
  strokes: PackedStroke[];
}

/** Whether this page runs under the preview or development server, which reads the whiteboard beside the deck. */
export function boardStoreAvailable(): boolean {
  return serverAvailable();
}

/** Whether this page may also save the whiteboard: on the computer that runs the server. */
export function boardSaveAvailable(): boolean {
  return serverActions();
}

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** The file's content for a whiteboard; the strokes' own order is kept, which is their order on the board. */
export function packBoard(board: SavedBoard, saved = new Date()): BoardFile {
  return {
    version: 1,
    saved: saved.toISOString(),
    pan: { x: board.pan.x, y: board.pan.y },
    strokes: board.strokes.map((stroke) => ({
      id: stroke.id,
      tool: stroke.tool,
      color: stroke.color,
      size: stroke.size,
      pressure: stroke.pressure,
      points: stroke.samples.flatMap((sample) => [sample.x, sample.y, sample.p]),
    })),
  };
}

/** The whiteboard a file holds; strokes that do not read as strokes are left out. */
export function unpackBoard(value: unknown): SavedBoard | null {
  if (!value || typeof value !== 'object') return null;
  const file = value as Partial<BoardFile>;
  if (!Array.isArray(file.strokes)) return null;
  const pan = file.pan && finite(file.pan.x) && finite(file.pan.y) ? { x: file.pan.x, y: file.pan.y } : { x: 0, y: 0 };
  const strokes: InkStroke[] = [];
  const ids = new Set<string>();
  for (const item of file.strokes as Array<Partial<PackedStroke>>) {
    if (!item || typeof item.id !== 'string' || !item.id || ids.has(item.id)) continue;
    if (item.tool !== 'pen' && item.tool !== 'highlighter') continue;
    if (typeof item.color !== 'string' || !finite(item.size) || item.size <= 0 || !Array.isArray(item.points)) continue;
    const points = item.points;
    if (points.length < 3 || points.length % 3 !== 0 || !points.every(finite)) continue;
    const samples: InkSample[] = [];
    for (let i = 0; i < points.length; i += 3) samples.push({ x: points[i], y: points[i + 1], p: Math.min(1, Math.max(0, points[i + 2])) });
    ids.add(item.id);
    strokes.push({ id: item.id, tool: item.tool, color: item.color, size: item.size, pressure: item.pressure === true, samples });
  }
  return { strokes, pan };
}

function endpoint(deck: string): string {
  return `${ENDPOINT}?${new URLSearchParams({ deck })}`;
}

/** The whiteboard saved beside the deck whose file is at `deck`, or null when there is none (or no server). */
export async function loadBoard(deck: string): Promise<SavedBoard | null> {
  if (!boardStoreAvailable()) return null;
  try {
    const response = await fetch(endpoint(deck), { cache: 'no-store' });
    if (!response.ok) return null;
    return unpackBoard(await response.json());
  } catch {
    return null;
  }
}

/**
 * Save the whiteboard beside the deck; an empty one removes the file. Returns the file's name
 * (and, for an empty one, whether there was a file to remove), or throws with the server's reason.
 */
export async function saveBoard(deck: string, board: SavedBoard): Promise<{ file: string; removed?: boolean }> {
  const empty = board.strokes.length === 0;
  const response = await fetch(endpoint(deck), {
    method: empty ? 'DELETE' : 'PUT',
    headers: empty ? {} : { 'Content-Type': 'application/json' },
    body: empty ? undefined : JSON.stringify(packBoard(board)),
  });
  const answer = (await response.json().catch(() => ({}))) as { ok?: boolean; file?: string; removed?: boolean; error?: string };
  if (!response.ok || !answer.ok) throw new Error(answer.error ?? `The server answered ${response.status}`);
  return { file: answer.file ?? '', removed: answer.removed };
}
