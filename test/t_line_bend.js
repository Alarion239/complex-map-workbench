// Lines.refine's stretch-adaptive splits (caps.bend) on a segment of the real axis that a pole at 0 breaks in two,
// under F(z) = z + 0.001i / (z - 0.7 - 0.002i) + 0.001i / (z + 0.7 - 0.002i), whose image loops near ±0.7, one loop in
// each half, each within one sample step: the splits bring the drawn pieces within half a device px; one budget serves
// the whole curve, so a curve broken in two spends one budget, not two, and its splits go worst first across both of
// its polylines; a shape's total stops its later curves, left as sampled; a curve whose worst stray does not halve (z +
// 0.2i sin(1 / (z - 0.3)^2): an essential singularity on it) stops well before its budget (the stall); the same input
// gives the same polylines; a curve whose first pass (4 evaluations a segment) cannot fit its cap is left as sampled at
// no cost, counted as skipped, not capped; a curve's budget is twice its first pass where that is more than the page's,
// at most its cap; a flat curve costs its first pass alone; the GPU's jump test (LINE_VS) is the one the splits judge;
// a glide's polylines (Lines.bendPolys) only add splits to the rest lines, never stray more than they do under any of
// the glide's maps, and split a circle along the circle. And the formula evaluator counts the passes of its loops
// (Expr.SUM_STAT.work): a sum takes more terms where it converges slowly, and pays for them.
// Run: node test/t_line_bend.js
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
const Region = require('../src/region.js');

let n = 0, bad = 0;
const check = (name, ok, got) => { n++; if (!ok) { bad++; console.log('FAIL', name, JSON.stringify(got)); } };
const C = (re, im) => ({ re, im });
const win = { x0: -2, x1: 2, y0: -1.5, y1: 1.5 };
const loop = (z, c) => CX.div(C(0, 0.001), CX.sub(z, c));
const F = (z) => CX.add(CX.add(z, loop(z, C(0.7, 0.002))), loop(z, C(-0.7, 0.002)));
// (the view's px per unit)
const PX = 300;
// (an evaluation's cost 1; one judging of a segment evaluates the map at most M * 4 + 1 times)
const M = 8, JUDGE = 4 * M + 1;
const bend = (maxCost, maxTotal = 8 * maxCost) => ({
  M, maxCost, maxTotal, guard: true, bent: 1.1, segK: 1.25, work: () => 0,
  views: [{ px: PX, dpr: 1, x0: win.x0, x1: win.x1, y0: win.y0, y1: win.y1, cost: 1, per: 0 }],
});
const pole = [{ z: C(0, 0), kind: 'pole' }];
const curve = () => Region.curvesOf({ id: 'x', visible: true, kind: 'segment', a: [-1.5, 0], b: [1.5, 0] }, win, { reach: 'sphere' });
// (spent: what the shape's curves refined before this one spent, in the shape's tally)
const run = (b, curves = curve(), spent = 0) => Region.Lines.refine(curves, F, pole, {
  win, origin: [0, 0], maxInsert: 8192, maxEval: 2048, bend: b,
  tally: { capped: 0, skipped: 0, sing: 0, cost: spent, singCost: spent, added: 0, curve: 0, spread: 0 },
});
const bits = (ps) => ps.map((p) => Buffer.from(new Float64Array(p).buffer).toString('base64')).join('|');
// (the farthest a point of a segment's image is from the chord of its M pieces, over the segments with a point in
// the window, in px at the view's PX a unit)
const stray = (ps, map = F) => {
  let worst = 0;
  for (const p of ps) {
    for (let i = 2; i < p.length; i += 2) {
      const at = (f) => map(C(p[i - 2] + (p[i] - p[i - 2]) * f, p[i - 1] + (p[i + 1] - p[i - 1]) * f));
      for (let j = 0; j < M; j++) {
        const a = at(j / M), b = at((j + 1) / M), dx = b.re - a.re, dy = b.im - a.im, d2 = dx * dx + dy * dy;
        for (let q = 1; q < 16; q++) {
          const w = at((j + q / 16) / M);
          if (!(w.re >= win.x0 && w.re <= win.x1 && w.im >= win.y0 && w.im <= win.y1)) continue;
          const u = d2 > 0 ? Math.max(0, Math.min(1, ((w.re - a.re) * dx + (w.im - a.im) * dy) / d2)) : 0;
          worst = Math.max(worst, Math.hypot(w.re - a.re - u * dx, w.im - a.im - u * dy) * PX);
        }
      }
    }
  }
  return worst;
};

