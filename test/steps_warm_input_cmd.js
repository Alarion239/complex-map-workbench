// The warm-up at rest keeps off a continuing input (#3946): its queue (svInvWarmNext) takes no job up while an input goes
// on, though the jobs ready waits for skip the quiet moment after a single click (a switch of scope,
// steps_glide_rev_scope's S2). Γ, then z + a (a bound number), with a disc, Inside regions on the flat plane, the queue
// run out; then each input for about 3 s, from the queue run out, while the page reads not ready:
// - slider: the number's slider dragged (a press on its track, MOVES moves MOVE_MS apart, a release, through the
//   browser's input);
// - pan: the left pane dragged the same way;
// - slider strokes: the slider stepped by its arrow key STROKES times, STROKE_GAP_MS apart (each step a range input,
//   motionInT; between two, nothing is held and interacting() reads false);
// - pan strokes: STROKES short drags of the left pane (STROKE_MOVES moves, each half the pan's), STROKE_GAP_MS apart.
// While a press is held, interacting() keeps the queue off (its drag, Params.sliding); between strokes only the quiet
// moment does, SV_WARM_IDLE_MS after the last continuing input. Rows, for each input, in its window from the first
// press or key to the last release:
// - control: ready reads false in the window, the thread stays on plane z, and the queue takes a job up after the
//   window (__cmwInvTaken: the hook works and the input left jobs to do);
// - the queue takes no job up in the window (__cmwInvTaken);
// - no task over LONG_MS starts in the window other than the input's own: a task that holds an animation frame is the
//   input's frame (on llvmpipe each of this view's frames at 1200 x 800 takes 70-130 ms), and is listed in info. Judged
//   when the 1-min load at the input's start and at its end is under LOAD_MAX (ci/perf_busy.js's defaultLoadMax for the
//   machine's cores), else in noCheck naming the load: a loaded machine's own tasks (a GC, a compile) are such a task.
// - must-fail (test-side, each run): the slider dragged again with a BUSY_MS busy loop in a setTimeout (a task that
//   holds no frame) BUSY_AT_MS into the drag; the long-task reading lists it, so the row reads a task outside a frame.
// Info: each input's frame ms (the median gap between animation frames in the window, the held inputs' for the paired
// runs head against base the PR records), its frames, its long tasks and the 1-min load at its start and end.
// Must-fail (by hand): the quiet moment skipped for every job and every input turns both strokes' job rows red (glide
// jobs taken up between strokes). The held inputs' job rows rest on how the queue is built: no job is taken up while a
// press is held even with the quiet moment skipped and interacting()'s hold off (the rest of ready, svReady().rest, reads
// false under a held drag). The long-task rows' guard rests on construction too: under that mutant the jobs taken up
// between strokes took no task over LONG_MS outside a frame, so no mutant of the queue turns them red; the job rows are
// the ones that catch it, and the test-side must-fail above shows the long-task row can go red.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info, noCheck }.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const os = process.mainModule.require('os');
// (MOVES moves MOVE_MS apart: a held input of about 3 s; STROKES strokes STROKE_GAP_MS apart, each of STROKE_MOVES moves
// MOVE_MS apart for a pan; LONG_MS: a long task, the browser's own threshold; BUSY_MS, BUSY_AT_MS: the must-fail's
// task, twice LONG_MS, a third of the way into the drag)
const WAIT_MS = 120000, MOVES = 60, MOVE_MS = 50, STROKES = 6, STROKE_GAP_MS = 500, STROKE_MOVES = 4, LONG_MS = 50;
const BUSY_MS = 100, BUSY_AT_MS = 1000;
const BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length);
const ns = `svwin${Date.now()}`;
const STATE = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, rightMode: 'image',
  srcView: { cx: -0.5, cy: 0, s: 90 }, shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9 }],
  steps: [{ type: 'gamma', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: 'a', c: '0', d: '1' }, on: true }],
  params: [{ name: 'a', value: 0.3, min: -1, max: 1, step: 0.01 }], sv: { at: 0, scope: 'in', surf: 'plane' } };
const RAN_OUT = '__cmwSteps().invJobs.length === 0 && __cmwSteps().ready.ready && !__cmwSteps().moving';
// (in the page: each animation frame's time and whether ready read true, the long tasks, the presses and keys)
const WATCH = `(() => { const W = window.__wi = { fr: [], lt: [], down: [], up: [], x: [] };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) W.lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask' });
  for (const k of ['pointerdown', 'keydown']) addEventListener(k, (e) => W.down.push(e.timeStamp), true);
  for (const k of ['pointerup', 'keyup']) addEventListener(k, (e) => W.up.push(e.timeStamp), true);
  const f = () => { const s = __cmwSteps(); W.fr.push([performance.now(), s.ready.ready]); W.x.push(s.x); requestAnimationFrame(f); };
  requestAnimationFrame(f);
  return 1; })()`;
