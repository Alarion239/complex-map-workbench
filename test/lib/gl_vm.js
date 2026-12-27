'use strict';
// The renderer and the modules it reads (src/gl/*.js joined as build.py does, GLChain, Inverse, Funcs, ...) evaluated in
// a node vm context, for the unit tests that build shader programs as text, without a GPU (GLR._src).
//   const ctx = require('./lib/gl_vm').loadGL([edits]);   -> the context: ctx.GLR, ctx.GLChain, ctx.Inverse, ctx.Funcs, ...
//     (each module under its own name, NAMES' values)
const vm = require('vm'), path = require('path');
const { source } = require('../src_text');
const SRC = path.join(__dirname, '..', '..', 'src');
// the files in load order (each reads those before it) -> the name each one defines
const NAMES = { cx: 'CX', symbolic: 'Symbolic', parse: 'Expr', derivs: 'Derivs', natpaths: 'NatPaths', sheets: 'Sheets', formulasteps: 'FormulaSteps', funcs: 'Funcs', newtray: 'NewtRay', zoompane: 'ZoomPane', invrept: 'InvRept', invops: 'InvOps', invpatterns: 'InvPatterns', inverse: 'Inverse', recognize: 'Recognize', calc: 'Calc', reversion: 'Reversion', glslroots: 'GLSLRoots', glslrev: 'GLSLRev', glslchainj: 'ChainJ', glsllogs: 'LogLoop', glslspecial: 'GLSLSpecial', glsl: 'GLChain', regionlines: 'RegionLines', region: 'Region', constrpoc: 'ConstrPoc', constrortho: 'ConstrOrtho', constr: 'Constr', curves: 'Curves', palette: 'Palette', gl: 'GLR' };
// edits: [{ file: 'gl.js', from, to }], a source line changed before it is evaluated (a test's other build of one constant); a line that is not
// there throws, so a row that reads such a build cannot hold of the unedited one
function loadGL(edits = []) {
  const ctx = { console, performance: { now: () => 0 }, setTimeout, clearTimeout };
  vm.createContext(ctx);
  const done = new Set();
  for (const f of Object.keys(NAMES)) {
    let text = source(f + '.js', SRC, { esm: 'strip' });
    edits.forEach((e, i) => { if (e.file === f + '.js' && text.includes(e.from)) { text = text.replace(e.from, e.to); done.add(i); } });
    vm.runInContext(text + `\n;globalThis.${NAMES[f]} = ${NAMES[f]};`, ctx, { filename: f + '.js' });
  }
  edits.forEach((e, i) => { if (!done.has(i)) throw new Error(`gl_vm: no "${e.from}" in ${e.file}`); });
  return ctx;
}
module.exports = { loadGL };
