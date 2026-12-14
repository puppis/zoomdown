/**
 * The desktop app's own dialog for sharing the screen (macOS and Windows): the entire screens and
 * the windows, each with a picture, and a box for the computer's sound. The system's own picker
 * (macOS 15) gives the page a screen without its sound, as the app cannot ask for the sound
 * there; this dialog lets the app hand the sound over too, as a loopback of the sound output.
 *
 * The dialog is a small window of its own, with no access to the app: it gets what to show as
 * plain data and answers through its title (`pick:…`), so it needs no bridge to the app.
 */
import { BrowserWindow } from 'electron';

const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Share the screen</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<style>
  :root { color-scheme: light dark; font: 13px/1.4 system-ui, sans-serif; }
  body { margin: 0; padding: 16px 20px 14px; display: flex; flex-direction: column; height: 100vh; box-sizing: border-box; }
  h1 { font-size: 16px; margin: 0 0 4px; }
  p { margin: 0 0 12px; opacity: .75; }
  h2 { font-size: 12px; font-weight: 600; margin: 10px 0 6px; opacity: .8; }
  main { flex: 1; overflow: auto; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
  .grid button { display: flex; flex-direction: column; align-items: stretch; gap: 4px; padding: 6px; border: 2px solid transparent; border-radius: 8px; background: rgba(128, 128, 128, .12); color: inherit; font: inherit; cursor: pointer; text-align: left; }
  .grid button[aria-pressed=true] { border-color: #2f6fed; background: rgba(47, 111, 237, .15); }
  .grid img { width: 100%; aspect-ratio: 16 / 10; object-fit: contain; background: rgba(0, 0, 0, .25); border-radius: 4px; }
  .grid span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  footer { display: flex; align-items: center; gap: 8px; padding-top: 12px; }
  footer label { flex: 1; display: flex; align-items: center; gap: 6px; }
  footer button { font: inherit; padding: 5px 14px; border-radius: 6px; border: 1px solid rgba(128, 128, 128, .5); background: transparent; color: inherit; }
  footer button.primary { background: #2f6fed; border-color: #2f6fed; color: #fff; }
  footer button:disabled { opacity: .5; }
</style></head>
<body>
<h1>Share the screen</h1>
<p>Choose what to record when you leave the slides. Share your entire screen to show several apps, or select one window to keep the rest private.</p>
<main><h2 id="screens-title">Entire screen</h2><div class="grid" id="screens"></div><h2 id="windows-title">Window</h2><div class="grid" id="windows"></div></main>
<footer><label><input type="checkbox" id="sound"> Include the computer's sound</label><button id="cancel">Cancel</button><button id="share" class="primary" disabled>Share</button></footer>
<script>
  let chosen = null;
  const answer = (value) => { document.title = 'pick:' + JSON.stringify(value); };
  const share = () => { if (chosen) answer({ id: chosen, sound: document.getElementById('sound').checked }); };
  window.show = ({ sources, sound, preselect }) => {
    // null: the deck did not ask for the sound (its setting is off), so there is no box.
    document.getElementById('sound').checked = sound === true;
    document.querySelector('footer label').hidden = sound === null;
    for (const kind of ['screens', 'windows']) {
      const list = sources.filter((source) => source.kind === kind);
      document.getElementById(kind + '-title').hidden = list.length === 0;
      const grid = document.getElementById(kind);
      for (const source of list) {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.setAttribute('aria-pressed', 'false');
        tile.dataset.id = source.id;
        const picture = document.createElement('img');
        picture.alt = '';
        if (source.thumbnail) picture.src = source.thumbnail;
        const name = document.createElement('span');
        name.textContent = source.name;
        tile.title = source.name;
        tile.append(picture, name);
        tile.addEventListener('click', () => {
          chosen = source.id;
          for (const other of document.querySelectorAll('.grid button')) other.setAttribute('aria-pressed', String(other === tile));
          document.getElementById('share').disabled = false;
        });
        tile.addEventListener('dblclick', share);
        grid.append(tile);
        if (source.id === preselect) tile.click();
      }
    }
    document.getElementById('share').focus();
  };
  document.getElementById('share').addEventListener('click', share);
  document.getElementById('cancel').addEventListener('click', () => answer(null));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') answer(null);
    if (event.key === 'Enter' && chosen) share();
  });
</script></body></html>`;

/** The dialog open now, so that a second request while it is open is refused instead of opening another. */
let open = null;

/**
 * Ask which screen or window to share, over `parent`: `sources` as desktopCapturer gives them
 * (screens first), `sound` whether the box for the computer's sound starts ticked (null: no box,
 * the deck did not ask for the sound), `preselect` the id chosen at first. Resolves with `{ source, sound }`, or null when the dialog is cancelled
 * or closed.
 * @param {{ parent: import('electron').BrowserWindow | null, sources: import('electron').DesktopCapturerSource[], sound: boolean | null, preselect?: string }} options
 */
export async function pickSource({ parent, sources, sound, preselect }) {
  if (open) {
    open.focus();
    return null;
  }
  const dialog = new BrowserWindow({
    parent: parent ?? undefined,
    modal: Boolean(parent),
    width: 760,
    height: 560,
    minWidth: 480,
    minHeight: 360,
    show: false,
    title: 'Share the screen',
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, javascript: true },
  });
  open = dialog;
  // The dialog opens nothing and goes nowhere: only its title changes, with the answer.
  dialog.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  dialog.webContents.on('will-navigate', (event) => event.preventDefault());
  const data = {
    sources: sources.map((source) => ({
      id: source.id,
      name: source.name,
      kind: source.id.startsWith('screen:') ? 'screens' : 'windows',
      thumbnail: source.thumbnail && !source.thumbnail.isEmpty() ? source.thumbnail.toDataURL() : null,
    })),
    sound,
    preselect: preselect ?? null,
  };
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      open = null;
      if (!dialog.isDestroyed()) dialog.destroy();
      resolve(value);
    };
    dialog.on('page-title-updated', (event, title) => {
      event.preventDefault();
      if (!title.startsWith('pick:')) return;
      let picked = null;
      try {
        picked = JSON.parse(title.slice(5));
      } catch {
        /* nothing chosen */
      }
      const source = picked ? sources.find((candidate) => candidate.id === picked.id) : null;
      finish(source ? { source, sound: Boolean(picked.sound) } : null);
    });
    dialog.on('closed', () => finish(null));
    dialog.webContents.once('did-finish-load', () => {
      void dialog.webContents.executeJavaScript(`show(${JSON.stringify(data)})`).then(() => dialog.show(), () => finish(null));
    });
    void dialog.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(PAGE)}`).catch(() => finish(null));
  });
}
