// ZoomDown layout check. Evaluate this whole file in the page of a loaded deck (at the address that
// `zoomdown open deck.zd` prints, or the development page with ?deck=…), for instance with a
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
// Then warnings on alignment and spacing, each with the slide, the elements and the amount, read
// from the same boxes (parts of drawings, which their own coordinates place, are left out):
//   - EDGE: blocks whose left edges lie within 0.3 of each other without matching (a title at 0.5
//     over text at 0.65, a panel sticking out of the text column);
//   - LEVEL: frames, panels, tiles and pictures side by side whose tops differ by 0.02 to 0.3,
//     neither their centers nor their bottoms matching (two framed listings in two columns);
//   - BASELINE: texts of one row (the same kind and size, side by side, tops within 0.3) that do
//     not share a baseline;
//   - MARGIN: anything but a tile past the right or the bottom margin (the bottom on a slide whose
//     view stays, a picture excepted; neither edge on a page of a chain that goes on past it), and
//     a title whose offset from the top-left corner differs from the layout margin;
//   - CRAMPED: less than 0.45 between content and a block anchored to the bottom edge (a key
//     line, a note), or less than 0.4 (what .medskip leaves) between a panel ([[box]]) and what
//     follows under it (0.35 between two frames, which the markup notes space by 0.4);
//   - OVERLAP (a warning here): a text crossing or touching an icon, an artwork, a picture, a
//     shape or a panel without standing inside it; circles, ellipses, polygons, polylines and arcs
//     by the outline they draw, the rest by their box.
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

  // What each element of a slide is, from the parsed slide (its kind, heading level and
  // attributes), and the drawing that holds it, if any: a group, a graph or a timeline places its
  // parts by its own coordinates, so the alignment checks see the drawing as one block.
  const DRAWINGS = new Set(['group', 'graph', 'timeline']);
  const ARRANGING = new Set(['grid', 'stack', 'multicol']);
  const describe = (spec) => {
    const info = new Map();
    const inside = new Map();
    // What a grid, a stack, a multicol or an align block places (its rows line up by its own rule).
    const arranged = new Set();
    // What a box surrounds: the box stands for it.
    const framed = new Set();
    const boxTargets = new Map();
    const seen = new Set();
    const mark = (container, top, depth = 0) => {
      if (depth > 20) return;
      for (const member of [...(container.items ?? []), ...(container.members ?? [])]) {
        if (!member || typeof member !== 'object') continue;
        if (typeof member.id === 'string' && member.id !== top) inside.set(member.id, top);
        if (member.items || member.members) mark(member, top, depth + 1);
      }
    };
    const visit = (item) => {
      if (!item || typeof item !== 'object' || seen.has(item)) return;
      seen.add(item);
      if (typeof item.id === 'string' && typeof item.kind === 'string') info.set(item.id, { kind: item.kind, level: item.level ?? 0, attrs: item.attributes ?? {}, list: Boolean(item.list) });
      if (typeof item.id === 'string' && DRAWINGS.has(item.kind)) mark(item, item.id);
      if (ARRANGING.has(item.kind)) for (const member of item.members ?? []) if (typeof member?.id === 'string') arranged.add(member.id);
      if (item.align && typeof item.id === 'string') arranged.add(item.id);
      if (item.kind === 'box') {
        const targets = String(item.attributes?.target ?? '').split(/\s+/).filter(Boolean).map((target) => target.replace(/\.text$/, ''));
        boxTargets.set(item.id, targets);
        for (const target of targets) framed.add(target);
      }
      for (const key of ['items', 'members', 'children', 'elements', 'lines', 'columns', 'rows']) {
        const v = item[key];
        if (Array.isArray(v)) v.forEach(visit);
        else if (v instanceof Map) [...v.values()].forEach(visit);
      }
    };
    (spec.items ?? []).forEach(visit);
    // A drawing inside a drawing: its parts belong to the outermost one.
    for (const [id, top] of inside) {
      let outer = top;
      for (let k = 0; k < 20 && inside.has(outer); k++) outer = inside.get(outer);
      inside.set(id, outer);
    }
    return { info, inside, arranged, framed, boxTargets };
  };
  // Blocks lined up by their left edges; frames and pictures lined up by their tops; texts by
  // their baselines; what a text must not touch.
  const BLOCKS = new Set(['text', 'math', 'code', 'table', 'chart', 'image', 'iframe', 'video', 'icon', 'custom', 'box', 'rectangle', 'group', 'tile']);
  // A group is left out: most hold text, which lines up by its baselines.
  const FRAMES = new Set(['box', 'rectangle', 'tile', 'image', 'iframe', 'video', 'table', 'chart', 'custom']);
  const LINED = new Set(['text', 'math', 'code']);
  // Dots are left out: one marks a point, often a text's own anchor.
  const SOLID = new Set(['icon', 'custom', 'image', 'iframe', 'video', 'rectangle', 'circle', 'ellipse', 'polygon', 'polyline', 'arc', 'box']);
  const CONNECTIONS = new Set(['arrow', 'line']);
  const MATCH = 0.03; // edges this close match
  const NEAR = 0.3; // edges this close should match
  const ROOM = 0.45; // the least space above a block at the bottom edge
  const PANEL_ROOM = 0.4; // under a panel, what .medskip leaves against it
  const FRAME_ROOM = 0.35; // between two frames
  const ROUNDING = 0.005; // gaps this much short of a least space are that space, measured
  // Shapes measured by the outline they draw, not by their box: a text beside a ring, a slope or a
  // cup stays clear of it, and one inside their box may still cross them.
  const OUTLINED = new Set(['circle', 'ellipse', 'polygon', 'polyline', 'arc']);
  const OUTLINE_SAMPLES = 8; // points per curve of an outline
  // The outline of `o` as polylines in slide units (from the top-left corner, y downward): each
  // curve of each path it is drawn with (a dashed or hand-drawn outline is several), sampled.
  const outlineOf = (o, w, h) => {
    const lines = [];
    for (const part of o.getFamily?.() ?? [o]) {
      if (typeof part.getPoints !== 'function') continue;
      const points = part.getPoints();
      if (!points || points.length < 4) continue;
      const lengths = part.getEffectiveSubpathLengths?.() ?? part.getSubpathLengths?.() ?? [points.length];
      let first = 0;
      for (const length of lengths) {
        const path = points.slice(first, first + length);
        first += length;
        if (path.length < 4) continue;
        const line = [[path[0][0] + w / 2, h / 2 - path[0][1]]];
        for (let i = 0; i + 3 < path.length; i += 3) {
          const [p0, p1, p2, p3] = path.slice(i, i + 4);
          for (let k = 1; k <= OUTLINE_SAMPLES; k++) {
            const t = k / OUTLINE_SAMPLES, m = 1 - t;
            const a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t;
            line.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0] + w / 2, h / 2 - (a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1])]);
          }
        }
        lines.push(line);
      }
    }
    return lines;
  };
  // Whether the segment p-q passes through the box r (Liang and Barsky's clipping).
  const segmentMeets = (p, q, r) => {
    let t0 = 0, t1 = 1;
    const dx = q[0] - p[0], dy = q[1] - p[1];
    for (const [num, den] of [[p[0] - r.x0, -dx], [r.x1 - p[0], dx], [p[1] - r.y0, -dy], [r.y1 - p[1], dy]]) {
      if (den === 0) { if (num < 0) return false; continue; }
      const t = num / den;
      if (den < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
      else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
    return t0 <= t1;
  };
  const outlineMeets = (lines, r) => lines.some((line) => line.some((p, i) => i > 0 && segmentMeets(line[i - 1], p, r)));
  // A text's first baseline and the height of its line box, in slide units from the top.
  const baselineOf = (o, h) => {
    const m = o.markupLines;
    if (!m) return null;
    const H = o.getHeight(), c = o.getCenter()[1];
    return { base: h / 2 - (c + m.first * H), size: (m.ascent + m.descent) * H };
  };
  // Groups of `list`, joined by `linked` (pairs), as arrays.
  const clusters = (list, pairs) => {
    const parent = new Map(list.map((x) => [x, x]));
    const find = (x) => { while (parent.get(x) !== x) x = parent.get(x); return x; };
    for (const [a, b] of pairs) parent.set(find(a), find(b));
    const groups = new Map();
    for (const x of list) { const r = find(x); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(x); }
    return [...groups.values()].filter((g) => g.length > 1);
  };
  // Values within MATCH of one another as one: [[value, [names]], ...], in order.
  const byValue = (entries) => {
    const sorted = [...entries].sort((a, b) => a[0] - b[0]);
    const groups = [];
    for (const [v, name] of sorted) {
      const last = groups[groups.length - 1];
      if (last && v - last.v <= MATCH) last.names.push(name);
      else groups.push({ v, names: [name] });
    }
    return groups;
  };
  const named = (it) => (it.kind === 'tile' ? it.id : `#${it.id}`);

  // Which elements are on screen at each step of a slide: an element first shown by a step is
  // hidden before it; one first hidden by a step is on screen from the start. A member of a group
  // or a layout is on screen only while they are: its id is prefixed by theirs (`quote.element-1`)
  // unless it has one of its own, and then the parsed slide says what holds it.
  const containers = new WeakMap();
  const containersOf = (slide) => {
    if (containers.has(slide)) return containers.get(slide);
    const held = new Map();
    const seen = new Set();
    const visit = (item, above) => {
      if (!item || typeof item !== 'object' || seen.has(item)) return;
      seen.add(item);
      const named = typeof item.id === 'string';
      if (named && above.length) held.set(item.id, above);
      const inner = named ? [...above, item.id] : above;
      for (const key of ['items', 'members', 'children', 'elements', 'lines', 'columns', 'rows']) {
        const v = item[key];
        if (Array.isArray(v)) v.forEach((x) => visit(x, inner));
        else if (v instanceof Map) [...v.values()].forEach((x) => visit(x, inner));
      }
    };
    (slide.spec?.items ?? []).forEach((item) => visit(item, []));
    containers.set(slide, held);
    return held;
  };
  const holders = (slide, id) => {
    const parts = String(id).split('.');
    const prefixes = parts.slice(1).map((_, i) => parts.slice(0, i + 1).join('.'));
    return [...new Set([...prefixes, ...(containersOf(slide).get(id) ?? [])])];
  };
  const visibility = (slide, wanted) => {
    const ids = [...new Set(wanted.flatMap((id) => [id, ...holders(slide, id)]))];
    const own = ownVisibility(slide, ids);
    return own.map((m) => new Map(wanted.map((id) => [id, (m.get(id) ?? true) && holders(slide, id).every((h) => m.get(h) ?? true)])));
  };
  const ownVisibility = (slide, ids) => {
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

  // Popups (`hover=`) and what they hold: shown over the slide while the pointer rests on what opens them, never part of its layout.
  const popups = (slide) => {
    const found = new Set();
    for (const o of slide.elements.values()) if (o.markupPopup) for (const member of o.getFamily()) found.add(member);
    return found;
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
    const popped = popups(c);
    for (const [eid, o] of c.elements) {
      if (!TEXTUAL.has(kinds.get(eid)) || popped.has(o)) continue;
      let b;
      try { b = box(o, c.width, c.height); } catch { continue; }
      if (!isFinite(b.x0) || !(shown.get(eid) ?? true)) continue;
      result.push({ id: eid, b: { x0: tile.x0 + b.x0 * scale, x1: tile.x0 + b.x1 * scale, y0: tile.y0 + b.y0 * scale, y1: tile.y0 + b.y1 * scale } });
    }
    return result;
  };
  const near = (u, v, by) => Math.abs(u - v) <= by;
  // Two tiles chained: one size, crossing, the same left edge (a column) or top edge (a row), one
  // further along than the other (tiles at one place are slides shown in turn, not pages).
  const chained = (a, b) => near(a.x1 - a.x0, b.x1 - b.x0, TOL) && near(a.y1 - a.y0, b.y1 - b.y0, TOL) && cross(a, b) && (near(a.x0, b.x0, TOL) || near(a.y0, b.y0, TOL)) && !(near(a.x0, b.x0, TOL) && near(a.y0, b.y0, TOL));
  // Clips name their slide by its id, which is not its place in the list when a deck has hidden slides.
  const keyOf = new Map(z.navigation.slides.map((sl) => [sl.id, sl.key]));
  const slideIndex = new Map(z.navigation.slides.map((sl) => [sl.key, sl.id]));

  const out = [];
  // The pages of a chain whose content goes on below them, or to their right, on the next page: a
  // parent comes before its children, so it marks them before they are checked.
  const goesOn = new Map();
  const warn = [];
  const perSlide = [];
  // The stops the player plays on each slide: its entry, its clicks, the returns to it from a child.
  const clipsOf = new Map();
  for (const c of z.navigation.clips) {
    const key = keyOf.get(c.slide) ?? String(c.slide);
    clipsOf.set(key, (clipsOf.get(key) ?? 0) + 1);
  }
  for (const { s, depth } of slides) {
    const id = s.spec.id;
    // A slide without a stop is never shown (only-this marks other slides, or nothing includes it):
    // it is not laid out as shown, and nothing on it can be wrong for the audience.
    if (!clipsOf.get(`markup:${id}`)) {
      perSlide.push(`${'  '.repeat(depth)}#${id}: not shown (no stop: only-this marks other slides, or nothing includes it)`);
      continue;
    }
    const w = s.width, h = s.height;
    const kinds = kindsOf(s.spec);
    const items = [];
    const popped = popups(s);
    for (const [eid, o] of s.elements) {
      if (popped.has(o)) continue;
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
    for (const [a, b] of links) {
      const page = goesOn.get(a.child) ?? { below: false, right: false };
      if (b.b.y0 > a.b.y0 + TOL) page.below = true;
      if (b.b.x0 > a.b.x0 + TOL) page.right = true;
      goesOn.set(a.child, page);
    }
    // OUT: anything past the slide's edges.
    for (const it of items) {
      const { b } = it;
      const over = Math.max(-b.x0, b.x1 - w, -b.y0, b.y1 - h);
      if (over > TOL) out.push(`OUT     #${id}: ${it.id} (${it.kind}) leaves the ${w}x${h} slide by ${r2(over)}: ${fmt(b)}`);
    }
    // OVERLAP: texts (and tiles) that cross while both are shown. A tile is shown unless a click
    // hides it ([[hide: #child]]), which names it by its child's id.
    const tileKey = (it) => it.child?.spec?.id ?? it.child?.name;
    const snaps = visibility(s, [...items.map((it) => it.id), ...items.filter((it) => it.kind === 'tile').map(tileKey)]);
    const shownAt = (m, it) => (it.kind === 'tile' ? m.get(tileKey(it)) ?? true : m.get(it.id) ?? true);
    const textual = items.filter((it) => TEXTUAL.has(it.kind) || it.kind === 'tile');
    for (let i = 0; i < textual.length; i++) {
      for (let j = i + 1; j < textual.length; j++) {
        const a = textual[i], b = textual[j];
        if (a.kind === 'tile' && b.kind === 'tile' && linked.has(a) && linked.has(b) && chained(a.b, b.b)) continue;
        // Tiles at one place are slides shown there in turn.
        if (a.kind === 'tile' && b.kind === 'tile' && near(a.b.x0, b.b.x0, TOL) && near(a.b.y0, b.b.y0, TOL) && near(a.b.x1, b.b.x1, TOL) && near(a.b.y1, b.b.y1, TOL)) continue;
        if (!cross(a.b, b.b)) continue;
        if (a.id.startsWith(b.id + '.') || b.id.startsWith(a.id + '.')) continue; // a member and its block
        const together = snaps.some((m) => shownAt(m, a) && shownAt(m, b));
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
      // A member of a group appears with its group unless it has a step of its own, and the
      // innermost holder with a step decides.
      const appearing = (id) => {
        if (appear.has(id)) return appear.get(id);
        const above = holders(s, id).sort((a, b) => b.length - a.length);
        const own = (containersOf(s).get(id) ?? []).slice().reverse();
        for (const name of [...own, ...above]) if (appear.has(name)) return appear.get(name);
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
    // The warnings on alignment and spacing.
    {
      const { info, inside, arranged, framed, boxTargets } = describe(s.spec);
      const ever = everShown(s, items.map((it) => it.id));
      const shownTogether = (a, b) => snaps.some((m) => shownAt(m, a) && shownAt(m, b));
      // What a click moves, turns or turns into another stands where the page shows it now, not
      // where the audience sees it: the alignment checks leave it out.
      const moving = new Set();
      for (const st of s.animationSteps ?? []) for (const ch of st.changes ?? []) {
        if (['show', 'hide', 'effect'].includes(ch.action)) continue;
        if (ch.target) moving.add(ch.target);
        if (ch.to) moving.add(ch.to);
      }
      const loose = items.filter((it) => (it.kind === 'tile' || (ever.get(it.id) ?? true)) && !inside.has(it.id) && !moving.has(it.id));
      // The slide's margin: the layout's, or the slide's own when it declares one (flow-left, a
      // margin rather than the start of a page continued across) or keeps one on both sides of all
      // its content (a wide map with a wider margin).
      const titleSpec = (s.spec.items ?? []).find((item) => item && item.level >= 1 && typeof item.id === 'string' && s.elements.has(item.id) && !inside.has(item.id));
      const title = titleSpec && items.find((it) => it.id === titleSpec.id);
      let margin = Number(s.renderer?.layout?.margin ?? 0.5);
      const declared = s.spec.attributes?.flow_left !== undefined ? Number(s.flowLeft ?? s.spec.attributes.flow_left) : NaN;
      if (declared > 0 && declared <= w / 8) margin = declared;
      else {
        // A sheet or a frame around the whole slide is not its content.
        const whole = (it) => it.b.x0 < margin && it.b.y0 < margin && it.b.x1 > w - margin && it.b.y1 > h - margin;
        const content = loose.filter((it) => BLOCKS.has(it.kind) && it !== title && !whole(it));
        if (content.length) {
          const left = Math.min(...content.map((it) => it.b.x0));
          const right = Math.max(...content.map((it) => it.b.x1));
          if (left > 0 && left <= w / 8 && Math.abs(w - right - left) <= MATCH) margin = left;
        }
      }
      const hOverlap = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
      const vOverlap = (a, b) => Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      const apart = (a, b) => a.x1 <= b.x0 + TOL || b.x1 <= a.x0 + TOL;

      // MARGIN, the title: its offset from the top-left corner is the layout margin. A title off it is
      // reported here once, and left out of EDGE.
      let offTitle = null;
      if (title && title.b.y0 < 2.5) {
        const dx = title.b.x0 - margin, dy = title.b.y0 - margin;
        if ((Math.abs(dx) > MATCH && Math.abs(dx) <= 0.5) || (Math.abs(dy) > MATCH && Math.abs(dy) <= 0.5)) {
          offTitle = title;
          warn.push(`MARGIN   #${id}: the title stands at (${r2(title.b.x0)},${r2(title.b.y0)}), not at the layout margin ${r2(margin)} from the corner: drop the title style's buff (a corner placement keeps the margin), or make it the margin`);
        }
      }

      // EDGE: left edges near but not matching, unless the two are centered on one axis or share
      // their right edge (a block centered or right-aligned on purpose).
      // What a panel surrounds is indented by its margin: the panel's edge stands for it.
      // A box counts when it frames text (a panel, a framed listing, a statement); one around a
      // drawing is a highlight, drawn wherever the drawing is.
      const framesText = (it) => (boxTargets.get(it.id) ?? []).every((target) => TEXTUAL.has(info.get(target)?.kind));
      const blocks = loose.filter((it) => BLOCKS.has(it.kind) && !framed.has(it.id) && it !== offTitle && (it.kind !== 'box' || framesText(it)));
      const edgePairs = [];
      for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
        const a = blocks[i].b, b = blocks[j].b;
        const d = Math.abs(a.x0 - b.x0);
        if (d <= MATCH || d > NEAR) continue;
        if (Math.abs((a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2) <= MATCH || Math.abs(a.x1 - b.x1) <= MATCH) continue;
        if (hOverlap(a, b) <= 0) continue;
        edgePairs.push([blocks[i], blocks[j]]);
      }
      for (const group of clusters(blocks, edgePairs)) {
        const values = byValue(group.map((it) => [it.b.x0, named(it)]));
        if (values.length < 2) continue;
        const spread = values[values.length - 1].v - values[0].v;
        warn.push(`EDGE     #${id}: left edges ${values.map((g) => `${r2(g.v)} (${g.names.join(', ')})`).join(', ')}: ${r2(spread)} apart, line them up (left-aligned=, the column's x, or the frame's margin)`);
      }

      // LEVEL: frames, panels, tiles and pictures side by side, tops a little apart.
      const frames = loose.filter((it) => FRAMES.has(it.kind));
      for (let i = 0; i < frames.length; i++) for (let j = i + 1; j < frames.length; j++) {
        const a = frames[i], b = frames[j];
        if (!apart(a.b, b.b) || vOverlap(a.b, b.b) <= 0) continue;
        const dt = Math.abs(a.b.y0 - b.b.y0);
        if (dt < 0.02 || dt > NEAR) continue;
        if (Math.abs((a.b.y0 + a.b.y1) / 2 - (b.b.y0 + b.b.y1) / 2) <= 0.02 || Math.abs(a.b.y1 - b.b.y1) <= 0.02) continue;
        warn.push(`LEVEL    #${id}: ${named(a)} (${a.kind}) and ${named(b)} (${b.kind}) stand side by side with tops ${r2(a.b.y0)} and ${r2(b.b.y0)}, ${r2(dt)} apart: give them one top (top-aligned=)`);
      }

      // BASELINE: texts of one row, of one kind (element, heading level, color, list item or not)
      // and size, on more than one baseline.
      const sort = (it) => { const d = info.get(it.id); return `${it.kind}|${d?.level ?? 0}|${d?.attrs?.color ?? ''}|${d?.list ? 'item' : ''}`; };
      const lined = loose.filter((it) => LINED.has(it.kind) && !arranged.has(it.id)).map((it) => ({ it, sort: sort(it), line: baselineOf(s.elements.get(it.id), h) })).filter((x) => x.line);
      const rowPairs = [];
      for (let i = 0; i < lined.length; i++) for (let j = i + 1; j < lined.length; j++) {
        const a = lined[i], b = lined[j];
        if (a.sort !== b.sort || Math.abs(a.line.size - b.line.size) > 0.1 * Math.max(a.line.size, b.line.size)) continue;
        if (!apart(a.it.b, b.it.b) || Math.abs(a.it.b.y0 - b.it.b.y0) > NEAR) continue;
        rowPairs.push([a, b]);
      }
      for (const row of clusters(lined, rowPairs)) {
        const values = byValue(row.map((x) => [x.line.base, named(x.it)]));
        if (values.length < 2) continue;
        warn.push(`BASELINE #${id}: a row of ${row[0].it.kind} on ${values.length} baselines, ${values.map((g) => `${r2(g.v)} (${g.names.join(', ')})`).join(', ')}: baseline-aligned= the first`);
      }

      // MARGIN: past the right or the bottom margin (a drawing as one block), and the title's offset.
      const movesView = Boolean(s.views && s.views.length > 1);
      // The bottom margin is the layout's, or the narrower one the content keeps left and right: a
      // wider one read off them (a centered picture, a wide map) says nothing of the bottom.
      const bottomMargin = Math.min(margin, Number(s.renderer?.layout?.margin ?? 0.5));
      const page = goesOn.get(s) ?? { below: false, right: false };
      const drawn = new Map();
      for (const it of items) {
        if (it.kind === 'tile' || !(ever.get(it.id) ?? true)) continue;
        const key = inside.get(it.id) ?? it.id;
        const known = drawn.get(key);
        drawn.set(key, known ? { ...known, b: { x0: Math.min(known.b.x0, it.b.x0), x1: Math.max(known.b.x1, it.b.x1), y0: Math.min(known.b.y0, it.b.y0), y1: Math.max(known.b.y1, it.b.y1) } } : { id: key, kind: inside.has(it.id) ? (info.get(key)?.kind ?? 'drawing') : it.kind, b: it.b });
      }
      for (const it of drawn.values()) {
        // A sheet or a frame around the whole slide (past the margins on all four sides), and a dot
        // marking a point, stand there on purpose.
        if (it.b.x0 < margin && it.b.y0 < margin && it.b.x1 > w - margin && it.b.y1 > h - margin) continue;
        if (it.kind === 'dot') continue;
        const past = it.b.x1 - (w - margin);
        if (past > TOL && it.b.x1 <= w + TOL && !page.right) warn.push(`MARGIN   #${id}: #${it.id} (${it.kind}) ends at ${r2(it.b.x1)}, ${r2(past)} past the right margin ${r2(w - margin)}`);
        // The bottom margin, on a slide whose view stays (VIEW checks the views of one that moves) and
        // whose content does not go on to a page below; a picture of its own may reach down to the edge.
        const under = it.b.y1 - (h - bottomMargin);
        if (!movesView && !page.below && it.kind !== 'image' && under > TOL && it.b.y1 <= h + TOL) warn.push(`MARGIN   #${id}: #${it.id} (${it.kind}) ends at ${r2(it.b.y1)}, ${r2(under)} past the bottom margin ${r2(h - bottomMargin)}: place it against #BOTTOM or #BOTTOMLEFT, or make room`);
      }

      // CRAMPED: little room above a block at the bottom edge, and under a panel.
      // At the bottom edge: what is placed against it, and what is placed above or against that in
      // turn (a key line above a footnote); content must keep its distance from the topmost of them.
      const UPWARD = ['above', 'above-left-of', 'above-right-of', 'bottom-aligned', 'at'];
      const low = new Set(['BOTTOM', 'BOTTOMLEFT', 'BOTTOMRIGHT']);
      for (let grew = true; grew;) {
        grew = false;
        for (const it of loose) {
          if (low.has(it.id)) continue;
          const attrs = info.get(it.id)?.attrs ?? {};
          const refs = UPWARD.flatMap((key) => [...String(attrs[key] ?? '').matchAll(/#([\w.-]+)/g)].map((m) => m[1].replace(/\.text$/, '')));
          if (refs.some((ref) => low.has(ref) || low.has(ref.split('.')[0]))) { low.add(it.id); grew = true; }
        }
      }
      const anchored = loose.filter((it) => low.has(it.id));
      const others = (x) => items.filter((it) => it !== x && !CONNECTIONS.has(it.kind) && !(inside.get(it.id) && inside.get(it.id) === inside.get(x.id)) && (it.kind === 'tile' || (ever.get(it.id) ?? true)));
      for (const bottom of anchored) {
        let nearest = null;
        for (const it of others(bottom)) {
          if (anchored.includes(it) || it.b.y0 >= bottom.b.y0 || hOverlap(it.b, bottom.b) <= TOL || !shownTogether(it, bottom)) continue;
          const gap = bottom.b.y0 - it.b.y1;
          if (gap > -TOL && (!nearest || gap < nearest.gap)) nearest = { it, gap };
        }
        if (nearest && nearest.gap < ROOM - ROUNDING) warn.push(`CRAMPED  #${id}: ${named(nearest.it)} ends ${r2(nearest.gap)} above ${named(bottom)}, which stands at the bottom edge: leave at least ${ROOM} (cut words or split the slide; never shrink text)`);
      }
      for (const panel of loose.filter((it) => it.kind === 'box')) {
        let nearest = null;
        for (const it of others(panel)) {
          if (it.b.y0 < panel.b.y1 - TOL || hOverlap(it.b, panel.b) <= TOL || !shownTogether(it, panel)) continue;
          const gap = it.b.y0 - panel.b.y1;
          if (!nearest || gap < nearest.gap) nearest = { it, gap };
        }
        if (!nearest || anchored.includes(nearest.it)) continue;
        const room = FRAMES.has(nearest.it.kind) && nearest.it.kind !== 'table' ? FRAME_ROOM : PANEL_ROOM;
        if (nearest.gap < room - ROUNDING) warn.push(`CRAMPED  #${id}: ${named(nearest.it)} starts ${r2(nearest.gap)} under the panel ${named(panel)}: leave at least ${room} (place it against the panel with .medskip)`);
      }

      // OVERLAP: a text touching an icon, a picture, a shape or a panel, not standing inside it.
      const texts = items.filter((it) => TEXTUAL.has(it.kind));
      const solids = items.filter((it) => SOLID.has(it.kind));
      const within = (a, b, by) => a.x0 >= b.x0 - by && a.x1 <= b.x1 + by && a.y0 >= b.y0 - by && a.y1 <= b.y1 + by;
      const outlines = new Map();
      for (const t of texts) for (const x of solids) {
        if (t.id.startsWith(x.id + '.') || x.id.startsWith(t.id + '.')) continue;
        if (hOverlap(t.b, x.b) <= 0.005 || vOverlap(t.b, x.b) <= 0.005) continue;
        if (OUTLINED.has(x.kind)) {
          // A text meets a round or a slanted shape where it crosses its outline: one inside it (a
          // label in a node) or in a corner of its box stays clear of it.
          if (!outlines.has(x.id)) outlines.set(x.id, outlineOf(s.elements.get(x.id), w, h));
          const lines = outlines.get(x.id);
          const inner = { x0: t.b.x0 + 0.02, x1: t.b.x1 - 0.02, y0: t.b.y0 + 0.02, y1: t.b.y1 - 0.02 };
          if (lines.length ? !outlineMeets(lines, inner) : within(t.b, x.b, 0.02)) continue;
        } else if (within(t.b, x.b, 0.02)) continue;
        if (!shownTogether(t, x)) continue;
        warn.push(`OVERLAP  #${id}: ${named(t)} (${t.kind}) ${fmt(t.b)} touches ${named(x)} (${x.kind}) ${fmt(x.b)}: move one away, or put the text inside`);
      }
    }
    const n = clipsOf.get(`markup:${id}`) ?? 0;
    const chainText = chains.length ? `, chain${chains.length > 1 ? 's' : ''} ${chains.map((ch) => ch.map((t) => `#${t.child.spec.id}`).join(' > ')).join('; ')}` : '';
    const viewText = views ? `, ${views.length} views` : '';
    perSlide.push(`${'  '.repeat(depth)}#${id}: ${n} stop(s), ${items.filter((x) => x.kind !== 'tile').length} elements, ${(s.children ?? []).length} children${viewText}${chainText}`);
  }
  const head = `${slides.length} slides, ${z.navigation.clips.length} stops (each entry, click and return to a parent is one).`;
  // A warning that says the same on several slides (one style behind it) is one line naming them.
  const same = new Map();
  for (const line of warn) {
    const m = /^(\S+)\s+#([^:]+): (.*)$/.exec(line);
    const key = m ? `${m[1]}|${m[3]}` : line;
    if (!same.has(key)) same.set(key, { check: m?.[1], text: m?.[3], slides: [], lines: [] });
    const group = same.get(key);
    group.slides.push(m?.[2]);
    group.lines.push(line);
  }
  const shown = [...same.values()].flatMap((g) => (g.check && g.slides.length >= 3 ? [`${g.check.padEnd(8)} on ${g.slides.length} slides (${g.slides.map((x) => `#${x}`).join(', ')}): ${g.text}`] : g.lines));
  const warnings = warn.length ? ['', `${warn.length} warning(s) on alignment and spacing:`, ...shown] : ['', 'No warning on alignment and spacing.'];
  return [head, ...perSlide, '', out.length ? `${out.length} problem(s):` : 'No problem found.', ...out, ...warnings].join('\n');
})()
