// A series-reversion table's landing and the steps view's warm queue (#3739): a table that lands for a step whose
// REV programs no table has linked queues again only the jobs that plan with it, those of the glide REV draws (Inside
// regions, plane z into plane 1: its places in both scopes, their layer jobs, its seed job), and keeps the other jobs
// and the queue's idle wait (03-glide-rev.js revLanded, 19-steps-warm.js svInvRevRequeue). Γ with a disc, opened
// Everywhere with the table's build held (__cmwGlideRev({ hold })), a first glide to plane 1 landed, and then back on plane
// z set Inside regions; the table let go when the row needs it to land. The scope not shown's jobs wait for the page's
// first glide to land (#4115, svScopeHeld), so the rows read the queue after that landing:
// - A2: the first table, let go from the page once the queue has run a job that does not plan with it (the regions'
//   mask's) and has jobs left: that job is not queued again, the jobs left are kept, the scope shown's REV jobs first;
// - A3: a table asked for under Inside regions (the tables dropped, __cmwGlideRev({ prune })) that lands after a switch
//   to Everywhere, once the queue has been made again for it: no job is dropped (the queue is made again whole, as
//   REV then draws no glide), and the queue runs out;
// - A1: a second table, for a step whose REV programs no table has linked in that look (the colour style changed, the
//   tables dropped, __cmwGlideRev({ prune })), let go after the queue has run out, while the pointer moves over the
//   pane: the queue then holds the jobs that plan with it alone, one queue more (invGens), and none of them starts
//   before the input has been still SV_WARM_IDLE_MS (the idle wait, #3557: a table is no input, and the input holds
//   the jobs back; the margin and the jitter in info); the table is then taken into use;
// - A5: an edit while a prestart waits for its idle callback (svPrestartSoon) runs svPrestart once: the superseded
//   callback returns at once, the later request's runs (invGens: one queue more);
// - A4: the warmed state after such a landing is the one made with the table there from the start (below).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (SV_WARM_IDLE_MS: the idle wait after input, read from 19-steps-view.js; SLACK_MS: the poll's step and a frame)
const SV_WARM_IDLE_MS = +/SV_WARM_IDLE_MS = (\d+)/.exec(fs.readFileSync(path.join(DIR, '..', '..', 'src', 'app',
  '19-steps-view.js'), 'utf8'))[1];
const WAIT_MS = 120000, SLACK_MS = 60, MOVE_MS = 2500, MOVE_DT = 50;
const st = { v3: true, v4: true, nextId: 50, focus: 0, rightMode: 'image', srcView: { cx: -0.5, cy: 0, s: 90 },
  shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9 }], steps: [{ type: 'gamma', params: {}, on: true }],
  sv: { at: 0, scope: 'all', surf: 'plane' } };
const ns = `svwra${Date.now()}`;
// the queue's jobs as [plane index of b, u, scope, seed, layer, mask, half, land]; whether one plans with the table
const JOBS = '((s) => s.invJobs.map((j) => [s.planes.indexOf(j.b), j.u == null ? null : +j.u.toFixed(6), '
  + 'j.scope || null, !!j.seed, !!j.layer, !!j.mask, !!j.half, !!j.land]))(__cmwSteps())';
const rev = (j) => j[0] === 1 && (j[3] || j[1] !== null), revShown = (j) => rev(j) && !j[2];
const sig = (j) => JSON.stringify(j);
const READY0 = '__cmwSteps().ready.ready && !__cmwSteps().moving && Math.abs(__cmwSteps().x) < 1e-6';
const RAN_OUT = '__cmwSteps().invJobs.length === 0 && __cmwSteps().ready.ready && !__cmwSteps().moving';
// a watch, every 5 ms from the table's release: the first read after it landed (gen, jobs), when a job of the queue
// first started (its first job asked, or the queue shorter), and when the table was taken into use
const WATCH = `(() => { const W = window.__wr = { on: true, t0: performance.now(), lands0: __cmwGlideRev().lands.length,
    takes0: __cmwGlideRev().takes.length, landed: null, start: null, taken: null, out: null };
  const tick = () => { const g = __cmwGlideRev(), s = __cmwSteps(), now = performance.now() - W.t0;
    if (W.landed == null && g.lands.length > W.lands0) W.landed = { t: now, gen: s.invGens.gen, jobs: ${JOBS} };
    const started = () => s.invJobs.length < W.landed.jobs.length || s.invJobs.some((j) => j.asked);
    if (W.landed && W.start == null && started()) W.start = now;
    if (W.landed && W.out == null && !s.invJobs.length) W.out = now;
    if (W.landed && g.takes.length > W.takes0) { W.taken = now; W.on = false; return; }
    if (now > 60000) { W.on = false; return; }
    setTimeout(tick, 5); };
  tick(); return 1; })()`;

