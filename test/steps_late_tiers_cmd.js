// The idle work's late tiers wait for the idle window after the first ready (#4042): the jobs of the scope not shown
// (svOtherScopeJobs), the full twins (svFullWarm) and the lazy variants (svWarmLazy) start no link until SV_WARM_IDLE_MS
// (2 s, read from the page: __cmwSteps().idleMs) after the later of the page's first ready and the last input, so a press just after ready finds none of their
// links ahead of it. Each link of the page (?glprof: GLR.profile()'s link starts, the page's clock) is told by what the
// page was doing when it started, read every animation frame: an inverse program started while a job of the scope not
// shown was at the queue's front (__cmwSteps().invJobs), or a full twin started (GLR.leanStats().starts). Lazy variants link only with
// KHR_parallel_shader_compile, which lavapipe has not: info.parallelCompile says whether this run could see them.
// The default page, cold, in the steps view (Inside regions, on the colour plane):
// - with no input: no late tier's link starts in [ready, ready + SV_WARM_IDLE_MS] (ready: the page's own first ready,
//   __cmwSteps().firstReady, else the first frame that read it), and the late tiers do start, once the queue is done;
// - a pointermove at ready + INPUT_MS puts them off: none starts before that input + SV_WARM_IDLE_MS;
// - Play pressed by the hook at ready + PLAY_MS (inside the window) runs to the last plane, and no link at all starts in
//   a frame where the Play, its glide or its gate is on;
// - the scope switched to Everywhere at ready + SWITCH_MS (its programs not linked yet), then Play pressed: the gate's
//   ring shows, and every glide frame is drawn by the inverse pass with no stand-in (the frame not compiling); the
//   press to the first motion is info.
// z^2 on plane w1 (past the colour plane, drawn by the inverse pass with programs of its own per scope), the page opened
// there (sv.at) and the scope switched in the first frame at rest after its first ready, inside the window (control: the
// scope not shown's jobs still queued, the late tiers held from the hooks' start until the switch), both ways, and once
// more with the inverse programs held linking across the switch
// (GLR.holdInverse, let go HOLD_MS after the first stand-in frame), so a stand-in is judged where links are synchronous: no frame after the switch is blank;
// the note is on a frame only if it is a stand-in, and on every stand-in frame once it has stood in NOTE_MS (the app's
// "Compiling…" note comes at 300 ms); the first frame, if no stand-in, is drawn by the inverse pass (without
// KHR_parallel_shader_compile the frame links its programs itself); the view settles drawn by the inverse pass with no
// note. The first frame's wait after the switch (the synchronous link's stall) is info, with the renderer and
// whether the page has parallel compile.
// Cayley then Γ on w1, Inside regions: with only the scope not shown's jobs queued, which wait for ready, a change that
// makes the inverse part count programs no job asks for (the seed check turned off) queues the warm-up again, so ready
// comes back and the queue ends. The late tiers are held (__cmwSteps({ lateHold })) from the hooks' start until that
// change, so the queue is found with only their jobs left however late the jobs ahead of them end: unheld, a loaded
// host that ends those jobs after the idle window has the scope not shown's jobs follow at once, and leaves that state
// for a few frames only.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { rendererSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'gpu_probe.js'));
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
const LOAD_MS = 60000, READY_MS = 180000, INPUT_MS = 1500, PLAY_MS = 500, SWITCH_MS = 200;
const up = 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && typeof GLR === "object" && GLR.ok && __cmwSteps().on';
// (in the page, every animation frame from its first: the first ready; each link with what started it ('scope', 'twin'
// or ''), and whether a Play, its glide or its gate was on then; each frame's place, glide path and stand-in; the gate's
// ring. o.input: a pointermove that many ms after ready; o.play: Play by the hook that many ms after ready; o.scope:
// that scope that many ms after ready (o.switchAt), then Play)
const WATCH = (o) => `(() => {
  const W = window.__lt = { ready: 0, links: [], frames: [], ring: false, input: 0, press: 0, switched: 0, pc: !!GLR.parallelCompile };
  let n = 0, starts = 0, front = null, armed = false;
  const lean = () => { try { return GLR.leanStats().starts.length; } catch (e) { return 0; } };
  const tick = () => {
    const now = performance.now(), q = __cmwSteps(), j = q.invJobs, f = j.length && j[0].scope ? 'scope' : '';
    if (!W.ready && q.ready.ready) W.ready = q.firstReady || now;
    const busy = !!q.play || !!q.anim || !!q.gating, s = lean(), p = GLR.profile();
    if (p.length > n) {
      const tier = s > starts ? 'twin' : (front === 'scope' || f === 'scope') ? 'scope' : '';
      for (const r of p.slice(n)) W.links.push({ t: Math.round(r.t0), name: r.name, fs: r.fs, inv: r.inv, tier: r.inv ? tier : '', busy });
      n = p.length;
    }
    starts = s; front = f;
    if (W.press) {
      const g = q.glide, st = __cmwPaneStatus('L'), fs = GLR.frameStatus();
      W.frames.push([Math.round(now), +__cmwSvX().toFixed(4), g ? g.path : null, !!(st && st.compiling) || !!fs.compiling, busy]);
      if (document.querySelector('.sv-play[data-wait]')) W.ring = true;
    }
    if (W.ready && !armed) {
      armed = true;
      const at = (ms, fn) => setTimeout(fn, Math.max(0, W.ready + ms - performance.now()));
      ${o.input != null ? `at(${o.input}, () => { W.input = performance.now(); window.dispatchEvent(new PointerEvent('pointermove', { clientX: 4, clientY: 4 })); });` : ''}
      ${o.play != null ? `at(${o.play}, () => { W.press = performance.now(); __cmwSteps({ play: 1 }); });` : ''}
      ${o.scope ? `at(${o.switchAt}, () => { W.switched = performance.now(); __cmwSteps({ scope: '${o.scope}' }); setTimeout(() => { W.press = performance.now(); __cmwSteps({ play: 1 }); }, 50); });` : ''}
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return 1;
})()`;
// the default page, cold, with the watcher from its first frame; until the queue's jobs and the full twins are done and
// nothing links (o.play, o.scope: and the Play has run to its end)
const openDefault = async (tag, o = {}) => {
  const ns = `${tag}${Date.now()}`;
  await load(ns, {});
  const base = await ev('location.origin');
  await nav(`${base}/test.html?ns=${ns}f&view=steps&glprof`);
  const u = await settled({ max: LOAD_MS, until: up });
  if (!u.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(u));
  const idle = await ev('__cmwSteps().idleMs');
  await ev(WATCH(o));
  const done = `window.__lt.ready > 0 && __cmwSteps().invWarm && GLR.pendingLinks === 0 && !__cmwSteps().moving && !__cmwSteps().play
    && (s => s.twins.handed >= s.twins.wanted)(GLR.leanStats())${o.play != null || o.scope ? ' && window.__lt.press > 0 && __cmwSvX() > 0.5' : ''}`;
  const r = await settled({ max: READY_MS, only: true, until: done });
  const W = await ev('window.__lt');
  const late = W.links.filter((l) => l.tier), rel = (t) => Math.round(t - W.ready);
  return { r, W, idle, late, first: late.length ? Math.min(...late.map((l) => l.t)) : null, rel,
    list: W.links.filter((l) => l.t >= W.ready).map((l) => `${l.name}${l.inv ? ' (inverse)' : ''} ${l.fs} B ${l.tier || '-'} +${rel(l.t)}${l.busy ? ' busy' : ''}`) };
};
await view(1440, 900, false);

