// A zoom glide's band against the float64 members (#3745): where the staged pass reduces the members modulo f's period
// (02-glsl-inverse-staged.js's ixStRy and ixStRed), the shape's line drawn at the members' boundary, as band_truth.js grades
// it: (i) its centre within a footprint (TOL device px) plus the float32 floor at the member of the float64 boundary, none
// missed; (ii) its end at a sector side within 1 px of the float64 side: no gap in the sector, none past the side; (iii) the
// region is the union of its members (#3733), so a member's curve deeper than the band's reach inside another is drawn
// without a band: band_truth.js's classes, (i) and (ii) at the expected curves, no band at an interior one. A curve
// pixel where one member's band ends (a member on the curve within 1 px of its side) is graded apart, as a band's end:
// band there too, none a notch (endGap). Every row is a bar at 0 on every renderer, the truth and its allowances the
// inputs' and not the renderer's, and the must-fails fail on every renderer.
// The scenes: z^(1/n) (branch copy, cut degrees) then sin or exp, a disc on plane 2, Inside, the shapes' lines, paths off,
// the cuts' curves not drawn (__cmwCutsHidden: the cut's stroke lies over the band along a side, where both frames would
// read the cut's colour),
// srcView s 240, the thread held at each x (t = x - 1), dpr 1, graded with band_truth.js's o (WIN, TOL, D_ON, STEP, K_MAX):
// - ∛z then sin at FAR_X (1 / t a whole number, as the glide leaves rest; its far members some 10^5 from 0) and at ODD_X
//   (generic far t, round(1 / t) odd: 1667, 1429, 1111, 909 and 769): (i) and (ii);
// - the same at NEAR_X, with the reduction and without it (GLR.stSkipTest's noReduce): each frame (i) and (ii), at the
//   same tolerance;
// - BENT, the disc over sin's critical value 1 at x 1.9, where the members bend: (iii) with a member
//   bending more than 2 R deep under a crossing rim (band_truth.js's bendDeep);
// - SIDES, the roots, cuts and copies whose sides cut the members' boundary, at their x: (i) and (ii), and the pixels on
//   it within 1 px of a side, ends, at least ENDS_MIN over the scene's frames (the side met);
// - √z (cut 180) then exp at FAR_X, dpr 1 and SQEXP_DPR: (i) and (ii), its square root's own branch walked with no
//   sector copy, as Inside regions draws the principal sheet (#3816): its members reduced, and those past a side
//   dropped;
// - the must-fails: the unreduced frame at each FAR_X misplaces or misses some of the band ((i)); the reduced point's base
//   constant without round(q)'s parity (noParity) at each PARITY_X misses more than the reduced frame there ((i); at FAR_X
//   round(q) is even and the term 0);
//   and with every copy as one of all (GLR.setSecAll(true), the band drawn on past the side) the z^(1/5) scene draws some
//   past the side ((ii)).
// The frames compared against st.secAll true (steps_glide_sector_band_cmd.js) are a float32 picture of the members
// unreduced, not the truth; these rows grade the band against the truth instead.
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const BT = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'band_truth.js'), 'utf8'));
const O = { WIN: 6, TOL: 1, D_ON: 12, STEP: 8, K_MAX: 40 };
const FAR_X = [1.0005, 1.002, 1.01], ODD_X = [1.0006, 1.0007, 1.0009, 1.0011, 1.0013], PARITY_X = [1.0006, 1.0007];
const NEAR_X = [1.03, 1.05, 1.5], CURVES_MIN = 20, ENDS_MIN = 1, WAIT = 120000;
const S = (type, params = {}) => ({ type, params, on: true });
// [name, n, f, the disc on plane 2, the places, cut, copy]
const SIN = ['∛z then sin', 3, 'sin', { c: [0.5, 0.3], r: 0.4 }, FAR_X, 180, 0];
// (the disc over sin's critical value 1, its radius |cos(2 pi / t) - 1.2| at x 1.9: the next member's rim, sin(pi / 2 +
// 2 pi / t), crosses the pixels where a member bends about its critical point)
const BENT = ['∛z then sin, the disc at the critical value', 3, 'sin', { c: [1.2, 0], r: 0.43 }, [1.9], 180, 0];
// (√z then exp: the square root's own branch walked with no sector copy, as Inside regions draws the principal sheet,
// #3816; at dpr 1 and SQEXP_DPR)
const SQEXP = ['√z then exp', 2, 'exp', { c: [1, 0.5], r: 0.4 }, FAR_X, 180, 0], SQEXP_DPR = 2;
const SIDES = [
  ['√z cut 170 then exp', 2, 'exp', { c: [1, 0.5], r: 0.4 }, [1.002, 1.01, 1.05], 170, 0],
  ['∛z cut -170, copy 1, then sin', 3, 'sin', { c: [0.5, 0.3], r: 0.4 }, [1.05, 1.5], -170, 1],
  ['z^(1/5) cut 90, copy 2, then exp', 5, 'exp', { c: [1, 0.5], r: 0.4 }, [1.05, 1.5], 90, 2],
];
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`); await settled({ max: WAIT, until: DRAWN });
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
};
const open = async (sc) => {
  await openSteps(PORT, [S('root', { n: sc[1], cut: sc[5], k: sc[6] }), S(sc[2])], { shapes: [{ id: 's2', kind: 'disc', c: sc[3].c, r: sc[3].r, stage: 2 }], srcView: { cx: 0, cy: 0, s: 240 } });
  await ev("__cmwSet('paths', false), __cmwSteps({ scope: 'in', bare: false }), __cmwCutsHidden(true); 1");
};
const ink = (sc, color) => ev(`__cmwSet('shapes', ${JSON.stringify([{ id: 's2', kind: 'disc', c: sc[3].c, r: sc[3].r, stage: 2, color }])}), 1`);
// (the frame at x with the disc's colour white and black, graded)
const band = async (sc, x) => {
  await ink(sc, '#ffffff'); await hold(x); await grab('bw');
  await ink(sc, '#000000'); await hold(x); await grab('bk');
  return BT.grade('bw', 'bk', sc, Object.assign({ cut: sc[5], copy: sc[6] }, O));
};
// (with GLR.stSkipTest's switches o, or GLR.setSecAll(true) for all)
const under = async (o, all, f) => {
  await ev(`GLR.stSkipTest(${JSON.stringify(o)}), ${all ? 'GLR.setSecAll(true)' : '0'}, 1`);
  try { return await f(); } finally { await ev('GLR.stSkipTest(null), GLR.setSecAll(null), 1'); }
};
const rows = (name, g) => {
  ok(`${name}: the inverse pass`, g.path === 'inverse', g.path);
  ok(`${name}: (i) at least ${CURVES_MIN} curves graded (${g.curves})`, g.curves >= CURVES_MIN, g.curves);
  ok(`${name}: (iii) the band's reach read (${g.reach} device px), no band on a curve deeper than it inside another member `
    + `(${g.inBand} of ${g.onIn} px)`, g.reach > 0 && g.inBand === 0, { at: g.at.inBand, onIn: g.onIn, dontCare: g.dontCare });
  ok(`${name}: (i) the band's centre at every curve within its allowance (${g.off} off, ${g.miss} missed; largest ${g.err} of the allowance)`, g.off + g.miss === 0, { at: { off: g.at.off, miss: g.at.miss }, g });
  ok(`${name}: (ii) none past a side (${g.past} past), on a curve somewhere (${g.on} on)`, g.on > 0 && g.past === 0, g);
  ok(`${name}: (ii) no gap on a curve in the sector (${g.gap} gaps)`, g.gap === 0, { at: g.at.gap, g });
  ok(`${name}: a band's end at a side, no notch (${g.endGap} of ${g.onEnd} ends)`, g.endGap === 0, { at: g.at.endGap, g });
};
await view(1200, 800, false, false);
await open(SIN);
for (const x of FAR_X.concat(ODD_X)) {
  const name = `${SIN[0]}, x ${x}`;
  rows(name, info[name] = await band(SIN, x));
  if (!FAR_X.includes(x)) continue;
  const u = info[`must-fail: ${name}, the reduction left out`] = await under({ noReduce: true }, false, () => band(SIN, x));
  ok(`must-fail: ${name}, the reduction left out: (i) some of the band off or missed (${u.off}, ${u.miss})`, u.off + u.miss > 0, u);
}
for (const x of NEAR_X) {
  const name = `${SIN[0]}, x ${x}`;
  rows(name, info[name] = await band(SIN, x));
  rows(`${name}, the reduction left out`, info[`${name}, the reduction left out`] = await under({ noReduce: true }, false, () => band(SIN, x)));
}
for (const x of PARITY_X) {
  const name = `must-fail: ${SIN[0]}, x ${x}, the base constant without round(q)'s parity`;
  const p = info[name] = await under({ noParity: true }, false, () => band(SIN, x));
  const red = info[`${SIN[0]}, x ${x}`];
  ok(`${name}: (i) more of the band missed or off (${p.miss}, ${p.off}) than the reduced frame (${red.miss}, ${red.off})`, p.off + p.miss > red.off + red.miss, p);
}
for (const sc of SIDES) {
  await open(sc);
  let ends = 0;
  for (const x of sc[4]) {
    const name = `${sc[0]}, x ${x}`, g = info[name] = await band(sc, x);
    rows(name, g);
    ends += g.ends;
  }
  ok(`${sc[0]}: the band meets a side (${ends} px on a curve within 1 px of one)`, ends >= ENDS_MIN, ends);
}
// ((iii) at a real bend: the disc over sin's critical value 1, where each member's two branches meet and its chain
// bends over a pixel's footprint; a member bending there, more than 2 R deep under another member's crossing rim, takes
// no band. A truth row: a rule that counted the bending member deep, depth unknown, would draw none there either)
await open(BENT);
for (const x of BENT[4]) {
  const name = `${BENT[0]}, x ${x}`, g = info[name] = await band(BENT, x);
  ok(`${name}: (iii) a member bending past IX_BEND (its second difference over the footprint) more than 2 R deep under `
    + `a crossing rim at ${g.bendDeep} px (largest ${g.bendMax}), no band on an interior curve (${g.inBand} of ${g.onIn} px)`,
  g.reach > 0 && g.bendDeep > 0 && g.inBand === 0, { at: g.at.inBand, bendDeep: g.bendDeep, bendMax: g.bendMax, onIn: g.onIn });
}
for (const d of [1, SQEXP_DPR]) {
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: d, mobile: false });
  try {
    await open(SQEXP);
    for (const x of FAR_X) {
      const name = `${SQEXP[0]}${d === 1 ? '' : `, dpr ${d}`}, x ${x}`;
      rows(name, info[name] = await band(SQEXP, x));
    }
  } finally { await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false }); }
}
{
  const sc = SIDES[2], x = sc[4][0], name = `must-fail: ${sc[0]}, x ${x}, every copy as one of all`;
  await open(sc);
  const a = info[name] = await under(null, true, () => band(sc, x));
  ok(`${name}: (ii) some of the band past the side (${a.past})`, a.past > 0, a);
}
return { pass: fails.length === 0, fails, info };