// (the window from the first press or key after mark to the last release: its frames, ready, long tasks, the thread's
// place and the jobs taken up in it and after it)
const read = (mark) => ev(`(() => { const W = __wi, d = W.down.find((t) => t >= ${mark}), u = W.up[W.up.length - 1];
  const fr = W.fr.filter((x) => x[0] >= d && x[0] <= u), xs = W.x.slice(W.fr.findIndex((x) => x[0] >= d));
  const gaps = fr.slice(1).map((x, i) => x[0] - fr[i][0]).sort((a, b) => a - b), taken = __cmwInvTaken();
  const lt = W.lt.filter((x) => x[0] >= d && x[0] <= u), framed = (x) => W.fr.some((y) => y[0] >= x[0] && y[0] <= x[0] + x[1]);
  const at = (x) => [Math.round(x[0] - d), Math.round(x[1])];
  return { ms: Math.round(u - d), frames: fr.length, frameMs: gaps.length ? +gaps[gaps.length >> 1].toFixed(1) : null,
    notReady: fr.filter((x) => !x[1]).length, moved: xs.some((x) => Math.abs(x) > 1e-6),
    taken: taken.filter((j) => j.t >= d && j.t <= u).map((j) => Object.assign({}, j, { t: Math.round(j.t - d) })),
    after: taken.filter((j) => j.t > u).length, other: lt.filter((x) => !framed(x)).map(at),
    framed: lt.filter(framed).length, framedMax: Math.max(0, ...lt.filter(framed).map((x) => Math.round(x[1]))) }; })()`);
const load1 = () => +os.loadavg()[0].toFixed(2);

await view(1200, 800, false, false);
await load(ns, STATE);
await nav(`${await ev('location.origin')}/test.html?ns=${ns}&view=steps`);
await settled({ max: WAIT_MS, until: `typeof __cmwSteps === 'function' && typeof __cmwInvTaken === 'function' && ${RAN_OUT}` });
await ev(WATCH);
const SLIDER = 'document.querySelector(\'.prm .prm-row[data-name="a"] input[type="range"]\')';
// (the slider's track: a press at 65 % of it, moved to 15 %)
const sliderAt = () => ev(`(() => { const r = ${SLIDER}; r.scrollIntoView({ block: 'nearest' }); const b = r.getBoundingClientRect();
  return [b.left + b.width * 0.65, b.top + b.height / 2, b.left + b.width * 0.15, b.top + b.height / 2]; })()`);
// (the left pane: a press at its middle, moved by a fifth of its width and a tenth of its height)
const panAt = () => ev(`(() => { const b = document.getElementById('canvasL').getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
  return [x, y, x - b.width * 0.2, y + b.height * 0.1]; })()`);
