// The whole plane through one branch of a root into an additive family (#3192, #3232: InvPatterns.sectorSpec, sectorRange,
// sectorSing, the power stop's ROOTPOW prefix): a glide's plan of chain [z^(1/n) branch k, exp, sin, cos or tan] at t
// (sin's, cos's and tan's sector sides along the step on some branches; tan's key with singular points), prepared on the whole plane
// (the steps view's Everywhere) in a pane of 1200 x 800 px about 0 at s 60, about 30 + 20i at s 15, and about 30 + 20i at
// s 600 (far from the root's centre and zoomed in, where the count bound's F is loosest), for every pixel of a grid over
// it and a few beside the family's log pole (exp's: where its input is 0, or -1 for the zoom's e^u - 1):
// - granted: the plan prepares with the sector range on the family, a side of a sector along the step or not; refused
//   for halfCover's case (√z then exp: n = 2, a side along the step), and by sectorSpec itself for a power not 1/n
//   (u^(2/3)), more copies than SEC_N_MAX, a non-affine step before the root (exp) and an affine one after it with a = 0;
// - the key: prepared as the steps view does (each plan's own Inverse.keySing given as sing, invOwnPath's), every copy's
//   prep.sing is empty and its period none (sectorSpec's prep, whatever the caller gives);
// - the shares: every copy walks the whole member line (sectorRange: no end), and at opacity 1 and 0.85 the copies' shares
//   of the composite (each layer by sectorShare, renderCPU's sum) add up to the single walk's alpha (every share 1) within
//   1/255, all n copies of the root (once per root and step); at the pane about 0, also at pixels within 1 px of the
//   image of the apex y = 0 (z = 0; not on it, where z = 0 has no member), where every copy's level tends to 0 (each
//   copy's share is its coverage over the n copies' sum, sectorShare), and there every copy's entries have the same
//   points to the bit (the root's member exp(beta Log w) in every copy, sectorMember);
// - a copy drawn alone (Inverse.enumerate's secAll false, the GPU's uIxSecAlone): over truth mode's walk, each copy's
//   leaf covers by its share, its cover in the walk of every copy (secAll true) times its share there, to 1e-12, so that
//   another sector's leaf is no layer of it (every copy, at opacity 1), and its stop's K front entries are truth mode's
//   (at opacity 1 and 0.85); the shares above and the stop, the count and the disc below are of the walk of every copy;
// - the copies a frame draws (sectorMask, the GPU's uIxSecMask): sheet o is bit o mod n, and the share in them (sectorBand,
//   ixBand) is the copy's own share alone, 1 for all n copies, and for copies 0 and 1 the copy's share plus that of the
//   copy whose window is one W up (branch k + 1), to 1e-12;
// - the stop: at opacity 1 and 0.85 the walk's K front entries are truth mode's (a window of +-M members, no range, budget
//   or stop), each z within 1e-9 of it;
// - the count: the walk's leaves at most the bound B_px = sum over bases of max(2 sqrt(rs^2 - d^2) / |dy| + 1, 2 K + 5) + 2,
//   rs the radius past which no member can be among the K front (with no singular points the key is log2(1 + |z - c|/R),
//   |z - c| <= ia |y|^(1/s) + F; the K members nearest the apex, |y| <= r0 + (K + 2) |dy|, bound the K-th key DK; rs from
//   ia rs^(1/s) - F = R (2^(DK + stopBand(DK)) - 1)), d the line's distance from the apex, r0 = |y| at the start member;
//   DK at least truth mode's K-th key too, a measured bound over these panes; B_px at most COUNT_MAX (half of LEAF_CAP: past it, a bound known before the walk would be needed) over
//   the pane outside DISC px of the log pole, and no walk there truncated;
// - inside the disc: every pixel whose truth has an entry has one (the best found so far: no paper).
// Run: node test/t_root_sector.js   (exit code 1 on any failure)
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
global.Region = require('../src/region.js');
const Inverse = require('../src/inverse.js');
const { InvPatterns } = require('../src/invpatterns.js');
const { InvOps } = require('../src/invops.js');
const { C, add, mul, scale } = CX;
let bad = 0, n = 0;
const check = (name, ok, info) => {
  n++;
  if (!ok) { bad++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); }
  return ok;
};
const TAU = 2 * Math.PI, M = 200, DISC = 3, W = 1200, H = 800, COUNT_MAX = Inverse.LEAF_CAP / 2;
const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
const WHOLE = { id: 'all', kind: 'disc', c: [1e9, 0], r: 1e-6, complement: true, visible: true, whole: true };
const fin = (z) => !!z && isFinite(z.re) && isFinite(z.im);
const dist = (a, b) => Math.hypot(a.re - b.re, a.im - b.im);
// (the glide's plan of the chain's last step at t: the steps before it at rest, the last one's homotopy ops)
function glide(steps, t) {
  const built = Funcs.applyRepeats(steps, steps.map((s) => Funcs.build(s))), k = steps.length;
  const bh = built.slice();
  bh[k - 1] = Inverse.homBuilt(built[k - 1], Inverse.homOps(built[k - 1], t));
  return Inverse.planChain(steps, bh, 0, k);
}
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

