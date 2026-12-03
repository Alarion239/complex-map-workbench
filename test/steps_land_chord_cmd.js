// The steps view's carried Landscape against its exact surface on the screen (#1155): the chord error of each grid the
// carried draw keeps triangles of, read on the CPU by __cmwLandChordPx (each kept triangle's chord against the exact
// point (F(z), h(z)) at its centroid and its edges' midpoints, both projected with the frame's camera, in css px), and
// each frame's pixels against the same frame with the far rings drawn fine (GLR._lw.farN [512, 384]); and the carried
// grids' jump rule (LAND_CARRY_NRM_VS, mirrored on the CPU) against the carry's map, read by __cmwLandJumps's bisection
// oracle. Three scenes:
// - A: the log of an annulus, Im heights, coloured from z, held at u = .05, .1, .25, .5 and .75, and parked on w₁;
// - B: the default page (z, exp, Möbius), Everywhere, T = w₂, log |F|, held at u = .25, .5 and .75;
// - C: z³ parked on w₁, coloured from z: a carry whose map has no jump.
// Checked:
// (i) on a smooth part of B's box (its points of plane z with 0.4 <= |z| <= 1.5: the slope down to F's zero at 0, short
//     of its spike and away from F's poles at ±πi) the triangles read, and none is off by more than 0.5 px: where the
//     cells are fine for the surface, the hook's chord and exact point agree, so its larger readings elsewhere are the
//     chords';
// (ii) B's outer far ring at u = .25, .5 and .75 has kept triangles and none off by more than 3 px: the ring covers only
//     the ring outside the strip of its copies of the box and the inner ring (svDupTheta), with no cell reaching into the
//     strip across its edge;
// (iii) with the far rings drawn at 32 points a side (GLR._lw.farN), B's inner ring at u = .5 reads triangles off by more
//     than 3 px: the hook reads the rings the frame drew;
// (iv) A's box at u = .25, .5 and .75 keeps no triangle across a jump of the log's glide (the oracle finds jumps there,
//     and none is an edge of a kept triangle), and none off by more than 3 px: the jump rule leaves out the slivers that
//     bridged the slit along the cut;
// (iv') with the rule off (GLR._lw.noJump), A's box at those u keeps triangles off by more than 3 px: (iv) reads the rule;
// (v) B at u = .5 and C keep the same triangles, grid by grid, with and without the rule: it leaves out nothing where the
//     carry's map has no jump;
// (vi) a still carried frame is refined: once its refinement has landed (__cmwLandRf, not pending), A parked on w₁
//     and B held at u = .25, .5 and .75 (the hook reading the refined cells the frame drew) keep no triangle off by more
//     than TOL px in a cell refined below the level cap (offL.ref), and their triangles off by more than TOL px in all are
//     at most RF_SHARE of the same frame's drawn unrefined (GLR._lw.noCarryRf), which has some. What stays off is read,
//     not checked (info): cells at the cap, 16 sub-cells each way, where the surface's curvature outruns them (F's zero
//     and poles under log |F|: B's box about z = 0, its inner ring about z = 0.5 + 25i), and cells the levels pass leaves
//     unrefined because the base draw keeps only one of their two triangles (a tear, a disc, a jump);
// (vi') with the carried refinement off (GLR._lw.noCarryRf), B's inner far ring held at u = .5 keeps triangles off by
//     more than TOL px: (vi) reads the refinement;
// (vii) a still frame is refined once: a redraw of B held at u = .5 makes no new levels pass;
// (viii) a frame that moves is refined (#2985): a glide of A played live (clock) from w₁ back to z makes levels passes at
//     places between the two planes, each late (in a frame whose carried state moved: its levels read back fenced while
//     the last ones read stand in);
// (ix) a scrub's places are refined, and the place it is left at in its own levels: B's thread placed at six places
//     PAUSE_MS apart and then left makes levels passes at places before the last (a place drawn while an earlier pass is
//     still being read back makes none; on a slow renderer most do), and at the last one, whose refinement then stands in
//     its own levels (__cmwLandRf().pending false);
// (x) an orbit keeps the refinement: A parked on w₁ and refined, a left drag across the pane draws its refined grids in
//     the middle of the drag, and once it is let go at rest it stands again within ORBIT_RF_MS;
// (xi) a Landscape frame with no carried grids frees the carried refinement: A jumped from w₁ to plane z at once (go,
//     now: a plane at rest) holds no bytes of it (__cmwLandRf().held, 0);
// (xii) A parked on w₁: at most PX_FINE_MAX of its surface's pixels apart from the fine-ring frame. Its height, z's own Im
//     z = e^Re w sin(Im w), has no cut, so its walls at Im w = 0 and ±π are drawn (carryStep), not left out in fins, and
//     the outer ring's columns crowd toward them (svLandFarWalls), so the frame is the fine-ring frame's (both refined);
// (xiii) A parked on w₁: its far rings keep triangles, and no cell is off by more than 3 px from the surface (geo, in the
//     frame's world space at depth, both ways: a kept triangle against the surface over it, and the surface over a
//     triangle the height step left out against the kept ones, where no jump of the height explains the gap: geoCut). A
//     wall narrower than its cell leaves a chord parametrically far from the points of its z (off, info), while the surface
//     it draws is the exact one's; the fins of (xii) left the wall's surface out;
// (xiv) geoCut's test (__cmwLandCutCell), on the triangle (0, 0), (1, 0), (0, 1) of a two-point grid over the plane: arg z
//     across its cut on the negative reals is a jump, and atan(10⁴ Re z) across 0, as steep but continuous, is not; a step
//     of 5 across Re z + Im z = 0.5 (on two edges) explains the cell, and with a wall 0.8 atan(10⁴ (Re z − Im z − 0.3)) does
//     not: under the step, it leaves edge (0, 0)–(1, 0) jumping, and its third edge steps by the wall alone.
// (xv) B at u = .5 and .75, its outer far ring beside its copies' gap (columns gap - 1 to gap + 1): the normals pass and
//     landJumpBits agree on the pass's own places (GLR.landCarryBits, float32): its jump bits along x and the diagonal are
//     the CPU rule's run on them (ties of the rule within 1e-5 are counted, not compared). Both carry the same rule, so this
//     row checks that they agree on a real frame; (xvi) and (xvi') check the rule itself. At u = .5 the rule misses at most
//     JUMP_MISSED_MAX of the outer ring's jumps, none bridged by a kept triangle;
// (xvi) landJumpBits on grids built for the test (__cmwLandJumpBits): 8 x 8, its copies' gap after column 3 (a step of 100
//     there) and a real jump of 6 on the x-edges 2 -> 3 and 4 -> 5, one each side of it: both are flagged, and with no gap
//     neither is (the gap edge's step hides them); 4 x 4, the gap after column 1 a step of 1 and a jump of 6 on the x-edge
//     2 -> 3, whose only neighbour lies across the gap: flagged;
// (xvi') the same grids through the normals pass itself (GLR.landNrmBits: LAND_CARRY_NRM_VS on a places texture built for the
//     test, flat, with no tear and no height step): its jump bits are landJumpBits's, edge for edge;
// (xvii) A at u = .75, whose carry has no period: at most DEPTH_FRAC of the surface's pixels apart from the same frame with
//     the far rings drawn by depth alone, without the stencil (GLR._lw.farDepth): where the outer ring lies in front of
//     the back of the box's corner, it is drawn there;
// (xviii) C, a carry with no period whose map is not one to one (z³: a ring point and a box point land on one spot at one
//     height in different colours): its rings are alone (svLandFar), and its frame is the same with the second pass off
//     (GLR._lw.noAlone), at most SAME_PX_FRAC of its pixels apart: no ring cell shows through the box where they meet;
// (xix) B at u = .5, a periodic carry (exp): its rings are not alone, so they keep only the stencil;
// (xx) D, z² over a disc about 0 held at u = .5, |F| heights (they follow the place), coloured from z: a carry with no
//     period whose glide is two to one about 0, so ring points z and box points -z land on one spot at one height in
//     different colours. As (xviii): its rings are alone, and its frame is the same with the second pass off.
// The controls (iii) and (iv') read the base grids' chords: their frames are drawn with the carried refinement off.
// The rest is read, not checked (info): each frame's rows per grid ({tris, off, worst, at, atL, offL, place, height, inDisc, geo,
// geoWorst, geoAt, stepped, geoCut}), its
// jump rows ({edges, jumps, flagged, missed, extra, maxCont, minJump, across}: J's margin; at u = .05, early in the glide,
// a jump is small against its neighbours (ratio down to about 2.7, under CARRY_JUMP_J), so a few are not flagged and a
// kept triangle may bridge one: a lower J would come within reach of the continuous edges' ratios), and its pixel row:
// the share of the surface's pixels (a pixel coloured in either frame, its channels more than SAT apart) more than PX_TOL
// apart in a channel from the fine-ring frame.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = { A: {}, B: {} };
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { hold } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PNG = process.mainModule.require(path.join(DIR, 'png.js'));
const TOL = 3;                         // css px: a triangle off by more is counted (off)
const SMOOTH_TOL = 0.5;                // css px: (i)'s bound
const FINE = [512, 384], COARSE = [32, 32];   // the far rings' points a side for the reference frame and for (iii)
const PX_TOL = 30, SAT = 24;           // (the pixel rows: a channel more than PX_TOL apart; a surface pixel's channels span more than SAT)
const PX_FINE_MAX = 0.02;              // (xii)'s bound on the share of pixels apart from the fine-ring frame
const SAME_PX_FRAC = 0.001;            // (xviii)'s and (xx)'s bound: 0 measured
const DEPTH_FRAC = 0.00025;             // (xvii)'s bound: the stencil hid 2.2 % of the surface there, the second pass leaves 6 px apart (0.04 % with the triangles across the box's edge left out whole)
const LIM = 300000;
const JUMP_MISSED_MAX = 55;            // B's outer far ring at u = .5: the jumps the rule misses (under J's margin) before the copies' gap counted