const plain = run(null), full = run(bend(1 << 16));
check('the pole breaks the segment in two', plain.length === 2 && full.length === 2, { plain: plain.length, full: full.length });
check('unsplit, the drawn pieces stray more than a px', stray(plain) > 1, stray(plain));
check('split, they stray at most 0.6 px', stray(full) <= 0.6, stray(full));
check('split, not capped, and both halves split', full.bend.capped === 0 && full.bend.spread === 2, full.bend);
check('the same input, the same polylines', bits(run(bend(1 << 16))) === bits(full), null);

// (a budget less than the splits need: one budget for the curve, spent worst first across both of its halves)
const B = 2700, part = run(bend(B));
check('capped: the curve counts once', part.bend.capped === 1, part.bend);
check(`capped: the curve spends one budget, at most one judging past it (${B} + ${JUDGE})`, part.bend.curve <= B + JUDGE && part.bend.curve >= B, part.bend);
check('capped: the splits go to both halves', part.bend.spread === 2 && part.bend.added > 0, part.bend);
check('capped: what it split strays less than the samples', stray(part) < stray(plain), [stray(part), stray(plain)]);

// (a budget less than the first pass's least evaluations: skipped, at no cost)
const skip = run(bend(100));
check('a first pass that cannot fit: left as sampled, skipped, not capped, at no cost',
  bits(skip) === bits(plain) && skip.bend.skipped === 1 && skip.bend.capped === 0 && skip.bend.cost === 0, skip.bend);

// (the curve's budget is the page's, or twice its first pass where that is more, at most its cap; the first pass is
// one end and the three quarter points of each segment, so a cap below 4 x segments x cost skips the curve, and a
// flat curve, every segment within the stages, costs that pass and no more)
const segs = plain.reduce((t, p) => t + p.length / 2 - 1, 0), pass = 4 * segs;
const capAt = (cap) => run(Object.assign(bend(100, 8 * cap), { maxCap: cap }));
const under = capAt(pass - 1), at = capAt(pass), wide = capAt(1 << 20);
check(`the cap below the first pass (4 x ${segs} segments x cost 1 = ${pass}): skipped at no cost`,
  under.bend.skipped === 1 && under.bend.cost === 0 && bits(under) === bits(plain), under.bend);
check('the cap at the first pass: judged, not skipped, within it',
  at.bend.skipped === 0 && at.bend.curve <= pass + JUDGE, at.bend);
check(`a budget of 100 under a wide cap: twice the first pass, ${2 * pass}, at most one judging past it`,
  wide.bend.skipped === 0 && wide.bend.added > 0 && wide.bend.curve > 100 + JUDGE
    && wide.bend.curve <= 2 * pass + JUDGE, wide.bend);
// (the page's budget, cap and pools, read from 03-exact-images.js's lineBend: so the rows below test what the page
// passes, a curve's budget BEND_BUDGET, the cap BEND_CAP, and the pools BEND_TOTAL budgets and, near a singular point,
// BEND_CAP)
const pagePath = require('path').join(__dirname, '..', 'src', 'app', '03-exact-images.js');
const pageSrc = require('fs').readFileSync(pagePath, 'utf8');
const pm = pageSrc.match(/BEND_BUDGET = 1 << (\d+), BEND_CAP = 1 << (\d+), BEND_TOTAL = (\d+);/);
const BUDGET = pm ? 1 << +pm[1] : NaN, CAP = pm ? 1 << +pm[2] : NaN, TOTAL = pm ? +pm[3] * BUDGET : NaN;
check('the page\'s budget, cap and pools are read from 03-exact-images.js (maxSing BEND_CAP on its own budget)',
  !!pm && / maxSing = own \? BEND_CAP : maxTotal;/.test(pageSrc), pm && pm.slice(1));
// (at the page's cap: a cost an evaluation that puts the first pass just past it skips the curve, one just under
// does not)
const edge = Math.floor(CAP / pass);
const atCap = (cost) => run(Object.assign(bend(100, 8 << 20),
  { maxCap: CAP, views: [Object.assign({}, bend(1).views[0], { cost })] }));
