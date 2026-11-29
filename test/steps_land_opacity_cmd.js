// The steps view's Landscape at an opacity below 1 (#1202): each surface of the relief lets the ones behind it show
// through by the set amount, the farthest stays opaque, and a point covered once is unchanged.
// - the Landscape is opaque by default (one layer); its Opacity slider sets its own opacity (the page state's
//   landAlpha, saved), leaving the plane's (alpha) as it is, and draws the relief's layers: one at 100 %, 3 at 85 %, 4 at
//   50 % (__cmwLandSheets().layers), each composited (GLR.landLayerFrames);
// - from the top, the relief of Im z² over plane z covers each pixel once: its frames at 85 % and 50 % are pixel-identical
//   to the one at 100 %;
// - from the top, All sheets of ∛z stacks three sheets over each point: at 85 % and at 50 % most of the relief's pixels
//   change, and the two differ;
// - a held All-sheets glide (Möbius then √, u = ½) at 85 % is the same frame drawn again after a frame at 50 %: nothing
//   is left from an earlier frame's layers;
// - a still principal carried frame (the default page, Everywhere, T = w₂, held at u = ½), once its carried refinement
//   has landed (__cmwLandRf), draws its 3 layers at 85 %, and every layer draws the refined cells the base draw leaves to
//   them, the stencil-only run of a pass too (marked): its pixels over WALL_APART apart from the same frame drawn without
//   the carried refinement (GLR._lw.noCarryRf), the refined walls, are at least WALL_MIN and within a factor WALL_RATIO of
//   the same count at 100 % (a pass that left them out would show what is behind there);
// - no WebGL error in the console.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, got) => { if (!pass) fails.push({ name, got }); };
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
// SETTLE_MAX: the longest wait for a frame (a layered frame of All sheets takes seconds on a software renderer); RELIEF_MIN:
// the relief's pixels a frame needs for its comparison to mean something; MOST: the share of the relief's pixels that
// "most" means; GLIDE_SHOWS: the pixels the glide's layers must change (a sheet behind showing through, not an edge)
const SETTLE_MAX = 90000, RELIEF_MIN = 10000, MOST = 0.5, GLIDE_SHOWS = 1000;
// the refined walls: a pixel over WALL_APART/255 apart in a channel from the unrefined frame, at least WALL_MIN of them at
// 100 %, and the count at 85 % within WALL_RATIO of it, with the camera ZOOM times as far, so the refined cells cover more
// of the pane (lavapipe: 1,032 at 100 % and 1,021 at 85 %; 2,134 at 85 % with the box's refined cells left out of the
// layer passes, #2644); RF_MAX: the longest wait for a still frame's refinement to land
const WALL_APART = 48, WALL_MIN = 100, WALL_RATIO = 1.5, RF_MAX = 180000, ZOOM = 0.4;
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { hold } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
// the longest waits for the page's hooks (LOAD_MAX), the Display options' popover (POP_MAX), a camera move's frame
// (CAM_MAX) and the saved state (SAVE_MAX)
const LOAD_MAX = 30000, POP_MAX = 15000, CAM_MAX = 60000, SAVE_MAX = 10000;
await view(1200, 800, false, false);
const page = async (tag, st, x) => {
  const ns = 'landop' + tag + Date.now();
  await loadView('steps', ns, Object.assign({ shapes: [], srcView: { cx: 0, cy: 0, s: 90 }, rightMode: '3d' }, st));
  await settled({ max: LOAD_MAX, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true, clock: 0 }); 1`);
  await settled({ max: SETTLE_MAX });
  if (x != null) { await ev(`__cmwSteps({ x: ${x} }); 1`); await settled({ max: SETTLE_MAX }); }
};
// the Landscape's Opacity slider (in its Display options) set to v; the frame drawn at v (the pane drawn after the slider
// moved, then settled)
const setOpacity = async (v, x) => {
  if (!(await ev(`!!document.querySelector('#popHost #opacityRange')`))) {
    await ev(`document.querySelector('.pane-head .opts-btn[aria-label="Display options"]').click(); 1`);
    await settled({ max: POP_MAX, until: `!!document.querySelector('#popHost #opacityRange')` });
  }
  const t0 = await ev('performance.now()');
  await ev(`(() => { const r = document.querySelector('#popHost #opacityRange'); r.value = '${v}'; r.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`);
  await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`);
  if (x != null) await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: SETTLE_MAX, until: `(__cmwPaneStatus('L') || {}).t > ${t0}` }); await ev(rAF2); await settled({ max: SETTLE_MAX }); await ev(rAF2);
  return ev('(() => { const s = __cmwLandSheets(); return { layers: s.layers, frames: s.layerFrames }; })()');
};
const keep = (tag) => ev(`window.__k = window.__k || {}; window.__k[${JSON.stringify(tag)}] = (() => { const cv = document.getElementById('canvasL'); return cv.getContext('2d').getImageData(0, 0, cv.width, cv.height); })(); 1`);
// pixels apart (by more than 2/255 in a channel) between two kept frames, and the pixels of the relief (saturated) in a
const apart = (a, b) => ev(`(() => { const A = window.__k[${JSON.stringify(a)}].data, B = window.__k[${JSON.stringify(b)}].data; let n = 0, s = 0; for (let i = 0; i < A.length; i += 4) { if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]), Math.abs(A[i + 3] - B[i + 3])) > 2) n++; if (Math.max(A[i], A[i + 1], A[i + 2]) - Math.min(A[i], A[i + 1], A[i + 2]) > 30) s++; } return { apart: n, relief: s }; })()`);
// the camera from the top (the View control's Top: pitch 88°)
const top = async () => {
  await ev(`__cmwCam('L', { yaw: -Math.PI / 2, pitch: 88 * Math.PI / 180 }); 1`);
  await settled({ max: CAM_MAX }); await ev(rAF2);
  return ev(`__cmwCam('L').pitch`);
};

