// Unit checks of tools/glide_perf.js's settle(B, maxMs), the wait for a quiet page that the glide tools and
// ci/glide_ratchet.js take before each glide: against a fake page (its expressions evaluated in a vm context) whose hooks
// are the app's, __cmwBusy(on) the LEDs' setter, __cmwJobsBusy() the read of the panes' jobs and __cmwSvIdle() the read of
// the steps view's idle work. While a job of the panes runs, settle waits for it (until maxMs), and its polls leave the
// job's busy state as it is (the LEDs say what runs); so it does while the steps view's idle job runs or has work left,
// a warm-up job is queued or a program links; once none is and no draw came for 800 ms, it returns. It answers whether
// it ran out (maxMs) and what was still going on.
//   node test/t_glide_settle.js
const vm = require('vm');
const { settle } = require('../tools/glide_perf.js');
let n = 0, fails = 0;
const ok = (name, c, info) => {
  n++;
  if (!c) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); }
};
// a page whose last draw was long ago and whose fix job runs while job.running: __cmwBusy as the app's (it sets the
// state the LEDs read and answers it), __cmwJobsBusy as the app's (it reads it); and the steps view's idle work as
// __cmwSvIdle answers it (sv: busy, left, warm, links; none pending unless given); hooks false: neither read hook
function page(running = true, sv = {}, hooks = true) {
  const job = { running, sets: 0, sv: Object.assign({ busy: false, mesh: false, left: false, warm: false, links: 0 }, sv) };
  const ctx = vm.createContext({ performance: { now: () => Date.now() }, __perf: { lastActT: Date.now() - 60000 } });
  ctx.__cmwBusy = (on) => { job.sets++; job.running = !!on; return job.running; };
  ctx.__cmwJobsBusy = () => job.running;
  ctx.__cmwSvIdle = () => Object.assign({}, job.sv);
  // (hooks false: a build before __cmwJobsBusy and __cmwSvIdle, with the LEDs' setter alone)
  if (!hooks) { delete ctx.__cmwJobsBusy; delete ctx.__cmwSvIdle; }
  return { job, B: { ev: async (expr) => vm.runInContext(expr, ctx) } };
}

(async () => {
  // a job that runs all along: settle waits until maxMs and leaves the job running
  {
    const { job, B } = page();
    const t0 = Date.now();
    const r = await settle(B, 1500, 'a running job');
    const took = Date.now() - t0;
    ok('a running job: settle waits for it until maxMs', took >= 1400, { took });
    ok('a running job: settle says it ran out, with the job still going on', r.timedOut && r.pending.length === 1 && /panes/.test(r.pending[0]), r);
    ok('a running job: settle\'s polls leave it running (the LEDs not set to rest)', job.running && job.sets === 0, job);
  }
  // a job that ends after 500 ms: settle returns once it has ended (the page quiet all along), before maxMs
  {
    const { job, B } = page();
    setTimeout(() => { job.running = false; }, 500);
    const t0 = Date.now();
    await settle(B, 5000);
    const took = Date.now() - t0;
    ok('a job that ends: settle returns after it ends', took >= 450 && took < 3000, { took });
    ok('a job that ends: no poll set the busy state', job.sets === 0, job);
  }
  // the panes idle, the steps view's idle work pending for 500 ms in one of its parts (its idle job running, work left
  // to it, a warm-up job, a program linking): settle waits for it, then returns
  for (const [part, on, off] of [['its idle job running', { busy: true }, { busy: false }], ['work left to its idle job', { left: true }, { left: false }],
    ['a warm-up job', { warm: true }, { warm: false }], ['a program linking', { links: 2 }, { links: 0 }]]) {
    const { job, B } = page(false, on);
    setTimeout(() => { Object.assign(job.sv, off); }, 500);
    const t0 = Date.now();
    const r = await settle(B, 5000);
    const took = Date.now() - t0;
    ok(`the steps view's idle work, ${part}: settle waits for it, then returns, not run out`, took >= 450 && took < 3000 && !r.timedOut && r.pending.length === 0, { took, r });
  }
  // (a page with none of it pending, and one without the hooks, a build before them, whose idle job is still running:
  // a build without a hook reads no work of its part, so settle returns once the page is quiet)
  {
    const { B } = page(false);
    const t0 = Date.now();
    const r = await settle(B, 5000);
    ok('nothing pending: settle returns at once', Date.now() - t0 < 450 && !r.timedOut, { took: Date.now() - t0, r });
  }
  {
    const { B } = page(false, { busy: true }, false);
    const t0 = Date.now();
    const r = await settle(B, 5000);
    ok('a build without the hooks: settle reads no work and returns once the page is quiet', Date.now() - t0 < 450 && !r.timedOut && r.pending.length === 0, { took: Date.now() - t0, r });
  }
  console.log(`t_glide_settle: ${n - fails} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
