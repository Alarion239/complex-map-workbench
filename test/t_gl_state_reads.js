'use strict';
// The renderer's colour mask and scissor box are kept on the page's side (src/gl/04-tex-pass.js: setMask and maskNow,
// setScissor and scissorBox), so a pass puts them back without a read that waits for the GPU process (#3183; Chrome
// answers getParameter(COLOR_WRITEMASK) and (SCISSOR_BOX) with a round trip, about 150 and 70 µs idle on llvmpipe, longer
// behind queued work). In src/gl: no gl.colorMask or gl.scissor call but the helpers' own, and no getParameter read of
// COLOR_WRITEMASK or SCISSOR_BOX but scissorBox()'s first read of a context. A call that bypassed the helpers would
// leave the kept state stale, and a pass would put back the wrong mask or box. Run: node test/t_gl_state_reads.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'src', 'gl');
let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got !== undefined ? ' ' + JSON.stringify(got) : '')); } };
const HELPERS = ['function setMask(', 'function setScissor(', 'const scissorBox = '];
const hits = (re) => {
  const out = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((line, i) => {
      if (re.test(line) && !HELPERS.some((h) => line.includes(h))) out.push(`${f}:${i + 1}`);
    });
  }
  return out;
};
const helpers = fs.readFileSync(path.join(dir, '04-tex-pass.js'), 'utf8');
ok('control: 04-tex-pass.js defines setMask, setScissor and scissorBox', HELPERS.every((h) => helpers.includes(h)));
const cm = hits(/\bgl\.colorMask\(/), sc = hits(/\bgl\.scissor\(/), rd = hits(/getParameter\(\s*gl\.(COLOR_WRITEMASK|SCISSOR_BOX)\s*\)/);
ok('no gl.colorMask call outside setMask', cm.length === 0, cm);
ok('no gl.scissor call outside setScissor', sc.length === 0, sc);
ok('no getParameter read of COLOR_WRITEMASK or SCISSOR_BOX outside scissorBox', rd.length === 0, rd);
console.log(`t_gl_state_reads: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
