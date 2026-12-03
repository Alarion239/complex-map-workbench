// A glide frame's outlines cost what their image needs (#2901): Γ with a disc of radius 0.9, Inside regions, its glide
// held. GLR.drawLines draws an outline's segments each in M pieces through the glide's map on the GPU; the frame picks
// M from the map's stretch along the curve (outlineM), and draws no outline whose image misses the pane.
// - zoomed in 20 times about 0.4 + 0.4i (s 1800), at u = OFF_U, where the disc's outline is carried off the pane: no
//   outline is drawn (no GLR.drawLines call in the frame);
// - zoomed in 10 times about 0.5i (s 900), at u = ON_U, where it crosses the pane: it is drawn, every call's M at most
//   ON_M_MAX (8 before #2901, at every zoom), and the frame is the one drawn with M forced to 8, but for at most
//   ON_DIFF_MAX of its pixels differing by more than ON_DIFF_LEVEL (anti-aliasing): no corner where the curve bends.
// The frame drawn with M forced to 8 is compared with the frames drawn with the frame's own M just before and just
// after it, the nearer of the two: a point's path the page chooses again meanwhile is in one of them only.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const OFF_U = 0.25, ON_U = 0.9, ON_M_MAX = 4, ON_DIFF_LEVEL = 16, ON_DIFF_MAX = 0.001;
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
await view(1440, 900, false, false);
await loadView('steps', 'golc' + Date.now(), { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwGlideRev === "function" && !!window.GLR' });
await ev(`__cmwSteps({ scope: 'in' }), 1`);
// (each GLR.drawLines call's M while __ol.on, and M forced to __ol.force when set)
await ev(`(() => { const f = GLR.drawLines; window.__ol = { on: false, Ms: [], force: null }; GLR.drawLines = function (res, st) { if (__ol.on) __ol.Ms.push(st.M); if (__ol.force) st = Object.assign({}, st, { M: __ol.force }); return f.call(this, res, st); }; return 1; })()`);
// (the view v, at rest on plane z with its table and glides made ready)
const viewAt = async (v) => {
  await ev(`__cmwSteps({ park: 0 }), 1`);
  await settled({ max: 60000, until: '__cmwSteps().x === 0 && !__cmwSteps().moving' });
  await ev(`__cmwSet('srcView', ${JSON.stringify(v)}), 1`);
  await settled({ max: 180000, until: `(() => { const k = __cmwGlideRev(); return k.key > 0 && !k.busy && !k.warm && !k.fading; })() && __cmwSteps().invWarm && ${DRAWN}` });
};
// (the frame held at u, drawn again where it is, with M forced to force or not: the M of its calls, and its pixels)
const frameAt = async (u, force) => {
  await ev(`__ol.force = ${force || null}, 1`);
  for (const x of [u, u + 1e-7, u]) {
    await ev(`__ol.Ms = [], __ol.on = true, __cmwSteps({ x: ${x} }), 1`);
    await settled({ max: 180000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${x}) < 1e-9; })() && !__cmwGlideRev().fading && ${DRAWN}` });
  }
  return ev(`(() => { __ol.on = false; const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; window.__olImg = window.__olImg || {}; const k = 'f' + Object.keys(__olImg).length; __olImg[k] = new Uint8Array(d); return { Ms: __ol.Ms.slice(), key: k, ops: (__cmwSteps().glide.ops || []).join(',') }; })()`);
};
const diff = (a, b) => ev(`(() => { const A = __olImg[${JSON.stringify(a)}], B = __olImg[${JSON.stringify(b)}]; let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${ON_DIFF_LEVEL}) n++; return +(n / (A.length / 4)).toFixed(6); })()`);

await viewAt({ cx: 0.4, cy: 0.4, s: 1800 });
const off = info.off = await frameAt(OFF_U);
ok(`zoomed in 20 times about 0.4 + 0.4i, at u = ${OFF_U}, where the disc's outline is carried off the pane: no outline is drawn`, off.Ms.length === 0, off);

await viewAt({ cx: 0, cy: 0.5, s: 900 });
const a = await frameAt(ON_U), f8 = await frameAt(ON_U, 8), c = await frameAt(ON_U);
const near = Math.min(await diff(f8.key, a.key), await diff(f8.key, c.key));
info.on = { Ms: a.Ms, ops: a.ops, forced: f8.Ms, diff: near };
ok(`zoomed in 10 times about 0.5i, at u = ${ON_U}, where it crosses the pane: drawn, its segments in at most ${ON_M_MAX} pieces each, and the frame drawn with 8 but for at most ${ON_DIFF_MAX * 100} % of its pixels by more than ${ON_DIFF_LEVEL}`, a.Ms.length > 0 && a.Ms.every((m) => m >= 1 && m <= ON_M_MAX) && near <= ON_DIFF_MAX, info.on);
await ev('__ol.force = null, 1');
return { pass: !fails.length, fails, info };
