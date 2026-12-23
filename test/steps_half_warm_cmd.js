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
//   startTime and duration: each that holds one of the glide's frames before w₁ or starts from its first to its last; the
//   arrival frame's own is not one of them; this is the row a cold shader cache tests:
//   MESA_SHADER_CACHE_DIR of an empty directory on Mesa, where the base's half build was a 4.9-5.2 s task there); the time
//   from the press to the glide's first frame and the longest task starting in it, and the arrival's tasks, are in info, not
//   rows (#3623);
// - z², then + 1, a disc on plane z and a disc on plane w₁ (its region pulled back in the glide from w₁ to z, a band with
//   coarse draws), at rest on w₁:
//   - ready (__cmwSteps().ready, read as the hook reads it): every program's half pipelines dropped and asked for again
//     (GLR.coarseCold, GLR.wantHalf): control, GLR.inverseHalfCold counts them; ready is false, the inverse part's half unit
//     the one not done; then ready again, built by a warm-up at rest; in no frame at rest is ready true while one of them is
//     not built (each frame's ready and GLR.inverseHalfCold read together);
//   - while the half job that builds them waits for the GPU (GLR.gpuDone, held), the queue is made again (svPrestartInv,
//     the next svInvGen): control, it waited and the queue was made again; the earlier queue's half step goes no further,
//     so at most one of the queue's steps (svInvWarmNext's idle callbacks) waits at a time;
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
// - in both scenes, no GLR.warmInverse(true) call while a job's program still links (svReady's inverse part, its half
//   and layer units aside, not done).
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
// (__hw.press(i), before the press): the press's time, the first animation frame of the glide towards i (anim), its last
// frame before i (last) and the first frame on i (arrive), performance.now() read in the frame; __hw.span(g) reads its long
// tasks: the longest starting from the press to the glide's first frame (pre), those of the glide (in: each that holds one
// of its frames before i, the moving ticks, or starts from its first to its last) and those of its arrival (arrival, the
// others starting from its last frame to 500 ms after its first frame on i)
const openScene = async (tag, st) => {
  const ns = 'svhw' + tag + Date.now();
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!window.GLR && typeof GLR.inverseHalfCold === 'function'` });
  await ev(`(() => {
    const R = window.__hw = { warm: [], asked: 0, askedMoving: 0, readyCold: [], long: [], to: null, g: null, glides: [] };
    R.press = (i) => { R.to = i; R.g = { to: i, press: performance.now(), anim: null, last: null, arrive: null, ticks: [] }; R.glides.push(R.g); };
    const rl = (l) => ({ start: Math.round(l.start), ms: Math.round(l.ms) });
    R.span = (g) => {
      const at = (a, b) => R.long.filter((l) => a != null && l.start >= a && (b == null || l.start < b)).map(rl);
      // (in the glide: a task that holds one of its moving frames, or starts from its first to its last one)
      const moving = (l) => g.ticks.some((tk) => l.start <= tk && tk <= l.start + l.ms) || (g.anim != null && g.last != null && l.start >= g.anim && l.start <= g.last);
      const pre = at(g.press, g.anim), r = (v) => (v == null ? null : Math.round(v));
      return { press: r(g.press), anim: r(g.anim), last: r(g.last), arrive: r(g.arrive), pre: pre.length ? Math.max(...pre.map((l) => l.ms)) : 0,
        in: R.long.filter(moving).map(rl), arrival: g.last == null || g.arrive == null ? [] : R.long.filter((l) => l.start >= g.last && l.start < g.arrive + 500 && !moving(l)).map(rl) };
    };
    const f = GLR.warmInverse;
    GLR.warmInverse = function (half) {
      const s = __cmwSteps(), inv = s.ready.parts.inverse || null;
      const linking = !!inv && inv.done + (inv.half || 0) + (inv.layer || 0) < inv.total;
      const w = { half: !!half, anim: !!s.anim, x: +(+s.x).toFixed(3), linking }, n0 = GLR.inverseHalfCold();
      R.warm.push(w);
      const r = f.apply(this, arguments);
      w.built = GLR.inverseHalfCold() < n0;
      return r;
    };
    const tick = () => {
      const s = __cmwSteps(), n = GLR.inverseHalfCold(), g = R.g, now = performance.now();
      if (g && g.anim == null && s.anim && s.stage !== g.to) g.anim = now;
      if (g && g.anim != null && g.arrive == null) { if (s.stage === g.to) g.arrive = now; else { g.last = now; g.ticks.push(now); } }
      R.asked = Math.max(R.asked, n);
      if (s.anim) R.askedMoving = Math.max(R.askedMoving, n);
      else if (!s.moving && n > 0 && s.ready.ready && R.readyCold.length < 20) R.readyCold.push({ n, stage: s.stage, x: +(+s.x).toFixed(3) });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) R.long.push({ start: e.startTime, ms: e.duration }); }).observe({ type: 'longtask' }); } catch (e) { R.noLong = String(e); }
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
const op = info.op = await ev(`({ stage: __cmwSteps().stage, asked: __hw.asked, span: __hw.span(__hw.glides[0]), noLong: __hw.noLong || null })`);
// (info, not rows: the longest task from the press to the glide's first frame, and the arrival's tasks; their bounds are #3623's)
info['opacity press to glide'] = { ms: op.span.anim == null ? null : op.span.anim - op.span.press, longest: op.span.pre };
info['opacity arrival'] = op.span.arrival;
ok('the press made before ready arrives on w₁', op.stage === 1, op.stage);
ok('no half pipeline is asked for (its glides draw no band)', op.asked === 0, op.asked);
ok(`no main-thread task over ${LONG_MS} ms starts while the glide moves`, !op.noLong && op.span.last != null && op.span.in.every((l) => l.ms <= LONG_MS), op.span);
await linkingRow('opacity');

