import { describe, expect, it } from 'vitest';
import { join, resolve, sep } from 'node:path';
import { packBoard, unpackBoard } from '../src/player/board';
import { boardFileFor, isBoardFile } from '../bin/whiteboard.mjs';
import { initialEvents } from '../src/player/recorder';
import type { InkStroke } from '../src/player/ink';

const pen: InkStroke = { id: 'local-1', tool: 'pen', color: '#EAB308', size: 3, pressure: true, samples: [{ x: 1, y: 2, p: 0.25 }, { x: 3.5, y: -4, p: 0.75 }] };
const mark: InkStroke = { id: 'local-2', tool: 'highlighter', color: '#ffdf00', size: 30, pressure: false, samples: [{ x: 0, y: 0, p: 0.5 }] };

describe('the whiteboard kept beside a deck', () => {
  it('packs strokes as flat lists of numbers and reads them back as they were drawn, in order', () => {
    const file = packBoard({ strokes: [pen, mark], pan: { x: 120, y: -40 } }, new Date('2026-12-09T10:00:00Z'));
    expect(file.saved).toBe('2026-12-09T10:00:00.000Z');
    expect(file.strokes[0].points).toEqual([1, 2, 0.25, 3.5, -4, 0.75]);
    const board = unpackBoard(JSON.parse(JSON.stringify(file)));
    expect(board?.pan).toEqual({ x: 120, y: -40 });
    expect(board?.strokes).toEqual([pen, mark]);
  });

  it('leaves out what does not read as a stroke, and a file without strokes is no whiteboard', () => {
    expect(unpackBoard(null)).toBeNull();
    expect(unpackBoard({ version: 1 })).toBeNull();
    const board = unpackBoard({
      pan: { x: 'far' },
      strokes: [
        { id: 'ok', tool: 'pen', color: '#000', size: 2, pressure: false, points: [0, 0, 2] },
        { id: 'ok', tool: 'pen', color: '#000', size: 2, pressure: false, points: [0, 0, 0.5] },
        { id: 'tool', tool: 'eraser', color: '#000', size: 2, points: [0, 0, 0.5] },
        { id: 'odd', tool: 'pen', color: '#000', size: 2, points: [0, 0] },
        { id: 'nan', tool: 'pen', color: '#000', size: 2, points: [0, 'x', 0.5] },
        { id: 'size', tool: 'pen', color: '#000', size: 0, points: [0, 0, 0.5] },
      ],
    });
    expect(board?.pan).toEqual({ x: 0, y: 0 });
    expect(board?.strokes.map((stroke) => stroke.id)).toEqual(['ok']);
    expect(board?.strokes[0].samples[0].p).toBe(1);
  });

  it('is named after the deck, in its folder, and only for a deck served from the roots', () => {
    // The folder as this system writes it (D:\decks on Windows, whose /@fs/ addresses name the drive).
    const root = resolve('/decks');
    const fs = `/@fs/${root.split(sep).join('/').replace(/^\//, '')}`;
    expect(boardFileFor(`http://127.0.0.1:8000${fs}/talk/slides.zd`, [root], root)).toBe(join(root, 'talk', 'slides.whiteboard.json'));
    expect(boardFileFor('http://127.0.0.1:8000/talk/lecture.md', [root], root)).toBe(join(root, 'talk', 'lecture.whiteboard.json'));
    expect(boardFileFor('http://127.0.0.1:8000/@fs/elsewhere/slides.zd', [root], root)).toBeNull();
    expect(boardFileFor(`http://127.0.0.1:8000${fs}/talk/`, [root], root)).toBeNull();
    expect(isBoardFile('/decks/talk/slides.whiteboard.json')).toBe(true);
    expect(isBoardFile('/decks/talk/slides.zd')).toBe(false);
  });

  it('puts the strokes drawn before a recording into it, so that undoing one of them plays back right', () => {
    const events = initialEvents({ key: 'markup:root', step: 0 }, true, { x: 0, y: 0 }, false, 1, null, { slide: [], board: [pen] });
    const ink = events.filter((event) => event.type === 'ink');
    expect(ink).toEqual([{ type: 'ink', surface: 'board', op: { op: 'replace', strokes: [pen] } }]);
    const replaced = (ink[0] as { op: { strokes: InkStroke[] } }).op.strokes[0];
    expect(replaced.samples).not.toBe(pen.samples);
    expect(initialEvents(null, false, { x: 0, y: 0 }, false, 1).some((event) => event.type === 'ink')).toBe(false);
  });
});
