// Natural paths (funcs.js, 2026-10-22): every step's homotopy H_t is analytic for each t (Cauchy-Riemann off its
// cuts), H_0 = id and H_1 = f exactly, continuous at both ends (including the tiny t of the first frames, where the
// series replace the cancelling forms), Joukowski closes the unit circle onto [-1, 1], the inverse Joukowski paths end
// on their branch, the rational zoom path never degenerates (no zero meets a pole: (z - 1)/(z - 2) collapses the plane
// to a point at t = 0.38 under the roots formula with a pole flying in), custom formulas are recognised, and the
// zeros-and-poles helper agrees with the catalog. Run: node test/t_natpaths.js
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
const F = require('../src/funcs.js');
const Recognize = require('../src/recognize.js');
// a build with Recognize declining (its guard refusing a reading): the formula's own path, the page's fallback. Only on
// a formula's first build: a reading is cached by the formula
const noRec = (f) => { const chain = Recognize.chain; Recognize.chain = () => null; try { return f(); } finally { Recognize.chain = chain; } };
const { C } = CX;
let checks = 0, failed = 0;
const check = (name, cond, got) => { checks++; if (!cond) { failed++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pts = Array.from({ length: 80 }, () => C(rnd() * 5 - 2.5, rnd() * 5 - 2.5));
const S = (type, params = {}) => F.build({ type, params: Object.assign(F.defaults(type), params) });
const rel = (a, b) => CX.abs(CX.sub(a, b)) / (1 + CX.abs(b));

const TYPES = ['sin', 'cos', 'tan', 'sinh', 'cosh', 'tanh', 'arcsin', 'arccos', 'arctan', 'arsinh', 'arcosh', 'artanh', 'joukowski', 'exp', 'log'];
const STEPS = TYPES.map((t) => [t, S(t)]).concat([
  ['ijouk exterior', S('ijouk', { branch: 'exterior' })], ['ijouk interior', S('ijouk', { branch: 'interior' })],
  ['poly z^3 - z', S('poly')], ['poly (z-1)(z-2)(z+3i)', S('poly', { co: '1, -3+3i, 2-9i, 6i' })],
  ['rational default', S('rational')], ['rational (z-2)/(z-1)', S('rational', { p: '1, -2', q: '1, -1' })], ['rational (z-1)/(z-2)', S('rational', { p: '1, -1', q: '1, -2' })],
  ['rational 1/(z^2+1)', S('rational', { p: '1', q: '1, 0, 1' })], ['custom cos z', S('custom', { expr: '\\cos z' })], ['custom rational', S('custom', { expr: '\\frac{z^2-1}{z^2+1}' })],
  ['custom e^z', S('custom', { expr: 'e^{z}' })], ['custom log z cut 90', S('custom', { expr: '\\log z', cut: 90 })], ['custom z^{-7}, Recognize declining', noRec(() => S('custom', { expr: 'z^{-7}' }))],
]);

// (a) the ends, exact; (b) continuity at the ends (t = 1e-7, 1 - 1e-7) and at the first frames (t = 4e-6);
// (c) analytic at t = 0.3, 0.5, 0.8 (CR by central differences, away from cuts: a jump makes both sides disagree)
for (const [name, b] of STEPS) {
  check(`${name}: built`, !b.error && typeof b.hom === 'function', b.error);
  if (b.error) continue;
  check(`${name}: a natural path (not the straight line)`, !!b.nat || ['exp', 'log'].includes(name), b.nat);
  let e0 = 0, e1 = 0, c0 = 0, c1 = 0, cr = 0, n = 0;
  for (const z of pts) {
    const f = b.f(z);
    if (!CX.isFin(f) || CX.abs(f) > 1e6) continue;
    e0 = Math.max(e0, CX.abs(CX.sub(b.hom(0)(z), z)));
    e1 = Math.max(e1, rel(b.hom(1)(z), f));
    c0 = Math.max(c0, rel(b.hom(4e-6)(z), z), rel(b.hom(1e-7)(z), z));
    c1 = Math.max(c1, rel(b.hom(1 - 1e-7)(z), f));
    for (const t of [0.3, 0.5, 0.8]) {
      const H = b.hom(t), h = 1e-6;
      const fx = CX.scale(CX.sub(H(C(z.re + h, z.im)), H(C(z.re - h, z.im))), 1 / (2 * h));
      const fy = CX.scale(CX.sub(H(C(z.re, z.im + h)), H(C(z.re, z.im - h))), 1 / (2 * h));
      if (!CX.isFin(fx) || !CX.isFin(fy) || CX.abs(fx) > 1e5) continue;
      n++;
      if (CX.abs(CX.sub(fy, CX.mul(C(0, 1), fx))) > 1e-4 * (1 + CX.abs(fx))) cr++;
    }
  }
  check(`${name}: H_0 = id`, e0 === 0, e0);
  check(`${name}: H_1 = f`, e1 < 1e-15, e1);
  check(`${name}: continuous at t = 0 (first frames)`, c0 < 1e-4, c0);
  check(`${name}: continuous at t = 1`, c1 < 1e-5, c1);
  // (a point next to a cut fails CR: at most a few of the samples)
  check(`${name}: analytic (Cauchy-Riemann)`, cr <= Math.max(2, 0.04 * n), { cr, n });
}

// (d) Joukowski: the unit circle closes onto [-1, 1] continuously (a lens through +-1), exterior stays outside
const J = S('joukowski');
let prevIm = Infinity, mono = true;
for (const t of [0.1, 0.3, 0.5, 0.7, 0.9, 0.99, 0.999999]) {
  let mx = 0;
  for (let k = 1; k < 64; k++) { const w = J.hom(t)(C(Math.cos(k * Math.PI / 64), Math.sin(k * Math.PI / 64))); mx = Math.max(mx, Math.abs(w.im)); }
  if (!(mx < prevIm)) mono = false;
  prevIm = mx;
}
check('Joukowski: the circle flattens monotonically onto [-1, 1]', mono && prevIm < 1e-5, prevIm);
check('Joukowski: +-1 fixed for every t', [0.2, 0.6].every((t) => rel(J.hom(t)(C(1, 0)), C(1, 0)) < 1e-12 && rel(J.hom(t)(C(-1, 0)), C(-1, 0)) < 1e-12));
check('Joukowski: large z keeps its digits (z/(1+t))', rel(J.hom(0.5)(C(1e9, -3e8)), CX.scale(C(1e9, -3e8), 1 / 1.5)) < 1e-9);
// (e) inverse Joukowski: just before t = 1 on the right branch everywhere (Re z < 0 too)
for (const br of ['exterior', 'interior']) {
  const b = S('ijouk', { branch: br });
  let e = 0;
  for (const z of pts) if (Math.abs(z.im) > 1e-3) e = Math.max(e, rel(b.hom(1 - 1e-9)(z), b.f(z)));
  check(`inverse Joukowski ${br}: ends on its branch`, e < 1e-6, e);
}
// (f) the rational zoom path never degenerates: |H_t'| > 0 at generic points for every t (a zero meeting a pole
// would make H_t constant)
for (const [p, q] of [['1, -2', '1, -1'], ['1, -1', '1, -2'], ['1, 0, -1', '1, 0, 1'], ['1', '1, 0, 1'], ['2, 1', '1, 0, 0, -1']]) {
  const b = S('rational', { p, q });
  let worst = Infinity;
  for (let i = 1; i < 100; i++) {
    const t = i / 100, H = b.hom(t), z = C(0.31, 0.47), h = 1e-6;
    const d = CX.abs(CX.scale(CX.sub(H(C(z.re + h, z.im)), H(C(z.re - h, z.im))), 1 / (2 * h)));
    worst = Math.min(worst, d);
  }
  check(`rational ${p} / ${q}: never constant`, worst > 1e-3, worst);
}
// (g) polynomials: the zoom path (a real centre with f'(p) > 0 for real coefficients: the path commutes with
// conjugation), the power path for a (z - c)^n, as the z^n step
const dH = (H, z) => CX.scale(CX.sub(H(C(z.re + 1e-6, z.im)), H(C(z.re - 1e-6, z.im))), 1 / 2e-6);
const conjSym = (b, t, zs) => zs.every((z) => rel(b.hom(t)(CX.conj(z)), CX.conj(b.hom(t)(z))) < 1e-12);
const P3 = S('poly', { co: '1, -3+3i, 2-9i, 6i' });
check('poly: the zoom path', P3.nat.kind === 'ratzoom' && P3.nat.dq === 0, P3.nat);
for (const co of ['1, 0, 1', '1, 0, -1, 0', '1, -2, 0', '1, -4, 3']) {
  const b = S('poly', { co });
  check(`poly ${co}: a real centre, f'(p) > 0, conjugation-symmetric`, b.nat.kind === 'ratzoom' && b.natData.p.im === 0 && b.natData.lam.re > 0 && [0.3, 0.5, 0.8].every((t) => conjSym(b, t, pts.slice(0, 20))), b.natData && b.natData.p);
}
// the default z^3 - z: H_0.5'(0) != 0
check('poly z^3 - z: H_0.5\'(0) != 0', CX.abs(dH(S('poly').hom(0.5), C(0, 0))) > 0.1);
// (z - 1)(z - 3): one critical point, p + (2 - p)/t, never a double zero at a generic t
const P13 = S('poly', { co: '1, -4, 3' });
check('poly (z-1)(z-3): H_t\' vanishes only at p + (2 - p)/t', [0.268, 0.5, 0.8].every((t) => { const c = CX.add(P13.natData.p, CX.scale(CX.sub(C(2, 0), P13.natData.p), 1 / t)); return CX.abs(dH(P13.hom(t), c)) < 1e-5 && CX.abs(dH(P13.hom(t), C(0.2679, 0))) > 1e-3; }));
// (a custom z^n is Recognize's catalog step z^n: a chain of that one step)
for (const [name, b] of [['poly 1, 0, 0', S('poly', { co: '1, 0, 0' })], ['custom z^2', S('custom', { expr: 'z^2' })], ['custom z^3', S('custom', { expr: 'z^{3}' })]]) {
  const n = name.endsWith('3') ? 3 : 2, pw = S('pown', { n });
  check(`${name}: the power path of z^${n}`, b.nat && b.nat.kind === (name.startsWith('custom') ? 'chain' : 'pow') && pts.every((z) => rel(b.hom(0.4)(z), pw.hom(0.4)(z)) < 1e-12), b.nat);
}
const Pc = S('poly', { co: '2, -4, 2' });
check('poly 2(z-1)^2: the power path about 1', Pc.nat.kind === 'pow' && rel(Pc.hom(0.5)(C(3, 1)), CX.add(C(0.5, 0), CX.mul(C(Math.SQRT2, 0), CX.pow(C(2, 1), C(1.5, 0), Math.PI, 0)))) < 1e-12);
// (g2) cos: the strip 0 < Re z < pi (arccos's range) never folds: |H_t'| > 0 on it for every t, and the pairs that the
// old path about -pi/2 sent to one point stay apart
const CO = S('cos');
let mcos = Infinity;
for (const t of [0.2, 0.4, 0.5, 0.7, 0.9, 0.99]) for (let i = 1; i < 30; i++) for (let j = -9; j <= 9; j++) mcos = Math.min(mcos, CX.abs(dH(CO.hom(t), C((i / 30) * Math.PI, j / 10))));
check('cos: |H_t\'| > 0 on (0, pi) x (-1, 1) for every t', mcos > 0.05, mcos);
check('cos: the old fold pairs stay apart', [0.4, 0.5, 0.7, 0.9].every((t) => { const zc = Math.PI / (2 * t) - Math.PI / 2, d = C(0.3, 0.2); return CX.abs(CX.sub(CO.hom(t)(CX.add(C(zc, 0), d)), CO.hom(t)(CX.sub(C(zc, 0), d)))) > 0.05; }));
// (g3) Joukowski on the disk: continuous across (-1, 1) and injective (pairs of disk points stay apart)
const JD = S('joukowski');
check('Joukowski: no tear across (-1, 1) inside the disk', [0.3, 0.5, 0.8].every((t) => [-0.6, 0, 0.5].every((x) => CX.abs(CX.sub(JD.hom(t)(C(x, 1e-9)), JD.hom(t)(C(x, -1e-9)))) < 1e-6)));
check('Joukowski: the disk points the principal branch overlapped stay apart', CX.abs(CX.sub(JD.hom(0.5)(C(-0.2723, -0.4193)), JD.hom(0.5)(C(-0.3405, 0.6683)))) > 0.05);
let mjd = Infinity;
for (const t of [0.3, 0.5, 0.8]) for (let r = 0.05; r < 0.95; r += 0.1) for (let k = 0; k < 24; k++) mjd = Math.min(mjd, CX.abs(dH(JD.hom(t), C(r * Math.cos(k * Math.PI / 12), r * Math.sin(k * Math.PI / 12)))));
check('Joukowski: |H_t\'| > 0 on the disk', mjd > 1e-3, mjd);
check('Joukowski: H_t(0) is finite for t < 1 (the pole arrives at t = 1)', CX.isFin(JD.hom(0.9)(C(0, 0))));
// (h) all at once = the composition of the paths at one t; its ends are id and F
const chain = [S('joukowski'), S('cos'), S('rational')];
const allAt = (t) => (z) => chain.reduce((w, b) => b.hom(t)(w), z);
const Fz = (z) => chain.reduce((w, b) => b.f(w), z);
check('all at once: H_0 = id, H_1 = F', pts.every((z) => CX.abs(CX.sub(allAt(0)(z), z)) === 0 && (!CX.isFin(Fz(z)) || rel(allAt(1)(z), Fz(z)) < 1e-14)));
// (i) the same map deforms the same way however it is entered (degree 1: the Moebius group; c J: the Joukowski
// path; z^n: the power path), and any analytic formula gets a natural path
const same = (b1, b2, ts = [0.3, 0.6]) => ts.every((t) => pts.every((z) => { const u = b1.hom(t)(z), v = b2.hom(t)(z); return !CX.isFin(v) || CX.abs(v) > 1e6 || rel(u, v) < 1e-9; }));
check('custom 1/z = the recip step', S('custom', { expr: '\\frac{1}{z}' }).nat.kind === 'chain' && same(S('custom', { expr: '\\frac{1}{z}' }), S('recip')));
check('rational (z-1)/(z-2) = the Moebius step', same(S('rational', { p: '1, -1', q: '1, -2' }), S('mobius', { a: '1', b: '-1', c: '1', d: '-2' })));
check('custom (z+1/z)/2 = the Joukowski step', same(S('custom', { expr: '\\frac{1}{2}\\left(z+\\frac{1}{z}\\right)' }), S('joukowski')));
const R2 = S('rational');
check('default rational (z^2+1)/z = 2J: the Joukowski path times 2^t, conjugation-symmetric outside the disk (the disk branch puts the cut on the lower semicircle)', R2.nat.kind === 'jouk' && [0.3, 0.5].every((t) => conjSym(R2, t, pts.slice(0, 30).filter((z) => CX.abs(z) > 1.05))) && rel(R2.hom(0.5)(C(2, 1)), CX.scale(JD.hom(0.5)(C(2, 1)), Math.SQRT2)) < 1e-12);
// (Recognize writes the first ones as catalog steps, e^{2z} as 2z then exp: the chain of their paths; the others keep
// the generic zoom)
for (const e of ['e^{2z}', '\\sin(2z)', '2\\sin z', '\\cos z+1', '\\sqrt{z}', 'z^{1/2}']) {
  const b = S('custom', { expr: e });
  check(`custom ${e}: the chain of its catalog steps, conjugation-symmetric for a real map`, b.nat && b.nat.kind === 'chain' && conjSym(b, 0.5, pts.slice(0, 20).filter((z) => Math.abs(z.im) > 0.05)), b.nat);
}
for (const e of ['\\sin(2z)+z', 'z\\,e^{z}']) {
  const b = S('custom', { expr: e });
  check(`custom ${e}: a natural path (the generic zoom), real centre for a real map`, b.nat && b.nat.kind === 'gzoom' && b.natData.p.im === 0 && conjSym(b, 0.5, pts.slice(0, 20).filter((z) => Math.abs(z.im) > 0.05)), b.nat);
}
check('custom sqrt z = the square root step', same(S('custom', { expr: '\\sqrt{z}' }), S('root', { n: 2 })));
// (1/z^7: z^{-7} itself is built above with Recognize declining)
check('custom 1/z^7 = the power step z^{-7}', same(S('custom', { expr: '\\frac{1}{z^{7}}' }), S('pown', { n: -7 }), [1e-7, 4e-6, 0.3, 0.6, 1 - 1e-7]));
const zp = F.zerosPolesNat(C(1, 0), [C(2, 0)], [C(1, 0)], (z) => CX.div(CX.sub(z, C(2, 0)), CX.sub(z, C(1, 0))));
check('zeros and poles of degree 1: the Moebius path of the rational step', zp.nat.kind === 'mob' && same(zp, S('rational', { p: '1, -2', q: '1, -1' })));
// (j) captions: every catalog step names its path; the fallback says it is a straight line and why
for (const t of Object.keys(F.DEFS)) {
  const b = S(t);
  if (b.error || b.op === 'deriv') continue;
  const r = b.homTex ? b.homTex('z') : null;
  check(`${t}: a caption phrase`, !!r && typeof r.tex === 'string' && r.tex.length > 10, r);
}
const cst = S('poly', { co: '3' });
check('a constant: the straight line, said so', !cst.nat && /straight-line/.test(cst.homTex('z').tex) && /no natural path/.test(cst.homTex('z').tex));
const odd = S('custom', { expr: '\\overline{z}+z' });
check('a formula that is not analytic: the straight line, said so', !odd.nat && /not analytic/.test(odd.homTex('z').tex), odd.homTex && odd.homTex('z').tex);
// an analytic formula with no usable zoom centre (genericZoomNat null: |f'| < 10⁻⁶ everywhere) is analytic: the caption says why, not "not analytic"
// (Recognize declining: the page writes it as sin then a Möbius map, the chain of their paths, below)
const nop = noRec(() => S('custom', { expr: '10^{-8}\\sin(z)' }));
check('an analytic formula with no zoom centre: the straight line, said why', !nop.nat && /no usable point to zoom about/.test(nop.homTex('z').tex) && !/not analytic/.test(nop.homTex('z').tex), nop.homTex && nop.homTex('z').tex);
check('10^{-9} sin z on the page: the chain of sin and the Möbius map', (S('custom', { expr: '10^{-9}\\sin z' }).nat || {}).kind === 'chain');
// all at once (finding: one letter, two meanings): the caption names f_k and p_k when asked
const rt = S('rational', { p: '1, 0, -1', q: '1, 0, 1' }).homTex('u', { f: 'f_{2}', p: 'p_{2}' }).tex, ct = S('cosh').homTex('u', { p: 'p_{1}' }).tex;
check('captions take the names f_k, p_k', /zoom/.test(rt) && !/[^_]f\(|[(+]p[)+-]/.test(rt.replace(/f_\{2\}/g, 'F').replace(/p_\{2\}/g, 'P')) && /p_\{1\}=/.test(ct), { rt, ct });
// the zoom caption's t0 (1e-3 for these formulas, up to 0.5 where the series are needed longer) prints with enough
// places to read as itself, never as "t=0"; in Russian and Italian with the decimal comma, as the stand-in below prints it
{
  const caption = () => S('custom', { expr: 'e^{z}+z' }).homTex('z').tex;
  const t0Of = (s) => /below \$t=([^$]*)\$/.exec(s);
  const one = t0Of(caption());
  check('zoom caption: t0 = 0.001 reads below $t=0.001$', !!one && one[1] === '0.001', one);
  const { comma, texNum } = I18N;
  I18N.comma = () => true; I18N.texNum = (x) => String(x).replace('.', '{,}');
  const ru = t0Of(caption());
  I18N.comma = comma; I18N.texNum = texNum;
  check('zoom caption: t0 = 0.001 with the decimal comma reads 0{,}001', !!ru && ru[1] === '0{,}001', ru);
  check('zoom caption: the 1.25 steps of t0 keep their places and drop no zeros', [0.00125, 0.0125, 0.01, 0.5].map((x) => CX.texNum(x, 4)).join(' ') === '0.0013 0.0125 0.01 0.5', [0.00125, 0.0125, 0.01, 0.5].map((x) => CX.texNum(x, 4)));
}
// (k) gate r1: a zoom centre lies off every cut of the formula, also where two cuts cancel (sqrt(z-1) sqrt(z+1) with
// the cut at 0 is analytic on (1, inf), but a point within float32 rounding of p = 2 put the factors on different sides)
for (const cut of [0, 360, 180, 90]) {
  const b = S('custom', { expr: '(z-1)^{1/2}(z+1)^{1/2}', cut });
  const p = b.natData && b.natData.p, th = (cut * Math.PI) / 180;
  const offAll = !!p && [-1, 1].every((s) => {
    const w = CX.add(p, C(s, 0));
    const d = Math.abs((((Math.atan2(w.im, w.re) - th) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
    return CX.abs(w) > 0 && Math.min(d, 2 * Math.PI - d) >= 1e-3;
  });
  // each factor continuous within float32 rounding of p, so a GPU point next to p takes the CPU's sides
  const eps = 1e-7 * (1 + (p ? CX.abs(p) : 0));
  const cont = !!p && [-1, 1].every((s) => Array.from({ length: 8 }, (_, k) => C(Math.cos((k * Math.PI) / 4) * eps, Math.sin((k * Math.PI) / 4) * eps)).every((u) => {
    const a = CX.powReal(CX.add(p, C(s, 0)), 0.5, th), c = CX.powReal(CX.add(CX.add(p, u), C(s, 0)), 0.5, th);
    return CX.abs(CX.sub(a, c)) < 1e-3;
  }));
  check(`custom sqrt(z-1)sqrt(z+1) cut ${cut}: a generic zoom about a centre off both cuts`, b.nat && b.nat.kind === 'gzoom' && offAll && cont, p);
}
// the GPU's form above degree 24: u (q0 P[p,x] - p0 Q[p,x]) / n1 by synthetic division equals u N(e) of the CPU
{
  const quot = (cs, p, x) => { let b = C(0, 0), r = C(0, 0); for (let k = 0; k < cs.length - 1; k++) { b = CX.add(CX.mul(b, p), cs[k]); r = CX.add(CX.mul(r, x), b); } return r; };
  const horner = (cs, x) => cs.reduce((a, c) => CX.add(CX.mul(a, x), c), C(0, 0));
  const co = Array.from({ length: 31 }, () => C(rnd() * 2 - 1, rnd() * 2 - 1)), qo = Array.from({ length: 4 }, () => C(rnd() * 2 - 1, rnd() * 2 - 1));
  for (const [name, P, Q] of [['poly degree 30', co, [C(1, 0)]], ['rational 30/3', co, qo], ['rational 3/30', qo, co]]) {
    const d = F.ratZoomData(P, Q);
    let worst = d && d.n1 && d.p0 ? 0 : Infinity;
    if (worst === 0) for (const e of [C(1e-6, 2e-7), C(0.01, -0.003), C(0.4 * d.rN, 0.1 * d.rN)]) {
      const x = CX.add(d.p, e);
      const dd = CX.div(CX.sub(CX.mul(d.q0, quot(d.P, d.p, x)), CX.mul(d.p0, quot(d.Q, d.p, x))), d.n1);
      worst = Math.max(worst, rel(dd, horner(d.N, e)));
    }
    check(`${name}: the divided-difference form of N`, d && worst < 1e-9, worst);
  }
}

// the zeta step's straight-line homotopy asks ζ at the sameVal points frame after frame (an outline's samples, only t
// moving): once the table is allocated (after its first 512 calls) a pass over the sameVal points calls ζ for the slots
// that collided only, and every answer is the uncached one
{
  const zeta = CX.zeta;
  let calls = 0;
  CX.zeta = (z) => { calls++; return zeta(z); };
  const b = S('zeta');
  CX.zeta = zeta;
  const zpts = [];
  for (let i = 0; i < 3000; i++) zpts.push(CX.C(-2 + 6 * Math.sin(i * 0.37) + 0.001 * i, 30 * Math.cos(i * 1.13)));
  zpts.push(CX.C(0, 0), CX.C(-0, 0), CX.C(0, -0), CX.C(NaN, 1), CX.C(Infinity, 0));
  const ref = (t, z) => { const w = zeta(z); return CX.C((1 - t) * z.re + t * w.re, (1 - t) * z.im + t * w.im); };
  const sameVal = (a, c) => Object.is(a.re, c.re) && Object.is(a.im, c.im) || (Number.isNaN(a.re) && Number.isNaN(c.re)) || (Number.isNaN(a.im) && Number.isNaN(c.im));
  let wrong = 0;
  const pass = (t) => { const H = b.hom(t); const c0 = calls; for (const z of zpts) if (!sameVal(H(z), ref(t, z))) wrong++; return calls - c0; };
  const first = pass(0.3), second = pass(0.4), third = pass(0.5);
  check('the zeta homotopy: its values are the uncached ones at every frame', wrong === 0, wrong);
  check('the zeta homotopy: later frames at the sameVal points call zeta for a small share of them', first === zpts.length && second < 0.3 * zpts.length && third < 0.1 * zpts.length, { first, second, third });
}

// An exponent a with Re a < 0 and an imaginary part glides in two phases, as a real one does (NatPaths.powaHom): for t < 1/2
// z^{1 + (-a - 1) 2t} on the step's branch, then the elliptic Möbius arc to 1/w on z^-a, ending on z^a. At t = 2/3, where
// the one-phase exponent 1 + (a - 1) t has real part 0 for a = -1/2 + i/2 (its map z^(i/3) folds the plane onto a ring, with
// |w| = e^(-arg z / 3) whatever |z| is), |H(z)| still follows |z| along a ray
{
  const PI = Math.PI;
  for (const al of ['-0.5+0.5i', '-1.5-0.3i']) {
    const b = S('powa', { alpha: al }), alpha = b.vals.alpha;
    const e = CX.neg(alpha), ray = [0.3, 0.7, 1.6, 2.4].map((r) => C(r * Math.cos(0.9), r * Math.sin(0.9)));
    check(`z^(${al}): its glide is two-phase`, !!(b.twoPhase && b.twoPhase()), null);
    let p1 = 0, end = 0, jump = 0;
    for (const z of pts) {
      for (const t of [0.1, 0.25, 0.4]) {
        const sv = CX.add(C(1, 0), CX.scale(CX.sub(e, C(1, 0)), 2 * t)), w = b.hom(t)(z), want = CX.pow(z, sv, PI, 0);
        if (CX.isFin(want) && !(rel(w, want) < 1e-12)) p1++;
      }
      const f1 = b.hom(1)(z), f = b.f(z);
      if (CX.isFin(f) && !(rel(f1, f) < 1e-9)) end++;
      const lo = b.hom(0.5 - 1e-9)(z), hi = b.hom(0.5 + 1e-9)(z);
      if (CX.isFin(lo) && !(rel(lo, hi) < 1e-6)) jump++;
    }
    check(`z^(${al}): for t < 1/2 the glide is z^(1 + (-a - 1) 2t) on the principal branch`, p1 === 0, p1);
    check(`z^(${al}): at t = 1 the glide is z^a`, end === 0, end);
    check(`z^(${al}): the glide is continuous at t = 1/2`, jump === 0, jump);
    const m = ray.map((z) => CX.abs(b.hom(2 / 3)(z)));
    check(`z^(${al}): at t = 2/3 |H(z)| changes along a ray from 0 (no fold onto a ring)`, Math.max(...m) / Math.min(...m) > 1.5, m);
  }
}

// the generic zoom's series at p (gzNear), which the GPU sums near p in place of f(x) - f(p) (#2981): Γ's at p = 2 is
// Γ's Taylor series there (mpmath's, divided by Γ'(2)) and reaches |e| 0.5; each one matches f to float32 rounding
// over |e| < rN, and rN stays inside the disc where f is analytic (Γ's pole at 0, the branch point 1 of √(z-1)√(z+1))
{
  const GAMMA2 = [1, 0.974114450883147, 0.192951612618492, 0.175619114970807, -0.000631485243375524, 0.0263823533469687, -0.00674728362509211, 0.00497637487019801, -0.00217504236199238, 0.00115990213002656, -0.000569892060375724, 0.000287791662157139];
  const g = F.natData(S('gamma'));
  check('gzNear: Γ has the series about p = 2', !!g.N && g.N.length === F.GZ_NEAR, g.N && g.N.length);
  const off = g.N ? Math.max(...GAMMA2.map((c, j) => CX.abs(CX.sub(g.N[g.N.length - 1 - j], C(c, 0))))) : Infinity;
  check("gzNear: Γ's coefficients are its Taylor series' at 2 (to 1e-8)", off < 1e-8, off);
  check('gzNear: Γ series reaches |e| 0.5, inside its pole at 0 (distance 2)', g.rN >= 0.5 && g.rN < 2, g.rN);
  const steps = [['gamma', S('gamma'), 2], ['sqrt(z-1)sqrt(z+1)', noRec(() => S('custom', { expr: '\\sqrt{z-1}\\sqrt{z+1}' })), 1]];
  for (const [name, b, R] of steps) {
    const d = F.natData(b), f = (z) => b.f(z);
    if (!check(`gzNear: ${name} has a series`, b.nat && b.nat.kind === 'gzoom' && !!d.N, b.nat)) continue;
    check(`gzNear: ${name}'s rN is inside the distance ${R} to its nearest singularity`, d.rN > 0 && d.rN < R, d.rN);
    const lam = CX.exp(d.ll), fp = d.fp;
    let worst = 0;
    for (const q of [0.25, 0.6, 0.95]) {
      for (let k = 0; k < 24; k++) {
        const e = C(q * d.rN * Math.cos((k * Math.PI) / 12 + 0.1), q * d.rN * Math.sin((k * Math.PI) / 12 + 0.1));
        const sum = CX.mul(lam, CX.mul(e, d.N.reduce((a, c) => CX.add(CX.mul(a, e), c), C(0, 0))));
        worst = Math.max(worst, CX.abs(CX.sub(sum, CX.sub(f(CX.add(d.p, e)), fp))) / (CX.abs(lam) * CX.abs(e)));
      }
    }
    check(`gzNear: ${name}'s series matches f to 4e-7 of |λ e| over |e| < rN`, worst < 4e-7, worst);
  }
}

// gzNear's fail path: where no circle about p gives a series that matches f, there is none, and the GPU's path takes the
// quotient everywhere (its rN cell 0), not wrong values: a pole closer to p than the smallest circle tried, and an f
// with no finite value off p
{
  const { NatPaths } = require('../src/natpaths.js'), { GLSLRev } = require('../src/glslrev.js');
  const a = C(2e-4, 1e-4), pole = (z) => CX.div(C(1, 0), CX.sub(z, a)), p0 = C(0, 0);
  const lamPole = CX.neg(CX.div(C(1, 0), CX.mul(a, a)));
  check('gzNear: a pole nearer p than every circle tried gives no series', NatPaths.gzNear(pole, p0, pole(p0), lamPole, false) === null);
  const lone = (z) => (z.re === 0 && z.im === 0 ? C(1, 0) : C(NaN, NaN));
  check('gzNear: an f with no finite value off p gives no series', NatPaths.gzNear(lone, p0, C(1, 0), C(1, 0), false) === null);
  // (the float32 guard: z + 1000 z³ about 0 would reach rN 0.25 by its tail, where Σ |N_j| rN^j is 63.5 and the GPU's
  // Horner sum would cancel; its rN is halved until the sum is GZ_SUM or less. Γ's is far inside it)
  const mag = (d) => d.N.reduce((s, c) => s * d.rN + CX.abs(c), 0), cub = NatPaths.gzNear((z) => CX.add(z, CX.scale(CX.mul(z, CX.mul(z, z)), 1000)), p0, p0, C(1, 0), true);
  check('gzNear: the float32 guard keeps Σ |N_j| rN^j at most GZ_SUM (z + 1000 z³)', !!cub && mag(cub) <= NatPaths.GZ_SUM && cub.rN < 0.25, cub && { rN: cub.rN, sum: mag(cub) });
  check("gzNear: Γ's series is inside the guard", mag(F.natData(S('gamma'))) <= NatPaths.GZ_SUM, mag(F.natData(S('gamma'))));
  let cells = 0;
  const A = { cell: () => { const c = cells++; return { c, v: `c${c}`, x: `c${c}.x`, y: `c${c}.y` }; } }, put = [];
  const plan = GLSLRev.gzoomPlan('F', A, '', F.GZ_NEAR, () => ({ p: C(2, 0), fp: C(1, 0), ll: C(-0.86, 0), t0: 1e-3, N: null, rN: 0 }));
  plan.write((c, re, im) => put.push([c, re, im]), null);
  const g = put.find((x) => x[0] === 3);
  check("gzoomPlan: with no series its rN cell is 0, so the GPU's near test |e| < rN is never taken", !!g && g[2] === 0 && put.length === 4 + F.GZ_NEAR, put.slice(0, 5));
  check('gzoomPlan: the near form sits behind that test', /cx_abs\(e\) < c3\.y/.test(plan.h), plan.h.slice(0, 200));
}

console.log(`\n${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
