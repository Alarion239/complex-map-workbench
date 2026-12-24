'use strict';
// No builtin isnan or isinf in the generated GLSL of a 2D or inverse stage (#4046, #4036 item 13). One such call turns off
// Metal fast math for the whole stage (ANGLE's ProgramMtl.mm), and no software-renderer suite can see that; the bit tests
// cx_isnan and cx_isinf (src/glsl.js) are the safe form. Only the 3D stages (src/gl/03-glsl-3d.js: the programs named
// land*, floor* and probe*) may call them. Every stage of every program is read, as the programs are built offline by
// test/t_gl_inverse.js and test/t_inverse_size.js: each of GLR._src.DEFS' programs (GLR._src.programSources) in every map
// mode, for the chain of each step type alone and of three typed formulas, and each step type's and formula's inverse
// program (GLR._src.invSources) on the plane and the globe, plain, carried (plain, staged, whole and lazy, lean).
//   node test/t_no_builtin_isnan.js
const { Funcs, GLChain, GLR } = require('./lib/gl_vm').loadGL();
const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
const SUM10 = 'sin(z)+cos(2z)+exp(z/3)+log(z+2)+z^5+1/(z-1)+sqrt(z)+tan(z/2)+sinh(z)+z^2*exp(-z)';
const CHAINS = [...Object.keys(Funcs.DEFS).filter((t) => t !== 'deriv').map((t) => [t, [St(t)]]),
  ...[['sin(z)/z', 'sin(z)/z'], ['sum of ten terms', SUM10], ['zeta', 'zeta(z)']].map(([n, expr]) => [n, [St('custom', { expr })]])];
const MODES = [0, 1, 2, 3];
const THREE_D = /^(land|floor|probe)/;
const CALL = /\b(isnan|isinf)\s*\(/;
const { INV_CARRY, INV_CARRY_STAGED, INV_CARRY_WHOLE } = GLR._src;
const lean = (extra) => GLR.leanProbe.extra({ prep: { rspec: [] } }, { ok: true, kind: 7, stage: 0 }, extra, 1, false);
const EXTRAS = [['plain', undefined], ['carried', INV_CARRY], ['staged', INV_CARRY_STAGED], ['whole', INV_CARRY_WHOLE],
  ['whole lazy', Object.assign({ lazy: true }, INV_CARRY_WHOLE)], ['lean', lean(INV_CARRY)]];

// the calls in a stage's text (comments left out; the line numbers kept) -> [{ line, text }]
const calls = (src) => {
  const out = [];
  src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).split('\n').forEach((l, i) => {
    const code = l.replace(/\/\/.*$/, '');
    if (CALL.test(code)) out.push({ line: i + 1, text: code.trim().slice(0, 120) });
  });
  return out;
};
const seen = new Set();
let fails = 0, programs = 0, stages = 0, inverse = 0, skipped = 0;
const found3D = new Set();
const check = (name, stage, src, is3D, base) => {
  if (is3D) skipped++; else stages++;
  const c = calls(src);
  if (is3D) { if (c.length) found3D.add(base); return; }
  for (const x of c) {
    fails++;
    // (one report per stage text, not per chain and map mode it is built for)
    const key = `${base}|${stage}|${x.line}|${x.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    console.log(`FAIL ${name}, ${stage} stage, line ${x.line}: builtin ${CALL.exec(x.text)[1]} (use cx_isnan or cx_isinf): ${x.text}`);
  }
};

// the scanner itself, on a made-up stage
{
  const got = calls('float f(float x) {\n  // isnan(x) in a comment\n  /* isinf(x)\n  isnan(x) */\n  return cx_isnan(x) || isnan(x) ? 1.0 : 0.0;\n}');
  if (got.length !== 1 || got[0].line !== 5) { fails++; console.log('FAIL the scanner: want one call at line 5, got', JSON.stringify(got)); }
}

for (const [label, steps] of CHAINS) {
  const built = steps.map(Funcs.build), info = GLChain.build(steps, built);
  GLR.setChain(info);
  for (const name of Object.keys(GLR._src.DEFS)) for (const mode of MODES) {
    let s;
    try { s = GLR._src.programSources(name, mode); } catch (e) { continue; }
    const id = `${name} (map mode ${mode}, chain ${label})`, d3 = THREE_D.test(name);
    if (!d3) programs++;
    check(id, 'vertex', s[0], d3, name);
    check(id, 'fragment', s[1], d3, name);
  }
  if (!info.inverse || !info.inverse.ok) continue;
  for (const globe of [false, true]) for (const [kind, extra] of EXTRAS) {
    const s = GLR._src.invSources(GLR.inverseB(1), globe, [], extra, info);
    programs++; inverse++;
    const name = `inverse ${kind} ${globe ? 'globe' : 'plane'} (chain ${label})`;
    check(name, 'vertex', s[0], false, name.replace(/ \(chain .*/, ''));
    check(name, 'fragment', s[1], false, name.replace(/ \(chain .*/, ''));
  }
}
if (!found3D.size) { fails++; console.log('FAIL no 3D stage calls isnan: the scan reads nothing, or the 3D stages changed (update THREE_D)'); }
console.log(`${programs} 2D and inverse programs (${stages} stages; ${inverse} of them inverse) checked over ${CHAINS.length} chains and ${MODES.length} map modes; ${skipped} 3D stages left out, of which ${[...found3D].sort().join(', ')} call it`);
console.log(fails ? `${fails} calls (${seen.size} distinct) of the builtin isnan or isinf in 2D or inverse stages` : 'no 2D or inverse stage calls the builtin isnan or isinf');
process.exit(fails ? 1 : 0);
