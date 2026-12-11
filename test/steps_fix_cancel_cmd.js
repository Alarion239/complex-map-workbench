// The steps view's fix-up while a glide is held (#3457): the pre grids built ahead of the frame (svPreAhead, svPreGPU)
// leave the running fix-up be; a pre grid joins it when a frame draws it (svWantFix), one it refines restarts it when
// rebuilt, and a fix-up whose mesh was rebuilt while it ran is not installed (02-gpu-regions.js: shapeGPU's quietFix,
// runFixInner). A test hook restores a restart on every pre grid's build: __cmwSteps({ preFixQuiet: false }). The
// Plane, Everywhere, colour from z (T 0), 1200 x 800, dpr 1, strokes, paths and lines off, the glide held at u 0.5:
// - ζ at s 240 (its two pre grids are built ahead while the fix-up runs; the ms to the whole plane's mesh's fix-up in
//   go in info): the fix-up's restarts
//   (__svPathStats.fixCancels) at most CANCEL_MAX, the target list's own changes (measured 2; with every build
//   restarting it, 8), and the ms from the hold to __cmwSvFixed under the time with every build restarting it;
// - Γ and Γ(z)^6 at s 60: no more restarts than with every build restarting it, and the ms to __cmwSvFixed at most
//   LATE_K x that time plus LATE_MS (on llvmpipe the time to fixed swings by about 800 ms between runs alike);
// - ζ at s 240 and Γ at s 60: the held frame's pixels once fixed the same both ways;
// - every fix-up target's installed fix-up is its current mesh's (__cmwSvFixKeys), also after the meshes are rebuilt
//   while the fix-up runs (__cmwSteps({ meshScale: 2 }) RESCALE_MS after the hold, the fix-up not yet in then:
//   !__cmwSvFixed(), and the rebuild restarting it: more restarts than the hold alone makes), and that frame's pixels
//   the same as a page held at meshScale 2 from the start.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const S = (type, params) => ({ type, params: params || {}, on: true });
const ZETA = [S('zeta')], GAMMA = [S('gamma')], GAMMA6 = [S('custom', { expr: '\\Gamma(z)^6', cut: 180 })];
const CANCEL_MAX = 2, LATE_K = 1.5, LATE_MS = 1000, RESCALE_MS = 600;
await view(1200, 800, false, false);
// (steps held at u 0.5 under source scale s: the ms to __cmwSvFixed, the fix-up's restarts, its targets, the pixels)
const held = async (steps, s, o) => {
  const ns = 'fixcancel' + Date.now();
  await seed(ns, { v3: true, v4: true, v5: true, v6: true, alpha: 1, nextId: 50, focus: 0, shapes: [], steps, srcView: { cx: 0, cy: 0, s } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && !!window.GLR" });
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ preFixQuiet: ${o.quiet !== false}${o.scale ? `, meshScale: ${o.scale}` : ''} }); __cmwSteps({ go: 0, now: true, surf: 'plane', scope: 'all', T: 0 }); 1`);
  await settled({ max: 120000, until: '__cmwSteps().ready.ready && !__cmwSteps().moving && __cmwSvFixed()' });
  const r = await ev(`(async () => { globalThis.__svPathStats = {}; const t0 = performance.now(); __cmwSteps({ x: 0.5 });
    let rescaled = false, at = null, seen = null, running = null; const end = t0 + 150000;
    while (performance.now() < end) {
      await new Promise((r) => setTimeout(r, 20));
      if (${!!o.rescale} && !rescaled && performance.now() - t0 > ${RESCALE_MS}) { rescaled = true; running = !__cmwSvFixed(); __cmwSteps({ meshScale: 2 }); }
      if (seen == null && (rescaled || !${!!o.rescale}) && __cmwSvFixKeys().some((k) => k.id === '__svAll' && k.current)) seen = Math.round(performance.now() - t0);
      if ((rescaled || !${!!o.rescale}) && __cmwSteps().ready.ready && !!__cmwSteps().glide && GLR.pendingLinks === 0 && __cmwSvFixed()) { at = Math.round(performance.now() - t0); break; }
    }
    return { at, seen, running, cancels: globalThis.__svPathStats.fixCancels || 0, keys: __cmwSvFixKeys() }; })()`, 200000);
  await ev(`(async () => { const raf = () => new Promise((r) => requestAnimationFrame(() => r())); __cmwHideStrokes(true); await raf(); await raf(); return 1; })()`, 60000);
  const rc = JSON.parse(await ev(`JSON.stringify((() => { const b = document.getElementById('canvasL').getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; })())`));
  return Object.assign(r, { px: await img(rc) });
};
const differ = (A, B) => { let n = 0; for (let i = 0; i < A.data.length; i++) if (A.data[i] !== B.data[i]) n++; return A.w === B.w && A.h === B.h ? n : -1; };
const current = (keys) => keys.length > 0 && keys.every((k) => k.current);
// ζ at s 240: the restarts, the ms to fixed, the pixels, the targets
{
  const q = await held(ZETA, 240, {}), old = await held(ZETA, 240, { quiet: false });
  info['ζ s 240'] = { seen: q.seen, seenOld: old.seen, at: q.at, cancels: q.cancels, targets: q.keys.length, atOld: old.at, cancelsOld: old.cancels, differ: differ(q.px, old.px) };
  ok('ζ s 240: fixed', q.at != null && old.at != null, info['ζ s 240']);
  ok(`ζ s 240: at most ${CANCEL_MAX} restarts of the fix-up`, q.cancels <= CANCEL_MAX, info['ζ s 240']);
  ok('ζ s 240: fixed sooner than with every build restarting it', q.at < old.at, info['ζ s 240']);
  ok('ζ s 240: the same pixels once fixed', info['ζ s 240'].differ === 0, info['ζ s 240']);
  ok('ζ s 240: every target has its current mesh\'s fix-up', current(q.keys), q.keys);
}
// Γ and Γ(z)^6 at s 60: not fixed later; Γ's pixels
for (const [name, steps] of [['Γ', GAMMA], ['Γ(z)^6', GAMMA6]]) {
  const q = await held(steps, 60, {}), old = await held(steps, 60, { quiet: false });
  const key = `${name} s 60`;
  info[key] = { at: q.at, atOld: old.at, cancels: q.cancels, cancelsOld: old.cancels, differ: differ(q.px, old.px) };
  ok(`${key}: no more restarts than with every build restarting it`, q.cancels <= old.cancels, info[key]);
  ok(`${key}: fixed within ${LATE_K}x the time with every build restarting it (+${LATE_MS} ms)`, q.at != null && old.at != null && q.at <= LATE_K * old.at + LATE_MS, info[key]);
  if (name === 'Γ') ok(`${key}: the same pixels once fixed`, info[key].differ === 0, info[key]);
  ok(`${key}: every target has its current mesh's fix-up`, current(q.keys), q.keys);
}
// the meshes rebuilt while the fix-up runs
{
  const q = await held(ZETA, 240, { rescale: true }), fresh = await held(ZETA, 240, { scale: 2 });
  info['ζ s 240, meshScale 2 mid-job'] = { at: q.at, running: q.running, cancels: q.cancels, targets: q.keys.length, differ: differ(q.px, fresh.px), freshAt: fresh.at };
  ok('ζ s 240 rebuilt mid-job: fixed', q.at != null, info['ζ s 240, meshScale 2 mid-job']);
  ok('ζ s 240 rebuilt mid-job: the fix-up was still running at the rebuild', q.running === true, info['ζ s 240, meshScale 2 mid-job']);
  ok('ζ s 240 rebuilt mid-job: the rebuild restarted the fix-up', q.cancels > info['ζ s 240'].cancels, info['ζ s 240, meshScale 2 mid-job']);
  ok('ζ s 240 rebuilt mid-job: every target has its current mesh\'s fix-up', current(q.keys), q.keys);
  ok('ζ s 240 rebuilt mid-job: the same pixels as a page held at meshScale 2', info['ζ s 240, meshScale 2 mid-job'].differ === 0, info['ζ s 240, meshScale 2 mid-job']);
}
return { pass: !fails.length, fails, info };
