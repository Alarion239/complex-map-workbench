// A draw's member range of a root's sector family for a copy drawn alone (Inverse.secRange, #3514; GLR.drawInverse's
// uIxKOp and uIxK; Inverse.enumerate's kRange), on the glides of steps_glide_sector_alone's scenes and a few more roots
// into exp and sin, each copy drawn alone (secAll false) at a region's opacity 0.85, its frame's pane 848 x 720 px at
// s 240 about 0 (also 4 and 1/4 times that scale), at u = 0.1, 0.25, 0.5, 0.75 and 0.9:
// (a) the range holds every member with a share: over a grid of the pane, its corners and the pixels on a sector's
//     ramp (a member's share strictly between 0 and 1), truth mode's walk (a window of members either side, no range,
//     budget or stop) finds no covering member outside it;
// (b) the walk with the range is the walk without it: at those pixels and at every pixel of the grid whose walk without
//     it spends its whole budget (selected: each scene with a range has some), the same covering leaves (path and
//     coverage), the same compositing buffer, tail and transmittance, and the same end of the outermost family's walk:
//     each side's run of covering members (cU, cD) and the tail rule's stop (tl);
// (c) where a copy's cone holds the member line's direction either way (its members with a share are unbounded: their
//     walk ends at the stop), no range: every copy of ∛z then sin and √z then sin, ∛z then exp's copies 1 and 2; and
//     none for a family without its box (tan), a pixel centre on the family's asymptotic value (exp's) or critical value
//     (sin's), a region that is not the whole plane (a disc's complement, a half-plane: no sector plan), and the ranges
//     ∛z then exp's copy 0 has at every u; and none where exp's slices of |v - point| do not reach the pane's
//     farthest v within 64 doublings;
// (d) the members it saves: the walks of the grid's pixels, with the range against without it, for the copy that has one.
// (a) and (b) are also checked at every pixel of a block about exp's asymptotic value v = -1, a fraction of a pixel off
// a pixel centre.
// Run: node test/t_member_range.js   (exit code 1 on any failure)
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
global.Region = require('../src/region.js');
const Inverse = require('../src/inverse.js');
const { InvPatterns } = require('../src/invpatterns.js');
const { C } = CX;
let bad = 0, n = 0;
const check = (name, ok, info) => {
  n++;
  if (!ok) { bad++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); }
  return ok;
};
const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
const WHOLE = { id: 'all', kind: 'disc', c: [1e9, 0], r: 1e-6, complement: true, visible: true, whole: true };
const W = 848, H = 720, S0 = 240, ALPHA = 0.85, US = [0.1, 0.25, 0.5, 0.75, 0.9], TRUTH = 24, STRIDE = 24, RAMP_STRIDE = 6;
const RAMP_MAX = 120, mOf = (lf) => +String(lf.path).split(':').pop();
// (the glide's plan of the chain's last step at t: the steps before it at rest, the last one's homotopy ops)
function glide(steps, t) {
  const built = Funcs.applyRepeats(steps, steps.map((s) => Funcs.build(s))), k = steps.length, bh = built.slice();
  bh[k - 1] = Inverse.homBuilt(built[k - 1], Inverse.homOps(built[k - 1], t));
  return Inverse.planChain(steps, bh, 0, k);
}
// (the pane at scale s about 0: its window, its pixel centres' grid and the centre of pixel (i, j), j from the bottom)
const paneOf = (s) => ({ win: { x0: -W / 2 / s, x1: W / 2 / s, y0: -H / 2 / s, y1: H / 2 / s }, grid: { cx: 0, cy: 0, sx: 1 / s, sy: 1 / s, nx: W, ny: H }, s });
const at = (pn, i, j) => C((i + 0.5 - W / 2) / pn.s, (j + 0.5 - H / 2) / pn.s);
const colour = (extra) => Object.assign({ K: Inverse.Kraw(ALPHA), B: Inverse.Bof(ALPHA), all: true, alpha: ALPHA, paths: true, secAll: false, ends: true }, extra);
const sig = (r) => JSON.stringify([r.leaves.filter((l) => l.cv > 0).map((l) => [l.path, l.cv]), r.entries.map((e) => [e.z.re, e.z.im, e.cv, e.D]),
  r.tailInf, r.restT, r.U, r.nCov]);
