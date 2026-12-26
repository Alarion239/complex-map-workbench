// A formula part of a recognized chain that has a branch cut, and would take the generic zoom, plays the straight line
// from z to its value instead (#3898; the amended decision on #3898, 8055261347): the zoom would carry the part's cuts
// and branch points in across the plane mid-glide (example 15's last glide, u 0.30-0.335). Cut-free parts and whole
// formulas keep their zoom. The hashes (each value's bits, -0 kept) are those of the integration head f4754564a, in
// test/fixtures/chain_part_path.json (written by --write at that commit):
// (a) example 15's step 2 (src/seasong.js): its part plays the straight line, its homTex gives the reason;
// (b) r.f bit for bit, and the glide for u >= 1/3 and its ends, r.hom at u 0, 1/3, 0.4, 1/2, 2/3, 0.9, 1;
//     (must-fails: r.f set to r.hom(1 - 2^-52) turns every (b) row red; a hand-over that starts the second sub-step
//     from w + (L(w) - w) turns u 1/3, 0.4 and 1/2 red; one from (1 - 1) w + 1 L(w) keeps every bit, so it cannot)
// (c) the path moved where it should: r.hom at u 0.3325 differs;
// (d) must not change: the other formulas of the examples, a chain with a cut-free part (it keeps its zoom), and whole
//     formulas on the zoom, cut-free and with cuts.
// Run: node test/t_chain_part_path.js [--write]
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { SEASONG } = require('../src/seasong.js');
const FIX = path.join(__dirname, 'fixtures', 'chain_part_path.json');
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
  for (const e of OTHERS) { let b = null; try { b = custom(e); } catch (err) { b = null; } const h = hashesOf(b, OTHER_U); if (h) out.others[e] = h; }
  for (const e of WHOLE) out.whole[e] = hashesOf(custom(e), ZOOM_U);
  return out;
}
const now = measure();
if (process.argv.includes('--write')) {
  fs.writeFileSync(FIX, JSON.stringify(Object.assign({ _about: 'test/t_chain_part_path.js: hashes at f4754564a (node test/t_chain_part_path.js --write)' }, now), null, 1) + '\n');
  console.log('wrote', FIX);
  process.exit(0);
}
const REF = JSON.parse(fs.readFileSync(FIX, 'utf8'));
// (a) the part plays the straight line, and says why
const part = s2.rec && s2.rec.built[0];
ok(!!part && part.def.id === 'custom' && part.nat === null && !!part.usesCut,
  'example 15 step 2: its formula part, which has branch cuts, takes no natural path (the straight line)', part && { id: part.def.id, nat: part.nat });
if (part) {
  const lin = (t) => (z) => CX.add(CX.scale(z, 1 - t), CX.scale(part.f(z), t));
  ok(at(part.hom(0.5), W1) === at(lin(0.5), W1), "example 15 step 2: its part's path at t 0.5 is the straight line, bit for bit");
  const tex = part.homTex('z').tex;
  ok(!/no usable point to zoom about/.test(tex) && /a zoom would move the branch cuts of this part of the formula/.test(tex),
    "example 15 step 2: its part's caption gives the reason (a zoom would move its cuts), not 'no usable point to zoom about'", tex);
}
// (b) r.f, and the glide for u >= 1/3 and its ends, bit for bit
ok(now.ex15.f === REF.ex15.f, 'example 15 step 2: r.f bit for bit');
for (const u of KEEP_U) ok(now.ex15['h' + u] === REF.ex15['h' + u], `example 15 step 2: its glide at u ${u.toFixed(4)} bit for bit`);
// (c) the path moved where it should
ok(now.ex15['h0.3325'] !== REF.ex15['h0.3325'], 'example 15 step 2: its glide at u 0.3325 is no longer the zoom');
// (d) must not change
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