// halfCover's case: no sector range (√z then exp: n = 2, a side along the step, #3189's plan); a side along the step of
// a root of more copies is granted (∛z's branches 1 and 2 then sin: their side at angle pi runs along sin's real step)
const PANE = { x0: -10, x1: 10, y0: -20 / 3, y1: 20 / 3 };
const ALONG = [['√z then exp', 2, 0, 'exp', false], ['∛z branch 1 then sin', 3, 1, 'sin', true], ['∛z branch 2 then sin', 3, 2, 'sin', true]];
for (const [name, nr, k, fn, want] of ALONG) {
  const p = Inverse.prepare(glide([St('root', { n: nr, cut: 180, k }), St(fn)], 0.5), { win: PANE, shape: WHOLE });
  const sector = !!p.rspec[p.inner] && p.rspec[p.inner].kind === 'sector';
  check(`${name}: ${want ? 'a sector range (a side along the step)' : 'no sector range (halfCover\'s case)'}`, sector === want, p.reason);
}
// sectorSpec on its own: the refusals of its gate (InvOps' ops; Inverse.affOf's rule for AFF, its {a, b})
{
  const aff = (o) => (o.kind === 'AFF' ? o.p : null), fam = { type: 'add', p: C(0, TAU) };
  const root = (s) => InvOps.opRootPow(C(s, 0), Math.PI, 0), spec = (ops) => InvPatterns.sectorSpec(ops, fam, aff);
  check('sectorSpec: ∛ into a family along i: a sector', !!spec([root(1 / 3)]));
  check('sectorSpec: u^(2/3): refused (not 1/n)', !spec([root(2 / 3)]));
  check('sectorSpec: u^(2/5): refused (not 1/n)', !spec([root(0.4)]));
  check('sectorSpec: exp before ∛: refused', !spec([InvOps.opExp(), root(1 / 3)]));
  check('sectorSpec: an affine step with a = 0 after ∛: refused', !spec([root(1 / 3), InvOps.opAff(C(0, 0), C(0, 1))]));
  const nm = InvPatterns.SEC_N_MAX;
  check(`sectorSpec: z^(1/${nm}): a sector`, !!spec([root(1 / nm)]));
  // the copies a frame draws (sectorMask, the GPU's uIxSecMask) and the share in them (sectorBand, its ixBand): sheet o is
  // the branch k + o, whose window is this one's moved by o W, so that bit o's share is that copy's own (sectorShare at
  // a - o W); the copy alone is sectorShare, all n copies 1
  const M = InvPatterns.sectorMask;
  check('sectorMask: the copy alone, sheets 1, -1, 1 and 2, 4 of 3', M(3, []) === 1 && M(3, [1]) === 3 && M(3, [-1]) === 5 && M(3, [1, 2]) === 7 && M(3, [4]) === 3);
  const p3 = root(1 / 3).p, W3 = p3.hi - p3.lo, band = { alone: 0, all: 0, pair: 0 };
  for (let i = 0; i <= 300; i++) for (const k of [0.5, 3, 40]) {
    const a = -W3 + (i / 300) * 4 * W3, own = InvPatterns.sectorShare(a, p3, k);
    band.alone = Math.max(band.alone, Math.abs(InvPatterns.sectorBand(a, p3, k, 1) - own));
    band.all = Math.max(band.all, Math.abs(InvPatterns.sectorBand(a, p3, k, 7) - 1));
    band.pair = Math.max(band.pair, Math.abs(InvPatterns.sectorBand(a, p3, k, 3) - own - InvPatterns.sectorShare(a - W3, p3, k)));
  }
  check(`sectorBand: the copy alone is its share, all 3 copies 1, copies 0 and 1 their two shares (${JSON.stringify(band)})`, band.alone === 0 && band.all < 1e-15 && band.pair < 1e-12, band);
  check(`sectorSpec: z^(1/${nm + 1}): refused (more copies than SEC_N_MAX, the GPU's loop bound)`, !spec([root(1 / (nm + 1))]));
}

