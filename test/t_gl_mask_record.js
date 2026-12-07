// The GPU layer's colour write mask (src/gl): every pass sets it through colorMask (04-tex-pass.js), which keeps
// it as cmNow, and a pass that changes it for a while (intoTex, the coarse band, the globe's depth pass) restores it
// from cmNow. A raw gl.colorMask call elsewhere would leave cmNow stale, and the next restore would set the wrong
// mask; a read back with gl.getParameter(gl.COLOR_WRITEMASK) waits on the GPU process in every frame that makes it.
// This finds both.
// Run: node test/t_gl_mask_record.js
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, '..', 'src', 'gl');
const raw = [], reads = [];
let setter = 0;
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.js')).sort()) {
  fs.readFileSync(path.join(DIR, f), 'utf8').split('\n').forEach((line, i) => {
    const at = `${f}:${i + 1}: ${line.trim()}`;
    if (/^\s*function colorMask\(/.test(line)) { setter++; return; }
    if (/\bgl\.colorMask\(/.test(line)) raw.push(at);
    if (/COLOR_WRITEMASK/.test(line)) reads.push(at);
  });
}
let fails = 0;
const ok = (c, msg, list) => {
  if (c) return;
  fails++; console.log('FAIL', msg);
  for (const l of list || []) console.log('  ', l);
};
ok(setter === 1, `one colorMask setter in src/gl (found ${setter})`);
ok(!raw.length, `${raw.length} raw gl.colorMask calls (colorMask keeps the mask's record)`, raw);
ok(!reads.length, `${reads.length} read backs of the write mask from the GPU (cmNow holds it)`, reads);
console.log(`${fails ? 'FAIL' : 'ok'}: ${3 - fails} of 3 checks`);
process.exit(fails ? 1 : 0);
