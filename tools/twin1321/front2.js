// CPU twin, rvC's split (#1321): the walker's members (today / + pole seeds / + asymptotic seeds / + 4 x 4 grid and poles)
// against a dense reference R0, the K = Kraw(alpha) front members composited at the examples' opacity, visible differences only.
// A measurement for #1321, not a test: kept on its own branch. The table on the issue is
//   PER=2 GA=0.75 node tools/twin1321/front2.js zeta,gamma 0.25,0.5,0.75
// (one JSON line per step and t: per seed set, walkerMiss and refMiss of 288 pixels and the seeds per pixel; DUMP=<set> lists the missed
// front roots; the dense reference is cached in TWIN_CACHE, the system's temporary folder by default)
const W = process.env.WT || require('path').join(__dirname, '..', '..');
global.CX = require(W + '/src/cx.js'); global.Expr = require(W + '/src/parse.js'); global.Funcs = require(W + '/src/funcs.js'); global.Region = require(W + '/src/region.js');
const Inverse = require(W + '/src/inverse.js'), fs = require('fs');
const { C, add, sub, mul, div, abs, scale, exp, log } = CX;
const St = (type) => ({ type, params: Funcs.defaults(type), on: true });
const CASES = { zeta: { view: { cx: 0.5, cy: 19.5, s: 40 } }, gamma: { view: { cx: -1.5, cy: 0, s: 60 } } };
const PW = +(process.env.PW || 848), PH = +(process.env.PH || 664), ALPHA = 0.85, K = Inverse.Kraw(ALPHA), LOOK_TOL = 3, SAME = 1e-6, IT = 14;
const which = (process.argv[2] || 'zeta,gamma').split(','), TS = (process.argv[3] || '0.25,0.5,0.75').split(',').map(Number);
const CACHE = (process.env.TWIN_CACHE || require('os').tmpdir()) + '/' + `/ref0_${process.env.PW || 848}x${process.env.PH || 664}.json`, cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
const LN2PI = Math.log(2 * Math.PI);
// Stirling's log Gamma(s), analytic off the negative axis (Re s > 0 here, shifted up by 6 for accuracy)
function lgS(s) {
  let acc = C(0, 0), x = s;
  for (let i = 0; i < 6; i++) { acc = add(acc, log(x)); x = add(x, C(1, 0)); }
  const ix = CX.inv(x), ix2 = mul(ix, ix);
  const st = add(sub(mul(sub(x, C(0.5, 0)), log(x)), x), add(C(0.5 * LN2PI, 0), mul(ix, sub(C(1 / 12, 0), mul(ix2, sub(C(1 / 360, 0), scale(ix2, 1 / 1260)))))));
  return sub(st, acc);
}
for (const id of which) {
  const v = CASES[id].view, win = { x0: v.cx - PW / 2 / v.s, x1: v.cx + PW / 2 / v.s, y0: v.cy - PH / 2 / v.s, y1: v.cy + PH / 2 / v.s };
  const b = Funcs.build(St(id)), c0 = C((win.x0 + win.x1) / 2, (win.y0 + win.y1) / 2), R = Math.hypot(win.x1 - win.x0, win.y1 - win.y0) / 2, rs = R / 8;
  const GW = +(process.env.GW || 0.75), gwin = { x0: c0.re - GW * (win.x1 - win.x0), x1: c0.re + GW * (win.x1 - win.x0), y0: c0.im - GW * (win.y1 - win.y0), y1: c0.im + GW * (win.y1 - win.y0) };
  const box = (g) => (z) => Math.abs(z.re - c0.re) <= g * (win.x1 - win.x0) && Math.abs(z.im - c0.im) <= g * (win.y1 - win.y0);
  const GA = +(process.env.GA || 0.75), inP = box(+(process.env.GP || 0.75)), inC = box(+(process.env.GC || 1.5)), inA = box(GA);
  const inG = (z) => z.re >= gwin.x0 && z.re <= gwin.x1 && z.im >= gwin.y0 && z.im <= gwin.y1;
  const rows = [];
  for (const t of TS) {
    const hk = Inverse.homOps(b, t), o = hk.ok && hk.ops.find((q) => q.kind === 'NEWT');
    o.p.anchor = { re: c0.re, im: c0.im, y0: win.y0, y1: win.y1 };
    const Ht = o.fwd, nd = b.natData, zoom = b.nat && b.nat.kind === 'gzoom';
    // H_t(z) = al(z) + be f(x(z)): the straight line (x = z, al = (1 - t) z, be = t) or the zoom about p (t >= t0)
    const lam = zoom ? exp(nd.ll) : null, lamt = zoom ? exp(scale(nd.ll, t - 1)) : null;
    const xOf = (z) => (zoom ? add(nd.p, scale(sub(z, nd.p), t)) : z), zOf = (x) => (zoom ? add(nd.p, scale(sub(x, nd.p), 1 / t)) : x);
    const alOf = (z) => (zoom ? sub(add(scale(nd.p, 1 - t), scale(nd.fp, t)), scale(mul(lamt, nd.fp), 1 / t)) : scale(z, 1 - t));
    const be = zoom ? scale(lamt, 1 / t) : C(t, 0);
    const Vof = (z, w) => div(sub(w, alOf(z)), be);   // (the value f must take at x(z))
    const poles = (b.poles || []).map(zOf), near = poles.filter((p) => abs(sub(p, c0)) < 3 * R);
    const key = (z) => { let D = Math.log2(1 + abs(sub(z, c0)) / R); for (const p of near) D += Math.max(0, Math.log2(rs / abs(sub(z, p)))); return D; };
    const newton = (z, w, it = 60) => { for (let i = 0; i < it; i++) { const h = Ht(z), e = 1e-7 * (1 + abs(z)), d = div(sub(Ht(add(z, C(e, 0))), Ht(sub(z, C(e, 0)))), C(2 * e, 0)), s = div(sub(h, w), d); z = sub(z, s); if (!CX.isFin(z)) return null; if (abs(s) < 1e-13 * (1 + abs(z))) break; } const h = Ht(z); return CX.isFin(h) && abs(sub(h, w)) < 1e-8 * (1 + abs(w)) ? z : null; };
    const dedupe = (L) => { const out = []; for (const z of L) if (z && out.every((q) => abs(sub(q, z)) > SAME * (1 + abs(z)))) out.push(z); return out; };
    // seeds: H_t's poles in the grown window, at the root's offset (P + Res / (w - reg), fitted from H_t)
    const poleFit = poles.filter(inP).map((p) => { const e = 1e-3 * (1 + abs(p)), fp = Ht(add(p, C(e, 0))), fm = Ht(sub(p, C(e, 0))); return { p, res: scale(sub(fp, fm), e / 2), reg: scale(add(fp, fm), 0.5) }; });
    const poleSeeds = (w) => poleFit.map((q) => add(q.p, div(q.res, sub(w, q.reg))));
    const gridSeeds = () => { const out = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) out.push(C(win.x0 + (i + 0.5) * (win.x1 - win.x0) / 4, win.y0 + (j + 0.5) * (win.y1 - win.y0) / 4)); return out; };
    // asymptotic branch seeds: log f(x) ~ L(x) (ζ: log χ by Stirling, ζ(1 - x) ~ 1; Γ: Stirling, Re x > 0), so a root solves
    // Φ_k(z) = L(x(z)) - log V(z) - 2πik = 0: k over the values Im Φ / 2π takes on a 6 x 6 grid of the grown window, each
    // solved by Newton on Φ_k from the grid point nearest it; kept when it lands in the grown window
    const Lz = id === 'zeta'
      ? (x) => { const y = sub(C(1, 0), x); return add(add(scale(x, Math.log(2 * Math.PI)), C(-Math.log(Math.PI) + Math.log(0.5), Math.PI / 2)), add(scale(mul(C(0, -Math.PI / 2), x), 1), lgS(y))); }
      : (x) => (x.re > 0.5 ? lgS(x) : null);
    // critical-point seeds (Γ): at each zero x* of ψ in the grown window, Γ(x) ~ Γ(x*) + a (x - x*)^2, a = Γ(x*) ψ'(x*) / 2,
    // so the two roots of Γ(x) = V start at x* ± sqrt((V - Γ(x*)) / a)
    const crit = [];
    if (id === 'gamma') for (let n = -1; n < 40; n++) {
      let x = C(n < 0 ? 1.46 : -n - 0.5, 0);
      for (let it = 0; it < 30; it++) { const e = 1e-6, d = (CX.digamma(C(x.re + e, 0)).re - CX.digamma(C(x.re - e, 0)).re) / (2 * e); x = C(x.re - CX.digamma(x).re / d, 0); }
      const z = zOf(x);
      if (!inC(z)) continue;
      const e = 1e-5, d1 = (CX.digamma(C(x.re + e, 0)).re - CX.digamma(C(x.re - e, 0)).re) / (2 * e), g = CX.gamma(x);
      crit.push({ x, g, a: scale(g, d1 / 2) });
    }
    const critSeeds = (w) => crit.flatMap((q) => { const r = CX.sqrt(div(sub(Vof(zOf(q.x), w), q.g), q.a)); return [zOf(add(q.x, r)), zOf(sub(q.x, r))]; });
    const Phi = (z, w) => { const L = Lz(xOf(z)); return L ? sub(L, log(Vof(z, w))) : null; };
    const asymSeeds = (w) => {
      const G = +(process.env.AG || Math.round(8 * GA)), pts = [], ax0 = c0.re - GA * (win.x1 - win.x0), ay0 = c0.im - GA * (win.y1 - win.y0);
      for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { const z = C(ax0 + (i + 0.5) * 2 * GA * (win.x1 - win.x0) / G, ay0 + (j + 0.5) * 2 * GA * (win.y1 - win.y0) / G), f = Phi(z, w); if (f && CX.isFin(f)) pts.push({ z, f }); }
      if (!pts.length) return [];
      const ks = new Set(pts.map((q) => Math.round(q.f.im / (2 * Math.PI)))), out = [];
      for (const k of ks) {
        const tgt = C(0, 2 * Math.PI * k);
        const PER = +(process.env.PER || 1), srt = pts.slice().sort((a, c) => abs(sub(a.f, tgt)) - abs(sub(c.f, tgt))), got = [];
        for (const q of srt) {
          if (got.length >= PER) break;
          if (got.some((g) => abs(sub(g.s, q.z)) < 0.25 * (win.x1 - win.x0))) continue;
          let z = q.z;
          for (let it = 0; it < 8 && z; it++) { const f = Phi(z, w), e = 1e-6 * (1 + abs(z)), f2 = Phi(add(z, C(e, 0)), w); if (!f || !f2) { z = null; break; } z = sub(z, div(sub(f, tgt), scale(sub(f2, f), 1 / e))); if (!CX.isFin(z)) z = null; }
          got.push({ s: q.z });
          if (z && inA(z)) out.push(z);
        }
      }
      return out;
    };
    // colour of a member: the colour plane's value f(z) as a phase portrait (hue arg f, value banded by log2 |f|)
    const rgb = (z) => { const F = b.f(z); if (!CX.isFin(F)) return [255, 255, 255]; const h = (Math.atan2(F.im, F.re) / (2 * Math.PI) + 1) % 1, l = Math.log2(abs(F) || 1e-300), vv = 0.7 + 0.3 * (l - Math.floor(l)); const k = (n) => (n + h * 6) % 6, ch = (n) => 255 * vv * (1 - Math.max(0, Math.min(k(n), 4 - k(n), 1))); return [ch(5), ch(3), ch(1)]; };
    const front = (L) => L.map((z) => ({ z, k: key(z) })).sort((a, c) => a.k - c.k || c.z.im - a.z.im || c.z.re - a.z.re).slice(0, K);
    const comp = (F) => { const out = [0, 0, 0]; let T = 1; F.forEach((q, i) => { const c = rgb(q.z), a = i === F.length - 1 ? 1 : ALPHA; for (let m = 0; m < 3; m++) out[m] += T * a * c[m]; T *= 1 - a; }); return F.length ? out : [252, 253, 253]; };
    const vis = (A, B) => Math.max(...A.map((x, m) => Math.abs(x - B[m]))) > LOOK_TOL;
    const VARS = { today: () => [], pole: poleSeeds, asym: (w) => (id === 'gamma' ? poleSeeds(w).concat(critSeeds(w)) : []).concat(asymSeeds(w)), grid: (w) => poleSeeds(w).concat(gridSeeds()), asymNoLad: (w) => (id === 'gamma' ? poleSeeds(w).concat(critSeeds(w)) : []).concat(asymSeeds(w)) };
    const st = { id, t, K, n: 0, resMax: 0, sepMin: Infinity, refAvg: 0 };
    for (const k of Object.keys(VARS)) st[k] = { walkerMiss: 0, refMiss: 0, seeds: 0, frontDiff: 0 };
    const NX = 16, NY = 18;
    for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
      const w = C(win.x0 + (i + 0.5) * (win.x1 - win.x0) / NX, win.y0 + (j + 0.5) * (win.y1 - win.y0) / NY);
      const ck = `${id}|${t}|${i}|${j}`;
      let R0 = cache[ck] && cache[ck].map(([a, c]) => C(a, c));
      if (!R0) {
        const seeds = [], G = 40, gx0 = c0.re - 1.5 * (win.x1 - win.x0), gy0 = c0.im - 1.5 * (win.y1 - win.y0);
        for (let a = 0; a < G; a++) for (let c = 0; c < G; c++) seeds.push(C(gx0 + (a + 0.5) * 3 * (win.x1 - win.x0) / G, gy0 + (c + 0.5) * 3 * (win.y1 - win.y0) / G));
        for (let a = 0; a < 12; a++) for (const r of [1, 2, 4]) seeds.push(add(scale(w, 1 / (1 - t)), C(r * Math.cos(a), r * Math.sin(a))));
        for (const p of poles) for (const r of [1e-4, 1e-3, 1e-2, 0.05, 0.2]) for (let a = 0; a < 8; a++) seeds.push(add(p, C(r * Math.cos(a * Math.PI / 4 + 0.1), r * Math.sin(a * Math.PI / 4 + 0.1))));
        R0 = dedupe(seeds.map((s) => newton(s, w)));
        cache[ck] = R0.map((z) => [z.re, z.im]);
      }
      st.n++; st.refAvg += R0.length;
      for (const z of R0) st.resMax = Math.max(st.resMax, abs(sub(Ht(z), w)) / (1 + abs(w)));
      for (let a = 0; a < R0.length; a++) for (let c = a + 1; c < R0.length; c++) st.sepMin = Math.min(st.sepMin, abs(sub(R0[a], R0[c])) / (1 + abs(R0[a])));
      const pre = o.pre(w), base = pre.map((q) => newton(q.u, w)), base2 = pre.filter((q) => q.m < 2).map((q) => newton(q.u, w));
      for (const [k, fn] of Object.entries(VARS)) {
        const ex = fn(w), nl = k === 'asymNoLad', Wm = dedupe((nl ? base2 : base).concat(ex.map((s) => newton(s, w, IT))));
        st[k].seeds += (nl ? 2 : 8) + ex.length;   // (today's: member 0, member 1, the 6 ladder seeds)
        const U = dedupe(R0.concat(Wm)), fU = front(U), cU = comp(fU), fW = front(Wm), fR = front(R0);
        if (vis(comp(fW), cU)) { st[k].walkerMiss++; if (process.env.DUMP === k && (st.dump = st.dump || []).length < 12) st.dump.push(fU.filter((q) => !Wm.some((m) => abs(sub(m, q.z)) < SAME * (1 + abs(m)))).map((q) => `${CX.fmt(q.z)} x=${CX.fmt(xOf(q.z))} k=${q.k.toFixed(2)}`).join(' | ')); }
        if (vis(comp(fR), cU)) st[k].refMiss++;
        if (!fW.length || abs(sub(fW[0].z, fU[0].z)) > SAME * (1 + abs(fU[0].z))) st[k].frontDiff++;
      }
    }
    fs.writeFileSync(CACHE, JSON.stringify(cache));
    st.refAvg = +(st.refAvg / st.n).toFixed(1);
    for (const k of Object.keys(VARS)) st[k].seeds = +(st[k].seeds / st.n).toFixed(1);
    console.log(JSON.stringify(st));
  }
}
