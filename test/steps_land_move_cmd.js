// The steps view's Landscape glide on the move draws the carried box's grid at a stride (#2963): every other point of a
// grid one point larger a side than at rest (257 points, 128 cells of two a side), its heights and normals made at
// every point, each of its triangles kept when the grid's four it covers are, so it tears where the grid does
// (svLandOnMove, LAND_MOVE_STRIDE, GLR.drawLandscape's stride, keptCoarse). The default page (z, exp, Möbius) on the
// Landscape, Everywhere:
// - a glide, its clock stepped by fifths of its length: its carried frames draw 257 points at stride 2
//   (__cmwLandCarry's cells and stride); the plane it arrives at draws every point (its carried frame at rest, 256
//   points at stride 1, or its own relief), and its first frame there is its last frame on the move (u 0.999) but for
//   at most MEAN_MAX['x1'];
// - parked at XS (no refinement, GLR._lw.noCarryRf, as on the move) at the scene's scale, zoomed in four and forty
//   times and out four times: the parked frame draws 256 points at stride 1, the same frame drawn as on the move
//   (__cmwSteps({ landMoveForce })) 257 at stride 2, and the two differ by a mean of at most MEAN_MAX of the view
//   (held_frames' compare: each pixel's largest channel difference, 0..255, over the pane). A facet of the surface, its
//   rim or a white curve on it moves its pixels by one or two: the mean counts each such pixel, where the share past
//   DIFF_TOL misses most of them. Zoomed out, partway through the Möbius step, the box's cells about its pole stretch
//   over tens of pixels (shards in the unrefined frame, at stride 1 too) and a coarse cell keeps or leaves out four of
//   them at once, hence its larger bound, a no-regression row: the controls at x1 and x4 are what show the measure
//   sees facets; zoomed in forty times
//   about 0 the surface is all but flat and the zero of F at 0 is drawn by its patch, as at rest;
// - at every view and place, the frame as on the move shows the page's ground (the colour of the pane's corner) at most
//   HOLES_MAX pixels where the parked one shows the surface: a coarse triangle across the edge of a pole patch's disc,
//   left out for a fine one inside it that tears, leaves no ring past the patch;
// - the control: the same frames drawn at a stride of CONTROL (a 16 x 16 grid, faceted to the eye: polygonal rings in
//   the funnel, a polygonal rim) at the scene's scale and zoomed in four times differ from the parked ones by more than
//   MEAN_MAX at some place each, so the measure sees facets;
// - with the stride off (__cmwSteps({ landMove: 1 })) the frame drawn as on the move is the parked one, not a pixel
//   apart.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const XS = [0.5, 0.85, 1.3, 1.7];                                   // the parked places
const VIEWS = [['x1', 1], ['x4', 4], ['x40', 40], ['x1/4', 0.25]];  // the views: the scene's scale times f
const MEAN_MAX = { 'x1': 0.3, 'x4': 0.05, 'x40': 0.05, 'x1/4': 2 };  // the mean difference allowed (0..255)
const CONTROL = 16;                                                 // the control's stride
const HOLES_MAX = 40;                                               // px of ground on the move over the surface at rest
const WAIT = 90000;                                                 // ms
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
await view(1440, 900, false, false);
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
const open = async (f) => {
  await openSteps(PORT, STEPS, { shapes: SHAPES, alpha: 0.85, srcView: { cx: 0, cy: 0, s: 52 * f } });
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  await wordsOff();
};
const carry = () => ev('(() => { const c = __cmwLandCarry(); return c ? { cells: c.cells, stride: c.stride, u: c.u } : null; })()');
// the pixels of kept frame b that show the pane's ground (within 8 of its corner pixel's channels) where kept frame a does not
const holes = (a, b) => ev(`(() => {
  const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}];
  if (!A || !B || A.length !== B.length) return null;
  const g = (P, i) => Math.abs(P[i] - A[0]) <= 8 && Math.abs(P[i + 1] - A[1]) <= 8 && Math.abs(P[i + 2] - A[2]) <= 8;
  let n = 0;
  for (let i = 0; i < A.length; i += 4) if (g(B, i) && !g(A, i)) n++;
  return n;
})()`);
// the frame parked at x, as on the move (force) or not, kept as tag -> its carry
const at = async (x, force, tag) => {
  await ev(`__cmwSteps({ landMoveForce: ${force}, x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && GLR.pendingLinks === 0 && ${DRAWN}` });
  await grab(tag);
  return carry();
};

