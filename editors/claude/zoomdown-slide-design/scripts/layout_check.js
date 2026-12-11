// ZoomDown layout check. Evaluate this whole file in the page of a loaded deck (the page that
// `zoomdown serve deck.zd` opens, or the development page with ?deck=…), for instance with a
// browser tool's "run JavaScript" action. It returns a short text report of what a reader would
// see as a mistake:
//   - OUT: an element or a tile that leaves its slide (its content shows in the parent's view);
//   - OVERLAP: two texts (or a text and a tile) whose boxes cross while both are on screen;
//   - TILE: a tile too small for the child's title to be read from its parent;
//   - STOPS: the number of stops of the deck, and how many each slide takes.
// It only reads the laid-out slides; it changes nothing. Boxes are in slide units, from the
// slide's top-left corner, y downward, as the markup writes them.
(() => {
  const z = window.zoomdown;
  if (!z || !z.presenter) return 'No deck in this page (window.zoomdown is missing): wait for it to load, or read the error it shows.';
  const TOL = 0.05; // units of overlap or overflow that do not count
  const slides = [];
  const walk = (s, depth) => { if (s.spec) slides.push({ s, depth }); for (const c of s.children ?? []) walk(c, depth + 1); };
  walk(z.presenter.root, 0);

  // The kind of each element, from the parsed slide: text, math, code, table, chart, image, a shape…
  const kindsOf = (spec) => {
    const kinds = new Map();
    const seen = new Set();
    const visit = (item) => {
      if (!item || typeof item !== 'object' || seen.has(item)) return;
      seen.add(item);
      if (typeof item.id === 'string' && typeof item.kind === 'string') kinds.set(item.id, item.kind);
      for (const key of ['items', 'members', 'children', 'elements', 'lines', 'columns', 'rows']) {
        const v = item[key];
        if (Array.isArray(v)) v.forEach(visit);
        else if (v instanceof Map) [...v.values()].forEach(visit);
      }
    };
    (spec.items ?? []).forEach(visit);
    return kinds;
  };
  const TEXTUAL = new Set(['text', 'math', 'code', 'table', 'chart']);

  // Which elements are on screen at each step of a slide: an element first shown by a step is
  // hidden before it; one first hidden by a step is on screen from the start.
  const visibility = (slide, ids) => {
    const steps = slide.animationSteps ?? [];
    const first = new Map();
    for (const st of steps) {
      for (const ch of st.changes ?? []) {
        if (!first.has(ch.target)) first.set(ch.target, ch.action === 'transform' ? 'hide' : ch.action);
        // A transform turns its element into the target, which was hidden until then.
        if (ch.action === 'transform' && ch.to && !first.has(ch.to)) first.set(ch.to, 'show');
      }
    }
    const state = new Map(ids.map((id) => [id, first.get(id) !== 'show']));
    const snapshots = [new Map(state)];
    for (const st of steps) {
      for (const ch of st.changes ?? []) {
        if (ch.action === 'show') state.set(ch.target, true);
        else if (ch.action === 'hide') state.set(ch.target, false);
        else if (ch.action === 'transform') { state.set(ch.target, false); if (ch.to) state.set(ch.to, true); }
      }
      snapshots.push(new Map(state));
    }
    return snapshots;
  };

  const r2 = (v) => Math.round(v * 100) / 100;
  const box = (o, w, h) => {
    // Engine boxes are centered, y upward; report them from the top-left corner, y downward.
    const l = o.getLeft()[0], rt = o.getRight()[0], t = o.getTop()[1], b = o.getBottom()[1];
    return { x0: l + w / 2, x1: rt + w / 2, y0: h / 2 - t, y1: h / 2 - b };
  };
  const fmt = (b) => `(${r2(b.x0)},${r2(b.y0)})-(${r2(b.x1)},${r2(b.y1)})`;
  const cross = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > TOL && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > TOL;

  const out = [];
  const perSlide = [];
  // The stops the player plays on each slide: its entry, its clicks, the returns to it from a child.
  const clipsOf = new Map();
  for (const c of z.navigation.clips) {
    const key = z.navigation.slides[c.slide]?.key ?? String(c.slide);
    clipsOf.set(key, (clipsOf.get(key) ?? 0) + 1);
  }
  for (const { s, depth } of slides) {
    const id = s.spec.id;
    const w = s.width, h = s.height;
    const kinds = kindsOf(s.spec);
    const items = [];
    for (const [eid, o] of s.elements) {
      let b;
      try { b = box(o, w, h); } catch { continue; }
      if (!isFinite(b.x0) || b.x1 - b.x0 <= 0) continue;
      items.push({ id: eid, kind: kinds.get(eid) ?? 'other', b });
    }
    for (const c of s.children ?? []) {
      if (!c.viewport) continue;
      try { items.push({ id: `tile #${c.spec?.id ?? c.name}`, kind: 'tile', b: box(c.viewport, w, h), child: c }); } catch {}
    }
    // OUT: anything past the slide's edges.
    for (const it of items) {
      const { b } = it;
      const over = Math.max(-b.x0, b.x1 - w, -b.y0, b.y1 - h);
      if (over > TOL) out.push(`OUT     #${id}: ${it.id} (${it.kind}) leaves the ${w}x${h} slide by ${r2(over)}: ${fmt(b)}`);
    }
    // OVERLAP: texts (and tiles) that cross while both are shown.
    const snaps = visibility(s, items.map((it) => it.id));
    const textual = items.filter((it) => TEXTUAL.has(it.kind) || it.kind === 'tile');
    for (let i = 0; i < textual.length; i++) {
      for (let j = i + 1; j < textual.length; j++) {
        const a = textual[i], b = textual[j];
        if (a.kind === 'tile' && b.kind === 'tile') { if (!cross(a.b, b.b)) continue; }
        else if (!cross(a.b, b.b)) continue;
        if (a.id.startsWith(b.id + '.') || b.id.startsWith(a.id + '.')) continue; // a member and its block
        const together = a.kind === 'tile' || b.kind === 'tile' || snaps.some((m) => (m.get(a.id) ?? true) && (m.get(b.id) ?? true));
        if (together) out.push(`OVERLAP #${id}: ${a.id} (${a.kind}) ${fmt(a.b)} and ${b.id} (${b.kind}) ${fmt(b.b)}`);
      }
    }
    // TILE: a child's 80-point title reads at about 80 * tile width / child width points on the parent.
    for (const it of items.filter((x) => x.kind === 'tile')) {
      const cw = it.child.width;
      const shown = 80 * (it.b.x1 - it.b.x0) / cw;
      if (shown < 16) out.push(`TILE    #${id}: ${it.id} is ${r2(it.b.x1 - it.b.x0)} wide for a ${cw}-wide child: its title shows at about ${Math.round(shown)} pt, too small to read from the parent`);
    }
    const n = clipsOf.get(`markup:${id}`) ?? 0;
    perSlide.push(`${'  '.repeat(depth)}#${id}: ${n} stop(s), ${items.filter((x) => x.kind !== 'tile').length} elements, ${(s.children ?? []).length} children`);
  }
  const head = `${slides.length} slides, ${z.navigation.clips.length} stops (each entry, click and return to a parent is one).`;
  return [head, ...perSlide, '', out.length ? `${out.length} problem(s):` : 'No problem found.', ...out].join('\n');
})()
