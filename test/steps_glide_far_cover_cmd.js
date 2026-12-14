// A glide's frame of the whole plane through a polynomial prefix, drawn by the inverse pass at every zoom (#2823). The pull
// scene (the perf suite's stages3: z² → +1 → exp, shapes on planes 0-3), Everywhere, colour from z: the glide of exp from
// plane 2 to 3 pulls the whole plane back through z² + 1, whose image holds a neighbourhood of infinity as the plane does
// (Inverse.imageBox's far cover), so the inverse pass draws it. The carried meshes, which cover plane z's own window,
// draw the frame at ZOOM_IN too: there the window's triangles are long in the view, and one inside clipWin is drawn however
// long. At GLIDE_X, at the scene's scale and at ZOOM_IN, and at ZOOM_IN about OFF_AXIS (a cover from one side only, as of a
// half-plane's, would leave that window's far side bare):
//   - the glide is drawn by the inverse pass (__cmwSteps().glide.path);
//   - at least COLOURED_MIN of the pane's pixels are coloured (no paper where the plane is), and at most SPECKS_MAX pixels
//     speckle (carry_kit's specks: a hue apart from all four neighbours').
// And the frame is the exact picture: at GLIDE_X at the scene's scale and at ZOOM_IN, bare (the colour layer alone), against
// held_frames.js's CPU reference (refOf, every REF_STEP px within REF_TOL levels), at most REF_OVER of the pixels apart. The
// reference's base, plane z's colour, is plane z at rest at the scene's scale with its pulled-back layer and outlines off
// (__cmwHideStrokes): the frame carries plane z's colour alone, and at rest the regions pulled back to plane z tint it.
// refOf's roots are its seeds' (__giRef): here the key's front is the nearest ± pair, which the seeds find. They give the
// share every preimage in closed form gives (exp's zoom path H_t(v) = (e^{tv} − 1)/t + t inverted over every period
// within reach, then z = ±√(v − 1)), with the tint or without it, so the row needs no complete preimages (carry_kit's
// chainPoints).
// The frame at ZOOM_IN drawn by the carried meshes (__cmwForceForward(['__svGlide'])), graded with the inverse frame's
// record, is the reference's too, at most REF_OVER apart. Control: the inverse frame at ZOOM_IN at the wrong place WRONG_X,
// graded with the record at GLIDE_X, is more than MESH_OVER apart, so the reference tells a glide's frames apart. Each
// reference frame is read with the tiling's fix-up in (__cmwSvFixed, #3015), and the carried meshes' also as a glide in motion draws it
// (no fix-up: __cmwSteps({ fix: false })).
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps, specks } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, refOf, MOTION_FIX } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const SCALE = 110;                 // the pull scene's own scale (px a unit)
const ZOOM_IN = 20;                // the zoomed-in scale, over SCALE
const OFF_AXIS = [0.7, 0.45];      // the zoomed window's centre off both axes
const GLIDE_X = 2.3;               // the thread's place, on the glide of exp from plane 2 to 3
const WRONG_X = 2.7;               // the control's place, on the same glide
const COLOURED_MIN = 0.9;          // the share of the pane's pixels that are coloured (Everywhere: the plane is)
const SPECKS_MAX = 20;             // the pixels that may speckle
const DRAWN_WAIT = 60000;          // ms
const REF_TOL = 6, REF_STEP = 10;  // the reference's tolerance (levels of 255) and its sampling step (device px)
const REF_OVER = 0.002;            // the share of the sampled pixels the frame may have apart from the reference
const MESH_OVER = 0.05;            // the control: the share the frame at WRONG_X has apart, at least
await view(1440, 900, false, false);
const SHAPES = [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.5 }, { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.6, stage: 1 },
  { id: 's3', kind: 'halfplane', a: [1.5, 0], b: [1.5, 1], stage: 2 }, { id: 's4', kind: 'annulus', c: [0, 0], r1: 2, r2: 5, stage: 3 }];
