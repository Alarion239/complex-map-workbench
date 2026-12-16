// The half-resolution governor of the steps view's glides (19-steps-half.js, svHalfOn) engages when every frame costs
// more than the glide (#3966). Its readings are the intervals between a motion's frames, the motion's first frame's
// own interval its grace (it spans the rest before it). A glide whose frames outlast it draws one moving frame and
// then arrives, so its arrival reads its last moving frame's cost (svHalfArrive), and one reading over SV_HALF_GROSS
// (167 ms, ten frames of 60 Hz) raises the level at once (CostGuard's gross) while no earlier reading of its motion was
// under budget, and after one counts as one reading over budget; without them only the render-ahead
// probe's measured cost (the guard's floor) engages the guard, and a chain the probe has not measured glides at full
// size.
// Each scene on a page of its own, a fresh namespace holding its state; the render-ahead probe off (__cmwSteps({
// ahead: { probe: false } })), so that only the readings engage the guard; the guard's readings recorded (halfLog).
// rat12: the rational (z^12 + z)/(z^2 + 2) Everywhere (tools/glide_perf.js's scene, #2558), whose frames at dpr 2 on
// lavapipe cost 3.7-7.3 s against a glide of under a second. Glides between z and w₁ (__cmwSteps' go), each waited for
// until the thread rests on its plane and two frames more are drawn there (the arrival's reading).
// - R2 (every renderer): the arrival of the first of 4 glides that drew a moving frame (a page's first glide may draw
//   none through the governor) is read: a reading marked arrival in the guard's record;
// - R1: the level is 1 after that arrival, and every later glide draws every moving frame at half size; judged where
//   that arrival read over SV_HALF_GROSS or was not read (on lavapipe at dpr 2), else in noCheck naming the reading;
// - R1′, the arrival reading alone (halfGross: false), over 6 glides: counted from the first glide that drew a moving
//   frame, the level is 1 after the third arrival and the fourth glide is drawn at half size; must-fail (F2, the gross
//   rule): there the level is 0 after the first arrival (R1 red); both judged as R1 is;
// - must-fail: with the arrival's reading left out (halfArrival: false), the level is 0 after 4 glides, which drew
//   frames at full size after the first (R1 and R1′ red);
// - R3, a scrub reads nothing: Plane z², a scrub on the rail held still (held_frames.js's hold), waited for until a
//   frame past its settle line is drawn (control: one is, the hook's settleAt); that frame adds no reading and leaves the guard's count of readings over budget and its level as they were. Must-fail: with the
//   settle frame read as an arrival (halfArriveScrub, a test hook's), the count or the level rises;
// - R4, a hidden document: Plane z², a glide with the document hidden for HIDDEN_MS after its first moving frame
//   (document.hidden and visibilitychange emulated, the main thread held meanwhile, as a background tab draws no
//   frame): no reading of the glide spans it (none of HIDDEN_MS or more). Must-fail: with svHalf.t kept through it
//   (halfVisClear: false), a reading of at least HIDDEN_MS is taken. A glide whose time runs out before its first frame
//   (a loaded host) draws no moving frame to hide the document after: up to HIDE_TRIES glides each, and where none was
//   hidden, a control's failure on llvmpipe under the load guard, else a noCheck naming the load;
// - R5, a false gross comes back: Plane z², the readings pinned at 200 ms (halfMs: a test hook's GPU time, over
//   SV_HALF_GROSS) for one glide: the level is 1 after it; then pinned at 1 ms, under the guard's exit, and once the
//   guard's probe gap (SV_HALF_PROBE_MS) has passed, the next glide probes full resolution and returns the level to 0:
//   a hitch read as gross costs one probe interval at half. Pinned, as on lavapipe no chain's frames read under the
//   exit.
// - R6, a cheap chain stays at full size (a late rest frame must not lift an arrival's reading over a cheap chain's
//   budget, where the head stays full): Plane z² at dpr 1, the probe off, the guard's budget raised (halfBudget, a test
//   hook's: on lavapipe no chain's frames are under AHEAD_MS) to CHEAP_K times the median moving interval of 6 glides
//   of its own under a budget no frame reaches (CHEAP_CAL_MS), rounded up to 5 ms, so the row is the same on a slower
//   machine; where that budget reaches SV_HALF_GROSS, a noCheck naming the host too slow for R6's stand-in, with the
//   budget and the load (an over-budget reading there is gross too). Then 6 glides: level 0 and no frame at half size
//   after each, with the fix and with the head's governor (halfArrival and halfGross off); the budget, the median moving
//   interval, the load and each arrival's interval beside its glide's median moving interval in info, with each
//   arrival's interval over int50 (ratio, and its maximum); judged on llvmpipe under the load guard. R6 has no biased-
//   arrival must-fail, because none can go red: a biased arrival under GROSS cannot raise the level (each glide's moving
//   readings, under budget, reset the guard's over count), and a gross one after under-budget readings is the gross
//   rule's, judged by R7. R6's must-fail is the budget far under the frames, which shows R6 can go red; the ratio is
//   how a bias would show in info. R6 is also the guard of the gross line's exemption for a motion's first moving-frame
//   reading (svHalfReading): without it the first glide's first-use pipeline builds (331-355 ms read on lavapipe) cross
//   SV_HALF_GROSS and R6 is red. Must-fail: under a budget far under the cheap chain's frames (CHEAP_LOW_MS), the level
//   reaches 1 and frames are drawn at half size (R6 red);
// - R7, a lone hitch among good frames: as R6's fixed run, with the third glide's arrival read as HITCH_MS (halfMsOnce,
//   a test hook's: a hitch of its last moving frame, over SV_HALF_GROSS, its earlier frames the cheap chain's own):
//   control, that arrival read HITCH_MS after a reading of its glide under budget; the level stays 0 and no frame is
//   drawn at half size after each glide (one reading over budget, not STREAK). Must-fail: with the gross rule's limit
//   to a motion with no reading under budget off (halfGrossLone: false), the level is 1 after that glide (R7 red).
//   R7 judged as R6 is, and neither where R6's budget reaches SV_HALF_GROSS.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it at dpr 2 (ci/browser_suites.js) in the shard
// ci/browser_shards.js names. Prints {pass, fails, noCheck, info}.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { hold } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length);
const READY_MS = 120000;     // the longest the page takes to be ready (a cold shader cache on lavapipe: about 25 s)
const GLIDE_MS = 120000;     // the longest a glide of rat12 at dpr 2 takes to rest (frames of up to 7 s, and its arrival's)
const GROSS = 167;           // 19-steps-half.js's SV_HALF_GROSS
const HIDDEN_MS = 2000, HIDE_TRIES = 3;   // (R4's hidden time; the glides it tries for one hidden in its motion)
// (R6's budget for the guard, a test hook's (halfBudget): CHEAP_K times Plane z²'s median moving interval at dpr 1 in the
// same run, read under CHEAP_CAL_MS, which no frame reaches; on lavapipe 27-44 ms moving, so about 70 ms)
const CHEAP_K = 2, CHEAP_CAL_MS = 100000;
// (R6's must-fail's budget, under any frame's interval; R7's hitch, over GROSS, read at the arrival of glide HITCH_AT)
const CHEAP_LOW_MS = 5, HITCH_MS = 200, HITCH_AT = 2;
const RAT12 = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 270 },
  shapes: [{ id: 's1', kind: 'disc', c: [0.5, 0.3], r: 0.6, ci: 0, visible: true }],
  steps: [{ type: 'custom', params: { expr: '\\frac{z^{12}+z}{z^2+2}', cut: 180 }, on: true }], sv: { scope: 'all', surf: 'plane' } };
