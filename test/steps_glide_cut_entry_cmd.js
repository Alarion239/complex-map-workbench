// A pole that comes out of a cut mid-glide (svCutIn, 19-steps-poles.js, #3649): the key takes a term for it from the
// cut's end from SV_CUT_IN_K steps of t before the pole's first point, its weight 1 - (1 - s)^2 of the share s of the
// way, so a preimage that comes out of the cut beside it, a little before it, is in front for less of the glide.
// - the flash row (the Joukowski airfoil example, its glide's exact path, t = T0 (the term's first step) .. T1 by DT,
//   the colour layer alone), judged on the term's footprint S (the pixels of a GRID x GRID_Y grid over the pane whose
//   colour differs from the term-off frame's by more than SAME at some step): a flash is a pixel that changes colour
//   (by more than CH in a channel) and comes back (within CH / 2 of the colour before) within FLASH_T of t. The target
//   is TARGET (no flash in S, no step changing more than 20 of its pixels); it is not reached, so the row ratchets at
//   the measured RATCHET (#3697). Its controls: with the term off (globalThis.__svCutInOff) and with |F|'s floor P.big
//   on the peak's walk back (globalThis.__svCutInFloor), the preimage beside -i is in front from t = 0.3125 and the row
//   fails;
// - the pixel at w (-1.538, 0), exempt until #3695 (the real axis's tie, a flash the term does not make), pinned to the
//   base: at most one flash, within t 0.3325 .. 0.36, its largest step at most EXEMPT.step;
// - beside it, the keys of the two candidates at the row's w and the order's tie band, t = 0.31 .. 0.34 (info);
// - the CPU twin's two front candidates at that pixel's w, their points and keys, at t 0.33 and 0.3425 (info);
// - the cap row: on a map with a peak on a cut whose |F| grows with t from t = 0, the term reaches back SV_CUT_IN_K
//   steps (5) from the pole's first point, not to step 0; its control (globalThis.__svCutInNoCap) reaches step 0.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const { lpx, grid, paneOf } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const T1 = 0.36, DT = 0.0025, FLASH_T = 0.05, CH = 24, GRID = 40, GRID_Y = 25;
const CUT_IN_K = 5;
// (the flash row's target and its ratchet in the footprint, flashes and largest step, the target open as #3697 (the
// flashes left at the cut end's hand-off to the term, t .2675 .. .2825); and the colour difference from the term-off
// frame that puts a pixel in the footprint)
const TARGET = { flashes: 0, step: 20 }, RATCHET = { flashes: 46, step: 49 }, SAME = 4;
// (exempt until #3695: the real axis's tie at w (-1.538, 0), not the term's, flashes once, from t 0.3325 back at 0.36;
// it is pinned to that flash count, t range and largest step, every other pixel strict)
const EXEMPT = { w: [-1.538, 0], issue: '#3695', flashes: 1, from: 0.3325, to: 0.36, step: 38 };
// (the flick point of steps_carry_exact's Joukowski key row and its two candidates at t = 0.32: the far sheet's A and B,
// the preimage beside -i)
const W = [-5.605714285714286, -1.812857142857143], A32 = [-7.369, -2.403], B32 = [-0.2336898410583757, -0.9393095493669485];
await view(1200, 800, false, false);
await loadView('steps', 'cutin' + Date.now(), { v3: true, v4: true, v5: true, v6: true, shapes: [], nextId: 50, focus: 0, steps: [{ type: 'custom', params: { expr: 'z' }, on: true }], sv: { at: 0, T: 1 } });
await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
const EX = await ev(`(() => { for (let i = 0; i < 60; i++) { try { if (!__cmwExample(i)) return -1; } catch (e) { return -1; } if (__cmwP().steps.length === 1 && __cmwP().steps[0].type === 'joukowski') return i; } return -1; })()`);
ok('the Joukowski airfoil example is found', EX >= 0, EX);
await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
await ev("__cmwSet('paths', false), __cmwSet('alpha', 1), __cmwSteps({ scope: 'all', surf: 'plane', bare: true }), 1");
const P = await paneOf(), pts = grid(P, GRID, GRID_Y, 0.9);
// (the window starts at the term's first step k0, t = k0 / 64 rounded down to DT; 0.265 where the build logs none)
const cuts = await ev('(() => { globalThis.__svCutIns = []; __cmwSteps({ dropTracks: true }); __cmwSvKey(1, 0.5, true); const c = globalThis.__svCutIns || []; globalThis.__svCutIns = null; return c; })()', 300000);
const T0 = cuts.length ? Math.floor(cuts[0].k0 / 64 / DT + 1e-9) * DT : 0.265;
info.cuts = cuts; info.T0 = T0;
const exK = pts.reduce((best, w, k) => (Math.hypot(w[0] - EXEMPT.w[0], w[1] - EXEMPT.w[1]) < Math.hypot(pts[best][0] - EXEMPT.w[0], pts[best][1] - EXEMPT.w[1]) ? k : best), 0);
// (the left pane's colours at pts (each read's centre pixel) on each step of [t0, t1], with the switches sw set and the
// tracks made again)
const frames = async (t0, t1, sw = {}) => {
  await ev(`globalThis.__svCutInOff = ${!!sw.off}; globalThis.__svCutInFloor = ${!!sw.floor}; __cmwSteps({ dropTracks: true }); __cmwSvKey(1, 0.5, true); 1`, 300000);
  const out = [];
  for (let i = 0; t0 + i * DT <= t1 + 1e-9; i++) {
    const t = +(t0 + i * DT).toFixed(5);
    await ev(`__cmwSteps({ x: ${t} }), 1`);
    await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${t}) < 1e-9; })()` });
    await settled({ max: 120000, until: '__cmwSteps().ready.ready && __cmwSvFixed()' });
    out.push({ t, px: (await lpx(pts)).px.map((q) => q && q[4] && q[4].slice(0, 3)) });
  }
  return out;
};
const dist = (a, b) => (a && b ? Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])) : 0);
// (flashes: a pixel that leaves its colour by more than CH at a step and is back within CH / 2 of it within FLASH_T;
// changed: per step, the pixels that moved by more than CH)
const judge = (F) => {
  const span = Math.round(FLASH_T / DT), flashes = [], changed = [];
  for (let i = 1; i < F.length; i++) changed.push(pts.reduce((n, p, k) => n + (dist(F[i].px[k], F[i - 1].px[k]) > CH ? 1 : 0), 0));
  pts.forEach((w, k) => {
    for (let i = 1; i < F.length; i++) {
      const c0 = F[i - 1].px[k];
      if (!(dist(F[i].px[k], c0) > CH)) continue;
      for (let j = i + 1; j < F.length && j <= i + span; j++) if (dist(F[j].px[k], c0) < CH / 2) { flashes.push({ w: w.map((x) => +x.toFixed(3)), at: F[i].t, back: F[j].t }); break; }
    }
  });
  // (the exempt pixel's flashes and its largest step apart)
  const ex = flashes.filter((f) => Math.hypot(f.w[0] - EXEMPT.w[0], f.w[1] - EXEMPT.w[1]) < 1e-2);
  let exStep = 0;
  for (let i = 1; i < F.length; i++) exStep = Math.max(exStep, dist(F[i].px[exK], F[i - 1].px[exK]));
  return { flashes: flashes.filter((f) => !ex.includes(f)), changed, ex, exStep };
};
// (the term's footprint S: the pixels whose colour with the term differs from the term-off frame's by more than SAME at
// some step of the window; the rows judge S alone, and the flashes outside it, which predate the term, are info)
const H = await frames(T0, T1), O = await frames(T0, T1, { off: true }), FL = await frames(T0, T1, { floor: true });
const S = new Set();
pts.forEach((w, k) => { if (H.some((f, i) => dist(f.px[k], O[i].px[k]) > SAME)) S.add(k); });
const inS = (F) => { const j = judge(F); return { flashes: j.flashes.filter((f) => S.has(pts.findIndex((w) => Math.abs(w[0] - f.w[0]) < 1e-3 && Math.abs(w[1] - f.w[1]) < 1e-3))), all: j.flashes, ex: j.ex, exStep: j.exStep, changed: F.slice(1).map((f, i) => [...S].reduce((n, k) => n + (dist(f.px[k], F[i].px[k]) > CH ? 1 : 0), 0)) }; };
const h = inS(H), o = inS(O), fl = inS(FL), sw = [...S].map((k) => pts[k]);
const box = sw.length ? [Math.min(...sw.map((w) => w[0])), Math.max(...sw.map((w) => w[0])), Math.min(...sw.map((w) => w[1])), Math.max(...sw.map((w) => w[1]))].map((x) => +x.toFixed(3)) : null;
const ts = H.slice(1).map((f) => f.t), worst = Math.max(0, ...h.changed);
info.footprint = { T0, n: S.size, of: pts.length, box };
info.flash = { flashes: h.flashes.length, first: h.flashes.slice(0, 4), changedMax: worst, target: TARGET, ratchet: RATCHET, changed: h.changed.map((n, i) => [ts[i], n]), outside: h.all.filter((f) => !h.flashes.includes(f)) };
info['control: term off'] = { flashes: o.flashes.length, first: o.flashes.slice(0, 2), changedMax: Math.max(0, ...o.changed), changed: o.changed.map((n, i) => [ts[i], n]) };
info['control: |F| floored at P.big'] = { flashes: fl.flashes.length, first: fl.flashes.slice(0, 2), changedMax: Math.max(0, ...fl.changed) };
ok(`the flash row (ratchet; target ${TARGET.flashes} flashes, steps of at most ${TARGET.step} px, open as #3697): on Joukowski's exact glide, t ${T0.toFixed(4)} (the term's first step) to ${T1} by ${DT}, in the term's footprint (${S.size} px) at most ${RATCHET.flashes} pixels leave their colour and come back within ${FLASH_T}, and no step changes more than ${RATCHET.step} of its pixels`, S.size > 0 && h.flashes.length <= RATCHET.flashes && worst <= RATCHET.step, { footprint: info.footprint, flash: info.flash });
info.exempt = { issue: EXEMPT.issue, w: pts[exK], flashes: h.ex, step: h.exStep };
ok(`exempt until ${EXEMPT.issue}: w (${EXEMPT.w.join(', ')}), pinned to base: at most ${EXEMPT.flashes} flash, within t ${EXEMPT.from} to ${EXEMPT.to}, its largest step at most the base's ${EXEMPT.step}`, h.ex.length <= EXEMPT.flashes && h.ex.every((f) => f.at >= EXEMPT.from - 1e-9 && f.back <= EXEMPT.to + 1e-9) && h.exStep <= EXEMPT.step, info.exempt);
for (const [tag, m] of [['term off', o], ['|F| floored at P.big', fl]]) ok(`the flash row's control (${tag}): in the footprint the preimage beside -i flashes past the ratchet`, m.flashes.length > RATCHET.flashes || Math.max(0, ...m.changed) > RATCHET.step, info['control: ' + tag]);
await ev('globalThis.__svCutInOff = false; globalThis.__svCutInFloor = false; __cmwSteps({ dropTracks: true }); 1');
// (the keys of A and B at the row's w, with the order's tie band, beside the row)
info.keys = await ev(`(() => { __cmwSvKey(1, 0.5, true); const out = {}; for (const t of [0.31, 0.3125, 0.32, 0.33, 0.34]) { const k = __cmwSvKey(1, t), prep = { win: k.win, R: k.R, rs: k.rs, sing: k.sing.map((p) => CX.C(p[0], p[1])), per: null };
  const a = Inverse.sheetKey(prep, CX.C(${A32[0]}, ${A32[1]}), null), b = Inverse.sheetKey(prep, CX.C(${B32[0]}, ${B32[1]}), null); out[t] = { keyA: +a.toFixed(4), keyB: +b.toFixed(4), band: +Inverse.tieBand(b).toExponential(2), sing: k.sing.map((p) => [+p[0].toFixed(4), +p[1].toFixed(4), +p[2].toFixed(3)]) }; } return out; })()`, 300000);
// (the CPU twin's first two entries at the exempt pixel's w, either side of its flash, and whether their keys tie)
const AXIS_TWIN_T = [0.33, 0.3425];
info.axisTwin = await ev(`(() => {
  const out = {};
  for (const t of ${JSON.stringify(AXIS_TWIN_T)}) out[t] = __cmwSvTwinAt(1, t, ${JSON.stringify(pts[exK])});
  return out;
})()`, 300000);
// the cap row: a peak on a cut at -i (|F| = (1 + 10 t) / (1 + |z + i|^2), smooth and finite: svSingGrows fails there)
// whose |F| grows with t from t = 0; the track's first points at step j + 1 = 22 and 23 above it
const cap = async (noCap) => ev(`(() => { globalThis.__svCutInNoCap = ${noCap};
  const Ft = (t) => (z) => { const d = z.re * z.re + (z.im + 1) * (z.im + 1); return CX.C((1 + 10 * t) / (1 + d), 0); };
  const k0 = __cmwSvCutIn(Ft, 21, CX.C(0, -1), CX.C(0, -0.96), CX.C(0, -0.93), 0.2, 30);
  globalThis.__svCutInNoCap = false; return k0; })()`);
const k0 = await cap(false), k0n = await cap(true);
info.cap = { k0, startK: 22, noCap: k0n };
ok(`the cap row: a peak on a cut from t = 0 gives a term from ${CUT_IN_K} steps before the pole's first point (k0 = ${22 - CUT_IN_K})`, k0 === 22 - CUT_IN_K, info.cap);
ok("the cap row's control (no cap): the term reaches back to step 0", k0n === 0, info.cap);
return { pass: fails.length === 0, fails, info };