const chord = (o = '') => evJson(`JSON.stringify(__cmwLandChordPx(${o}))`, LIM);
// the carried refinement's record (__cmwLandRf: {passes, pending, trace, grids}), null without the hook; reset: a new trace
const rfOf = (reset = false) => evJson(`JSON.stringify(window.__cmwLandRf ? __cmwLandRf(${reset}) : null)`);
// (a frame's refinement at rest is built at once once its programs have run, else a frame or two later: its levels read back fenced. A
// frame's first refinement over every grid, paced by the renderer, takes 28 to 31 s on lavapipe on 4 cores (#2691), and a
// carry whose places have no period draws its inner far ring twice (drawFarRings), so the wait is 60 s, as the suite's
// other waits for that kind of work)
const RF_WAIT = 60000;
const RF_SHARE = 0.05;                 // (vi): the share of the unrefined frame's off triangles a refined frame may keep
const ORBIT_PX = 48, ORBIT_STEPS = 8;  // (x): a left drag across the pane, in moves
// (x): once the button is up, A's refinement stands within ORBIT_RF_MS: built at the fitted scale as the orbit starts, which stands while the camera
// moves, and again at the new scale once the camera stands still. A drag let go while it still moves leaves the camera turning on its momentum (0.9 a frame until it is
// under 1e-4, about 50 frames, camSpin); on a machine whose frames take 0.6 s (lavapipe) that is 30 s, so the drag is let go at rest
const ORBIT_RF_MS = 10000;
const frames = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const mouse = (type, x, y, o = {}) => send('Input.dispatchMouseEvent', Object.assign({ type, x, y, button: 'none', pointerType: 'mouse' }, o));
const PAUSE_MS = 250, PAUSES = [0.3, 0.32, 0.34, 0.36, 0.38, 0.4];   // (ix): a scrub's places, PAUSE_MS apart
const refined = (max = RF_WAIT) => settled({ max, until: '!!window.__cmwLandRf && !__cmwLandRf().pending && __cmwLandRf().passes > 0' });
// the grids with triangles off by more than TOL px: {name: {off, offL, worst, at, atL}}; and the triangles off in all
const offGrids = (rows) => Object.fromEntries(Object.entries(rows || {}).filter(([, r]) => r.off > 0).map(([k, r]) => [k, { off: r.off, offL: r.offL, worst: r.worst, at: r.at, atL: r.atL }]));
const offAll = (rows) => Object.values(rows || {}).reduce((n, r) => n + r.off, 0);
// (vi) of the frame now: refined, its rows against the same frame drawn unrefined; then refined again
const rfRow = async (tag) => {
  const w = await refined(), rr = await chord(), rf = await rfOf();
  await redraw({ noCarryRf: true });
  const nr = await chord();
  await redraw(null);
  await refined();
  const got = { wait: w, off: offGrids(rr), all: offAll(rr), unrefined: offAll(nr), rf };
  const below = Object.values(rr || {}).every((r) => r.offL && r.offL.ref === 0);
  ok(`${tag} (vi): refined, no triangle off by more than ${TOL} px in a cell refined below the cap, and at most ${RF_SHARE * 100} % of the unrefined frame's off`,
    w.ok && !!rr && !!nr && below && got.unrefined > 0 && got.all <= RF_SHARE * got.unrefined, got);
  return { rows: rr, unrefined: offGrids(nr), rf };
};
const jumps = () => evJson('JSON.stringify(__cmwLandJumps())', LIM);
// the kept triangles per grid (the chord rows' tris)
const counts = (rows) => Object.fromEntries(Object.entries(rows || {}).map(([k, r]) => [k, r.tris]));
const carried = () => evJson('JSON.stringify((({ u, s, far }) => ({ u, s, far: (far || []).map((p) => p[4]), alone: (far || []).map((p) => !!p.alone) }))(__cmwLandCarry() || {}))');
const pane = () => ev(`(() => { const o = document.getElementById('overlayL').getBoundingClientRect(); return [o.left, o.top, o.width, o.height]; })()`);
// the frame redrawn with the knob set (null: unset), once it has settled
const redraw = async (lw) => {
  await ev(`(${lw ? `GLR._lw = ${JSON.stringify(lw)}` : 'delete GLR._lw'}, __cmwLandSeams(true), 1)`);
  await settled({ max: 120000 });
};
// the share of the surface's pixels in the pane more than PX_TOL apart between the frame now and the same frame with the
// knob lw set (the fine-ring frame by default)
const pixelRow = async (tag, lw = { farN: FINE }) => {
  const r = await pane(), a = PNG(fs.readFileSync(await shot(`chord-${tag}`)));
  await redraw(lw);
  const b = PNG(fs.readFileSync(await shot(`chord-${tag}-ref`)));
  await redraw(null);
  let n = 0, apart = 0;
  for (let y = Math.ceil(r[1]); y < r[1] + r[3]; y++) for (let x = Math.ceil(r[0]); x < r[0] + r[2]; x++) {
    const p = a.at(x, y), q = b.at(x, y), sat = (c) => Math.max(...c) - Math.min(...c);
    if (sat(p) <= SAT && sat(q) <= SAT) continue;
    n++;
    if (Math.max(...[0, 1, 2].map((k) => Math.abs(p[k] - q[k]))) > PX_TOL) apart++;
  }
  return { n, apart, share: n ? +(apart / n).toFixed(4) : null };
};
const held = async (u) => {
  await ev(`__cmwSteps({ go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  await hold(u);
  await settled({ max: 60000 });
};
const letGo = async () => { await ev('window.__svScrubUp(), 1'); await settled({ max: 60000 }); };
await view(1440, 900, false, false);

// ---- A: the log of an annulus, Im heights, coloured from z
await loadView('steps', `chordA${Date.now()}`, { shapes: [{ id: 'a1', kind: 'annulus', c: [0, 0], r: 1, r2: 3, visible: true }], steps: [{ type: 'log', params: { cut: 180, k: 0 }, on: true }], sheets: false, height: 'im' });
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 0, go: 0, now: true, clock: 0 }); 1`);
await settled({ max: 90000, until: '__cmwSteps().ready.ready' });
for (const u of [0.05, 0.1, 0.25, 0.5, 0.75]) {
  await held(u);
  const c = await carried();
  ok(`A, held at u = ${u}: a carried frame from plane z`, c.s === 0 && Math.abs(c.u - u) < 0.004, c);
  const rows = await chord(), jm = await jumps();
  info.A['u' + u] = { rows, jumps: jm };
  if (u === 0.5) info.A['u' + u].px = await pixelRow('A-u0.5');
  if (u >= 0.25) {
    ok(`A, held at u = ${u} (iv): the box keeps no triangle across a jump of the log's glide, and none off by more than ${TOL} px`, !!rows && !!jm && rows.box.off === 0 && jm.box.across === 0 && jm.box.jumps > 0, { box: rows && rows.box, jumps: jm && jm.box });
    await redraw({ noJump: true, noCarryRf: true });
    const nj = await chord();
    info.A['u' + u].noJump = nj && nj.box;
    ok(`A, held at u = ${u} (iv'): with the jump rule off (GLR._lw.noJump) the box keeps triangles off by more than ${TOL} px`, !!nj && nj.box.off > 0, nj && nj.box);
    await redraw(null);
  }
  if (u === 0.75) {
    const fd = info.A['u' + u].farDepth = await pixelRow('A-u0.75-depth', { farDepth: true });
    ok(`A, held at u = ${u} (xvii): the far rings are drawn where they lie in front of the box: at most ${DEPTH_FRAC * 100} % of the surface's pixels apart from the frame with them drawn by depth alone (GLR._lw.farDepth)`, fd.share !== null && fd.share <= DEPTH_FRAC, fd);
  }
  await letGo();
}
await ev(`__cmwSteps({ go: 1, now: true }); 1`);
await settled({ max: 90000, until: '__cmwSteps().ready.ready && __cmwSteps().i === 1' });
const cA = await carried();
ok('A, parked on w₁ coloured from z: a carried frame from plane z', cA.s === 0 && cA.u === 1, cA);
info.A.parked = await rfRow('A, parked on w₁');
info.A.parked.px = await pixelRow('A-parked');
ok(`A, parked on w₁ (xii): at most ${PX_FINE_MAX} of the surface's pixels apart from the fine-ring frame`, !!info.A.parked.px && info.A.parked.px.n > 1000 && info.A.parked.px.share <= PX_FINE_MAX, info.A.parked.px);
const farA = Object.entries(info.A.parked.rows || {}).filter(([k]) => k.startsWith('far'));
ok(`A, parked on w₁ (xiii): its far rings keep triangles, and no cell is off by more than ${TOL} px from the surface (geo)`, farA.length > 0 && farA.every(([, r]) => r.tris > 0 && r.geo === 0), Object.fromEntries(farA));
{
  // (x) a left drag of ORBIT_PX across the pane, in ORBIT_STEPS moves, read before the button is let go
  const [x0, y0, w, h] = await pane(), cx = x0 + w / 2, cy = y0 + h / 2, before = await rfOf();
  await mouse('mouseMoved', cx, cy);
  await mouse('mousePressed', cx, cy, { button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 1; i <= ORBIT_STEPS; i++) await mouse('mouseMoved', cx + (ORBIT_PX * i) / ORBIT_STEPS, cy, { button: 'left', buttons: 1 });
  await frames();
  const mid = await rfOf();
  // (the last move of the drag takes no step: the turn's momentum is zero, as when the pointer rests before it is let go)
  await mouse('mouseMoved', cx + ORBIT_PX, cy, { button: 'left', buttons: 1 });
  await mouse('mouseReleased', cx + ORBIT_PX, cy, { button: 'left', buttons: 0, clickCount: 1 });
  const t0 = Date.now(), still = await refined(ORBIT_RF_MS), orbitMs = Date.now() - t0;
  const after = await rfOf();
  info.A.orbit = { before: before && before.grids, mid: mid && mid.grids, after: after && { passes: after.passes, grids: after.grids }, still, ms: orbitMs };
  ok(`A, parked on w₁ (x): once the button is up the refinement stands within ${ORBIT_RF_MS / 1000} s (the camera has no momentum left)`, still.ok, { still, ms: orbitMs });
  ok('A, parked on w₁ (x): an orbit draws the refined grids in the middle of the drag', !!mid && Object.keys(mid.grids).length > 0 && Object.keys(mid.grids).length === Object.keys(before.grids).length, info.A.orbit);
  // (xi) at once to plane z: a Landscape with no carried grids
  const held0 = after ? after.held : null;
  await ev(`__cmwSteps({ go: 0, now: true }); 1`);
  await settled({ max: 60000, until: '__cmwSteps().i === 0 && !__cmwLandCarry()' });
  const z = await rfOf();
  info.A.jumped = { held0, held: z && z.held };
  ok('A, jumped at once from w₁ to plane z (xi): the carried refinement holds no GL bytes', held0 > 0 && !!z && z.held === 0, info.A.jumped);
  await ev(`__cmwSteps({ go: 1, now: true }); 1`);
  await settled({ max: 90000, until: '__cmwSteps().ready.ready && __cmwSteps().i === 1' });
  await refined();
}
// (viii) a glide played live from w₁ back to z, each frame advancing it 1/60 s however long it takes to draw
await rfOf(true);
await ev(`__cmwSteps({ clock: 1000 / 60, go: 0 }); 1`);
const playedA = await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSteps().x === 0' });
await ev(`__cmwSteps({ clock: 0 }); 1`);
{
  const rf = await rfOf(), mid = rf ? rf.trace.filter((t) => t.u > 1e-6 && t.u < 1 - 1e-6) : null;
  info.A.played = { ok: playedA.ok, rf };
  ok('A, a glide played live from w₁ to z (viii): levels passes at places between the planes, each late', playedA.ok && !!rf && mid.length > 0 && mid.every((t) => t.late), { played: playedA, mid: mid && mid.slice(0, 8), n: mid && mid.length });
}

// ---- B: the default page, Everywhere, T = w₂
await go(`http://localhost:${PORT}/test.html?view=steps&ns=chordB${Date.now()}`);
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 2, go: 0, now: true }); 1`);
await settled({ max: 60000 });
for (const u of [0.25, 0.5, 0.75]) {
  await held(u);
  const tag = `B, held at u = ${u}`, c = await carried();
  ok(`${tag}: a carried frame from plane z, with two far rings`, c.s === 0 && Math.abs(c.u - u) < 0.004 && c.far.length === 2, c);
  if (u === 0.5) ok(`${tag} (xix): a periodic carry's far rings are not alone (they keep only the stencil)`, c.alone.length === 2 && !c.alone.some(Boolean), c);
  const rows = await chord(), smooth = await chord(`{ tol: ${SMOOTH_TOL}, where: (x, y) => Math.hypot(x, y) >= 0.4 && Math.hypot(x, y) <= 1.5 }`);
  // (the jump bits are read before the fine-ring frames of the pixel row redraw the far rings)
  const gapBits = u >= 0.5 ? await evJson('JSON.stringify(__cmwLandGapBits())', LIM) : null;
  info.B['u' + u] = { rows, smooth: smooth && smooth.box, gapBits, px: await pixelRow(`B-u${u}`) };
  {
    const rr = info.B['u' + u].refined = await rfRow(tag), rf = rr.rf;
    if (u === 0.5) {
      const p0 = rf ? rf.passes : null;
      await redraw(null);
      const p1 = await rfOf();
      ok(`${tag} (vii): a redraw of the refined frame makes no new levels pass`, p0 != null && !!p1 && p1.passes === p0, { before: p0, after: p1 });
      await redraw({ noCarryRf: true });
      const nr = await chord();
      info.B['u' + u].noCarryRf = nr && nr.far0;
      ok(`${tag} (vi'): with the carried refinement off (GLR._lw.noCarryRf) the inner far ring keeps triangles off by more than ${TOL} px`, !!nr && !!nr.far0 && nr.far0.off > 0, nr && nr.far0);
      await redraw(null);
    }
  }
  ok(`${tag} (i): on the box's smooth part, triangles and none off by more than ${SMOOTH_TOL} px`, !!smooth && smooth.box.tris > 500 && smooth.box.worst <= SMOOTH_TOL, smooth && smooth.box);
  ok(`${tag} (ii): the outer far ring keeps triangles, none off by more than ${TOL} px`, !!rows && !!rows.far1 && rows.far1.tris > 0 && rows.far1.off === 0, rows && rows.far1);
  if (u >= 0.5) ok(`${tag} (xv): beside the outer far ring's copies' gap, the shader's jump bits are the CPU rule's on the places it read (a neighbour across the gap counts only for an edge with none on its own side)`, !!gapBits && !!gapBits.far1 && gapBits.far1.apart === 0, gapBits && gapBits.far1);
  if (u === 0.5) {
    info.B.jumps = await jumps();
    const jf = info.B.jumps && info.B.jumps.far1;
    ok(`${tag} (xv): the jump rule misses at most ${JUMP_MISSED_MAX} of the outer far ring's jumps, and no kept triangle bridges one`, !!jf && jf.missed <= JUMP_MISSED_MAX && jf.across === 0 && rows.far1.off === 0, { jumps: jf, off: rows.far1.off });
    await redraw({ noJump: true });
    const nj = await chord();
    ok(`${tag} (v): the jump rule leaves out no triangle of the default page's glide (the same kept triangles without it)`, JSON.stringify(counts(nj)) === JSON.stringify(counts(rows)), { rule: counts(rows), noJump: counts(nj) });
    await redraw(null);
    await redraw({ farN: COARSE, noCarryRf: true });
    const cc = await carried(), coarse = await chord();
    info.B.coarse = { far: cc.far, far0: coarse && coarse.far0 };
    ok(`${tag} (iii): with the far rings at ${COARSE.join(' and ')} points a side, the inner ring reads triangles off by more than ${TOL} px`, cc.far[0] === COARSE[0] && !!coarse && !!coarse.far0 && coarse.far0.off > 0, info.B.coarse);
    await redraw(null);
  }
  await letGo();
}