// the layers the slider draws: Im z² over plane z, from the top (each pixel covered once)
await page('one', { steps: [{ type: 'pown', params: { n: 2 }, on: true }], sheets: false, height: 'im' });
info.pitch = await top();
const dflt = await ev('(() => { const s = __cmwLandSheets(); return { layers: s.layers, frames: s.layerFrames }; })()');
ok('the Landscape is opaque by default: one layer, none composited', dflt.layers === 1 && dflt.frames === 0, dflt);
const at = {};
for (const v of [1, 0.85, 0.5]) { at[v] = await setOpacity(v); await keep('one' + v); }
info.layers = at;
ok('the relief draws one layer at 100 %, 3 at 85 % and 4 at 50 %', at[1].layers === 1 && at[0.85].layers === 3 && at[0.5].layers === 4, at);
ok('and composites the layers at 85 % and at 50 %', at[0.85].frames > at[1].frames && at[0.5].frames > at[0.85].frames, at);
const lsState = `JSON.parse(localStorage.getItem('complex-map-workbench-v1:' + new URLSearchParams(location.search).get('ns')) || '{}')`;
await settled({ max: SAVE_MAX, until: `${lsState}.landAlpha === 0.5` });
const saved = await ev(`(() => { const s = ${lsState}; return { landAlpha: s.landAlpha, alpha: s.alpha }; })()`);
ok('the setting is the page state\'s landAlpha, saved, and the plane\'s opacity is left at its 85 %', saved.landAlpha === 0.5 && (saved.alpha === undefined || saved.alpha === 0.85), saved);
const one85 = await apart('one1', 'one0.85'), one50 = await apart('one1', 'one0.5');
info.once = { one85, one50 };
ok('from the top, a relief that covers each pixel once is pixel-identical at 85 % and at 50 % to 100 %', one85.relief > RELIEF_MIN && one85.apart === 0 && one50.apart === 0, info.once);

// All sheets of ∛z from the top: three sheets over each point
await page('many', { steps: [{ type: 'root', params: { n: 3, cut: 180 }, on: true }], sheets: true, height: 'im' });
await top();
for (const v of [1, 0.85, 0.5]) { await setOpacity(v); await keep('many' + v); }
const t85 = await apart('many1', 'many0.85'), t50 = await apart('many1', 'many0.5'), t8550 = await apart('many0.85', 'many0.5');
info.stacked = { t85, t50, t8550, K: await ev('(__cmwLandSheets().drawn || {}).K') };
ok('from the top, where All sheets of ∛z stack three sheets, most of the relief changes at 85 %', info.stacked.K === 3 && t85.apart > MOST * t85.relief, info.stacked);
ok('and at 50 %, apart from 85 %', t50.apart > MOST * t50.relief && t8550.apart > MOST * t8550.relief, info.stacked);

