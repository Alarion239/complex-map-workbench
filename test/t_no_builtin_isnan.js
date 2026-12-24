'use strict';
// No builtin isnan or isinf in the generated GLSL of a 2D or inverse stage. One such call turns off
// Metal fast math for the whole stage (ANGLE's ProgramMtl.mm), and no software-renderer suite can see that; the bit tests
// cx_isnan and cx_isinf (src/glsl.js) are the safe form. Only the 3D stages (src/gl/03-glsl-3d.js: the programs named
// land*, floor* and probe*) may call them. Every stage of every program is read, as the programs are built offline by
// test/t_gl_inverse.js and test/t_inverse_size.js: each of GLR._src.DEFS' programs (GLR._src.programSources) in every map
// mode, for the chain of each step type alone and of three typed formulas, and each step type's and formula's inverse
// program (GLR._src.invSources) on the plane and the globe, plain, carried (plain, staged, whole at once and lazy, lean).
//   node test/t_no_builtin_isnan.js
const { expanded } = require('../ci/glsl_inline.js');
const ctx = require('./lib/gl_vm').loadGL();
const { Funcs, GLChain, GLR } = ctx;
const { St, SUM10, VARIANTS } = require('./lib/inverse_chains').of(ctx);
const CHAINS = [...Object.keys(Funcs.DEFS).filter((t) => t !== 'deriv').map((t) => [t, [St(t)]]),
  ...[['sin(z)/z', 'sin(z)/z'], ['sum of ten terms', SUM10], ['zeta', 'zeta(z)']].map(([n, expr]) => [n, [St('custom', { expr })]])];
const MODES = [0, 1, 2, 3];
const THREE_D = /^(land|floor|probe)/;
const CALL = /\b(isnan|isinf)\s*\(/g;
// the least each scan reads: the 2D programs (every DEF but the 3D ones, in each map mode, for each chain) and the inverse
// programs (each chain that has an inverse, on the plane and the globe, in each variant); a scan that loses part of them fails
// the shared variants and the whole carried program built at once (VARIANTS holds its lazy form)
const SCANNED = [...Object.entries(VARIANTS), ['whole (at once)', GLR._src.INV_CARRY_WHOLE]];
const FLOOR = { programs: 13104, inverse: 468 };

// the calls in a stage as the compiler gets it (ci/glsl_inline.js's expanded: comments and code under a disabled #if out,
// macros expanded, one line, so a call is placed by its text around it and not by a line number) -> [{ text }]
const calls = (src) => {
  const text = expanded(src), out = [];
  for (const m of text.matchAll(CALL)) out.push({ name: m[1], text: text.slice(Math.max(0, m.index - 40), m.index + 60) });
  return out;
};
const seen = new Set();
let fails = 0, programs = 0, stages = 0, inverse = 0, skipped = 0;
const found3D = new Set(), threw = [];
const check = (name, stage, src, is3D, base) => {
  if (is3D) skipped++; else stages++;
  const c = calls(src);
  if (is3D) { if (c.length) found3D.add(base); return; }
  for (const x of c) {
    fails++;
    // (one report per stage text, not per chain and map mode it is built for)
    const key = `${base}|${stage}|${x.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    console.log(`FAIL ${name}, ${stage} stage: builtin ${x.name} (use cx_isnan or cx_isinf), in the expanded text (the compiler's, one line, so no line number): ...${x.text}...`);
  }
};

// the scanner itself, on a made-up stage: a call in a line comment, in a block comment and under a disabled #if is not
// reported; the one in code is
{
  const got = calls('float f(float x) {\n  // isnan(x) in a comment\n  /* isinf(x)\n  isnan(x) */\n#if 0\n  if (isnan(x)) return 2.0;\n#endif\n  return cx_isnan(x) || isinf(x) ? 1.0 : 0.0;\n}');
  if (got.length !== 1 || got[0].name !== 'isinf') { fails++; console.log('FAIL the scanner: want the one isinf call in code, got', JSON.stringify(got)); }
}

for (const [label, steps] of CHAINS) {
  const built = steps.map(Funcs.build), info = GLChain.build(steps, built);
  GLR.setChain(info);
  for (const name of Object.keys(GLR._src.DEFS)) for (const mode of MODES) {
    let s;
    try { s = GLR._src.programSources(name, mode); } catch (e) { threw.push(`${name} (map mode ${mode}, chain ${label}): ${e.message}`); continue; }
    const id = `${name} (map mode ${mode}, chain ${label})`, d3 = THREE_D.test(name);
    if (!d3) programs++;
    check(id, 'vertex', s[0], d3, name);
    check(id, 'fragment', s[1], d3, name);
  }
  if (!info.inverse || !info.inverse.ok) continue;
  for (const globe of [false, true]) for (const [kind, extra] of SCANNED) {
    const s = GLR._src.invSources(GLR.inverseB(1), globe, [], extra, info);
    programs++; inverse++;
    const name = `inverse ${kind} ${globe ? 'globe' : 'plane'} (chain ${label})`;
    check(name, 'vertex', s[0], false, name.replace(/ \(chain .*/, ''));
    check(name, 'fragment', s[1], false, name.replace(/ \(chain .*/, ''));
  }
}
if (!found3D.size) { fails++; console.log('FAIL no 3D stage calls isnan: the scan reads nothing, or the 3D stages changed (update THREE_D)'); }
// every program is built for every map mode, so a programSources that throws is a program not scanned
for (const t of threw) { fails++; console.log('FAIL programSources threw, so its stages were not scanned:', t); }
if (programs - inverse < FLOOR.programs) { fails++; console.log(`FAIL ${programs - inverse} 2D programs scanned, under the floor of ${FLOOR.programs}`); }
if (inverse < FLOOR.inverse) { fails++; console.log(`FAIL ${inverse} inverse programs scanned, under the floor of ${FLOOR.inverse}`); }
console.log(`${programs} 2D and inverse programs (${stages} stages; ${inverse} of them inverse; floors ${FLOOR.programs} and ${FLOOR.inverse}) checked over ${CHAINS.length} chains and ${MODES.length} map modes; ${skipped} 3D stages left out, of which ${[...found3D].sort().join(', ')} call it; ${threw.length} programSources threw`);
console.log(fails ? `${fails} failures: calls of the builtin isnan or isinf in 2D or inverse stages (${seen.size} distinct), or a scan that read less than it should` : 'no 2D or inverse stage calls the builtin isnan or isinf');
process.exit(fails ? 1 : 0);
