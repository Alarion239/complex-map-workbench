// The GPU layer's colour write mask and scissor box (src/gl): every pass sets the mask through colorMask
// (04-tex-pass.js), which keeps it as cmNow, and the box through setScissor, which keeps it for scissorBox(); a pass
// that changes either for a while (intoTex, the coarse band, the globe's depth pass, a scissored draw) restores it from
// there. A raw gl.colorMask or gl.scissor call elsewhere would leave the record stale, and the next restore would set
// the wrong mask or box; a read back with gl.getParameter(gl.COLOR_WRITEMASK) or (gl.SCISSOR_BOX) waits on the GPU
// process in every frame that makes it (scissorBox() reads the box a context starts with, once). This finds both.
// Run: node test/t_gl_mask_record.js
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, '..', 'src', 'gl');
const raw = [], reads = [], rawSc = [], readsSc = [];
let setter = 0, setterSc = 0, boxReader = 0;
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.js')).sort()) {
  fs.readFileSync(path.join(DIR, f), 'utf8').split('\n').forEach((line, i) => {
    const at = `${f}:${i + 1}: ${line.trim()}`;
    if (/^\s*function colorMask\(/.test(line)) { setter++; return; }
    if (/^\s*function setScissor\(/.test(line)) { setterSc++; return; }
    if (/^\s*const scissorBox = /.test(line)) { boxReader++; return; }
    if (/\bgl\.colorMask\(/.test(line)) raw.push(at);
    if (/COLOR_WRITEMASK/.test(line)) reads.push(at);
    if (/\bgl\.scissor\(/.test(line)) rawSc.push(at);
    if (/getParameter\(\s*gl\.SCISSOR_BOX\s*\)/.test(line)) readsSc.push(at);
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
ok(setterSc === 1 && boxReader === 1, `one setScissor setter and one scissorBox reader in src/gl (found ${setterSc}, ${boxReader})`);
ok(!rawSc.length, `${rawSc.length} raw gl.scissor calls (setScissor keeps the box's record)`, rawSc);
ok(!readsSc.length, `${readsSc.length} read backs of the scissor box from the GPU (scissorBox() holds it)`, readsSc);
console.log(`${fails ? 'FAIL' : 'ok'}: ${6 - fails} of 6 checks`);
process.exit(fails ? 1 : 0);