const past = atCap(edge + 1), within = atCap(edge);
check(`the page's cap ${CAP}: 4 x ${segs} segments x cost ${edge + 1} is past it, skipped; x cost ${edge} is not`,
  past.bend.skipped === 1 && past.bend.cost === 0 && within.bend.skipped === 0 && within.bend.cost > 0,
  [past.bend, within.bend]);
const flat = Region.Lines.refine(curve(), (z) => CX.mul(z, C(2, 1)), [],
  { win, origin: [0, 0], maxInsert: 8192, maxEval: 2048, bend: bend(1 << 16) });
const fsegs = flat.reduce((t, p) => t + p.length / 2 - 1, 0);
check('a flat curve: its first pass only, an end and three quarter points a segment, nothing walked',
  flat.bend.added === 0 && flat.bend.cost === 4 * fsegs + flat.length, [flat.bend, fsegs]);

// (the cap 2^23 is for a curve near a singular point, one the sampler found or a short segment of it (Lines.hasShort):
// the same flat curve, evenly sampled with no such point, its first pass past the page's budget 2^16, keeps that cap
// and is skipped; with the pole at 0 by it, it is judged)
const dear = Math.floor(BUDGET / (4 * fsegs)) + 1, wideBend = () => Object.assign(bend(BUDGET, TOTAL),
  { maxCap: CAP, views: [Object.assign({}, bend(1).views[0], { cost: dear })] });
const flatRun = (sing) => Region.Lines.refine(curve(), (z) => CX.mul(z, C(2, 1)), sing,
  { win, origin: [0, 0], maxInsert: 8192, maxEval: 2048, bend: wideBend() });
const lone = flatRun([]), bySing = flatRun(pole);
check(`a flat curve whose first pass (cost ${dear}) is past ${BUDGET}: skipped with no singular point by it, `
  + 'judged with one',
  lone.bend.skipped === 1 && lone.bend.cost === 0 && lone.bend.sing === 0
    && bySing.bend.skipped === 0 && bySing.bend.cost > BUDGET && bySing.bend.sing === 1,
  [lone.bend, bySing.bend]);

// (the page's pools, 03-exact-images.js's lineBend: a shape's curves with no singular point by them share 8 x 2^16,
// those near one a pool of their own, 2^23: 16 copies of a wave with none by it, each wanting more than a sixteenth of
// the first, stop at it; the looped segment, the pole at 0 by it, refined after them on the same tally, goes past it)
const WAVE = (z) => CX.add(z, CX.mul(C(0, 0.15), CX.mul(CX.sin(CX.mul(z, C(420, 0))),
  CX.exp(CX.neg(CX.mul(CX.mul(z, C(15, 0)), CX.mul(z, C(15, 0))))))));
const pools = (px) => Object.assign(bend(BUDGET, TOTAL), { maxCap: CAP, maxSing: CAP,
  views: [Object.assign({}, bend(1).views[0], { px, cost: 8 })] });
const shape = { capped: 0, skipped: 0, sing: 0, cost: 0, singCost: 0, added: 0, curve: 0, spread: 0 };
const wave = { id: 'w', visible: true, kind: 'segment', a: [-1, 0], b: [1, 0] };
const waves = Array.from({ length: 16 }, () => Region.curvesOf(wave, win, { reach: 'sphere' })[0]);
const refineOn = (px) => ({ win, origin: [0, 0], maxInsert: 8192, maxEval: 2048, bend: pools(px), tally: shape });
Region.Lines.refine(waves, WAVE, [], refineOn(10000));
const afterWaves = shape.cost;
Region.Lines.refine(curve(), F, pole, refineOn(PX));
check(`16 curves with no singular point by them stop at the shape's total ${TOTAL}; one by a pole after them goes on`,
  shape.sing === 1 && afterWaves >= TOTAL && afterWaves <= TOTAL + 8 * JUDGE && shape.cost > afterWaves + 1000
    && shape.cost <= TOTAL + CAP, [afterWaves, shape]);