await view(1200, 800, false, false);
await go(`http://localhost:${PORT}/gl-helpers.html`);
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && typeof __cmwGlideRev === "function" '
  + '&& !!window.GLR' });
// (the table's build held, then the first glide, to plane 1 and its landing, before the rows: the scope not shown's jobs
// wait for it; back on plane z, Inside regions shown)
await ev('__cmwGlideRev({ hold: true }), 1');
await settled({ max: WAIT_MS, until: READY0 });
await ev('__cmwSteps({ go: 1 }), 1');
await settled({ max: WAIT_MS, panes: false, until: '!__cmwSteps().moving && Math.abs(__cmwSteps().x - 1) < 1e-6' });
await ev(`__cmwSteps({ go: 0, now: true, scope: 'in' }), 1`);
await ev('window.__moves = []; window.addEventListener("pointermove", () => __moves.push(performance.now()), true); 1');
await ev(`window.__wrStart = () => ${WATCH}; 1`);
// A2: the first table, let go from the page once a job that does not plan with it has run and jobs are left
{
  // (read from one queue of Inside regions' key alone, svInvGen's: a queue made again in between (the switch's prestart)
  // starts the read again, so a job of the queue before it is never counted as run)
  await ev(`(() => { const R = window.__ra = { on: true, t0: performance.now(), before: null, gen: null, left: null };
    const rev = ${rev};
    const tick = () => { const s = __cmwSteps(), js = ${JOBS}, cur = s.scope === 'in' && s.invKeyOk && !s.prestartPending;
      if (R.before && (!cur || s.invGens.gen !== R.gen)) R.before = null;
      if (!R.before && cur && __cmwGlideRev().busy && js.some((j) => !rev(j))) { R.before = js; R.gen = s.invGens.gen; }
      const has = (j) => js.some((x) => JSON.stringify(x) === JSON.stringify(j));
      const gone = R.before && R.before.filter((j) => !rev(j)).some((j) => !has(j));
      if (gone && js.length) {
        R.left = js; R.on = false; __wrStart(); __cmwGlideRev({ hold: false }); return; }
      if (performance.now() - R.t0 > 60000) { R.on = false; return; }
      setTimeout(tick, 2); };
    tick(); return 1; })()`);
  await settled({ max: WAIT_MS, panes: false, until: '!window.__ra.on' });
  await settled({ max: WAIT_MS, panes: false, until: '!window.__wr || !window.__wr.on' });
  const g = info.a2 = await ev('({ before: __ra.before, left: __ra.left, landed: window.__wr ? __wr.landed : null, '
    + 'taken: window.__wr ? __wr.taken : null })');
  const before = g.before || [], left = g.left || [], after = g.landed ? g.landed.jobs : [];
  const afterSig = after.map(sig), leftSig = left.map(sig);
  const done = before.filter((j) => !rev(j)).map(sig).filter((x) => !leftSig.includes(x));
  const n = after.findIndex((j) => !revShown(j)), k = n < 0 ? after.length : n;
  // (the jobs left: the one under way when the table was let go may end before the first read after it lands)
  const leftOther = left.filter((j) => !rev(j)).map(sig), afterOther = after.filter((j) => !rev(j)).map(sig);
  ok('A2: a table that lands mid-queue keeps the jobs that do not plan with it: none already run is queued again, '
    + 'those left stay (but the one under way), the scope shown\'s REV jobs first', !!g.landed && done.length > 0
    && done.every((x) => !afterSig.includes(x)) && afterOther.every((x) => leftOther.includes(x))
    && afterOther.length >= leftOther.length - 1 && k > 0 && !after.slice(k).some(revShown), { done, left, after,
    taken: g.taken });
}
// A3: a table asked for under Inside regions, let go once Everywhere is shown and its queue made
{
  await settled({ max: WAIT_MS, until: RAN_OUT });
  await ev('__cmwGlideRev({ hold: true }), __cmwGlideRev({ prune: false }), 1');
  await settled({ max: WAIT_MS, panes: false, until: '__cmwGlideRev().busy' });
  const gen0 = await ev("__cmwSteps({ scope: 'all' }), __cmwSteps().invGens.gen");
  // (the queue made again for Everywhere: svPrestartSoon's, a later generation with jobs)
  await settled({ max: WAIT_MS, panes: false,
    until: `__cmwSteps().invGens.gen > ${gen0} && __cmwSteps().invJobs.length > 0 && __cmwSteps().scope === 'all'` });
  const before = await ev(JOBS);
  await ev('__wrStart(), __cmwGlideRev({ hold: false }), 1');
  await settled({ max: WAIT_MS, panes: false, until: '!!window.__wr && !!window.__wr.landed' });
  const g = info.a3 = await ev('({ landed: __wr.landed })');
  g.before = before;
  await settled({ max: WAIT_MS, until: RAN_OUT });
  g.ranOut = await ev('__cmwSteps().invJobs.length === 0');
  const after = g.landed ? g.landed.jobs.map(sig) : [];
  ok('A3: a table asked for under Inside regions that lands once Everywhere is shown drops no job (the queue made '
    + 'again whole), and the queue runs out', !!g.landed && before.length > 0
    && before.every((j) => after.includes(sig(j))) && g.ranOut, g);
}
// A1: a second table, in another look, let go after the queue has run out while the pointer moves over the pane
{
  await settled({ max: WAIT_MS, until: RAN_OUT });
  await ev("__cmwGlideRev({ hold: true }), __cmwSteps({ scope: 'in' }), __cmwSet('dc', 'phase'), "
    + '__cmwGlideRev({ prune: false }), 1');
  // (the switch of scope and look asks for a prestart, svPrestartSoon, whose queue the landing must not find: the row
  // reads gen0 at a moment when no prestart is pending and the queue has run out, in one read, and waits again if not)
  const QUIET = `${RAN_OUT} && __cmwGlideRev().busy && !__cmwSteps().prestartPending`;
  let gen0 = null, ranOut = null, tries = 0;
  for (; tries < 10 && gen0 == null; tries++) {
    await settled({ max: WAIT_MS, until: QUIET });
    const q = await ev(`({ quiet: ${QUIET}, gen: __cmwSteps().invGens.gen, t: performance.now() })`);
    if (q.quiet) { gen0 = q.gen; ranOut = q.t; }
  }
  // (fails closed: without such a moment the rows below would read a gen0 and a run-out time that were never seen)
  if (ok('A1: quiet moment read (the queue run out, the table held and no prestart pending, in one read)', gen0 != null,
    { tries })) {
    const r = await ev('(() => { const b = document.getElementById("canvasL").getBoundingClientRect(); '
      + 'return [b.left + b.width / 2, b.top + b.height / 2]; })()');
    const t0 = Date.now();
    let k = 0, letGo = false;
    while (Date.now() - t0 < MOVE_MS) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r[0] + 40 * Math.sin(k / 4),
        y: r[1] + 20 * Math.cos(k / 4) });
      k++;
      if (!letGo && Date.now() - t0 > 500) { await ev('__wrStart(), __cmwGlideRev({ hold: false }), 1'); letGo = true; }
      await sleep(MOVE_DT);
    }
    await settled({ max: WAIT_MS, panes: false, until: '!window.__wr.on' });
    const w = info.a1 = await ev(`({ landed: __wr.landed, start: __wr.start, out: __wr.out, taken: __wr.taken,
      ranOut: ${ranOut} - __wr.t0,
      lastMove: __moves.length ? __moves[__moves.length - 1] - __wr.t0 : null, moves: __moves.length,
      gap: __moves.slice(1).reduce((m, t, i) => Math.max(m, t - __moves[i]), 0) })`);
    // (the margin: a wait counted from the queue's start alone, which ran out before the table was let go, has at most
    // `remainder` left at the landing; the jitter: the widest gap between two pointer moves and the watch's step)
    w.gen0 = gen0;
    w.idleMs = SV_WARM_IDLE_MS;
    w.remainder = Math.max(0, SV_WARM_IDLE_MS + w.ranOut);
    w.jitter = Math.round(w.gap + 5);
    w.sinceInput = w.start != null && w.lastMove != null ? Math.round(w.start - w.lastMove) : null;
    const jobs = w.landed ? w.landed.jobs : [];
    ok('A1: a table that lands after the queue ran out queues the jobs that plan with it alone, one queue more',
      !!w.landed && jobs.length > 0 && jobs.every(rev) && w.landed.gen === gen0 + 1, w);
    ok(`A1: no job starts while the pointer moves, nor before it has been still ${SV_WARM_IDLE_MS} ms (#3557; the wait `
      + 'from the queue\'s own start, its remainder, is shorter than the idle wait by more than the jitter), and the '
      + 'table is taken into use once the jobs are done', w.sinceInput != null
      && w.sinceInput >= SV_WARM_IDLE_MS - SLACK_MS
      && w.remainder + w.jitter < SV_WARM_IDLE_MS - SLACK_MS && w.taken != null && w.out != null, w);
  }
}
// A5: a second request for a prestart while the first waits for its idle callback runs svPrestart once. The page
// holds the idle callbacks svPrestart is asked for (window.requestIdleCallback wrapped) and runs them when the row
// says: the first one after the second request (the same scope chosen again, svPrestartSoon(300)), the second one
// once its timer has fired. Each svPrestart that runs makes the queue again (svPrestartInv: invGens.gen one more)
{
  const SAME = '__cmwSteps({ scope: __cmwSteps().scope })';
  await settled({ max: WAIT_MS, until: `${RAN_OUT} && !__cmwSteps().prestartPending` });
  const gen0 = await ev(`(() => { const ric = window.requestIdleCallback; window.__ric = { ric, held: [] };
    window.requestIdleCallback = (f, o) => (/svPrestart/.test(f.name) ? (__ric.held.push(f), 0)
      : ric.call(window, f, o));
    ${SAME}; return __cmwSteps().invGens.gen; })()`);
  await settled({ max: WAIT_MS, panes: false, until: '__ric.held.length === 1' });
  const mid = await ev(`(${SAME}, __ric.held.shift()(), __cmwSteps().invGens.gen)`);
  await settled({ max: WAIT_MS, panes: false, until: '__ric.held.length === 1' });
  await ev('(window.requestIdleCallback = __ric.ric, __ric.held.shift()(), 1)');
  await settled({ max: WAIT_MS, until: '!__cmwSteps().prestartPending' });
  const r = info.a5 = { gen0, mid, gen: await ev('__cmwSteps().invGens.gen') };
  ok('A5: an edit while a prestart waits for its idle callback runs svPrestart once (the superseded callback returns '
    + 'at once, the later request\'s runs): one queue more', r.mid === gen0 && r.gen === gen0 + 1, r);
}
// A4: the warmed state after a landing is the one made with the table there from the start. Two pages opened afresh
// with ?glprof: (a) the table held until the queue has run out, then let go (svInvRevRequeue's landing); (b) the
// table not held, landing inside the queue's idle wait before its first job (checked), so every job runs with it.
// Each, its queue run out and the table taken into use: svReady's inverse part (done = total) and the inverse
// programs held (GLR.chainStats) read, then each glide the queue's jobs cover pressed (z to plane 1, Inside regions,
// then Everywhere, the scope not shown's jobs), each with no inverse program linked under it (GLR.profile's links from
// the press to its end) and no frame of it a stand-in (__cmwPaneStatus('L').pending)
const PASS = (scope) => `(() => { const P = window.__pg = { on: true, n0: GLR.profile().length, t0: performance.now(),
    pending: 0, frames: 0, moved: false };
  const tick = () => { const s = __cmwSteps(), st = __cmwPaneStatus('L') || {};
    if (s.anim) { P.moved = true; P.frames++; if (st.pending) P.pending++; }
    else if (P.moved) { P.end = performance.now(); P.on = false; return; }
    if (performance.now() - P.t0 > 60000) { P.on = false; return; }
    requestAnimationFrame(tick); };
  __cmwSteps({ go: 1 }); requestAnimationFrame(tick); return 1; })()`;
