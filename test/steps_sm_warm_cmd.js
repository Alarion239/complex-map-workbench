// The steps view's carried colour drawn from a SphereMesh (#3774, src/app/19-steps-warm.js's svSmWarm): its program
// (regionPKid here, the colour plane being the mesh's own plane z) is linked and first drawn while the mesh's job runs,
// on a speck drawn into the GL canvas, not in the frame that publishes the mesh. #3704's scene (sin ∘ sin at the desk,
// coloured from z, opacity 85 %: the carried colour's layers), on a page just opened: ready on plane z, then the glide to
// w₂, at whose rest the whole plane is drawn from a SphereMesh. Each program's first use is logged from the page's open
// (GLR._lwLog), and each animation frame's start and the left pane's count of pre-mapped draws are read from the press
// until the mesh is drawn:
// - S1, the program the frame that first draws the mesh makes its first SphereMesh carried draw with (its first
//   GLR.drawPreMapped call from svCarryRegions, the program's name read through GLR._preNames) is used first before that
//   frame begins: that exact program, not another variant of the carried colour's (control: that frame drew a pre-mapped
//   mesh, and the program's first use is logged);
// - S2, the speck was drawn once for the scene, with the thread at rest, before that frame, and its fence was passed;
// - S3, with the warm off (__cmwSteps({ preWarm: false }), a page opened again): the first use falls inside that frame
//   (the control that S1 tells the two apart);
// - S4, warm on: the frame's first SphereMesh carried draw (its first GLR.drawPreMapped call from svCarryRegions) draws no
//   pipeline key the page had not drawn before it (test/lib/first_keys.js, #3531: the program, the target's formats, the
//   blend, mask and depth state, the vertex formats). A truth row at 0, judged on every renderer; its control, with the
//   warm off: that draw draws a key first;
// - timing, warm on: the same-run ratio of the mesh's first carried draw in that frame to its second (each
//   GLR.drawPreMapped call timed to a wait for the GPU before and after it, a pixel read from the canvas: the first draw's
//   own link and pipeline, 250-330 ms on lavapipe in #3704's scene with the warm off, against a draw that makes neither).
//   Reported, not gated (ci/browser_suites.js TIMING): its gate form is the same-run ratio first/second carried draw; bar
//   = largest + 2 SD of the ratio, rounded up to 0.01, from >= 6 judged cold runs on a gate runner (CONTRIBUTING's Test
//   bars and rows), and until those runs exist the row reports the ratio alone. The suite's run starts on an empty Mesa
//   shader cache directory of its own (ci/browser_suites.js's cold run, MESA_SHADER_CACHE_DIR, recorded in info.cache),
//   so no build is read from an earlier run's; within the run, the warm-off page comes second, after the warm's own build.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const WAIT_MS = 120000;
const { firstKeysSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'first_keys.js'));
// (the cache directory the run's browser started on, empty then: its path, and its entries when the suite begins, those of
// the browser's own start)
const CACHE = process.env.MESA_SHADER_CACHE_DIR || null;
info.cache = { dir: CACHE, entriesAtStart: CACHE && fs.existsSync(CACHE) ? fs.readdirSync(CACHE).length : 0, disabled: process.env.MESA_SHADER_CACHE_DISABLE || null };
const SIN2 = [{ type: 'sin', params: {}, on: true }, { type: 'sin', params: {}, on: true }];
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
// the scene on a page just opened (warm: the warm on, as in the app), ready on plane z, then the glide to w₂ pressed and
// each animation frame read until the left pane has drawn a pre-mapped mesh and 2 frames more: { frames: [[start, carryPre]], lw: [[name, t]], pre,
// sm: the slots of the meshes kept, calls: [start, ms, program] of each GLR.drawPreMapped call from svCarryRegions (ms timed
// with split, else 0; the program it drew with, GLR._preNames), keys: the pipeline keys each of those calls drew first (its first_keys phase, 'pm<i>'), and pmDraws:
// the draws each made }
const run = async (warm, split) => {
  await K.openChain({ ns: 'smw' + Date.now(), steps: SIN2, shapes: [], srcView: { cx: 0, cy: 3, s: 120 }, w: 1200, h: 800, max: 60000 });
  await ev(`GLR._lwLog = []; GLR._preNames = []; __cmwSteps({ preWarm: ${warm} }); __cmwSet('alpha', 0.85); __cmwSteps({ T: 0, go: 0, now: true }); 1`);
  await settled({ max: WAIT_MS, until: READY });
  await ev(`(() => {
    const R = window.__smw = { on: true, frames: [], seen: 0, t0: performance.now(), calls: [] };
    const FK = window.__firstKeys;
    FK.phase = 'glide';
    const f = GLR.drawPreMapped, g = GLR.gl, px = new Uint8Array(4);
    const wait = () => {
      if (!${!!split}) return;
      const rb = g.getParameter(g.READ_FRAMEBUFFER_BINDING);
      g.bindFramebuffer(g.READ_FRAMEBUFFER, null);
      g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
      g.bindFramebuffer(g.READ_FRAMEBUFFER, rb);
    };
    R.undo = () => { GLR.drawPreMapped = f; FK.phase = 'after'; };
    GLR.drawPreMapped = function (...a) {
      if (!String(new Error().stack).includes('svCarryRegions')) return f.apply(this, a);
      wait();
      FK.phase = 'pm' + R.calls.length;
      const t = performance.now(), n0 = GLR._preNames.length;
      let r;
      try { r = f.apply(this, a); } finally { FK.phase = 'glide'; }
      wait();
      R.calls.push([t, ${!!split} ? performance.now() - t : 0, GLR._preNames[n0] || null]);
      return r;
    };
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
  return ev(`(() => {
    const FK = window.__firstKeys, keys = {};
    for (const e of FK.first) if (/^pm\\d+$/.test(e.phase)) (keys[e.phase] = keys[e.phase] || []).push(e.by + ' ' + e.k);
    return { frames: __smw.frames, lw: (GLR._lwLog || []).slice(), pre: __cmwSvWarm().pre || [], sm: __cmwSphere().entries.map((e) => e.slot),
      calls: __smw.calls, keys, pmDraws: FK.draws };
  })()`);
};
// the frame that first drew a pre-mapped mesh: [its start, the next frame's start] (read at each frame's start: the count is
// the frame before's, so the drawing frame began at the read before the first count > 0), and the first use of a
// pre-mapped carried program (regionPK, regionPKid, regionPKZ), ms from the page's log; the timed draws in that frame (ms);
// first: the frame's first carried draw from a SphereMesh, { i (its call), draws (the draws it made), keys (those it drew
// first) }
const read = (r) => {
  const i = r.frames.findIndex((f) => f[1] > 0);
  const frame = i >= 1 ? [r.frames[i - 1][0], r.frames[i][0]] : null;
  const inFrame = frame ? r.calls.map((d, j) => [j, d]).filter(([, d]) => d[0] >= frame[0] && d[0] < frame[1]) : [];
  const split = inFrame.map(([, d]) => +d[1].toFixed(1));
  const i0 = inFrame.length ? inFrame[0][0] : -1;
  const first = i0 < 0 ? null : { i: i0, prog: r.calls[i0][2], draws: r.pmDraws['pm' + i0] || 0, keys: r.keys['pm' + i0] || [] };
  const use = (first && first.prog && r.lw.find((e) => e[0] === first.prog)) || null;
  return { frame, use, ms: frame ? Math.round(frame[1] - frame[0]) : null, pre: r.pre, sm: r.sm, split, first };
};
const keysScript = await send('Page.addScriptToEvaluateOnNewDocument', { source: firstKeysSource });
try {
  const on = read(await run(true, true));
  info.on = { frame: on.frame && on.frame.map(Math.round), use: on.use && [on.use[0], Math.round(on.use[1])], ms: on.ms, split: on.split, first: on.first, pre: on.pre.map((p) => [Math.round(p[0])].concat(p.slice(1))), sm: on.sm };
  const drew = ok('control: the left pane drew the plane from a SphereMesh', !!on.frame && on.sm.some((s) => /\|SV\|flat$/.test(s)), info.on);
  ok('control: the program of the frame\'s first SphereMesh carried draw was used, and logged', !!on.use, info.on);
  ok('S1 the program of the frame\'s first SphereMesh carried draw is used first before that frame', drew && !!on.use && on.use[1] < on.frame[0], info.on);
  const specks = on.pre.filter((p) => p[2] !== 'made'), made = on.pre.filter((p) => p[2] === 'made');
  ok('S2 the speck is drawn once, at rest, before that frame, and its fence passed', drew && specks.length === 1 && specks[0][3] === false && specks[0][0] < on.frame[0] && made.length === 1, info.on);
  ok('S4 the frame\'s first SphereMesh carried draw draws no pipeline key the page had not drawn before it', drew && !!on.first && on.first.draws > 0 && on.first.keys.length === 0, { first: on.first });
  const off = read(await run(false, false));
  info.off = { frame: off.frame && off.frame.map(Math.round), use: off.use && [off.use[0], Math.round(off.use[1])], ms: off.ms, first: off.first, pre: off.pre.length };
  ok('S3 control, the warm off: the program is used first inside the frame that first draws the mesh, and no speck is drawn', !!off.frame && !!off.use && off.use[1] >= off.frame[0] && off.use[1] <= off.frame[1] && off.pre.length === 0, info.off);
  ok('S4 control, the warm off: the frame\'s first SphereMesh carried draw draws a pipeline key first', !!off.first && off.first.keys.length > 0, { first: off.first });
  const ratio = on.split.length >= 2 && on.split[1] > 0 ? +(on.split[0] / on.split[1]).toFixed(2) : null;
  info.ratio = ratio;
  ok('timing: the same-run ratio of the mesh\'s first carried draw to its second, in the frame that first draws it (reported; no bar yet)', ratio !== null, { ratio, split: on.split, frameMs: on.ms, off: off.ms });
} finally { await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: keysScript.identifier }); }
return { pass: fails.length === 0, fails, info };
