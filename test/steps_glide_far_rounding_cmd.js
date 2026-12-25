// A zoom glide's far members (#3745). sin's glide is the zoom w = sin(t q) / t (exp's, w = (e^(t q) - 1) / t + t), planned
// as an affine op of scale t, the family op and an affine op of scale 1 / t, so the walk's members q = (a + 2 pi k) / t lie
// about |k| 2 pi / t from 0: 10^5 to 10^6 for the k a disc's range keeps at t 1/500. At t = 1 / N each member's f(q) is a
// member's at k 0 (f's period divides 2 pi k / t), so the frame is those members' own picture; a float32 q is off by its
// ulp, which is that large, and its f(q) slides along the member's curve, into the disc for pixels beside it: a stepped
// fringe of the region's colour around each member (the staged pass's fill), and at a generic t the far members it brings
// into view have stepped edges. The staged program reduces a member of the family modulo f's period
// (02-glsl-inverse-staged.js's ixStRy; GLR.stSkipTest's noReduce leaves that out). exp's far members lie by the imaginary
// axis: outside the cube root's sector, and across the square root's edge, where they draw.
// The scenes, z^(1/n) (branch k 0) then sin or exp, a disc on plane 2, Inside regions, colour from z, the colour alone
// (bare), paths off, srcView s 240, the thread held at each x (t = x - 1) of FAR_X (1 / t a whole number, as the glide
// leaves rest) at each device pixel ratio of DPRS, and for ∛z then sin of NEAR_X (where the members lie nearer 0; at
// x 1.03 a generic t brings far members into view, whole ellipses beside the near ones), graded by glide_points.js's
// exact points (|k| <= K_MAX, every STEP CSS px, decided by more than MARGIN CSS px):
// - FAR_X: no pixel more than MARGIN px outside every point is coloured (extra 0), and the pixels with one are (miss:
//   at most MISS_MAX). Red before the fix: ∛z then sin at every x and both ratios; √z then exp too (#3816: 112, 55 and
//   7 at dpr 1, 123, 63 and 1 at dpr 3), its staged draws engaged (GLR.stSkipStats: on > 0, off 0), as the square
//   root's own branch walk, with no sector copy (Inside regions draws the principal sheet alone), is admitted (stSpec);
// - √z then exp's column (#3816): at dpr 2, x 1.002, none outside coloured either. Its far members on the square root's
//   sides, a fraction of a pixel past them, which the walk keeps in float32 and ixStIn does not, are dropped
//   (ixStPast);
// - NEAR_X (∛z then sin, dpr 1): no more pixels outside every point coloured than with the reduction left out, none
//   missed beyond MISS_MAX, and every sample pixel that differs from that frame lies within MARGIN px of a boundary or
//   is right (the reduction's corrections: a pixel outside every point that frame coloured);
// - the must-fails: with the reduction left out, ∛z then sin at x 1.002 colours more than CONTROL_EXTRA of the pixels
//   outside, so the rows above see the fringe; √z then exp at x 1.0005 colours some outside with the reduction left out
//   (noReduce), and with its root admitted only as a sector copy drawn alone (copyOnly), its staged draws then not
//   engaged; and at dpr 2, x 1.002 with the members past a side kept, unreduced (noDrop), the column;
// - at rest on plane 1 (x 1, no zoom: no member reduced), ∛z then sin's frame is the one with the reduction left out, to
//   the byte (each reached the same way, from x 1.002, and read once plane 1 is at rest, sv_rest.js's restOn: the frame on
//   arriving at x 1 from a glide's far place is not yet the one held there, with the reduction or without).
// - the outline at x 1.0005, ∛z then sin with the shapes' lines, dpr 1 and 3: each copy (the pane's left and right halves)
//   stroked, the pixels the disc's colour changes more than STROKE_MIN in each (red at 97d6a8139 and before the base's
//   constant was reduced: the left copy, rough at that t, had none); control, drawn bare (no band): a half has none.
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const G = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'glide_points.js'), 'utf8'));
const O = { STEP: 4, MARGIN: 1, K_MAX: 40, PAPER: 245 };
const FAR_X = [1.0005, 1.002, 1.01], NEAR_X = [1.03, 1.05, 1.5], DPRS = [1, 3];
const MISS_MAX = 0.005, CONTROL_EXTRA = 0.01, WAIT = 120000, STROKE_D = 24, STROKE_MIN = 20;
const S = (type, params = {}) => ({ type, params, on: true });
// [name, n, f, the disc on plane 2]
const SIN = ['∛z then sin', 3, 'sin', { c: [0.5, 0.3], r: 0.4 }], SQEXP = ['√z then exp', 2, 'exp', { c: [1, 0.5], r: 0.4 }];
const SCENES = [SIN, ['∛z then exp', 3, 'exp', { c: [1, 0.5], r: 0.4 }], SQEXP];
// (√z then exp's column: the device pixel ratio and x where its members past a side drew it, #3816)
const COLUMN_DPR = 2, COLUMN_X = 1.002;
const setDpr = (d) => send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: d, mobile: false });
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`); await settled({ max: WAIT, until: DRAWN });
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
};
// (at rest: the thread placed at x 1, then plane 1 at rest (sv_rest.js's restOn: not moving, the carried colour's fix-up in;
// it throws, naming the state, if that does not come within WAIT), the left pane done, drawn and neither refining nor
// fading, and the panes' background jobs over (__cmwJobsBusy: no fix-up, line or SphereMesh job running, and no SphereMesh
// job wanted): the first rest after the page opens has the plane's SphereMesh jobs still running, and the frame changes
// when they finish, #3845 (failing closed: a wait that runs out throws); grab then waits for two equal reads)
const { restOn } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'sv_rest.js'), 'utf8'))({ ev, settled, sleep });
const DONE = "(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling && !g.refining && !g.fading && !__cmwJobsBusy() && !__cmwSphere().jobs.length; })()";
const rest = async () => {
  await ev('__cmwSteps({ x: 1 }); 1');
  await restOn(1, WAIT, 'the rest frame on plane 1');
  const r = await settled({ max: WAIT, until: DONE });
  if (!r.ok) throw new Error('the rest frame on plane 1: the left pane or its jobs did not finish within ' + WAIT + ' ms: ' + JSON.stringify(r.busy));
};
const open = async (sc) => {
  const [, n, f, disc] = sc, shapes = [{ id: 's2', kind: 'disc', c: disc.c, r: disc.r, stage: 2 }];
  await openSteps(PORT, [S('root', { n, cut: 180, k: 0 }), S(f)], { shapes, srcView: { cx: 0, cy: 0, s: 240 } });
  await ev("__cmwSet('paths', false), __cmwSteps({ scope: 'in', bare: true }); 1");
};
const noReduce = (on) => ev(`GLR.stSkipTest(${on ? '{ noReduce: true }' : 'null'}), 1`);
// (the frame at x held and graded, with the staged draws it made, engaged or not: GLR.stSkipStats' on and off)
const graded = async (sc, x, tag) => {
  const s0 = await ev('GLR.stSkipStats()');
  await hold(x); await grab(tag);
  const s1 = await ev('GLR.stSkipStats()'), g = await G.grade(tag, sc, true, false, O);
  return Object.assign(g, { on: s1.on - s0.on, off: s1.off - s0.off });
};
// (with GLR.stSkipTest's switches o)
const under = async (o, f) => {
  await ev(`GLR.stSkipTest(${JSON.stringify(o)}), 1`);
  try { return await f(); } finally { await ev('GLR.stSkipTest(null), 1'); }
};
await view(1200, 800, false, false);
try {
  for (const d of DPRS) {
    await setDpr(d);
    for (const sc of SCENES) {
      await open(sc);
      for (const x of FAR_X) {
        const name = `${sc[0]}, Inside, dpr ${d}, x ${x}`, g = info[name] = await graded(sc, x, 'far');
        ok(`${name}: the inverse pass`, g.path === 'inverse', g.path);
        ok(`${name}: no pixel more than ${O.MARGIN} px outside every point coloured`, g.outN > 50 && g.extra === 0, g);
        ok(`${name}: every pixel with a point coloured`, g.inN > 50 && g.miss <= MISS_MAX * g.inN, g);
        if (sc === SQEXP) ok(`${name}: its staged draws engaged (${g.on} on, ${g.off} off)`, g.on > 0 && g.off === 0, { on: g.on, off: g.off });
      }
    }
  }
  // √z then exp: the column, and its must-fails
  await setDpr(COLUMN_DPR);
  await open(SQEXP);
  const cn = `${SQEXP[0]}, Inside, dpr ${COLUMN_DPR}, x ${COLUMN_X}`;
  const col = info[`${cn}: the column`] = await graded(SQEXP, COLUMN_X, 'col');
  ok(`${cn}: no pixel more than ${O.MARGIN} px outside every point coloured (the column on the square root's side)`, col.outN > 50 && col.extra === 0, col);
  const nd = info[`must-fail: ${cn}, the members past a side kept`] = await under({ noDrop: true }, () => graded(SQEXP, COLUMN_X, 'nd'));
  ok(`must-fail: ${cn}, the members past a side kept (noDrop): some outside coloured (${nd.extra})`, nd.extra > 0, nd);
  await setDpr(1);
  await open(SQEXP);
  const fn = `${SQEXP[0]}, Inside, dpr 1, x ${FAR_X[0]}`;
  const nr = info[`must-fail: ${fn}, the reduction left out`] = await under({ noReduce: true }, () => graded(SQEXP, FAR_X[0], 'nr'));
  ok(`must-fail: ${fn}, the reduction left out: some outside coloured (${nr.extra})`, nr.extra > 0, nr);
  const co = info[`must-fail: ${fn}, its root a sector copy only`] = await under({ copyOnly: true }, () => graded(SQEXP, FAR_X[0], 'co'));
  ok(`must-fail: ${fn}, its root admitted only as a sector copy (copyOnly): some outside coloured (${co.extra}), its draws not engaged (${co.on} on)`,
    co.extra > 0 && co.on === 0, co);
} finally { await setDpr(1); }
// ∛z then sin, dpr 1: NEAR_X with the reduction left out, the must-fail and the frame at rest; then with it, each frame against
// the one without (a frame is graded while it is held: the truth is the glide record's place). Both runs end at x 1.002 and
// then at rest
await open(SIN);
const raw = {};
await noReduce(true);
try {
  for (const x of NEAR_X) {
    await hold(x); await grab(`raw${x}`);
    raw[x] = info[`∛z then sin, Inside, x ${x}, the reduction left out`] = await G.grade(`raw${x}`, SIN, true, false, O);
  }
  await hold(1.002); await grab('raw');
  const g = info['must-fail: ∛z then sin, Inside, x 1.002, the reduction left out'] = await G.grade('raw', SIN, true, false, O);
  ok('must-fail: with the reduction left out the far members colour pixels beside them', g.extra > CONTROL_EXTRA * g.outN, g);
  await rest(); await grab('restRaw');
} finally { await noReduce(false); }
for (const x of NEAR_X) {
  await hold(x); await grab(`red${x}`);
  const name = `∛z then sin, Inside, x ${x}`, g = info[name] = await G.grade(`red${x}`, SIN, true, false, Object.assign({ vs: `raw${x}` }, O));
  ok(`${name}: no more pixels outside every point coloured than with the reduction left out`, g.extra <= raw[x].extra, { g, raw: raw[x].extra });
  ok(`${name}: every pixel with a point coloured`, g.inN > 50 && g.miss <= MISS_MAX * g.inN, g);
  ok(`${name}: every pixel apart from the frame without the reduction lies by a boundary or is right`, g.offEdge === 0, g);
}
await hold(1.002); await rest(); await grab('rest');
const c = info['∛z then sin, at rest on plane 1: against the reduction left out'] = await compare('rest', 'restRaw');
ok('at rest on plane 1 the frame is the one without the reduction, to the byte', c && c.max === 0, c);
// the outline at x 1.0005 (rvF): ∛z then sin, Inside with the shapes' lines drawn, at dpr 1 and 3, the stroke of each copy, the
// left half's (the copy about -0.75 - 0.3i) and the right half's: the pixels where the frame with the disc's colour white and
// with it black differ by more than STROKE_D (summed over the channels), more than STROKE_MIN in each half (base ee13bf406 strokes
// 556 and 2433 px on the left at dpr 1 and 3). Control: drawn bare, a half has none
const ink = (color) => ev(`__cmwSet('shapes', ${JSON.stringify([{ id: 's2', kind: 'disc', c: SIN[3].c, r: SIN[3].r, stage: 2, color }])}), 1`);
const halves = async (x) => {
  await ink('#ffffff'); await hold(x); await grab('sw');
  await ink('#000000'); await hold(x); await grab('sk');
  return ev(`(() => {
    const A = window.__heldPx.sw, B = window.__heldPx.sk, c = document.getElementById('canvasL'), W = c.width, n = [0, 0];
    for (let i = 0; i < A.length; i += 4) {
      const d = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]);
      if (d > ${STROKE_D}) n[(i / 4) % W < W / 2 ? 0 : 1]++;
    }
    return n;
  })()`, 600000);
};
try {
  for (const d of DPRS) {
    await setDpr(d);
    await open(SIN);
    await ev("__cmwSteps({ bare: false }); 1");
    const n = info[`∛z then sin, Inside, lines, dpr ${d}, x 1.0005: stroke px left, right`] = await halves(1.0005);
    ok(`∛z then sin, Inside, lines, dpr ${d}, x 1.0005: each copy stroked (left ${n[0]}, right ${n[1]})`, n[0] > STROKE_MIN && n[1] > STROKE_MIN, n);
    if (d === DPRS[0]) {
      await ev("__cmwSteps({ bare: true }); 1");
      const m = info['control: bare (no band), dpr 1, x 1.0005: stroke px left, right'] = await halves(1.0005);
      await ev("__cmwSteps({ bare: false }); 1");
      ok(`control: drawn bare (no band) a half has no stroke (left ${m[0]}, right ${m[1]})`, Math.min(m[0], m[1]) <= STROKE_MIN, m);
    }
  }
} finally { await setDpr(1); }
return { pass: fails.length === 0, fails, info };