// ---- a glide, and its arrival ----
await open(1);
// (the glide's clock, performance.now, held and stepped, as steps_land_glide_cmd's)
await ev(`(() => { const now = performance.now.bind(performance); window.__clk = now(); window.__realNow = now; performance.now = () => window.__clk; __cmwSteps({ go: 1 }); return 1; })()`);
await ev(rAF2);
const A = await ev('__cmwSteps().anim');
const seen = [];
for (const k of [0.2, 0.4, 0.6, 0.8, 0.999]) {
  if (!A) break;
  await ev(`window.__clk = ${A.t0 + A.ms * k}; 1`);
  await ev(`await ${rAF2}; 1`);
  const c = await carry();
  if (c && c.u > 0 && c.u < 1) seen.push(c);
}
await ev(`await ${rAF2}; 1`);
await grab('last');
await ev('performance.now = window.__realNow; 1');
await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
await grab('first');
info.glide = seen;
ok('a glide\'s carried frames draw 257 points a side at stride 2', seen.length >= 4 && seen.every((c) => c.cells === 257 && c.stride === 2), seen);
const at1 = info.arrived = await carry();
ok('the plane it arrives at draws every point: 256 at stride 1, or its own relief', at1 === null || (at1.cells === 256 && at1.stride === 1), at1);
const pop = info.arrival = await compare('last', 'first');
ok(`the first frame at rest is the last on the move but for a mean of at most ${MEAN_MAX['x1']}`, !!pop && pop.mean <= MEAN_MAX['x1'], pop);

// ---- parked: the frame as on the move against the frame at rest, and the control ----
await ev(`__cmwSteps({ go: 0, now: true }); 1`);
for (const [tag, f] of VIEWS) {
  if (f !== 1) await open(f);
  await ev(`GLR._lw = Object.assign(GLR._lw || {}, { noCarryRf: true }); 1`);
  const control = f === 1 || f === 4 ? [] : null;
  for (const x of XS) {
    const rest = await at(x, false, 'R'), move = await at(x, true, 'M');
    const d = info[`${tag} x ${x}`] = Object.assign(await compare('R', 'M'), { rest, move });
    ok(`${tag} x ${x}: parked, 256 points at stride 1; as on the move, 257 at stride 2`, !!rest && rest.cells === 256 && rest.stride === 1 && !!move && move.cells === 257 && move.stride === 2, { rest, move });
    ok(`${tag} x ${x}: the frame on the move is the parked one but for a mean of at most ${MEAN_MAX[tag]}`, !!d && d.mean <= MEAN_MAX[tag], d);
    const h = d.holes = await holes('R', 'M');
    ok(`${tag} x ${x}: the frame on the move shows the ground over at most ${HOLES_MAX} px of the parked surface`, h != null && h <= HOLES_MAX, h);
    if (control) {
      await ev(`__cmwSteps({ landMove: ${CONTROL} }); 1`);
      await at(x, true, 'C');
      control.push(Object.assign(await compare('R', 'C'), { x, holes: await holes('R', 'C') }));
      await ev(`__cmwSteps({ landMove: null }); 1`);
    }
  }
  if (control) {
    info[`${tag} control`] = control.map((c) => [c.x, c.mean, c.holes]);
    ok(`${tag}: the control (stride ${CONTROL}) is apart by a mean over ${MEAN_MAX[tag]} somewhere`, control.some((c) => c.mean > MEAN_MAX[tag]), info[`${tag} control`]);
  }
  await ev(`__cmwSteps({ landMoveForce: false }); 1`);
}

// ---- the stride off ----
await open(1);
await ev(`GLR._lw = Object.assign(GLR._lw || {}, { noCarryRf: true }); __cmwSteps({ landMove: 1 }); 1`);
await at(1.3, false, 'R');
await at(1.3, true, 'M');
const off = info.off = await compare('R', 'M');
ok('with the stride off the frame as on the move is the parked one, not a pixel apart', !!off && off.max === 0, off);
await ev(`__cmwSteps({ landMove: null, landMoveForce: false }); 1`);

const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
