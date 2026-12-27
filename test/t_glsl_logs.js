// A large typed formula's run of log terms as one loop (src/glsllogs.js, #4044): which formulas take the loop, and what
// it leaves in their GLSL. A shader compiler that inlines every call (Direct3D's FXC behind ANGLE, the Vulkan drivers)
// compiles a copy of clog per call site, so the Mountain King's step (the example In the Hall of the Mountain King, 29
// logs) is counted by its clog call sites and its inlined size (ci/glsl_inline.js, as ci/fxc_size.js sizes a program):
//   - LogLoop.CLOG_KIB is the inlined size of the library's clog, within 2 %;
//   - the Mountain King's log sum (cxs2r0_f) calls clog from 3 sites, its sheet code (cxs2r0_s) clog from 6 and cxs0_dig
//     from 3, and the map inlines to at most MK_KIB (written out: 87 KiB, 29 sites, 58 and 29);
//   - a run whose logs inline to at most LogLoop.LOOP_KIB (9 terms, 18 logs) is written out, one of 10 terms is a loop;
//   - terms with a branch node in an argument (a root, a log, a non-integer power) or inside a sum's loop are written out.
// Run: node test/t_glsl_logs.js
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
global.Region = require('../src/region.js');
global.Curves = require('../src/curves.js');
const GLChain = require('../src/glsl.js');
global.GLChain = GLChain;
const P = require('../src/params.js');
const { LogLoop } = require('../src/glsllogs.js');
const { SEASONG } = require('../src/seasong.js');
const { inline } = require('../ci/glsl_inline.js');
const fs = require('fs'), path = require('path');
P._local([]);
let fails = 0, n = 0;
const ok = (c, msg, info) => { n++; if (!c) { fails++; console.log('FAIL', msg, info === undefined ? '' : JSON.stringify(info)); } };
// the Mountain King's log sum inlined: at most this. Measured 48.0 KiB (87.1 KiB written out: the loop takes 26 of its 29
// clog copies, 1.22 KiB each), with a margin of one clog copy: a term the loop gives back (its two logs, two copies)
// fails it, and so does any other growth past one copy.
const MK_KIB = 48.0 + LogLoop.CLOG_KIB;
// (the chains' uniforms: the page's GPUs give 1024 vectors and more; the WebGL2 minimum, the default here, is short of the Mountain King's)
GLChain.setUniformVecs(1024);
const S = (type, params) => ({ type, params: Object.assign(Funcs.defaults(type), params || {}), on: true });
const source = (steps) => GLChain.build(steps, Funcs.applyRepeats(steps, steps.map((s) => Funcs.build(s)))).source;
// the text of the function named name, and its call sites of fn
const { body, sites } = eval(fs.readFileSync(path.join(__dirname, 'lib', 'glsl_fn.js'), 'utf8'));
const LOOP = /\bfor \(int cxs\d+\w*_j = 0;/;

ok(Math.abs(inline(GLChain.LIB, 'clog').size / 1024 / LogLoop.CLOG_KIB - 1) <= 0.02, 'CLOG_KIB is the inlined size of the library\'s clog', inline(GLChain.LIB, 'clog').size / 1024);

const mk = source(SEASONG.steps.map((s) => S(s.type, s.params)));
const f = body(mk, 'cxs2r0_f'), s = body(mk, 'cxs2r0_s');
ok(f !== null && sites(f, 'clog') === 3, 'the Mountain King\'s log sum calls clog from 3 sites', f && sites(f, 'clog'));
ok(s !== null && sites(s, 'clog') === 6, 'its sheet code calls clog from 6 sites', s && sites(s, 'clog'));
ok(s !== null && sites(s, 'cxs0_dig') === 3, 'its sheet code reads the logs\' digits from 3 sites (the first term\'s, the loop\'s P\'s and Q\'s)', s && sites(s, 'cxs0_dig'));
const kib = inline(`${GLChain.LIB}\n${mk}`, 'cxs2r0_f').size / 1024;
ok(kib <= MK_KIB, `the Mountain King's log sum inlines to at most ${MK_KIB.toFixed(2)} KiB`, kib.toFixed(1));

// c_k (log(z - a_k) - log(1 - z/b_k)) for k = 1..m, after a term of another shape
const terms = (m, arg = (k) => `z-${k / 10}`) => 'log(z)' + Array.from({ length: m }, (_, i) => `+${i + 2}/12*(log(${arg(i + 1)})-log(1-z/${i + 3}))`).join('');
const custom = (expr) => source([S('custom', { expr, cut: 180 })]);
ok(2 * 9 * LogLoop.CLOG_KIB <= LogLoop.LOOP_KIB && 2 * 10 * LogLoop.CLOG_KIB > LogLoop.LOOP_KIB, 'the gate falls between 9 terms and 10');
const nine = custom(terms(9)), ten = custom(terms(10));
ok(!LOOP.test(nine) && sites(body(nine, 'cxs1_f') || '', 'clog') === 19, 'a run of 9 terms is written out', sites(body(nine, 'cxs1_f') || '', 'clog'));
ok(LOOP.test(ten) && sites(body(ten, 'cxs1_f') || '', 'clog') === 3, 'a run of 10 terms is a loop', sites(body(ten, 'cxs1_f') || '', 'clog'));
for (const [what, expr] of [['a root in an argument', terms(12, (k) => `\\sqrt{z}-${k}`)], ['a log in an argument', terms(12, (k) => `\\log(z)-${k}`)],
  ['a non-integer power in an argument', terms(12, (k) => `z^{1.5}-${k}`)], ['the run inside a sum', `\\sum_{n=1}^{3} (${terms(12, (k) => `z-${k}n`)})`]]) {
  ok(!LOOP.test(custom(expr)), `${what}: written out`);
}

console.log(fails ? `${fails}/${n} FAILED` : `${n}/${n} passed`);
process.exit(fails ? 1 : 0);
