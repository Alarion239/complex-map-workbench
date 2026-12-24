// The sheet key's pole-term ramp (Inverse.sheetKey, InvPatterns.keyRamp, #3423): s_h(t) for a pole's term
// t = log2(rs / |z - p|) is max(0, t) outside |t| < h, bit for bit, so the key of a point outside every annulus
// rs 2^-h < |z - p| < rs 2^h is max(0, t)'s; inside it is (t + h)^2 / 4h, at least max(0, t), so the lower bounds
// built on max(0, t) still hold; and it is C¹ at t = -h and t = h, so the key turns no corner at a rim.
// Run: node test/t_key_ramp.js   (exit code 1 on any failure)
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
global.Region = require('../src/region.js');
const Inverse = require('../src/inverse.js');
const C = CX.C;
let bad = 0, n = 0;
const check = (name, ok, got) => { n++; if (!ok) { bad++; console.log('FAIL ' + name + (got === undefined ? '' : ': ' + JSON.stringify(got))); } };
// (the key's prep of a 410 x 516 px window at 60 px a unit around 0, with the given poles)
const WIN = { x0: -205 / 60, x1: 205 / 60, y0: -258 / 60, y1: 258 / 60 };
const prepOf = (sing) => { const R = Math.hypot(WIN.x1 - WIN.x0, WIN.y1 - WIN.y0) / 2; return { win: WIN, R, rs: R / 8, sing, per: null }; };
// (the pole term at t: the key with a pole at 0 less the key without one, at |z| = rs 2^-t)
const h = Inverse.KEY_RAMP_H, rs = prepOf([]).rs;
const ramp = (t) => Inverse.sheetKey(prepOf([C(0, 0)]), C(rs * 2 ** -t, 0)) - Inverse.sheetKey(prepOf([]), C(rs * 2 ** -t, 0));
const out = [-3, -1, -h * 1.0001, h * 1.0001, 0.7, 2].map((t) => [t, ramp(t), Math.max(0, t)]);
check('keyRamp: max(0, t) outside |t| < h (the key of a point outside the annulus is max(0, t)\'s)', out.every(([, a, b]) => Math.abs(a - b) < 1e-12), out);
const ins = [-0.99, -0.5, 0, 0.5, 0.99].map((f) => [f * h, ramp(f * h), Math.max(0, f * h)]);
check('keyRamp: at least max(0, t) inside (|t| < h), and (t + h)^2 / 4h', ins.every(([t, a, b]) => a >= b - 1e-12 && Math.abs(a - (t + h) ** 2 / (4 * h)) < 1e-9), ins);
const e = 1e-6, d = (t) => (ramp(t + e) - ramp(t - e)) / (2 * e);
check('keyRamp: C¹ at t = -h and t = h (slopes 0 and 1, values 0 and h)', Math.abs(ramp(-h)) < 1e-9 && Math.abs(ramp(h) - h) < 1e-9 && Math.abs(d(-h)) < 1e-5 && Math.abs(d(h) - 1) < 1e-5, [ramp(-h), ramp(h), d(-h), d(h)]);
console.log(bad ? `t_key_ramp: ${bad} of ${n} checks FAILED` : `t_key_ramp: all ${n} checks pass`);
process.exit(bad ? 1 : 0);
