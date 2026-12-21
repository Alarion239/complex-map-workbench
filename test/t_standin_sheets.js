// test/lib/standin_sheets.js, the raster of a stand-in's published meshes and the counts against the exact sheet key
// (#3842): raster's source point at a pixel as PRE_SRC carries it (z itself, cart 1; u = 1/z, cart 2; the polar pattern
// coordinates, cart 0), its front by exact_key_ref.js's key whatever the triangles' order, a far leaf's behind every
// other, null where no triangle covers the pixel; analyze's standWrong on [z^2] (two sheets, the key's centre at 1): 0
// when the mesh carries the front sheet, every unambiguous pixel when it carries the other, its box counting its own
// pixels again. Run: node test/t_standin_sheets.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Inverse = require('../src/inverse.js');
const XKR = eval(fs.readFileSync(path.join(__dirname, 'lib', 'exact_key_ref.js'), 'utf8'))({ glsl: fs.readFileSync(path.join(__dirname, '..', 'src', 'gl', '01-state-glsl-2d.js'), 'utf8'), Inverse });
const SSH = eval(fs.readFileSync(path.join(__dirname, 'lib', 'standin_sheets.js'), 'utf8'));
let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got !== undefined ? ' ' + JSON.stringify(got) : '')); } };
const win = { Inverse }; vm.runInNewContext(XKR.SCRIPT + ';' + SSH.SCRIPT, { window: win, Math, Array, Float64Array, Number, Infinity });
const { raster, analyze } = win.__ssh;

// (a 20 x 20 pane, 10 px a unit about 0; a triangle covering it, or only its upper-left corner, carrying one source point
// at every vertex in the chart cart names)
const view = { cx: 0, cy: 0, s: 10, W: 20, H: 20 };
const BIG = [-3, -3, 6, -3, -3, 6], CORNER = [-1, 1, -0.5, 1, -1, 0.5];
const mesh = (tris) => {
  const n = tris.length, pos = new Float32Array(6 * n), attr = new Float32Array(12 * n), cart = new Uint8Array(n);
  tris.forEach((t, k) => { pos.set(t.at, 6 * k); for (let j = 0; j < 3; j++) attr.set([0, 0, t.P[0], t.P[1]], 12 * k + 4 * j); cart[k] = t.cart; });
  return { view, d: { pos, attr, cart, origin: [0, 0], n } };
};
const K = { win: { x0: -1, y0: -1, x1: 1, y1: 1 }, R: 1.459044, rs: 0.182381, sing: [], per: null };
const near = (p, z) => !!p && Math.hypot(p[0] - z[0], p[1] - z[1]) < 1e-5;
{
  const A = { at: BIG, P: [0.5, 0.1], cart: 1 }, B = { at: BIG, P: [1.5, 0.3], cart: 1 };
  ok('the front of two sheets by the key (0.5 + 0.1i before 1.5 + 0.3i)', XKR.key(0.5, 0.1, K).step < XKR.key(1.5, 0.3, K).step);
  ok('raster: the front sheet, the triangles in either order', near(raster([mesh([A, B])], 20, 20, K)(10.5, 10.5), A.P) && near(raster([mesh([B, A])], 20, 20, K)(10.5, 10.5), A.P));
  ok('raster: across meshes as within one', near(raster([mesh([B]), mesh([A])], 20, 20, K)(3.5, 4.5), A.P));
  ok("raster: a far leaf's behind every other", near(raster([mesh([{ ...A, cart: 1 | 4 }, B])], 20, 20, K)(10.5, 10.5), B.P));
  ok('raster: a far leaf alone still covers its pixels', near(raster([mesh([{ ...A, cart: 1 | 4 }])], 20, 20, K)(10.5, 10.5), A.P));
  ok('raster: u = 1/z (cart 2) carries z = 2', near(raster([mesh([{ at: BIG, P: [0.5, 0], cart: 2 }])], 20, 20, K)(10.5, 10.5), [2, 0]));
  ok('raster: the polar coordinates (cart 0: (ln |z|, arg z) 16 / tau) carry z = i', near(raster([mesh([{ at: BIG, P: [0, 4], cart: 0 }])], 20, 20, K)(10.5, 10.5), [0, 1]));
  const at = raster([mesh([{ at: CORNER, P: [0.5, 0.1], cart: 1 }])], 20, 20, K);
  ok('raster: null where no triangle covers the pixel, the source point where one does', at(15.5, 15.5) === null && near(at(0.5, 0.5), [0.5, 0.1]));
}
{
  // ([z^2]: w's two roots, the front the one nearer the key's centre 1; the mesh carries 1 or -1 everywhere)
  const F = { poly: [1, 0, 0] }, Kc = { ...K, win: { x0: 0, y0: -1, x1: 2, y1: 1 } }, S = new Uint8Array(4 * 400);
  const run = (P, box) => analyze({ S, L: S, W: 20, H: 20, view, F, K: Kc, meshes: [mesh([{ at: BIG, P, cart: 1 }])], sr: null, rings: [5, Infinity], step: 1, box });
  const good = run([1, 0], [0, 9, 0, 9]), bad = run([-1, 0], [0, 9, 0, 9]);
  const judged = (o) => o.n.reduce((a, x, i) => a + x - o.amb[i], 0), sum = (a) => a.reduce((x, y) => x + y, 0);
  ok('analyze: every pixel judged once (400, the tip at the right edge)', sum(good.n) === 400 && good.tip[0] === 20 && good.tip[1] === 10, good);
  ok('analyze: no pixel wrong where the mesh carries the front sheet', sum(good.standWrong) === 0, good.standWrong);
  ok('analyze: every unambiguous pixel wrong where it carries the other', sum(bad.standWrong) === judged(bad) && judged(bad) > 300, { wrong: bad.standWrong, judged: judged(bad) });
  ok('analyze: the box counts its own 100 pixels again', bad.box.n === 100 && bad.box.standWrong === bad.box.n - bad.box.amb && good.box.standWrong === 0, bad.box);
  ok('analyze: with no readback, the counts that need it are null', good.linkedWrong === null && good.uncl === null && good.disagree === null && good.box.colour === null);
}
console.log(`t_standin_sheets: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
