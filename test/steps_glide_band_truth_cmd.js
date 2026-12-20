// A zoom glide's band against the float64 members (#3745): where the staged pass reduces the members modulo f's period
// (02-glsl-inverse-staged.js's ixStRy and ixStRed), the shape's line drawn at the members' boundary, as band_truth.js grades
// it: (i) its centre within a footprint (TOL device px) plus the float32 floor at the member of the float64 boundary, none
// missed; (ii) its end at a sector side within 1 px of the float64 side: no gap in the sector, none past the side; (iii) the
// region is the union of its members (#3733), so a member's curve deeper than the band's reach inside another is drawn
// without a band: band_truth.js's classes, (i) and (ii) at the expected curves, no band at an interior one. A curve
// pixel where one member's band ends (a member on the curve within 1 px of its side) is not a gap of (ii): there a member
// of the same curve deep in the sector (at t = 1 / N every k's curve is one) is not drawn either, at base as here, a notch
// of 1 or 2 px (#3853), its places (endGap) a ratchet. At a generic far t, thin spots of the band near Im y = 0 (#3854)
// are a ratchet at their places (gaps, curves missed or off). A ratchet (RATCHET, by frame and kind): each place the frame
// has is one listed, or within 1 px of one; the list may only shrink. A kind with places listed is judged only where the
// page draws with llvmpipe, where they were measured (GLR.gl's renderer; one it cannot read counts as llvmpipe); elsewhere
// it makes no check (noCheck) and its places and counts are recorded (info.places), to seed that renderer's own list. A
// kind with none listed is a bar at 0 on every renderer, as are the must-fails.
// The scenes: z^(1/n) (branch copy, cut degrees) then sin or exp, a disc on plane 2, Inside, the shapes' lines, paths off,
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
const fails = [], info = { places: {} }, noCheck = [];
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const BT = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'band_truth.js'), 'utf8'));
const O = { WIN: 6, TOL: 1, D_ON: 12, STEP: 8, K_MAX: 40 };
const FAR_X = [1.0005, 1.002, 1.01], ODD_X = [1.0006, 1.0007, 1.0009, 1.0011, 1.0013], PARITY_X = [1.0006, 1.0007];
const NEAR_X = [1.03, 1.05, 1.5], CURVES_MIN = 20, ENDS_MIN = 1, WAIT = 120000;
// (the ratchets' places by frame, measured at this branch's head (lavapipe): 'x,y' device px, ';' between them; endGap
// #3853's, off, miss and gap #3854's; a frame not listed, and a kind not listed, has none)
const RATCHET = {
  "∛z then sin, x 1.0005": { endGap: "521,141;450,263;451,263" },
  "∛z then sin, x 1.002": { endGap: "521,141;450,263;451,263" },
  "∛z then sin, x 1.01": { endGap: "521,141;450,263;451,263" },
  "∛z then sin, x 1.0006": { endGap: "521,141;450,263;451,263" },
  "∛z then sin, x 1.0007": { miss: "440,337", gap: "510,160;436,288;440,337;436,287", endGap: "521,141;450,263;451,263" },
  "∛z then sin, x 1.0009": { gap: "434,328;481,408;516,149;439,283", endGap: "521,141;450,263;451,263" },
  "∛z then sin, x 1.0011": { miss: "432,323", gap: "519,144;439,336;522,480;432,323;432,324;440,282;456,254;457,252;439,282", endGap: "521,141;450,263;451,263" },
  "∛z then sin, x 1.0013": { miss: "457,368;481,408", gap: "425,312;457,368;481,408;494,432;499,440;517,472;518,472;424,311;432,325;440,337;480,407;496,435;496,436", endGap: "521,141;450,263;451,263" },
  "∛z then sin, x 1.03": { endGap: "521,141;450,263;451,263" },
  "∛z then sin, x 1.03, the reduction left out": { endGap: "521,141;450,263;451,263" },
  "∛z then sin, x 1.05": { endGap: "521,141;450,263;451,263" },
  "∛z then sin, x 1.05, the reduction left out": { endGap: "521,141;450,263;451,263" },
  "∛z then sin, x 1.5": { endGap: "451,263" },
  "∛z then sin, x 1.5, the reduction left out": { endGap: "451,263" },
  "√z cut 170 then exp, x 1.002": { endGap: "426,286" },
  "√z then exp, dpr 2, x 1.0005": { gap: "849,572" },
  "√z cut 170 then exp, x 1.01": { endGap: "428,286" },
  "√z cut 170 then exp, x 1.05": { endGap: "449,110;437,286;438,286" },
  "∛z cut -170, copy 1, then sin, x 1.05": { endGap: "506,146;505,147;449,259" },
  "∛z cut -170, copy 1, then sin, x 1.5": { endGap: "509,146;510,146" },
};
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
  await ev("__cmwSet('paths', false), __cmwSteps({ scope: 'in', bare: false }); 1");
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
// (the places of kind k the frame has that its ratchet does not list, none within 1 px)
const outside = (name, k, g) => {
  const list = ((RATCHET[name] || {})[k] || '').split(';').filter(Boolean).map((p) => p.split(',').map(Number));
  return g.at[k].filter(([x, y]) => !list.some(([u, v]) => Math.abs(u - x) <= 1 && Math.abs(v - y) <= 1));
};
// (in the page: the renderer GLR.gl draws with, '' when it cannot be read)
const RENDERER = `(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info');
  return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()`;