const endOf = (r) => { const e = r.ends[r.ends.length - 1]; return e ? [e.cU, e.cD, e.tl] : null; };

// (a), (b), (d): the scenes, [name, n, step, branches whose copy has a range at every u and scale]
const CASES = [
  ['∛z then exp', 3, 'exp', [0]], ['∛z then sin', 3, 'sin', []], ['√z then sin', 2, 'sin', []],
  ['z^(1/4) then exp', 4, 'exp', [0, 2]], ['z^(1/5) then exp', 5, 'exp', [0, 2, 3]], ['z^(1/4) then sin', 4, 'sin', [1, 3]],
];
let worst = { out: 0, diff: 0 }, exhausted = {}, saved = {}, rampN = 0;
for (const [name, nr, fn, want] of CASES) for (const s of [S0, 4 * S0, S0 / 4]) for (const t of US) for (let k = 0; k < nr; k++) {
  const pn = paneOf(s), plan = glide([St('root', { n: nr, cut: 180, k }), St(fn)], t);
  const tag = `${name}, copy ${k}, s ${s}, u ${t}`;
  if (!check(`${tag}: plans`, plan.ok, plan.reason)) continue;
  const P = Inverse.prepare(plan, { win: pn.win, shape: WHOLE, sing: Inverse.keySing(plan, pn.win) });
  const kr = Inverse.secRange(plan, P, pn.grid);
  if (!want.includes(k)) { check(`${tag}: no range (the copy's cone holds the member line's direction)`, kr === null, kr); continue; }
  if (!check(`${tag}: a range`, !!kr && kr.lo <= kr.hi && kr.op === P.inner, kr)) continue;
  // the pixels: the grid, the corners, and the ramp's (a member's share strictly between 0 and 1, truth mode's)
  const px = [];
  for (let j = 0; j < H; j += STRIDE) for (let i = 0; i < W; i += STRIDE) px.push([i, j, 'grid']);
  for (const [i, j] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]]) px.push([i, j, 'corner']);
  const ramp = [];
  for (let j = 0; j < H; j += RAMP_STRIDE) for (let i = 0; i < W; i += RAMP_STRIDE) {
    const r = Inverse.enumerate(plan, P, at(pn, i, j), 1 / s, colour({ full: 3, ends: false }));
    if (r.leaves.some((l) => l.cv > 0 && l.cv < 1)) ramp.push([i, j, 'ramp']);
  }
  for (let q = 0; q < Math.min(RAMP_MAX, ramp.length); q++) px.push(ramp[Math.floor(q * ramp.length / Math.min(RAMP_MAX, ramp.length))]);
  rampN += Math.min(RAMP_MAX, ramp.length);
  let out = 0, firstOut = null, diff = 0, firstDiff = null, ex = 0, v0 = 0, v1 = 0;
  for (const [i, j, kind] of px) {
    const w = at(pn, i, j);
    // (a) truth mode's covering members within the range
    const tr = Inverse.enumerate(plan, P, w, 1 / s, colour({ full: TRUTH, ends: false }));
    for (const l of tr.leaves) if (l.cv > 0 && (mOf(l) < kr.lo || mOf(l) > kr.hi)) { out++; if (!firstOut) firstOut = { i, j, kind, m: mOf(l), cv: l.cv }; }
    // (b) the walk with the range against without it, and how the outermost family's walk ended
    const a = Inverse.enumerate(plan, P, w, 1 / s, colour()), b = Inverse.enumerate(plan, P, w, 1 / s, colour({ kRange: kr }));
    const full = a.ends.some((e) => e.n >= Inverse.LEAF_CAP);
    if (full) ex++;
    if (kind === 'grid') { v0 += a.visited; v1 += b.visited; }
    const same = sig(a) === sig(b) && JSON.stringify(endOf(a)) === JSON.stringify(endOf(b));
    if (!same) { diff++; if (!firstDiff) firstDiff = { i, j, kind, full, a: endOf(a), b: endOf(b), sa: sig(a).slice(0, 200), sb: sig(b).slice(0, 200) }; }
  }
  check(`${tag}: (a) truth mode's covering members within the range ${kr.lo}..${kr.hi} (grid, corners, ${Math.min(RAMP_MAX, ramp.length)} ramp pixels)`, out === 0, firstOut);
  check(`${tag}: (b) the walk with the range is the walk without it (leaves, buffer, tail, cU / cD / tl at the end)`, diff === 0, firstDiff);
  worst.out = Math.max(worst.out, out); worst.diff = Math.max(worst.diff, diff);
  exhausted[name] = (exhausted[name] || 0) + ex;
  const sv = saved[name] || (saved[name] = [0, 0]); sv[0] += v0; sv[1] += v1;
}
// (b): every scene with a range has pixels whose walk without it spends its whole budget, compared above
for (const [name, , , want] of CASES) if (want.length) check(`${name}: (b) pixels whose walk spends its whole budget, compared`, exhausted[name] > 0, exhausted[name]);
check('(a) the ramps were sampled', rampN > 0, rampN);

