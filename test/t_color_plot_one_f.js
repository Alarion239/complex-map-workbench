'use strict';
// The colour plot's fragment stage builds one copy of F (#3065, src/gl/01-colorplot.js, no GPU). A compiler inlines every call of
// mapF, the chain's whole map, and unrolls a loop whose count is a constant, so each call in such a loop is a copy per pass: the
// copies are what a renderer that builds its pipelines on the CPU (llvmpipe, Metal, D3D11) spends a first visit's first picture
// on. The rows, on COLORPLOT_FS's text:
//   (a) mapF is called at one place;
//   (b) that call is inside a for loop whose bound is a variable of main, not a literal or a const: the count the uniform
//       uNoValue sets, which no compiler can unroll.
// Run: node test/t_color_plot_one_f.js
const { glText } = require('./src_text');
const text = glText();
let bad = 0, n = 0;
const check = (name, ok, info) => { n++; if (!ok) { bad++; console.log('FAIL', name, JSON.stringify(info)); } };

const at = text.indexOf('  const COLORPLOT_FS = ');
check('COLORPLOT_FS is found in the GPU layer', at >= 0);
const a = text.indexOf('`', at) + 1;
// (the GLSL without its comments)
const fs = text.slice(a, text.indexOf('`;', a)).replace(/\/\/[^\n]*/g, '');
const calls = [...fs.matchAll(/\bmapF\s*\(/g)].map((m) => m.index);
check('(a) COLORPLOT_FS calls mapF at one place', calls.length === 1, { calls: calls.length });
// (the for loops whose body holds the first call: each loop's header and its body's braces, by depth)
const loops = [];
for (const m of fs.matchAll(/\bfor\s*\(([^;]*);([^;]*);[^)]*\)\s*\{/g)) {
  let d = 0, end = -1;
  for (let i = m.index + m[0].length - 1; i < fs.length; i++) { if (fs[i] === '{') d++; else if (fs[i] === '}' && --d === 0) { end = i; break; } }
  if (calls.length && m.index < calls[0] && calls[0] < end) loops.push(m[2].trim());
}
check('(b) the call is inside a for loop', loops.length > 0, loops);
const consts = new Set([...fs.matchAll(/\bconst\s+int\s+(\w+)/g)].map((m) => m[1]));
// (a bound: the right side of the loop's comparison; constant when it is a literal or only consts, numbers and operators)
const constant = (cond) => {
  const rhs = (/(?:<=|<|>=|>|!=)\s*(.+)$/.exec(cond) || [])[1] || '';
  return !rhs || (rhs.match(/[A-Za-z_]\w*/g) || []).every((w) => consts.has(w));
};
check('(b) no loop around the call has a constant count', loops.length > 0 && loops.every((c) => !constant(c)), loops);
console.log(`${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
