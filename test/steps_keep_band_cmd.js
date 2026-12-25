// A colour evaluation keeps the argument of a power or an exponential near float32's floor (#3367, #3347): where the
// value lies below CX_KEEP_BAND (1e-33) it is the stand-in of its exact log-modulus and argument (GLSLRoots.KEEP_FNS,
// CX_KEEP defined), its modulus floored at 1e-35. GPU values, in programs of GLChain.LIB on the test page's own WebGL2
// context (CX_KEEP defined unless said), against CX's double values; a value's argument is judged within its bound,
// ARG_TOL or the least normal / max(|w|, 1e-35) (the most any float32 value of that modulus holds it to), plus the
// float32 error of the argument the stand-in is given (GTOL for Γ's log, ETOL for a large Im of an exponent):
// - z^5 (a power step) at DEC_N bases in each decade of |w| from 1e-30 to 1e-38: within its bound; without CX_KEEP
//   (control) the product's own argument in the decades from 1e-30 to 1e-33 within BAND_TOL, the band's premise on
//   this GPU, and the table beside the float32 emulation's (test/lib/keep_twin.js), in info.decades;
// - rays: Γ(z)^5, Γ(z)^6 (|w| from 1e-30 past the floor) and Γ(z)^-5 (from 1e30 past float32's top) along Re z = 1/2,
//   within the bound and Γ's GTOL times |n|;
// - arcs: z^5 at |w| = 1e-38 with arg w through 0 and through pi/2 (ARC_N points each), and Γ(z)^5 near |w| = 1e-38
//   with arg w sweeping across its turns (Re z from 0.3 to 0.7): within the bound, and the argument monotone along the
//   arc, each step under twice the arc's mean step (no flat wedge about an axis, no jump);
// - e^(-z^2) along arg z = 0.3, |z| from 9.6 to 13 (Re of the exponent from -76 to -140): within the bound and ETOL;
// - Γ(z) along Re z = 1/2, Im z from 55 to 80 (|Γ| from 1e-37 to 1e-55): within the bound and GTOL;
// - Γ's two routes (#4038), each row with its control, a mutant of cx_gamma's text that fails it: near the poles -26 ..
//   -45 within the bound and GTOL, and from -37 under CX_KEEP_BAND (control: the product past |M.x| = 64, which lifts
//   them to 9.6e-31); the strip Re z -26 .. -45 and Re z -0.5 and 0.49 at Im z 55 .. 80 within the bound and GTOL,
//   none 0, a stand-in under the floor (controls: the same product; the product past |Im πz| = 10 too); the class of
//   the log route (one exp of log Γ) on rays through |Γ| = 3.4e38 and at z near 0, with and without CX_KEEP (controls:
//   the product past |M.x| = 64; the product down to sin πz = 0, judged only on a GPU that keeps subnormals: on one
//   that flushes them, llvmpipe among them, that control rests on construction, below), and CX's class far
//   out to |z| = 1e29 (control: log |t| as 0.5 log(t·t)); information, the two routes' largest difference at
//   |M.x| = 64;
// - ζ′(s) at Re s 105 and 110 within ZD_NEAR, and at 115, 120, 124, 128 and 140 within ZD_TOL, Im s from 0 to 60,
//   against its Dirichlet series in double, and never 0. A series' terms take e^z without a kept argument (cx_exp0):
//   stand-ins floored at 1e-35 would weigh alike, about N of them past the true leading term ln 2 2^-s, and draw false
//   zeros past Re s 110. ζ′ sums 2^σ ζ′ and takes it back by a kept 2^-σ, so that its argument holds past Re s 125,
//   where ln 2 2^-s flushes, and from 121, where one of its components flushes first, it snaps to no axis;
// - information: the steps view's glide of Γ(z)^5, Γ(z)^6 and Γ(z)^-5 (#3341's scene: srcView cx -1, cy 0, s 90,
//   1200 x 800, T 1) held at u = 0.06 and 0.15, the left pane's specks (a pixel more than SPECK_D levels from the mean of
//   its 8 neighbours, where those span under SPECK_FLAT levels) beside Γ(z)^2's frame, whose values never come near the
//   floor. Not judged: the kink of #3367 lies inside dense fringes, which no flat neighbourhood finds (0 to 2 specks
//   before the change too); the frames are an eyes read.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const lib = (name) => { const module = { exports: {} }; eval(fs.readFileSync(path.join(DIR, '..', 'lib', name), 'utf8')); return module.exports; };
const KT = lib('keep_twin.js'), GE = lib('gpu_eval.js');
const ARG_TOL = 2e-5;              // rad: a float32 argument's own error, at a normal modulus
const BAND_TOL = 3e-6;             // rad: the product's argument above the band, 99th percentile
const GTOL = 2e-4;                 // rad: Γ's argument (Im log Γ) in float32, per unit of |n|
const ETOL = 1e-4;                 // rad: cos and sin of an exponent's Im up to about 100 in float32
const FLOOR = 1e-35, LEAST_NORMAL = KT.LEAST_NORMAL;
const ZD_NEAR = 1e-4;              // rad: ζ′'s argument while its leading term is a normal float32 (Re s <= 110)
const ZD_TOL = 0.01;               // rad: ζ′'s argument, the floor's least normal / (ln 2 1e-35) and float32's
const DEC_N = 200, ARC_N = 61;
const SPECK_D = 12, SPECK_FLAT = 14;
const bound = (mod) => Math.max(ARG_TOL, 1.01 * LEAST_NORMAL / Math.max(mod, FLOOR));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let rs = 20261209;
const rnd = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
await view(1200, 800, false, false);
await loadView('steps', 'keepband' + Date.now(), { v3: true, v4: true, v5: true, v6: true, shapes: [], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 }, steps: [{ type: 'pown', params: { n: 5 }, on: true }] });
await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
// the page's GPU runner (test/lib/gpu_eval.js): __gpuEval(steps, pts, { keep }) -> chainStep(1, z) of the chain at each
// point, in a program of GLChain.LIB (CX_KEEP defined when keep)
await ev(GE.GPU_EVAL);
const gpu = (steps, pts, keep = true) => ev(`JSON.stringify(__gpuEval(${JSON.stringify(steps)}, ${JSON.stringify(pts)}, { keep: ${keep} })[0])`).then(JSON.parse);
// CX's log Γ at points, for the exact argument and log-modulus of Γ(z)^n
const lgam = (pts) => ev(`JSON.stringify(${JSON.stringify(pts)}.map(([x, y]) => { const l = CX.lgamma(CX.C(x, y)); return [l.re, l.im]; }))`).then(JSON.parse);
// a row's worst error over its points against [L, t] (log-modulus, argument), with its own extra tolerance
const judge = (vals, exact, extra) => {
  let worst = { r: 0 }, bad = 0;
  vals.forEach((w, i) => {
    const [L, t] = exact[i], mod = Math.exp(L), tol = bound(mod) + extra;
    const err = w[0] === 0 && w[1] === 0 ? Math.PI : Math.abs(wrap(Math.atan2(w[1], w[0]) - t));
    if (!(err <= tol)) bad++;
    if (err / tol > worst.r) worst = { r: +(err / tol).toFixed(3), err: +err.toExponential(2), tol: +tol.toExponential(2), lg10: +(L / Math.LN10).toFixed(2), w: w.slice(0, 2) };
  });
  return { n: vals.length, bad, worst };
};

