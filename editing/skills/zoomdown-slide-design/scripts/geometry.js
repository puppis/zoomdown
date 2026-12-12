// ZoomDown deck geometry. Evaluate this whole file in the page of a loaded deck, as layout_check.js.
// It returns, as JSON text, every slide with its size and the box of each element and tile, in slide
// units from the slide's top-left corner, y downward (as the markup writes them), with the first
// baseline of a text. Saved before and after a revision (check_deck.mjs --geometry writes it to a
// file), two of them compare with compare_geometry.mjs: what moved, by how much.
(() => {
  const z = window.zoomdown;
  if (!z || !z.presenter) return JSON.stringify({ error: 'No deck in this page (window.zoomdown is missing).' });
  const r3 = (v) => Math.round(v * 1000) / 1000;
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
  const boxOf = (o, w, h) => {
    const l = o.getLeft()[0], rt = o.getRight()[0], t = o.getTop()[1], b = o.getBottom()[1];
    return [r3(l + w / 2), r3(h / 2 - t), r3(rt + w / 2), r3(h / 2 - b)];
  };
  const slides = [];
  const walk = (s) => {
    if (s.spec) {
      const w = s.width, h = s.height;
      const kinds = kindsOf(s.spec);
      const elements = [];
      for (const [id, o] of s.elements) {
        let box;
        try { box = boxOf(o, w, h); } catch { continue; }
        if (!box.every(Number.isFinite)) continue;
        const entry = { id, kind: kinds.get(id) ?? 'other', box };
        const m = o.markupLines;
        if (m) entry.baseline = r3(h / 2 - (o.getCenter()[1] + m.first * o.getHeight()));
        elements.push(entry);
      }
      for (const c of s.children ?? []) {
        if (!c.viewport) continue;
        try { elements.push({ id: `tile #${c.spec?.id ?? c.name}`, kind: 'tile', box: boxOf(c.viewport, w, h) }); } catch { /* not laid out */ }
      }
      slides.push({ id: s.spec.id, width: w, height: h, elements });
    }
    for (const c of s.children ?? []) walk(c);
  };
  walk(z.presenter.root);
  return JSON.stringify({ slides }, null, 1);
})()