// (a walk's alpha as renderCPU composites it at opacity alpha: each layer by its share (own: the leaf's sectorShare), the
// candidates behind the buffer by the buffer's mean share)
function shareAlpha(r, alpha, own) {
  let T = 1, A = 0;
  for (const e of r.entries) {
    if (T < 1 / 255) break;
    const a = alpha * e.cv / r.U, o = own ? e.lf.own : 1;
    A += T * a * o; T *= 1 - a;
  }
  if ((r.restT < 1 || r.tailInf) && T >= 1 / 255 && r.entries.length) {
    const ow = own ? r.entries.reduce((t, e) => t + e.lf.own, 0) / r.entries.length : 1;
    A += T * (1 - r.restT) * ow; T *= r.restT;
    if (r.tailInf) A += T * ow;
  }
  return r.U * A;
}
// (the count bound B_px of the header for a pixel whose family input has bases, K front layers)
function countBound(P, sp, F, bases, K, s, DKt) {
  const sw = P.stopPow, dy = mul(sp.al, F.p), dya = Math.hypot(dy.re, dy.im);
  let B = 2;
  for (const base of bases) {
    if (!fin(base)) continue;
    const rg = InvPatterns.sectorRange(sp, base, F.p, 0);
    if (rg.lo > rg.hi) continue;
    const y0 = add(mul(sp.al, base), sp.be), ms = Math.min(rg.hi, Math.max(rg.lo, rg.ms)), ym = add(y0, scale(dy, ms));
    const r0 = Math.hypot(ym.re, ym.im);
    const d = Math.abs(y0.re * dy.im - y0.im * dy.re) / dya, rK = r0 + (K + 2) * dya;
    const DK = Math.max(DKt, Math.log2(1 + (sw.ia * Math.pow(rK, sw.inv) + sw.F) / P.R));
    const rs = Math.pow((P.R * (Math.pow(2, DK + Inverse.stopBand(DK)) - 1) + sw.F) / sw.ia, s);
    B += Math.max(2 * Math.sqrt(Math.max(0, rs * rs - d * d)) / dya + 1, 2 * K + 5);
  }
  return B;
}
// (the stop's K front entries against truth mode's: whether each z is truth's within 1e-9)
function sameFront(got, tru, K) {
  const ng = Math.min(K, tru.entries.length);
  if (got.entries.length < ng) return false;
  return tru.entries.slice(0, ng).every((e, i) => dist(e.z, got.entries[i].z) <= 1e-9 * (1 + Math.hypot(e.z.re, e.z.im)));
}