const PLANE = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 80 },
  shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.8, ci: 0, visible: true }],
  steps: [{ type: 'pown', params: { n: 2 }, on: true }], sv: { scope: 'all', surf: 'plane' } };
await view(1200, 800, false, false);
const renderer = async () => String(await ev("(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()"));
// scene st on a fresh page, __cmwSteps' switches o made once the hook is there, waited for until it reads ready at rest
async function open(st, o) {
  const ns = 'svhe' + Date.now();
  await go(`http://localhost:${PORT}/gl-helpers.html`);
  await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: "typeof __cmwSteps === 'function' && typeof __cmwSvX === 'function'" });
  await ev(`(__cmwSteps(${JSON.stringify(Object.assign({ halfLog: true }, o))}), 1)`);
  return settled({ max: READY_MS, panes: false, until: '__cmwSteps().ready.ready && !__cmwSteps().moving' });
}
const half = () => ev('(() => { const h = __cmwSteps().half, g = h.guard || {}; return { frames: Object.assign({}, h.frames), level: g.level, over: g.over, log: h.log || [], xt: h.xt, settleAt: h.settleAt }; })()');
const frames2 = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
// a glide to plane `to`, waited for until the thread rests there and two frames more are drawn -> { full, half (its
// moving frames at each size), level after it, reads (the readings it added), arrival (its arrival's reading or null) }
async function glide(to, pre) {
  const a = await half();
  if (pre) await pre();
  await ev(`(__cmwSteps({ go: ${to} }), 1)`);
  await settled({ max: GLIDE_MS, panes: false, until: `!__cmwSteps().moving && Math.abs(__cmwSvX() - ${to}) < 1e-6` });
  await frames2();
  const b = await half(), reads = b.log.slice(a.log.length);
  return { full: b.frames.full - a.frames.full, half: b.frames.half - a.frames.half, level: b.level, over: b.over, reads: reads.map((x) => [Math.round(x.int ?? x.gpu), x.over, x.lv, x.level, !!x.arrival]), arrival: reads.find((x) => x.arrival) || null };
}
const judged = async () => { const r = await renderer(), load = +os.loadavg()[0].toFixed(2); return { ok: (!r || /llvmpipe/.test(r)) && load < LOAD_MAX, r, load }; };

