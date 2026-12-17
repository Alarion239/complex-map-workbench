// A zoom glide's far members (#3745). sin's glide is the zoom w = sin(t q) / t (exp's, w = (e^(t q) - 1) / t + t), planned
// as an affine op of scale t, the family op and an affine op of scale 1 / t, so the walk's members q = (a + 2 pi k) / t lie
// about |k| 2 pi / t from 0: 10^5 to 10^6 for the k a disc's range keeps at t 1/500. At t = 1 / N each member's f(q) is a
// member's at k 0 (f's period divides 2 pi k / t), so the frame is those members' own picture; a float32 q is off by its
// ulp, which is that large, and its f(q) slides along the member's curve, into the disc for pixels beside it: a stepped
// fringe of the region's colour around each member (the staged pass's fill), and at a generic t the far members it brings
// into view have stepped edges. The staged program reduces a member of sin's or cos's family modulo the period
// (02-glsl-inverse-staged.js's ixStRy; GLR.stSkipTest's noReduce leaves that out); exp's far members lie by the imaginary
// axis, outside the cube root's sector, and are reduced by none.
// The scenes, z^(1/n) (branch k 0) then sin or exp, a disc on plane 2, Inside regions, colour from z, the colour alone
// (bare), paths off, srcView s 240, the thread held at each x (t = x - 1) of FAR_X (1 / t a whole number, as the glide
// leaves rest) at each device pixel ratio of DPRS, and for ∛z then sin of NEAR_X (where the members lie nearer 0; at
// x 1.03 a generic t brings far members into view, whole ellipses beside the near ones), graded by glide_points.js's
// exact points (|k| <= K_MAX, every STEP CSS px, decided by more than MARGIN CSS px):
// - FAR_X: no pixel more than MARGIN px outside every point is coloured (extra 0), and the pixels with one are (miss: at
//   most MISS_MAX). Red before the fix: ∛z then sin at every x and both ratios;
// - NEAR_X (∛z then sin, dpr 1): no more pixels outside every point coloured than with the reduction left out, none
//   missed beyond MISS_MAX, and every sample pixel that differs from that frame lies within MARGIN px of a boundary;
// - the must-fail: with the reduction left out, ∛z then sin at x 1.002 colours more than CONTROL_EXTRA of the pixels
//   outside, so the rows above see the fringe;
// - at rest on plane 1 (x 1, no zoom: no member reduced), ∛z then sin's frame is the one with the reduction left out, to
//   the byte (read after the must-fail's frames: the frame on arriving at x 1 from a glide's far place is not yet the one
//   held there a few seconds on, with the reduction or without).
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
const MISS_MAX = 0.005, CONTROL_EXTRA = 0.01, WAIT = 120000;
const S = (type, params = {}) => ({ type, params, on: true });
// [name, n, f, the disc on plane 2]
const SIN = ['∛z then sin', 3, 'sin', { c: [0.5, 0.3], r: 0.4 }];
const SCENES = [SIN, ['∛z then exp', 3, 'exp', { c: [1, 0.5], r: 0.4 }], ['√z then exp', 2, 'exp', { c: [1, 0.5], r: 0.4 }]];
const setDpr = (d) => send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: d, mobile: false });
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`); await settled({ max: WAIT, until: DRAWN });
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
};
const open = async (sc) => {
  const [, n, f, disc] = sc, shapes = [{ id: 's2', kind: 'disc', c: disc.c, r: disc.r, stage: 2 }];
  await openSteps(PORT, [S('root', { n, cut: 180, k: 0 }), S(f)], { shapes, srcView: { cx: 0, cy: 0, s: 240 } });
  await ev("__cmwSet('paths', false), __cmwSteps({ scope: 'in', bare: true }); 1");
};
const noReduce = (on) => ev(`GLR.stSkipTest(${on ? '{ noReduce: true }' : 'null'}), 1`);
await view(1200, 800, false, false);
try {
  for (const d of DPRS) {
    await setDpr(d);
    for (const sc of SCENES) {
      await open(sc);
      for (const x of FAR_X) {
        await hold(x); await grab('far');
        const name = `${sc[0]}, Inside, dpr ${d}, x ${x}`, g = info[name] = await G.grade('far', sc, true, false, O);
        ok(`${name}: the inverse pass`, g.path === 'inverse', g.path);
        ok(`${name}: no pixel more than ${O.MARGIN} px outside every point coloured`, g.outN > 50 && g.extra === 0, g);
        ok(`${name}: every pixel with a point coloured`, g.inN > 50 && g.miss <= MISS_MAX * g.inN, g);
      }
    }
  }
} finally { await setDpr(1); }
// ∛z then sin, dpr 1: NEAR_X against the frames with the reduction left out, the must-fail, and the frame at rest
await open(SIN);
for (const x of NEAR_X) { await hold(x); await grab(`red${x}`); }
await noReduce(true);
try {
  for (const x of NEAR_X) { await hold(x); await grab(`raw${x}`); }
  await hold(1.002); await grab('raw');
  const g = info['must-fail: ∛z then sin, Inside, x 1.002, the reduction left out'] = await G.grade('raw', SIN, true, false, O);
  ok('must-fail: with the reduction left out the far members colour pixels beside them', g.extra > CONTROL_EXTRA * g.outN, g);
  await hold(1); await hold(1); await grab('restRaw');
} finally { await noReduce(false); }
for (const x of NEAR_X) {
  const raw = info[`∛z then sin, Inside, x ${x}, the reduction left out`] = await G.grade(`raw${x}`, SIN, true, false, O);
  const name = `∛z then sin, Inside, x ${x}`, g = info[name] = await G.grade(`red${x}`, SIN, true, false, Object.assign({ vs: `raw${x}` }, O));
  ok(`${name}: no more pixels outside every point coloured than with the reduction left out`, g.extra <= raw.extra, { g, raw: raw.extra });
  ok(`${name}: every pixel with a point coloured`, g.inN > 50 && g.miss <= MISS_MAX * g.inN, g);
  ok(`${name}: every pixel apart from the frame without the reduction lies by a boundary`, g.offEdge === 0, g);
}
await hold(1); await grab('rest');
const c = info['∛z then sin, at rest on plane 1: against the reduction left out'] = await compare('rest', 'restRaw');
ok('at rest on plane 1 the frame is the one without the reduction, to the byte', c && c.max === 0, c);
return { pass: fails.length === 0, fails, info };
