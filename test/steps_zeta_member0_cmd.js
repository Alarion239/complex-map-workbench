// Member 0 of the zeta example's NEWT roots pass in the steps view (#1397): the glide of the example's step is drawn by
// the inverse pass, whose NEWT roots pass (GLR.newtRoots, one frame, for every pixel) writes member 0 of its NEWT op, the
// root continued in t from w. At a few pixels, at u = 0.002 of the glide, once the pole tracks exist (no hold), the GPU's
// member 0 is present and is Inverse's op.pre(w) member 0, the same root within NEWT_DEDUPE (1 + |z|), the product's own
// "same root" bound, read from src/glsl.js. At u = 0.5 too, at every one of those pixels where op.pre(w) has a member 0 (at
// least MIN_FAR of them), the GPU's is that root: the two walks take one derivative (#1929), so they land alike, where a
// central difference on the CPU's side walked #1396's pixel w = 0.0875 + 25.3125i to a root the kit's walk does not reach.
// It reads the pass's own target through __cmwNewtProbe (a test
// hook: the published page has none), so it is the page's frame that is measured, not a separate program.
// Control: the GPU's member 0 at u = 0.002 is not the CPU's at u = 0.5, and the same comparison reports it.
// (#2864) A NEWT roots pass that is not the shown frame's leaves the probe on the shown frame: the prestart jobs, run again after
// the frame at u = 0.002 is in, draw their glide frames (each part's middle, 0.25 and 0.75 here) in a stand-in pane of their
// own, and the probe still reads t = 0.002.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const BASE = `http://localhost:${PORT}`;
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const names = exampleNames();
const GLSL = fs.readFileSync(path.join(DIR, '../../src/glsl.js'), 'utf8');
const NEWT_DEDUPE = Number(/NEWT_DEDUPE = '([^']+)'/.exec(GLSL)[1]);
// (the waits' limits, from a lavapipe run: the page loads in 0.14 s, the pole tracks ready in 2.3 s, a frame with the probe program's compile in 21.5 s;
// the limits are 60 s for the page (the other steps suites' wait), and 26 and 14 times the others, for a shared runner)
const U_NEAR = 0.002, U_FAR = 0.5, READY_MS = 60000, FRAME_MS = 300000, PAGE_MS = 60000;
// (the pixels of PTS where op.pre(w) has a member 0 at u = 0.5: 5 of the 7 on lavapipe; at least this many, so the row is not vacuous)
const MIN_FAR = 4;
// (fractions of the pane from its left and bottom: points inside the critical strip's picture)
const PTS = [[0.45, 0.3], [0.5, 0.5], [0.55, 0.7], [0.48, 0.85], [0.52, 0.15], [0.5, 0.35], [0.47, 0.6]];
const ready = () => settled({ max: PAGE_MS, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR && !!document.querySelector("#svStrip")' });
const same = (g, c) => !!g && Math.hypot(g[0] - c[0], g[1] - c[1]) <= NEWT_DEDUPE * (1 + Math.hypot(c[0], c[1]));
// the points where the CPU has a member 0, and how many of them the GPU's member 0 is not
const compare = (gpuRows, cpuRows) => {
  let n = 0;
  const bad = [];
  gpuRows.forEach((r, k) => { const c = cpuRows[k] && cpuRows[k].cpu; if (!c) return; n++; if (!same(r.gpu, c)) bad.push({ w: r.w, gpu: r.gpu, cpu: c }); });
  return { points: n, mismatch: bad.length, bad };
};
const ex = names.indexOf('Zeros of the zeta function');
ok('the zeta example is found', ex >= 0, names.length);
await view(1440, 900, false, false);
await go(`${BASE}/test.html?ns=zm${Date.now()}&lang=en&view=steps`);
await ready();
await ev(`__cmwExample(${ex}), 1`);
await ev("__cmwSteps({ bare: true, scope: 'in' }), 1");
const tReady = Date.now();
await settled({ max: READY_MS, until: '__cmwSteps().ready.ready' });
const readyMs = Date.now() - tReady;
await ev('__cmwNewtProbe(), 1');
const rows = {}, took = {};
let t0 = Date.now();
for (const u of [U_NEAR, U_FAR]) {
  await ev(`__cmwSteps({ x: ${u} }), 1`);
  // (the frame at u: drawn by the inverse pass, with its NEWT roots pass's probe taken at this u)
  await settled({ max: FRAME_MS, until: `(() => { const g = __cmwSteps().glide, p = __cmwNewtProbe(${JSON.stringify(PTS)}); return !!g && Math.abs(g.u - ${u}) < 1e-9 && g.path === 'inverse' && !!p && p.length > 0 && Math.abs(p[0].t - ${u}) < 1e-9; })()` });
  rows[u] = await ev(`__cmwNewtProbe(${JSON.stringify(PTS)})`);
  took[u] = Date.now() - t0; t0 = Date.now();
}
info.tookMs = { ready: readyMs, frames: took };
{
  const r = compare(rows[U_NEAR], rows[U_NEAR]);
  info[`u ${U_NEAR}`] = { r, rows: rows[U_NEAR] };
  ok(`zeta at u = ${U_NEAR}: the GPU's member 0 is present and is op.pre(w) member 0 at all ${PTS.length} pixels`, r.points === PTS.length && r.mismatch === 0, r);
}
{
  const r = compare(rows[U_FAR], rows[U_FAR]);
  info[`u ${U_FAR}`] = { r, rows: rows[U_FAR] };
  ok(`zeta at u = ${U_FAR}: wherever op.pre(w) has a member 0 (at least ${MIN_FAR} of the ${PTS.length} pixels), the GPU's member 0 is that root`, r.points >= MIN_FAR && r.mismatch === 0, r);
}
{
  const r = compare(rows[U_NEAR], rows[U_FAR]);
  info.control = r;
  ok(`control: the GPU's member 0 at u = ${U_NEAR} is not the CPU's at u = ${U_FAR}, and the comparison reports it`, r.mismatch > 0, r);
}
// (#2864) the prestart jobs' passes after the shown frame: their NEWT roots passes in the warm stand-in pane counted, so the row
// knows one ran after the probe was taken
{
  const T_OF = `(() => { const p = __cmwNewtProbe(${JSON.stringify(PTS)}); return p && p[0] ? p[0].t : null; })()`;
  await ev(`__cmwSteps({ x: ${U_NEAR} }), 1`);
  const shown = await settled({ only: true, max: FRAME_MS, until: `Math.abs(__cmwSteps().glide.u - ${U_NEAR}) < 1e-9 && Math.abs(${T_OF} - ${U_NEAR}) < 1e-9` });
  await ev(`(() => { const o = GLR.newtRoots; window.__zmWarm = 0; GLR.newtRoots = function (st) { const r = o.apply(this, arguments); if (st && st.warm && r && r.state === 'drawn') window.__zmWarm++; return r; }; return 1; })()`);
  await ev("__cmwSteps({ warmInv: false }), __cmwSteps({ warmInv: true }), __cmwSteps({ scope: 'in' }), 1");
  const warmed = await settled({ only: true, max: FRAME_MS, until: 'window.__zmWarm > 0 && __cmwSteps().invWarm === true' });
  const after = { shown, warmed, warmPasses: await ev('window.__zmWarm'), t: await ev(T_OF) };
  info.warmAfterShown = after;
  ok(`(#2864) a prestart job's NEWT roots pass after the shown frame at u = ${U_NEAR} leaves the probe on that frame (t = ${U_NEAR})`, shown.ok && warmed.ok && after.warmPasses > 0 && after.t != null && Math.abs(after.t - U_NEAR) < 1e-9, after);
}
return { pass: fails.length === 0, fails, info };
