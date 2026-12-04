// The steps view's rest frame of a map whose sheets tie (z³: about the window centre every w has three sheets at the same
// distance D, so which sheet is in front is decided by the sheets' depth keys alone). The frame has to be smooth: the colour
// carried from z changes slowly across w (a hue per sheet, three sheets round the centre), so the 3 x 3 pixels about a point
// of the pane are nearly one colour. When the front sheet flips from one fragment to the next, they are not: the frame speckles.
// - the exact pass's frame (the plane at rest) is smooth by this measure: at most SMOOTH_MAX of the points are rough;
// - so is a frame of an All-at-once glide over [z³, 1 z] near its end (map mode 3), which the inverse pass draws, each step
//   at its own time (invSpanPath, #1742): at most ROUGH_MARGIN more of its points are rough than the rest frame's.
// - so is the carried meshes' frame of the same plane, every shape forced forward (__cmwForceForward(['__svAll']),
//   as for a step with no exact inverse), whose sheets' ties are resolved per pixel (GLR.carryResolve): at most
//   ROUGH_MARGIN more of its points are rough than the exact pass's (#1647).
// - a glide's frame drawn by the carried meshes, between two planes, whose sheets tie by the steps before it: the
//   front sheet is the same from one pixel to the next, so the frame has at most SPECKS_MAX pixels whose hue stands
//   apart from all four neighbours' (carry_kit's specks; the resolve reads each fragment's key at the pixel centre in
//   both its passes, so a partner, and the front sheet itself, keeps within the key's error bound on a triangle's
//   edge, where the frame's samples move a centroid read; a glide's partners also tie by the relative test,
//   PRE_KEY_RES). Colour from z: z² then z + 0.2 conj z (no inverse plan, so its glide is drawn by the meshes), Inside
//   regions with a disc of radius 1.5 about 0, z²'s pair of sheets tied, parked at GLIDE_X and near the glide's end
//   (GLIDE_X_LATE), and at GLIDE_X zoomed out to ZOOMED_OUT; z³ then cos, Everywhere, z³'s three, at GLIDE_X, zoomed
//   in to ZOOMED_IN and to ZOOMED_IN2 (there also at GLIDE_X_EARLY); and z³ then 1.2 z, Everywhere, at GLIDE_X. Each
//   glide is forced onto the carried meshes (__cmwForceForward(['__svGlide'])): z³'s Everywhere is the inverse pass's
//   otherwise (the far cover of the whole plane through z³, #2823). Each frame is read with the tiling's fix-up
//   (__cmwSvFixed) and its preimage grids (__cmwSteps().ready.ready) in: z³ then cos zoomed in takes grids (pre.last),
//   whose fix-up's pieces past their boxes, drawn, would speckle the early frame at scale 320 (#3021).
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps, toPlane, rough, specks } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
// (the roughness: carry_kit's rough(), its 20 x 14 grid 0.09 apart about the window centre; a point is rough over a spread of 30)
const SMOOTH_MAX = 0.1;            // the share of rough points the exact pass's frame may have
const ROUGH_MARGIN = 0.05;         // the share of points more than the exact pass's rest frame's that the carried meshes'
                                   // frame and the All-at-once frame may each have rough
