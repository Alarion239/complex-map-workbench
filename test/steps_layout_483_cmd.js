// The layout fixes of #483 in the steps view, each measured as the report found it: the mesh presets (Settings > Mesh quality) are 24 px
// targets clear of the slider, in en and ru; on a phone a sheet's grab handle does not reach into its title (the Edit, Display and More sheets), and a press on an empty part
// of the Editor's title row and a drag up open its sheet full;
// at 740 × 360 the menu rows' focus rings are drawn inside their rows; and at 740 × 360, in en and ru, the sphere's hint is whole (wrapped,
// not cut). In the steps view (ci/suite_views.js; its page asks ?view=steps through loadView). A command file for a CDP daemon
// (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
// every wait is a poll of what the next read needs, bounded by a deadline; a change is done when the next two frames have drawn
const frames = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const until = async (expr, max = 20000) => { const g = await settled({ max, only: true, until: expr }); await frames(); return g; };
const ST = { v3: true, v4: true, v5: true, shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 } };
const open = async (w, h, lang = 'en', phone = false) => {
  await view(w, h, false, phone);
  await loadView('steps', `l483s${w}${lang}${Date.now() % 100000}`, ST, { lang });
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && __cmwSteps().on && __cmwSteps().ready.ready" });
  await frames();
};
// (the part of a box that two boxes share, [dx, dy], or null: touching is not overlapping)
const OV = `(a, b) => { const A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); const ox = Math.min(A.right, B.right) - Math.max(A.left, B.left), oy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top); return ox > 0.5 && oy > 0.5 ? [+ox.toFixed(1), +oy.toFixed(1)] : null; }`;
// (how far a focused element's ring lies outside the boxes that clip it, px)
const RING = `(el) => { el.focus({ focusVisible: true }); const cs = getComputedStyle(el); if (cs.outlineStyle === 'none') return { none: true }; const off = parseFloat(cs.outlineOffset) || 0, w = parseFloat(cs.outlineWidth) || 0; const r = el.getBoundingClientRect(), g = off + w; const ring = { l: r.left - g, t: r.top - g, r: r.right + g, b: r.bottom + g }; let clip = { l: 0, t: 0, r: innerWidth, b: innerHeight }; for (let a = el.parentElement; a; a = a.parentElement) { const s = getComputedStyle(a), bx = /(hidden|auto|scroll|clip)/.test(s.overflowX), by = /(hidden|auto|scroll|clip)/.test(s.overflowY); if (!bx && !by) continue; const c = a.getBoundingClientRect(); if (bx) { clip.l = Math.max(clip.l, c.left); clip.r = Math.min(clip.r, c.right); } if (by) { clip.t = Math.max(clip.t, c.top); clip.b = Math.min(clip.b, c.bottom); } } return { off, w, cut: +Math.max(0, clip.l - ring.l, clip.t - ring.t, ring.r - clip.r, ring.b - clip.b).toFixed(1) }; }`;
// 5. Settings > Mesh quality: the slider and the presets are 24 px at least (the slider's 20 px put the stops within its reach) and the presets start where the slider ends (en and ru)
for (const lang of ['en', 'ru']) {
  await open(1024, 800, lang);
  await ev(`(document.getElementById('settingsBtn') || [...document.querySelectorAll('button')].find((x) => /Settings|Настройки/i.test(x.getAttribute('aria-label') || x.textContent))).click(); 1`); await until(`!!document.getElementById('meshRange') && document.getElementById('meshRange').getClientRects().length > 0`);
  const m = await ev(`(() => { const rg = document.getElementById('meshRange'); if (!rg || !rg.getClientRects().length) return null; const R = rg.getBoundingClientRect(); const bs = [...document.querySelectorAll('#meshPresets button')].map((b) => { const r = b.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), top: +r.top.toFixed(1) }; }); return { rangeH: +R.height.toFixed(1), rangeBottom: +R.bottom.toFixed(1), bs }; })()`);
  ok(`${lang}: the mesh slider and its presets are 24 px targets, the presets below the slider`, !!m && m.bs.length === 5 && m.rangeH >= 23.9 && m.bs.every((b) => b.w >= 23.9 && b.h >= 23.9 && b.top >= m.rangeBottom - 0.5), m);
}
// 3b. the Editor's head is its 18 px bar, so its title row drags the sheet where nothing in it can be pressed: a press on an empty part of
// the Inspector's .ihead and a drag up opens the sheet to its full height
await open(360, 740, 'en', true);
await ev(`Phone.open('edit'); 1`);
// (the sheet slides up: measure once its title row is inside the window)
await until(`(() => { const e = document.querySelector('.ph-sheet[data-k="edit"] #propsPanel .ihead'); return !!e && e.getBoundingClientRect().bottom <= innerHeight && getComputedStyle(e.closest('.ph-sheet')).transform === 'none'; })()`);
const empty = await ev(`(() => { const ih = document.querySelector('.ph-sheet[data-k="edit"] #propsPanel .ihead'); if (!ih || !ih.getClientRects().length) return null; const r = ih.getBoundingClientRect(); const y = r.top + r.height / 2; for (let x = r.left + 4; x < r.right - 4; x += 3) if (document.elementFromPoint(x, y) === ih) return [x, y, r.height]; return null; })()`);
const ihDiag = empty ? null : await ev(`(() => { const sh = document.querySelector('.ph-sheet[data-k="edit"]'); const ih = sh && sh.querySelector('#propsPanel .ihead'); const r = ih && ih.getBoundingClientRect(); const t = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { sheet: !!sh, hidden: sh && sh.hidden, cls: sh && sh.className, ihead: r && [r.left, r.top, r.right, r.bottom].map(Math.round), top: t && (t.className || t.tagName).toString().slice(0, 40) }; })()`);
ok('360: the Editor has an empty part of its title row to press', !!empty, ihDiag);
ok('360: before the drag the sheet is not full', !(await ev(`document.documentElement.classList.contains('ph-full')`)), null);
if (empty) {
  await drag(empty[0], empty[1], empty[0], empty[1] - 120, 8, 30);
  await until(`document.documentElement.classList.contains('ph-full')`, 5000);
}
ok('360: a press and drag up on the .ihead\'s empty part opens the sheet full', !!empty && await ev(`document.documentElement.classList.contains('ph-full')`), empty);
// 3. the phone's sheets: the grab handle lies in the strip above the title, not over it
await open(360, 740, 'en', true);
for (const k of ['edit', 'display', 'more']) {
  await ev(`Phone.open('${k}'); 1`); await until(`(() => { const e = document.querySelector('.ph-sheet[data-k="${k}"]'); return !!e && getComputedStyle(e).transform === 'none' && !!e.querySelector('.ph-grab, .ph-st, .ttl'); })() && !!document.querySelector('.ph-grab') && document.querySelector('.ph-grab').getClientRects().length > 0`);
  const g = await ev(`(() => { const ov = ${OV}; const g = document.querySelector('.ph-grab'); if (!g || !g.getClientRects().length) return null; const sh = g.closest('.ph-sheet'); const hits = []; for (const e of sh.querySelectorAll('.ph-st, .ttl, .ttl-btn, .ph-x, .ph-hundo, .ph-pill')) { if (!e.getClientRects().length) continue; const o = ov(g, e); if (o) hits.push([e.className.toString().slice(0, 20), ...o]); } return { k: sh.dataset.k, h: g.getBoundingClientRect().height, hits }; })()`);
  ok(`360: the ${k} sheet's grab handle is clear of its title`, !!g && g.hits.length === 0, g);
}
// 8a. the phone menu's rows in landscape: the ring is inside the row
await open(740, 360, 'en', true);
await ev(`Phone.open('more'); 1`);
// (the sheet slides in from the right: measure once it lies inside the window)
await until(`(() => { const e = document.querySelector('.ph-sheet[data-k="more"]'); return !!e && e.getBoundingClientRect().right <= innerWidth + 1 && getComputedStyle(e).transform === 'none'; })()`);
await key('Tab'); await until(`!!document.activeElement && !!document.activeElement.closest('.ph-sheet[data-k="more"]')`);
const rows = await ev(`(() => { const f = ${RING}; return [...document.querySelectorAll('.ph-sheet[data-k="more"] button.ph-row')].filter((e) => e.getClientRects().length).map((e) => f(e)); })()`);
ok('740x360: the menu rows have a ring that no panel cuts, drawn inside the row', rows.length > 3 && rows.every((r) => !r.none && r.cut === 0 && r.off < 0), rows.slice(0, 3));
// 7. the sphere's hint in X's readout wraps: nothing cut at 740 x 360, in en and ru
for (const lang of ['en', 'ru']) {
  await open(740, 360, lang, true);
  await ev(`__cmwSteps({ surf: 'sphere' }); 1`); await settled({ max: 20000, until: "__cmwSteps().surf === 'sphere'" }); await until(`!!document.querySelector('#leftReadout .rhint') && document.getElementById('leftReadout').getClientRects().length > 0`);
  const h = await ev(`(() => { const c = document.getElementById('leftReadout'); if (!c || !c.getClientRects().length) return null; const r = c.querySelector('.rhint'); return { text: c.textContent.length, sw: c.scrollWidth, cw: c.clientWidth, sh: c.scrollHeight, ch: c.clientHeight, ws: getComputedStyle(c).whiteSpace, hint: !!r }; })()`);
  ok(`740x360 ${lang}: the sphere's hint is whole (wrapped, not cut)`, !!h && h.hint && h.sw <= h.cw + 1 && h.sh <= h.ch + 1, h);
}
const errs = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource|favicon/.test(x.m || ''));
ok('no page errors', errs.length === 0, errs.slice(0, 3));
return { pass: fails.length === 0, fails, info };