// R1 and R2: rat12, the probe off
await open(RAT12, { ahead: { probe: false } });
const g = info.r1 = [await glide(1), await glide(0), await glide(1), await glide(0)];
// (the first glide that drew a moving frame: a page's first glide may show frames drawn otherwise, none through the
// governor; its arrival reading, and the glides after it)
const k = g.findIndex((x) => x.full + x.half > 0), first = g[k];
ok('R2: the arrival of the first glide that drew a moving frame is read', k >= 0 && !!first.arrival, g);
let j = await judged();
// (an arrival read at or under the gross line sends R1 to noCheck, naming it; none read is the failure R1 judges)
const notGross = (x) => !!x && !!x.arrival && (x.arrival.int ?? x.arrival.gpu) <= GROSS;
const gross = k >= 0 && !notGross(first);
if (j.ok && gross && k < g.length - 1) ok('R1: the level is 1 after that glide\'s arrival, and every later glide draws every moving frame at half size', first.level === 1 && g.slice(k + 1).every((x) => x.full === 0) && g.slice(k + 1).some((x) => x.half > 0), g);
else noCheck.push(`R1 (in info.r1): ${gross ? `renderer ${j.r || '(not read)'}, 1-minute load ${j.load}` : k < 0 ? 'no glide drew a moving frame' : `the arrival read ${Math.round(first.arrival.int ?? first.arrival.gpu)} ms, not over ${GROSS}`}, not judged`);
// R1′: the arrival reading alone
await open(RAT12, { ahead: { probe: false }, halfGross: false });
const h = info.r1b = [];
for (let i = 0; i < 6; i++) h.push(await glide(i % 2 ? 0 : 1));
const k1 = h.findIndex((x) => x.full + x.half > 0);
j = await judged();
if (j.ok && k1 >= 0 && k1 + 3 < h.length && !notGross(h[k1])) {
  ok('must-fail: with the gross rule off, the level is 0 after the first arrival (R1 red)', h[k1].level === 0, h);
  ok('R1′: with the gross rule off, counted from the first glide that drew a moving frame, the level is 1 after the third arrival and the fourth glide draws every moving frame at half size', h[k1 + 2].level === 1 && h[k1 + 3].full === 0 && h[k1 + 3].half > 0, h);
} else noCheck.push(`R1′ and its must-fail (in info.r1b): renderer ${j.r || '(not read)'}, 1-minute load ${j.load}, first glide with a moving frame ${k1} of ${h.length}, or an arrival read at or under ${GROSS} ms, not judged`);
// must-fail: no arrival reading
await open(RAT12, { ahead: { probe: false }, halfArrival: false });
const m = info.mustFailArrival = [await glide(1), await glide(0), await glide(1), await glide(0)];
ok('must-fail: with the arrival\'s reading left out, the level is 0 after 4 glides, which drew frames at full size after the first (R1 and R1′ red)', m[3].level === 0 && m.slice(1).some((x) => x.full > 0), m);

