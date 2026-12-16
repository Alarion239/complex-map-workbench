// The staged exclusion (#3685; src/gl/02-glsl-inverse-staged.js): a staged draw skips a member walk none of whose members can
// reach the shape, and the frame is the walk's, byte for byte. ∛z (cut 180°, branch 0) then sin, and then exp, a disc of plane
// 2, Inside regions (tools/glide_perf.js's cbsinin and cbexpin), the thread held at each x of HELD_X on the second glide, at
// device pixel ratios 1 and 2:
// - the left pane with the exclusion off (GLR.stSkipTest({ off: true })) and on: every pixel's every channel equal, and the
//   draws made with the exclusion engaged (GLR.stSkipStats().on) rose, so the frame compared is one the exclusion drew;
// - grazing shapes on ∛z then sin, where the members' curves (the ellipses sin(x + i c), one per pixel row of c) pass by
//   the shape at every distance: a disc about 0 inside the ellipses that clear it, a disc beside them outside, and an
//   annulus about 0 crossing them; off and on equal at x 1.5 and 1.05;
// - the must-fails: with the reach's grow term left out (noGrow), its band term (noReach), or the sector's edge rays not
//   walked (noEdge), each tried until a frame differs: noReach's must (the rows above can fail); noGrow's and noEdge's are
//   recorded (the bands over the grown fringe and the sector edge keep their frames the same; t_st_skip.js fails them).
// - two more grazing shapes: a disc of 0.004 (its grown fringe outside its box), a disc over the root's sector edge;
// - the ratchets of #3685: on ∛z then sin at x 1.05 and 1.5, the longest frame callback with the exclusion on over the one
//   with it off at most RATIO's bound for the dpr, judged where the page draws with llvmpipe (GLR.gl's renderer; one it
//   cannot read counts as llvmpipe), as the bounds were measured, and only while the 1-min load average is under LOAD_MAX
//   (ci/perf_busy.js's defaultLoadMax) at the pair's start (after waiting up to QUIET_MS for it, quietWait) and at every sample up to its end (a load
//   the host cannot report reads 0 and is judged); else the row made no check, returned in noCheck (ci/browser_no_check.js:
//   the runner's log, head line and summary show it) with its ratio and loads. Every ratio is recorded (info.ratio), and its
//   frames' ms (info.ms, with the guard's decision: ci/skip_ab.js pairs the frame with the exclusion on against a base's). A
//   place whose runs spread past half the way to 1 (RATIO's SPREAD) makes no check of its ratio, its pair row judging it.
//   Pinned by a row: the decision (judged) with loads over LOAD_MAX makes no check. Run by hand, not by ci/ (which never sets
//   it):
//   `CMW_STSKIP_LOAD=99 node ci/browser.js --no-build --only '^steps_staged_skip_cmd\.js'` reads that load in place of the
//   machine's, and the run returns all four rows in noCheck;
// - the kept walk's reach (#3750): its uniforms, the fallback's frames, and a wide reach's frames, below.
// The window is 760 x 480 CSS px.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { grab, keep, compareKept } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const HELD_X = [1.05, 1.25, 1.5, 1.75], GRAZE_X = [1.5, 1.05];
// (the bound on the frame's on / off ratio, by dpr and x: the largest of 9 runs plus 2 SD, rounded up to 0.01, lavapipe,
// locally, at #3772's head, which set them anew: its far members reduced (#3745) make both frames cheaper, the one with the
// exclusion off the more, so the ratio rises while the frame with it on gets faster (ci/skip_ab.js pairs that frame against
// the base's); with GLR.stSkipTest's noReduce the frames are the base's again. Each bound at most half the way from the runs'
// median to 1 (the exclusion off). The runs: x 1.5 dpr 1 0.384 0.311 0.408 0.348 0.232 0.333 0.332 0.359 0.21; x 1.05 dpr 2
// 0.313 0.426 0.338 0.389 0.305 0.398 0.347 0.427 0.313; x 1.5 dpr 2 0.288 0.191 0.21 0.21 0.301 0.24 0.273 0.243 0.269. x 1.05
// dpr 1, SPREAD: its 12 runs, 0.462 0.462 0.785 0.325 0.441 0.477 0.653 0.484 0.346 0.338 0.425 0.485, give 1.05, over half the
// way from their median 0.462 to 1, 0.73; the row makes no check there (noCheck), and ci/skip_ab.js's pair row judges the place)
const SPREAD = 'spread';
const RATIO = { 1: { 1.05: SPREAD, 1.5: 0.54 }, 2: { 1.05: 0.53, 1.5: 0.38 } };
// (the 1-min load average under which a ratio row is judged, and the wait for it: ci/perf_busy.js's)
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length), QUIET_MS = 60000;
// (CMW_STSKIP_LOAD: a load to read in place of the machine's, for the hand run that checks the guard: above)
const loadNow = process.env.CMW_STSKIP_LOAD ? () => +process.env.CMW_STSKIP_LOAD : () => os.loadavg()[0];
const quietLoad = async () => (await BUSY.quietWait({ load: loadNow, limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000, sleep, log: () => {} })).after;
// (whether a ratio row is judged: on llvmpipe, or a renderer it cannot read, with the load under LOAD_MAX at its start and at every sample up to its end)
const judged = (renderer, load0, load1) => (!renderer || /llvmpipe/.test(renderer)) && load0 < LOAD_MAX && load1 < LOAD_MAX;
// (in the page: the longest requestAnimationFrame callback since __sxLong was last set to 0, in ms; the draw's callback waits
// on the renderer at the blit's read)
const TIMER = `(() => {
  const raf = window.requestAnimationFrame;
  window.__sxLong = 0;
  window.requestAnimationFrame = function (f) {
    return raf.call(window, function (ts) { const a = performance.now(); try { f(ts); } finally { window.__sxLong = Math.max(window.__sxLong, performance.now() - a); } });
  };
  return 1;
})()`;
const S = (type, params = {}) => ({ type, params, on: true });
const ROOT3 = S('root', { n: 3, cut: 180, k: 0 });
const disc = (c, r) => ({ id: 'd2', kind: 'disc', c, r, stage: 2 });
const SCENES = [
  ['∛z then sin', [ROOT3, S('sin')], disc([0.5, 0.3], 0.4)],
  ['∛z then exp', [ROOT3, S('exp')], disc([1, 0.5], 0.4)],
];
const GRAZE = [
  ['∛z then sin, a disc inside the ellipses', [ROOT3, S('sin')], disc([0, 0], 0.6)],
  ['∛z then sin, a disc beside them', [ROOT3, S('sin')], disc([1.9, 0.2], 0.35)],
  ['∛z then sin, a crossing annulus', [ROOT3, S('sin')], { id: 'a2', kind: 'annulus', c: [0, 0], r1: 0.8, r2: 1.25, stage: 2 }],
  // (a disc of 0.004 about its centre, whose grown fringe lies outside its box nearly all round; and a disc over sin of the
  // points along the root's sector edge, arg y = 60°: sin(0.8 e^{i pi / 3}) is about 0.49 + 0.69i)
  ['∛z then sin, a tiny disc', [ROOT3, S('sin')], disc([0.5, 0.3], 0.004)],
  ['∛z then sin, a disc over the sector edge', [ROOT3, S('sin')], disc([0.49, 0.69], 0.3)],
];
// (a small window: the rows compare pixels, and a frame walked whole at dpr 2 costs seconds on a software renderer)
const setDpr = (d) => send('Emulation.setDeviceMetricsOverride', { width: 760, height: 480, deviceScaleFactor: d, mobile: false });
// (in the page: the renderer GLR.gl draws with, '' when it cannot be read; the ratio rows are judged only on llvmpipe)
const RENDERER = `(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info');
  return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()`;