// (ix) B's thread placed at PAUSES, PAUSE_MS apart (each a frame of its own), then left at the last
await ev(`__cmwSteps({ x: ${PAUSES[0]} }); 1`);
await settled({ max: 60000, until: '!!window.__cmwLandRf && !__cmwLandRf().pending' });
await rfOf(true);
await ev(`(${JSON.stringify(PAUSES.slice(1))}).forEach((x, k) => setTimeout(() => __cmwSteps({ x }), ${PAUSE_MS} * (k + 1))), 1`);
await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${PAUSES[PAUSES.length - 1]}) < 1e-6 && !__cmwLandRf().pending && __cmwLandRf().passes > 0` });
{
  const rf = await rfOf(), at = (x) => (rf ? rf.trace.filter((t) => Math.abs(t.u - x) < 1e-4) : []);
  const early = PAUSES.slice(1, -1).map((x) => at(x).length), last = at(PAUSES[PAUSES.length - 1]);
  info.B.pauses = { early, last: last.map((t) => (t.late ? 'late' : 'own')), trace: rf && rf.trace.map((t) => +t.u.toFixed(4)) };
  ok(`B (ix): a scrub's places ${PAUSE_MS} ms apart make levels passes before the last, and the place it is left at stands in its own levels`, !!rf && early.some((n) => n > 0) && last.length > 0 && !rf.pending, info.B.pauses);
}

