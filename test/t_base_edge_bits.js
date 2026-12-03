// The region template's base-edge bits (baseEdgeBits, src/gl/03-carry-centre.js), which REGION_VS's carry option reads
// from aTpl1.w for vE (CARRY_CENTRE_VS): bit k of a sub-triangle is set when the edge opposite its corner k lies on the
// base triangle's edge, both ends on j = 0, on i = 0 or on i + j = L, the template's integer points (i, j). Checked:
// every sub-triangle of every L to MAX_L against that rule, as regionTemplate orders its corners; the template's record
// carries the bits in its eighth float (regionTemplate's text); REGION_VS's part reads them from aTpl1.w, with no float
// compare on the corners' places; and, for the same L, the rule is what float32 compares on the places i / L would give
// (the shader's earlier test, which rests on that rounding).
// Run: node test/t_base_edge_bits.js
const fs = require('fs'), path = require('path');
const { glText, fnText } = require('./src_text');
const { GLR } = require('./lib/gl_vm').loadGL();
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
// (L to MAX_L: the template's sizes reach 2^9; float32's places checked to the same)
const MAX_L = 1024;
const bits = GLR._src.baseEdgeBits;
check('GLR._src.baseEdgeBits is a function', typeof bits === 'function');
if (typeof bits === 'function') {
  const f = Math.fround, onRule = (a, b, L) => (a[1] === 0 && b[1] === 0) || (a[0] === 0 && b[0] === 0) || (a[0] + a[1] === L && b[0] + b[1] === L);
  const onFloat = (a, b, L) => { const p = (q) => [f(q[0] / L), f(q[1] / L)]; const A = p(a), B = p(b); return (A[1] === 0 && B[1] === 0) || (A[0] === 0 && B[0] === 0) || (f(A[0] + A[1]) === 1 && f(B[0] + B[1]) === 1); };
  let wrong = null, floatOff = null, onCount = 0, tris = 0;
  for (let L = 1; L <= MAX_L && !wrong; L++) {
    for (let i = 0; i < L; i++) for (let j = 0; i + j < L; j++) {
      const ts = [[[i, j], [i + 1, j], [i, j + 1]]];
      if (i + j < L - 1) ts.push([[i + 1, j], [i + 1, j + 1], [i, j + 1]]);
      for (const t of ts) {
        tris++;
        const m = bits(t, L);
        for (let k = 0; k < 3; k++) {
          const a = t[(k + 1) % 3], b = t[(k + 2) % 3], want = onRule(a, b, L), got = ((m >> k) & 1) === 1;
          if (got !== want && !wrong) wrong = { L, t, k, m };
          if (onFloat(a, b, L) !== want && !floatOff) floatOff = { L, t, k };
          if (want) onCount++;
        }
      }
    }
  }
  check(`every sub-triangle's bits, L 1 to ${MAX_L}: bit k is the edge opposite corner k on the base triangle's edge`, !wrong, JSON.stringify(wrong));
  check('the base triangle\'s edges are 3 L sub-triangle edges for each L', onCount === 3 * MAX_L * (MAX_L + 1) / 2, `${onCount} of ${tris} triangles`);
  check(`the rule agrees with float32 compares on the places i / L, L 1 to ${MAX_L}`, !floatOff, JSON.stringify(floatOff));
  check('L = 1: the one sub-triangle is the base triangle, all three bits', bits([[0, 0], [1, 0], [0, 1]], 1) === 7);
}
const tpl = fnText(glText(), 'regionTemplate');
check('regionTemplate puts baseEdgeBits(t, L) in each record\'s eighth float, after the corner k', /eb = baseEdgeBits\(t, L\)/.test(tpl) && /\bk, eb, id\[0\]/.test(tpl), tpl.slice(0, 200));
const centre = fs.readFileSync(path.join(__dirname, '..', 'src', 'gl', '03-carry-centre.js'), 'utf8');
const vs = (/const CARRY_CENTRE_VS = `([^`]*)`/.exec(centre) || [])[1] || '';
check('CARRY_CENTRE_VS reads vE from aTpl1.w', /aTpl1\.w/.test(vs) && /vE = /.test(vs), vs);
check('no float compare on the corners\' places: onBase is gone from the renderer', !/onBase\(/.test(glText()));
console.log(`${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
