// The steps view's Landscape glide on the move draws the carried box's grid adaptively (#2963): each 2 x 2 block of its
// cells whose halves are flat on screen to within LAND_MOVE_EPS device px (and their normals within a few degrees) as
// two triangles, the rest as at rest (svLandOnMove, GLR.drawLandscape's adapt, CARRY_ADAPT). The default page (z, exp,
// Möbius) on the Landscape, Everywhere:
// - a glide, its clock stepped by fifths of its length: its carried frames draw the 256 points a side of a frame at rest,
//   adaptively (__cmwLandCarry's cells and adapt); the plane it arrives at draws every cell (its carried frame at rest,
//   or its own relief), and its first frame there is its last frame on the move (u 0.999) but for at most MEAN_MAX;
// - parked at XS (no refinement, GLR._lw.noCarryRf, as on the move) at the scene's scale, zoomed in four and forty
//   times and out four times: the parked frame draws every cell, the same frame drawn as on the move
//   (__cmwSteps({ landMoveForce })) adaptively, and the two differ by a mean of at most MEAN_MAX (held_frames' compare:
//   each pixel's largest channel difference, 0..255, over the pane). A white curve, a region's edge or the rim kinked by
//   a pixel moves pixels along its whole length, which the mean counts and the share past DIFF_TOL misses; and the frame
//   on the move shows the page's ground (the colour of the pane's corner) at most HOLES_MAX pixels where the parked one
//   shows the surface: the blocks and the cells about them meet without a crack;
// - zoomed out four times, a glide played (exp, then Möbius), its clock held: halfway and at u 0.999 its frame on the
//   move is the same frame with every cell drawn but for MEAN_MAX and HOLES_MAX, and the control's (its white curves
//   zig-zag) is not;
// - the control: the same frames with every block whose cells are all kept drawn as two triangles, however it bends
//   (__cmwSteps({ landMove: CONTROL })), at the scene's scale (kinked white curves and stair-stepped region edges about
//   the funnel) and zoomed out (the cells about the Möbius pole's patch) differ by more than MEAN_MAX at some place each,
//   so the measure sees those kinks;
// - with the bound 0 (__cmwSteps({ landMove: 0 })) the frame drawn as on the move is the parked one, not a pixel apart.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const XS = [0.5, 0.85, 1.3, 1.7];                                   // the parked places
const VIEWS = [['x1', 1], ['x4', 4], ['x40', 40], ['x1/4', 0.25]];  // the views: the scene's scale times f
const MEAN_MAX = 0.05;                                              // the mean difference allowed (0..255)
const CONTROL = 1e9;                                                // the control's bound (device px)
const EPS = 0.25;                                                   // LAND_MOVE_EPS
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
const carry = () => ev('(() => { const c = __cmwLandCarry(); return c ? { cells: c.cells, adapt: c.adapt, u: c.u } : null; })()');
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
ok(`a glide's carried frames draw 256 points a side adaptively, to ${EPS} px`, seen.length >= 4 && seen.every((c) => c.cells === 256 && c.adapt === EPS), seen);
const at1 = info.arrived = await carry();
ok('the plane it arrives at draws every cell: 256 points a side, or its own relief', at1 === null || (at1.cells === 256 && at1.adapt === 0), at1);
const pop = info.arrival = await compare('last', 'first');
ok(`the first frame at rest is the last on the move but for a mean of at most ${MEAN_MAX}`, !!pop && pop.mean <= MEAN_MAX, pop);

// ---- zoomed out four times, a glide played (exp, then Möbius), its clock held: halfway and at u 0.999, its frame on the
// move against the same frame with every cell drawn (__cmwSteps({ landMove: 0 })), and against the control ----
await open(0.25);
const played = [];
for (const to of [1, 2]) {
  await ev(`(() => { const now = performance.now.bind(performance); window.__clk = now(); window.__realNow = now; performance.now = () => window.__clk; __cmwSteps({ go: ${to} }); return 1; })()`);
  await ev(rAF2);
  const P = await ev('__cmwSteps().anim');
  for (const k of [0.5, 0.999]) {
    if (!P) break;
    await ev(`window.__clk = ${P.t0 + P.ms * k}; await ${rAF2}; await ${rAF2}; 1`);
    const row = { to, k };
    for (const [tag, lm] of [['A', 'null'], ['F', 0], ['C', CONTROL]]) {
      await ev(`__cmwSteps({ landMove: ${lm} }); await ${rAF2}; await ${rAF2}; 1`);
      await grab(tag);
      if (tag === 'A') row.adapt = (await carry() || {}).adapt;
    }
    await ev(`__cmwSteps({ landMove: null }); await ${rAF2}; 1`);
    row.mean = (await compare('F', 'A') || {}).mean; row.holes = await holes('F', 'A'); row.control = (await compare('F', 'C') || {}).mean;
    played.push(row);
  }
  await ev('performance.now = window.__realNow; 1');
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
}
info['x1/4 played'] = played;
ok('x1/4, a played glide: its frames on the move draw adaptively', played.length >= 4 && played.every((r) => r.adapt === EPS), played);
ok(`x1/4, a played glide: each frame on the move is the same frame with every cell but for a mean of at most ${MEAN_MAX} and ${HOLES_MAX} px of ground`, played.every((r) => r.mean <= MEAN_MAX && r.holes <= HOLES_MAX), played);
ok(`x1/4, a played glide: the control is apart by a mean over ${MEAN_MAX} somewhere`, played.some((r) => r.control > MEAN_MAX), played);

// ---- parked: the frame as on the move against the frame at rest, and the control ----
await ev(`__cmwSteps({ go: 0, now: true }); 1`);
for (const [tag, f] of VIEWS) {
  await open(f);
  await ev(`GLR._lw = Object.assign(GLR._lw || {}, { noCarryRf: true }); 1`);
  const control = f === 1 || f === 0.25 ? [] : null;
  for (const x of XS) {
    const rest = await at(x, false, 'R'), move = await at(x, true, 'M');
    const d = info[`${tag} x ${x}`] = Object.assign(await compare('R', 'M'), { rest, move });
    ok(`${tag} x ${x}: parked, every cell; as on the move, adaptively`, !!rest && rest.cells === 256 && rest.adapt === 0 && !!move && move.cells === 256 && move.adapt === EPS, { rest, move });
    ok(`${tag} x ${x}: the frame on the move is the parked one but for a mean of at most ${MEAN_MAX}`, !!d && d.mean <= MEAN_MAX, d);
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
    ok(`${tag}: the control (every kept block as two triangles) is apart by a mean over ${MEAN_MAX} somewhere`, control.some((c) => c.mean > MEAN_MAX), info[`${tag} control`]);
  }
  await ev(`__cmwSteps({ landMoveForce: false }); 1`);
}

// ---- the bound 0 ----
await open(1);
await ev(`GLR._lw = Object.assign(GLR._lw || {}, { noCarryRf: true }); __cmwSteps({ landMove: 0 }); 1`);
await at(1.3, false, 'R');
await at(1.3, true, 'M');
const off = info.off = await compare('R', 'M');
ok('with the bound 0 the frame as on the move is the parked one, not a pixel apart', !!off && off.max === 0, off);
await ev(`__cmwSteps({ landMove: null, landMoveForce: false }); 1`);

const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
