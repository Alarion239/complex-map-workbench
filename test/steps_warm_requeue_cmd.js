// The steps view's warm jobs at rest when their queue is made again during a job's own work (#3223): a job's done() takes
// that job out of the queue it is in, and leaves a new queue, which does not hold it, as it is. The pull scene (stages3:
// z^2 -> +1 -> exp, shapes pulled back to z) at rest on plane 1, whose glides back and forward are made ready by jobs of
// their own. One glide frame job is caught at its last look at its programs (its GLR.inverseWarmup call that finds them
// done, the one before its done()); there the jobs are switched off and on again (__cmwSteps' warmInv, which empties the
// queue), and svReady (the gate's count, __cmwGateNeeded) queues them again, as the other glide's programs are not done:
// - control: the call caught is the glide frame job's (the page's source at its caller's place, read from the stack, is
//   19-steps-warm.js's `inverseWarmup(f.sts);`, the frame job's one call with no options), and the new queue holds jobs
//   (n0 > 0);
// - once the caught job has returned, every job of the new queue is still in it (__cmwSteps().invJobs, the queue's
//   jobs themselves): its done() took none of them (the caught job then queues its layer job, svLayerJob, into the new
//   queue, so the queue's length alone does not show a job taken);
// - control: the new queue's jobs end (invWarm).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const LOAD_MAX_MS = 60000, WARM_MAX_MS = 240000;
await view(1440, 900, false, false);
const ns = 'requeue' + Date.now();
await seed(ns, sceneState('stages3'));
await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev("__cmwSteps({ warmInv: false, surf: 'plane', scope: 'all', go: 1, now: true, ahead: { cost: 1 }, half: false }), 1");
await settled({ max: LOAD_MAX_MS });
// (the catch: once, on a call with no options that is neither svReady's count (svInvCount) nor the hold's (svHoldWaits),
// whose programs are all done; its caller's place, the page's line and column, is kept)
await ev(`(() => {
  const w = GLR.inverseWarmup;
  window.__rq = { armed: true };
  GLR.inverseWarmup = function (sts, o) {
    const r = w.apply(this, arguments), q = window.__rq;
    if (!q.armed || o || !r || !(r.total > 0) || r.done < r.total) return r;
    const at = new Error().stack;
    if (/svInvCount|svHoldWaits/.test(at)) return r;
    q.armed = false;
    q.at = (/:(\\d+):(\\d+)\\)?$/.exec(at.split('\\n')[2].trim()) || []).slice(1).map(Number);
    __cmwSteps({ warmInv: false });
    __cmwSteps({ warmInv: true });
    __cmwGateNeeded();
    q.L0 = __cmwSteps().invJobs;
    queueMicrotask(() => { const L1 = __cmwSteps().invJobs; q.n1 = L1.length; q.kept = q.L0.filter((j) => L1.includes(j)).length; q.added = L1.filter((j) => !q.L0.includes(j)).length; });
    return r;
  };
  __cmwSteps({ warmInv: true });
  __cmwGateNeeded();
  return 1; })()`);
await settled({ max: WARM_MAX_MS, until: '!window.__rq.armed && window.__rq.n1 != null' });
await settled({ max: WARM_MAX_MS, until: '__cmwSteps().invWarm' });
info.queue = await ev('({ n0: __rq.L0.length, n1: __rq.n1, kept: __rq.kept, added: __rq.added, invWarm: __cmwSteps().invWarm, at: __rq.at })');
// (the page's source at the caught call's place, read from dist/test.html on disk: the bytes the test server hands the page (ci/lib.js
// serve), found where the other suites find dist/, so nothing of the 5.9 MB page is fetched. It must be the document this suite
// loaded: its byte length is the page's own (navigation timing's decodedBodySize); a file that cannot be read, or another one, fails
// the row under its own message)
const pageBytes = await ev("performance.getEntriesByType('navigation')[0].decodedBodySize");
let disk = null, diskWhy = null;
try { disk = fs.readFileSync(path.join(DIR, '..', '..', 'dist', 'test.html')); } catch (e) { diskWhy = `dist/test.html cannot be read: ${String(e.message).slice(0, 100)}`; }
if (disk && disk.length !== pageBytes) diskWhy = `dist/test.html is not the page this suite loaded (disk ${disk.length} bytes, page ${pageBytes})`;
const [callLine, callCol] = info.queue.at || [];
info.queue.call = diskWhy ? null : (disk.toString('utf8').split('\n')[callLine - 1] || '').slice(callCol - 1).slice(0, 40);
info.queue.disk = diskWhy;
ok('control: the source at the caught call\'s place is read from dist/test.html, the page this suite loaded', !diskWhy, diskWhy);
ok("control: the call caught is the glide frame job's last look (the source at its caller's place: inverseWarmup(f.sts);)", /^inverseWarmup\(f\.sts\);/.test(info.queue.call || ''), info.queue);
ok('control: the jobs queued again hold some (n0 > 0)', info.queue.n0 > 0, info.queue);
ok("the caught job's done() leaves every job of the new queue (kept = n0)", info.queue.kept === info.queue.n0, info.queue);
ok("control: the new queue's jobs end (invWarm)", info.queue.invWarm === true, info.queue);
return { pass: fails.length === 0, fails, info };
