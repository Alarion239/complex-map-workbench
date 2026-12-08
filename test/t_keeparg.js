// A power's argument kept in a colour evaluation (#3341, GLSLRoots.KEEP_FNS in GLChain.LIB). Software renderers flush
// float32 subnormals to 0, so a GPU row cannot show how cx_keepout treats one: here its GLSL text runs as JavaScript, in
// double precision, where a subnormal stays one.
// - cx_keepout(w, z) is true for a finite, nonzero base z and w below float32's least normal (0, or a subnormal such as
//   cpowr's z^4.5 at |z| = 1e-9, about 3e-41, which a GPU that keeps subnormals passes through) or with no finite value
//   (infinity, NaN); false for w at or above the least normal and under 3e38, and for a base of 0 or no finite value;
// - the argument n arg z is formed only where the stand-in is drawn: carg appears in KEEP_FNS only on the line that
//   returns cx_keepat after cx_keepout, and cx_keepout and cx_keepat only under CX_KEEP;
// - GLChain.LIB holds KEEP_FNS once, ahead of cpowr, which calls cx_keeparg.
// Run: node test/t_keeparg.js
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
const GLChain = require('../src/glsl.js');
const { GLSLRoots } = require('../src/glslroots.js');
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
const F = GLSLRoots.KEEP_FNS;
ok(typeof F === 'string' && F.length > 0, 'GLSLRoots.KEEP_FNS is the helpers\' GLSL');

// cx_keepout's text, as JavaScript: the function's header and the GLSL built-ins it calls
const m = /bool cx_keepout\(vec2 w, vec2 z\) \{\n([\s\S]*?)\n\}/.exec(F);
ok(!!m, 'KEEP_FNS defines cx_keepout(vec2 w, vec2 z)');
const keepout = m ? new Function('w', 'z', m[1].replace(/\babs\(/g, 'Math.abs(').replace(/\bmax\(/g, 'Math.max(')) : () => null;
const P = (x, y) => ({ x, y });
const z = P(1e-9 * Math.cos(0.3), 1e-9 * Math.sin(0.3));
const ROWS = [
  ['w = 0', P(0, 0), z, true],
  ['w subnormal (cpowr z^4.5 at |z| = 1e-9)', P(3e-41, -1e-41), z, true],
  ['w a subnormal in one component, 0 in the other', P(0, 1e-40), z, true],
  ['w infinite', P(Infinity, 0), z, true],
  ['w NaN', P(NaN, 1), z, true],
  ['w at least normal (1.2e-38)', P(1.2e-38, 0), z, false],
  ['w 1e-30', P(1e-30, -1e-30), z, false],
  ['w 2e38', P(2e38, 0), z, false],
  ['base 0', P(0, 0), P(0, 0), false],
  ['base infinite', P(0, 0), P(Infinity, 0), false],
];
for (const [name, w, b, want] of ROWS) ok(keepout(w, b) === want, `cx_keepout, ${name}: ${want} (got ${keepout(w, b)})`);

// the argument only where the stand-in is drawn, and the stand-in's functions only under CX_KEEP
const lines = F.split('\n');
const argLines = lines.filter((l) => /\bcarg\(/.test(l));
ok(argLines.length === 1 && /^ {2}if \(cx_keepout\(w, z\)\) return cx_keepat\(w, n \* carg\(z\)\);$/.test(argLines[0]), `n arg z is formed only after cx_keepout: ${JSON.stringify(argLines)}`);
const guarded = F.slice(0, F.indexOf('#endif'));
ok(F.startsWith('#ifdef CX_KEEP\n') && /bool cx_keepout/.test(guarded) && /vec2 cx_keepat/.test(guarded), 'cx_keepout and cx_keepat are defined only under CX_KEEP');

// GLChain.LIB takes KEEP_FNS once, ahead of cpowr
const L = GLChain.LIB, at = L.indexOf(F);
ok(at >= 0 && L.indexOf(F, at + 1) < 0 && at < L.indexOf('vec2 cpowr('), 'GLChain.LIB holds KEEP_FNS once, ahead of cpowr');
ok(/return cx_keeparg\(vec2\(m \* cx_cos\(t\), m \* cx_sin\(t\)\), z, t\);/.test(L), 'cpowr keeps its argument with its own t');

console.log(`${fails ? 'FAIL' : 'ok'} t_keeparg: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