// ---- z^5 by decade: on the GPU with and without CX_KEEP, and the emulation ----
{
  const rows = {}, pts = [], meta = [];
  for (let dec = -30; dec >= -38; dec--) for (let i = 0; i < DEC_N; i++) {
    const mw = Math.pow(10, dec + rnd()), r = Math.pow(mw, 1 / 5), a = (rnd() * 2 - 1) * Math.PI;
    pts.push([Math.fround(r * Math.cos(a)), Math.fround(r * Math.sin(a))]);
    meta.push({ dec, mw });
  }
  const keep = await gpu([['pown', { n: 5 }]], pts, true), plain = await gpu([['pown', { n: 5 }]], pts, false);
  const exact = pts.map(([x, y]) => [5 * Math.log(Math.hypot(x, y)), 5 * Math.atan2(y, x)]);
  const q = (a, p) => { const s = a.slice().sort((u, v) => u - v); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
  for (let dec = -30; dec >= -38; dec--) {
    const idx = meta.map((m, i) => (m.dec === dec ? i : -1)).filter((i) => i >= 0);
    const err = (w, i) => (w[0] === 0 && w[1] === 0 ? Math.PI : Math.abs(wrap(Math.atan2(w[1], w[0]) - exact[i][1])));
    const emu = idx.map((i) => err((({ x, y }) => [x, y])(KT.ipow32({ x: pts[i][0], y: pts[i][1] }, 5)), i));
    const pl = idx.map((i) => err(plain[i], i)), kp = idx.map((i) => err(keep[i], i) / bound(meta[i].mw));
    rows[`1e${dec}`] = { gpuPlain: [q(pl, 0.99), q(pl, 1)].map((v) => +v.toExponential(1)), emulated: [q(emu, 0.99), q(emu, 1)].map((v) => +v.toExponential(1)), keepOverBound: [q(kp, 0.99), q(kp, 1)].map((v) => +v.toFixed(2)) };
    ok(`z^5, |w| 1e${dec}, CX_KEEP: every argument within its bound`, q(kp, 1) <= 1, rows[`1e${dec}`]);
    if (dec >= -33) ok(`control: z^5, |w| 1e${dec}, without CX_KEEP: the product's argument within ${BAND_TOL} rad (99th percentile; the band's premise on this GPU)`, q(pl, 0.99) <= BAND_TOL, rows[`1e${dec}`]);
  }
  info.decades = rows;
}

// ---- rays: Γ(z)^n along Re z = 1/2 ----
{
  for (const n of [5, 6, -5]) {
    // ln |Γ(1/2 + iy)| is about ln sqrt(2 pi) - pi y / 2, so |w| = |Γ|^|n| (or its inverse) runs from 1e-30 to 1e-40
    // for y from y0 to y1
    const yAt = (lw) => (Math.log(Math.sqrt(2 * Math.PI)) - lw / Math.abs(n)) / (Math.PI / 2);
    const y0 = yAt(Math.log(1e-30)), y1 = yAt(Math.log(1e-40));
    const pts = Array.from({ length: 120 }, (_, i) => [0.5, y0 + (y1 - y0) * i / 119]);
    const lg = await lgam(pts), vals = await gpu([['custom', { expr: `\\Gamma(z)^{${n}}` }]], pts);
    const exact = lg.map(([lr, li]) => [n * lr, n * li]);
    const r = judge(vals, exact, GTOL * Math.abs(n));
    info[`ray Γ^${n}`] = Object.assign(r, { lg10: [exact[0][0], exact[exact.length - 1][0]].map((L) => +(L / Math.LN10).toFixed(1)) });
    ok(`ray: Γ(z)^${n} along Re z = 1/2, |w| from 1e${info[`ray Γ^${n}`].lg10[0]} to 1e${info[`ray Γ^${n}`].lg10[1]}: every argument within its bound and ${GTOL * Math.abs(n)} rad`, r.bad === 0, r);
  }
}

// ---- arcs: z^5 at |w| = 1e-38 through arg 0 and pi/2; Γ(z)^5 near 1e-38 across its turns ----
{
  const arc = async (name, steps, pts, exact, extra) => {
    const vals = await gpu(steps, pts), r = judge(vals, exact, extra);
    const args = vals.map((w) => Math.atan2(w[1], w[0])), d = args.slice(1).map((a, i) => wrap(a - args[i]));
    const mean = d.reduce((s, x) => s + x, 0) / d.length, sign = Math.sign(mean);
    const mono = d.every((x) => Math.sign(x) === sign && Math.abs(x) < 2 * Math.abs(mean));
    info[`arc ${name}`] = Object.assign(r, { mono, step: [Math.min(...d.map(Math.abs)), Math.max(...d.map(Math.abs))].map((v) => +v.toExponential(2)), mean: +mean.toExponential(2) });
    ok(`arc: ${name}: every argument within its bound, and monotone with each step under twice the mean`, r.bad === 0 && mono, info[`arc ${name}`]);
  };
  const r5 = Math.pow(1e-38, 1 / 5);
  for (const [name, c] of [['z^5 through arg 0', 0], ['z^5 through arg pi/2', Math.PI / 2]]) {
    const th = Array.from({ length: ARC_N }, (_, i) => (c - 0.15 + 0.3 * i / (ARC_N - 1)) / 5);
    const pts = th.map((a) => [Math.fround(r5 * Math.cos(a)), Math.fround(r5 * Math.sin(a))]);
    await arc(name, [['pown', { n: 5 }]], pts, pts.map(([x, y]) => [5 * Math.log(Math.hypot(x, y)), 5 * Math.atan2(y, x)]), 0);
  }
  // Γ(z)^5: |Γ(1/2 + iy)|^5 = 1e-38 at y about 11.66; Re z from 0.3 to 0.7 there
  const pts = Array.from({ length: ARC_N }, (_, i) => [0.3 + 0.4 * i / (ARC_N - 1), 11.66]);
  const lg = await lgam(pts);
  await arc('Γ(z)^5 near |w| 1e-38', [['custom', { expr: '\\Gamma(z)^{5}' }]], pts, lg.map(([lr, li]) => [5 * lr, 5 * li]), 5 * GTOL);
}

// ---- e^(-z^2) far out, and Γ at large Im z ----
{
  const pts = Array.from({ length: 80 }, (_, i) => { const r = 9.6 + 3.4 * i / 79; return [r * Math.cos(0.3), r * Math.sin(0.3)]; });
  const vals = await gpu([['custom', { expr: 'e^{-z^{2}}' }]], pts);
  const exact = pts.map(([x, y]) => [-(x * x - y * y), -2 * x * y]);
  const r = info['e^(-z^2)'] = judge(vals, exact, ETOL);
  ok(`e^(-z^2) along arg z = 0.3, Re of the exponent from ${exact[0][0].toFixed(0)} to ${exact[exact.length - 1][0].toFixed(0)}: every argument within its bound and ${ETOL} rad`, r.bad === 0, r);
}
{
  const pts = Array.from({ length: 80 }, (_, i) => [0.5, 55 + 25 * i / 79]);
  const lg = await lgam(pts), vals = await gpu([['gamma', {}]], pts);
  const r = info['Γ at Im z 55-80'] = judge(vals, lg, GTOL);
  ok(`Γ(z) along Re z = 1/2, Im z from 55 to 80: every argument within its bound and ${GTOL} rad`, r.bad === 0, r);
}
{
  // ζ′(s) = -Σ_{k>=2} ln k k^-s in double: at Re s >= 105 the terms past k = 2 are under (2/3)^105 of the first, and
  // the series converges long before the Euler–Maclaurin N = |Im s| + 10
  const zd = (x, y) => { let re = 0, im = 0; for (let k = 2; k <= 40; k++) { const m = -Math.log(k) * Math.exp(-x * Math.log(k)), a = -y * Math.log(k); re += m * Math.cos(a); im += m * Math.sin(a); } return [Math.log(Math.hypot(re, im)), Math.atan2(im, re)]; };
  for (const sg of [105, 110, 115, 120, 124, 128, 140]) {
    const tol = sg <= 110 ? ZD_NEAR : ZD_TOL;
    const pts = Array.from({ length: 121 }, (_, i) => [sg, 60 * i / 120]), exact = pts.map(([x, y]) => zd(x, y));
    const vals = await gpu([['custom', { expr: "\\zeta'(z)" }]], pts);
    let bad = 0, worst = 0, n = 0;
    vals.forEach((w, i) => {
      n++;
      const err = w[0] === 0 && w[1] === 0 ? Math.PI : Math.abs(wrap(Math.atan2(w[1], w[0]) - exact[i][1]));
      if (!(err <= tol)) bad++;
      worst = Math.max(worst, err);
    });
    const r = info[`ζ′ at Re s ${sg}`] = { n, bad, worst: +worst.toExponential(2), lg10: +(exact[0][0] / Math.LN10).toFixed(1) };
    ok(`ζ′(s) at Re s = ${sg}, Im s from 0 to 60 (|ζ′| about 1e${r.lg10}): every argument within ${tol} rad, none 0`, n > 0 && bad === 0, r);
  }
}

// ---- Γ's two routes (#4038): cx_gamma takes the product S e^M (π e^-M / (sin(πz) S) on the left) only where |M.x| <=
// 64 (and on the left |Im πz| <= 10 and πz mod 2π not under 1e-15), one exp of log Γ elsewhere. Each row is judged on
// the shipped text and, as its control, fails on a mutant of it (__gpuEval's edit): ----
{
  const MUT = {
    switch: [['abs(M.x) <= 64.0 && ', '']],
    prodall: [['abs(M.x) <= 64.0 && (!refl || abs(w.y) <= 10.0 && ', '(!refl || ']],
    zero: [[' && dot(w, w) > 1e-30', '']],
    naive: [['clog(t, CX_PI, 0.0)', 'vec2(0.5 * log(dot(t, t)), atan(t.y, t.x))']],
    log: [['if (prod && ', 'if (false && ']],
  };
  // Γ's GPU values ([x, y], a non-finite component as its String), CX_KEEP defined when keep, under the mutant mut
  const gam = (pts, keep, mut) => ev(`JSON.stringify(__gpuEval([['gamma', {}]], ${JSON.stringify(pts)},
    { keep: ${keep}, edit: ${JSON.stringify(mut ? MUT[mut] : [])} })[0]
    .map((w) => w.slice(0, 2).map((v) => (Number.isFinite(v) ? v : String(v)))))`).then(JSON.parse);
  // a value's class: the point at infinity vec2(cx_inf()), a NaN component, one infinite component, 0, or finite
  const cls = ([x, y]) => (x === 'NaN' || y === 'NaN' ? 'nan' : x === 'Infinity' && y === 'Infinity' ? 'inf'
    : typeof x === 'string' || typeof y === 'string' ? 'inf1' : x === 0 && y === 0 ? '0' : 'fin');
  const tally = (cs) => cs.reduce((o, c) => { o[c] = (o[c] || 0) + 1; return o; }, {}), count = (vals) => tally(vals.map(cls));
  const KEEP_FLOOR = Math.exp(-80.590478), BAND = 1e-33;
  // under CX_KEEP: every value finite and not 0, its argument within its bound and GTOL, and where |Γ| is under the
  // floor (ln |Γ| more than 0.5 below it) a stand-in: its modulus the floor's, within 1 %
  const keepRow = (vals, lg, judged = () => true) => {
    const r = judge(vals.filter((w, i) => judged(i)), lg.filter((l, i) => judged(i)), GTOL);
    r.classes = count(vals);
    const underFloor = (w, i) => lg[i][0] < Math.log(KEEP_FLOOR) - 0.5 && Math.abs(Math.hypot(w[0], w[1]) / KEEP_FLOOR - 1) > 0.01;
    r.offFloor = vals.filter((w, i) => cls(w) !== 'fin' || underFloor(w, i)).length;
    r.ok = r.bad === 0 && r.classes.fin === vals.length && r.offFloor === 0;
    return r;
  };
  // (a) near the poles -n, n = 26 .. 45: z = -n + d and -n + d + 1e-5 i
  {
    const ulp = (n) => Math.pow(2, Math.floor(Math.log2(n)) - 23);
    const pts = [], far = [];
    for (let n = 26; n <= 45; n++) for (const d of ['ulp', 1e-5, 1e-4, 1e-3, 4e-3, 1e-2, 0.1, 0.5]) for (const y of [0, Math.fround(1e-5)]) {
      pts.push([d === 'ulp' ? -n + ulp(n) : Math.fround(-n + d), y]);
      far.push(n >= 37);
    }
    const lg = await lgam(pts);
    // (the argument is judged on the axis, and off it where |z + n| >= 5e-5: closer, cx_pimod's w = πz mod 2π
    // dominates it, #4067, the same with either route. Its reduction z.x - 2 floor(z.x / 2) is exact (r in [0, 2) holds
    // z.x's bits, ulp 2^-18 up to n = 45), so n enters only by its parity: for odd n, r = 1 + d and w is off by
    // δ <= |CX_PI - π| r + ulp(π) / 2 = 8.7e-8 + 1.2e-7 = 2.1e-7 (2.09e-7 at the row's points), for even n by under
    // 1e-11. Near a zero of sin, arg sin(w) moves by δ Im z / (π |z + n|^2), which stays under GTOL at Im z = 1e-5 while
    // |z + n| >= sqrt(δ 1e-5 / (π GTOL)) = 5.8e-5: the grid's d = 1e-5 (|z + n| 9.5e-6 to 1.1e-5, 1.9e-3 to 2.8e-3 rad)
    // is out and d = 1e-4 (9.9e-5, 3.5e-5 rad) in, the same with 5e-5. ε n / |z + n| (z.x's own spacing) is no error
    // here: CX's value is taken at the same float32 point)
    const judged = (i) => pts[i][1] === 0 || Math.abs(pts[i][0] - Math.round(pts[i][0])) >= 5e-5;
    const band = (vals) => Math.max(...vals.filter((w, i) => far[i]).map((w) => Math.max(Math.abs(w[0]), Math.abs(w[1])) || 0));
    const kp = await gam(pts, true), pl = await gam(pts, false), mk = await gam(pts, true, 'switch');
    const r = info['Γ near poles -26 .. -45'] = Object.assign(keepRow(kp, lg, judged), { bandMax: band(kp), switchMutant: band(mk), plain: count(pl) });
    ok('Γ near the poles -26 .. -45 (d from a float32 ulp to 0.5, on the axis and 1e-5 off it), CX_KEEP: every argument within its bound and GTOL, '
      + 'every value finite', r.bad === 0 && r.classes.fin === pts.length, r);
    ok(`Γ near the poles -37 .. -45, CX_KEEP: no component at or above CX_KEEP_BAND (${BAND})`, r.bandMax < BAND, r.bandMax);
    ok('control: the product past |M.x| = 64 (switch mutant) lifts a pole\'s neighbour at or above CX_KEEP_BAND', r.switchMutant >= BAND, r.switchMutant);
    ok('Γ near the poles -26 .. -45 without CX_KEEP: every value finite or 0, none NaN', (r.plain.fin || 0) + (r.plain['0'] || 0) === pts.length, r.plain);
  }
  // (b) the left strip: Im z = 3.1 and 0.5, Re z from -26 to -45; (c) cx_logsin's side: Re z = -0.5 and 0.49, Im z 55 .. 80
  for (const [name, pts, mut] of [
    ['the strip Re z -26 .. -45, Im z 3.1 and 0.5',
      [3.1, 0.5].flatMap((y) => Array.from({ length: 96 }, (_, i) => [Math.fround(-26 - 19 * i / 95), Math.fround(y)])), 'switch'],
    ['Re z = -0.5 and 0.49, Im z 55 .. 80 (cx_logsin)',
      [-0.5, 0.49].flatMap((x) => Array.from({ length: 80 }, (_, i) => [Math.fround(x), Math.fround(55 + 25 * i / 79)])), 'prodall'],
  ]) {
    const lg = await lgam(pts), r = info[`Γ ${name}`] = keepRow(await gam(pts, true), lg);
    const m = info[`Γ ${name}, ${mut} mutant`] = keepRow(await gam(pts, true, mut), lg);
    ok(`Γ along ${name}, CX_KEEP: every argument within its bound and GTOL, none 0 or NaN, under the floor its stand-in`, r.ok, r);
    ok(`control: Γ along ${name} under the ${mut} mutant fails the same row`, !m.ok, m);
  }
  // a GPU that flushes subnormals (DAZ) reads z = 1e-40 as 0: the near-zero control needs one that keeps them. On one
  // that flushes them (the gate's llvmpipe reports subnormals: false, and Apple's GPUs flush too), the zero guard of
  // cx_lgammap rests on construction, and no mutant of it can go red there: z.x - 2 floor(z.x / 2) is exact, so
  // sin(πz) is 0 only where πz mod 2π is 0 or flushed, that is z an integer once its subnormal parts are flushed, which
  // the pole's return takes first; where |πz mod 2π| is a small normal number the product is finite, and of the log
  // route's class. The control is judged on a renderer whose page reports subnormals: true (info.subnormals)
  const subnormal = JSON.parse(await ev(`JSON.stringify(__gpuEval([['gamma', {}]], [[1e-40, 0]], { rows: ['z * 1e20'] })[0][0][0] > 0)`));
  info.subnormals = subnormal;
  // (d) overflow and near zero: the class of the log route (cx_gamma's text as the head has it: one exp of log Γ) at
  // every point, never NaN or one infinite component; (e) far out, |z| from 1e10 to 1e29: CX's class
  {
    // (each ray's |z| where CX's ln |Γ| is ln 3.4e38, by bisection; 61 points within 6 % of it)
    const TH = [0, 0.3, -0.3, 1, -1];
    const r0 = JSON.parse(await ev(`JSON.stringify(${JSON.stringify(TH)}.map((th) => { let lo = 20, hi = 200;
      for (let i = 0; i < 60; i++) {
        const m = (lo + hi) / 2;
        if (CX.lgamma(CX.C(m * Math.cos(th), m * Math.sin(th))).re < Math.log(3.4e38)) lo = m; else hi = m;
      }
      return lo; }))`));
    const polar = (r, th) => [Math.fround(r * Math.cos(th)), Math.fround(r * Math.sin(th))];
    const over = TH.flatMap((th, k) => Array.from({ length: 61 }, (_, i) => polar(r0[k] * (1 + (i - 30) * 0.002), th)));
    const near0 = [[1e-37, 0], [-1e-37, 0], [1e-38, 0], [-1e-38, 0], [3e-39, 0], [-3e-39, 0], [1e-40, 0], [-1e-40, 0], [1e-39, 1e-39]]
      .map(([x, y]) => [Math.fround(x), Math.fround(y)]);
    const farPts = [1e10, 1e19, 1e25, 1e29].flatMap((r) => [0, 1, 2, 3].map((k) => polar(r, k * Math.PI / 2 + 0.3)));
    for (const keep of [true, false]) {
      const K = keep ? 'CX_KEEP' : 'without CX_KEEP';
      for (const [name, pts, mut] of [
        ['rays through |Γ| = 3.4e38 at arg z 0, ±0.3, ±1', over, 'switch'],
        ['z = ±1e-37, ±1e-38, ±3e-39, ±1e-40, 1e-39(1 + i)', near0, 'zero'],
      ]) {
        const want = (await gam(pts, keep, 'log')).map(cls), got = (await gam(pts, keep)).map(cls), mt = (await gam(pts, keep, mut)).map(cls);
        const diff = pts.map((p, i) => [p, got[i], want[i]]).filter(([, g, w]) => g !== w), mdiff = mt.filter((c, i) => c !== want[i]).length;
        const r = info[`Γ ${name}, ${K}`] = { log: tally(want), diff: diff.slice(0, 5), mutantDiffers: mdiff };
        ok(`Γ at ${name}, ${K}: the log route's class at every point (vec2(cx_inf()) where it has it), never NaN or one infinite component`,
          diff.length === 0 && !got.some((c) => c === 'nan' || c === 'inf1'), r);
        if (mut !== 'zero' || subnormal) ok(`control: Γ at ${name}, ${K}, under the ${mut} mutant differs from the log route`, mdiff > 0, r);
      }
      const want = (await lgam(farPts)).map(([L]) => (L > 88.7 ? 'inf' : keep ? 'fin' : L < -104 ? '0' : 'fin'));
      const got = (await gam(farPts, keep)).map(cls), mt = (await gam(farPts, keep, 'naive')).map(cls);
      const r = info[`Γ far out, ${K}`] = { want: want.join(' '), got: got.join(' '), naive: mt.join(' ') };
      const under = keep ? ', a stand-in below the floor' : ', 0 below e^-104';
      ok(`Γ at |z| = 1e10, 1e19, 1e25, 1e29 in four directions, ${K}: CX's class at every point (∞ past e^88.7${under})`,
        got.every((c, i) => c === want[i]), r);
      if (keep) {
        ok('control: Γ far out, CX_KEEP, under the naive log of t (0.5 log(t·t), inf past |t| = 1.8e19) differs from CX\'s class',
          mt.some((c, i) => c !== want[i]), r);
      }
    }
  }
  // information: the two routes at the three places of |M.x| = 64 (Re z near 28.15; near -27.15 in the strip, Im z
  // 1 and 3; Re z = 1/2 near |Im z| 40.7): the largest |product - log route| / |Γ| either side
  {
    const pts = [];
    for (let i = -20; i <= 20; i++) {
      pts.push([Math.fround(28.15 + i * 0.005), 0], [Math.fround(-27.15 + i * 0.005), 1], [Math.fround(-27.15 + i * 0.005), 3]);
      pts.push([0.5, Math.fround(40.7 + i * 0.01)], [0.5, Math.fround(-40.7 - i * 0.01)]);
    }
    const P = await gam(pts, false, 'switch'), L = await gam(pts, false, 'log');
    let worst = 0;
    pts.forEach((p, i) => { const d = Math.hypot(P[i][0] - L[i][0], P[i][1] - L[i][1]) / Math.hypot(L[i][0], L[i][1]); if (d > worst) worst = d; });
    info['Γ routes at |M.x| = 64'] = { n: pts.length, worstRel: +worst.toExponential(2) };
  }
}

// ---- the glide's frames: specks ----
{
  const sceneOf = (expr) => ({ v3: true, v4: true, v5: true, v6: true, shapes: [], nextId: 50, focus: 0, srcView: { cx: -1, cy: 0, s: 90 }, steps: [{ type: 'custom', params: { expr }, on: true }], sv: { at: 0, T: 1 } });
  const specks = () => ev(`(() => { const c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data; let n = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { let far = 0, flat = true;
      for (let ch = 0; ch < 3; ch++) { let lo = 255, hi = 0, s = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const v = d[4 * ((y + dy) * W + x + dx) + ch]; lo = Math.min(lo, v); hi = Math.max(hi, v); s += v; }
        if (hi - lo >= ${SPECK_FLAT}) flat = false; far = Math.max(far, Math.abs(d[4 * (y * W + x) + ch] - s / 8)); }
      if (flat && far > ${SPECK_D}) n++; }
    return n; })()`);
  const hold = async (u) => {
    await ev(`__cmwSteps({ x: ${u} }), 1`);
    await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${u}) < 1e-9; })()` });
    await settled({ max: 120000, until: '__cmwSteps().ready.ready' });
    return specks();
  };
  const sp = {};
  for (const expr of ['\\Gamma(z)^{2}', '\\Gamma(z)^{5}', '\\Gamma(z)^{6}', '\\Gamma(z)^{-5}']) {
    await loadView('steps', 'keepbandg' + Date.now(), sceneOf(expr));
    await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
    for (const u of [0.06, 0.15]) sp[`${expr} u ${u}`] = await hold(u);
  }
  info.specks = sp;
}
return { pass: fails.length === 0, fails, info };
