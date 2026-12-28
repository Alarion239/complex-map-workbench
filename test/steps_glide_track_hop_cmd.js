// The glide key's pole tracks (svPoleGen, 19-steps-poles.js, #3649): a track follows its own pole from step to step
// of t, within a hop bound predicted from its last move, through halved steps where it moves fast; the peaks of |F|
// it follows must grow as a singular point's (svSingGrows); a track that the bound, the growth test or a second track
// on its pole ends fades out over its last step, and one whose back-track they stop fades in. Newton's method on 1 / F is
// not local: between two steps of t it can settle on another pole, and a key read between them would then sweep a point
// that is no pole across the plane. Rows (a) to (c') hold the key to the real poles on #3423's scene, where Γ's poles
// move fast and close together.
// - the sweep (#3423's scene: Γ(z)^6 coloured from w₁, srcView cx -1 s 22.5, 1200 x 800, Everywhere; the glide held at
//   u = U0, U0 + DU, ..., U1, each frame's source points read back from its carried draws, GLR._srcRead):
//   (a) no pixel shows a sheet for one step of u alone: one whose source is more than SHEET_GAP from both neighbouring
//       steps' while those agree (within 2 SHEET_GAP), at most POP_MAX of them a step;
//   (b) the key's points move continuously: from one step to the next, the weight of the points with no point of the
//       other step within HOP0 (the key's rs / 4) is at most W_JUMP (a fade over a step of t moves it by at most
//       about 1.5 * 64 DU);
//   (c) the key holds the real poles: at each step the three poles of H_u nearest the key window's centre (found here
//       by Newton's method on 1 / H_u from starts along the real axis, each kept where |H_u| grows towards it) each have
//       a key point within D_TRACK at weight at least W_REAL; (c') at u 0.14 that includes the pole at -12.29, which
//       Newton's method from the track's point at t = 8/64, -14, does not settle on;
// - the growth test (svSingGrows, through its TEST-HOOK __cmwSvGrows) passes a pole, a root of a Möbius step at its pole
//   and a logarithm (at 0, and at a Möbius step's pole, by the ln 10 / 2 clause), and fails a bounded branch point
//   (20 + √z at 0) and a region where F overflows (Σ zⁿ/n, 10⁴ terms, outside the unit disc);
// - a fast pole (FAST: a Möbius glide whose pole comes in from far, moving more than HOP0 a step of t): followed
//   through halved steps, its track ends at no step past t = 1/8, and the key's point is the pole at FAST_T.
// - (d) the readback holds the frames a pane shows: on FAST's scene, its warm queue done, the glide held at WARM_U
//   and its readback taken, the queue run again with svMeshWarm's frames forgotten (meshWarmDrop: it draws the
//   glide's frames at its first places, u 0.25 and 0.75, into a frame no pane shows): every draw the readback
//   holds carries the held u's key.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const U0 = 0.12, U1 = 0.18, DU = 0.0025;
const SHEET_GAP = 0.5, POP_MAX = 50, W_JUMP = 0.3, D_TRACK = 0.1, W_REAL = 0.85;
const V0 = { cx: -1, cy: 0, s: 22.5 };
await view(1200, 800, false, false);
await loadView('steps', 'thop' + Date.now(), { v3: true, v4: true, v5: true, v6: true, shapes: [], nextId: 50, focus: 0, srcView: V0,
  steps: [{ type: 'custom', params: { expr: '\\Gamma(z)^{6}' }, on: true }], sv: { at: 0, T: 1 } });
