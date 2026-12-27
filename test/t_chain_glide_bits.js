// Example 15's last glide (src/seasong.js's step 2, a formula read as a chain whose formula part has branch cuts) and
// the other formulas of the examples glide bit for bit as at the integration head f4754564a: the hashes (each value's
// bits, -0 kept) in test/fixtures/chain_glide_bits.json, written by --write at that commit. The base the spike on a cut
// part's path (#4192, #3898) is judged against.
// (a) example 15's step 2: its formula part, which has branch cuts, keeps the generic zoom (nat gzoom);
// (b) r.f, and r.hom at u 0, 1/3, 0.4, 1/2, 2/3, 0.9, 1 and in the window of #3651's transient, u 0.3325;
//     (must-fails: r.f set to r.hom(1 - 2^-52) turns the r.f and u 1 rows red; the part on the straight line, the build
//     of claude/ref-3898-straight, turns u 0.3325 red)
// (c) the other formulas of the examples, a chain with a cut-free part, and whole formulas on the zoom, cut-free and
//     with cuts.
// Run: node test/t_chain_glide_bits.js [--write]
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { SEASONG } = require('../src/seasong.js');
const FIX = path.join(__dirname, 'fixtures', 'chain_glide_bits.json');
let fails = 0, n = 0;
const ok = (c, msg, got) => { n++; if (!c) { fails++; console.log('FAIL', msg, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const C = (re, im) => ({ re, im });
const build = (step) => Funcs.build({ type: step.type, params: Object.assign(Funcs.defaults(step.type), step.params), on: true });
const custom = (expr) => build({ type: 'custom', params: { expr, cut: 180 } });
// (a hash of values: each one's two float64s as bits, so -0 and +0 differ)
const hash = (vals) => {
  const b = new Float64Array(2 * vals.length);
  vals.forEach((v, i) => { b[2 * i] = v.re; b[2 * i + 1] = v.im; });
  return crypto.createHash('sha256').update(Buffer.from(b.buffer)).digest('hex').slice(0, 24);
};
// (the points: a 20 x 20 grid over [-1.4, 1.4]^2, the unit circle at 1,024 points, and +0 and -0 on the negative real
// axis, the principal cut)
const GRID = [];
for (let k = 0; k < 400; k++) GRID.push(C((k % 20) / 7 - 1.4 + 0.013, Math.floor(k / 20) / 7 - 1.4 + 0.007));
for (let k = 0; k < 1024; k++) GRID.push(C(Math.cos(2 * Math.PI * k / 1024), Math.sin(2 * Math.PI * k / 1024)));
for (const re of [-2, -1.5, -1, -0.5, -0.25]) GRID.push(C(re, 0), C(re, -0));
const at = (F, pts) => hash(pts.map((z) => F(z)));
// example 15: step 1, then step 2 (the chain part -> exp -> mul), on step 1's images of the circle (4,096 points,
// twice round w1's unit circle) and on GRID
const [s1, s2] = SEASONG.steps.map((s) => build(s));
const W1 = [];
for (let k = 0; k < 4096; k++) W1.push(s1.f(C(Math.cos(2 * Math.PI * k / 4096), Math.sin(2 * Math.PI * k / 4096))));
const PTS = W1.concat(GRID);
const KEEP_U = [0, 1 / 3, 0.4, 0.5, 2 / 3, 0.9, 1];
// (the other formulas: every custom step of the examples, read from their source, and step 1 of src/seasong.js)
const exSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', '15-examples-guide.js'), 'utf8');
const OTHERS = [...new Set([...exSrc.matchAll(/expr: '((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\\\/g, '\\')))]
  .concat([SEASONG.steps[0].params.expr]);
const OTHER_U = [0.1, 1 / 3, 0.5, 0.9];
// (a chain whose formula part is cut-free: z^3 + sin z, then exp; whole formulas on the zoom, cut-free and with cuts)
const CUT_FREE_CHAIN = 'e^{z^3+\\sin z}', WHOLE = ['z^3+\\sin z', '2\\log(z-1)+3\\log(z+1)'];
const ZOOM_U = [0.1, 0.3, 0.5, 0.9];
const hashesOf = (b, us) => {
  if (!b || b.error) return null;
  const o = { f: at(b.f, GRID) };
  for (const u of us) o['h' + u] = at(b.hom(u), GRID);
  return o;
};
function measure() {
  const out = { ex15: { f: at(s2.f, PTS) }, others: {}, cutFree: hashesOf(custom(CUT_FREE_CHAIN), ZOOM_U), whole: {} };
  for (const u of KEEP_U.concat([0.3325])) out.ex15['h' + u] = at(s2.hom(u), PTS);
  for (const e of OTHERS) {
    let b = null;
    try { b = custom(e); } catch (err) { b = null; }
    const h = hashesOf(b, OTHER_U);
    if (h) out.others[e] = h;
  }
  for (const e of WHOLE) out.whole[e] = hashesOf(custom(e), ZOOM_U);
  return out;
}
const now = measure();
if (process.argv.includes('--write')) {
  fs.writeFileSync(FIX, JSON.stringify(Object.assign({ _about: 'test/t_chain_glide_bits.js: hashes at f4754564a (node test/t_chain_glide_bits.js --write)' }, now), null, 1) + '\n');
  console.log('wrote', FIX);
  process.exit(0);
}
const REF = JSON.parse(fs.readFileSync(FIX, 'utf8'));
// (a) the part keeps the zoom
const part = s2.rec && s2.rec.built[0];
ok(!!part && part.def.id === 'custom' && !!part.usesCut && !!part.nat && part.nat.kind === 'gzoom',
  'example 15 step 2: its formula part, which has branch cuts, keeps the generic zoom', part && { id: part.def.id, nat: part.nat });
// (b) r.f, and the glide at KEEP_U and u 0.3325, bit for bit
ok(now.ex15.f === REF.ex15.f, 'example 15 step 2: r.f bit for bit');
for (const u of KEEP_U.concat([0.3325])) ok(now.ex15['h' + u] === REF.ex15['h' + u], `example 15 step 2: its glide at u ${u.toFixed(4)} bit for bit`);
// (c) the other formulas
ok(Object.keys(REF.others).length >= 10 && Object.keys(REF.others).every((e) => JSON.stringify(now.others[e]) === JSON.stringify(REF.others[e])),
  'the other formulas of the examples: r.f and the glide at u 0.1, 1/3, 0.5, 0.9 bit for bit',
  Object.keys(REF.others).filter((e) => JSON.stringify(now.others[e]) !== JSON.stringify(REF.others[e])));
const cf = custom(CUT_FREE_CHAIN), cfPart = cf.rec && cf.rec.built[0];
ok(!!cfPart && cfPart.def.id === 'custom' && !cfPart.usesCut && !!cfPart.nat && cfPart.nat.kind === 'gzoom',
  `${CUT_FREE_CHAIN}: read as a chain whose cut-free formula part keeps its zoom`, cfPart && cfPart.nat);
ok(JSON.stringify(now.cutFree) === JSON.stringify(REF.cutFree), `${CUT_FREE_CHAIN}: r.f and its glide bit for bit`);
for (const e of WHOLE) {
  const b = custom(e);
  ok(!b.rec && !!b.nat && b.nat.kind === 'gzoom', `${e}: a whole formula keeps its zoom`, b.nat);
  ok(JSON.stringify(now.whole[e]) === JSON.stringify(REF.whole[e]), `${e}: r.f and its glide bit for bit`);
}
console.log(`${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