const CASES = [];
for (const [fn, ks] of [['exp', { 3: [0, 1, 2], 4: [0, 1, 2, 3], 5: [0, 2] }], ['sin', { 2: [0, 1], 3: [0, 1, 2], 4: [0] }],
  ['cos', { 3: [1] }], ['tan', { 2: [0], 3: [0, 1] }]]) {
  for (const [nr, kl] of Object.entries(ks)) for (const k of kl) CASES.push({ fn, n: +nr, k });
}
let worst = 0, maxB = 0, discPx = 0, aloneMax = 0;
for (const cs of CASES) for (const t of [0.05, 0.5, 1]) for (const [cx, cy, sc] of [[0, 0, 60], [30, 20, 15], [30, 20, 600]]) {
  const plan = glide([St('root', { n: cs.n, cut: 180, k: cs.k }), St(cs.fn)], t);
  const tag = `z^(1/${cs.n}) k ${cs.k} then ${cs.fn}, t ${t}, view ${cx}+${cy}i s ${sc}`;
  if (!plan.ok) { check(`${tag}: plans`, false, plan.reason); continue; }
  const win = { x0: cx - W / 2 / sc, x1: cx + W / 2 / sc, y0: cy - H / 2 / sc, y1: cy + H / 2 / sc }, pix = 1 / sc;
  const own = (pl) => ({ win, shape: WHOLE, sing: Inverse.keySing(pl, win) });
  const P = Inverse.prepare(plan, own(plan)), j = P.inner, sp = P.rspec[j], F = plan.ops[j] && plan.ops[j].fam;
  if (!check(`${tag}: granted with the sector range`, P.ok && sp && sp.kind === 'sector' && !!P.stopPow, P.reason)) continue;
  const rootP = plan.ops.find((o) => o.kind === 'ROOTPOW').p, s = rootP.s.re, after = plan.ops.slice(j + 1);
  const shareAll = CASES.find((c) => c.n === cs.n && c.fn === cs.fn) === cs;
  const copies = shareAll ? Array.from({ length: cs.n }, (_, k) => {
    const pk = glide([St('root', { n: cs.n, cut: 180, k }), St(cs.fn)], t);
    return { plan: pk, P: Inverse.prepare(pk, own(pk)) };
  }) : [];
  // (every copy's key: no singular points and no period, whatever its own keySing holds)
  const keyOf = (Q) => JSON.stringify([Q.sing.map((q) => [q.re, q.im, Inverse.keyW(q)]), Q.per]);
  const bare = (Q) => keyOf(Q) === '[[],null]';
  if (shareAll) check(`${tag}: every copy's key has no singular points and no period`, bare(P) && copies.every((c) => bare(c.P)), [P, ...copies.map((c) => c.P)].map(keyOf));
  const toV = (w) => after.reduceRight((u, o) => (u ? (o.pre(u)[0] || {}).u : null), w);
  // (the log pole: the family input with no finite base, carried forward to the pane)
  const pole = [C(0, 0), C(-1, 0)].find((v) => { const bs = F.bases(v); return !bs.length || !bs.every(fin); });
  const wp = pole ? after.reduce((u, o) => o.fwd(u), pole) : null;
  const pxs = [];
  for (let a = 0; a < 24; a++) for (let b = 0; b < 16; b++) {
    pxs.push(C(win.x0 + (a + rnd()) / 24 * (win.x1 - win.x0), win.y0 + (b + rnd()) / 16 * (win.y1 - win.y0)));
  }
  if (wp) for (const r of [0.4, 1.5, 2.5, 6]) for (const an of [0.3, 2.1, 4.4]) {
    pxs.push(C(wp.re + r * pix * Math.cos(an), wp.im + r * pix * Math.sin(an)));
  }
  const fault = { range: null, apex: null, same: null, alone: null, aloneStop: null, stop: null, count: null, trunc: null, paper: null };
  // (the apex y = 0, the image of z = 0, where every copy's level tends to 0: pixels within 1 px of its image; not on it,
  // a point of measure zero where y = 0 has no finite log member (z = 0 is the root's branch point), so that no walk has
  // that member and the far members behind it tie on the cut)
  if (shareAll) {
    const vA = plan.ops[j].fwd(scale(CX.div(sp.be, sp.al), -1)), wA = fin(vA) ? after.reduce((u, o) => o.fwd(u), vA) : null;
    const inWin = (w) => fin(w) && w.re > win.x0 && w.re < win.x1 && w.im > win.y0 && w.im < win.y1;
    if (inWin(wA)) for (const r of [0.05, 0.15, 0.4, 0.7, 1]) for (const an of [0, 1.3, 2.6, 3.9, 5.2]) {
      const w = C(wA.re + r * pix * Math.cos(an), wA.im + r * pix * Math.sin(an));
      for (const alpha of [1, 0.85]) {
        const o = { K: Inverse.Kraw(alpha), B: Inverse.Bof(alpha), all: true, alpha, leaves: false, secAll: true };
        const rs = copies.map((c) => Inverse.enumerate(c.plan, c.P, w, pix, o));
        const sum = rs.reduce((acc, e) => acc + shareAlpha(e, alpha, true), 0);
        const one = shareAlpha(Inverse.enumerate(plan, P, w, pix, o), alpha, false);
        if (!fault.apex && !(Math.abs(sum - one) <= 1 / 255)) fault.apex = { w, r, alpha, sum, one };
        // (every copy's walk has the same points to the bit: InvPatterns.sectorMember's exp(beta Log w))
        const zs = (e) => e.entries.map((q) => `${q.z.re},${q.z.im}`).join(' ');
        if (!fault.same && rs.some((e) => zs(e) !== zs(rs[0]))) fault.same = { w, r, alpha, zs: rs.map(zs) };
      }
    }
    else fault.apex = { off: 'the apex image is outside the pane', wA };
  }
  for (const w of pxs) {
    const v = toV(w), inDisc = !!wp && dist(w, wp) < DISC * pix;
    if (!fin(v)) continue;
    const bases = F.bases(v);
    // (the shares: every copy of the root, once per root and step: the case's first branch)
    if (shareAll && !fault.range) for (const alpha of [1, 0.85]) {
      const o = { K: Inverse.Kraw(alpha), B: Inverse.Bof(alpha), all: true, alpha, leaves: false, secAll: true };
      const sum = copies.reduce((acc, c) => acc + shareAlpha(Inverse.enumerate(c.plan, c.P, w, pix, o), alpha, true), 0);
      const one = shareAlpha(Inverse.enumerate(plan, P, w, pix, o), alpha, false);
      if (!(Math.abs(sum - one) <= 1 / 255)) fault.range = { w, alpha, sum, one };
    }
    // (a copy drawn alone, secAll false: each leaf of the truth mode's walk covers by its share, the walk of every copy's cover
    // times the leaf's share there, so that another sector's leaf is no layer of the copy; every copy, at opacity 1)
    if (shareAll && !fault.alone) for (const c of copies) {
      const o = { K: Inverse.Kraw(1), B: Inverse.Bof(1), all: true, alpha: 1, full: M };
      const wA = Inverse.enumerate(c.plan, c.P, w, pix, Object.assign({ secAll: true }, o)), wB = Inverse.enumerate(c.plan, c.P, w, pix, o);
      const off = wB.leaves.findIndex((q, i) => !(Math.abs(q.cv - wA.leaves[i].cv * wA.leaves[i].own) <= 1e-12));
      if (off >= 0 || wB.leaves.length !== wA.leaves.length) {
        const a = wA.leaves[off], b = wB.leaves[off];
        fault.alone = { w, copy: copies.indexOf(c), leaf: off, all: a && [a.cv, a.own], alone: b && b.cv };
      }
    }
    // (a copy drawn alone: its stop's K front entries are truth mode's, at opacity 1 and 0.85, every copy)
    if (shareAll && !fault.aloneStop) for (const c of copies) for (const alpha of [1, 0.85]) {
      const K = Inverse.Kraw(alpha), o = { K, B: Inverse.Bof(alpha), all: true, alpha, leaves: false };
      const got = Inverse.enumerate(c.plan, c.P, w, pix, o), tru = Inverse.enumerate(c.plan, c.P, w, pix, Object.assign({ full: M }, o));
      aloneMax = Math.max(aloneMax, got.visited);
      if (!fault.aloneStop && !sameFront(got, tru, K)) fault.aloneStop = { w, copy: copies.indexOf(c), alpha };
    }
    for (const alpha of [1, 0.85]) {
      const K = Inverse.Kraw(alpha), o = { K, B: Inverse.Bof(alpha), all: true, alpha, leaves: false, secAll: true };
      const got = Inverse.enumerate(plan, P, w, pix, o), tru = Inverse.enumerate(plan, P, w, pix, Object.assign({ full: M }, o));
      if (inDisc) {
        discPx++;
        if (!fault.paper && tru.entries.length && !got.entries.length) fault.paper = { w, alpha };
        continue;
      }
      const zs = (r) => r.entries.slice(0, K).map((e) => e.z);
      if (!fault.stop && !sameFront(got, tru, K)) fault.stop = { w, alpha, got: zs(got), tru: zs(tru) };
      if (!fault.trunc && got.truncated) fault.trunc = { w, alpha, visited: got.visited };
      const Bpx = countBound(P, sp, F, bases, K, s, tru.entries.length >= K ? tru.entries[K - 1].D : -Infinity);
      maxB = Math.max(maxB, Bpx);
      worst = Math.max(worst, got.visited / Bpx);
      if (!fault.count && got.visited > Bpx) fault.count = { w, alpha, visited: got.visited, Bpx };
    }
  }
  const shares = `the ${cs.n} copies' shares add up to the single walk's alpha at opacity 1 and 0.85`;
  if (shareAll) check(`${tag}: ${shares}`, !fault.range, fault.range);
  if (shareAll && sc === 60) check(`${tag}: within 1 px of the apex image, ${shares}`, !fault.apex, fault.apex);
  if (shareAll && sc === 60) check(`${tag}: within 1 px of the apex image, every copy's entries have the same points`, !fault.same, fault.same);
  if (shareAll) check(`${tag}: a copy drawn alone covers by its share (another sector's leaf no layer of it)`, !fault.alone, fault.alone);
  if (shareAll) check(`${tag}: a copy drawn alone: the stop's K front entries are truth mode's`, !fault.aloneStop, fault.aloneStop);
  check(`${tag}: the stop's K front entries are truth mode's at opacity 1 and 0.85`, !fault.stop, fault.stop);
  check(`${tag}: no walk truncated outside the log pole's disc`, !fault.trunc, fault.trunc);
  check(`${tag}: every walk within its count bound`, !fault.count, fault.count);
  check(`${tag}: inside the disc, a pixel with a truth entry has one`, !fault.paper, fault.paper);
}
check(`the count bound at most COUNT_MAX (${COUNT_MAX}, half of LEAF_CAP) over every pane: ${maxB.toFixed(1)}`, maxB <= COUNT_MAX);
const sum = `largest walk / bound ${worst.toFixed(2)}, largest bound ${maxB.toFixed(1)}, ${discPx} disc pixel reads, a copy alone at most ${aloneMax} leaves`;
console.log(`t_root_sector: ${n - bad} passed, ${bad} failed (${sum})`);
process.exit(bad ? 1 : 0);