// (frame name's kinds ks against its ratchet: the places outside it, or null where a kind with places listed is not judged
// here, the row then in noCheck and the frame's places in info.places)
const judge = (name, ks, g, what) => {
  const r = RATCHET[name] || {}, listed = ks.filter((k) => r[k]);
  if (listed.length && !(!info.renderer || /llvmpipe/.test(info.renderer))) {
    noCheck.push(`${name}: ${what}: place list measured on llvmpipe; renderer ${info.renderer}`);
    info.places[name] = Object.assign(info.places[name] || {}, Object.fromEntries(ks.map((k) => [k, g.at[k].map((p) => p.join(',')).join(';')])));
    return null;
  }
  return ks.flatMap((k) => outside(name, k, g));
};
const rows = (name, g) => {
  const r = RATCHET[name] || {}, n = (k) => (r[k] || '').split(';').filter(Boolean).length;
  const oi = judge(name, ['off', 'miss'], g, '(i)'), og = judge(name, ['gap'], g, '(ii)'), oe = judge(name, ['endGap'], g, 'the notch');
  ok(`${name}: the inverse pass`, g.path === 'inverse', g.path);
  ok(`${name}: (i) at least ${CURVES_MIN} curves graded (${g.curves})`, g.curves >= CURVES_MIN, g.curves);
  ok(`${name}: (iii) the band's reach read (${g.reach} device px), no band on a curve deeper than it inside another member `
    + `(${g.inBand} of ${g.onIn} px)`, g.reach > 0 && g.inBand === 0, { at: g.at.inBand, onIn: g.onIn, dontCare: g.dontCare });
  if (oi) ok(`${name}: (i) the band's centre at every curve within its allowance, but at the ratchet's places (#3854: ${n('off')} off, ${n('miss')} missed) (${g.off} off, ${g.miss} missed; largest ${g.err} of the allowance)`, oi.length === 0, { oi, g });
  ok(`${name}: (ii) none past a side (${g.past} past), on a curve somewhere (${g.on} on)`, g.on > 0 && g.past === 0, g);
  if (og) ok(`${name}: (ii) no gap on a curve in the sector, but at the ratchet's places (#3854: ${n('gap')}; ${g.gap} gaps)`, og.length === 0, { og, g });
  if (oe) ok(`${name}: a band's end at a side, its notch at the ratchet's places only (#3853: ${n('endGap')}; ${g.endGap} here)`, oe.length === 0, { oe, at: g.at.endGap });
};
await view(1200, 800, false, false);
await open(SIN);
info.renderer = String(await ev(RENDERER));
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
return { pass: fails.length === 0, fails, noCheck, info };
