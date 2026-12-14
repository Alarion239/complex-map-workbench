// A glide frame at a part's end draws with the inverse program of a part whose middle the warm-up at rest makes ready
// (svGlideParts' places: a recognised formula's sub-steps, each one's middle; else 0.25 and 0.75), with the same picture
// as the op list there gave. Inverse.homOps of:
// - exp at t from 1e-16 to 1e-6 (a glide's first frames, past the rest's 3e-7; just past the end of a part of a chain,
//   where exp is the next sub-step): the ops of its frames at 0.25 (AFF, EXPM1, AFF), so their program
//   (GLChain.buildInverse's key), which compose to H_t; below 1e-6, where H_t is the identity, to z within 1e-15 (as the
//   op list with no ops there drew it);
// - recognised formulas (exp(sin z), sin(exp z), exp(sin z) + 1, z^5 - 2z + 1, (z^3 + 1)/(z^2 - 4) + 1), at each sub-step's
//   end i / n inside the glide: the program of the part that ends there (its middle (i - 0.5) / n's key); its ops compose
//   to H_t and to the passed sub-steps' own ops (each one's Inverse.stepOps, the op list there before); a few ulps either
//   side of it (a place eased to the middle of a glide, 0.5000000000000003), the same program; 1e-6 past it, the next
//   part's;
// - formulas whose first part is a logarithm (sin(log z), log(z)^2), whose end form is log's own op, a program none of its
//   frames has: a few ulps and 1e-10 past that part's end, the next part's program (its middle's key), its ops composing
//   to H_t;
// - a step in two phases (z^-1, z^-2, z^-1.5: a power path, then a Möbius path): at t = 1/2, where the phases meet, the
//   first phase at its end, the program of its frames at 0.25, its ops composing to H_t.
// Run: node test/t_glide_part_ends.js
const ctx = require('./lib/gl_vm').loadGL();
const { Funcs, Inverse, GLChain, CX } = ctx;
const C = CX.C;
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, typeof info === 'string' ? info : JSON.stringify(info)); } };
const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
const ZS = [C(0.3, 0.2), C(-0.7, 0.5), C(1.1, -0.4), C(-1.2, -1.5)];
const fwd = (ops, z) => ops.reduce((u, o) => o.fwd(u), z);
const rel = (a, b) => CX.abs(CX.sub(a, b)) / (1 + CX.abs(b));
// the inverse program's key of a one-step chain at step b's homotopy at t
const keyAt = (st, b, t) => { const h = Inverse.homOps(b, t); return h.ok ? GLChain.buildInverse([st], [Inverse.homBuilt(b, h)]).key : h.reason; };
{
  const st = St('exp'), b = Funcs.build(st), mid = keyAt(st, b, 0.25);
  for (const t of [1e-16, 6.7e-16, 1e-12, 3.1e-7, 5e-7, 1e-6 - 1e-12]) {
    const h = Inverse.homOps(b, t), H = b.hom(t);
    const toH = h.ok ? Math.max(...ZS.map((z) => rel(fwd(h.ops, z), H(z)))) : Infinity;
    const toId = h.ok ? Math.max(...ZS.map((z) => rel(fwd(h.ops, z), z))) : Infinity;
    check(`exp at t = ${t}: the program of its frames at 0.25`, keyAt(st, b, t) === mid, { at: keyAt(st, b, t), mid });
    check(`exp at t = ${t}: its ops compose to H_t, the identity`, toH < 1e-12 && toId < 1e-15, { toH, toId });
  }
}
for (const expr of ['exp(sin(z))', 'sin(exp(z))', 'exp(sin(z))+1', 'z^5-2z+1', '(z^3+1)/(z^2-4)+1']) {
  const st = St('custom', { expr, cut: 180 }), b = Funcs.build(st), m = b.rec ? b.rec.built.length : 0;
  check(`${expr}: recognised as a chain of sub-steps`, m >= 2, m);
  for (let i = 1; i < m; i++) {
    const t = i / m, h = Inverse.homOps(b, t), H = b.hom(t);
    const old = [];
    for (let k = 0; k < i; k++) { const r = Inverse.stepOps(b.rec.built[k]); old.push(...(r.ok ? r.ops : Inverse.homOps(b.rec.built[k], 1).ops)); }
    const toH = h.ok ? Math.max(...ZS.map((z) => rel(fwd(h.ops, z), H(z)))) : Infinity;
    const toOld = h.ok ? Math.max(...ZS.map((z) => rel(fwd(h.ops, z), fwd(old, z)))) : Infinity;
    const left = keyAt(st, b, (i - 0.5) / m), right = keyAt(st, b, (i + 0.5) / m);
    const at = [t, t * (1 - 4e-16), t * (1 + 4e-16), t + 3e-16].map((s) => keyAt(st, b, s)), past = keyAt(st, b, t + 1e-6);
    check(`${expr} at the end of sub-step ${i - 1} (t = ${t.toFixed(4)}) and a few ulps either side: the program of the part ending there`, at.every((x) => x === left), { at, left });
    check(`${expr} at t = ${t.toFixed(4)}: its ops compose to H_t and to the passed sub-steps' own ops`, toH < 1e-12 && toOld < 1e-12, { toH, toOld });
    check(`${expr} 1e-6 past t = ${t.toFixed(4)}: the program of the next part`, past === right, { past, right });
  }
}
for (const expr of ['sin(log(z))', 'log(z)^2']) {
  const st = St('custom', { expr, cut: 180 }), b = Funcs.build(st), m = b.rec ? b.rec.built.length : 0;
  check(`${expr}: recognised as a chain of sub-steps`, m >= 2, m);
  const t = 1 / m, right = keyAt(st, b, 1.5 / m);
  for (const s of [t * (1 + 4e-16), t + 3e-16, t + 1e-10]) {
    const h = Inverse.homOps(b, s), H = b.hom(s);
    const toH = h.ok ? Math.max(...ZS.map((z) => rel(fwd(h.ops, z), H(z)))) : Infinity;
    check(`${expr} at ${s} (just past the logarithm's end): the program of the next part, its ops composing to H_t`, keyAt(st, b, s) === right && toH < 1e-12, { at: keyAt(st, b, s), right, toH });
  }
}
for (const [name, st] of [['z^-1', St('pown', { n: -1 })], ['z^-2', St('pown', { n: -2 })], ['z^-1.5', St('powa', { alpha: '-1.5' })]]) {
  const b = Funcs.build(st), h = Inverse.homOps(b, 0.5), H = b.hom(0.5);
  const toH = h.ok ? Math.max(...ZS.map((z) => rel(fwd(h.ops, z), H(z)))) : Infinity;
  check(`${name} at t = 1/2 (its phase switch): the program of its first phase's frames, its ops composing to H_t`, keyAt(st, b, 0.5) === keyAt(st, b, 0.25) && toH < 1e-12, { at: keyAt(st, b, 0.5), first: keyAt(st, b, 0.25), toH });
}
console.log(`t_glide_part_ends: ${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