// (and the other order: a curve by the pole that spends past 2^19 alone, refined first, leaves the 16 waves their own
// pool, up to 2^19)
const first = { capped: 0, skipped: 0, sing: 0, cost: 0, singCost: 0, added: 0, curve: 0, spread: 0 };
const dearPools = Object.assign(pools(PX), { views: [Object.assign({}, bend(1).views[0], { cost: 400 })] });
const onFirst = (b) => ({ win, origin: [0, 0], maxInsert: 8192, maxEval: 2048, bend: b, tally: first });
Region.Lines.refine(curve(), F, pole, onFirst(dearPools));
const byPole = first.cost;
Region.Lines.refine(waves, WAVE, [], onFirst(pools(10000)));
check(`a curve by the pole spending ${byPole} first: the 16 waves after it still spend their pool, ${TOTAL}`,
  byPole > TOTAL && first.singCost === byPole && first.cost - byPole >= TOTAL
    && first.cost - byPole <= TOTAL + 8 * JUDGE,
  [byPole, first]);

// (a shape's total: a curve met with it spent is left as sampled and counted capped)
const done = run(bend(1 << 16, 1000), curve(), 1000);
check('the shape\'s total spent: left as sampled, capped, nothing spent', bits(done) === bits(plain) && done.bend.capped === 1 && done.bend.cost === 1000, done.bend);
const two = Region.Lines.refine([...curve(), ...curve()], F, pole, { win, origin: [0, 0], maxInsert: 8192, maxEval: 2048, bend: bend(1 << 16, 4000) });
check('two curves under a total of 4000: the second stops at it', two.bend.cost <= 4000 + JUDGE && two.bend.cost >= 4000 && two.bend.capped === 1, two.bend);

// (an essential singularity on the curve: each split shows more of it, the worst does not halve, and the splits stop
// at the stall, a quarter budget past the last mark, well before the budget)
const E = (z) => { const d = CX.sub(z, C(0.3, 0)); return CX.add(z, CX.mul(C(0, 0.2), CX.sin(CX.div(C(1, 0), CX.mul(d, d))))); };
const stall = Region.Lines.refine(curve(), E, [], { win, origin: [0, 0], maxInsert: 8192, maxEval: 2048, bend: Object.assign(bend(1 << 16), { views: [Object.assign({}, bend(1).views[0], { px: 1000 })] }) });
check('an essential singularity: capped by the stall, before half the budget', stall.bend.capped === 1 && stall.bend.cost < (1 << 15), stall.bend);

// (a glide's polylines, Lines.bendPolys: the rest lines under F split further under a family of 21 maps, F's loops
// moved along the axis, with a budget that caps them; every point of the rest lines kept, and under each map they
// stray no more than the rest lines; a circle's split along the circle itself, under a family of zooms, its new
// points on it)
const family = Array.from({ length: 21 }, (_, q) => (z) => F(CX.add(z, C(0.02 * q / 20, 0))));
const FAR = { x0: -3000, x1: 3000, y0: -3000, y1: 3000 };
const views21 = (px, far) => family.map(() => Object.assign({}, bend(1).views[0], { px }, far ? FAR : {}));
const restLines = run(bend(1 << 16));
const glideCaps = (b, px = PX, far = false) => ({ R: 2.5, maxInsert: 8192,
  bend: Object.assign(bend(b, 8 * b), { views: views21(px, far) }) });
const glideFull = Region.Lines.bendPolys(restLines, family, glideCaps(1 << 20));
const glideCapped = Region.Lines.bendPolys(restLines, family, glideCaps(glideFull.bend.cost - 2000));
// (every point of each base polyline is among the polyline's points)
const holds = (ps, base) => base.every((b, i) => {
  const set = new Set();
  for (let k = 0; k < ps[i].length; k += 2) set.add(ps[i][k] + ',' + ps[i][k + 1]);
  for (let k = 0; k < b.length; k += 2) if (!set.has(b[k] + ',' + b[k + 1])) return false;
  return true;
});
const worse = family.map((f) => [stray(glideCapped, f), stray(restLines, f)]).filter(([g, r]) => g > r + 1e-9);
check('bendPolys capped under 21 maps: the rest lines\' points kept, no map\'s stray above theirs',
  glideCapped.bend.capped === 1 && glideCapped.bend.added > 0 && holds(glideCapped, restLines) && worse.length === 0,
  [glideCapped.bend, worse.slice(0, 3)]);
const circle = Region.curvesOf({ id: 'c', visible: true, kind: 'circle', c: [0.3, 0.2], r: 0.6 }, win,
  { reach: 'sphere' });
const ring = Region.Lines.refine(circle, F, [],
  { win, origin: [0, 0], maxInsert: 8192, maxEval: 2048, bend: bend(1 << 16) });
