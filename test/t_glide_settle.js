// Unit checks of tools/glide_perf.js's settle(B, maxMs), the wait for a quiet page that the glide tools and
// ci/glide_ratchet.js take before each glide: against a fake page (its expressions evaluated in a vm context) whose hooks
// are the app's, __cmwBusy(on) the LEDs' setter and __cmwJobsBusy() the read of the background jobs. While a job runs,
// settle waits for it (until maxMs), and its polls leave the job's busy state as it is (the LEDs say what runs); once
// the job ends and no draw came for 800 ms, it returns.
//   node test/t_glide_settle.js
const vm = require('vm');
const { settle } = require('../tools/glide_perf.js');
let n = 0, fails = 0;
const ok = (name, c, info) => {
  n++;
  if (!c) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); }
};
// a page whose last draw was long ago and whose fix job runs while job.running: __cmwBusy as the app's (it sets the
// state the LEDs read and answers it), __cmwJobsBusy as the app's (it reads it)
function page() {
  const job = { running: true, sets: 0 };
  const ctx = vm.createContext({ performance: { now: () => Date.now() }, __perf: { lastActT: Date.now() - 60000 } });
  ctx.__cmwBusy = (on) => { job.sets++; job.running = !!on; return job.running; };
  ctx.__cmwJobsBusy = () => job.running;
  return { job, B: { ev: async (expr) => vm.runInContext(expr, ctx) } };
}

(async () => {
  // a job that runs all along: settle waits until maxMs and leaves the job running
  {
    const { job, B } = page();
    const t0 = Date.now();
    await settle(B, 1500);
    const took = Date.now() - t0;
    ok('a running job: settle waits for it until maxMs', took >= 1400, { took });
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
  console.log(`t_glide_settle: ${n - fails} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
