'use strict';
// The standard chains and inverse-program variants that the offline GLSL scans build programs for (t_inverse_uniforms.js,
// t_no_builtin_isnan.js), so that they cover the same set.
//   const { St, SUM10, leanOf, VARIANTS } = require('./lib/inverse_chains').of(loadGL());
//   St(type, params)  a step of that type with its default parameters, with params over them
//   SUM10             a typed sum of ten terms
//   leanOf(extra)     the carried program's lean twin (IX_LEAN: the box range kind and ixKindLevel's other kinds out), as the draw
//                     of a formula shape with clip range kinds is asked for it (GLR.leanExtra)
//   VARIANTS          the invSources variants by name: plain, carry, whole (lazy), staged, lean -> the `extra` to pass
const SUM10 = 'sin(z)+cos(2z)+exp(z/3)+log(z+2)+z^5+1/(z-1)+sqrt(z)+tan(z/2)+sinh(z)+z^2*exp(-z)';
const of = ({ Funcs, GLR }) => {
  const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
  const { INV_CARRY, INV_CARRY_WHOLE, INV_CARRY_STAGED } = GLR._src;
  const leanOf = (extra) => GLR.leanProbe.extra({ prep: { rspec: [] } }, { ok: true, kind: 7, stage: 0 }, extra, 1, false);
  const VARIANTS = { plain: undefined, carry: INV_CARRY, whole: Object.assign({ lazy: true }, INV_CARRY_WHOLE), staged: INV_CARRY_STAGED, lean: leanOf(INV_CARRY) };
  return { St, SUM10, leanOf, VARIANTS };
};
module.exports = { SUM10, of };