const zoom21 = Array.from({ length: 21 }, (_, q) => (z) => CX.mul(z, C(2000 * (1 + q / 20), 0)));
const ringGlide = Region.Lines.bendPolys(ring, zoom21, glideCaps(1 << 20, 100 * PX, true));
let off = 0;
for (const p of ringGlide) {
  for (let k = 0; k < p.length; k += 2) off = Math.max(off, Math.abs(Math.hypot(p[k] - 0.3, p[k + 1] - 0.2) - 0.6));
}
check('bendPolys on a circle splits along the circle: every point on it', ringGlide.bend.added > 0 && off < 1e-12,
  [ringGlide.bend, off]);

// (the evaluator's loop passes: Σ z^n takes more terms near |z| = 1 than near 0, and each counts)
const sum = Expr.compile(Expr.parse('\\sum_{n=0}^{\\infty} z^n')), passes = (z) => { const w0 = Expr.SUM_STAT.work; sum(z); return Expr.SUM_STAT.work - w0; };
const p1 = passes(C(0.01, 0)), p9 = passes(C(0.9, 0));
check('a sum\'s passes are counted, more where it converges slowly', p1 > 0 && p9 > 4 * p1, [p1, p9]);
check('the same evaluation counts the same', passes(C(0.9, 0)) === p9, p9);
const it = Expr.compile(Expr.parse('\\operatorname{iter}(u^2+z, u, 0, 40)'));
const w0 = Expr.SUM_STAT.work; it(C(0.1, 0));
check('a recurrence counts its steps', Expr.SUM_STAT.work - w0 === 40, Expr.SUM_STAT.work - w0);

// (a curve is near a singular point where a segment of it is shorter than a third of its polylines' median
// (Lines.hasShort): one evenly sampled is not, one with a segment a quarter of the others is, one with a half is not)
const chainOf = (hs) => {
  const nodes = [{ z: C(0, 0) }];
  for (const h of hs) nodes.push({ z: C(nodes[nodes.length - 1].z.re + h, 0) });
  return { nodes };
};
const even = Array(20).fill(0.1), quarter = even.map((h, i) => (i === 7 ? h / 4 : h));
const half = even.map((h, i) => (i === 7 ? h / 2 : h));
check('a curve evenly sampled has no short segment; a quarter-length one is short; a half-length one is not',
  typeof Region.Lines.hasShort === 'function' && !Region.Lines.hasShort([chainOf(even)])
    && Region.Lines.hasShort([chainOf(quarter)]) && !Region.Lines.hasShort([chainOf(half)]),
  typeof Region.Lines.hasShort);
check('the median is over all of a curve\'s polylines: a short one beside an even one counts',
  typeof Region.Lines.hasShort === 'function' && Region.Lines.hasShort([chainOf(even), chainOf([0.1, 0.02, 0.1])]),
  null);

// (a segment whose image bends at one end, offsets at its quarter points within a factor of 2 of a parabola's yet a
// curvature at its end a parabola of that midpoint does not reach, is walked and split: the image of [0, 1] under
// z + i a z^8, a units a px, strays 1.16 px as one segment; one bent as a parabola, under z + i a z^2, is passed
// unwalked, its first pass its only cost: its two ends and three quarter points, one evaluation each)
const FIRST_PASS = 2 + 3;
const powerMap = (k) => (z) => CX.add(z,
  CX.mul(C(0, 16 / PX), Array.from({ length: k }).reduce((w) => CX.mul(w, z), C(1, 0))));
const unit = () => [Object.assign([0, 0, 1, 0], { at: null })];
const lopsided = Region.Lines.bendPolys(unit(), [powerMap(8)], { R: 2.5, maxInsert: 8192, bend: bend(1 << 16) });
const parabola = Region.Lines.bendPolys(unit(), [powerMap(2)], { R: 2.5, maxInsert: 8192, bend: bend(1 << 16) });
check('a segment bent at one end is walked and split to within BEND_PX; one bent as a parabola is passed unwalked',
  stray(unit(), powerMap(8)) > 1 && lopsided.bend.added > 0 && stray(lopsided, powerMap(8)) <= 0.5
    && parabola.bend.added === 0 && parabola.bend.cost === FIRST_PASS,
  [stray(unit(), powerMap(8)), lopsided.bend, stray(lopsided, powerMap(8)), parabola.bend]);

