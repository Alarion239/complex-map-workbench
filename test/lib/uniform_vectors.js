'use strict';
// The uniform vectors of a shader stage, counted from its source with the packing of GLChain's slot cap (glchain_slot_cap_cmd.js,
// t_inverse_uniforms.js): one vector a scalar or vecN, N a matN, an array its length times that, a sampler none. What is counted is
// each declared uniform: a driver packs only the active ones, so the count is a bound from above.
//   const { COST, vectorsOf } = require('./lib/uniform_vectors');   vectorsOf(src) -> { chain: uChain's vectors, other: the rest's, total }
// vectorsOf reads COST by name and nothing else, so a page can be given both as text (glchain_slot_cap_cmd.js).
// WebGL2's guaranteed minimum of fragment-stage and vertex-stage uniform vectors (MAX_FRAGMENT_UNIFORM_VECTORS, MAX_VERTEX_UNIFORM_VECTORS)
const SPEC_VECS = 224, SPEC_VERTEX_VECS = 256;
// the vectors each uniform type takes; a type not listed is a sampler, which takes none
const COST = { float: 1, int: 1, uint: 1, bool: 1, vec2: 1, vec3: 1, vec4: 1, ivec2: 1, ivec3: 1, ivec4: 1, uvec2: 1, uvec3: 1, uvec4: 1, bvec2: 1, bvec3: 1, bvec4: 1, mat2: 2, mat3: 3, mat4: 4 };
function vectorsOf(src) {
  let chain = 0, other = 0;
  const re = /\buniform\s+(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+([^;]+);/g;
  let m;
  while ((m = re.exec(src))) {
    const c = COST[m[1]];
    if (c == null) continue;
    for (const d of m[2].split(',')) {
      const a = /\[\s*(\d+)\s*\]/.exec(d), n = c * (a ? +a[1] : 1);
      if (/\buChain\b/.test(d)) chain += n; else other += n;
    }
  }
  return { chain, other, total: chain + other };
}
module.exports = { SPEC_VECS, SPEC_VERTEX_VECS, COST, vectorsOf };
