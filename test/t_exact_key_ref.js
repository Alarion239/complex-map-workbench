// test/lib/exact_key_ref.js, the exact sheet-key reference the stand-in's and linked frame's rows judge against (#3842,
// #3885): its constants read from the shader (and none read from a source without them), its tie order preKeyS's (the
// shader's lines and the lib's matched as text: src has it only in the shader), the preimages of [z^5 + z, then
// Cayley] (each one maps back to w; a row of pixels seeded from its neighbour finds the same roots as a cold start), the
// key as preKeyS steps Inverse.sheetKey's D (its window term growing with |z - c|, as log2(1 + |z - c| / R) by hand; a
// singular point's ramp, t at its upper end and 0 at its lower; the period's fold), the float32 error each key carries,
// front (the smallest stepped key; an ambiguous pair: keys within their errors, or one step's tie orders nearer than
// the depth orders them, 0.01 apart, which the rotation resolve's full resolution does order; a clear one: far apart),
// nearest, and the page script SCRIPT defining the same functions in a stand-in page with its Inverse. Run: node
// test/t_exact_key_ref.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Inverse = require('../src/inverse.js');
const LIB = fs.readFileSync(path.join(__dirname, 'lib', 'exact_key_ref.js'), 'utf8'), GLSL = fs.readFileSync(path.join(__dirname, '..', 'src', 'gl', '01-state-glsl-2d.js'), 'utf8');
const { preimages, key, front, nearest, SCRIPT, KEY_STEPS, KEY_DMAX, KEY_SMAX, F32_REL, TIE_DEPTH } = eval(LIB)({ glsl: GLSL, Inverse });
let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got !== undefined ? ' ' + JSON.stringify(got) : '')); } };
{
  // (the constants: preKeyS's, read from its const float declaration; s at KEY_DMAX within KEY_SMAX; the depth's tie level
  // about 1/31 of a step)
  ok("the constants are the shader's", /const float KEY_STEPS = 131072\.0, KEY_DMAX = 63\.0, KEY_SMAX = 545128\.0;/.test(GLSL) && KEY_STEPS === 131072 && KEY_DMAX === 63 && KEY_SMAX === 545128, [KEY_STEPS, KEY_DMAX, KEY_SMAX]);
  ok('s at KEY_DMAX is within KEY_SMAX', KEY_STEPS * Math.log(1 + KEY_DMAX) <= KEY_SMAX);
  ok("the depth's tie level is (KEY_SMAX + 1) 2^-24, about 1/31", TIE_DEPTH === (KEY_SMAX + 1) * 2 ** -24 && Math.abs(1 / TIE_DEPTH - 30.8) < 0.1, TIE_DEPTH);
  // (the tie order, which src has only in the shader: preKeyS's two lines, and key's the same in float64)
  const tieGlsl = GLSL.includes('vec2 tk = atan((sa - 0.5 * (uKWin.xy + uKWin.zw)) / uKR.x) / 3.14159265 + 0.5;') && GLSL.includes('tie = 0.999 * (1.0 - (tk.y + 1e-3 * tk.x) / 1.001);');
  const tieLib = /Math\.atan\(\(x - cx0\) \/ K\.R\) \/ Math\.PI \+ 0\.5, ty = Math\.atan\(\(y - cy0\) \/ K\.R\) \/ Math\.PI \+ 0\.5;/.test(String(key)) && String(key).includes('tie: 0.999 * (1 - (ty + 1e-3 * tx) / 1.001)');
  ok("the tie order is preKeyS's: the shader's two lines, and key's", tieGlsl && tieLib, { tieGlsl, tieLib });
  let threw = false; try { eval(LIB)({ glsl: 'const float KEY_STEPS = 131072.0;', Inverse }); } catch (e) { threw = /KEY_DMAX/.test(e.message); }
  ok('a source without the constants throws, naming the missing one', threw);
}