// (the pass by a cut, bd.cut, on a polyline along [-1.12, 1.12] in segments of 0.16, which the branch cut of
// 0.1 Log(i (z - 0.08 + 0.5i)) crosses between 0 and 0.16: that segment is a jump the GPU drops, the pass's seed.
// The jump, bisected, is left out as the GPU leaves it: split as a stray, it would be split without end and the pass
// would stall. A 6 px bump 3/32 of the way along the next segment, 2.5 of its widths short of its first quarter point,
// turns a drawn piece 2.5 px though the quarter points show none: it is walked and split)
const cutAt = C(0.08, -0.5), jump = (z) => CX.add(z, CX.mul(C(0.1, 0), CX.log(CX.mul(C(0, 1), CX.sub(z, cutAt)))));
const bumpAt = 0.16 + 0.16 * 3 / 32, bumpW = C(0.01, 0);
const bump = (z) => {
  const x = CX.div(CX.sub(z, C(bumpAt, 0)), bumpW);
  return CX.add(jump(z), CX.mul(C(0, 6 / PX), CX.exp(CX.neg(CX.mul(x, x)))));
};
const along = () => [Object.assign(Array.from({ length: 15 }, (_, i) => [-1.12 + i * 0.16, 0]).flat(), { at: null })];
// (the points of polylines ps from x 0.16 to 0.32, the bump's segment and its splits)
const bumpSeg = (ps) => ps.map((p) => p.filter((x, k) => {
  const re = p[k - (k % 2)];
  return re >= 0.16 - 1e-12 && re <= 0.32 + 1e-12;
}));
const cutBend = () => Object.assign(bend(1 << 20), { cut: { bar: 2, K: 16, stride: 1, rounds: [{ i: 0 }] } });
const jumpOnly = Region.Lines.bendPolys(along(), [jump], { R: 2.5, maxInsert: 8192, bend: cutBend() });
check('by a cut, the jump the GPU drops is left out, not split as a stray: no split, not capped',
  jumpOnly.bend.added === 0 && jumpOnly.bend.capped === 0 && jumpOnly.bend.cutSeeds > 0, jumpOnly.bend);
// (a dropped piece that is no jump: a V of 20 (z - 0.25) + 14i sqrt((z - 0.25)^2 + 1e-6), its segment a jump at its own
// scale and its middle piece, [0.24, 0.26], one the jump test drops (38 px off a 120 px chord) whose halves both shrink
// (71 px each): continuous, so judged and split, not left out as a jump)
const vee = (z) => {
  const d = CX.sub(z, C(0.25, 0));
  return CX.add(CX.mul(C(20, 0), d), CX.mul(C(0, 14), CX.sqrt(CX.add(CX.mul(d, d), C(1e-6, 0)))));
};
const veed = Region.Lines.bendPolys(along(), [vee], { R: 2.5, maxInsert: 8192, bend: cutBend() });
check('by a cut, a dropped piece whose halves both shrink is continuous: judged and split, not left out',
  veed.bend.cutSeeds > 0 && veed.bend.added > 0, veed.bend);
const bumped = Region.Lines.bendPolys(along(), [bump], { R: 2.5, maxInsert: 8192, bend: cutBend() });
check('by a cut, a segment whose quarter points miss a bump turning a piece 2 px is walked and split to BEND_PX',
  stray(bumpSeg(along()), bump) > 2 && bumped.bend.added > 0 && stray(bumpSeg(bumped), bump) <= 0.5,
  [stray(bumpSeg(along()), bump), bumped.bend, stray(bumpSeg(bumped), bump)]);

// (the GPU's jump test, LINE_VS, and the splits' copy of it are one rule)
const vs = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'gl', '01-state-glsl-2d.js'), 'utf8');
const jm = vs.match(/len2\(qm - 0\.5 \* q0 - 0\.5 \* q1\) <= ([\d.]+) \* len \+ ([\d.]+) \* uDpr/);
check('LINE_VS\'s jump test is the one the splits judge (Lines.GPU_JUMP, GPU_JUMP_PX)',
  !!jm && +jm[1] === Region.Lines.GPU_JUMP && +jm[2] === Region.Lines.GPU_JUMP_PX, jm && [jm[1], jm[2]]);