const INPUTS = {
  slider: async () => { const [x0, y0, x1, y1] = await sliderAt(); await drag(x0, y0, x1, y1, MOVES, MOVE_MS); },
  pan: async () => { const [x0, y0, x1, y1] = await panAt(); await drag(x0, y0, x1, y1, MOVES, MOVE_MS); },
  'slider strokes': async () => {
    await sliderAt();
    await ev(`${SLIDER}.focus(), 1`);
    for (let i = 0; i < STROKES; i++) { if (i) await sleep(STROKE_GAP_MS); await key(i % 2 ? 'ArrowRight' : 'ArrowLeft'); }
    await ev('document.activeElement && document.activeElement.blur && document.activeElement.blur(), 1');
  },
  'pan strokes': async () => {
    const [x0, y0, x1, y1] = await panAt(), dx = (x1 - x0) / 2, dy = (y1 - y0) / 2;
    for (let i = 0; i < STROKES; i++) { if (i) await sleep(STROKE_GAP_MS); await drag(x0, y0, x0 + dx, y0 + dy, STROKE_MOVES, MOVE_MS); }
  },
};
// (an input from the queue run out: its reading, with the 1-min load at its start and end)
const measure = async (input) => {
  await settled({ max: WAIT_MS, until: RAN_OUT });
  const mark = await ev('performance.now()'), l0 = load1();
  await input();
  const l1 = load1();
  await settled({ max: WAIT_MS, until: RAN_OUT });
  return Object.assign(await read(mark), { load: [l0, l1] });
};
for (const [name, input] of Object.entries(INPUTS)) {
  const r = info[name] = await measure(input);
  ok(`${name}: control: ready reads false during the input, the thread stays on plane z, and the queue takes a job up after it`,
    r.notReady > 0 && !r.moved && r.after > 0, r);
  ok(`${name}: the queue takes no job up from the first press or key to the last release`, r.taken.length === 0, r);
  const longRow = `${name}: no task over ${LONG_MS} ms other than a frame's starts from the first press or key to the last release`;
  if (r.load.every((l) => l < LOAD_MAX)) ok(longRow, r.other.length === 0, r);
  else noCheck.push(`${longRow}: load ${r.load.join(' to ')} not under ${LOAD_MAX}, not judged (other: ${JSON.stringify(r.other)})`);
}
{
  const busy = `setTimeout(() => { const t = performance.now(); while (performance.now() - t < ${BUSY_MS}); }, ${BUSY_AT_MS}), 1`;
  const r = info['must-fail: a busy task in the slider drag'] = await measure(async () => { await ev(busy); await INPUTS.slider(); });
  ok(`must-fail: with a ${BUSY_MS} ms task outside a frame ${BUSY_AT_MS} ms into the slider drag, the long-task reading lists it`,
    r.other.some(([at, ms]) => ms >= BUSY_MS && at >= 0), r);
}
// ---- an All-at-once press behind the gate with layer jobs done before queued
// The page again with All at once on (sv.all), the queue run out (each glide's layer job done once, svLayerDone); a pan
// with the layer jobs held (__cmwSteps({ holdLayer })) queues the glides' jobs again for the new window, and the layer
// jobs they queue when done wait. Then a press from z to the last plane, a glide all at once (its span; the gate's G
// none, so svReady counts every layer job queued), and the hold let go: the gate releases, and the glide, all at once
// (its span from z to the last plane), moves the thread within RELEASE_MS with no Cancel. Control: before the press the
// queue holds layer jobs and ready reads false, and the press waits behind the gate. The span is read in the first
// frame after the press that has one: the first frame that sees the thread moved may come after the glide has landed (a
// long first glide frame), and the landing clears it (svArrive); the watch ends once the thread has moved and the span
// was read or the thread is at rest again.
{
  // (the bound of a row whose fault is a wait for ever: far above the release, which reads under 1 s on llvmpipe, 425
  // ms on test design's host and 336, 422, 413 and 414 ms in four runs at 21f2a1130, the move 891-1101 ms)
  const RELEASE_MS = 60000;
  const nsAll = `svwinall${Date.now()}`;
  await load(nsAll, Object.assign({}, STATE, { sv: Object.assign({}, STATE.sv, { all: true }) }));
  await nav(`${await ev('location.origin')}/test.html?ns=${nsAll}&view=steps`);
  await settled({ max: WAIT_MS, until: `typeof __cmwSteps === 'function' && ${RAN_OUT}` });
  await ev('__cmwSteps({ holdLayer: true }), 1');
  const [x0, y0, x1, y1] = await panAt();
  await drag(x0, y0, x0 + (x1 - x0) / 2, y0 + (y1 - y0) / 2, STROKE_MOVES, MOVE_MS);
  const q = await settled({ max: WAIT_MS,
    until: '(q => q.invJobs.some((j) => j.layer) && !q.ready.ready && !q.moving)(__cmwSteps())' });
  const before = await ev(`(q => ({ jobs: q.invJobs.map((j) => [j.b, j.u, j.layer ? 'layer' : '']),
    ready: q.ready.ready, homAll: q.homAll }))(__cmwSteps())`);
  const press = await ev(`(() => {
    const t = performance.now(), last = __cmwSteps().planes.length - 1, q = __cmwSteps({ go: last });
    const r = { last, gating: q.gating };
    __cmwSteps({ holdLayer: false });
    window.__wiAll = { t, released: 0, moved: 0, span: null, rest: false };
    const W = window.__wiAll;
    const f = () => {
      const s = __cmwSteps(), now = performance.now();
      if (!s.gating && !W.released) W.released = Math.round(now - t);
      if (Math.abs(s.x) > 1e-3 && !W.moved) W.moved = Math.round(now - t);
      if (s.span && !W.span) W.span = s.span;
      if (W.moved && !s.moving) W.rest = true;
      if (!(W.moved && (W.span || W.rest)) && now - t < ${RELEASE_MS}) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
    return r; })()`);
  const rel = await settled({ max: RELEASE_MS + 5000, only: true,
    until: `(W => !!W.moved && (!!W.span || W.rest) || performance.now() - W.t > ${RELEASE_MS})(window.__wiAll)` });
  const after = await ev(`(q => Object.assign({ gating: q.gating, x: +q.x.toFixed(3),
    jobs: q.invJobs.map((j) => [j.b, j.u, j.layer ? 'layer' : '']),
    taken: __cmwInvTaken().filter((j) => j.t >= window.__wiAll.t).slice(-8).map((j) => j.kind) },
    window.__wiAll))(__cmwSteps())`);
  if (after.gating) await ev('__cmwSteps({ play: 0 }), 1');
  const r = info['all at once behind the gate, layer jobs done before'] = { queued: q.ok, before, press,
    settled: rel.ok, after };
  ok('all at once behind the gate: control: before the press layer jobs are queued and ready reads false, and the'
    + ' press, from z to the last plane with All at once on, waits behind the gate',
    q.ok && before.homAll && press.last >= 2 && press.gating, r);
  ok(`all at once behind the gate, layer jobs done before queued: the gate releases and the glide moves within`
    + ` ${RELEASE_MS} ms, with no Cancel`,
    after.released > 0 && after.moved > 0 && !!after.span && after.span.x0 === 0 && after.span.x1 === press.last, r);
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info, noCheck };