await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${x}) < 1e-9; })()` });
  await settled({ max: 120000, until: '__cmwSteps().ready.ready && __cmwSvFixed()' });
};
// (each step: its frame's source points kept in the page, __thop[i], and the key's points (the carried draws' key) and
// the real poles of H_u nearest the key window's centre)
await ev('window.__thop = []; 1');
const steps = [];
for (let i = 0; U0 + i * DU <= U1 + 1e-9; i++) {
  const u = +(U0 + i * DU).toFixed(5);
  await hold(u);
  let st = null;
  for (let tries = 0; tries < 6; tries++) {
    await ev('GLR._srcRead = { on: true, clear: true, miss: 0 }; 1');
    await hold(u + 1e-4); await ev('GLR._srcRead.miss = 0; 1'); await hold(u);
    st = await ev('(() => { const s = GLR._srcRead; return { miss: s.miss, draws: (s.draws || []).length, has: !!s.f }; })()');
    if (st.has && !st.miss && st.draws) break;
  }
  if (!ok(`u ${u}: the readback was taken`, st && st.has && !st.miss, st)) break;
  steps.push(await ev(`(() => {
    const s = GLR._srcRead, g = __cmwSteps().glide, H = g.H, W = s.W, Ht = s.H, f = s.f;
    const X = new Float32Array(W * Ht).fill(NaN), Y = new Float32Array(W * Ht).fill(NaN);
    for (let y = 0; y < Ht; y++) for (let x = 0; x < W; x++) { const j = 4 * ((Ht - 1 - y) * W + x); if (f[j + 3] >= 1) { X[y * W + x] = f[j]; Y[y * W + x] = f[j + 1]; } }
    window.__thop.push({ X, Y, W, Ht });
    const kp = (s.draws.find((d) => d.keyP && d.keyP.sing) || {}).keyP, key = kp ? kp.sing.map((p) => [p.re, p.im, Inverse.keyW(p)]) : [];
    const C2 = (re, im) => ({ re, im }), ab = (w) => (w ? Math.hypot(w.re, w.im) : Infinity);
    const inv = (z) => { const w = H(z); if (!w) return null; const d = w.re * w.re + w.im * w.im; return d ? C2(w.re / d, -w.im / d) : C2(0, 0); };
    const real = [];
    for (let x = -30; x <= 10; x += 0.25) {
      let z = C2(x, 0.01), done = false;
      for (let it = 0; it < 80 && !done; it++) {
        const e = 1e-7 * (1 + ab(z)), h0 = inv(z), hp = inv(C2(z.re + e, z.im)), hm = inv(C2(z.re - e, z.im));
        if (!h0 || !hp || !hm) break;
        if (ab(h0) < 1e-12) { done = true; break; }
        const d = C2((hp.re - hm.re) / (2 * e), (hp.im - hm.im) / (2 * e)), q = d.re * d.re + d.im * d.im;
        if (!q) break;
        const stp = C2((h0.re * d.re + h0.im * d.im) / q, (h0.im * d.re - h0.re * d.im) / q);
        z = C2(z.re - stp.re, z.im - stp.im); done = ab(stp) < 1e-12 * (1 + ab(z));
      }
      if (!done || Math.abs(z.im) > 1e-6 || !(ab(H(C2(z.re + 1e-4, z.im + 1e-4))) > 3 * ab(H(C2(z.re + 1e-3, z.im + 1e-3))))) continue;
      if (!real.some((p) => Math.abs(p - z.re) < 1e-4)) real.push(z.re);
    }
    const cz = kp && kp.win ? (kp.win.x0 + kp.win.x1) / 2 : -1, rs = kp ? kp.rs : null;
    real.sort((a, b) => Math.abs(a - cz) - Math.abs(b - cz));
    return { u: ${u}, key, real: real.slice(0, 3), rs };
  })()`, 300000));
}
// (a) one-step pops, from the frames' source points in the page
const pops = await ev(`(() => {
  const L = window.__thop, out = [], gap = ${SHEET_GAP};
  for (let i = 1; i + 1 < L.length; i++) {
    const a = L[i - 1], b = L[i], c = L[i + 1], N = b.W * b.Ht;
    let n = 0;
    for (let k = 0; k < N; k++) {
      if (!(b.X[k] === b.X[k] && a.X[k] === a.X[k] && c.X[k] === c.X[k])) continue;
      const ab = Math.hypot(b.X[k] - a.X[k], b.Y[k] - a.Y[k]), bc = Math.hypot(b.X[k] - c.X[k], b.Y[k] - c.Y[k]), ac = Math.hypot(a.X[k] - c.X[k], a.Y[k] - c.Y[k]);
      if (ab > gap && bc > gap && ac < 2 * gap) n++;
    }
    out.push(n);
  }
  window.__thop = null;
  return out;
})()`, 600000);
info.pops = pops;
const worst = (pops || []).reduce((m, n, i) => (n > m.n ? { n, u: +(U0 + (i + 1) * DU).toFixed(5) } : m), { n: 0, u: null });
ok(`(a) no pixel shows a sheet for one step of u alone (at most ${POP_MAX} px a step, u ${U0} to ${U1} by ${DU})`, steps.length > 20 && worst.n <= POP_MAX, worst);
// (b) the key's points between neighbouring steps
const hop0 = steps.length && steps[0].rs ? steps[0].rs / 4 : 0.5, jumps = [];
const lost = (A, B) => A.reduce((w, p) => w + (B.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= hop0) ? 0 : p[2]), 0);
for (let i = 1; i < steps.length; i++) jumps.push(+Math.max(lost(steps[i - 1].key, steps[i].key), lost(steps[i].key, steps[i - 1].key)).toFixed(3));
info.keyJumps = jumps; info.hop0 = hop0;
const wj = jumps.reduce((m, w, i) => (w > m.w ? { w, u: steps[i + 1].u } : m), { w: 0, u: null });
ok(`(b) the key's points move continuously: from step to step, at most ${W_JUMP} of weight on points with none within the key's rs / 4`, jumps.length > 20 && wj.w <= W_JUMP, wj);
// (c) the real poles in the key
const miss = [];
for (const s of steps) for (const p of s.real) {
  const k = s.key.find((q) => Math.abs(q[0] - p) <= D_TRACK && Math.abs(q[1]) <= D_TRACK);
  if (!k || k[2] < W_REAL) miss.push({ u: s.u, pole: +p.toFixed(4), key: k || null });
}
info.realMiss = miss.length;
ok(`(c) at every step the three real poles of H_u nearest the key's centre are key points within ${D_TRACK} at weight >= ${W_REAL}`, steps.length > 20 && miss.length === 0, miss.slice(0, 6));
const s14 = steps.find((s) => Math.abs(s.u - 0.14) < 1e-9);
info.u014 = s14 ? { key: s14.key.map((p) => [+p[0].toFixed(3), +p[2].toFixed(3)]), real: s14.real } : null;
ok("(c') u 0.14: the pole at -12.29 (Newton's method from the track's point at t = 8/64, -14, does not settle on it) is in the key at full weight", !!s14 && s14.key.some((q) => Math.abs(q[0] + 12.293) < D_TRACK && q[2] >= W_REAL), info.u014);
// the growth test
const grows = await ev(`(() => {
  const C = CX.C, G = window.__cmwSvGrows;
  if (!G) return null;
  const sum = (z) => { let p = C(1, 0), s = C(0, 0); for (let n = 1; n <= 10000; n++) { p = CX.mul(p, z); s = CX.add(s, CX.scale(p, 1 / n)); } return s; };
  const mob = (z) => CX.div(CX.sub(z, C(1, 0)), CX.add(z, C(1, 0)));
  return {
    pole: G((z) => CX.inv(CX.sub(z, C(1, 0))), C(1, 0), 10),
    rootMob: G((z) => CX.sqrt(CX.div(CX.add(z, C(1, 0)), CX.sub(z, C(1, 0)))), C(1, 0), 10),
    log0: G((z) => CX.log(z), C(0, 0), 10),
    logMob: G((z) => CX.log(mob(z)), C(-1, 0), 10),
    branch: G((z) => CX.add(C(20, 0), CX.sqrt(z)), C(0, 0), 10),
    overflow: G(sum, C(1.5, 0), 10),
  };
})()`, 120000);
info.grows = grows;
ok('the growth test passes a pole, a root of a Möbius step at its pole and a logarithm at 0 and at a Möbius pole', !!grows && grows.pole && grows.rootMob && grows.log0 && grows.logMob, grows);
ok('the growth test fails a bounded branch point (20 + √z at 0) and an overflow region (Σ zⁿ/n, 10⁴ terms, at 1.5)', !!grows && grows.branch === false && grows.overflow === false, grows);
// the fast poles: Γ's glide (FAST), whose poles come in from far and move more than HOP0 a step of t near its start
const FAST = { steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } };
const FAST_T = [0.25, 0.5, 0.75], WARM_U = 0.14;
await loadView('steps', 'thopf' + Date.now(), { v3: true, v4: true, v5: true, v6: true, shapes: [], nextId: 50, focus: 0, srcView: FAST.srcView, steps: FAST.steps, sv: { at: 0, T: 1 } });
await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
// (d) the warm queue's draws in the held glide's readback (warm: the carried draws svMeshWarm made meanwhile)
const KEYS = `(GLR._srcRead.draws || []).map((d) => JSON.stringify(
  d.keyP && d.keyP.sing
    ? d.keyP.sing.map((p) => [+p.re.toFixed(3), +p.im.toFixed(3), +Inverse.keyW(p).toFixed(3)]) : null))`;
