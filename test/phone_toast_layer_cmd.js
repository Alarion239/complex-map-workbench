// A message raised while a dialog or the Menu is open stays at the foot of the screen (a phone) or where it is (a desktop), and the
// layer ends above it: the message lies over no part of the layer (#3663). The layer's bottom edge follows the message, easing 150 ms
// with it (snapping under reduced motion); the layer body keeps its scroll; a focused control the new edge hides is scrolled into view,
// the focus staying on it; a message of the same height replacing the one up moves nothing; and a message raised over a layer takes no
// press for its first 300 ms (the layer's foot rises under a finger), then its action takes one.
// Rows, with the export dialog (and, on a phone in portrait, the Menu sheet), the steps view, a message raised after the layer opened:
//  - 390 x 844 (en, ru, it; en at dpr 2), 390 x 600, 667 x 375 landscape (the dialog), 1200 x 800 and 1024 x 700 (desktop):
//    the message's top is at or below the layer's bottom, and the point under the message's centre is no part of the layer;
//  - the message's action is reachable: its centre is the action's own point, and a press on it in its first 300 ms does nothing, then closes it;
//  - the dialog's scroll position is kept; the focused control is in view; a same-height replacement moves nothing;
//  - a desktop dialog in the middle keeps its top within 1 px before the message, mid-way, settled and after it leaves (1440 x 900, 1200 x 800).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const ST = { shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 }, view: { main: 'xy' } };
const LOAD_MS = 30000, UP_MS = 15000, EDGE_MS = 1200;
const up = (tag) => settled({ only: true, max: UP_MS, until: `!!document.querySelector('#toastHost .toast:not(.toast-out)')` });
const loadPage = async (w, h, phone, lang, dpr) => {
  await view(w, h, false, phone);
  if (dpr && dpr !== 1) await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: !!phone });
  await loadView('steps', 'ptl' + lang + w + Date.now(), ST, { lang });
  const r = await settled({ max: LOAD_MS, until: `!!window.__cmwSteps && __cmwSteps().on && typeof __cmwToast === 'function' && typeof __cmwExample === 'function'` });
  return r.ok;
};
// (the layer's box, the message's, and what lies under the message's centre)
const READ = `(() => {
  const layer = document.querySelector('.modal-bg .modal') || document.querySelector('.ph-sheet[data-k="more"].open');
  const t = document.querySelector('#toastHost .toast:not(.toast-out)');
  if (!layer || !t) return null;
  const l = layer.getBoundingClientRect(), r = t.getBoundingClientRect(), b = (x) => [x.left, x.top, x.right, x.bottom].map(Math.round);
  const under = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { layer: b(l), toast: b(r), underIsToast: !!(under && !layer.contains(under)), clear: r.top >= l.bottom - 0.5 || r.left >= l.right || r.right <= l.left };
})()`;
const openExport = async () => { await key('e', 2); return (await settled({ only: true, max: 20000, until: `!!document.querySelector('.modal-bg #xfMore')` })).ok; };
const closeLayer = async () => { await key('Escape'); await settled({ only: true, max: 5000, until: `!document.querySelector('.modal-bg')` }); await ev(`document.querySelector('#toastHost').replaceChildren(); 1`); };
const say = (words, label) => ev(`(__cmwToast(${JSON.stringify(words)}, ${label ? JSON.stringify(label) : 'null'}, { ms: 600000 }), 1)`);
const rowsFor = async (tag, w, h, phone, lang, dpr, menu) => {
  const loaded = await loadPage(w, h, phone, lang, dpr);
  ok(`${tag}: the page is up in the steps view`, loaded, null);
  if (!loaded) return;
  ok(`${tag}: the export dialog opens`, await openExport(), null);
  await say('LaTeX copied.'); await up();
  await settled({ only: true, max: EDGE_MS, until: `(() => { const r = ${READ}; return !!r && r.clear; })()` });
  const r = await ev(READ);
  info[tag] = r;
  ok(`${tag}: a message raised over the dialog lies over no part of it, and nothing of it is under its centre`, !!r && r.clear && r.underIsToast, r);
  await closeLayer();
  if (!menu) return;
  const more = await ev(`(() => { const b = document.querySelector('.hdr-more'); if (!b) return null; const q = b.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; })()`);
  ok(`${tag}: the Menu's button is there`, !!more, more);
  if (!more) return;
  await click(more[0], more[1]);
  await settled({ only: true, max: 5000, until: `!!document.querySelector('.ph-sheet[data-k="more"].open')` });
  await say('LaTeX copied.'); await up();
  await settled({ only: true, max: EDGE_MS, until: `(() => { const r = ${READ}; return !!r && r.clear; })()` });
  const m = await ev(READ);
  info[tag + ' Menu'] = m;
  ok(`${tag}: a message raised over the Menu lies over no part of it, and nothing of it is under its centre`, !!m && m.clear && m.underIsToast, m);
};
for (const lang of ['en', 'ru', 'it']) await rowsFor(`390 x 844, ${lang}`, 390, 844, true, lang, 1, true);
await rowsFor('390 x 844, en, dpr 2', 390, 844, true, 'en', 2, true);
await rowsFor('390 x 600, en', 390, 600, true, 'en', 1, true);
await rowsFor('667 x 375 landscape, en', 667, 375, true, 'en', 1, false);
await rowsFor('1200 x 800 desktop, en', 1200, 800, false, 'en', 1, false);
await rowsFor('1024 x 700 desktop, en', 1024, 700, false, 'en', 1, false);

