'use strict';
// The GPU's Lanczos kernel (src/glslspecial.js, GAMMA_LIB: CX_LANCZOS, cx_lanczos) against its generator's fixture
// (test/fixtures/lanczos6.json, written by tools/lanczos_coeffs.py; issue #4038):
// - its literals: each of CX_LANCZOS, the shift g - 1/2, g and sqrt(2 pi) is the float32 of the fixture's value
//   (Math.fround), and g and the shift are exact in float32;
// - its truncation error: Gamma(Z) = S(Z) e^M(Z) with those float32 literals, evaluated in double, against CX.lgamma on
//   the line Re Z = 1/2 (|Im Z| <= 300, where the sup of the error lies), the box 1/2 <= Re Z <= 8, |Im Z| <= 8, and
//   the ring out to 40 (Re Z >= 1/2): no relative error above the fixture's head_sup_float32 (Godfrey's g = 5 set in
//   its own form, with its float32 literals: the bar of #4038's ruling), and the fixture's float32 sup below it;
// - controls, each of which the same checks must fail: c1 moved by 1e-6 of the sum of |c_k|, and the generator's set at
//   Boost's g (the fixture's control).
// Run: node test/t_glsl_lanczos.js   (exit code 1 on any failure)
const fs = require('fs');
const path = require('path');
global.CX = require('../src/cx.js');

const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'lanczos6.json'), 'utf8'));
const SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'glslspecial.js'), 'utf8');
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
const f32 = (s) => Math.fround(Number(s));

// the shader's literals
const arr = /const float CX_LANCZOS\[(\d+)\] = float\[\1\]\(([^)]*)\);/.exec(SRC);
const shiftLit = /vec2 cx_lanczos\(vec2 z, out vec2 M\) \{\s*vec2 t = z \+ vec2\(([-0-9.e]+), 0\.0\)/.exec(SRC);
const gLit = /\n {2}M = cmul\(z - vec2\(0\.5, 0\.0\), clog\(t, CX_PI, 0\.0\) - vec2\(1\.0, 0\.0\)\) - vec2\(([0-9.e]+), 0\.0\);/.exec(SRC);
const s2pLit = /\n {2}return S \* ([0-9.e]+);\n\}\nvec2 cx_lgamma1/.exec(SRC);
check('the shader has CX_LANCZOS, the shift and g in cx_lanczos and its sqrt(2 pi)', !!(arr && shiftLit && gLit && s2pLit));
if (!(arr && shiftLit && gLit && s2pLit)) { console.log(`${n - bad}/${n} passed`); process.exit(1); }
const shader = { c: arr[2].split(',').map((s) => f32(s.trim())), shift: f32(shiftLit[1]), g: f32(gLit[1]), s2p: f32(s2pLit[1]) };

// (a) the literals are the fixture's, in float32
const literalsOf = (k) => k.c.length === FX.c.length && k.c.every((v, i) => v === f32(FX.c[i])) && k.shift === f32(FX.shift) && k.g === f32(FX.g) && k.s2p === Math.fround(Math.sqrt(2 * Math.PI));
check(`literals: CX_LANCZOS, g - 1/2, g and sqrt(2 pi) are Math.fround of the fixture's (g = ${FX.g}, n = ${FX.n})`, literalsOf(shader), JSON.stringify(shader));
check('literals: g and the shift g - 1/2 are exact in float32', FX.shift_exact_in_float32 === true && Number(FX.shift) === shader.shift && Number(FX.g) === shader.g && shader.g - 0.5 === shader.shift);
check('literals: the shader quotes the fixture\'s float32 figure', SRC.includes(`within ${FX.sup_float32.toExponential(2)} of`), FX.sup_float32);

// (b) the kernel's error in double: log S + M - log Gamma (CX.lgamma), wrapped, -> |e^d - 1|; M as the shader forms
// it, (Z - 1/2)(log t - 1) - g
const errAt = (k, x, y) => {
  let sr = k.c[0], si = 0;
  for (let j = 1; j < k.c.length; j++) { const dx = x + j - 1, d = dx * dx + y * y; sr += (k.c[j] * dx) / d; si -= (k.c[j] * y) / d; }
  sr *= k.s2p; si *= k.s2p;
  const tr = x + k.shift, ti = y, ltr = Math.log(Math.hypot(tr, ti)), lti = Math.atan2(ti, tr);
  const hr = x - 0.5, Mr = hr * (ltr - 1) - y * lti - k.g, Mi = hr * lti + y * (ltr - 1);
  const L = CX.lgamma(CX.C(x, y));
  const dr = Math.log(Math.hypot(sr, si)) + Mr - L.re;
  let di = Math.atan2(si, sr) + Mi - L.im;
  di -= 2 * Math.PI * Math.round(di / (2 * Math.PI));
  return Math.hypot(Math.expm1(dr) * Math.cos(di) + (Math.cos(di) - 1), Math.exp(dr) * Math.sin(di));
};
const PTS = [];
for (let i = 0; i <= 30000; i++) PTS.push(['line', 0.5, i / 100], ['line', 0.5, -i / 100]);
for (let x = 0.5; x <= 8; x += 0.05) for (let y = -8; y <= 8; y += 0.05) PTS.push(['box', x, y]);
for (let x = 0.5; x <= 40; x += 0.25) for (let y = -40; y <= 40; y += 0.25) if (Math.max(x, Math.abs(y)) > 8) PTS.push(['ring', x, y]);
const worst = (k) => {
  const w = {};
  for (const [r, x, y] of PTS) { const e = errAt(k, x, y); if (!(e <= (w[r] ? w[r].e : -1))) w[r] = { e, x, y }; }
  return w;
};
const BAR = FX.head_sup_float32;
const passes = (w) => Object.values(w).every((v) => v.e <= BAR);
const fmt = (w) => JSON.stringify(Object.fromEntries(Object.entries(w).map(([r, v]) => [r, [+v.e.toExponential(2), v.x, +v.y.toFixed(2)]])));
const ws = worst(shader);
console.log('shader literals: worst relative error by region [error, Re Z, Im Z]', fmt(ws), 'bar (the head\'s figure)', BAR);
check(`error: the shader's kernel within the head's ${BAR} on Re Z = 1/2, the box and the ring`, passes(ws), fmt(ws));
check(`error: the fixture's float32 sup (${FX.sup_float32}) below the head's (${BAR})`, FX.sup_float32 < BAR);
check('error: the fixture\'s float32 sup is the line\'s worst point here, within 10 %', Math.abs(ws.line.e / FX.sup_float32 - 1) < 0.1, ws.line.e);

// controls: each must fail both (a) and (b)
const sum = FX.c.reduce((s, v) => s + Math.abs(Number(v)), 0);
const moved = Object.assign({}, shader, { c: shader.c.map((v, i) => (i === 1 ? Math.fround(Number(FX.c[1]) + 1e-6 * sum) : v)) });
const boost = { c: FX.control.float32.map(f32), shift: f32(FX.control.shift_float32), g: Number(FX.control.g), s2p: shader.s2p };
for (const [name, k] of [['c1 moved by 1e-6 of the sum of |c_k|', moved], [`the set at Boost's g = ${FX.control.g}`, boost]]) {
  const w = worst(k);
  console.log(`control (${name}): worst [error, Re Z, Im Z]`, fmt(w));
  check(`control: ${name} fails the literals`, !literalsOf(k));
  check(`control: ${name} fails the error bar`, !passes(w), fmt(w));
}
console.log(`${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
