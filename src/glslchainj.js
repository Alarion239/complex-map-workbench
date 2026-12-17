// @ts-check
'use strict';
// A chain's derivative on the GPU (GLChain): each step's derivative, from Funcs.derivAst (exact numbers, the step's
// cut), for d/dz's exact chain rule and for chainRangeJ, the chain's value with its derivative in one evaluation. A
// later plane's shape takes its points' images and their footprints' from chainRangeJ in the colour pass (gl.js's
// ixShapePx) where every step of the chain is one of J_TYPES. A closure of its own, as every module of src/ is.
const ChainJ = (() => {
  const DEG = Math.PI / 180; // same expression as funcs.js, so cut*DEG is bit-identical
  // the steps chainRangeJ takes: those whose derivative's code is short and the same for every value of their
  // parameters, as the chain's key, which holds none of chainRangeJ, needs (a formula's, a polynomial's, a sum's, a
  // series' and the special functions' derivatives are as long as the step or longer, or their code follows their
  // coefficients; the inverse Joukowski map's follows its branch)
  const J_TYPES = new Set(['mul', 'add', 'affine', 'recip', 'mobius', 'root', 'powa', 'pown', 'exp', 'log', 'sin', 'cos',
    'tan', 'sinh', 'cosh', 'tanh', 'arcsin', 'arccos', 'arctan', 'arsinh', 'arcosh', 'artanh', 'joukowski']);

  // derivPlan(P, b, A, genCustom) -> {f: body of vec2 P_df(vec2 z), write} | null: step b's derivative, its uniform
  // cells from GLChain's allocator A, its code from GLChain's genCustom
  function derivPlan(P, b, A, genCustom) {
    if (typeof Funcs.derivAst !== 'function') return null;
    const d = Funcs.derivAst(b, { stable: true });
    if (!d || d.error) return null;
    const cut = A.cell();
    const writers = [], lines = [];
    const res = genCustom(d.ast, `${P}_d`, A, cut.x, writers, lines);
    return {
      f: `${lines.join('\n').trimStart()}\n  return ${res};`,
      write(put) { const th = d.cut * DEG; put(cut.c, th, 0); for (const w of writers) w(put, th); },
    };
  }

  // stepPlan(P, b, A, genCustom) -> {fn, step, write} | null: chainRangeJ's code for step b (P its prefix): fn its
  // derivative's function, step its line in chainRangeJ (z the step's input, d the derivative so far; the value is
  // P_f(z) as in chainRange), write its cells' values. A root z^(1/n), on any branch and cut: w / (n z) from its value
  // w, 1/n a cell; a Möbius map's from its matrix. derivAst's code for these follows their parameters (a power
  // specialised for n = 2, a constant for c = 0), and so would the chain's key
  function stepPlan(P, b, A, genCustom) {
    if (!b || !b.def || !J_TYPES.has(b.def.id)) return null;
    if (b.def.id === 'root') {
      const c = A.cell();
      return {
        fn: '', write(put) { put(c.c, 1 / b.vals.n, 0); },
        step: `{ vec2 ${P}_w = ${P}_f(z); d = cmul(${c.x} * cdiv(${P}_w, z), d); z = ${P}_w; }`,
      };
    }
    if (b.def.id === 'mobius') {
      // (a d - b c) / (c z + d)^2, a matrix scaled as GLChain scales the map's (by a power of two, exactly) so its
      // entries stay in float32's range: the derivative is the same for any scale
      const det = A.cell(), cc = A.cell(), dd = A.cell();
      return {
        fn: '', write(put) {
          const m = [b.vals.a, b.vals.b, b.vals.c, b.vals.d];
          const mx = Math.max(...m.map((x) => Math.max(Math.abs(x.re), Math.abs(x.im))));
          const sc = mx > 0 && Number.isFinite(mx) ? 2 ** -Math.round(Math.log2(mx)) : 1;
          const [a, bb, c, d] = m.map((x) => CX.scale(x, sc));
          const de = CX.sub(CX.mul(a, d), CX.mul(bb, c));
          put(det.c, de.re, de.im);
          put(cc.c, c.re, c.im);
          put(dd.c, d.re, d.im);
        },
        step: `{ vec2 ${P}_q = cmul(${cc.v}, z) + ${dd.v}; d = cmul(cdiv(${det.v}, cmul(${P}_q, ${P}_q)), d); z = ${P}_f(z); }`,
      };
    }
    const dp = derivPlan(P, b, A, genCustom);
    return dp && { fn: `vec2 ${P}_df(vec2 z) {\n  ${dp.f}\n}\n`, write: dp.write, step: `{ d = cmul(${P}_df(z), d); z = ${P}_f(z); }` };
  }

  // plans(maps, planOf) -> [plan] | null: every map's plan (planOf(x), stepPlan's), in chain order, or null when one has
  // none: the chain keeps its finite differences
  function plans(maps, planOf) {
    const out = [];
    for (const x of maps) {
      let dp = null;
      try { dp = planOf(x); } catch (e) { dp = null; }
      if (!dp) return null;
      out.push(dp);
    }
    return out;
  }

  // source(maps, jpl): CHAIN_J, the maps' derivatives, and chainRangeJ(z, a, b, d): the maps in (a, b] applied to z as
  // chainRange applies them, the same calls in the same order, so the value is chainRange's; d, the derivative of that
  // composition at z, by the chain rule along the way (the steps in (a, b] with no d/dz among them: GLChain gives
  // chainRangeJ only to a chain with none)
  function source(maps, jpl) {
    let s = '#define CHAIN_J 1\n' + jpl.map((p) => p.fn).join('');
    s += 'vec2 chainRangeJ(vec2 z, int a, int b, out vec2 d) {\n  d = vec2(1.0, 0.0);\n';
    maps.forEach(({ k }, i) => { s += `  if (a < ${k} && b >= ${k}) ${jpl[i].step}\n`; });
    return s + '  return z;\n}\n';
  }

  return { J_TYPES, derivPlan, stepPlan, plans, source };
})();
import { CX } from './cx.js';
import { Funcs } from './funcs.js';
export { ChainJ };
