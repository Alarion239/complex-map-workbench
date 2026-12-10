// The modulus lines' and saw's weight (modWeight, src/gl/01-state-glsl-2d.js, #3389): dcolorAt's kf, and the Landscape's modulus line's
// (src/gl/03-glsl-3d.js), as one function. Its GLSL source is read from the file and run as JavaScript (smoothstep as GLSL defines it):
// - 0 at and below |w| = 1e-35 (CX_KEEP's floor) and at and above 3e38 (dcolor's clamp, past which ln |w| is constant);
// - 1 from 1e-31 to 1e34;
// - between, in each band, strictly between 0 and 1 and monotone (rising at the bottom, falling at the top), with the
//   smoothstep's zero slope at both ends of each band;
// - the saw's term 0.20 * kf * (sm - 0.5) is at most 8e-4 in lightness one Tiles' tile (q = 2 pi / 12, the default sectors) before the
//   clamp (under a quarter of a level at 8 bits);
// - both shaders take it from the one function: no other smoothstep on the floor's constants.
// Run: node test/t_modweight.js
const fs = require('fs');
const path = require('path');
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
const src2d = fs.readFileSync(path.join(__dirname, '..', 'src', 'gl', '01-state-glsl-2d.js'), 'utf8');
const src3d = fs.readFileSync(path.join(__dirname, '..', 'src', 'gl', '03-glsl-3d.js'), 'utf8');
const { GLSLRoots } = require('../src/glslroots.js');
const m = /float modWeight\(float lr\) \{ return ([^;]+); \}/.exec(src2d);
ok(!!m, 'src/gl/01-state-glsl-2d.js defines modWeight(float lr)');
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const kf = m ? new Function('smoothstep', 'lr', `return ${m[1].replace(/\$\{GLSLRoots\.KEEP_LN\.(\w+)\}/g, (_, k) => GLSLRoots.KEEP_LN[k])};`).bind(null, smoothstep) : () => NaN;
const L = Math.log;
ok(kf(L(1e-35)) === 0 && kf(L(1e-37)) === 0 && kf(-1000) === 0, 'the weight is 0 at and below |w| = 1e-35');
ok(kf(L(3e38)) === 0 && kf(L(3e38) + 5) === 0, 'the weight is 0 at and above |w| = 3e38');
for (const e of [-31, -20, -5, 0, 5, 20, 30, 34]) ok(Math.abs(kf(e * Math.LN10) - 1) < 1e-6, `the weight is 1 at |w| = 1e${e}`);
const FLOOR = L(1e-35), BOT = L(1e-31), TOP = L(1e34), CLAMP = L(3e38);
let prev = -1, mono = true, inside = true;
for (let i = 0; i <= 200; i++) { const v = kf(FLOOR + (BOT - FLOOR) * i / 200); if (v < prev) mono = false; if (i > 0 && i < 200 && !(v > 0 && v < 1)) inside = false; prev = v; }
ok(mono && inside, 'the bottom band rises from 0 to 1, strictly between at its inside');
prev = 2; mono = true; inside = true;
for (let i = 0; i <= 200; i++) { const v = kf(TOP + (CLAMP - TOP) * i / 200); if (v > prev) mono = false; if (i > 0 && i < 200 && !(v > 0 && v < 1)) inside = false; prev = v; }
ok(mono && inside, 'the top band falls from 1 to 0, strictly between at its inside');
const h = 1e-4;
ok(Math.abs(kf(BOT - h) - 1) < 1e-6 && Math.abs(kf(FLOOR + h)) < 1e-6 && Math.abs(kf(TOP + h) - 1) < 1e-6 && Math.abs(kf(CLAMP - h)) < 1e-6, 'the smoothstep has zero slope at the ends of the bands');
const q = 2 * Math.PI / 12;
ok(0.10 * kf(CLAMP - q) <= 8e-4, `the saw's term one tile (the default 12 sectors) before the clamp is at most 8e-4 of lightness (${(0.1 * kf(CLAMP - q)).toExponential(2)})`);
ok(/float kf = modWeight\(lr\)/.test(src2d) && /float kf = modWeight\(lr\)/.test(src3d), 'dcolorAt and the Landscape shader take kf from modWeight');
ok(!/smoothstep\((-80\.590478|\$\{GLSLRoots\.KEEP_LN\.FLOOR\})/.test((src2d + src3d).replace(m ? m[0] : '', '')), 'no other smoothstep on the floor\'s constants');
console.log(`t_modweight: ${n - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
