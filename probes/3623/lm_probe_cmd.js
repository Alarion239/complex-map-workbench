// The half-resolution pipelines of the steps view's inverse programs (GLR.warmInverse(true): the half target's, which the
// coarse draws of a glide's region bands draw into, 19-steps-coarse.js) are asked for only by the draws that use them (a
// layer job's bands, GLR.wantHalfSince, or a refused coarse draw), and built at rest: svReady waits for them (svInvCount's
// half), the idle queue builds them once no job's program still links (svHalfJob), and the app's warm-up (scheduleWarm)
// never builds them while a steps glide moves (#3588: with a cold shader cache that build is a 5 s task, and it landed in the
// glide's first frame). The real clock; from the page's start, each GLR.warmInverse call recorded with the glide's state and
// svReady's inverse part, and each frame's count of programs waiting for their half pipelines.
// - z³ on a disc about 0 and a small disc about 1.4 (steps_opacity_cmd.js's scene: its glides draw no band), the colour
//   plane first, plane w₁ pressed at once, before the page is ready (control: ready is false at the press; the press waits
//   behind the Play gate): the glide arrives on w₁; no half pipeline is asked for from the page's start to the rest on w₁;
//   no main-thread task over LONG_MS starts while the glide moves towards w₁ (PerformanceObserver's long tasks, each by its
//   startTime, from the glide's first animation frame to its first frame on w₁; this is the row a cold shader cache tests:
//   MESA_SHADER_CACHE_DIR of an empty directory on Mesa, where the base's half build was a 4.9-5.2 s task there); the time
//   from the press to the glide's first frame and the longest task starting in it are in info, not a row (#3623);
// - z², then + 1, a disc on plane z and a disc on plane w₁ (its region pulled back in the glide from w₁ to z, a band with
//   coarse draws), at rest on w₁:
//   - ready (__cmwSteps().ready, read as the hook reads it): every program's half pipelines dropped and asked for again
//     (GLR.coarseCold, GLR.wantHalf): control, GLR.inverseHalfCold counts them; ready is false, the inverse part's half unit
//     the one not done; then ready again, built by a warm-up at rest; in no frame at rest is ready true while one of them is
//     not built (each frame's ready and GLR.inverseHalfCold read together);
//   - the glide from w₁ to z started before they are built (dropped at rest, GLR.coarseCold, which asks for none, with the
//     steps view's idle queue empty: a queued layer job's band would ask for them, and the queue build them, at rest): control,
//     its refused coarse draws asked for them while it moved (each refusal asks for the warm-up, scheduleWarm); no
//     GLR.warmInverse call while it moves; it makes no coarse draw (GLR.inverseCoarseDraws: its band drawn whole in its
//     place); once it has landed, a warm-up at rest builds them, and the same glide again (from w₁, back there first) makes
//     coarse draws;
//   - then the scope of all glides, the half pipelines dropped and asked for again, and w₁ pressed at once: control, the
//     press waits behind the gate with a half pipeline asked for and the scope's programs (jobs the gate puts off) not
//     linked; the press arrives on w₁, ready true and the half pipelines built (the half job waits only for the links the
//     gate counts, svInvLinking);
// - in both scenes, no GLR.warmInverse(true) call while a job's program still links (svReady's inverse part, its half unit
//   aside, not done).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const READY_MS = 90000;     // the longest the page takes to be ready (a cold shader cache on lavapipe: about 25 s)
// the longest main-thread task a glide may hold: a backstop above the cold stall of #3623 in the glide's first moving frames
// (1.2-2.2 s on lavapipe with a cold driver cache) and below the half build this suite is about (4.9-7.2 s there); back to
// 1000 once #3623 is accepted. The row that does not depend on the machine's speed is the staged band's: no GLR.warmInverse
// call while its glide moves (each call recorded with whether it built a half pipeline, GLR.inverseHalfCold before and after)
const LONG_MS = 3000;
await view(1200, 800, false, false);
const rested = (i) => `__cmwSteps().stage === ${i} && __cmwSteps().ready.ready && !__cmwSteps().moving && __cmwSvFixed()`;
// the page of saved state st in the steps view, with the recorder installed as soon as the app is up: each GLR.warmInverse
// call with the glide's state and svReady's inverse part (linking: a job's program still links); the most programs waiting
// for their half pipelines in a frame (asked) and in a moving one (askedMoving); the frames at rest whose ready was true
// while one waited (readyCold); the long tasks, each with its start (PerformanceObserver's startTime); each press's glide
// (__hw.press(i), before the press): the press's time, the first animation frame of the glide towards i (anim) and the first
// frame on i (arrive), performance.now() read in the frame; __hw.span(g) reads its long tasks: the longest starting from the
// press to the glide's first frame (pre) and those starting in the glide (in, from its first frame to its arrival)
const openScene = async (tag, st) => {
  const ns = 'svhw' + tag + Date.now();
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!window.GLR && typeof GLR.inverseHalfCold === 'function'` });
  await ev(`(() => {
    const R = window.__hw = { warm: [], asked: 0, askedMoving: 0, readyCold: [], long: [], to: null, g: null, glides: [] };
    R.press = (i) => { R.to = i; R.g = { to: i, press: performance.now(), anim: null, arrive: null, ticks: [], scopePress: __cmwSteps().scope, scopeAnim: null }; R.glides.push(R.g); };
    R.span = (g) => {
      const at = (a, b) => R.long.filter((l) => a != null && l.start >= a && (b == null || l.start < b));
      const pre = at(g.press, g.anim);
      return { press: Math.round(g.press), anim: g.anim == null ? null : Math.round(g.anim), arrive: g.arrive == null ? null : Math.round(g.arrive),
        pre: pre.length ? Math.max(...pre.map((l) => l.ms)) : 0, in: at(g.anim, g.arrive), lastMove: g.lastMove == null ? null : Math.round(g.lastMove), ticks: g.ticks.slice(), scopePress: g.scopePress, scopeAnim: g.scopeAnim, long: R.long.slice() };
    };
    const f = GLR.warmInverse;
    GLR.warmInverse = function (half) {
      const s = __cmwSteps(), inv = s.ready.parts.inverse || null;
      const w = { half: !!half, anim: !!s.anim, x: +(+s.x).toFixed(3), linking: !!inv && inv.done + (inv.half || 0) < inv.total }, n0 = GLR.inverseHalfCold();
      R.warm.push(w);
      const r = f.apply(this, arguments);
      w.built = GLR.inverseHalfCold() < n0;
      return r;
    };
    const tick = () => {
      const s = __cmwSteps(), n = GLR.inverseHalfCold(), g = R.g, now = performance.now();
      if (g && g.anim == null && s.anim && s.stage !== g.to) { g.anim = now; g.scopeAnim = s.scope; }
      if (g && g.anim != null && g.arrive == null && s.stage !== g.to) { g.lastMove = now; g.ticks.push(Math.round(now)); }
      if (g && g.anim != null && g.arrive == null && s.stage === g.to) g.arrive = now;
      R.asked = Math.max(R.asked, n);
      if (s.anim) R.askedMoving = Math.max(R.askedMoving, n);
      else if (!s.moving && n > 0 && s.ready.ready && R.readyCold.length < 20) R.readyCold.push({ n, stage: s.stage, x: +(+s.x).toFixed(3) });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) R.long.push({ start: Math.round(e.startTime), ms: Math.round(e.duration) }); }).observe({ type: 'longtask' }); } catch (e) { R.noLong = String(e); }
    return 1;
  })()`);
};
const linkingRow = async (tag) => {
  const w = info[tag + ' warm'] = await ev('__hw.warm.filter((w) => w.half)');
  ok(`${tag}: no GLR.warmInverse(true) call while a job's program still links`, w.every((x) => !x.linking), w);
};