// ---- the staged band ----
await openScene('band', { v3: true, v4: true, v5: true, v6: true,
  shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.5 }, { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.6, stage: 1 }],
  steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '1' }, on: true }], sheets: false });
await settled({ max: READY_MS, until: rested(0) });
await ev(`__hw.press(1); __cmwSteps({ go: 1 }); 1`);
await settled({ max: READY_MS, until: rested(1) });
// (the queue's steps waiting at once, each an idle callback of svInvWarmNext's, told by its test hook's line; the half
// pipelines built by the queue's half job alone until then, a GLR.warmInverse(true) call outside its steps (the app's
// warm-up, scheduleWarm) building none; and the GPU fence that job waits for after its build, GLR.gpuDone, held once until
// the test lets it go)
await ev(`(() => {
  const H = window.__hq = { pend: 0, max: 0, held: 0, armed: true, inStep: false, stepHalf: false, release: null };
  const ric = window.requestIdleCallback;
  window.requestIdleCallback = function (f, o) {
    if (!String(f).includes('svInvStepGens')) return ric.call(this, f, o);
    H.pend++; H.max = Math.max(H.max, H.pend);
    return ric.call(this, function () { H.pend--; H.inStep = true; H.stepHalf = false; try { return f.apply(this, arguments); } finally { H.inStep = false; } }, o);
  };
  const w = GLR.warmInverse;
  GLR.warmInverse = function (half) { if (half && H.armed && !H.inStep) return 0; if (half && H.inStep) H.stepHalf = true; return w.apply(this, arguments); };
  const gd = GLR.gpuDone;
  GLR.gpuDone = function () {
    const p = gd.apply(this, arguments);
    if (!H.armed || !H.inStep || !H.stepHalf) return p;
    H.armed = false; H.held++; H.max = H.pend;
    return new Promise((res) => { H.release = () => p.then(res); });
  };
  return 1;
})()`);
// ready waits for the half pipelines
const asked = info.asked = await ev(`(() => { GLR.coarseCold(); GLR.wantHalf(); const r = __cmwSteps().ready; return { n: GLR.inverseHalfCold(), ready: r.ready, inv: r.parts.inverse || null }; })()`);
ok('control: at rest, the half pipelines asked for again are counted (GLR.inverseHalfCold)', asked.n > 0, asked);
ok('ready is false while they are not built', asked.ready === false, asked);
ok("the inverse part's half unit is the one not done", !!asked.inv && asked.inv.half === 1 && asked.inv.done < asked.inv.total, asked.inv);
// the half job's step of a queue made again while it waits for the GPU: that step's chain ends there (svInvGen), the new
// queue's own goes on alone. (At the first ready the queue is empty, as ready waits for its layer jobs: svReady's next
// question that is no peek, here the Play gate's, __cmwGateNeeded, queues the half job)
await ev('(__cmwGateNeeded(), 1)');
await settled({ max: READY_MS, only: true, until: '__hq.held > 0' });
const requeued = info.requeued = await ev(`(() => { const g0 = __cmwSteps().invGens.gen; __cmwSteps({ prestartInv: 1 }); __hq.release(); return { held: __hq.held, gen0: g0, gen: __cmwSteps().invGens.gen, maxBefore: __hq.max }; })()`);
ok('control: the half job waited for the GPU, and the queue was made again meanwhile', requeued.held === 1 && requeued.gen === requeued.gen0 + 1, requeued);
await settled({ max: READY_MS, until: `${rested(1)} && __cmwSteps().invWarm` });
const oneQueue = info.oneQueue = await ev('({ max: __hq.max, pend: __hq.pend })');
ok("the half step of the earlier queue goes no further: one of the queue's steps waits at a time", oneQueue.max <= 1, oneQueue);
await settled({ max: READY_MS, until: rested(1) });
const built = info.built = await ev(`({ warm: __hw.warm.slice() })`);
ok('ready again, built by a warm-up at rest', built.warm.some((w) => w.half && !w.anim), built);
// a glide that starts before they are built
const glide = async (i, pre = '') => {
  await ev(`(() => { ${pre} Object.assign(__hw, { askedMoving: 0, mark: __hw.warm.length }); __hw.press(${i}); window.__cd0 = GLR.inverseCoarseDraws; __cmwSteps({ go: ${i} }); return 1; })()`);
  await settled({ max: 60000, until: `__cmwSteps().stage === ${i} && !__cmwSteps().moving && __cmwSvFixed()` });
  return ev(`(() => { const s = __hw.span(__hw.g); return { warm: __hw.warm.slice(__hw.mark), asked: __hw.askedMoving, coarse: GLR.inverseCoarseDraws - __cd0,
    pressToGlide: s.anim == null ? null : { ms: s.anim - s.press, longest: s.pre } }; })()`);
};
// (from an empty idle queue: a job still queued at rest, a layer job's band asking for them, would build them at rest before
// the glide's first moving frame; ready does not wait for the layer jobs, __cmwSteps().invWarm does. Dropped in the press's
// own task, so that nothing runs between the two)
await settled({ max: READY_MS, until: `${rested(1)} && __cmwSteps().invWarm` });
const g1 = info.g1 = await glide(0, 'GLR.coarseCold();');
ok('control: the glide asked for half pipelines while it moved', g1.asked > 0, g1);
ok('no GLR.warmInverse call while the glide moves', g1.warm.every((w) => !w.anim), g1.warm);
ok('it makes no coarse draw (its band drawn whole in its place)', g1.coarse === 0, g1.coarse);
await settled({ max: READY_MS, until: `GLR.inverseHalfCold() === 0 && ${rested(0)}` });
const after = info.after = await ev(`({ n: GLR.inverseHalfCold(), warm: __hw.warm.slice(__hw.mark) })`);
ok('once it has landed, a warm-up at rest builds them', after.n === 0 && after.warm.some((w) => w.half && !w.anim), after);
await glide(1);
const g2 = info.g2 = await glide(0);
ok('the same glide again makes coarse draws', g2.coarse > 0, g2.coarse);
const readyCold = info.readyCold = await ev('__hw.readyCold.slice()');
ok('in no frame at rest is ready true while a half pipeline asked for is not built', readyCold.length === 0, readyCold);
await linkingRow('band');
// a press behind the gate while the half pipelines wait and a put-off job's program links: the scope's
await settled({ max: READY_MS, until: rested(0) });
const gated = info.gated = await ev(`(() => { __cmwSteps({ scope: 'all' }); GLR.coarseCold(); GLR.wantHalf(); __hw.press(1); const r = __cmwSteps().ready; document.querySelector('#svStrip .sv-plane[data-i="1"]').click(); return { ready: r.ready, inv: r.parts.inverse || null, gating: __cmwSteps().gating, n: GLR.inverseHalfCold() }; })()`);
ok("control: w₁ pressed behind the gate, a half pipeline asked for and the scope's programs not linked", gated.gating === true && gated.n > 0 && !!gated.inv && gated.inv.done + gated.inv.half < gated.inv.total, gated);
await settled({ max: READY_MS, until: rested(1) });
const opened = info.opened = await ev(`({ stage: __cmwSteps().stage, ready: __cmwSteps().ready.ready, gating: __cmwSteps().gating, n: GLR.inverseHalfCold() })`);
ok('the press arrives on w₁, ready true with the half pipelines built', opened.stage === 1 && opened.ready && !opened.gating && opened.n === 0, opened);
return { pass: fails.length === 0, fails, info };