// [z^5 + z, then Cayley (z - i) / (z + i)]
const F = { poly: [1, 0, 0, 0, 1, 0], mobius: { a: [1, 0], b: [0, -1], c: [1, 0], d: [0, 1] } };
const fwd = (x, y) => {
  let zr = x, zi = y; for (let j = 0; j < 4; j++) { const t = zr * x - zi * y; zi = zr * y + zi * x; zr = t; }
  const pr = zr + x, pi = zi + y, nr = pr, ni = pi - 1, dr = pr, di = pi + 1, q = dr * dr + di * di;
  return [(nr * dr + ni * di) / q, (ni * dr - nr * di) / q];
};
{
  let worst = 0, seed = null, seeded = 0;
  for (const [wr, wi] of [[0.3, 0.2], [-0.7, 0.1], [0.95, 0.02], [0.999, -0.001], [0.2, -0.9]]) {
    const zs = preimages(F, wr, wi, null);
    ok(`preimages of ${wr} + ${wi}i: five roots`, zs && zs.length === 10, zs && zs.length);
    for (let k = 0; zs && k < 5; k++) { const [ur, ui] = fwd(zs[2 * k], zs[2 * k + 1]); worst = Math.max(worst, Math.hypot(ur - wr, ui - wi)); }
    // (a neighbour's roots as the seed: the same five)
    const zn = preimages(F, wr + 1e-4, wi, zs), zc = preimages(F, wr + 1e-4, wi, null);
    const same = zn && zc && [0, 1, 2, 3, 4].every((k) => nearest(zc, zn[2 * k], zn[2 * k + 1])[1] < 1e-9);
    if (same) seeded++;
    seed = zs;
  }
  ok('every preimage maps back to its w within 1e-12', worst < 1e-12, worst);
  ok('a seeded pixel finds the roots a cold start finds', seeded === 5, seeded);
  ok("w at the Möbius step's pole has no preimage", preimages(F, 1, 0, seed) === null);
}
const WIN = { x0: -1, y0: -1, x1: 1, y1: 1 }, K = { win: WIN, R: 1.459044, rs: 0.182381, sing: [], per: null };
const Dof = (q) => Math.exp(q.s / KEY_STEPS) - 1;
{
  const a = key(0.5, 0.1, K), b = key(1.5, 0.3, K), far = key(40, 0, K);
  ok('the key grows with |z - c|', a.s < b.s && b.s < far.s, [a.s, b.s, far.s]);
  ok('the step is s rounded', a.step === Math.floor(a.s + 0.5) && b.step === Math.floor(b.s + 0.5));
  const D = Math.log2(1 + Math.hypot(1.5, 0.3) / K.R);
  ok("s is preKeyS's KEY_STEPS ln(1 + D)", Math.abs(b.s - KEY_STEPS * Math.log(1 + D)) < 1e-6, b.s);
  ok('the tie order: larger Im z in front (smaller)', key(0.3, 0.5, K).tie < key(0.3, -0.5, K).tie);
  // (float32's error: a few units of s, far less than a step's worth of |z| apart)
  ok('the float32 error is between 0.01 and 10 steps', a.err > 0.01 && a.err < 10 && far.err > 0.01 && far.err < 10, [a.err, far.err]);
  const ds = (dz) => key(1.5 + dz, 0.3, K).s - b.s;
  ok('err covers a relative change of |z - c| by F32_REL', Math.abs(ds(1.53 * F32_REL)) <= b.err, [ds(1.53 * F32_REL), b.err]);
}
{
  // (a singular point: its ramp's term, keyRamp, zero far from it and log2(rs / |z - p|) near it; a period folds |z - p|)
  const Ks = { win: WIN, R: 1, rs: 0.1, sing: [[2, 0, 1]], per: null }, h = 0.125, term = (d) => Dof(key(2 + d, 0, Ks)) - Dof(key(2 + d, 0, K0));
  const K0 = { ...Ks, sing: [] };
  ok("the ramp's ends: t at |z - p| = rs 2^-h, 0 at rs 2^h, between them above 0", Math.abs(term(0.1 * 2 ** -h) - h) < 1e-9 && Math.abs(term(0.1 * 2 ** h)) < 1e-9 && term(0.1) > 0, [term(0.1 * 2 ** -h), term(0.1 * 2 ** h), term(0.1)]);
  ok('a singular point raises the key near it', key(2.01, 0, Ks).s > key(2.01, 0, K).s + 1000);
  const Kp = { win: WIN, R: 1, rs: 0.1, sing: [[0, 0, 1]], per: [2 * Math.PI, 0] };
  ok('the period folds the distance to the point', Math.abs(key(2 * Math.PI + 0.01, 0, Kp).s - key(2 * Math.PI + 0.01, 0, { ...Kp, sing: [[2 * Math.PI, 0, 1]], per: null }).s) < 1e-6);
}
{
  // (front: two sheets of equal |z| tie on the key and are told apart by the tie order, unless float32 could step them
  // apart; two sheets far apart are clear)
  const r = 1.2, zs = [r * Math.cos(0.3), r * Math.sin(0.3), r * Math.cos(0.3 + 2 * Math.PI / 5), r * Math.sin(0.3 + 2 * Math.PI / 5), 3, 0];
  const f = front(zs, K);
  ok('equal |z|: the smaller tie order in front', f.i === (key(zs[0], zs[1], K).tie < key(zs[2], zs[3], K).tie ? 0 : 1) && f.second <= 1, f);
  const near = [1.2, 0, 1.2 * (1 + 2e-7), 1e-9], fn = front(near, K);
  ok('keys within their float32 error: ambiguous', fn.ambiguous === true || fn.keys[0].step === fn.keys[1].step, fn);
  // (one step, tie orders 0.01 apart: nearer than the depth's level, so ambiguous; the rotation resolve orders them; 0.1
  // apart, clear)
  const at = (t) => [1.2 * Math.cos(t), 1.2 * Math.sin(t)], tieAt = (t) => key(...at(t), K).tie;
  const apart = (dt) => { let lo = 0, hi = Math.PI / 2; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (tieAt(0) - tieAt(m) < dt) lo = m; else hi = m; } return [...at(0), ...at(lo)]; };
  const t01 = apart(0.01), t1 = apart(0.1), f01 = front(t01, K), r01 = front(t01, K, { resolve: true }), f1 = front(t1, K);
  ok('one step, ties 0.01 apart: ambiguous', f01.keys[0].step === f01.keys[1].step && Math.abs(f01.keys[0].tie - f01.keys[1].tie - 0.01) < 1e-9 && f01.ambiguous === true, f01);
  ok("one step, ties 0.01 apart, the rotation resolve's frame: ordered", r01.ambiguous === false, r01);
  ok('one step, ties 0.1 apart: ordered, the smaller tie in front', f1.keys[0].step === f1.keys[1].step && f1.ambiguous === false && f1.i === (f1.keys[0].tie < f1.keys[1].tie ? 0 : 1), f1);
  const clear = front([0.5, 0, 1.5, 0], K);
  ok('keys far apart: not ambiguous, the nearer in front', clear.i === 0 && clear.ambiguous === false, clear);
  ok('nearest: the root nearest a point and the next', JSON.stringify(nearest([0, 0, 1, 0, 3, 0], 0.9, 0).map((x) => +x.toFixed(6))) === JSON.stringify([1, 0.1, 0.9]));
}
{
  // (SCRIPT: the same functions in a stand-in page)
  const win = { Inverse }; vm.runInNewContext(SCRIPT, { window: win, Math });
  const zs = preimages(F, 0.95, 0.02, null), zp = win.__xkr.preimages(F, 0.95, 0.02, null);
  ok('SCRIPT: the same preimages and key in a page', JSON.stringify(zs) === JSON.stringify(zp) && win.__xkr.key(1.5, 0.3, K).s === key(1.5, 0.3, K).s);
}
console.log(`t_exact_key_ref: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
