#!/usr/bin/env node
// Compare two geometry files of a deck (check_deck.mjs --geometry, or geometry.js saved from the page),
// before and after a revision: which elements moved or changed size, by how much, slide by slide, and
// which came or went. Element ids made up by ZoomDown (element-3, columns-4.column-5…) change when the
// source above them changes; give an element an id when you want to follow it.
//
//   node scripts/compare_geometry.mjs before.json after.json [--min 0.02]
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
let min = 0.02;
const files = [];
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--min') min = Number(args[++i]);
  else files.push(args[i]);
}
if (files.length !== 2 || !(min >= 0)) {
  console.log('usage: node compare_geometry.mjs before.json after.json [--min UNITS]');
  process.exit(2);
}
const [before, after] = files.map((file) => JSON.parse(readFileSync(file, 'utf8')));
const r2 = (v) => Math.round(v * 100) / 100;
const bySlide = (geometry) => new Map((geometry.slides ?? []).map((slide) => [slide.id, slide]));
const old = bySlide(before);
const now = bySlide(after);
const lines = [];
for (const [id, slide] of now) {
  const was = old.get(id);
  if (!was) { lines.push(`#${id}: new slide`); continue; }
  const elements = new Map(was.elements.map((e) => [e.id, e]));
  const changes = [];
  for (const e of slide.elements) {
    const prior = elements.get(e.id);
    elements.delete(e.id);
    if (!prior) { changes.push(`  + ${e.id} (${e.kind}) at (${e.box[0]},${e.box[1]})`); continue; }
    const [dx, dy] = [e.box[0] - prior.box[0], e.box[1] - prior.box[1]];
    const [dw, dh] = [(e.box[2] - e.box[0]) - (prior.box[2] - prior.box[0]), (e.box[3] - e.box[1]) - (prior.box[3] - prior.box[1])];
    const parts = [];
    if (Math.abs(dx) >= min || Math.abs(dy) >= min) parts.push(`moved (${r2(dx)}, ${r2(dy)})`);
    if (Math.abs(dw) >= min || Math.abs(dh) >= min) parts.push(`size (${r2(dw)}, ${r2(dh)})`);
    if (parts.length) changes.push(`  ${e.id} (${e.kind}) ${parts.join(', ')}, now at (${e.box[0]},${e.box[1]})`);
  }
  for (const e of elements.values()) changes.push(`  - ${e.id} (${e.kind})`);
  if (changes.length) lines.push(`#${id}:`, ...changes);
}
for (const id of old.keys()) if (!now.has(id)) lines.push(`#${id}: gone`);
console.log(lines.length ? lines.join('\n') : `Nothing moved by ${min} or more.`);
