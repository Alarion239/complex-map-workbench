// The steps view's idle job, run by the test (steps_idle_forced_cmd.js, steps_glide_cost_cmd.js, steps_glide_inverse_cmd.js). An expression for eval in a suite:
// `const { holdIdle, runIdle, releaseIdle } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'idle_queue.js'), 'utf8'))({ ev })`.
// - holdIdle(): from here the page's idle moments are the test's own: each callback it asks for is queued, not run;
// - runIdle(n, deadline): runs the queued callbacks in turn, each asked for by the one before, at most n of them, each given deadline (the
//   source of an IdleDeadline: '{ timeRemaining: () => 0, didTimeout: true }'); answers the page's path stats of the run
//   with callbacks (how many ran) and busy (whether the job still has work);
// - idleEnds(stallMs, capMs): waits until the page's idle job has ended (__cmwSvKey().busy false), for as long as it goes on: its slices are
//   counted in __svPathStats (set here, and taken away again when it answers, unless own is false: the suite's own count
//   in __svPathStats, which the wait reads and leaves as it is) and programs still linking (GLR.pendingLinks: the job waits for them) count as going on, and a wait in
//   which neither moved for stallMs gives up; answers { ok, waited, busy, links, stats }. A job's length depends on how many idle moments and
//   how much CPU for compiling a loaded machine gives it, so no clock stands for it. Needs sleep in the suite's helpers
// - releaseIdle(): the page's own idle moments again: the callbacks queued since holdIdle() are asked of the page's own
//   requestIdleCallback with the options it was asked with (its { timeout }), and so is each one asked for from now on (a job that began while the idle moments were held keeps the
//   function it found then, which now passes them on), so the job goes on as it would have.
({ ev, sleep }) => ({
  idleEnds: async (stallMs = 120000, capMs = 900000, own = true) => {
    const stopCounting = async (r) => { if (own) await ev('globalThis.__svPathStats = null, 1'); return r; };
    if (own) await ev('globalThis.__svPathStats = {}, 1');
    const t0 = Date.now();
    let last = null, moved = t0;
    for (;;) {
      const r = await ev('({ busy: __cmwSvKey().busy, links: GLR.pendingLinks, stats: JSON.stringify(globalThis.__svPathStats) })');
      const now = Date.now();
      if (r && !r.busy) return await stopCounting({ ok: true, waited: now - t0, busy: false, links: r.links, stats: r.stats });
      const key = r && r.stats + '|' + r.links;
      if (!r || key !== last || r.links > 0) { last = key; moved = now; }
      if (now - moved > stallMs || now - t0 > capMs) return await stopCounting({ ok: false, waited: now - t0, busy: true, links: r && r.links, stats: r && r.stats });
      await sleep(250);
    }
  },
  holdIdle: () => ev('window.__svRic0 = window.__svRic0 || window.requestIdleCallback, window.__svIdleHeld = true, window.__svIdleQ = [], window.requestIdleCallback = (f, o) => (window.__svIdleHeld ? (f.__ricOpts = o, window.__svIdleQ.push(f), 1) : window.__svRic0.call(window, f, o)), 1'),
  releaseIdle: () => ev('(() => { if (!window.__svRic0) return 0; window.__svIdleHeld = false; const q = window.__svIdleQ.splice(0); for (const f of q) window.__svRic0.call(window, f, f.__ricOpts); return q.length; })()'),
  runIdle: (n, deadline) => ev(`(() => { globalThis.__svPathStats = {}; const q = window.__svIdleQ; let k = 0; while (q.length && k < ${n}) { k++; q.shift()(${deadline}); } const s = globalThis.__svPathStats; globalThis.__svPathStats = null; s.callbacks = k; s.busy = __cmwSvKey().busy; return s; })()`),
})