// (the cut pass's events, bd.cut.ends: under H_u = z + 0.1 Log(i (z - c_u)), c_u = 0.08 + (0.13 u - 0.05) i, the cut's
// ray up from c_u crosses the polyline along [-1.12, 1.12] while u < 5/13 and leaves it after, where the image bends
// sharply beside c_u in a piece with no jump. Judged at u 0, 1/2 and 1 alone, no map is near the crossing's going:
// with the events, maps are added between 0 and 1/2 where it goes, and the pieces drawn stray less at every u)
const logAt = (c) => (z) => CX.add(z, CX.mul(C(0.1, 0), CX.log(CX.mul(C(0, 1), CX.sub(z, c)))));
const hAt = (u) => logAt(C(0.08, 0.13 * u - 0.05));
// (the farthest a drawn piece strays, the pieces LINE_VS's jump test drops left out, device px)
const drawnStray = (ps, map) => {
  let worst = 0;
  for (const p of ps) {
    for (let i = 2; i < p.length; i += 2) {
      const at = (f) => map(C(p[i - 2] + (p[i] - p[i - 2]) * f, p[i - 1] + (p[i + 1] - p[i - 1]) * f));
      for (let j = 0; j < M; j++) {
        const a = at(j / M), b = at((j + 1) / M), dx = b.re - a.re, dy = b.im - a.im, d2 = dx * dx + dy * dy;
        if (Region.Lines.cutJump(a, at((j + 0.5) / M), b, PX, 1)) continue;
        for (let q = 1; q < 16; q++) {
          const w = at((j + q / 16) / M);
          if (!(w.re >= win.x0 && w.re <= win.x1 && w.im >= win.y0 && w.im <= win.y1)) continue;
          const t = d2 > 0 ? Math.max(0, Math.min(1, ((w.re - a.re) * dx + (w.im - a.im) * dy) / d2)) : 0;
          worst = Math.max(worst, Math.hypot(w.re - a.re - t * dx, w.im - a.im - t * dy) * PX);
        }
      }
    }
  }
  return worst;
};
const eventBend = (ends, events) => {
  const b = bend(1 << 20);
  const cut = { bar: 2, K: 16, stride: 1, rounds: [{ i: 1 }], ends, events };
  return Object.assign(b, { views: [b.views[0], b.views[0], b.views[0]], cut });
};
const evEnds = (at) => [{ us: [0, 0.5, 1], is: [0, 1, 2], at }];
const evFs = (at) => [at(0), at(0.5), at(1)];
const sweepU = Array.from({ length: 41 }, (_, k) => k / 40);
const worstOver = (ps, at) => Math.max(...sweepU.map((u) => drawnStray(ps, at(u))));
const noEv = Region.Lines.bendPolys(along(), evFs(hAt), { R: 2.5, maxInsert: 8192, bend: eventBend() });
const withEv = Region.Lines.bendPolys(along(), evFs(hAt), { R: 2.5, maxInsert: 8192,
  bend: eventBend(evEnds(hAt), { cap: 32, floor: 1 / 2560, budget: 1 << 20 }) });
check('by a cut, a crossing that leaves the polyline between judged maps: maps are added where it goes, and the pieces '
  + 'drawn stray at most BEND_PX at 41 u of [0, 1] (more than 2 px without them)',
  worstOver(noEv, hAt) > 2 && withEv.bend.cutEvMaps > 0 && withEv.bend.cutEvMaps <= 32 && worstOver(withEv, hAt) <= 0.5,
  [worstOver(noEv, hAt), worstOver(withEv, hAt), withEv.bend]);
// (a crossing that comes and goes again and again between two judged maps, c_u's height -0.02 cos(22 pi u): the
// events' bisection stops at its cap of maps, and counts the events it leaves)
const wAt = (u) => logAt(C(0.08, -0.02 * Math.cos(22 * Math.PI * u)));
const many = Region.Lines.bendPolys(along(), evFs(wAt), { R: 2.5, maxInsert: 8192,
  bend: eventBend(evEnds(wAt), { cap: 3, floor: 1 / 2560, budget: 1 << 20 }) });
check('by a cut, a crossing that comes and goes between two judged maps more often than the maps\' cap allows: the '
  + 'events stop at the cap and count the ones left', many.bend.cutEvMaps === 3 && many.bend.cutEvLeft > 0
  && many.bend.capped === 0, many.bend);

console.log(`${n - bad}/${n} line bend checks passed`);
if (bad) process.exit(1);