// ---- steps_opacity's scene, w₁ pressed before the page is ready ----
await openScene('op', { v3: true, v4: true, v5: true, v6: true,
  shapes: [{ id: 's2', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true }, { id: 's3', kind: 'disc', c: [1.4, 0], r: 0.3, ci: 1, visible: true }],
  steps: [{ type: 'pown', params: { n: 3 }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 80 } });
await settled({ max: 30000, until: `!!document.querySelector('#svStrip .sv-wholemap')` });
await ev(`document.querySelector('.sv-cp').click(); 1`);
await settled({});
const press = info.press = await ev(`(() => { const r = __cmwSteps().ready; __hw.press(1); document.querySelector('#svStrip .sv-plane[data-i="1"]').click(); return { ready: r.ready, gating: __cmwSteps().gating }; })()`);
ok('control: w₁ is pressed before the page is ready (behind the Play gate)', press.ready === false && press.gating === true, press);
await settled({ max: READY_MS, until: rested(1) });
const op = info.op = await ev(`({ scope: __cmwSteps().scope, surf: __cmwSteps().surf, stage: __cmwSteps().stage, asked: __hw.asked, span: __hw.span(__hw.glides[0]), noLong: __hw.noLong || null })`);
// (info, not a row: the longest task from the press to the glide's first frame, its bound #3623's)
info['opacity press to glide'] = { ms: op.span.anim == null ? null : op.span.anim - op.span.press, longest: op.span.pre };
ok('the press made before ready arrives on w₁', op.stage === 1, op.stage);
ok('no half pipeline is asked for (its glides draw no band)', op.asked === 0, op.asked);
ok(`no main-thread task over ${LONG_MS} ms starts while the glide moves`, !op.noLong && op.span.anim != null && op.span.in.every((l) => l.ms <= LONG_MS), op.span);
await linkingRow('opacity');

return { pass: fails.length === 0, fails, info };
