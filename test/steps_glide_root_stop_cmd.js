// A root, then an additive step, Inside regions (#3443): the second glide of √z → exp and ∛z → sin walks, for a bounded
// shape, the second step's member line through the root's power prefix, and the prefix's stop ends it (Inverse.prepare's
// stopPow, InvPatterns.powStopSet and prefixStopLB: a ROOTPOW of real power > 0, #3209). Each chain of CHAINS (its root's
// cut 180°, branch 0), Inside regions, colour from z, the colour alone (bare), paths off, at its srcView s, the thread held
// at each x of its glide: √z then exp with a disc on plane z and a region on the last plane (the right pane's, pulled back:
// each region drawn with the stop, two a frame), the same with the disc alone, ∛z then sin with the disc, and ∛z then sin
// with a region on its last plane (the right pane's, pulled back through sin and ∛: #3312's sector walk takes it):
// - the walk ends at the power stop, not before it (no copy dropped): the frame drawn with the stop is the full walk's
//   (GLR.setPowStop(false)), every pixel within SAME_MAX levels in each channel (held_frames' compare; the two walks sum a
//   pixel's members in another order, up to 4 levels apart). ∛z then sin with the region on plane 2 (#3312, rvC
//   7644667895): sin's period is a multiple of the members' step at these t, so a run of members has one level in the
//   disc and covers the same part of a pixel on the region's edge, composited as as many layers (1 - (1 - a)^N, not a),
//   and the two walks reach different numbers of them: there the pixels more than SAME_MAX levels apart lie in the
//   region's anti-aliased edge band by the analytic truth (TRUTH, BAND), at most EDGE_MAX levels apart and at most
//   EDGE_SHARE of the pane;
// - at each x of the chain's REF_X the frame is the exact picture (held_frames' GI_REF through refOf, its record's key, or
//   every key 0 where it has none: ∛z then sin's, its whole plane's walk refused; sin is one to one on ∛ of the disc, so
//   any key orders a pixel's points alike): at each sampled pixel w the roots of H_u(z) = w in the regions, from plane z's
//   parked frame, at most REF_OVER of at least REF_N pixels away from the colour lines more than 6 levels off in a
//   channel. Inside regions a frame draws no other sheets' copies (control: the record's sheets 1). (Past u 0.5 the right
//   pane's region shows its preimages through exp's other periods too, z = (log w + 2 pi i k)^2, far off plane z's
//   canvas, where GI_REF's seeds find no root: there the full walk's frame is the check. Likewise ∛z then sin with the
//   region on plane 2 at x 1.75, whose covering points lie at |z| ~ 10^4: graded by the analytic truth instead, every STEP
//   px no pixel missed or extra; GI_REF's numbers kept in info.) The walk itself, Everywhere and
//   against the exact picture over every member, is steps_glide_inverse_cmd.js's;
// - controls: both frames are the inverse pass's, the first's pass data built with the power stop (GLR.powStops grows by
//   STOPS, one a region), the second's without it (it does not grow); the regions show (at least INK of the pane is not
//   the paper). Without #3209's ROOTPOW in the power prefix (InvPatterns.powPrefix taking IPOW alone) these controls are
//   red. A stop made earlier (by 3 octaves, or ending every side as soon as it is asked) leaves these frames as they are:
//   along a side of a power prefix's member line the keys only grow (InvPatterns.prefixStopLB: |y|^2 is convex along it),
//   and the walk asks for the stop only once the K-th key is held, so at opacity 1 (K = 1) a side's first covering member
//   is its front and what a stop drops lies behind it. (Behind a front that covers its pixel only partly, at a region's
//   edge, the member a stop drops does show: #3496, a scene with the stop red against the full walk, not here.)
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare, refOf } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const REF_N = 300, REF_OVER = 0.002, INK = 0.01, INK_PAPER = 240, WAIT = 60000, SAME_MAX = 6;
// (∛z then sin with a region on plane 2: EDGE_MAX, EDGE_SHARE for the stop against the full walk; STEP, K_MAX, PAPER for
// the analytic truth. The edge band: a region of a later plane is drawn grown by g, half its band plus half a pixel
// (pullGrow, drawInverse's grow, read from the page: __cmwPullGrow), so its anti-aliased ramp lies at an edge distance e
// in [-(g + 1/2), 1/2] device px of the true edge: BAND, in css px)
const EDGE_MAX = 24, EDGE_SHARE = 1e-4, STEP = 8, K_MAX = 40, PAPER = 245;
// (SLACK: the analytic grid's cut below the band, BAND's lower end - SLACK css px, absorbs the first-order distance's
// overstatement near high curvature, measured at <= 0.18 px; the pixels it leaves ungraded are counted in info)
const SLACK = 0.25;
const S = (type, params = {}) => ({ type, params, on: true });
const ROOT = (n) => S('root', { n, cut: 180, k: 0 });
const SIN_LAST = { id: 's2', kind: 'disc', c: [0.5, 0.3], r: 0.4, stage: 2 };
const DISC = { id: 's1', kind: 'disc', c: [2, 1], r: 1.5 }, LAST = { id: 's2', kind: 'disc', c: [2, 1], r: 1.5, stage: 2 };
// [name, steps, shapes (a disc on plane z; a region on plane 2), srcView s, the glide's places, REF_X, the power stops a
// frame]
const CHAINS = [
  ['√z then exp', [ROOT(2), S('exp')], [DISC, LAST], 60, [1.25, 1.5, 1.75], [1.25, 1.5], 2],
  ['√z then exp, the disc alone', [ROOT(2), S('exp')], [DISC], 60, [1.75], [1.75], 1],
  ['∛z then sin', [ROOT(3), S('sin')], [DISC], 240, [1.25, 1.5, 1.75], [1.25, 1.5, 1.75], 1],
  ['∛z then sin, a region on plane 2', [ROOT(3), S('sin')], [SIN_LAST], 240, [1.25, 1.5, 1.75], [1.25, 1.5, 1.75], 1, true],
];
// (∛z then sin with SIN_LAST, the kept frame tag against the exact truth: the glide's map w = sin(t q) / t on q = ∛z,
// |arg q| < pi / 3, its points q = (a + 2 pi k) / t and (pi - a + 2 pi k) / t, a = arcsin(t w), |k| <= K_MAX; a point's
// edge distance, in px, the least of its distance from the sector's sides and its level in the disc sin q, through the
// pixel's footprint |dw/dq| = |cos t q|, in css px. list null: every STEP px, a pixel counts when its edge distance is
// outside the edge band [lo, hi] (in past hi, out below lo - SLACK), { N, inN, outN, miss, extra, ex, slack: the pixels in
// [lo - SLACK, lo) the frame covers, and their largest |e| }; else for each [px, py] of list its edge distance e)
const TRUTH = (tag, band, list = null) => ev(`(() => {
  const C = (re, im) => ({ re, im }), ab = (z) => Math.hypot(z.re, z.im), add = (a, b) => C(a.re + b.re, a.im + b.im);
  const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
  const sqrt = (z) => {
    const m = ab(z), r = Math.sqrt((m + z.re) / 2), i = Math.sqrt(Math.max(0, (m - z.re) / 2));
    return C(r, z.im < 0 ? -i : i);
  };
  const log = (z) => C(Math.log(ab(z)), Math.atan2(z.im, z.re));
  const asin = (z) => {
    const l = log(add(mul(C(0, 1), z), sqrt(C(1 - z.re * z.re + z.im * z.im, -2 * z.re * z.im))));
    return C(l.im, -l.re);
  };
  const sin = (z) => C(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im));
  const cos = (z) => C(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
  const D = ${JSON.stringify({ c: SIN_LAST.c, r: SIN_LAST.r })}, rec = __cmwSteps().glide, v = rec.view, t = rec.u;
  const c = document.getElementById('canvasL'), W = c.width, dpr = W / rec.w, d = window.__heldPx[${JSON.stringify(tag)}];
  const wOf = (px, py) => C(v.cx + (px - rec.w / 2) / v.s, v.cy - (py - rec.h / 2) / v.s);
  // (the largest edge distance over the points of w, in px: > 0 in the region)
  const edge = (w) => {
    const a = asin(C(t * w.re, t * w.im));
    let best = -Infinity;
    for (let k = -${K_MAX}; k <= ${K_MAX}; k++) for (const b of [a, C(Math.PI - a.re, -a.im)]) {
      const q = C((b.re + 2 * Math.PI * k) / t, b.im / t), dw = ab(cos(C(t * q.re, t * q.im))), f = sin(q);
      const m = Math.PI / 3 - Math.abs(Math.atan2(q.im, q.re));
      const sd = ab(q) * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, m)));
      const rd = (D.r - Math.hypot(f.re - D.c[0], f.im - D.c[1])) / Math.max(1e-300, ab(cos(q)));
      best = Math.max(best, Math.min(sd, rd) * dw * v.s);
    }
    return best;
  };
  const list = ${JSON.stringify(list)};
  if (list) return list.map(([px, py]) => +edge(wOf(px, py)).toFixed(2));
  const paper = (px, py) => {
    const i = 4 * (Math.round(py * dpr) * W + Math.round(px * dpr));
    return d[i] > ${PAPER} && d[i + 1] > ${PAPER} && d[i + 2] > ${PAPER};
  };
  let N = 0, inN = 0, outN = 0, miss = 0, extra = 0, sn = 0, se = 0; const ex = [];
  for (let py = 4; py < rec.h - 4; py += ${STEP}) for (let px = 4; px < rec.w - 4; px += ${STEP}) {
    const e = edge(wOf(px, py));
    N++;
    const keep = () => {
      const i = 4 * (Math.round(py * dpr) * W + Math.round(px * dpr));
      if (ex.length < 6) ex.push([px, py, +e.toFixed(2), d[i], d[i + 1], d[i + 2]]);
    };
    if (e > ${band[1]}) { inN++; if (paper(px, py)) { miss++; keep(); } }
    else if (e < ${band[0] - SLACK}) { outN++; if (!paper(px, py)) { extra++; keep(); } }
    else if (e < ${band[0]} && !paper(px, py)) { sn++; se = Math.max(se, -e); }
  }
  return { N, inN, outN, miss, extra, ex, slack: { n: sn, e: +se.toFixed(2) } };
})()`, 600000);
// (the edge band [-(g + 1/2) / dpr, 1/2 / dpr] in css px: g SIN_LAST's grow and the ramp's half pixel, both device px at the
// left pane's dpr, pullGrow)
const BAND = () => ev(`(() => {
  const c = document.getElementById('canvasL'), dpr = c.width / c.getBoundingClientRect().width, g = __cmwPullGrow('s2');
  return [-(g + 0.5) / dpr, 0.5 / dpr];
})()`);
// (the pixels of kept frames a and b more than SAME_MAX levels apart in a channel, [px, py, levels], CSS px)
const APART = (a, b) => ev(`(() => {
  const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}];
  const c = document.getElementById('canvasL');
  const W = c.width, dpr = W / c.getBoundingClientRect().width, out = [];
  for (let i = 0; i < A.length; i += 4) {
    const dl = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
    if (dl > ${SAME_MAX}) out.push([((i / 4) % W) / dpr, Math.floor(i / 4 / W) / dpr, dl]);
  }
  return { out: out.slice(0, 200), n: out.length, px: A.length / 4 };
})()`);
// (the glide's record, and the share of a kept frame that is not the paper)
const REC = `(g => g && { b: g.b, u: g.u, path: g.path, reason: g.reason || null, sheets: g.sheets,
  key: !!g.key })(__cmwSteps().glide)`;
