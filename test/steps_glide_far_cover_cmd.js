// A glide's frame of the whole plane through a polynomial prefix, drawn by the inverse pass at every zoom (#2823). The pull
// scene (the perf suite's stages3: z² → +1 → exp, shapes on planes 0-3), Everywhere, colour from z: the glide of exp from
// plane 2 to 3 pulls the whole plane back through z² + 1, whose image holds a neighbourhood of infinity as the plane does
// (Inverse.imageBox's far cover), so the inverse pass draws it. On the carried meshes instead, which cover plane z's own
// window, the frame shatters about 0 at the scene's scale and is bare paper from ZOOM_IN on (the window's image lies far from
// the view's). At GLIDE_X, at the scene's scale and at ZOOM_IN, and at ZOOM_IN about OFF_AXIS (a cover from one side
// only, as of a half-plane's, would leave that window's far side bare):
//   - the glide is drawn by the inverse pass (__cmwSteps().glide.path);
//   - at least COLOURED_MIN of the pane's pixels are coloured (no paper where the plane is), and at most SPECKS_MAX pixels
//     speckle (carry_kit's specks: a hue apart from all four neighbours').
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps, specks } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const SCALE = 110;                 // the pull scene's own scale (px a unit)
const ZOOM_IN = 20;                // the zoom past which the carried meshes left the view bare
const OFF_AXIS = [0.7, 0.45];      // the zoomed window's centre off both axes
const GLIDE_X = 2.3;               // the thread's place, on the glide of exp from plane 2 to 3
const COLOURED_MIN = 0.9;          // the share of the pane's pixels that are coloured (Everywhere: the plane is)
const SPECKS_MAX = 20;             // the pixels that may speckle
const DRAWN_WAIT = 60000;          // ms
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
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
