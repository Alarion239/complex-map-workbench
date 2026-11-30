// The carried Landscape with All sheets: its far rings where they lie in front of the box (#2655). A carry draws the sheets
// of its colour map (the chain from plane s to the colour plane T), each sheet's far rings beside its box's cells; the far
// rings draw where the stencil of the box's cells and the pole patches is clear, and, for a carry whose places have no
// period (its rings alone), the inner ring again by depth over them (drawSheetFar, as the single surface's drawFarRings).
// Scenes, each held on the glide 0 -> 1 with the colour plane T = w₁, at 1440 x 900:
// - L: the log of an annulus 1 < |z| < 3, Im heights, at u = .5;
// - R: the square root of the same annulus, Im heights, at u = .5;
// - Lre: L with Re heights, at u = .75, where sheets one apart share places for points 120° apart (log's branches agree
//   there at different z), at one height: the polygon offset keeps the box in front;
// - E: exp, then log (T = w₂), over the default box, Im heights, at u = .5: exp's places repeat by 2πi.
// Checked:
// (i) L and R draw the sheets (render3D.carried.sheets), and their far rings are alone;
// (ii) L, R and Lre: at most their share DEPTH of the surface's pixels apart from the same frame with the far rings drawn
//      by depth alone (GLR._lw.farDepth), where without the second pass (GLR._lw.noAlone) more than PASS_MIN are: the
//      stencil alone hides a sheet's ring that lies in front of another's box, and the pass draws its inner ring, up to
//      the box's edge (its fragments there, LAND_FS's CARRY_DRAWN);
// (iii) E draws the sheets and its rings are not alone: a map whose places repeat keeps the stencil (its frame is then
//      the frame without the second pass, no pixel apart beyond SAME_FRAC, as that pass does not run).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { hold } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PNG = process.mainModule.require(path.join(DIR, 'png.js'));
const PX_TOL = 30, SAT = 24;           // (the pixel rows: a channel more than PX_TOL apart; a surface pixel's channels span more than SAT)
// (ii)'s bounds against the depth frame, per scene: the second pass draws the inner ring alone, so where the outer ring
// lies in front of the box it stays hidden, as on the single surface (L 0.58 % apart and Lre 2.1 %, nearly all of it the
// outer ring's: 0.02 % with both rings); R's is the seam along the box's edge (0.03 %; 0.14 % with the triangles across it
// left out whole)
const DEPTH = { L: 0.01, R: 0.0007, Lre: 0.03 };
const PASS_MIN = 0.01;                 // (ii): without the second pass, at least this share apart (L 12 %, R 4 %, Lre 5.3 % measured)
const SAME_FRAC = 0.001;               // (iii)'s bound
const carried = () => evJson('JSON.stringify((({ u, s, sheets, far }) => ({ u, s, sheets, alone: (far || []).map((p) => !!p.alone) }))(__cmwLandCarry() || {}))');
const pane = () => ev(`(() => { const o = document.getElementById('overlayL').getBoundingClientRect(); return [o.left, o.top, o.width, o.height]; })()`);
// the frame redrawn with the knob set (null: unset), once it has settled
const redraw = async (lw) => {
  await ev(`(${lw ? `GLR._lw = ${JSON.stringify(lw)}` : 'delete GLR._lw'}, __cmwLandSeams(true), 1)`);
  await settled({ max: 120000 });
};
// the share of the surface's pixels in the pane more than PX_TOL apart between the frame with the knob a and with b
const apart = async (tag, a, b) => {
  const r = await pane();
  await redraw(a);
  const A = PNG(fs.readFileSync(await shot(`sheets-far-${tag}-a`)));
  await redraw(b);
  const B = PNG(fs.readFileSync(await shot(`sheets-far-${tag}-b`)));
  await redraw(null);
  let n = 0, m = 0;
  for (let y = Math.ceil(r[1]); y < r[1] + r[3]; y++) for (let x = Math.ceil(r[0]); x < r[0] + r[2]; x++) {
    const p = A.at(x, y), q = B.at(x, y), sat = (c) => Math.max(...c) - Math.min(...c);
    if (sat(p) <= SAT && sat(q) <= SAT) continue;
    n++;
    if (Math.max(...[0, 1, 2].map((k) => Math.abs(p[k] - q[k]))) > PX_TOL) m++;
  }
  return { n, apart: m, share: n ? +(m / n).toFixed(4) : null };
};
// scene k held at u on the glide 0 -> 1, with All sheets on and colour plane T
const held = async (k, st, T, u) => {
  await loadView('steps', `sheetsfar${k}${Date.now()}`, Object.assign({ sheets: true, height: 'im' }, st));
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: ${T}, go: 0, now: true, clock: 0 }); 1`);
  await settled({ max: 90000, until: '__cmwSteps().ready.ready' });
  await hold(u);
  await settled({ max: 120000, until: '!GLR.frameStatus().pending' });
};
await view(1440, 900, false, false);
const ANN = [{ id: 'a1', kind: 'annulus', c: [0, 0], r: 1, r2: 3, visible: true }];
const LOG = [{ type: 'log', params: { cut: 180, k: 0 }, on: true }];
for (const [k, steps, height, u] of [['L', LOG, 'im', 0.5], ['R', [{ type: 'root', params: { n: 2 }, on: true }], 'im', 0.5], ['Lre', LOG, 're', 0.75]]) {
  await held(k, { shapes: ANN, steps, height }, 1, u);
  const c = info[k] = await carried();
  ok(`${k} (i): a carried frame from plane z at u = ${u} that draws the sheets, its far rings alone`, c.s === 0 && Math.abs(c.u - u) < 0.004 && c.sheets === true && c.alone.length === 2 && c.alone.every(Boolean), c);
  c.drawn = await apart(`${k}-drawn`, null, { farDepth: true });
  c.noPass = await apart(`${k}-nopass`, { noAlone: true }, { farDepth: true });
  ok(`${k} (ii): at most ${+(DEPTH[k] * 100).toFixed(3)} % of the surface's pixels apart from the frame with the far rings by depth alone, where without the second pass more than ${PASS_MIN * 100} % are`,
    c.drawn.share !== null && c.drawn.share <= DEPTH[k] && c.noPass.share > PASS_MIN, { drawn: c.drawn, noPass: c.noPass });
}
await held('E', { shapes: [], steps: [{ type: 'exp', params: {}, on: true }, { type: 'log', params: { cut: 180, k: 0 }, on: true }] }, 2, 0.5);
const e = info.E = await carried();
e.same = await apart('E', null, { noAlone: true });
ok('E (iii): a carried frame that draws the sheets of exp then log, its rings not alone, and the frame without the second pass', e.s === 0 && e.sheets === true && e.alone.length === 2 && !e.alone.some(Boolean) && e.same.share !== null && e.same.share <= SAME_FRAC, e);
return { pass: fails.length === 0, fails, info };