const INK_OF = (tag) => `(() => {
  const d = window.__heldPx[${JSON.stringify(tag)}], P = ${INK_PAPER};
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (!(d[i] > P && d[i + 1] > P && d[i + 2] > P)) n++;
  return +(n / (d.length / 4)).toFixed(4);
})()`;
const at = (x, glide) => `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${glide ? '!!__cmwSteps().glide && ' : ''}${DRAWN}`;
await view(1200, 800, false, false);
for (const [name, steps, shapes, sv, xs, REF_X, STOPS, sinLast] of CHAINS) {
  await openSteps(PORT, steps, { shapes, srcView: { cx: 0, cy: 0, s: sv } });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'in', T: 0, bare: true }); 1`);
  // (plane z's parked frame, the exact picture's colours)
  await ev('__cmwSteps({ park: 0 }); 1');
  ok(`${name}: parked on plane z and drawn`, (await settled({ max: WAIT, until: `__cmwSteps().x === 0 && ${DRAWN}` })).ok, null);
  ok(`${name}: plane z's parked frame is still`, await grab(name + ' P0'), null);
  for (const x of xs) {
    const here = `${name} at x ${x}`, r = info[here] = {};
    const ref = REF_X.includes(x);
    for (const [way, on] of [['stop', true], ['full', false]]) {
      await ev(`GLR.setPowStop(${on}); 1`);
      // (drawn again: a nudge of the thread and back)
      await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`);
      ok(`${here}, ${way}: held at x ${x + 1e-4} and drawn`, (await settled({ max: WAIT, until: at(x + 1e-4, true) })).ok, way);
      const n0 = await ev('GLR.powStops');
      await ev(`__cmwSteps({ x: ${x} }); 1`);
      ok(`${here}, ${way}: held at x ${x} and drawn`, (await settled({ max: WAIT, until: at(x, false) })).ok, way);
      ok(`${here}, ${way}: the frame is still`, await grab(here + way), way);
      r[way] = { g: await ev(REC), stops: (await ev('GLR.powStops')) - n0 };
      if (way === 'stop') r.ink = await ev(INK_OF(here + way));
      if (way === 'stop' && ref) r.ref = (await refOf(name + ' P0', here + way, 6, 8, 60000, here + way, true)).ref;
    }
    await ev('GLR.setPowStop(true); 1');
    r.cmp = await compare(here + 'stop', here + 'full');
    const same = !!r.cmp && r.cmp.max <= SAME_MAX, exact = (q) => !!q && q.n >= REF_N && q.over <= REF_OVER;
    const tol = `> 6 levels off on at most ${REF_OVER * 100} % of at least ${REF_N} pixels`;
    const ends = `${here}: the walk ends at the power stop: the frame is the full walk's (at most ${SAME_MAX} levels apart`;
    if (!sinLast) ok(`${ends})`, same, r);
    else {
      // (∛z then sin with a region on plane 2: a run of members of the same level in the disc (sin's period a multiple of
      // the members' step at these t), each covering the same part of a pixel on the region's edge, composite as as many
      // layers, and the two walks reach different numbers of them; off the edge the frame is the full walk's)
      const ap = r.apart = await APART(here + 'stop', here + 'full'), band = r.band = await BAND();
      const e = ap.n ? await TRUTH(here + 'stop', band, ap.out.map((q) => q.slice(0, 2))) : [];
      const off = e.filter((q) => !(q >= band[0] && q <= band[1])).length;
      const range = e.length ? [Math.min(...e), Math.max(...e)] : null;
      r.edge = { n: ap.n, max: Math.max(0, ...ap.out.map((q) => q[2])), off, e: range };
      const bound = ap.n <= EDGE_SHARE * ap.px && ap.n <= ap.out.length && r.edge.max <= EDGE_MAX && r.edge.off === 0;
      ok(`${ends}, but in the region's anti-aliased edge band up to ${EDGE_MAX} levels on at most ${EDGE_SHARE * 100} % `
        + 'of the pane)', bound, r);
    }
    // (x 1.75 of ∛z then sin with a region on plane 2: the frame's covering points are far, |z| ~ 10^4, off plane z's
    // parked canvas, where GI_REF's seeds find no root (as for √z then exp past u 0.5): graded by the analytic truth)
    if (ref && sinLast && x === 1.75) {
      const g = r.truth = await TRUTH(here + 'stop', await BAND());
      const none = g.inN > 100 && g.miss === 0 && g.extra === 0;
      ok(`${here}: the frame is the exact picture by the analytic truth (no pixel missed or extra)`, none, r);
    } else if (ref) ok(`${here}: the frame is the exact picture (${tol})`, exact(r.ref), r);
    ok(`${here}: control: one sheet a frame (Inside regions, no copies)`, r.stop.g && r.stop.g.sheets === 1, r);
    const inv = ['stop', 'full'].every((w) => r[w].g && r[w].g.b === 2 && r[w].g.path === 'inverse');
    const stops = inv && r.stop.stops === STOPS && r.full.stops === 0;
    ok(`${here}: control: the frames are the inverse pass's, the first with ${STOPS} power stops, the second without`, stops, r);
    ok(`${here}: control: the regions show (at least ${INK * 100} % of the pane is not the paper)`, r.ink >= INK, r);
  }
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error')
  && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