// ---- the default page with no input
{
  const k = await openDefault('ltquiet');
  info.quiet = { settled: k.r, ready: Math.round(k.W.ready), links: k.list, parallelCompile: k.W.pc };
  ok('the default page with no input: ready, then the queue and the full twins done (control)', k.r.ok && k.W.ready > 0, info.quiet);
  ok('the default page with no input: the late tiers link (control: a job of the scope not shown or a full twin)', k.late.length > 0, info.quiet);
  ok(`the default page with no input: no late tier's link starts within ${k.idle} ms of the first ready`,
    k.late.every((l) => l.t < k.W.ready || l.t >= k.W.ready + k.idle), info.quiet);
}
// ---- an input inside the window puts the late tiers off
{
  const k = await openDefault('ltinput', { input: INPUT_MS });
  info.input = { settled: k.r, input: k.rel(k.W.input), links: k.list };
  ok(`an input at ready + ${INPUT_MS} ms: the late tiers link after it (control)`, k.r.ok && k.W.input > 0 && k.late.length > 0, info.input);
  ok(`an input at ready + ${INPUT_MS} ms puts the late tiers off: none links before ${k.idle} ms after it`,
    k.late.every((l) => l.t < k.W.ready || l.t >= k.W.input + k.idle), info.input);
}
// ---- a Play inside the window
{
  const k = await openDefault('ltplay', { play: PLAY_MS });
  const busy = k.W.links.filter((l) => l.busy && l.t >= k.W.press);
  info.play = { settled: k.r, press: k.rel(k.W.press), frames: k.W.frames.length, x: await ev('__cmwSvX()'), links: k.list };
  ok(`Play at ready + ${PLAY_MS} ms runs to the last plane (control)`, k.r.ok && k.W.press > 0 && info.play.x > 0.5, info.play);
  ok(`Play at ready + ${PLAY_MS} ms: no link starts while the Play, its glide or its gate is on`, busy.length === 0, Object.assign({ busy }, info.play));
}
// ---- the scope switched to Everywhere inside the window, then Play
{
  const k = await openDefault('ltswitch', { scope: 'all', switchAt: SWITCH_MS });
  const F = k.W.frames.filter((f) => f[4] && f[1] > 0), moved = F.find((f) => f[1] > 1e-3);
  info.switchPlay = { settled: k.r, switched: k.rel(k.W.switched), press: k.rel(k.W.press), ring: k.W.ring,
    toMotion: moved ? Math.round(moved[0] - k.W.press) : null, paths: [...new Set(F.map((f) => f[2]))], standIn: F.filter((f) => f[3]).length, frames: F.length, links: k.list };
  ok('Everywhere at ready + 200 ms, then Play: it runs to the last plane (control)', k.r.ok && !!moved, info.switchPlay);
  ok('Everywhere at ready + 200 ms, then Play: the gate\'s ring shows while its programs link', k.W.ring, info.switchPlay);
  ok('Everywhere at ready + 200 ms, then Play: every glide frame is drawn by the inverse pass, none by a stand-in',
    F.length > 0 && F.every((f) => f[2] === 'inverse' && !f[3]), info.switchPlay);
}
// ---- z^2 on plane w1, the scope switched inside the window, both ways; and forced: the inverse programs held linking
// across the switch (GLR.holdInverse) until HOLD_MS after the first stand-in frame (10 s at most), so the stand-in's frames are judged where links are synchronous
// (each frame after the switch: whether it is a stand-in (the pane compiling), whether it carries the note (the
// "Compiling…" corner note drawn on that frame, __cmwCompileBox, or any pane note), its share inked outside the notes'
// boxes, and the rest frame's path)
const HOLD_MS = 1500, NOTE_MS = 400;   // (NOTE_MS: the app draws "Compiling…" once a frame has stood in 300 ms, waitNotes; and a frame)
for (const [from, to, forced] of [['all', 'in', false], ['in', 'all', false], ['all', 'in', true]]) {
  const tag = `w1 ${from} -> ${to}${forced ? ', held' : ''}`;
  const ns = `ltw1${from}${forced ? 'h' : ''}${Date.now()}`;
  const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 },
    shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }], steps: [{ on: true, type: 'pown', params: { n: 2 } }],
    sv: { at: 1, T: 0, scope: from, surf: 'plane' } };
  await goOk(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps&glprof`);
  const u = await settled({ max: LOAD_MS, until: up });
  if (!u.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(u));
  // (the frames after the switch are watched for WATCH_MS, two idle windows (__cmwSteps().idleMs): the switch comes inside
  // the idle window after the first ready, so the late tiers' links, held until that window ends, can start no later than
  // one idle window into the watch, and a whole idle window of frames after that is the margin; held, the watch runs as
  // long from the release)
  const WATCH_MS = 2 * (await ev('__cmwSteps().idleMs'));
  // (the late tiers held from the hooks' start until the switch (__cmwSteps({ lateHold })), so the scope not shown's jobs
  // are still queued at the first ready, which waits for the layer jobs: unheld, they leave the queue once they are all it
  // holds, svScopeHeld, before that ready comes. heldAt: ms since the first ready at the hold, null before it)
  const heldAt = await ev(
    `(q => q.firstReady > 0 ? Math.round(performance.now() - q.firstReady) : null)(__cmwSteps({ lateHold: true }))`);
  await ev(`__cmwSet('paths', false), __cmwSteps({ bare: false }), 1`);
  // (the switch made in the first animation frame at rest on w1 after the page's first ready, the page opened there, sv.at: so the
  // window is not spent on a glide; scopeJobs: the scope not shown's jobs still queued at the switch, its programs not linked)
  await ev(`(() => { const W = window.__ltw = { t: 0, frames: [], released: 0, wait: null, scopeJobs: null };
    const go = () => { const q = __cmwSteps();
      if (!(q.firstReady > 0 && q.ready.ready && q.scope === '${from}' && __cmwSvX() === 1 && !q.moving)) { requestAnimationFrame(go); return; }
      W.t = performance.now(); W.wait = Math.round(W.t - q.firstReady); W.scopeJobs = q.invJobs.filter((j) => j.scope).length;
      __cmwSteps({ lateHold: false });
    const release = () => { if (!W.released) { W.released = performance.now(); GLR.holdInverse(false); } };
    ${forced ? `GLR.holdInverse(true); setTimeout(release, 10000);` : ''}
    __cmwSteps({ scope: '${to}' });
    let last = W.t;
    const inBox = (b, x, y) => !!b && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
    const tick = () => { const p = __cmwPaneStatus('L');
      if (p && p.t > last) {
        last = p.t;
        const c = document.getElementById('canvasL'), k = c.width / c.clientWidth, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        const cb = __cmwCompileBox(), nb = __cmwNoteBox(), cOn = !!cb && Math.abs(cb.t - p.t) < 1;
        let inked = 0, n = 0;
        for (let y = 0; y < c.height; y += 4) for (let x = 0; x < c.width; x += 4) {
          if ((cOn && inBox(cb, x / k, y / k)) || inBox(nb, x / k, y / k)) continue;
          const i = 4 * (y * c.width + x); n++;
          if (d[i + 3] > 0 && Math.min(d[i], d[i + 1], d[i + 2]) < 200) inked++;
        }
        const rr = __cmwSteps().rest;
        ${forced ? `if (p.compiling && !W.standAt) { W.standAt = p.t; setTimeout(release, ${HOLD_MS}); }` : ''}
        W.frames.push({ dt: Math.round(p.t - W.t), stand: !!p.compiling, note: cOn || !!nb, inked: +(inked / Math.max(1, n)).toFixed(4), path: rr ? rr.path : null });
      }
      if (performance.now() - (${forced} ? W.released || performance.now() : W.t) < ${WATCH_MS}) requestAnimationFrame(tick); };
    requestAnimationFrame(tick); };
    requestAnimationFrame(go); return 1; })()`);
  const r0 = await settled({ max: READY_MS, only: true, until: 'window.__ltw.t > 0' });
  const sw = await ev(`({ heldAt: ${heldAt}, wait: window.__ltw.wait, scopeJobs: window.__ltw.scopeJobs })`);
  const s = await settled({ max: READY_MS, only: true, until: `__cmwSteps().scope === '${to}' && performance.now() - (${forced} ? window.__ltw.released || performance.now() : window.__ltw.t) > ${WATCH_MS} && !!__cmwSteps().rest && GLR.pendingLinks === 0 && !GLR.frameStatus().compiling` });
  const rec = await ev('__cmwSteps().rest'), W = await ev('window.__ltw'), F = W.frames;
  const s0 = F.findIndex((f) => f.stand), sinceStand = (f) => (s0 < 0 ? 0 : f.dt - F[s0].dt);
  const k = info[tag] = { renderer: await ev(rendererSource), parallelCompile: await ev('!!GLR.parallelCompile'), r0: r0.ok, switchedAt: sw, first: F[0] || null,
    frames: F.length, standIns: F.filter((f) => f.stand).length, notes: F.filter((f) => f.note).length, last: F[F.length - 1] || null, rest: rec && { path: rec.path, end: rec.end }, settled: s.ok,
    // (info: the frames' gap at the switch, the synchronous link's stall where links are synchronous)
    stall: F.length ? F[0].dt : null };
  ok(`z^2 on ${tag} inside the window: the switch is made at rest on w1 after the first ready, the scope not shown's jobs still queued (control)`, r0.ok && sw.scopeJobs > 0, k);
  if (forced) ok(`z^2 on ${tag}: the first frame after the switch is a stand-in (control: the programs held linking)`, !!F[0] && F[0].stand, k);
  ok(`z^2 on ${tag}: no frame after the switch is blank`, F.length > 0 && F.every((f) => f.inked > 0), Object.assign({ blank: F.filter((f) => !(f.inked > 0)).slice(0, 4) }, k));
  ok(`z^2 on ${tag}: no frame that is not a stand-in carries the note`, F.every((f) => f.stand || !f.note), Object.assign({ falseNote: F.filter((f) => !f.stand && f.note).slice(0, 4) }, k));
  ok(`z^2 on ${tag}: every stand-in frame from ${NOTE_MS} ms of standing in carries the note`, F.every((f) => !f.stand || sinceStand(f) < NOTE_MS || f.note), Object.assign({ noNote: F.filter((f) => f.stand && sinceStand(f) >= NOTE_MS && !f.note).slice(0, 4) }, k));
  if (forced) ok(`z^2 on ${tag}: the stand-in carries the note while held (control: a stand-in frame ${NOTE_MS} ms on)`, F.some((f) => f.stand && sinceStand(f) >= NOTE_MS && f.note), k);
  if (!forced) ok(`z^2 on ${tag}: the first frame after the switch, no stand-in, is drawn by the inverse pass`, !!F[0] && (F[0].stand || F[0].path === 'inverse'), k);
  ok(`z^2 on ${tag}: the view settles drawn by the inverse pass, with no note`, s.ok && !!rec && rec.path === 'inverse' && !!k.last && !k.last.note && !k.last.stand, k);
}
// ---- Cayley then Γ (steps_press_route's scene), Inside regions, on w1: in the first frame at rest after the first ready
// with only the scope not shown's jobs queued (each waits for ready, svLateOk; held by lateHold from the hooks' start, and
// let go with the change), the seed check turned off (__cmwSteps({ seedOff }): the glides drawn by the inverse pass), so
// the inverse part counts programs no job asks for; the warm-up is queued again (svReady): ready reads true again and the
// queue ends within AGAIN_MS (they took 2.1 s and 3.4 s on llvmpipe). Control: the hold comes before the first ready, so
// the window it holds is not already past. held: the page at the hold (ms since the first ready, null before it, and the
// jobs queued); stuck: the page when the first wait ran out
const AGAIN_MS = 30000;
{
  const ns = `ltcg${Date.now()}`;
  const state = { v3: true, v4: true, v5: true, v6: true, alpha: 1, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 }, homAll: false,
    shapes: [{ id: 'd0', kind: 'disc', c: [0.3, 0.2], r: 0.6, ci: 0, visible: true }],
    steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'gamma', params: {}, on: true }],
    sv: { at: 1, scope: 'in', surf: 'plane' } };
  await goOk(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  const h = await settled({ max: LOAD_MS, only: true, until: up });
  if (!h.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(h));
  const held = await ev(`(() => { const q = __cmwSteps({ lateHold: true }), j = q.invJobs;
    return { firstReady: q.firstReady > 0 ? Math.round(performance.now() - q.firstReady) : null, jobs: j.length, scope: j.filter((x) => x.scope).length, warm: q.invWarm }; })()`);
  const u = await settled({ max: LOAD_MS, until: up });
  if (!u.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(u));
  await ev(`__cmwSet('paths', false), 1`);
  await ev(`(() => { const W = window.__ltr = { t: 0, back: 0, warm: 0 };
    const go = () => { const q = __cmwSteps();
      if (!(q.firstReady > 0 && q.ready.ready && q.x === 1 && !q.moving && q.invJobs.length > 0 && q.invJobs.every((j) => j.scope))) { requestAnimationFrame(go); return; }
      W.t = performance.now(); W.jobs = q.invJobs.length;
      __cmwSteps({ seedOff: true });
      __cmwSteps({ lateHold: false });
      W.after = __cmwSteps().ready.parts.inverse;
      const tick = () => { const s = __cmwSteps(), now = performance.now();
        if (s.ready.ready && !W.back) W.back = Math.round(now - W.t);
        if (s.invWarm && !W.warm) W.warm = Math.round(now - W.t);
        if (!(W.back && W.warm) && now - W.t < ${AGAIN_MS}) requestAnimationFrame(tick);
        else W.end = { inv: s.ready.parts.inverse, jobs: s.invJobs.map((j) => [j.b, j.u, j.scope || '']), gen: s.invGens.gen }; };
      requestAnimationFrame(tick); };
    requestAnimationFrame(go); return 1; })()`);
  const r0 = await settled({ max: READY_MS, only: true, until: 'window.__ltr.t > 0' });
  const stuck = r0.ok ? null : await ev(`(() => { const q = __cmwSteps({ lateHold: false });
    return { ready: q.ready.ready, x: q.x, moving: q.moving, firstReady: q.firstReady > 0, jobs: q.invJobs.map((j) => [j.b, j.u, j.scope || '']), warm: q.invWarm }; })()`);
  const r1 = r0.ok ? await settled({ max: AGAIN_MS + 10000, only: true, until: '!!window.__ltr.end' }) : { ok: false };
  const k = info.requeue = Object.assign({ r0: r0.ok, r1: r1.ok, held }, stuck ? { stuck } : {}, await ev('window.__ltr'));
  ok('Cayley, Γ on w1: the late tiers are held before the first ready (control: held.firstReady null)', held.firstReady === null, held);
  ok('Cayley, Γ on w1: the seed check turned off at rest after the first ready, only the scope not shown\'s jobs queued, and the inverse part short after it (control)',
    r0.ok && k.jobs > 0 && !!k.after && k.after.done < k.after.total, k);
  ok(`Cayley, Γ on w1: ready reads true again and the warm-up's queue ends within ${AGAIN_MS} ms`, k.back > 0 && k.warm > 0, k);
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, nfails: fails.length, fails: fails.slice(0, 30), info };