const LINKS = 'GLR.profile().slice(__pg.n0).filter((p) => p.inv && p.t0 >= __pg.t0 && p.t0 <= __pg.end)'
  + '.map((p) => p.key)';
async function a4Page(tag, preLanded) {
  const n = `${ns}${tag}`;
  await ev(`localStorage.setItem('complex-map-workbench-v1:${n}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${n}&view=steps&glprof`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && typeof __cmwGlideRev === "function" '
    + '&& !!window.GLR && typeof GLR.profile === "function"' });
  let pre = null;
  if (preLanded) {
    // (the table not held: it lands inside the queue's idle wait, before its first job, so every job runs with it)
    await ev(`(() => { const R = window.__rp = { on: true, t0: performance.now(), landed: null, start: null, n: null };
      const tick = () => { const s = __cmwSteps(), now = performance.now() - R.t0;
        if (R.landed == null && __cmwGlideRev().lands.length > 0) R.landed = now;
        if (s.invJobs.length && R.n == null) R.n = s.invJobs.length;
        if (R.start == null && R.n != null && (s.invJobs.length < R.n || s.invJobs.some((j) => j.asked))) R.start = now;
        if ((R.landed != null && R.start != null) || now > 60000) { R.on = false; return; }
        setTimeout(tick, 5); };
      __cmwSteps({ scope: 'in' }); tick(); return 1; })()`);
    await settled({ max: WAIT_MS, panes: false, until: '!window.__rp.on' });
    pre = await ev('({ landed: __rp.landed, start: __rp.start })');
  } else {
    await ev("__cmwGlideRev({ hold: true }), __cmwSteps({ scope: 'in' }), 1");
    await settled({ max: WAIT_MS, until: `${RAN_OUT} && __cmwGlideRev().busy` });
    await ev('__cmwGlideRev({ hold: false }), 1');
    await settled({ max: WAIT_MS, panes: false, until: '__cmwGlideRev().lands.length > 0' });
  }
  await settled({ max: WAIT_MS, until: `${RAN_OUT} && __cmwGlideRev().takes.length > 0` });
  const r = await ev('({ inv: (({ done, total }) => ({ done, total }))(__cmwSteps().ready.parts.inverse || {}), '
    + 'held: GLR.chainStats().inverse, takes: __cmwGlideRev().takes.length })');
  r.pre = pre;
  r.glides = [];
  for (const scope of ['in', 'all']) {
    await ev(`__cmwSteps({ go: 0, now: true }), __cmwSteps({ scope: '${scope}' }), 1`);
    await settled({ max: WAIT_MS, until: READY0 });
    await ev(PASS(scope));
    await settled({ max: WAIT_MS, panes: false, until: '!window.__pg.on' });
    const g = await ev(`({ frames: __pg.frames, pending: __pg.pending, links: ${LINKS} })`);
    r.glides.push(Object.assign({ scope }, g));
  }
  return r;
}
{
  const a = info.a4f1 = await a4Page('a', false), b = info.a4pre = await a4Page('b', true);
  const clean = (r) => r.glides.length === 2 && r.glides.every((g) => g.frames > 0 && !g.pending && !g.links.length);
  ok('A4: after a table\'s landing, the warmed state is the one made with the table there first: svReady\'s inverse '
    + 'part and the inverse programs held equal, all done; each glide the jobs cover links no inverse program and '
    + 'draws no stand-in, on both pages', a.inv.total > 0 && a.inv.done === a.inv.total && b.inv.done === b.inv.total
    && a.inv.total === b.inv.total && a.held === b.held && clean(a) && clean(b) && !!b.pre && b.pre.landed != null
    && b.pre.start != null && b.pre.landed < b.pre.start, { f1: a, pre: b });
}
return { pass: fails.length === 0, fails, info };