// R3: a scrub reads nothing
const scrub = async (o) => {
  await open(PLANE, o);
  const a = await half();
  // (a scrub on the rail to x = 0.45, held still there: held_frames.js's hold; then until a frame is drawn past the
  // settle line, SV_HALF_SETTLE ms after the last move: the hook's settleAt, set in the svHalfOn call that reads it)
  const t0 = await ev('performance.now()');
  await hold(0.45);
  const w = await settled({ max: 10000, panes: false, until: `(h => h.settleAt > ${t0} && h.settleAt - h.xt >= h.settleMs)(__cmwSteps().half)` });
  const b = await half();
  await ev('(window.__svScrubUp && __svScrubUp(), 1)');
  return { settleDrawn: w.ok, settleAt: Math.round(b.settleAt - b.xt), overBefore: a.over, overAfter: b.over, readsBefore: a.log.length, readsAfter: b.log.length, levelBefore: a.level, level: b.level, frames: b.frames, x: await ev('__cmwSvX()') };
};
const s3 = info.r3 = await scrub(null);
ok('R3: control: a frame of the held scrub was drawn past the settle line (SV_HALF_SETTLE ms after its last move)', s3.settleDrawn, s3);
ok('R3: a scrub\'s settle frame adds no reading, and the count of readings over budget and the level are unchanged', s3.readsAfter === s3.readsBefore && s3.overAfter === s3.overBefore && s3.level === s3.levelBefore, s3);
const s3m = info.mustFailScrub = await scrub({ halfArriveScrub: true });
ok('must-fail: with the settle frame read as an arrival, the count of readings over budget or the level rises (R3 red)', s3m.overAfter > s3m.overBefore || s3m.level > s3m.levelBefore, s3m);

