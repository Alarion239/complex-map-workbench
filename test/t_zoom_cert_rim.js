// The rim of a polynomial zoom glide's certificate (InvOps.zoomCert; #4101). Inside |w − p| < Rw a glide of degree 5 and
// up (one polynomial NEWT op, which holds the certificate) keeps the root that continues from z = w alone; the roots born
// at infinity are members outside it. So that the disc's rim is a coverage ramp, as every range's rim is, and not a
// one-pixel step where those roots appear, each born root is listed on both sides of the rim with its range level:
// - across the rim (w at Rw (1 ∓ RIM_D) from p, along DIRS directions, at each t of TS), the op lists every root of
//   H_t = w on both sides (the certificate off lists the same roots: control);
// - a born root's level is |w − p| − Rw, its gradient (w − p) / |w − p|; the continuing root has no level;
// - inside the disc, the members at a level of 0 or more are the continuing root alone (the certificate's rule), and
//   outside it every member is.
// For z⁵ + z, z⁵ − 3z + 1 + i, z⁵ + (2 + i) z − 1 and z⁵ − 2z + 1 (the step of #4101's scene).
// Run: node test/t_zoom_cert_rim.js   (exit code 1 on any failure)
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
global.Region = require('../src/region.js');
const Inverse = require('../src/inverse.js');
const { InvOps } = require('../src/invops.js');
const { C } = CX;
let bad = 0, n = 0;
const check = (name, ok, got) => { n++; if (!ok) { bad++; console.log('FAIL ' + name + (got === undefined ? '' : ': ' + JSON.stringify(got).slice(0, 600))); } };
const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
const TS = [0.02, 0.1, 0.13, 0.185, 0.3], DIRS = 16, RIM_D = 1e-3;
// (the glide's NEWT op at t, the certificate on or off)
const opAt = (b, t, on) => { InvOps.setCertOn(on); const r = Inverse.homOps(b, t); InvOps.setCertOn(true); return r.ok ? r.ops.find((o) => o.kind === 'NEWT' && o.p.deg) : null; };
const near = (a, b) => CX.abs(CX.sub(a, b)) <= 1e-9 * (1 + CX.abs(b));
for (const e of ['z^5+z', 'z^5-3z+1+i', 'z^5+(2+i)*z-1', 'z^5-2z+1']) {
  const whole = Funcs.build(St('custom', { expr: e, cut: 180 }));
  const b = whole.nat && whole.nat.kind === 'chain' && whole.rec ? whole.rec.built.find((q) => q.nat && q.nat.kind === 'ratzoom') : whole;
  check(`${e}: the polynomial glides by its zoom path, degree 5 (control)`, !!b && !!b.nat && b.nat.kind === 'ratzoom' && b.nat.dp === 5, b && b.nat);
  if (!b || !b.nat || b.nat.kind !== 'ratzoom') continue;
  const st = { pairs: 0, same: 0, all: 0, level: 0, cont: 0, inOne: 0, outAll: 0, bad: [] };
  for (const t of TS) {
    const on = opAt(b, t, true), off = opAt(b, t, false), c = on && on.p.cert;
    if (!c || !off) continue;
    for (let k = 0; k < DIRS; k++) {
      const a = 2 * Math.PI * (k + 0.5) / DIRS, dir = C(Math.cos(a), Math.sin(a));
      const side = (f) => { const w = CX.add(c.p, CX.scale(dir, c.Rw * f)); return { w, m: on.pre(w), every: off.pre(w) }; };
      const S = [side(1 - RIM_D), side(1 + RIM_D)];
      st.pairs++;
      // (every root on both sides: the op's members are the roots the certificate off lists)
      const whole2 = S.every((s) => s.m.length === s.every.length && s.every.every((r) => s.m.some((q) => near(q.u, r.u))));
      if (whole2) st.all++;
      if (S[0].m.length === S[1].m.length) st.same++;
      // (the levels: a born root's |w − p| − Rw with its gradient, the continuing root's none)
      let lv = true, ct = 0;
      for (const s of S) {
        const d = CX.sub(s.w, c.p), r = CX.abs(d);
        for (const q of s.m) {
          const born = !(CX.abs(CX.sub(q.u, c.p)) < c.Rz);
          if (!born) { ct++; if (q.lvl !== Infinity) lv = false; continue; }
          if (!(Math.abs(q.lvl - (r - c.Rw)) <= 1e-12 * (1 + c.Rw)) || !q.lg || !near(q.lg, CX.scale(d, 1 / r))) lv = false;
        }
      }
      if (lv) st.level++; else if (st.bad.length < 3) st.bad.push({ t, k, m: S.map((s) => s.m.map((q) => [q.u.re, q.u.im, q.lvl])) });
      if (ct === 2) st.cont++;
      if (S[0].m.filter((q) => !(q.lvl < 0)).length === 1) st.inOne++;
      if (S[1].m.filter((q) => !(q.lvl < 0)).length === S[1].every.length) st.outAll++;
    }
  }
  check(`${e}: across the certificate's rim the op lists every root of H_t = w on both sides`, st.pairs > 0 && st.all === st.pairs && st.same === st.pairs, st);
  check(`${e}: a born root's level is |w − p| − Rw with gradient (w − p) / |w − p|, the continuing root's none`, st.pairs > 0 && st.level === st.pairs, st);
  check(`${e}: one continuing root on each side`, st.cont === st.pairs, st);
  check(`${e}: inside the rim the continuing root alone is at a level of 0 or more, outside it every root is`, st.inOne === st.pairs && st.outAll === st.pairs, st);
}
console.log(`\n${n} checks, ${bad} failed`);
process.exitCode = bad ? 1 : 0;
