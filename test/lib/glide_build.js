'use strict';
// The chain and inverse program inputs of a glide halfway through one step's homotopy, built offline (for tests that read the programs as text,
// test/t_inverse_size.js, tools/prog_hashes.js).
//   const { UNIFORM_VECS, glideBuild } = require('./lib/glide_build');
//   glideBuild(ctx, steps, k, t)  ->  { built, info, inverse, full }
//     ctx: test/lib/gl_vm.js's context; step k (1-based) stands for its homotopy at t (GLChain.buildInverse); full is the chain's info with that inverse,
//     the argument of GLR._src.invSources
// (the uniform vectors of Chrome on Direct3D 11, whose programs these are: the Mountain King's chain needs more than WebGL2's guaranteed minimum)
const UNIFORM_VECS = 1024;
function glideBuild(ctx, steps, k, t) {
  const { Funcs, Inverse, GLChain } = ctx;
  const built = steps.map(Funcs.build), info = GLChain.build(steps, built, UNIFORM_VECS);
  const hom = Inverse.homOps(built[k - 1], t), bh = built.slice();
  bh[k - 1] = Inverse.homBuilt(built[k - 1], hom);
  const inverse = GLChain.buildInverse(steps, bh);
  return { built, info, inverse, full: Object.assign({}, info, { inverse }) };
}
module.exports = { UNIFORM_VECS, glideBuild };
