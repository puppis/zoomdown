import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Slide } from '../src/slides';
import { defineDeck } from '../src/deck';
import { PlayerUI } from '../src/player/ui';

const deck = defineDeck({ title: 'Recording keys', deck: () => new Slide('root'), background: '#ffffff', foreground: '#000000' });
let ui: PlayerUI;
let host: HTMLElement;

beforeEach(() => {
  localStorage.clear();
  host = document.createElement('div');
  document.body.append(host);
  ui = new PlayerUI(host, deck, { useLocation: false });
});
afterEach(() => {
  ui.dispose();
  host.remove();
});

const button = (name: string): HTMLButtonElement => ui.root.querySelector(`.${name}`) as HTMLButtonElement;
const settle = () => new Promise((done) => setTimeout(done, 20));

describe('the recording buttons', () => {
  it('take no key press: a click that Space or Enter makes on the focused button starts or stops nothing', async () => {
    const pressed: string[] = [];
    ui.toggleRecording = async () => void pressed.push('record');
    ui.pauseRecording = () => void pressed.push('pause');
    for (const name of ['record-button', 'pause-button']) {
      // A key's click has no pointer press behind it: its detail is 0.
      button(name).focus();
      button(name).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
    }
    await settle();
    expect(pressed).toEqual([]);
    // Clicks with the pointer press them.
    for (const name of ['record-button', 'pause-button']) button(name).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    await settle();
    expect(pressed).toEqual(['record', 'pause']);
  });

  it('leave Space to the deck when they have the focus, as the record dialog gives it back', () => {
    const space = new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true });
    button('record-button').focus();
    button('record-button').dispatchEvent(space);
    // The deck took Space (next step), so the browser will not press the button with it.
    expect(space.defaultPrevented).toBe(true);
    // Any other button keeps Space for itself, as buttons do.
    const other = new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true });
    button('board-button').focus();
    button('board-button').dispatchEvent(other);
    expect(other.defaultPrevented).toBe(false);
  });
});

describe('the step counter', () => {
  it('is a field that shows the stop, and leaves the deck alone when the typed number has nowhere to go', () => {
    const field = ui.root.querySelector('.counter-input') as HTMLInputElement;
    expect(field.getAttribute('aria-label')).toMatch(/Step number/);
    field.focus();
    field.value = '7';
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    // No player yet: nothing to go to, and the field gives the focus back.
    expect(document.activeElement).not.toBe(field);
  });
});