check('SEC_K_MAX is four times the walk\'s leaf budget', InvPatterns.SEC_K_MAX === 4 * Inverse.LEAF_CAP, InvPatterns.SEC_K_MAX);

// (c) no range
// (exp's slices of |v - point|, doubling from d: they reach D within 64 slices, or give none)
{
  const sl = InvPatterns.logSlices(1, 2 ** 10), far = InvPatterns.logSlices(1, 2 ** 70);
  check('(c) exp\'s slices reach D within 64 doublings: [1, 2^10] in 10 slices', !!sl && sl.length === 10 && Math.exp(sl[9][0][1]) >= 2 ** 10 * (1 - 1e-12), sl && sl.length);
  check('(c) exp\'s slices: D past 2^64 d: none (so no range)', far === null, far && far.length);
}
const pn = paneOf(S0);
{
  // (the member line along a side of the cone: ∛z's copy 1 into sin, whose members run along the real axis, the copy's
  // side at angle pi; within SEC_EPS of a side counts as holding it)
  const plan = glide([St('root', { n: 3, cut: 180, k: 1 }), St('sin')], 0.5);
  const P = Inverse.prepare(plan, { win: pn.win, shape: WHOLE, sing: Inverse.keySing(plan, pn.win) });
  const sp = P.rspec[P.inner], rp = plan.ops[sp.root].p, dy = CX.mul(sp.al, plan.ops[P.inner].fam.p);
  const a = Math.atan2(dy.im, dy.re) + Math.PI - Math.max(rp.lo, rp.hi) * rp.s.re, side = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  check('(c) ∛z copy 1 then sin: the member line along the cone\'s side at pi: no range', side < 1e-9 && Inverse.secRange(plan, P, pn.grid) === null, side);
}
{
  const plan = glide([St('root', { n: 3, cut: 180, k: 0 }), St('tan')], 0.5);
  const P = plan.ok ? Inverse.prepare(plan, { win: pn.win, shape: WHOLE, sing: Inverse.keySing(plan, pn.win) }) : null;
  check('(c) z^(1/3) then tan: no range (no box for its family)', !P || Inverse.secRange(plan, P, pn.grid) === null);
}
for (const [shape, what] of [[{ id: 'c', kind: 'disc', c: [0.3, 0.2], r: 0.5, complement: true, visible: true }, 'a disc\'s complement'],
  [{ id: 'h', kind: 'halfplane', a: [0, 0], b: [1, 0], visible: true }, 'a half-plane']]) {
  const plan = glide([St('root', { n: 3, cut: 180, k: 0 }), St('exp')], 0.5);
  const P = Inverse.prepare(plan, { win: pn.win, shape, sing: Inverse.keySing(plan, pn.win) });
  check(`(c) ∛z then exp over ${what}: no range (no sector plan)`, Inverse.secRange(plan, P, pn.grid) === null, P.rspec && P.rspec[P.inner]);
}
// (a pixel centre on v = -1, exp's asymptotic value, or on v = 1, sin's critical value: the grid moved so that its pixel
// (W/2, H/2) is centred on the w of that v, through the affine op after the family)
for (const [nr, k, fn, v] of [[3, 0, 'exp', C(-1, 0)], [4, 1, 'sin', C(1, 0)]]) {
  const plan = glide([St('root', { n: nr, cut: 180, k }), St(fn)], 0.5);
  const last = plan.ops[plan.ops.length - 1], wv = CX.add(CX.mul(last.p.a, v), last.p.b);
  const g = { cx: wv.re - 0.5 / S0, cy: wv.im - 0.5 / S0, sx: 1 / S0, sy: 1 / S0, nx: W, ny: H };
  const P = Inverse.prepare(plan, { win: pn.win, shape: WHOLE, sing: Inverse.keySing(plan, pn.win) });
  check(`(c) z^(1/${nr}) copy ${k} then ${fn}: a pixel centre on v = ${v.re}: no range`, Inverse.secRange(plan, P, g) === null, Inverse.secRange(plan, P, g));
  check(`(c) z^(1/${nr}) copy ${k} then ${fn}: the same pane half a pixel off it: a range`, !!Inverse.secRange(plan, P, Object.assign({}, g, { cx: g.cx + 0.5 / S0 })));
}
// (a) and (b) near exp's asymptotic value v = -1, where the range's slices of rho are thinnest: ∛z's copy 0 then exp at
// u 0.5, the pane moved so that the w of v = -1 lies a fraction of a pixel off pixel (W/2, H/2)'s centre, and every pixel
// of the block of 2 * NEAR + 1 pixels each way about it
const NEAR = 12;
{
  const plan = glide([St('root', { n: 3, cut: 180, k: 0 }), St('exp')], 0.5);
  const last = plan.ops[plan.ops.length - 1], wv = CX.add(CX.mul(last.p.a, C(-1, 0)), last.p.b);
  for (const off of [0.5, 0.25, 0.1, 0.01]) {
    const g = { cx: wv.re + (off - 0.5) / S0, cy: wv.im - 0.5 / S0, sx: 1 / S0, sy: 1 / S0, nx: W, ny: H };
    const win = { x0: g.cx - W / 2 / S0, x1: g.cx + W / 2 / S0, y0: g.cy - H / 2 / S0, y1: g.cy + H / 2 / S0 };
    const P = Inverse.prepare(plan, { win, shape: WHOLE, sing: Inverse.keySing(plan, win) });
    const kr = Inverse.secRange(plan, P, g), tag = `∛z copy 0 then exp, v = -1 ${off} px off a pixel centre`;
    if (!check(`${tag}: a range`, !!kr && kr.lo <= kr.hi, kr)) continue;
    let out = 0, firstOut = null, diff = 0, firstDiff = null;
    for (let j = H / 2 - NEAR; j <= H / 2 + NEAR; j++) for (let i = W / 2 - NEAR; i <= W / 2 + NEAR; i++) {
      const w = C(g.cx + (i + 0.5 - W / 2) / S0, g.cy + (j + 0.5 - H / 2) / S0);
      const tr = Inverse.enumerate(plan, P, w, 1 / S0, colour({ full: TRUTH, ends: false }));
      for (const l of tr.leaves) if (l.cv > 0 && (mOf(l) < kr.lo || mOf(l) > kr.hi)) { out++; if (!firstOut) firstOut = { i, j, m: mOf(l), cv: l.cv }; }
      const a = Inverse.enumerate(plan, P, w, 1 / S0, colour()), b = Inverse.enumerate(plan, P, w, 1 / S0, colour({ kRange: kr }));
      if (sig(a) !== sig(b) || JSON.stringify(endOf(a)) !== JSON.stringify(endOf(b))) { diff++; if (!firstDiff) firstDiff = { i, j, a: endOf(a), b: endOf(b) }; }
    }
    check(`${tag}: (a) truth mode's covering members within the range ${kr.lo}..${kr.hi}, every pixel of the block`, out === 0, firstOut);
    check(`${tag}: (b) the walk with the range is the walk without it, every pixel of the block`, diff === 0, firstDiff);
  }
}

console.log(`t_member_range: ${n - bad} passed, ${bad} failed (members saved over the grids, without the range -> with it: ${Object.entries(saved).filter(([, v]) => v[0]).map(([k, v]) => `${k} ${v[0]} -> ${v[1]}`).join(', ')}; budget-spent pixels ${JSON.stringify(exhausted)})`);
process.exit(bad ? 1 : 0);