const DRAWN_WAIT = 60000, GLIDE_WAIT = 120000;   // ms
const GLIDE_X = 1.5;               // the thread's place of the glides drawn by the meshes, halfway from plane 1 to 2
const SPECKS_MAX = 4;              // the pixels a glide's frame may have whose hue stands apart from all four
const GLIDE_X_LATE = 1.9;          // near the glide's end (u 0.9)
const ZOOMED_OUT = 40;             // the view's scale (px a unit) of the zoomed-out row; the others at openSteps' 80
const ZOOMED_IN = 160, ZOOMED_IN2 = 320;   // the view's scales of the zoomed-in rows
const GLIDE_X_EARLY = 1.24;        // a place early in the glide, where z³ then cos zoomed in draws large triangles
const GLIDE_CLOCK_MS = 20, FREEZE_CLOCK_MS = 1e-9;   // the glide's time a frame while it runs, and once frozen
const NEAR_END_X = 1.9;            // the All-at-once glide is frozen once the thread is past this, near its end on plane 2
await view(1200, 800, false, false);
const ZCUBE = [{ type: 'pown', params: { n: 3 }, on: true }];
// z³ at rest on plane 1, colour from z
const roughShare = async () => {
  await openSteps(PORT, ZCUBE);
  await toPlane(1);
  return rough();
};
const exactFrame = await roughShare();
info.exact = exactFrame;
ok('the page reads the grid', exactFrame.n >= 0.9 * exactFrame.of, info);
ok(`the exact pass's frame of z³ is smooth: at most ${SMOOTH_MAX * 100} % of the points are rough`, exactFrame.share <= SMOOTH_MAX, exactFrame);
// the carried meshes' frame of the same plane (every shape forced forward): where the sheets tie, the front sheet is the
// same from one fragment to the next (carryResolve)
await openSteps(PORT, ZCUBE);
await ev(`__cmwForceForward(['__svAll']); 1`);
await toPlane(1);
const meshFrame = await rough();
info.mesh = Object.assign(meshFrame, await ev('(() => { const q = __cmwSteps(); return { rest: q.rest, tieBand: q.tieBand, resolved: q.resolved }; })()'));
ok('the page reads the meshes\' grid', meshFrame.n >= 0.9 * meshFrame.of, meshFrame);
ok('the forced frame is drawn by the carried meshes', !!meshFrame.rest && meshFrame.rest.path === 'mesh', info.mesh);
ok(`the carried meshes' frame of z³ is as smooth as the exact pass's (within ${ROUGH_MARGIN * 100} % of the points)`, meshFrame.share <= exactFrame.share + ROUGH_MARGIN, { mesh: meshFrame, exact: exactFrame });
// an All-at-once glide over [z³, 1 z], frozen near its end: a frame of the span's map (mode 3), drawn by the inverse pass
await openSteps(PORT, ZCUBE.concat([{ type: 'mul', params: { c: '1' }, on: true }]), { homAll: true });
await ev(`__cmwSteps({ clock: ${GLIDE_CLOCK_MS} })`); await ev('__cmwSteps({ go: 2 })');
await settled({ max: GLIDE_WAIT, until: `__cmwSteps().x > ${NEAR_END_X}`, only: true });
await ev(`__cmwSteps({ clock: ${FREEZE_CLOCK_MS} })`);
await settled({ max: DRAWN_WAIT, until: DRAWN });
const glide = await ev('(() => { const q = __cmwSteps(); return { x: q.x, all: q.all, mode: q.between && q.between.mode, rec: q.glide && { all: q.glide.all, path: q.glide.path, reason: q.glide.reason } }; })()');
info.glide = glide;
ok('the glide is frozen near its end, short of plane 2, all at once (map mode 3)', glide.all && glide.mode === 3 && glide.x > NEAR_END_X && glide.x < 2, glide);
ok('the All-at-once frame is drawn by the inverse pass', !!glide.rec && glide.rec.all === true && glide.rec.path === 'inverse', glide.rec);
const allFrame = await rough();
info.all = allFrame;
ok('the page reads the All-at-once frame\'s grid', allFrame.n >= 0.9 * allFrame.of, allFrame);
ok(`an All-at-once glide's frame of z³ is as smooth as the rest frame (within ${ROUGH_MARGIN * 100} % of the points)`, allFrame.share <= exactFrame.share + ROUGH_MARGIN, { all: allFrame, exact: exactFrame });
// the glides drawn by the carried meshes whose sheets tie by the steps before them: parked at GLIDE_X, the frame drawn
const glideSpecks = async (steps, extra, scope, x = GLIDE_X) => {
  await openSteps(PORT, steps, extra);
  await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ scope: '${scope}', T: 0 }); 1`);
  // (park lets go of the thread, which near a plane snaps to it; x then holds it at x itself)
  await ev(`__cmwSteps({ park: ${x} }); __cmwSteps({ x: ${x} }); 1`);
  // (the frame at x drawn, its glide record's u, so the fix-up and grids waited for are its own; then the frame their
  // landing redraws)
  const ready = `__cmwSvFixed() && __cmwSteps().ready.ready`;
  await settled({ max: DRAWN_WAIT, until: `(() => { const q = __cmwSteps(); return Math.abs(q.x - ${x}) < 1e-9 && !!q.glide && q.glide.path === 'mesh' && Math.abs(q.glide.u - ${x - Math.floor(x)}) < 1e-6; })() && ${DRAWN} && ${ready}` });
  await settled({ max: DRAWN_WAIT, until: `${ready} && ${DRAWN}` });
  const q = await ev('(() => { const q = __cmwSteps(); return { x: q.x, path: q.glide && q.glide.path, ord: GLR.carryResolveOrd(), resolved: q.resolved, grids: q.pre.last }; })()');
  return Object.assign(q, await specks());
};
const SQ = { type: 'pown', params: { n: 2 }, on: true }, CONJ = { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true };
const DISC = { shapes: [{ kind: 'disc', c: [0, 0], r: 1.5, id: 's1' }] };
for (const [name, steps, extra, scope, ord, x, grids] of [
  ['z² then z + 0.2 conj z, Inside regions (a disc of radius 1.5 about 0)', [SQ, CONJ], DISC, 'in', 2],
  [`the same near the glide's end`, [SQ, CONJ], DISC, 'in', 2, GLIDE_X_LATE],
  [`the same zoomed out (scale ${ZOOMED_OUT})`, [SQ, CONJ], Object.assign({ srcView: { cx: 0, cy: 0, s: ZOOMED_OUT } }, DISC), 'in', 2],
  ['z³ then cos, Everywhere', ZCUBE.concat([{ type: 'cos', params: {}, on: true }]), {}, 'all', 3],
  [`the same zoomed in (scale ${ZOOMED_IN})`, ZCUBE.concat([{ type: 'cos', params: {}, on: true }]), { srcView: { cx: 0, cy: 0, s: ZOOMED_IN } }, 'all', 3],
  [`the same at scale ${ZOOMED_IN2}`, ZCUBE.concat([{ type: 'cos', params: {}, on: true }]), { srcView: { cx: 0, cy: 0, s: ZOOMED_IN2 } }, 'all', 3],
  [`the same at scale ${ZOOMED_IN2}, early`, ZCUBE.concat([{ type: 'cos', params: {}, on: true }]), { srcView: { cx: 0, cy: 0, s: ZOOMED_IN2 } }, 'all', 3, GLIDE_X_EARLY, true],
  ['z³ then 1.2 z, Everywhere', ZCUBE.concat([{ type: 'mul', params: { c: '1.2' }, on: true }]), {}, 'all', 3]]) {
  const at = x || GLIDE_X, g = info[name] = await glideSpecks(steps, extra, scope, at);
  ok(`${name}, parked at ${at}: the glide is drawn by the carried meshes, its ties resolved (order ${ord})`, g.path === 'mesh' && g.ord === ord && g.resolved > 0, g);
  if (grids) ok(`${name}, parked at ${at}: control: the frame takes its preimage grids (pre.last > 0)`, g.grids > 0, g);
  ok(`${name}, parked at ${at}: at most ${SPECKS_MAX} pixels speckle (a hue apart from all four neighbours')`, g.specks <= SPECKS_MAX && g.coloured > 0, g);
}
return { pass: fails.length === 0, fails, info };
