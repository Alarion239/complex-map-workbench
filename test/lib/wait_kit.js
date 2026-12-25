// The waits the suites share (the phone suites first), written once. In a suite:
//   const { until, reachable, sheetSettled } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails });
// until(expr, max) waits for one condition (an expression in the page) and records a failure that names it when it has not
// come true by max ms; the options of the factory set the suite's default max and, with only, wait for the condition alone
// (polled, with no animation frames) where the page's own quiet would use up a time-limited state.
// prepared(also, max, { only, what, stripFixed }): the steps view's chain is prepared (__cmwSteps().ready.ready: its programs linked, the
// carried colour's warm draw made, the idle jobs finished, which is what a press of Play or an arrow waits for behind the gate) and `also`
// (an expression in the page, none by default) holds. When it has not come by max ms (PREPARED_MS by default) it answers as settled
// does (ok false) and records a failure that names the parts of the chain not done (jobs 1/3), that the chain is not up (no steps view,
// no step or no GL: ready.total 0), or the extra condition when the chain is prepared; with the page's state when it ran out (the plane,
// whether the view moves, the gauge's done of total and failed, the links GLR has pending) read twice, READY_WHY_MS apart, and whether the
// gauge was still progressing (a longer budget would help) or stuck (none would). o.what puts the wait's name before the failure's.
// o.stripFixed: also the last DRAWN strip frame was drawn with the fix-up in and no preimage grid still asked (STRIP_FIXED: __cmwSvFixed(),
// and __cmwStripFrame() has grids, fixedAtDraw and want 0), which job state does not say: the frame read after a wait on jobs can be the
// one drawn before the fix-up's end (#3826, #3822, #3877). Only for a scene that draws strips (the Everywhere scope with roots or sheets):
// in a scene that asks none the strip frame is not refreshed, and the wait runs out; its failure then names the strip frame
// (__cmwStripFrame()), the frame at the time and not the wait's own start (the page has no frame counter to read from).
// warmed(also, noProgressMs, { only, what, record, log, fixed }): the steps view's warm-up queue has ended (__cmwSteps().invWarm: the
// warm key is the page's, no job queued, no frame's fence pending) and `also` holds. A precondition wait, bounded by the queue's own
// progress and not by a time alone: the queue's state is read every WARM_SLICE_MS, and the wait runs on while the queue makes progress
// (a job fewer, or a frame's fence resolved); it fails when the queue has made none for noProgressMs (PREPARED_MS by default) or has
// not ended by WARM_BACKSTOP_MS in all (progressing but slow: the failure says so, with the machine's load). A queue made again
// (a new generation) with its jobs never falling is no progress: the failure names the generations seen ("remade N times without
// ending"). A failure answers as settled does (ok false), with `why` on the answer, and is recorded (record false: not, for a suite
// that keeps its own row); it names the queue's state read twice READY_WHY_MS apart: the jobs left, the fence pending (invFlushing),
// whether the warm key is the page's (invKeyOk false with no jobs and no fence: the queue is dropped when its key stops matching
// the page's and is not queued again, #3525), a prestart pending, that the steps view is not up (no __cmwSteps), or the extra
// condition. o.what puts the wait's name before the failure's; o.log (an array) gets { what, ms, jobs } for a wait that came (the
// jobs queued when it began); o.fixed: no progress extends the wait, noProgressMs is its bound as it stands (a row that judges a time).
// viewsQuiet(max, { panes }): the views have stopped moving (the test hook __cmwViewsBusy: X's meshing window still to
// re-centre, or a plane's or a globe camera's tween running) and the panes are drawn (panes false: the views alone); a
// failure that says so when that has not come by max ms.
// PREPARED_MS: that default, 60 s, returned for a suite whose waits need the same bound (an arrow glide on a loaded runner).
// still(read, step, limit, flag): read() (an async reading of the page, JSON-comparable) again every step ms until two
// readings in a row agree, and that reading; the last one if none has by limit ms (the default max). With flag, the
// answer is { reading, agreed }: agreed false when it is the last one.
({ settled, ev, sleep, fails, max = 8000, only = false, now = Date.now }) => {
  const PREPARED_MS = 60000, READY_WHY_MS = 3000;
  // (warmed's: a whole queue takes 7-17 s on a loaded 4-core llvmpipe runner, a job a second or more, so a read every 5 s sees
  // jobs fall; the backstop is rvC's ruling on #3949 (comment 7915310826): 300 s in all, five of the 60 s a queue may stand still)
  const WARM_SLICE_MS = 5000, WARM_BACKSTOP_MS = 300000;
  const until = async (expr, ms = max) => { const r = await settled({ until: expr, max: ms, only }); if (!r.ok) fails.push({ name: 'wait timed out', got: expr }); return r; };
  // a tap on it would reach it and stay on it: it is inside the open sheet (the app scrolls the card it added into view
  // with a smooth scroll, which the page cannot list as an animation, and until then the card can lie below the sheet),
  // it is the element at its own centre, and neither it nor anything the sheet scrolls has moved for `hold` ms; false if
  // that has not come by `limit` ms
  const reachable = async (sel, hold = 400, limit = 8000) => {
    const probe = `(() => {
      const e = document.querySelector(${JSON.stringify(sel)}), sh = document.querySelector('.ph-sheet');
      const b = e && e.getClientRects().length ? e.getBoundingClientRect() : null, v = sh && sh.getBoundingClientRect();
      const hit = b && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return hit && e.contains(hit) && b.top >= v.top - 0.5 && b.bottom <= v.bottom + 0.5
        ? [b.left, b.top, ...[...sh.querySelectorAll('*')].map((x) => x.scrollTop).filter(Boolean)].join() : '';
    })()`;
    const t0 = Date.now();
    let last = '', since = t0;
    while (Date.now() - t0 < limit) {
      const k = await ev(probe), now = Date.now();
      if (!k || k !== last) since = now;
      last = k;
      if (k && now - since >= hold) return true;
      await sleep(30);
    }
    return false;
  };
  // the sheet of this kind is open and has finished sliding; `split`: the planes have been resized above it
  const sheetSettled = (kind, split) => `(() => { const sh = document.querySelector('.ph-sheet'); const r = document.documentElement; return Phone._state().kind === '${kind}' && Phone._state().split === ${!!split} && !!sh && !sh.hidden && sh.classList.contains('open') && !r.classList.contains('ph-ride') && sh.getAnimations().length === 0; })()`;
  const still = async (read, step, limit = max, flag = false) => {
    const answer = (s, agreed) => (flag ? { reading: JSON.parse(s), agreed } : JSON.parse(s));
    let a = JSON.stringify(await read());
    for (let i = 0; i < limit / step; i++) { await sleep(step); const b = JSON.stringify(await read()); if (a === b) return answer(b, true); a = b; }
    return answer(a, false);
  };
  // (the page's state when prepared() ran out: the plane, whether the view moves, the gauge, the pending links; and the parts not done)
  const READY_WHY = `(() => { const s = __cmwSteps(), r = s.ready;
    return { i: s.i, moving: s.moving, done: r.done, total: r.total, failed: r.failed, pendingLinks: window.GLR ? GLR.pendingLinks : null }; })()`;
  const PARTS_LEFT = `(() => { const r = __cmwSteps().ready;
    return { total: r.total, left: Object.entries(r.parts || {}).filter(([, p]) => p.done !== p.total).map(([k, p]) => k + ' ' + p.done + '/' + p.total).join(', ') }; })()`;
  // (the strip frame drawn with the fix-up in: the jobs' fix-up done, the last strip draw asked grids and found it in, none still asked)
  const STRIP_FIXED = '__cmwSvFixed() && __cmwStripFrame().grids && __cmwStripFrame().fixedAtDraw && __cmwStripFrame().want === 0';
  const prepared = async (also = 'true', ms = PREPARED_MS, o = {}) => {
    const strip = o.stripFixed ? ` && ${STRIP_FIXED}` : '';
    const r = await settled({ until: `__cmwSteps().ready.ready && (${also})${strip}`, max: ms,
      only: o.only === undefined ? only : o.only });
    if (!r.ok) {
      const why = await ev(PARTS_LEFT), at = await ev(READY_WHY);
      await sleep(READY_WHY_MS);
      const later = await ev(READY_WHY), state = { progressing: later.done > at.done, at, later }, name = o.what ? o.what + ': ' : '';
      const frame = o.stripFixed ? await ev('JSON.stringify(__cmwStripFrame())') : null;
      const alsoHeld = o.stripFixed && !why.left && why.total ? await ev(`!!(${also})`) : null;
      if (why.left) fails.push({ name: name + 'the chain was not prepared in time', got: Object.assign({ left: why.left }, state) });
      else if (!why.total) fails.push({ name: name + 'the chain is not up (the steps view is off, there is no step, or there is no GL)', got: Object.assign({ total: 0 }, state) });
      else if (o.stripFixed && alsoHeld) {
        fails.push({ name: name + 'the strip frame was not drawn with the fix-up in (stripFixed)', got: Object.assign({ strip: JSON.parse(frame) }, state) });
      } else fails.push({ name: name + 'the extra condition of prepared() did not hold', got: Object.assign({ also }, o.stripFixed ? { strip: JSON.parse(frame) } : null, state) });
    }
    return r;
  };
  const WARM_WHY = `(() => { if (typeof __cmwSteps !== 'function') return { up: false }; const s = __cmwSteps();
    return { up: true, jobs: s.invJobs.length, flushing: !!s.invFlushing, keyOk: s.invKeyOk, prestart: !!s.prestartPending,
      gen: s.invGens && s.invGens.gen, moving: s.moving, ready: !!(s.ready && s.ready.ready),
      pendingLinks: window.GLR ? GLR.pendingLinks : null }; })()`;
  const loadNow = () => { try { return process.mainModule.require('os').loadavg()[0].toFixed(2); } catch (e) { return null; } };
  const warmed = async (also = 'true', noProgressMs = PREPARED_MS, o = {}) => {
    const until = `typeof __cmwSteps === 'function' && __cmwSteps().invWarm && (${also})`;
    const only1 = o.only === undefined ? only : o.only;
    const t0 = now(), first = o.fixed ? null : await ev(WARM_WHY), gens = first && first.gen !== undefined ? [first.gen] : [];
    let last = first, lastProgress = t0, r;
    for (;;) {
      const left = o.fixed ? noProgressMs : Math.min(WARM_SLICE_MS, Math.max(noProgressMs - (now() - lastProgress), 1));
      r = await settled({ until, max: left, only: only1 });
      if (r.ok || o.fixed) break;
      const cur = await ev(WARM_WHY);
      if (cur.up && last.up && (cur.jobs < last.jobs || (last.flushing && !cur.flushing))) lastProgress = now();
      if (cur.up && !gens.includes(cur.gen)) gens.push(cur.gen);
      last = cur;
      if (now() - lastProgress >= noProgressMs || now() - t0 >= WARM_BACKSTOP_MS) break;
    }
    if (r.ok) {
      if (o.log) o.log.push({ what: o.what || null, ms: now() - t0, jobs: first ? first.jobs : null });
      return r;
    }
    const slow = now() - lastProgress < noProgressMs && !o.fixed;
    const at = await ev(WARM_WHY);
    await sleep(READY_WHY_MS);
    const later = await ev(WARM_WHY), name = o.what ? o.what + ': ' : '';
    const progressing = later.jobs !== at.jobs || later.gen !== at.gen || later.flushing !== at.flushing;
    const state = { progressing, waitedMs: now() - t0, gens, at, later };
    const fence = later.flushing ? ', a frame\'s fence pending' : '';
    const jobsLeft = later.jobs, mk = (text, got) => ({ name: name + text, got: got || state });
    let why;
    if (!later.up) why = mk('the steps view is not up (there is no __cmwSteps)');
    else if (slow) {
      why = mk(`the warm-up queue was still progressing but not done in ${WARM_BACKSTOP_MS / 1000} s (${jobsLeft} job(s) left)`,
        Object.assign({ load: loadNow() }, state));
    } else if (jobsLeft && gens.length > 1) {
      why = mk(`the warm-up queue was remade ${gens.length - 1} times without ending (${jobsLeft} job(s) left${fence})`);
    } else if (jobsLeft) why = mk(`the warm-up queue made no progress in time (${jobsLeft} job(s) left${fence})`);
    else if (later.flushing) why = mk('the warm-up queue made no progress in time (no job left, a frame\'s fence still pending)');
    else if (later.keyOk === false) why = mk('the warm-up queue was dropped for a changed key and not queued again (#3525)');
    else why = mk('the extra condition of warmed() did not hold', Object.assign({ also }, state));
    r.why = why;
    if (o.record !== false) fails.push(why);
    return r;
  };
  // the views have stopped moving (__cmwViewsBusy false: X's meshing window re-centred after a pan or zoom, no plane or
  // globe camera tween running) and, with panes (the default), the panes are drawn; records a failure on timeout
  const viewsQuiet = async (ms = max, o = {}) => {
    const r = await settled({ until: '!__cmwViewsBusy()', max: ms, panes: o.panes !== false });
    if (!r.ok) fails.push({ name: 'the views did not settle in time (__cmwViewsBusy)', got: r.busy });
    return r;
  };
  return { until, reachable, sheetSettled, still, prepared, warmed, viewsQuiet, PREPARED_MS, STRIP_FIXED };
};
