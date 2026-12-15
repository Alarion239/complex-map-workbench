'use strict';
// The renderer and the modules it reads (src/gl/*.js joined as build.py does, GLChain, Inverse, Funcs, ...) evaluated in
// a node vm context, for the unit tests that build shader programs as text, without a GPU (GLR._src).
//   const ctx = require('./lib/gl_vm').loadGL();   -> the context: ctx.GLR, ctx.GLChain, ctx.Inverse, ctx.Funcs, ...
//     (each module under its own name, NAMES' values)
const vm = require('vm'), path = require('path');
const { source } = require('../src_text');
const SRC = path.join(__dirname, '..', '..', 'src');
// the files in load order (each reads those before it) -> the name each one defines
const NAMES = { cx: 'CX', symbolic: 'Symbolic', parse: 'Expr', derivs: 'Derivs', natpaths: 'NatPaths', sheets: 'Sheets', formulasteps: 'FormulaSteps', funcs: 'Funcs', newtray: 'NewtRay', zoompane: 'ZoomPane', invops: 'InvOps', invpatterns: 'InvPatterns', inverse: 'Inverse', recognize: 'Recognize', calc: 'Calc', reversion: 'Reversion', glslroots: 'GLSLRoots', glslrev: 'GLSLRev', glslchainj: 'ChainJ', glsl: 'GLChain', regionlines: 'RegionLines', region: 'Region', constrpoc: 'ConstrPoc', constrortho: 'ConstrOrtho', constr: 'Constr', curves: 'Curves', palette: 'Palette', gl: 'GLR' };
function loadGL() {
  const ctx = { console, performance: { now: () => 0 }, setTimeout, clearTimeout };
  vm.createContext(ctx);
  for (const f of Object.keys(NAMES)) vm.runInContext(source(f + '.js', SRC, { esm: 'strip' }) + `\n;globalThis.${NAMES[f]} = ${NAMES[f]};`, ctx, { filename: f + '.js' });
  return ctx;
}
module.exports = { loadGL };