// ---- C: z³ parked on w₁, coloured from z: a carry with no jump
await loadView('steps', `chordC${Date.now()}`, { v3: true, v4: true, v5: true, v6: true, shapes: [], steps: [{ type: 'custom', params: { expr: 'z^3' }, on: true }], nextId: 50, sheets: false });
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 0, go: 1, now: true }); 1`);
await settled({ max: 90000, until: '__cmwSteps().ready.ready && __cmwSteps().i === 1' });
const cC = await carried(), rC = await chord();
await redraw({ noJump: true });
const nC = await chord();
await redraw(null);
info.C = { rows: rC, jumps: await jumps() };
ok('C, z³ parked on w₁ coloured from z (v): a carried frame, and the jump rule leaves out none of its triangles', cC.s === 0 && !!rC && JSON.stringify(counts(nC)) === JSON.stringify(counts(rC)), { carried: cC, rule: counts(rC), noJump: counts(nC) });
info.C.noAlone = await pixelRow('C-noalone', { noAlone: true });
ok(`C (xviii): a carry with no period, its far rings alone, and the same frame with their second pass off (GLR._lw.noAlone): at most ${SAME_PX_FRAC * 100} % of its pixels apart`, cC.alone.length === 2 && cC.alone.every(Boolean) && info.C.noAlone.share !== null && info.C.noAlone.share <= SAME_PX_FRAC, { alone: cC.alone, px: info.C.noAlone });

// ---- D: z² over a disc about 0, |F| heights, coloured from z: a glide two to one about 0
await loadView('steps', `chordD${Date.now()}`, { shapes: [{ id: 'd1', kind: 'disc', c: [0, 0], r: 1, visible: true }], steps: [{ type: 'pown', params: { n: 2 }, on: true }], sheets: false, height: 'abs' });
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 0, go: 0, now: true }); 1`);
await settled({ max: 90000, until: '__cmwSteps().ready.ready' });
await held(0.5);
const cD = await carried();
info.D = { carried: cD, noAlone: await pixelRow('D-noalone', { noAlone: true }) };
ok(`D, z² over a disc about 0 held at u = .5 (xx): a carry with no period, its far rings alone, and the same frame with their second pass off (GLR._lw.noAlone): at most ${SAME_PX_FRAC * 100} % of its pixels apart`, cD.s === 0 && Math.abs(cD.u - 0.5) < 0.004 && cD.alone.length === 2 && cD.alone.every(Boolean) && info.D.noAlone.share !== null && info.D.noAlone.share <= SAME_PX_FRAC, info.D);
await letGo();