const STEPS = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '1' }, on: true }, { type: 'exp', params: {}, on: true }];
for (const [zoom, c] of [[1, [0, 0]], [ZOOM_IN, [0, 0]], [ZOOM_IN, OFF_AXIS]]) {
  await openSteps(PORT, STEPS, { shapes: SHAPES, srcView: { cx: c[0], cy: c[1], s: SCALE * zoom } });
  // (bare: the colour layer alone, without the grid, the outlines and the points)
  await ev(`__cmwSteps({ scope: 'all', T: 0, bare: true }); 1`);
  await ev(`__cmwSteps({ go: 2, now: true }); 1`);
  await settled({ max: DRAWN_WAIT, until: `__cmwSteps().stage === 2 && ${DRAWN}` });
  await ev(`__cmwSteps({ x: ${GLIDE_X} }); 1`);
  await settled({ max: DRAWN_WAIT, until: `Math.abs(__cmwSteps().x - ${GLIDE_X}) < 1e-9 && !!__cmwSteps().glide && ${DRAWN}` });
  const g = await ev('(() => { const r = __cmwSteps().glide; return { path: r.path, reason: r.reason, u: r.u }; })()');
  const sp = await specks(), px = await ev("(() => { const c = document.getElementById('canvasL'); return c.width * c.height; })()");
  const at = `×${zoom}${c[0] || c[1] ? ` about ${c[0]} + ${c[1]}i` : ''}`, r = info[at] = Object.assign(g, sp, { share: sp.coloured / px });
  ok(`${at}, at x ${GLIDE_X}: the glide of exp is drawn by the inverse pass`, r.path === 'inverse', r);
  ok(`${at}, at x ${GLIDE_X}: at least ${COLOURED_MIN * 100} % of the pane coloured and at most ${SPECKS_MAX} pixels speckle`, r.share >= COLOURED_MIN && r.specks <= SPECKS_MAX, r);
}
// (the CPU reference: plane z's colour at rest at the scene's scale, then the glide's frame at GLIDE_X at that scale and
// zoomed in ZOOM_IN times about the centre (the view's own zoom, __cmwLandViews), by the inverse pass, and at ZOOM_IN by the
// carried meshes; each graded on plane z's frame, whose camera holds the frames' front points)
await openSteps(PORT, STEPS, { shapes: SHAPES, srcView: { cx: 0, cy: 0, s: SCALE } });
await ev(`__cmwSteps({ scope: 'all', T: 0, bare: true }); __cmwHideStrokes(true); __cmwSteps({ go: 0, now: true }); 1`);
const atZ = await settled({ max: DRAWN_WAIT, until: `__cmwSteps().stage === 0 && ${DRAWN}` });
ok('reference: plane z is drawn at rest', atZ.ok, atZ);
ok('reference: plane z at rest is still', await grab('z'), null);
await ev(`__cmwSteps({ go: 2, now: true }); 1`);
const at2 = await settled({ max: DRAWN_WAIT, until: `__cmwSteps().stage === 2 && ${DRAWN}` });
ok('reference: plane 2 is drawn at rest', at2.ok, at2);
// (park lets go of the thread, which near a plane snaps to it; x then holds it at x itself, drawn anew)
const at = async (tag, path, x = GLIDE_X, fix = true) => {
  await ev(`__cmwSteps({ fix: ${fix} }); __cmwSteps({ park: ${x} }); __cmwSteps({ x: ${x} }); 1`);
  const r = await settled({ max: DRAWN_WAIT, until: `(() => { const q = __cmwSteps(); return Math.abs(q.x - ${x}) < 1e-9 && !!q.glide && q.glide.path === '${path}'; })() && ${DRAWN}${fix ? ' && __cmwSvFixed()' : ''}` });
  ok(`reference: the frame ${tag} is drawn by the ${path === 'mesh' ? 'carried meshes' : 'inverse pass'}`, r.ok, r);
  ok(`reference: the frame ${tag} is still`, await grab(tag), null);
};
await at('×1', 'inverse');
const r1 = info.ref1 = await refOf('z', '×1', REF_TOL, REF_STEP, 120000);
ok(`reference: at x ${GLIDE_X}, ×1, the frame is the CPU reference's (at most ${REF_OVER * 100} % of the sampled pixels over ${REF_TOL} levels apart)`, !!r1.ref && r1.ref.n > 1000 && r1.ref.over <= REF_OVER, r1);
await ev(`__cmwLandViews({ zoom: ${ZOOM_IN} }); 1`);
await at(`×${ZOOM_IN}`, 'inverse');
const rz = info.refZoom = await refOf('z', `×${ZOOM_IN}`, REF_TOL, REF_STEP, 120000);
ok(`reference: at x ${GLIDE_X}, ×${ZOOM_IN}, the frame is the CPU reference's (at most ${REF_OVER * 100} % of the sampled pixels over ${REF_TOL} levels apart)`, !!rz.ref && rz.ref.n > 1000 && rz.ref.over <= REF_OVER, rz);
await ev(`__cmwForceForward(['__svGlide']); 1`);
await at('mesh', 'mesh');
const rm = info.refMesh = await refOf('z', 'mesh', REF_TOL, REF_STEP, 120000, `×${ZOOM_IN}`);
ok(`reference: at x ${GLIDE_X}, ×${ZOOM_IN}, the carried meshes' frame is the CPU reference's (at most ${REF_OVER * 100} % of the sampled pixels over ${REF_TOL} levels apart)`, !!rm.ref && rm.ref.n > 1000 && rm.ref.over <= REF_OVER, rm);
// (the same frame as a glide in motion draws it: no fix-up, held_frames' MOTION_FIX. At this zoom the carried meshes' frame is
// pixel for pixel the held one, so this row repeats the one above; it holds the zoom's frame to the same reference if that changes)
await at('mesh in motion', 'mesh', GLIDE_X, MOTION_FIX);
const rmm = info.refMeshInMotion = await refOf('z', 'mesh in motion', REF_TOL, REF_STEP, 120000, `×${ZOOM_IN}`);
ok(`reference: at x ${GLIDE_X}, ×${ZOOM_IN}, the carried meshes' frame in motion is the CPU reference's (at most ${REF_OVER * 100} % of the sampled pixels over ${REF_TOL} levels apart)`, !!rmm.ref && rmm.ref.n > 1000 && rmm.ref.over <= REF_OVER, rmm);
await ev(`__cmwForceForward([]); 1`);
await at('wrong x', 'inverse', WRONG_X);
const rc = info.refControl = await refOf('z', 'wrong x', REF_TOL, REF_STEP, 120000, `×${ZOOM_IN}`);
ok(`reference control: at ×${ZOOM_IN} the frame at x ${WRONG_X}, graded with x ${GLIDE_X}'s record, is more than ${MESH_OVER * 100} % of the sampled pixels apart`, !!rc.ref && rc.ref.over > MESH_OVER, rc);
await ev(`__cmwHideStrokes(false); 1`);
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
