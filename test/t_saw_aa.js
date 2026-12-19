// The antialiased saw's float32 error (#3887): DCOLOR's sawAA is the difference of Gsaw, the saw's antiderivative, over a width w (at
// least 1e-5). Unreduced, Gsaw(x +- w/2) is two numbers near x / 2 (ulp 2e-6 at x = 56, 8e-6 at 170) whose difference is fract(x) w (3e-6
// at w = 1e-5): the far members of a zoom glide, where ln |w| / q is large and its footprint tiny, drew the Tiles' lightness in steps of
// 0.19 of the saw (7 levels). The source's form takes fract(x) first, which is the same in reals (Gsaw(x + n) = Gsaw(x) + n / 2), and
// the difference is of numbers under 1.
// The shader's sawAA is read from the source (src/gl/01-state-glsl-2d.js), its text pinned, and run with every operation rounded to
// float32 (Math.fround), against float64, at every (x, w) of a grid: x = n + f for the whole n from -170 to 170 (the colour reads
// ln |w| / q: the far members at +56, the near copy's small |w| at the negative end) and f from 0 to 1 - 2^-20, w from the floor 1e-5
// to 1e-2. The bound of each cell is 2 ulp(1/2) / w, ulp(1/2) = 2^-24, from the rounding of f +- w/2 (each at most ulp(1/2)) and of
// Gsaw's two terms: 0.012 at w = 1e-5, 0.3 level of the lightness's saw 0.2 amplitude. The control: the unreduced form (the source
// before the fix) is far outside it (about 0.2 at x = 56).
// Run: node test/t_saw_aa.js
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'gl', '01-state-glsl-2d.js'), 'utf8');
let fails = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { fails++; console.log('FAIL', name, info); } };
const line = (re) => { const m = re.exec(src); return m ? m[0] : ''; };
const GSAW = 'float Gsaw(float x) { float f = fract(x); return 0.5 * floor(x) + 0.5 * f * f; }';
const SAWAA = 'float sawAA(float x, float w) { w = max(w, 1e-5); float f = fract(x); return (Gsaw(f + 0.5 * w) - Gsaw(f - 0.5 * w)) / w; }';
check('Gsaw is the source\'s line the emulation below follows', line(/float Gsaw\(float x\) \{[^\n]*/) === GSAW, line(/float Gsaw\(float x\) \{[^\n]*/));
check('sawAA takes fract(x) first, as the emulation below does', line(/float sawAA\(float x, float w\) \{[^\n]*/) === SAWAA, line(/float sawAA\(float x, float w\) \{[^\n]*/));
const fr = Math.fround;
const fract = (x) => fr(x - Math.floor(x));
const Gsaw32 = (x) => { const f = fract(x); return fr(fr(0.5 * Math.floor(x)) + fr(fr(0.5 * f) * f)); };
const reduced = (x, w) => { w = fr(Math.max(w, fr(1e-5))); const f = fract(x), h = fr(0.5 * w); return fr(fr(Gsaw32(fr(f + h)) - Gsaw32(fr(f - h))) / w); };
const unreduced = (x, w) => { w = fr(Math.max(w, fr(1e-5))); const h = fr(0.5 * w); return fr(fr(Gsaw32(fr(x + h)) - Gsaw32(fr(x - h))) / w); };
const Gsaw64 = (x) => { const f = x - Math.floor(x); return 0.5 * Math.floor(x) + 0.5 * f * f; };
const exact = (x, w) => { w = Math.max(w, fr(1e-5)); return (Gsaw64(x + 0.5 * w) - Gsaw64(x - 0.5 * w)) / w; };
const ULP_HALF = 2 ** -24;
const FS = [0, 2 ** -20, 1e-3, 0.1, 0.25, 0.5, 0.75, 0.9, 1 - 2 ** -12, 1 - 2 ** -20], WS = [1e-7, 1e-5, 2e-5, 1e-4, 1e-3, 1e-2];
let worst = 0, worstAt = null, cells = 0, over = 0, ctl = 0, ctlAt = null;
for (let k = -170; k <= 170; k++) for (const f of FS) for (const w of WS) {
  const x = fr(k + f), ww = Math.max(w, fr(1e-5));
  const e = Math.abs(reduced(x, w) - exact(x, w)), bound = 2 * ULP_HALF / ww;
  cells++;
  if (e > bound) over++;
  if (e / bound > worst) { worst = e / bound; worstAt = { x, w, e, bound }; }
  const u = Math.abs(unreduced(x, w) - exact(x, w));
  if (k >= 50 && k <= 60 && u > ctl) { ctl = u; ctlAt = { x, w }; }
}
check(`the source's form is inside 2 ulp(1/2) / w at every one of ${cells} cells (x -170 to 170, w 1e-5 to 1e-2)`, over === 0, { over, worstAt });
check('control: the unreduced form is outside that bound by far where the far members read it (x 50 to 60, error over 0.1)', ctl > 0.1, { ctl, ctlAt });
console.log(`t_saw_aa: ${n - fails} passed, ${fails} failed (the source's form: the largest error is ${(worst * 100).toFixed(0)} % of its bound; the unreduced form's largest at x 50-60: ${ctl.toFixed(3)})`);
process.exit(fails ? 1 : 0);