// the scroll, the focus, the action, the replacement (390 x 844, the export dialog)
{
  const tag = '390 x 844';
  const SCROLLER = `(() => { const m = document.querySelector('.modal-bg .modal'); return [m, ...m.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)); })()`;
  await loadPage(390, 844, true, 'en', 1);
  await openExport();
  // (the body's scroll, and a focused control near its foot, before the message comes)
  const before = await ev(`(() => { const s = ${SCROLLER}; if (!s) return null; s.scrollTop = 150; window.__top = s.scrollTop; document.getElementById('xfSave').focus(); return { top: s.scrollTop }; })()`);
  ok(`${tag}: the dialog has a scrolling body to test`, !!before && before.top > 0, before);
  await say('Saved strip.pdf.', 'Do'); await up();
  await settled({ only: true, max: EDGE_MS, until: `(() => { const r = ${READ}; return !!r && r.clear; })()` });
  await sleep(400);
  const after = await ev(`(() => { const s = ${SCROLLER}, a = document.activeElement, r = a.getBoundingClientRect(), t = document.querySelector('#toastHost .toast').getBoundingClientRect(); return { top: s && s.scrollTop, was: window.__top, id: a.id, bottom: Math.round(r.bottom), toastTop: Math.round(t.top) }; })()`);
  info.keep = after;
  ok(`${tag}: the dialog keeps its scroll position under the message (it may rise by the room the new edge took)`, after.top >= after.was - 1, after);
  ok(`${tag}: the focus stays on the control it was on, and that control lies above the message`, after.id === 'xfSave' && after.bottom <= after.toastTop, after);
  // (first 300 ms: the message takes no press, its action's included)
  await ev(`document.querySelector('#toastHost .toast').remove(); 1`);
  await say('Saved strip.pdf.', 'Do'); await up();
  const fresh = await ev(`(() => { const t = document.querySelector('#toastHost .toast'), b = t.querySelector('.toast-act'), r = b.getBoundingClientRect(); return { fresh: t.hasAttribute('data-fresh'), at: [r.left + r.width / 2, r.top + r.height / 2] }; })()`);
  ok(`${tag}: a message raised over the dialog takes no press in its first 300 ms (it is marked fresh)`, fresh.fresh, fresh);
  await click(fresh.at[0], fresh.at[1]);
  ok(`${tag}: a press on its action in that time does nothing: the message stays and the dialog stays open`, await ev(`!!document.querySelector('#toastHost .toast:not(.toast-out)') && !!document.querySelector('.modal-bg .modal')`), null);
  await settled({ only: true, max: 3000, until: `!document.querySelector('#toastHost .toast[data-fresh]')` });
  const at = await ev(`(() => { const b = document.querySelector('#toastHost .toast .toast-act'), r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { hit: e === b || b.contains(e), at: [r.left + r.width / 2, r.top + r.height / 2] }; })()`);
  ok(`${tag}: after the 300 ms the action's point is its own`, at.hit, at);
  await click(at.at[0], at.at[1]);
  ok(`${tag}: a press on the action after the 300 ms closes the message`, (await settled({ only: true, max: 3000, until: `!document.querySelector('#toastHost .toast:not(.toast-out)')` })).ok, null);
  // (a same-height replacement moves nothing)
  await say('LaTeX copied.'); await up();
  await settled({ only: true, max: EDGE_MS, until: `(() => { const r = ${READ}; return !!r && r.clear; })()` });
  await sleep(400);
  const a0 = await ev(READ);
  await say('Link copied.');
  const samples = [];
  for (let i = 0; i < 6; i++) { await sleep(60); samples.push((await ev(READ) || {}).layer); }
  ok(`${tag}: a message replaced by one of the same height moves the dialog's edge by nothing`, !!a0 && samples.every((x) => x && x.join() === a0.layer.join()), { a0: a0 && a0.layer, samples });
  await closeLayer();
}
// a desktop dialog in the middle keeps its top where it is while the message comes and goes: only its foot gives way (before, at once,
// 75 ms into the ease, settled, then after the message leaves, in the same frames)
for (const [w, h] of [[1440, 900], [1200, 800]]) {
  const tag = `${w} x ${h} desktop`;
  const TOP = `(() => { const m = document.querySelector('.modal-bg .modal'); return m ? Math.round(m.getBoundingClientRect().top * 10) / 10 : null; })()`;
  await loadPage(w, h, false, 'en', 1);
  ok(`${tag}: the export dialog opens`, await openExport(), null);
  await settled({ only: true, max: 20000, until: `(() => { const d = __cmwFig.dialog(); return !!(d && d.fig && !d.building); })()` });   // (the dialog has built its figure: its height is its own)
  await settled({});
  const t0 = await ev(TOP), seen = [];
  await say('LaTeX copied.');
  for (const d of [0, 75, 75, 400]) { await sleep(d); seen.push(await ev(TOP)); }
  await up();
  await settled({ only: true, max: EDGE_MS, until: `(() => { const r = ${READ}; return !!r && r.clear; })()` });
  seen.push(await ev(TOP));
  await ev(`document.querySelector('#toastHost .toast .toast-x').click(), 1`);
  for (const d of [0, 75, 75, 400]) { await sleep(d); seen.push(await ev(TOP)); }
  await settled({ only: true, max: 5000, until: `!document.querySelector('#toastHost .toast')` });
  await settled({ only: true, max: 5000, until: `getComputedStyle(document.querySelector('.modal-bg')).alignItems === 'center'` });   // (the dialog is let go to centre once its edge has eased back)
  await settled({});
  seen.push(await ev(TOP));
  info[tag + ' top'] = { t0, seen };
  ok(`${tag}: the dialog's top stays within 1 px of ${t0} before, mid-way, settled and after the message leaves`, t0 !== null && seen.every((x) => x !== null && Math.abs(x - t0) <= 1), { t0, seen });
  await closeLayer();
}
return { pass: fails.length === 0, fails, info };
