'use strict';
// The uniform vectors of the standard inverse programs (#3950). WebGL2 guarantees a fragment stage only SPEC_VECS (224)
// uniform vectors (MAX_FRAGMENT_UNIFORM_VECTORS' minimum); a software renderer such as llvmpipe allows far more, so a
// program over 224 links where the suites run and is refused only on a GPU at that limit. Each program is built offline
// (GLR._src.invSources, as t_inverse_size.js builds them) and its stages' uniforms are counted from the source the compiler
// is given (ci/glsl_inline.js's expanded: preprocessed, every macro expanded, comments and code outside its #if out), with
// glchain_slot_cap's packing: one vector a scalar or vecN, N a matN, an array its length times that, a sampler none. What
// is counted is each declared uniform: a driver packs only the active ones, so the count is a bound from above.
// Rows, for each standard program (t_inverse_size's chains, a glide into plane 1 halfway), in each of its variants (the
// plain walk, the carried colour, its whole-plane lazy twin, its staged twin, its lean twin), on the plane and on the globe:
// - the fragment stage's vectors, its chain's (uChain) included, are at most SPEC_VECS, for a chain within the cap that
//   GLChain.maxChainSlots(SPEC_VECS) sets (one over it is refused before any program is built);
// - the vectors besides uChain are at most their variant's pin (PIN): a program that grows past it is shown here first;
// and a control (the counter reads a known source as 7 vectors) and a must-fail (the staged program with PAD vectors
// more is over both).
//   node test/t_inverse_uniforms.js
const vm = require('vm'), path = require('path');
const { expanded } = require('../ci/glsl_inline.js');
const { source } = require('./src_text');
const ctx = require('./lib/gl_vm').loadGL();
const { Funcs, Inverse, GLChain, GLR } = ctx;
vm.runInContext(source('seasong.js', path.join(__dirname, '..', 'src'), { esm: 'strip' }) + '\n;globalThis.SEASONG = SEASONG;', ctx, { filename: 'seasong.js' });
let fails = 0;
const ok = (name, pass, detail) => { if (!pass) { fails++; console.log('FAIL ' + name, detail === undefined ? '' : JSON.stringify(detail)); } };
const SPEC_VECS = 224;
// a chain's slots, as GLChain.build allows them (the Mountain King's chain needs more than the spec minimum gives)
const BUILD_VECS = 1024;
// the vectors each uniform type takes (glchain_slot_cap_cmd.js's packing); a type not listed is a sampler, which takes none
const COST = { float: 1, int: 1, uint: 1, bool: 1, vec2: 1, vec3: 1, vec4: 1, ivec2: 1, ivec3: 1, ivec4: 1, uvec2: 1, uvec3: 1, uvec4: 1, bvec2: 1, bvec3: 1, bvec4: 1, mat2: 2, mat3: 3, mat4: 4 };
// a stage's uniform vectors: { chain: uChain's, other: the rest's, total }, from the expanded source
const vectorsOf = (src) => {
  let chain = 0, other = 0;
  for (const m of expanded(src).matchAll(/\buniform (?:(?:highp|mediump|lowp) )?(\w+) ([^;]+);/g)) {
    const c = COST[m[1]];
    if (c == null) continue;
    for (const d of m[2].split(',')) {
      const a = /\[ (\d+) \]/.exec(d), n = c * (a ? +a[1] : 1);
      if (/\buChain\b/.test(d)) chain += n; else other += n;
    }
  }
  return { chain, other, total: chain + other };
};
// the most vectors besides uChain of each variant's fragment stage over the programs below, held exactly: a count is whole
// vectors and the same on every run, and one int more (#3765's uCoarseNoFlat) is growth to be seen. A pin goes down with
// its programs; raising it names the uniforms it adds and why (#3950)
const PIN = { plain: 95, carry: 123, whole: 123, staged: 136, lean: 123 };
const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
const { INV_CARRY, INV_CARRY_WHOLE, INV_CARRY_STAGED } = GLR._src;
const leanOf = (extra) => GLR.leanProbe.extra({ prep: { rspec: [] } }, { ok: true, kind: 7, stage: 0 }, extra, 1, false);
const VARIANTS = { plain: undefined, carry: INV_CARRY, whole: Object.assign({ lazy: true }, INV_CARRY_WHOLE), staged: INV_CARRY_STAGED, lean: leanOf(INV_CARRY) };
// a glide into plane 1 at time t: step 1 standing for its homotopy at t (GLChain.buildInverse) -> { slots, sources(extra, globe) }
function glide(steps, t) {
  const built = steps.map(Funcs.build), info = GLChain.build(steps, built, BUILD_VECS);
  const hom = Inverse.homOps(built[0], t), bh = built.slice();
  bh[0] = Inverse.homBuilt(built[0], hom);
  const full = Object.assign({}, info, { inverse: GLChain.buildInverse(steps, bh) });
  return { slots: info.slots, sources: (extra, globe) => GLR._src.invSources(GLR.inverseB(1), globe, [], extra, full) };
}
const SUM10 = 'sin(z)+cos(2z)+exp(z/3)+log(z+2)+z^5+1/(z-1)+sqrt(z)+tan(z/2)+sinh(z)+z^2*exp(-z)';
const PROGRAMS = [
  ['exp(sin z), t = 0.25', [St('custom', { expr: 'exp(sin(z))' })], 0.25],
  ['the default example', [St('exp'), St('mobius', { a: '1', b: '-1', c: '1', d: '1' })], 0.5],
  ['the Mountain King', ctx.SEASONG.steps.map((s) => St(s.type, s.params)), 0.5],
  ['a sum of ten terms', [St('custom', { expr: SUM10 })], 0.5],
  ['sin(z)/z', [St('custom', { expr: 'sin(z)/z' })], 0.5],
  ['zeta', [St('zeta')], 0.5],
];
// the control: a known source, uChain and the sampler apart
const ctl = vectorsOf('uniform vec4 uChain[9];\nuniform mat4 b;\nuniform sampler2D t;\nuniform highp vec4 d[3];\nvoid main() {}');
ok('the counter reads mat4 + vec4[3] as 7 vectors, uChain[9] as its chain\'s 9, a sampler as none', ctl.other === 7 && ctl.chain === 9, ctl);
const cap = GLChain.maxChainSlots(SPEC_VECS), most = {};
for (const [name, steps, t] of PROGRAMS) {
  const g = glide(steps, t), refused = g.slots > cap;
  for (const [variant, extra] of Object.entries(VARIANTS)) {
    for (const globe of [false, true]) {
      const [vs, fs] = g.sources(extra, globe).map(vectorsOf), at = `${name} (${globe ? 'globe' : 'plane'}), ${variant}`;
      const m = most[variant] = most[variant] || { other: { n: -1 }, total: { n: -1 } };
      if (fs.other > m.other.n) m.other = { n: fs.other, at };
      if (!refused && fs.total > m.total.n) m.total = { n: fs.total, at };
      ok(`${at}: its fragment stage's uniforms besides uChain take ${fs.other} vectors, at most its variant's pin of ${PIN[variant]}`, fs.other <= PIN[variant], fs);
      if (refused) continue;
      ok(`${at}: its fragment stage takes ${fs.total} uniform vectors (uChain ${fs.chain}), at most WebGL2's ${SPEC_VECS}`, fs.total <= SPEC_VECS, fs);
      ok(`${at}: its vertex stage takes ${vs.total} uniform vectors, at most WebGL2's 256`, vs.total <= 256, vs);
    }
  }
}
// the must-fail: the staged program of the default example with PAD vectors more is over the spec minimum and its pin
const PAD = SPEC_VECS;
{
  const g = glide(PROGRAMS[1][1], 0.5), base = vectorsOf(g.sources(INV_CARRY_STAGED, false)[1]);
  const pad = vectorsOf(g.sources(INV_CARRY_STAGED, false)[1].replace(/(\bvoid main\b)/, `uniform vec4 uPad[${PAD}];\n$1`));
  ok(`the staged program with uniform vec4 uPad[${PAD}] more counts ${PAD} vectors more`, pad.other === base.other + PAD && pad.chain === base.chain, { base, pad });
  ok(`... so that it is over WebGL2's ${SPEC_VECS} and over its pin of ${PIN.staged}, as a row would report it`, pad.total > SPEC_VECS && pad.other > PIN.staged, pad);
}
console.log(`the chain cap at WebGL2's ${SPEC_VECS} vectors: ${cap} slots (GLChain.OTHER_UNIFORM_VECS ${GLChain.OTHER_UNIFORM_VECS})`);
for (const [v, m] of Object.entries(most)) console.log(`${v}: besides uChain at most ${m.other.n} (${m.other.at}); in all at most ${m.total.n} (${m.total.at}), of a chain within the cap`);
console.log(fails ? `${fails} checks FAILED` : `the standard inverse programs' uniform vectors are within WebGL2's ${SPEC_VECS} and their pins`);
process.exit(fails ? 1 : 0);