// ---- (xiv): geoCut's test on four cells
const cutCell = (place, hgt) => ev(`__cmwLandCutCell({ n: 2, place: ${place} }, [0, 1, 2], ${hgt}, 1)`);
const cuts = {
  arg: await cutCell('(i, j) => [-1, -0.5 + i + j]', '(z) => Math.atan2(z.im, z.re)'),
  wall: await cutCell('(i, j) => [-0.5 + i + j, 0]', '(z) => Math.atan(1e4 * z.re)'),
  step: await cutCell('(i, j) => [i, j]', '(z) => (z.re + z.im > 0.5 ? 5 : 0)'),
  stepWall: await cutCell('(i, j) => [i, j]', '(z) => (z.re + z.im > 0.5 ? 5 : 0) + 0.8 * Math.atan(1e4 * (z.re - z.im - 0.3))'),
};
ok('(xiv): geoCut\'s test finds a cut (arg z, a step on two edges), and not a steep wall, alone or beside a cut', cuts.arg === true && cuts.wall === false && cuts.step === true && cuts.stepWall === false, cuts);
// ---- (xvi): the jump rule beside a copies' gap, on grids built for the test
const GAP_J = 3, GAP_W = 0.5;
const gapGrid = await ev(`(() => {
  const grid = (n, xOf) => { const P = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) P.push([xOf(i), j]); return P; };
  const col = (n, B) => Array.from({ length: n }, (_, i) => B.filter((b, v) => v % n === i && (b & 1)).length);
  const wide = grid(8, (i) => i + (i > 3 ? 99 : 0) + (i > 4 ? 5 : 0) - (i < 3 ? 5 : 0)), small = grid(4, (i) => i + (i > 2 ? 5 : 0));
  const run = (bits, n, P, gap) => { const B = bits(n, P, gap); return B ? { cols: col(n, B), B } : null; };
  const cpu = (n, P, gap) => __cmwLandJumpBits(n, P, ${GAP_J}, ${GAP_W}, gap), gpu = (n, P, gap) => GLR.landNrmBits(P, n, gap, ${GAP_J}, ${GAP_W});
  const out = {};
  for (const [k, n, P, gap] of [['wide', 8, wide, 3], ['wideNoGap', 8, wide, -1], ['small', 4, small, 1]]) {
    const c = run(cpu, n, P, gap), g = run(gpu, n, P, gap);
    out[k] = c.cols; out[k + 'Gpu'] = g && g.cols; out[k + 'Same'] = !!g && g.B.every((b, v) => b === c.B[v]);
  }
  return out;
})()`);
info.gapGrid = gapGrid;
ok('(xvi): beside a wide copies\' gap, the jump on each side is flagged in every row (with no gap, neither is); beside a small one, an edge whose only neighbour lies across it is flagged', !!gapGrid && gapGrid.wide[2] === 8 && gapGrid.wide[4] === 8 && gapGrid.wideNoGap[2] === 0 && gapGrid.wideNoGap[4] === 0 && gapGrid.small[2] === 4, gapGrid);
ok('(xvi\'): the normals pass sets the same jump bits as landJumpBits on those grids, edge for edge', !!gapGrid && gapGrid.wideSame && gapGrid.wideNoGapSame && gapGrid.smallSame, gapGrid);
return { pass: fails.length === 0, fails, info };