await settled({ max: 120000, until: '__cmwSteps().invJobs.length === 0 && !__cmwSteps().invFlushing' });
await hold(WARM_U);
await ev('GLR._srcRead = { on: true, clear: true, miss: 0 }; 1');
await hold(WARM_U + 1e-4);
await ev('GLR._srcRead.miss = 0; 1');
await hold(WARM_U);
const heldKeys = await ev(KEYS);
await ev(`window.__thopWarm = 0;
  window.__thopDraw = GLR.drawRegion;
  GLR.drawRegion = function () {
    if (/svMeshWarm/.test(new Error().stack)) window.__thopWarm++;
    return window.__thopDraw.apply(this, arguments);
  };
  __cmwSteps({ meshWarmDrop: true, prestartInv: 1 }), 1`);
await settled({ max: 120000, until: '__cmwSteps().invJobs.length === 0 && !__cmwSteps().invFlushing' });
const warmRead = { held: heldKeys[0] || null, warm: await ev('window.__thopWarm'), keys: [...new Set(await ev(KEYS))] };
await ev('GLR.drawRegion = window.__thopDraw; GLR._srcRead.on = false; 1');
info.warmRead = warmRead;
ok(`(d) the readback holds the frames a pane shows: the warm queue's glide frames drawn while u ${WARM_U} is held ` +
  `leave every draw it holds with u ${WARM_U}'s key`,
  heldKeys.length > 0 && warmRead.warm > 0 && warmRead.keys.length === 1 &&
    warmRead.keys[0] === warmRead.held, warmRead);