// a held All-sheets glide: the same frame before and after a frame at 50 %
await page('glide', { steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'root', params: { n: 2 }, on: true }], sheets: true, height: 'im' }, 1.5);
await setOpacity(1, 1.5); await keep('g1');
const g85 = await setOpacity(0.85, 1.5); await keep('g85');
await setOpacity(0.5, 1.5);
await setOpacity(0.85, 1.5); await keep('g85b');
const carried = await ev('(() => { const c = __cmwLandCarry(); return c && { u: c.u, sheets: c.sheets }; })()');
const gShow = await apart('g1', 'g85'), gAgain = await apart('g85', 'g85b');
info.glide = { carried, g85, gShow, gAgain };
ok('a held All-sheets glide at 85 % draws its layers', !!carried && carried.sheets && Math.abs(carried.u - 0.5) < 1e-6 && g85.layers === 3 && gShow.apart > GLIDE_SHOWS, info.glide);
ok('and is the same frame drawn again after a frame at 50 %', gAgain.apart === 0, info.glide);

// a still principal carried frame, refined, at 100 % and 85 %
await go(`http://localhost:${PORT}/test.html?view=steps&ns=landoprf${Date.now()}`);
await settled({ max: LOAD_MAX, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 2, go: 0, now: true }); 1`);
await settled({ max: SETTLE_MAX });
await hold(0.5); await settled({ max: SETTLE_MAX });
// (the camera nearer, so the refined cells cover more of the pane)
await ev(`(() => { const c = __cmwCam('L'); __cmwCam('L', { dist: c.dist * ${ZOOM} }); return 1; })()`); await settled({ max: CAM_MAX }); await ev(rAF2);
// (the frame redrawn with GLR._lw set to lw, or unset, once it has settled)
const redraw = async (lw) => { await ev(`(${lw ? `GLR._lw = ${JSON.stringify(lw)}` : 'delete GLR._lw'}, __cmwLandSeams(true), 1)`); await settled({ max: SETTLE_MAX }); await ev(rAF2); };
const refined = () => settled({ max: RF_MAX, until: '!!window.__cmwLandRf && !__cmwLandRf().pending && __cmwLandRf().passes > 0' });
// (the pixels over WALL_APART apart between two kept frames)
const walls = (a, b) => ev(`(() => { const A = window.__k[${JSON.stringify(a)}].data, B = window.__k[${JSON.stringify(b)}].data, sat = (P, i) => Math.max(P[i], P[i + 1], P[i + 2]) - Math.min(P[i], P[i + 1], P[i + 2]); let n = 0, bare = 0; for (let i = 0; i < A.length; i += 4) { if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${WALL_APART}) n++; if (sat(A, i) <= 30 && sat(B, i) > 30) bare++; } return { n, bare }; })()`);
info.refined = {};
for (const v of [1, 0.85]) {
  const lay = await setOpacity(v);
  await redraw(null); await refined(); await ev(rAF2);
  await keep('rf' + v);
  const rf = await ev('(() => { const r = __cmwLandRf(), c = __cmwLandCarry(); return { passes: r.passes, pending: r.pending, grids: Object.keys(r.grids || {}), u: c && c.u, sheets: c && c.sheets }; })()');
  await redraw({ noCarryRf: true }); await keep('no' + v);
  await redraw(null);
  info.refined[v] = { lay, rf, walls: await walls('rf' + v, 'no' + v) };
}
const R1 = info.refined[1], R85 = info.refined[0.85];
ok('a still principal carried frame is refined at 100 % and at 85 %', [R1, R85].every((r) => r.rf.passes > 0 && !r.rf.pending && r.rf.grids.includes('box') && !r.rf.sheets && Math.abs(r.rf.u - 0.5) < 1e-6), info.refined);
ok(`at 85 % its 3 layers draw the refined walls as at 100 % (at least ${WALL_MIN} pixels over ${WALL_APART} apart from the frame unrefined, within a factor ${WALL_RATIO} of 100 %'s)`, R85.lay.layers === 3 && R1.walls.n >= WALL_MIN && R85.walls.n >= R1.walls.n / WALL_RATIO && R85.walls.n <= R1.walls.n * WALL_RATIO, info.refined);

const lg = (await logs()).filter((l) => /error|exception|GL_INVALID/i.test(l.t + ' ' + l.m) && !/Failed to load resource/.test(l.m)).slice(0, 5);
ok('no errors in the console', lg.length === 0, lg);
return { pass: fails.length === 0, fails, info };