const open = async (steps, shape, tag) => {
  const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], lines: true, unit: true, snap: true,
    alpha: 1, outline: true, sheets: false, shapes: [shape], srcView: { cx: 0, cy: 0, s: 240 }, steps };
  const ns = `${tag}${Date.now()}`;
  await go(`http://localhost:${PORT}/gl-helpers.html`);
  need(await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`), 'the saved state');
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  const up = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && !!window.GLR && !!GLR.stSkipTest' });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  if (info.renderer === undefined) info.renderer = String(need(await ev(RENDERER), 'the renderer'));
  need(await ev("(__cmwSet('paths', false), __cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true }), 1)"), 'the steps view');
  await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSvX() === 0' });
  need(await ev(TIMER), 'the frame timer');
};
// the frame at x under the exclusion's switch sw, kept as tag: the thread parked at x (__cmwSteps({ x }), which draws the frame
// anew) -> { ok, on, off (the staged draws during it with the exclusion engaged, and without), ms (its longest frame callback) }
const frame = async (x, sw, tag) => {
  need(await ev(`(GLR.stSkipTest(${JSON.stringify(sw)}), 1)`), 'the switch');
  const t0 = await ev('(window.__sxLong = 0, GLR.stSkipStats())');
  need(await ev(`(__cmwSteps({ x: ${x} }), 1)`), 'the place');
  const s = await settled({ max: 180000, until: `!__cmwSteps().gating && Math.abs(__cmwSvX() - ${x}) < 1e-6` });
  const g = await grab(tag);
  const t1 = await ev('GLR.stSkipStats()'), ms = await ev('window.__sxLong');
  await keep(tag);
  return { ok: s.ok && g, on: t1.on - t0.on, off: t1.off - t0.off, ms };
};
for (const dpr of [1, 2]) {
  await setDpr(dpr);
  for (const [name, steps, shape] of SCENES) {
    await open(steps, shape, `sx${dpr}`);
    // (a glide frame first, untimed and with the exclusion on: the glide's programs compile in it, outside the timed frames)
    need(await ev('(__cmwSteps({ x: 1.04 }), 1)'), 'the first glide frame');
    await settled({ max: 180000, until: '!__cmwSteps().gating && Math.abs(__cmwSvX() - 1.04) < 1e-6' });
    for (const x of HELD_X) {
      const at = `${name}, x ${x}, dpr ${dpr}`;
      const bound = name === SCENES[0][0] && RATIO[dpr][x], load0 = bound ? await quietLoad() : null;
      const off = await frame(x, { off: true }, `off${x}`), on = await frame(x, {}, `on${x}`);
      ok(`${at}: both frames held and read`, off.ok && on.ok, { off, on });
      ok(`${at}: each frame was drawn anew, the one with the exclusion on with it engaged`, on.on > 0 && off.on === 0 && off.off > 0, { off, on });
      const d = info[at] = compareKept(`off${x}`, `on${x}`);
      ok(`${at}: byte-identical with the exclusion off and on`, !!d && d.shown && d.apart === 0, d);
      const r = (info.ratio = info.ratio || {})[at] = +(on.ms / off.ms).toFixed(3);
      (info.ms = info.ms || {})[at] = { off: +off.ms.toFixed(1), on: +on.ms.toFixed(1) };
      if (bound) {
        const load1 = BUSY.sectionLoad(), loads = `load ${load0.toFixed(2)} / ${load1.toFixed(2)}, under ${LOAD_MAX}`;
        info.ms[at].judged = judged(info.renderer, load0, load1);
        if (bound === SPREAD) noCheck.push(`${at}: the frame with the exclusion on over the one with it off, ${r}: its runs' spread is over half the way to 1 (RATIO); ci/skip_ab.js's pair row judges the place`);
        else if (info.ms[at].judged) ok(`${at}: the frame with the exclusion on takes at most ${bound} of the one with it off`, r <= bound, { off: off.ms, on: on.ms, r, loads });
        else noCheck.push(`${at}: the frame with the exclusion on over the one with it off, ${r} (${/llvmpipe/.test(info.renderer) || !info.renderer ? loads : info.renderer})`);
      }
    }
  }
}
await setDpr(2);
const mustFail = { noGrow: 0, noReach: 0, noEdge: 0 };
for (const [name, steps, shape] of GRAZE.concat([SCENES[0]])) {
  await open(steps, shape, 'sxg');
  for (const x of GRAZE_X) {
    const at = `${name}, x ${x}, dpr 2`;
    const off = await frame(x, { off: true }, `g${x}`), on = await frame(x, {}, `h${x}`);
    const d = info[at] = compareKept(`g${x}`, `h${x}`);
    if (GRAZE.some((g) => g[0] === name)) {
      ok(`${at}: both frames held and read, the exclusion engaged`, off.ok && on.ok && on.on > 0, { off, on });
      ok(`${at}: byte-identical with the exclusion off and on`, !!d && d.shown && d.apart === 0, d);
    }
    // (each must-fail until a frame differs)
    for (const k of Object.keys(mustFail)) if (!mustFail[k]) {
      await frame(x, { [k]: true }, `m${k}${x}`);
      const dm = compareKept(`g${x}`, `m${k}${x}`);
      if (dm && dm.apart > 0) mustFail[k]++;
    }
  }
}
info.mustFail = mustFail;
// (noGrow and noEdge are recorded, not asserted: the bands of the edge passes, drawn over the fill's grown fringe and the
// sector edge's partial members, keep the frames these change the same; test/t_st_skip.js holds those two terms' must-fails)
ok(`must-fail: with noReach some frame differs from the walk's`, mustFail.noReach > 0, mustFail);
// The kept walk's reach (#3750), on ∛z then sin (SCENES[0]) held at x 1.5, dpr 2, where the disc's band keeps its walk for the
// outline's stroke (reach 7 px) with the exclusion engaged:
// - uniforms (GLR.stSkipProbe): each kept walk's program holds uStT.x half the band's reach, as uHeld keeps it; with draws
//   of two other programs between each kept walk and the stroke drawn from it (the first glide's inverse draw and colour
//   plot, x 0.5, replayed; GL's current program after each, both other than the kept walk's and each other), the stroke's
//   draw uploads no uStT: its program holds that x as the walk set it (no pass of the stroke reads x: the row is the
//   upload saved); and wherever a draw's program has uStT, uHeld keeps what it holds;
// - the fallback (GLR.setBandWalkTarget(false): the band that would keep its walk walks its own line and casing at uEdgeOnly
//   1, and the stroke walks its own): its frame with each pass at its own band's T, at stSpec's (wide: uStT.y), and walked
//   whole (off) byte-identical, the exclusion engaged on that band and no walk kept or drawn from; and with the reach's band
//   term left out (noReach) the frame differs from the walk's, so these rows can fail.
// (One walk's frame with the exclusion on and off: the rows above, at x 1.5.)
const KX = 1.5, f32 = (v) => Math.fround(v);
{
  const [kname, ksteps, kshape] = SCENES[0], at = `${kname}, x ${KX}, dpr 2`;
  await open(ksteps, kshape, 'sxk');
  // (the first glide's first inverse draw that reaches its program and colour plot, kept in the page as drawn)
  need(await ev('(__cmwSteps({ x: 0.5001 }), 1)'), 'the first glide');
  await settled({ max: 180000, until: '!__cmwSteps().gating && Math.abs(__cmwSvX() - 0.5001) < 1e-6' });
  need(await ev(`(() => { window.__kxF = GLR.drawInverse; window.__kxC = GLR.drawColorPlot; window.__kxA = null; window.__kxP = null;
    GLR.drawInverse = function (a) { const r = __kxF.apply(this, arguments); if (!__kxA && a && !a.dist && r === 'drawn') __kxA = a; return r; };
    GLR.drawColorPlot = function () { if (!__kxP) __kxP = [...arguments]; return __kxC.apply(this, arguments); }; return 1; })()`), 'the draws kept');
  need(await ev('(__cmwSteps({ x: 0.5 }), 1)'), 'the first glide');
  await settled({ max: 180000, until: '!__cmwSteps().gating && Math.abs(__cmwSvX() - 0.5) < 1e-6' });
  const kept1 = await ev('(GLR.drawInverse = __kxF, GLR.drawColorPlot = __kxC, !!__kxA && !!__kxP)');
  // (each kept walk followed by the two draws replayed; __kxR: whether the programs current after the kept walk and after each
  // replayed draw are three)
  need(await ev(`(() => { window.__kxR = [];
    GLR.drawInverse = function (a) {
      const r = __kxF.apply(this, arguments);
      if (a && a.dist && a.dist.keep) {
        const g = GLR.gl, cur = () => g.getParameter(g.CURRENT_PROGRAM), p0 = cur();
        __kxF.call(this, __kxA); const p1 = cur(); __kxC.apply(GLR, __kxP); const p2 = cur();
        __kxR.push(!!p0 && !!p1 && !!p2 && p1 !== p0 && p2 !== p0 && p2 !== p1);
      }
      return r;
    }; return 1; })()`), 'the replay');
  need(await ev(`(__cmwSteps({ x: ${KX + 1e-4} }), 1)`), 'the second glide');
  await settled({ max: 180000, until: `!__cmwSteps().gating && Math.abs(__cmwSvX() - ${KX + 1e-4}) < 1e-6` });
  need(await ev('(GLR.stSkipProbe(true), __kxR = [], 1)'), 'the probe');
  need(await ev(`(__cmwSteps({ x: ${KX} }), 1)`), 'the place');
  const held = await settled({ max: 180000, until: `!__cmwSteps().gating && Math.abs(__cmwSvX() - ${KX}) < 1e-6` });
  const pr = info.keptProbe = await ev('GLR.stSkipProbe()'), three = info.keptBetween = await ev('__kxR.slice()');
  need(await ev('(GLR.drawInverse = __kxF, GLR.stSkipProbe(false), 1)'), 'the probe off');
  const keeps = pr.map((p, i) => [p, i]).filter(([p]) => p.walk === 'keep');
  const strokes = keeps.map(([k, i]) => {
    const j = pr.findIndex((p, n) => n > i && p.prog === k.prog && p.walk === 'use');
    return { keep: k, use: j < 0 ? null : pr[j], other: pr.slice(i + 1, j < 0 ? i + 1 : j).some((p) => p.prog !== k.prog) };
  });
  ok(`${at}: held and drawn; the first glide's inverse draw and colour plot kept; a band keeps its walk with the exclusion engaged`,
    held.ok && kept1 && keeps.length > 0 && keeps.every(([p]) => p.sp), { kept1, keeps: keeps.length });
  ok(`${at}: each kept walk's program holds uStT.x half the band's reach (> 0), as uHeld keeps it`,
    keeps.every(([p]) => p.reach > 0 && p.x === f32(p.reach / 2) && f32(p.held) === p.x), keeps.map(([p]) => p));
  ok(`${at}: uStT is not uploaded again for the stroke: with draws of two other programs between each kept walk and its stroke, the stroke's draw leaves its program's x as the walk set it, in GL and uHeld (no pass of the stroke reads it)`,
    strokes.length > 0 && three.length === keeps.length && three.every(Boolean) && strokes.every((s) => s.use && s.other && s.use.x === s.keep.x && f32(s.use.held) === s.use.x), { strokes, three });
  ok(`${at}: wherever a draw's program has uStT, uHeld keeps what it holds`,
    pr.every((p) => p.x === null || p.held === null || f32(p.held) === p.x), pr.filter((p) => p.x !== null && p.held !== null && f32(p.held) !== p.x));
  // (the fallback: no target for the kept walk)
  need(await ev('(GLR.setBandWalkTarget(false), 1)'), 'the target refused');
  const w0 = await ev('GLR.bandWalks');
  need(await ev('(GLR.stSkipProbe(true), 1)'), 'the probe');
  const own = await frame(KX, {}, 'kown');
  const fb = info.fallbackProbe = await ev('GLR.stSkipProbe()');
  need(await ev('(GLR.stSkipProbe(false), 1)'), 'the probe off');
  const wide = await frame(KX, { wide: true }, 'kwide'), all = await frame(KX, { off: true }, 'kall');
  const w1 = await ev('GLR.bandWalks'), fk = fb.filter((p) => p.walk === 'keep');
  ok(`${at}, the fallback: the three frames held and read; the band that would keep its walk drawn with the exclusion engaged; no walk kept or drawn from`,
    own.ok && wide.ok && all.ok && fk.length > 0 && fk.every((p) => p.sp) && !fb.some((p) => p.walk === 'use') && w1.kept === w0.kept && w1.used === w0.used && own.on > 0 && wide.on > 0 && all.on === 0,
    { own, wide, all, fk, w0, w1 });
  const dw = info.fallbackWide = compareKept('kown', 'kwide'), da = info.fallbackOff = compareKept('kown', 'kall');
  ok(`${at}, the fallback: byte-identical with each pass at its own band's T and at stSpec's`, !!dw && dw.shown && dw.apart === 0, dw);
  ok(`${at}, the fallback: byte-identical with each pass at its own band's T and walked whole`, !!da && da.shown && da.apart === 0, da);
  await frame(KX, { noReach: true }, 'knr');
  const dn = info.fallbackNoReach = compareKept('kall', 'knr');
  ok(`${at}, the fallback: must-fail: with noReach the frame differs from the walk's`, !!dn && dn.apart > 0, dn);
  need(await ev('(GLR.setBandWalkTarget(true), GLR.stSkipTest({}), 1)'), 'the target back');
}
// A wide reach (#3750): the same frame with the stroke's casing and the kept walk's reach WIDE_R CSS px (set on
// drawInverse's arguments in the page; the kept walk's own line and casing as drawn, far narrower), and the coarse draw
// off (its mask is as wide as the band's reach as the app sets it): the kept walk must reach members out to WIDE_R / 2,
// which its own band does not, and the stroke draws them. The frame with the exclusion on, off, and at stSpec's T in
// every edge pass (wide) byte-identical. No row here runs a mutant: with the kept walk's T not reading uStT.x (ixStSkip
// edited by hand, not in this suite) these frames differ.
const WIDE_R = 10;
{
  const at = `${SCENES[0][0]}, x ${KX}, dpr 2, a reach of ${WIDE_R} px`;
  need(await ev(`(() => { const f = window.__kwF = GLR.drawInverse, R = ${WIDE_R} * devicePixelRatio;
    window.__kwN = { keep: 0, use: 0 };
    GLR.drawInverse = function (a) {
      if (a && a.edge && a.dist && a.dist.keep) { __kwN.keep++; a = Object.assign({}, a, { edge: Object.assign({}, a.edge, { reach: R }) }); }
      else if (a && a.edge && a.dist && a.dist.use && a.edge.casing) { __kwN.use++; a = Object.assign({}, a, { edge: Object.assign({}, a.edge, { casing: Object.assign({}, a.edge.casing, { width: R }) }) }); }
      return f.call(this, a);
    };
    __cmwSteps({ coarse: false }); return 1; })()`), 'the wide reach');
  const on = await frame(KX, {}, 'kw1'), off = await frame(KX, { off: true }, 'kw0'), wd = await frame(KX, { wide: true }, 'kw2');
  const n = info.wideDraws = await ev('__kwN');
  need(await ev('(GLR.drawInverse = __kwF, __cmwSteps({ coarse: true }), GLR.stSkipTest({}), 1)'), 'the reach back');
  const d0 = info.wideOff = compareKept('kw1', 'kw0'), d2 = info.wideWide = compareKept('kw1', 'kw2');
  ok(`${at}: the frames held and read; the walk kept and drawn from, with the exclusion engaged`, on.ok && off.ok && wd.ok && on.on > 0 && off.on === 0 && n.keep > 0 && n.use > 0, { on, off, wd, n });
  ok(`${at}: byte-identical with the exclusion on and off`, !!d0 && d0.shown && d0.apart === 0, d0);
  ok(`${at}: byte-identical with the exclusion on and at stSpec's T in every edge pass`, !!d2 && d2.shown && d2.apart === 0, d2);
}
await ev('(GLR.stSkipTest({}), 1)');
// (pinned: a row is judged under LOAD_MAX at both ends on llvmpipe, and makes no check over it)
ok('the ratio rows\' guard: judged on llvmpipe under the load limit, no check over it at either end', judged('llvmpipe', 0, 0) && judged('', 0, 0)
  && !judged('llvmpipe', LOAD_MAX + 1, 0) && !judged('llvmpipe', 0, LOAD_MAX + 1) && !judged('ANGLE (Apple M1)', 0, 0), LOAD_MAX);
return { pass: fails.length === 0, fails, noCheck, info };