// R4: a hidden document in the middle of a glide
const hide = () => ev(`(() => {
  const S = () => __cmwSteps();
  const n = () => (f => f.full + f.half)(S().half.frames);
  const f0 = n();
  const gen = window.__svHideGen = (window.__svHideGen || 0) + 1;
  // (in the page, before the glide starts: the document hidden in the animation-frame callback that first sees a moving
  // frame of the glide drawn (the glide still under way after it) with no link pending, so that the governor has read the
  // glide's grace and its next frame or its arrival is read across the hidden time. A glide whose first frame comes after
  // its time has run out (a loaded host) draws none: the document is not hidden, and the glide is tried again, hideOf)
  const tick = () => {
    if (window.__svHideGen !== gen) return;
    if (n() === f0 || !S().anim || GLR.frameStatus().pending) {
      if (n() === f0 || S().anim) requestAnimationFrame(tick);
      return;
    }
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    const end = performance.now() + ${HIDDEN_MS};
    while (performance.now() < end) { /* a background tab draws no frame */ }
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
    window.__svHidden = true;
  };
  window.__svHidden = false;
  requestAnimationFrame(tick);
  return 1;
})()`);
// (scene PLANE on a fresh page with switches o, glides between planes 1 and 0, the document hidden in each, until one
// was hidden in its motion, at most HIDE_TRIES -> that glide's record, with hidden and the glides tried)
const hideOf = async (o) => {
  await open(PLANE, o);
  let r = null;
  for (let i = 0; i < HIDE_TRIES && !(r && r.hidden); i++) {
    r = await glide(i % 2 ? 0 : 1, hide);
    r.hidden = await ev('window.__svHidden');
    r.tries = i + 1;
  }
  return r;
};
// (no glide hidden in its motion: a control's failure on llvmpipe under the load guard, else a noCheck naming the load)
const hiddenIn = async (r, row) => {
  if (r.hidden) return true;
  const q = await judged();
  if (q.ok) ok(`${row}: control: the document was hidden in a glide's motion, in one of ${HIDE_TRIES}`, false, r);
  else noCheck.push(`${row}: the document was hidden in none of ${HIDE_TRIES} glides' motion `
    + `(a glide whose time ran out before its first frame draws none), `
    + `renderer ${q.r || '(not read)'}, 1-minute load ${q.load}, not judged`);
  return false;
};
const h4 = info.r4 = await hideOf(null);
if (await hiddenIn(h4, 'R4 (in info.r4)')) {
  ok(`R4: no reading of a glide spans a hidden document (none of ${HIDDEN_MS} ms or more)`,
    h4.reads.every(([ms]) => ms < HIDDEN_MS), h4.reads);
}
const h4m = info.mustFailHidden = await hideOf({ halfVisClear: false });
if (await hiddenIn(h4m, 'R4\'s must-fail (in info.mustFailHidden)')) {
  ok(`must-fail: with the interval kept through the hidden document, a reading of ${HIDDEN_MS} ms or more is taken (R4 red)`,
    h4m.reads.some(([ms]) => ms >= HIDDEN_MS), h4m.reads);
}

// R5: a false gross comes back at the next probe
await open(PLANE, { halfMs: 200 });
const p1 = await glide(1), t1 = await ev('performance.now()');
await ev('(__cmwSteps({ halfMs: 1 }), 1)');
const gap = await ev('__cmwSteps().half.guard.gap');
await settled({ max: gap + 10000, panes: false, until: `performance.now() - ${t1} > ${gap} + 250` });
const p2 = await glide(0);
info.r5 = { first: p1, gap, second: p2, load: +os.loadavg()[0].toFixed(2) };
ok('R5: readings over the gross line raise the level for a glide, and the next probe, its gap past, returns it to 0', p1.level === 1 && p2.level === 0, info.r5);

