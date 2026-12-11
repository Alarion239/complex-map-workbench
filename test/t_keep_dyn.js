'use strict';
// The inverse pass's carried colour keeps what a colour evaluation keeps, and nothing else in the program does (#3453): the carried
// variants define CX_KEEP and CX_KEEP_DYN (GLSLRoots.KEEP_FNS: the kept functions act only while cxKeepOn is set), and
// ixCarryColKept, the one wrapper ixShadeAdm calls, sets cxKeepOn around ixCarryCol alone. The walk evaluates the chain through the
// same cexp and powers with it off, so a program with no carried colour (the walk alone) defines neither, and no walker text
// touches the flag.
//   node test/t_keep_dyn.js
const vm = require('vm'), path = require('path');
const { preprocess, functions } = require('../ci/glsl_inline.js');
const { source } = require('./src_text');
const ctx = require('./lib/gl_vm').loadGL();
const { Funcs, Inverse, GLChain, GLR } = ctx;
vm.runInContext(source('seasong.js', path.join(__dirname, '..', 'src'), { esm: 'strip' }) + '\n;globalThis.SEASONG = SEASONG;', ctx, { filename: 'seasong.js' });
let fails = 0, n = 0;
const ok = (name, pass, detail) => { n++; if (!pass) { fails++; console.log('FAIL ' + name, detail === undefined ? '' : JSON.stringify(detail)); } };
const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
const { INV_CARRY: CARRY, INV_CARRY_WHOLE: CARRY_WHOLE } = GLR._src;
const steps = [St('pown', { n: 2 }), St('pown', { n: 50 })];
const built = steps.map(Funcs.build), info = GLChain.build(steps, built, 1024);
const bh = built.slice();
bh[0] = Inverse.homBuilt(built[0], Inverse.homOps(built[0], 0.5));
const inverse = GLChain.buildInverse(steps, bh);
const prog = (extra) => GLR._src.invSources(GLR.inverseB(1), false, [], extra, Object.assign({}, info, { inverse }))[1];
for (const [name, extra] of [['the carried colour (Inside regions)', CARRY], ['the carried colour (Everywhere)', CARRY_WHOLE]]) {
  const fs = prog(extra), pp = preprocess(fs);
  ok(`${name}: CX_KEEP and CX_KEEP_DYN are defined before the library`, /^#define CX_KEEP\n#define CX_KEEP_DYN\n/m.test(fs) && fs.indexOf('#define CX_KEEP_DYN') < fs.indexOf('bool cxKeepOn'), null);
  ok(`${name}: the kept functions act only under cxKeepOn`, pp.defines.get('CX_KEEP_IF') === 'cxKeepOn &&' && /cxKeepOn \?/.test(pp.defines.get('CX_EXP_UNDER') || '') && /cxKeepOn \?/.test(pp.defines.get('CX_EXP_LOW') || ''), { if: pp.defines.get('CX_KEEP_IF'), under: pp.defines.get('CX_EXP_UNDER'), low: pp.defines.get('CX_EXP_LOW') });
  const SET = /(?<!bool )\bcxKeepOn = (true|false);/g, sets = pp.text.match(SET) || [], fn = functions(pp.text).get('ixCarryColKept');
  ok(`${name}: cxKeepOn is set true and false once each, in ixCarryColKept`, sets.length === 2 && !!fn && (fn.text.match(SET) || []).length === 2 && /cxKeepOn = true;/.test(fn.text) && /cxKeepOn = false;/.test(fn.text), { sets, inWrapper: !!fn });
  const body = fn ? fn.text : '';
  ok(`${name}: the wrapper sets it around ixCarryCol alone, and returns after clearing it`, /cxKeepOn = true;\s*vec3 c = ixCarryCol\([^)]*\);\s*cxKeepOn = false;\s*return c;\s*}$/.test(body.trim()), body.slice(0, 400));
  const shade = functions(pp.text).get('ixShadeAdm'), calls = (pp.text.match(/\bixCarryCol\(/g) || []).length;
  ok(`${name}: ixCarryCol is called only by the wrapper, and ixShadeAdm calls the wrapper`, !!shade && /ixCarryColKept\(/.test(shade.text) && !/\bixCarryCol\(/.test(shade.text) && calls === 3, { calls });
}
const walk = prog(undefined), ppw = preprocess(walk);
ok('the walk alone (no carried colour): neither CX_KEEP nor CX_KEEP_DYN is defined, and its text has no cxKeepOn', !ppw.defines.has('CX_KEEP') && !ppw.defines.has('CX_KEEP_DYN') && !/\bcxKeepOn\b/.test(ppw.text) && ppw.defines.get('CX_EXP_LOW') === '-104.0', { low: ppw.defines.get('CX_EXP_LOW') });
ok('the inverse ops\' walker and library never mention cxKeepOn', !/\bcxKeepOn\b/.test(inverse.walker + inverse.lib), null);
console.log(`t_keep_dyn: ${n - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
