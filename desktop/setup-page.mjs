/**
 * The dialog of the app's setup (setup.mjs): the zoomdown command, the text editors and the AI
 * assistants found, each with a box ticked for what to set up and a line on its state; then, in
 * the same window, what was done and what is left to the user.
 *
 * Like the share dialog (picker.mjs), it is a window with no access to the app: it gets plain
 * data and answers through its title (`pick:…` with the rows chosen, `reveal` to show the zip,
 * `close`), so it needs no bridge to the app.
 */
import { BrowserWindow } from 'electron';

const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Set Up ZoomDown</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<style>
  :root { color-scheme: light dark; font: 13px/1.45 system-ui, sans-serif; }
  body { margin: 0; padding: 16px 20px 14px; display: flex; flex-direction: column; height: 100vh; box-sizing: border-box; }
  h1 { font-size: 16px; margin: 0 0 4px; }
  p.intro { margin: 0 0 10px; opacity: .8; }
  main { flex: 1; overflow: auto; }
  h2 { font-size: 12px; font-weight: 600; margin: 12px 0 4px; opacity: .8; }
  label.row { display: grid; grid-template-columns: auto 1fr; gap: 0 8px; align-items: start; padding: 5px 6px; border-radius: 6px; }
  label.row:hover { background: rgba(128, 128, 128, .1); }
  label.row input { margin: 2px 0 0; }
  label.row .name { font-weight: 500; }
  label.row .note { grid-column: 2; opacity: .7; font-size: 12px; }
  label.row.unavailable { opacity: .6; }
  ul.results { list-style: none; margin: 0; padding: 0; }
  ul.results li { display: grid; grid-template-columns: 1.2em 1fr; gap: 4px; padding: 2px 0; }
  ul.results li.todo { font-weight: 600; }
  ul.results li.error { color: #d33; }
  ul.results li::before { opacity: .8; }
  ul.results li.done::before { content: '✓'; color: #2a8a3a; }
  ul.results li.todo::before { content: '→'; }
  ul.results li.plain::before { content: '·'; }
  ul.results li.error::before { content: '✕'; }
  ul.results li.warn { font-weight: 600; color: #b35c00; }
  ul.results li.warn::before { content: '⚠'; }
  @media (prefers-color-scheme: dark) { ul.results li.warn { color: #ffb44d; } }
  /* An app's copy of the skill out of date: said first, in a box that the eye cannot miss. */
  .warning { margin: 0 0 12px; padding: 8px 10px; border-radius: 6px; border: 1px solid #e0a030; background: rgba(255, 180, 40, .16); font-weight: 600; }
  .warning::before { content: '⚠ '; }
  label.row .note.warn { opacity: 1; color: #b35c00; font-weight: 600; }
  @media (prefers-color-scheme: dark) { label.row .note.warn { color: #ffb44d; } }
  ul.results li.section { display: block; font-size: 12px; font-weight: 600; margin: 12px 0 2px; opacity: .8; }
  ul.results li.section::before { content: none; }
  footer { display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding-top: 12px; }
  footer .hint { flex: 1; opacity: .7; font-size: 12px; }
  footer button { font: inherit; padding: 5px 14px; border-radius: 6px; border: 1px solid rgba(128, 128, 128, .5); background: transparent; color: inherit; }
  footer button.primary { background: #2f6fed; border-color: #2f6fed; color: #fff; }
  footer button:disabled { opacity: .5; }
  [hidden] { display: none !important; }
</style></head>
<body>
<h1 id="title">Set up ZoomDown</h1>
<p class="intro" id="intro"></p>
<main id="choices"></main>
<main id="done" hidden><p class="warning" id="warning" hidden></p><ul class="results" id="results"></ul></main>
<footer>
  <span class="hint" id="hint">You can reopen setup from the ZoomDown or Help menu.</span>
  <button id="later">Not Now</button><button id="apply" class="primary">Set Up</button>
  <button id="reveal" hidden>Show Zip File</button><button id="close" class="primary" hidden>Done</button>
</footer>
<script>
  const say = (value) => { document.title = value; };
  const GROUPS = { command: 'The command', editors: 'Text editors', assistants: 'AI assistants' };
  window.show = ({ rows, intro, heading }) => {
    if (heading) document.getElementById('title').textContent = heading;
    document.getElementById('intro').textContent = intro;
    const box = document.getElementById('choices');
    let group = null;
    for (const row of rows) {
      if (row.group !== group) {
        group = row.group;
        const title = document.createElement('h2');
        title.textContent = GROUPS[group] || group;
        box.append(title);
      }
      const label = document.createElement('label');
      label.className = 'row' + (row.state === 'unavailable' ? ' unavailable' : '');
      const tick = document.createElement('input');
      tick.type = 'checkbox';
      tick.checked = row.on;
      tick.disabled = row.state === 'unavailable';
      tick.dataset.id = row.id;
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = row.name;
      const note = document.createElement('span');
      note.className = row.warning ? 'note warn' : 'note';
      note.textContent = row.note || '';
      label.append(tick, name, note);
      box.append(label);
    }
    if (!rows.length) box.textContent = 'Nothing to set up here.';
    document.getElementById('apply').focus();
  };
  window.results = ({ results, zip }) => {
    document.getElementById('choices').hidden = true;
    document.getElementById('done').hidden = false;
    document.getElementById('intro').textContent = results.some((r) => r.kind === 'todo' || r.kind === 'warn' || r.kind === 'error') ? 'Check the items in bold to finish setup.' : 'Done.';
    const warned = results.filter((r) => r.kind === 'warn').map((r) => r.text);
    const warning = document.getElementById('warning');
    warning.hidden = !warned.length;
    warning.textContent = warned.join(' ') + (warned.length && zip ? ' Click Show Zip File to find the new one, then replace the old version in the app.' : '');
    const list = document.getElementById('results');
    let section = null;
    for (const result of results) {
      if (result.section !== section) {
        section = result.section;
        const title = document.createElement('li');
        title.className = 'section';
        title.textContent = section;
        list.append(title);
      }
      const item = document.createElement('li');
      item.className = result.kind;
      const text = document.createElement('span');
      text.textContent = result.text;
      item.append(text);
      list.append(item);
    }
    if (!results.length) list.textContent = 'Nothing changed.';
    for (const id of ['later', 'apply']) document.getElementById(id).hidden = true;
    document.getElementById('hint').hidden = true;
    document.getElementById('reveal').hidden = !zip;
    document.getElementById('close').hidden = false;
    document.getElementById('close').focus();
  };
  window.working = () => {
    for (const id of ['later', 'apply']) document.getElementById(id).disabled = true;
    document.getElementById('intro').textContent = 'Setting up…';
  };
  document.getElementById('apply').addEventListener('click', () => {
    say('pick:' + JSON.stringify([...document.querySelectorAll('input[type=checkbox]')].filter((t) => t.checked && !t.disabled).map((t) => t.dataset.id)));
  });
  document.getElementById('later').addEventListener('click', () => say('later'));
  document.getElementById('close').addEventListener('click', () => say('close'));
  document.getElementById('reveal').addEventListener('click', () => { say('reveal'); setTimeout(() => say('Set Up ZoomDown'), 50); });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') say(document.getElementById('close').hidden ? 'later' : 'close');
  });
</script></body></html>`;

/** The dialog open now: a second request focuses it instead of opening another. */
let open = null;

/**
 * Show the setup dialog over `parent` with `rows` (setup.mjs's setupRows) and an `intro` line.
 * When the user chooses, `apply(chosen)` does it and returns `{ results, zip }`, which the dialog
 * shows; `reveal(zip)` shows the zip in the file manager. Resolves with `{ chosen }` when the user
 * set up, or `{ chosen: null }` when they put it off (Not Now, or the window closed first).
 */
export async function showSetup({ parent, rows, intro, heading = null, apply, reveal }) {
  if (open) {
    open.focus();
    return { chosen: null, busy: true };
  }
  const dialog = new BrowserWindow({
    parent: parent ?? undefined,
    modal: false,
    width: 640,
    height: 600,
    minWidth: 480,
    minHeight: 380,
    show: false,
    title: 'Set Up ZoomDown',
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true },
  });
  open = dialog;
  dialog.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  dialog.webContents.on('will-navigate', (event) => event.preventDefault());
  return new Promise((resolve) => {
    let chosen = null;
    let zip = null;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      open = null;
      if (!dialog.isDestroyed()) dialog.destroy();
      resolve({ chosen });
    };
    dialog.on('page-title-updated', (event, title) => {
      event.preventDefault();
      if (title === 'later' || title === 'close') return finish();
      if (title === 'reveal') {
        if (zip) reveal(zip);
        return undefined;
      }
      if (!title.startsWith('pick:') || chosen) return undefined;
      try {
        chosen = JSON.parse(title.slice(5));
      } catch {
        return undefined;
      }
      void dialog.webContents.executeJavaScript('working()').catch(() => undefined);
      void Promise.resolve(apply(chosen)).then((done) => {
        zip = done.zip ?? null;
        if (!dialog.isDestroyed()) void dialog.webContents.executeJavaScript(`results(${JSON.stringify(done)})`).catch(() => undefined);
      }, (error) => {
        if (!dialog.isDestroyed()) void dialog.webContents.executeJavaScript(`results(${JSON.stringify({ results: [{ section: 'Setup', text: `Setup failed: ${error.message ?? error}`, kind: 'error' }], zip: null })})`).catch(() => undefined);
      });
      return undefined;
    });
    dialog.on('closed', finish);
    dialog.webContents.once('did-finish-load', () => {
      void dialog.webContents.executeJavaScript(`show(${JSON.stringify({ rows, intro, heading })})`).then(() => dialog.show(), finish);
    });
    void dialog.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(PAGE)}`).catch(finish);
  });
}