// R6: a cheap chain stays at full size, at dpr 1 (this page's device metrics; the run's own restored after)
await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
const med = (a) => { const v = a.slice().sort((x, y) => x - y); return v.length ? v[(v.length - 1) >> 1] : null; };
// (6 glides of Plane z², the probe off and the guard's budget ms, with o's switches, pre(i) before glide i when given ->
// each glide's record, its arrival's interval and its moving frames' median interval)
const cheap = async (ms, o, pre) => {
  await open(PLANE, Object.assign({ ahead: { probe: false }, halfBudget: ms }, o));
  const r = [];
  for (let i = 0; i < 6; i++) r.push(await glide(i % 2 ? 0 : 1, pre && (() => pre(i))));
  return r.map((x) => Object.assign(x, { arrivalMs: x.arrival ? Math.round(x.arrival.int ?? x.arrival.gpu) : null, movingMed: med(x.reads.filter((e) => !e[4]).map((e) => e[0])) }));
};
// (the budget: CHEAP_K times the median of the moving readings of 6 glides under CHEAP_CAL_MS, rounded up to 5 ms)
const cal = await cheap(CHEAP_CAL_MS, null);
const int50 = med(cal.flatMap((x) => x.reads.filter((e) => !e[4]).map((e) => e[0])));
const budget = int50 > 0 ? 5 * Math.ceil(CHEAP_K * int50 / 5) : null;
info.r6cal = { int50, budget, glides: cal.map((x) => [x.level, x.half, x.movingMed]) };
const c6 = info.r6 = { budget, int50, fix: await cheap(budget, null), head: await cheap(budget, { halfArrival: false, halfGross: false }) };
const ratio = (r) => r.map((x) => (x.arrivalMs != null && int50 > 0 ? Math.round(100 * x.arrivalMs / int50) / 100 : null));
c6.ratio = { fix: ratio(c6.fix), head: ratio(c6.head) };
c6.ratio.max = Math.max(0, ...c6.ratio.fix.concat(c6.ratio.head).filter((x) => x != null));
j = await judged();
c6.load = j.load;
if (budget && budget >= GROSS) noCheck.push(`R6 (in info.r6): host too slow for R6's stand-in: budget ${budget} ms (${CHEAP_K} x ${int50} ms) at or over ${GROSS}, 1-minute load ${j.load}, not judged`);
else if (j.ok && budget) {
  ok(`R6: Plane z² at dpr 1 under a budget of ${budget} ms (${CHEAP_K} x its median moving interval, ${int50} ms) stays at full size: level 0 and no frame at half size after each of 6 glides`, c6.fix.every((x) => x.level === 0 && x.half === 0), c6.fix);
  ok('R6: and so with the head\'s governor (halfArrival and halfGross off)', c6.head.every((x) => x.level === 0 && x.half === 0), c6.head);
} else noCheck.push(`R6 (in info.r6): renderer ${j.r || '(not read)'}, 1-minute load ${j.load}, budget ${budget} ms (${CHEAP_K} x ${int50} ms), not judged`);
const c6m = info.mustFailCheap = await cheap(CHEAP_LOW_MS, null);
ok(`must-fail: under a budget of ${CHEAP_LOW_MS} ms, far under the cheap chain's frames, the level reaches 1 and frames are drawn at half size (R6 red)`, c6m.some((x) => x.level === 1) && c6m.some((x) => x.half > 0), c6m);

// R7: a lone hitch among good frames (R6's budget; the hitch read at glide HITCH_AT's arrival)
const hitch = (i) => i === HITCH_AT ? ev(`(__cmwSteps({ halfMsOnce: ${HITCH_MS} }), 1)`) : null;
if (budget && budget < GROSS) {
  const c7 = await cheap(budget, null, hitch), c7m = info.mustFailLone = await cheap(budget, { halfGrossLone: false }, hitch);
  // (the hitch glide's arrival read HITCH_MS, after a reading of that glide under budget)
  const hit = (r) => !!r[HITCH_AT].arrival && Math.round(r[HITCH_AT].arrival.int) === HITCH_MS && r[HITCH_AT].reads.some((e) => !e[4] && e[1] === false);
  j = await judged();
  info.r7 = { load: j.load, glides: c7 };
  if (j.ok) {
    ok(`R7: control: glide ${HITCH_AT}'s arrival read ${HITCH_MS} ms, after a reading of that glide under budget`, hit(c7), c7);
    ok(`R7: a lone hitch of ${HITCH_MS} ms in a cheap glide's last moving frame, after good ones, leaves the level at 0 and no frame at half size after each of 6 glides`, c7.every((x) => x.level === 0 && x.half === 0), c7);
  } else noCheck.push(`R7 (in info.r7.glides): renderer ${j.r || '(not read)'}, 1-minute load ${j.load}, not judged`);
  ok(`must-fail: with the gross rule's limit off (halfGrossLone: false), the hitch raises the level to 1 after glide ${HITCH_AT} (R7 red)`, !!c7m[HITCH_AT].arrival && Math.round(c7m[HITCH_AT].arrival.int) === HITCH_MS && c7m[HITCH_AT].level === 1, c7m);
} else noCheck.push(`R7 and its must-fail: host too slow for R6's stand-in: budget ${budget} ms at or over ${GROSS}, not judged`);
await view(1200, 800, false, false);
return { pass: fails.length === 0, fails, noCheck, info };
