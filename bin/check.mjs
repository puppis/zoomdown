/**
 * `zoomdown check <deck>`: load a deck without a window and report what the design skill's checks
 * find (editing/skills/zoomdown-slide-design/scripts): the lint of the source (lint_zd.py, when
 * Python is installed), and the layout check run in the page (layout_check.js); with options,
 * pictures of the stops, contact sheets, and the boxes of every element. It draws the deck as
 * `zoomdown mcp` does (renderer.mjs): in a hidden window of the ZoomDown app when the app runs,
 * else in Chrome, Chromium or Edge without a window, else in the app, started for it.
 *
 * Exit status: 0 when the deck loaded (the report says whether it has problems), 1 when it did
 * not, 2 for a mistake in the arguments.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DeckSession, SKILL_SCRIPTS, stopLabel } from './renderer.mjs';

/** The options of `zoomdown check`; throws the command's UsageError for a mistake. */
export async function checkArguments(argv) {
  const { UsageError } = await import('./zoomdown.mjs');
  const options = { deck: null, shots: null, sheets: null, slides: null, geometry: null, chrome: null };
  const value = (i) => {
    if (i >= argv.length || argv[i].startsWith('--')) throw new UsageError(`${argv[i - 1]} needs a value`);
    return argv[i];
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--shots') options.shots = resolve(value(++i));
    else if (arg === '--sheets') options.sheets = resolve(value(++i));
    else if (arg === '--slides') options.slides = new Set(value(++i).split(',').map((id) => id.trim().replace(/^#/, '')).filter(Boolean));
    else if (arg === '--geometry') options.geometry = resolve(value(++i));
    else if (arg === '--chrome') options.chrome = value(++i);
    else if (arg.startsWith('-')) throw new UsageError(`unknown option ${arg}`);
    else if (options.deck) throw new UsageError('check takes one deck at a time');
    else options.deck = resolve(arg);
  }
  if (!options.deck) throw new UsageError('check needs a deck');
  if (!existsSync(options.deck)) throw new UsageError(`deck not found: ${options.deck}`);
  return options;
}

/** A line of stops.txt: the picture's file, the kind of stop, its slide, its view and its line. */
export function stopLine(file, stop) {
  return `${file}  ${stop.kind.padEnd(7)} #${stop.slide}${stop.view > 1 ? `  view ${stop.view}` : ''}${stop.source ? `  line ${stop.source.line}` : ''}`;
}

/** The last stop of each slide, in the order the slides are first visited: the slide with all its clicks played. */
export function lastStops(stops, wanted = () => true) {
  const last = new Map();
  for (const stop of stops) if (wanted(stop.slide)) last.set(stop.slide, stop);
  const order = [...new Set(stops.map((stop) => stop.slide))].filter((slide) => last.has(slide));
  return order.map((slide) => last.get(slide));
}

/** Start the installed app with the deck, when nothing else can draw it: whether it started. */
async function launch(deckPath) {
  const { findApp, launchApp } = await import('./desktop-app.mjs');
  const app = findApp();
  if (!app) return false;
  await launchApp(app, [deckPath]);
  return true;
}

export async function main(argv, { log = console.log } = {}) {
  const options = await checkArguments(argv);
  const { startPreview, parseArgs } = await import('./zoomdown.mjs');
  const session = new DeckSession(options.deck, { chrome: options.chrome, startPreview, parseArgs, launch });
  try {
    await session.open();
    const state = await session.fresh();
    if (state.startsWith('error:')) {
      log(`The deck does not load: ${state.slice(6)}`);
      process.exitCode = 1;
      return;
    }
    const info = session.info;
    log(`${info.title || options.deck}: ${info.stops.length} stops on ${info.slides.length} slides, drawn by ${session.browser.kind === 'app' ? 'the ZoomDown app' : 'Chrome without a window'}.`);
    const lint = await session.lint();
    if (lint !== null) log(`\nLint (lint_zd.py):\n${lint || 'nothing to report'}`);
    log(`\nLayout check:\n${await session.layoutCheck()}`);

    if (options.geometry) {
      mkdirSync(dirname(options.geometry), { recursive: true });
      writeFileSync(options.geometry, `${await session.page.evaluate(readFileSync(join(SKILL_SCRIPTS, 'geometry.js'), 'utf8'))}\n`);
      log(`\nThe boxes of every slide's elements in ${options.geometry}.`);
    }

    const wanted = (slide) => !options.slides || options.slides.has(slide);
    if (options.slides) {
      const known = new Set(info.stops.map((stop) => stop.slide));
      const unknown = [...options.slides].filter((id) => !known.has(id));
      if (unknown.length) log(`\nNo stop on ${unknown.map((id) => `#${id}`).join(', ')}: check the slide ids.`);
      if (!options.shots && !options.sheets) log('\n--slides chooses the slides of the pictures: add --shots DIR or --sheets DIR to take them.');
    }

    if (options.shots) {
      mkdirSync(options.shots, { recursive: true });
      const lines = [];
      for (const stop of info.stops.filter((item) => wanted(item.slide))) {
        const file = `stop-${String(stop.number).padStart(3, '0')}.png`;
        await session.goTo(stop.number);
        writeFileSync(join(options.shots, file), Buffer.from(await session.capture({ width: 1600 }), 'base64'));
        lines.push(stopLine(file, stop));
      }
      writeFileSync(join(options.shots, 'stops.txt'), `${lines.join('\n')}\n`);
      log(`\n${lines.length} pictures of the stops in ${options.shots} (listed in stops.txt).`);
    }

    if (options.sheets) {
      mkdirSync(options.sheets, { recursive: true });
      const chosen = lastStops(info.stops, wanted);
      const lines = [];
      for (let k = 0; k < chosen.length; k += 4) {
        const cells = [];
        for (const stop of chosen.slice(k, k + 4)) {
          await session.goTo(stop.number);
          cells.push({ label: stopLabel(stop), data: await session.capture({ width: 800 }) });
        }
        const file = `sheet-${String(k / 4 + 1).padStart(2, '0')}.png`;
        writeFileSync(join(options.sheets, file), Buffer.from(await session.sheet(cells, { per: 4, width: 1600 }), 'base64'));
        lines.push(`${file}  ${cells.map((cell) => cell.label).join('  ')}`);
      }
      writeFileSync(join(options.sheets, 'sheets.txt'), `${lines.join('\n')}\n`);
      log(`\n${lines.length} contact sheet(s) of ${chosen.length} slides in ${options.sheets} (listed in sheets.txt).`);
    }

    const errors = session.pageErrors();
    if (errors.length) log(`\nThe page reported errors:\n${errors.map((text) => `- ${text}`).join('\n')}`);
  } finally {
    await session.close();
  }
}
