// @ts-check
'use strict';
// A chain's derivative on the GPU (GLChain): each step's derivative, from Funcs.derivAst (exact numbers, the step's
// cut), for d/dz's exact chain rule and for chainRangeJ, the chain's value with its derivative in one evaluation. A
// later plane's shape takes its points' images and their footprints' from chainRangeJ in the colour pass (gl.js's
// ixChain3) where every step of the chain has one. A closure of its own, as every module of src/ is.
const ChainJ = (() => {
  const DEG = Math.PI / 180; // same expression as funcs.js, so cut*DEG is bit-identical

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

  // plans(maps, planOf) -> [plan] | null: every map's derivative plan (planOf(x), derivPlan's), in chain order, or null
  // when one has none (a step with no derivative of its own, conj, the Douady-Hubbard map, the Böttcher coordinate)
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

  // source(maps, jpl): CHAIN_J, each map's derivative P_df, and chainRangeJ(z, a, b, d): the maps in (a, b] applied to
  // z as chainRange applies them, the same calls in the same order, so the value is chainRange's; d, the derivative of
  // that composition at z, by the chain rule along the way (the steps in (a, b] with no d/dz among them: GLChain gives
  // chainRangeJ only to a chain with none)
  function source(maps, jpl) {
    let s = '#define CHAIN_J 1\n';
    maps.forEach((x, i) => { s += `vec2 ${x.P}_df(vec2 z) {\n  ${jpl[i].f}\n}\n`; });
    s += 'vec2 chainRangeJ(vec2 z, int a, int b, out vec2 d) {\n  d = vec2(1.0, 0.0);\n';
    for (const { P, k } of maps) s += `  if (a < ${k} && b >= ${k}) { d = cmul(${P}_df(z), d); z = ${P}_f(z); }\n`;
    return s + '  return z;\n}\n';
  }

  return { derivPlan, plans, source };
})();
import { Funcs } from './funcs.js';
export { ChainJ };
