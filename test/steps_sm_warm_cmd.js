// The steps view's carried colour drawn from a SphereMesh (#3774, src/app/19-steps-warm.js's svSmWarm): its program
// (regionPKid here, the colour plane being the mesh's own plane z) is linked and first drawn while the mesh's job runs,
// on a speck drawn into the GL canvas, not in the frame that publishes the mesh. #3704's scene (sin ∘ sin at the desk,
// coloured from z, opacity 85 %: the carried colour's layers), on a page just opened: ready on plane z, then the glide to
// w₂, at whose rest the whole plane is drawn from a SphereMesh. Each program's first use is logged from the page's open
// (GLR._lwLog), and each animation frame's start and the left pane's count of pre-mapped draws are read from the press
// until the mesh is drawn:
// - S1, the SphereMesh's program is used first before the frame that first draws the mesh begins (control: that frame
//   drew a pre-mapped mesh, and the program's first use is logged);
// - S2, the speck was drawn once for the scene, with the thread at rest, before that frame, and its fence was passed;
// - S3, with the warm off (__cmwSteps({ preWarm: false }), a page opened again): the first use falls inside that frame
//   (the control that S1 tells the two apart);
// - timing, warm on: in that frame, the mesh's first draw takes no longer than SPLIT_K times its second plus SPLIT_MS
//   (each GLR.drawPreMapped call timed to a wait for the GPU before and after it, a pixel read from the canvas: the
//   first draw's own link and pipeline, 250-330 ms on lavapipe in #3704's scene, against a draw that makes neither).
//   Reported, not gated (ci/browser_suites.js TIMING): no runs yet to set a bar from (CONTRIBUTING's Test bars and
//   rows). The suite's run turns Mesa's shader cache off (ci/browser_suites.js), so the build is not read from an earlier
//   run's; within the run, the warm-off page comes second, after the warm's own build.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const WAIT_MS = 120000, SPLIT_K = 1.5, SPLIT_MS = 25;
const SIN2 = [{ type: 'sin', params: {}, on: true }, { type: 'sin', params: {}, on: true }];
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
// the scene on a page just opened (warm: the warm on, as in the app), ready on plane z, then the glide to w₂ pressed and
// each animation frame read until the left pane has drawn a pre-mapped mesh and 2 frames more: { frames: [[start, carryPre]], lw: [[name, t]], pre,
// sm: the slots of the meshes kept, split: [start, ms] of each GLR.drawPreMapped call, timed (split) }
const run = async (warm, split) => {
  await K.openChain({ ns: 'smw' + Date.now(), steps: SIN2, shapes: [], srcView: { cx: 0, cy: 3, s: 120 }, w: 1200, h: 800, max: 60000 });
  await ev(`GLR._lwLog = []; __cmwSteps({ preWarm: ${warm} }); __cmwSet('alpha', 0.85); __cmwSteps({ T: 0, go: 0, now: true }); 1`);
  await settled({ max: WAIT_MS, until: READY });
  await ev(`(() => {
    const R = window.__smw = { on: true, frames: [], seen: 0, t0: performance.now(), split: [] };
    if (${!!split}) {
      const f = GLR.drawPreMapped, g = GLR.gl, px = new Uint8Array(4);
      const wait = () => { const rb = g.getParameter(g.READ_FRAMEBUFFER_BINDING); g.bindFramebuffer(g.READ_FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); g.bindFramebuffer(g.READ_FRAMEBUFFER, rb); };
      R.undo = () => { GLR.drawPreMapped = f; };
      GLR.drawPreMapped = function (...a) { wait(); const t = performance.now(), r = f.apply(this, a); wait(); R.split.push([t, performance.now() - t]); return r; };
    }
    const tick = () => {
      const n = __cmwSteps().carryPre || 0;
      R.frames.push([performance.now(), n]);
      if (n > 0) R.seen++;
      if (R.seen > 2 || performance.now() - R.t0 > ${WAIT_MS}) { R.on = false; if (R.undo) R.undo(); } else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    __cmwSteps({ go: 2 });
    return 1; })()`);
  await settled({ max: WAIT_MS + 5000, only: true, panes: false, until: '!window.__smw.on' });
  return ev(`(() => ({ frames: __smw.frames, lw: (GLR._lwLog || []).slice(), pre: __cmwSvWarm().pre || [], sm: __cmwSphere().entries.map((e) => e.slot), split: __smw.split }))()`);
};
// the frame that first drew a pre-mapped mesh: [its start, the next frame's start] (read at each frame's start: the count is
// the frame before's, so the drawing frame began at the read before the first count > 0), and the first use of a
// pre-mapped carried program (regionPK, regionPKid, regionPKZ), ms from the page's log; the timed draws in that frame (ms)
const PRE_PROGS = /^regionPK(id|Z)?$/;
const read = (r) => {
  const i = r.frames.findIndex((f) => f[1] > 0);
  const frame = i >= 1 ? [r.frames[i - 1][0], r.frames[i][0]] : null;
  const use = r.lw.find((e) => PRE_PROGS.test(e[0])) || null;
  const split = frame ? r.split.filter((d) => d[0] >= frame[0] && d[0] < frame[1]).map((d) => Math.round(d[1])) : [];
  return { frame, use, ms: frame ? Math.round(frame[1] - frame[0]) : null, pre: r.pre, sm: r.sm, split };
};
const on = read(await run(true, true));
info.on = { frame: on.frame && on.frame.map(Math.round), use: on.use && [on.use[0], Math.round(on.use[1])], ms: on.ms, split: on.split, pre: on.pre.map((p) => [Math.round(p[0])].concat(p.slice(1))), sm: on.sm };
const drew = ok('control: the left pane drew the plane from a SphereMesh', !!on.frame && on.sm.some((s) => /\|SV\|flat$/.test(s)), info.on);
ok('control: the SphereMesh\'s program was used, and logged', !!on.use, info.on);
ok('S1 the SphereMesh\'s program is used first before the frame that first draws the mesh', drew && !!on.use && on.use[1] < on.frame[0], info.on);
const specks = on.pre.filter((p) => p[2] !== 'made'), made = on.pre.filter((p) => p[2] === 'made');
ok('S2 the speck is drawn once, at rest, before that frame, and its fence passed', drew && specks.length === 1 && specks[0][3] === false && specks[0][0] < on.frame[0] && made.length === 1, info.on);
const off = read(await run(false, false));
info.off = { frame: off.frame && off.frame.map(Math.round), use: off.use && [off.use[0], Math.round(off.use[1])], ms: off.ms, pre: off.pre.length };
ok('S3 control, the warm off: the program is used first inside the frame that first draws the mesh, and no speck is drawn', !!off.frame && !!off.use && off.use[1] >= off.frame[0] && off.use[1] <= off.frame[1] && off.pre.length === 0, info.off);
ok(`timing: the mesh's first draw in the frame that first draws it takes no longer than ${SPLIT_K} times its second + ${SPLIT_MS} ms`, on.split.length >= 2 && on.split[0] <= SPLIT_K * on.split[1] + SPLIT_MS, { split: on.split, frameMs: on.ms, off: off.ms });
return { pass: fails.length === 0, fails, info };
