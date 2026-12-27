'use strict';
// The colour plot's fragment stage builds one copy of F (#3065, src/gl/01-colorplot.js, no GPU). A compiler inlines
// every call of mapF, the chain's whole map, and unrolls a loop whose count is a constant, so each call in such a loop
// is a copy per pass: the copies are what a renderer that builds its pipelines on the CPU (llvmpipe, Metal, D3D11)
// spends a first visit's first picture on. The rows, on COLORPLOT_FS's text as the color program's fragment stage ends
// with it (test/lib/gl_vm.js, a chain of one step):
//   (a) mapF is called at one place;
//   (b) that call is inside a for loop whose bound reads a uniform: the bound is a uniform, or a variable whose
//       declaration's initializer reads one (`int last = uNoValue == 1 ? ...`), the count uNoValue sets, which no
//       compiler can unroll. A literal, a const, a #define or a variable set from those is not such a bound;
//   (c) COLORPLOT_ONE_F's off switch (false) builds COLORPLOT_FS as it was before the loop, at 6c6a05270, byte for
//       byte (its SHA-1, OFF_SHA1): the unrolled form, for a renderer that the loop costs. When the text the two forms
//       share changes, OFF_SHA1 is that of the off form's new text.
// Run: node test/t_color_plot_one_f.js
const crypto = require('crypto');
const { loadGL } = require('./lib/gl_vm');
const { braced } = require('./src_text');
const OFF_SHA1 = 'df80253b0532d523cdf828ecc9202e4e6165ca88';
let bad = 0, n = 0;
const check = (name, ok, info) => {
  n++;
  if (ok) return;
  bad++;
  console.log('FAIL', name, JSON.stringify(info));
};

// the color program's fragment stage, with COLORPLOT_ONE_F as the source sets it or switched off -> [the whole stage,
// COLORPLOT_FS: its text from NO_FIN's noFin on]
function colorFs(off) {
  const SWITCH = 'const COLORPLOT_ONE_F = true;';
  const ctx = loadGL(off ? [{ file: 'gl.js', from: SWITCH, to: 'const COLORPLOT_ONE_F = false;' }] : []);
  const { Funcs, GLChain, GLR } = ctx;
  const steps = [{ type: 'exp', params: Funcs.defaults('exp'), on: true }];
  GLR.setChain(GLChain.build(steps, steps.map(Funcs.build), 1024));
  const all = GLR._src.programSources('color', 0)[1];
  return [all, all.slice(all.lastIndexOf('\nbool noFin('))];
}

const [all, text] = colorFs(false);
check('the color program\'s fragment stage ends with COLORPLOT_FS', /\bvoid main\(\)/.test(text));
// (the GLSL without its comments)
const fs = text.replace(/\/\/[^\n]*/g, '');
const calls = [...fs.matchAll(/\bmapF\s*\(/g)].map((m) => m.index);
check('(a) COLORPLOT_FS calls mapF at one place', calls.length === 1, { calls: calls.length });
// (the conditions of the for loops whose body holds the first call)
const loops = [];
for (const m of fs.matchAll(/\bfor\s*\(([^;]*);([^;]*);[^)]*\)\s*\{/g)) {
  const open = m.index + m[0].length - 1;
  const end = open + braced(fs, open, 'a for loop\'s body').length;
  if (calls.length && m.index < calls[0] && calls[0] < end) loops.push(m[2].trim());
}
check('(b) the call is inside a for loop', loops.length > 0, loops);
// (the stage's uniforms; a name reads a uniform when it is one, or is an int declared with an initializer that
// names one)
const uniformDecls = all.replace(/\/\/[^\n]*/g, '').matchAll(/\buniform\s+(?:(?:lowp|mediump|highp)\s+)?\w+\s+(\w+)/g);
const uniforms = new Set([...uniformDecls].map((m) => m[1]));
const readsUniform = (name, seen = new Set()) => {
  if (uniforms.has(name)) return true;
  if (seen.has(name)) return false;
  seen.add(name);
  const decl = new RegExp(`\\bint\\s+${name}\\s*=\\s*([^;]+);`).exec(fs);
  return !!decl && (decl[1].match(/[A-Za-z_]\w*/g) || []).some((w) => readsUniform(w, seen));
};
// (a bound's names: those on the right side of the loop's comparison)
const bound = (cond) => ((/(?:<=|<|>=|>|!=)\s*(.+)$/.exec(cond) || [])[1] || '').match(/[A-Za-z_]\w*/g) || [];
const bounds = loops.map((c) => ({ cond: c, uniform: bound(c).some((w) => readsUniform(w)) }));
check('(b) every loop around the call has a bound that reads a uniform',
  loops.length > 0 && bounds.every((b) => b.uniform), bounds);

const off = colorFs(true)[1];
const sha1 = crypto.createHash('sha1').update(off).digest('hex');
check('(c) COLORPLOT_ONE_F = false builds 6c6a05270\'s COLORPLOT_FS', sha1 === OFF_SHA1,
  { sha1, calls: off.split('mapF(').length - 1 });
console.log(`${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