const fast = await ev(`(() => {
  __cmwSteps({ dropTracks: true }); globalThis.__svPathStats = {}; globalThis.__svTrackEnds = [];
  const keys = ${JSON.stringify(FAST_T)}.map((t) => __cmwSvKey(1, t, true));
  const ps = globalThis.__svPathStats, ends = globalThis.__svTrackEnds.filter((e) => e.dir > 0 && e.why !== 'dup');
  globalThis.__svTrackEnds = null;
  return { halve: ps.poleHalve || 0, ends, hop: keys[0].rs / 4, keys: keys.map((k) => k.sing.map((p) => [+p[0].toFixed(4), +p[1].toFixed(4), +p[2].toFixed(3)])) };
})()`, 300000);
info.fast = fast;
ok("a fast pole is followed: Γ's glide halves steps, and no track ends along t by the hop bound or the growth test", fast.halve > 0 && fast.ends.length === 0, { halve: fast.halve, ends: fast.ends.slice(0, 4) });
// (its key's points at each t: poles of H_t, |H_t| growing towards each)
const fastReal = [];
for (const [i, t] of FAST_T.entries()) {
  await ev(`__cmwSteps({ x: ${t} }), 1`);
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${t}) < 1e-9; })()` });
  fastReal.push(await ev(`(() => { const H = __cmwSteps().glide.H, ab = (w) => (w ? Math.hypot(w.re, w.im) : Infinity);
    return ${JSON.stringify(fast.keys[i])}.map((p) => { const e = 1e-4 * (1 + Math.hypot(p[0], p[1])); return ab(H({ re: p[0] + e, im: p[1] + e })) > 3 * ab(H({ re: p[0] + 10 * e, im: p[1] + 10 * e })); }); })()`));
}
info.fastReal = fastReal;
ok(`Γ's glide: at t = ${FAST_T.join(', ')} every key point is a pole of H_t (|H_t| grows towards it)`, fastReal.length === FAST_T.length && fastReal.every((l) => l.length > 0 && l.every(Boolean)), fastReal);
return { pass: fails.length === 0, fails, info };
