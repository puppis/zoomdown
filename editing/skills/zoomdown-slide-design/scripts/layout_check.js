// ZoomDown layout check. Evaluate this whole file in the page of a loaded deck (the page that
// `zoomdown serve deck.zd` opens, or the development page with ?deck=…), for instance with a
// browser tool's "run JavaScript" action. It returns a short text report of what a reader would
// see as a mistake:
//   - OUT: an element or a tile that leaves its slide (its content shows in the parent's view);
//   - OVERLAP: two texts (or a text and a tile) whose boxes cross while both are on screen;
//   - TILE: a tile too small for the child's title to be read from its parent;
//   - VIEW: on a slide whose viewport moves ([[move-viewport]]), a text that appears at a click
//     outside the view the audience sees then (or cut by its edge);
//   - CHAIN: in a chain of pages (sibling tiles of one size, each overlapping the one before and
//     sharing its left or top edge, a long section read through a moving window), content of two
//     pages that crosses on the parent, or the camera zooming out between two pages;
//   - STOPS: the number of stops of the deck, and how many each slide takes, with its chains.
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

  // The elements a slide shows by the end of its own program, and those it ever shows.
  const shownAtEnd = (slide, ids) => { const snaps = visibility(slide, ids); return snaps[snaps.length - 1]; };
  const everShown = (slide, ids) => { const snaps = visibility(slide, ids); return new Map(ids.map((i) => [i, snaps.some((m) => m.get(i) ?? true)])); };
  // A child's texts, in its parent's units: its tile's corner plus the child's units scaled to the tile.
  const textsOnParent = (c, tile, shown) => {
    const scale = (tile.x1 - tile.x0) / c.width;
    const kinds = kindsOf(c.spec);
    const result = [];
    for (const [eid, o] of c.elements) {
      if (!TEXTUAL.has(kinds.get(eid))) continue;
      let b;
      try { b = box(o, c.width, c.height); } catch { continue; }
      if (!isFinite(b.x0) || !(shown.get(eid) ?? true)) continue;
      result.push({ id: eid, b: { x0: tile.x0 + b.x0 * scale, x1: tile.x0 + b.x1 * scale, y0: tile.y0 + b.y0 * scale, y1: tile.y0 + b.y1 * scale } });
    }
    return result;
  };
  const near = (u, v, by) => Math.abs(u - v) <= by;
  // Two tiles chained: one size, crossing, the same left edge (a column) or top edge (a row).
  const chained = (a, b) => near(a.x1 - a.x0, b.x1 - b.x0, TOL) && near(a.y1 - a.y0, b.y1 - b.y0, TOL) && cross(a, b) && (near(a.x0, b.x0, TOL) || near(a.y0, b.y0, TOL));
  // Clips name their slide by its id, which is not its place in the list when a deck has hidden slides.
  const keyOf = new Map(z.navigation.slides.map((sl) => [sl.id, sl.key]));
  const slideIndex = new Map(z.navigation.slides.map((sl) => [sl.key, sl.id]));

  const out = [];
  const perSlide = [];
  // The stops the player plays on each slide: its entry, its clicks, the returns to it from a child.
  const clipsOf = new Map();
  for (const c of z.navigation.clips) {
    const key = keyOf.get(c.slide) ?? String(c.slide);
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
    // Chains: each tile chained to the latest tile visited before it that it continues (a smaller
    // tile may be visited between two pages); `next` when it is visited right after that one.
    const tiles = items.filter((it) => it.kind === 'tile');
    const links = [];
    for (let k = 1; k < tiles.length; k++) {
      for (let j = k - 1; j >= 0; j--) {
        if (chained(tiles[j].b, tiles[k].b)) { links.push([tiles[j], tiles[k], j === k - 1]); break; }
      }
    }
    const linked = new Set(links.flatMap(([a, b]) => [a, b]));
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
        if (a.kind === 'tile' && b.kind === 'tile' && linked.has(a) && linked.has(b) && chained(a.b, b.b)) continue;
        if (!cross(a.b, b.b)) continue;
        if (a.id.startsWith(b.id + '.') || b.id.startsWith(a.id + '.')) continue; // a member and its block
        const together = a.kind === 'tile' || b.kind === 'tile' || snaps.some((m) => (m.get(a.id) ?? true) && (m.get(b.id) ?? true));
        if (together) out.push(`OVERLAP #${id}: ${a.id} (${a.kind}) ${fmt(a.b)} and ${b.id} (${b.kind}) ${fmt(b.b)}`);
      }
    }
    // TILE: a child's 80-point title reads at about 80 * tile width / child width points on the parent
    // (a page that continues another has no title of its own).
    const titled = (c) => (c.spec?.items ?? []).some((item) => item.level === 1);
    for (const it of items.filter((x) => x.kind === 'tile' && titled(x.child))) {
      const cw = it.child.width;
      const shown = 80 * (it.b.x1 - it.b.x0) / cw;
      if (shown < 16) out.push(`TILE    #${id}: ${it.id} is ${r2(it.b.x1 - it.b.x0)} wide for a ${cw}-wide child: its title shows at about ${Math.round(shown)} pt, too small to read from the parent`);
    }
    // CHAIN: the content of two chained pages, both on the parent, must not cross; and the camera
    // goes straight from one page to the next (a caption shown at the parent's stop, or a step of
    // the parent between them, makes it zoom out).
    const clips = z.navigation.clips;
    const here = slideIndex.get(`markup:${id}`);
    for (const [a, b, next] of links) {
      const ka = a.child.spec.id, kb = b.child.spec.id;
      const ta = textsOnParent(a.child, a.b, shownAtEnd(a.child, [...a.child.elements.keys()]));
      const tb = textsOnParent(b.child, b.b, everShown(b.child, [...b.child.elements.keys()]));
      const scaleTol = TOL * (b.b.x1 - b.b.x0) / b.child.width;
      // The view of the next page starts inside this one: a block across that line shows cut there.
      const down = near(a.b.x0, b.b.x0, TOL) && b.b.y0 > a.b.y0 + TOL;
      const across = near(a.b.y0, b.b.y0, TOL) && b.b.x0 > a.b.x0 + TOL;
      for (const x of ta) {
        const cut = down ? x.b.y0 < b.b.y0 - scaleTol && x.b.y1 > b.b.y0 + scaleTol : across ? x.b.x0 < b.b.x0 - scaleTol && x.b.x1 > b.b.x0 + scaleTol : false;
        if (cut) out.push(`CHAIN   #${id}: #${ka}'s ${x.id} crosses the ${down ? 'top' : 'left'} edge of #${kb}'s view, which shows it cut: end that half of #${ka} on a whole block`);
      }
      for (const x of ta) for (const y of tb) {
        if (Math.min(x.b.x1, y.b.x1) - Math.max(x.b.x0, y.b.x0) > scaleTol && Math.min(x.b.y1, y.b.y1) - Math.max(x.b.y0, y.b.y0) > scaleTol) {
          out.push(`CHAIN   #${id}: #${kb}'s ${y.id} crosses #${ka}'s ${x.id} where the pages overlap: start #${kb}'s flow lower (flow-top) or end #${ka} sooner`);
        }
      }
      const ea = clips.findIndex((c) => keyOf.get(c.slide) === `markup:${ka}` && c.kind === 'entry');
      const eb = clips.findIndex((c) => keyOf.get(c.slide) === `markup:${kb}` && c.kind === 'entry');
      if (next && ea >= 0 && eb > ea && clips.slice(ea + 1, eb).some((c) => c.slide === here)) {
        out.push(`CHAIN   #${id}: the camera zooms out between #${ka} and #${kb}: give the pages' includes preview when they have step=-1 captions, and let nothing of #${id} change between them`);
      }
    }
    const chains = [];
    for (const [a, b] of links) {
      const last = chains[chains.length - 1];
      if (last && last[last.length - 1] === a) last.push(b);
      else chains.push([a, b]);
    }
    // VIEW: what appears at a click stands inside the view of that click.
    const views = s.views && s.views.length > 1 ? s.views : null;
    if (views) {
      const [vw, vh] = s.viewSize;
      const appear = new Map();
      for (const st of s.animationSteps ?? []) for (const ch of st.changes ?? []) if (ch.action === 'show' && !appear.has(ch.target)) appear.set(ch.target, st.number);
      // A member of a group appears with its group unless it has a step of its own: the group's
      // id is the member's up to its last dot.
      const appearing = (id) => {
        for (let name = id; name; name = name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : '') {
          if (appear.has(name)) return appear.get(name);
        }
        return 0;
      };
      for (const it of items.filter((x) => TEXTUAL.has(x.kind))) {
        const step = appearing(it.id);
        let view = views[0];
        for (const v of views) if (v.step <= step) view = v;
        const { b } = it;
        const outside = b.x0 < view.x - TOL || b.x1 > view.x + vw + TOL || b.y0 < view.y - TOL || b.y1 > view.y + vh + TOL;
        if (outside) out.push(`VIEW    #${id}: ${it.id} (${it.kind}) appears at click ${step} at ${fmt(b)}, not inside the view then, (${r2(view.x)},${r2(view.y)})-(${r2(view.x + vw)},${r2(view.y + vh)}): move the viewport first, or give it a later step`);
      }
    }
    const n = clipsOf.get(`markup:${id}`) ?? 0;
    const chainText = chains.length ? `, chain${chains.length > 1 ? 's' : ''} ${chains.map((ch) => ch.map((t) => `#${t.child.spec.id}`).join(' > ')).join('; ')}` : '';
    const viewText = views ? `, ${views.length} views` : '';
    perSlide.push(`${'  '.repeat(depth)}#${id}: ${n} stop(s), ${items.filter((x) => x.kind !== 'tile').length} elements, ${(s.children ?? []).length} children${viewText}${chainText}`);
  }
  const head = `${slides.length} slides, ${z.navigation.clips.length} stops (each entry, click and return to a parent is one).`;
  return [head, ...perSlide, '', out.length ? `${out.length} problem(s):` : 'No problem found.', ...out].join('\n');
})()
