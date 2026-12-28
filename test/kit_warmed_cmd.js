// The wait kit's warmed(also, noProgressMs) (test/lib/wait_kit.js) on a page: the suites' wait for the steps view's warm-up
// queue to end (__cmwSteps().invWarm), bounded by the queue's own progress (rvC's ruling on #3949). test/t_wait_kit_warmed.js
// tries its logic on a fake page and clock (a slow queue still moving waited for past 60 s, the backstop); this suite reads
// the state the kit reads from the page itself:
//   - the queue ended: it returns ok, records no failure, and logs the wait;
//   - a stalled queue (the test hook holdInvLast holds its last job, and prestartInv queues it again): it fails once
//     STALL_MS has passed with nothing moving, long before the old fixed 60 s, with one failure that names the queue as
//     making no progress with 1 job left, the warm key the page's (no #3525 drop) and the state read twice;
//   - the hold released: the same queue ends, and the wait is ok again.
// It runs in the steps view. A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
// (STALL_MS: the window with nothing moving after which the held queue fails; DONE_MS: how long after its start that failure
// must have come: the window, one of the kit's 5 s reads past it and its 3 s second read of the state, with 7 s to spare)
const STALL_MS = 4000, DONE_MS = STALL_MS + 15000, WARM_MS = 120000;
await view(1440, 900, false, false);
await load('kitwarm' + Date.now(), {});
await ev('(__cmwExample(1), 1)');
await ev('(__cmwSteps({ go: 0, now: true }), 1)');
await settled({ max: WARM_MS, only: true, until: '__cmwSteps().ready.total > 0' });
// each leg has its own kit, so its failures are read apart from the suite's
const legKit = () => { const own = []; return { own, kit: eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails: own }) }; };

// the queue ended
{
  const { own, kit } = legKit(), log = [];
  const r = await kit.warmed('__cmwSteps().ready.ready', WARM_MS, { what: 'control', log });
  info.ended = { r: r && r.ok, own, log };
  ok('a queue that ends: warmed() is ok and records no failure', !!r && r.ok === true && own.length === 0, info.ended);
  ok('a queue that ends: the wait is logged with its name', log.length === 1 && log[0].what === 'control' && log[0].ms >= 0, log);
}

// a stalled queue: its last job held
{
  await ev('(__cmwSteps({ holdInvLast: true, prestartInv: 1 }), 1)');
  const held = await settled({ max: WARM_MS, only: true, until: '__cmwSteps().invJobs.length === 1 && !__cmwSteps().invWarm' });
  ok('control: the queue made again stands at its held last job', held.ok, await ev('({ jobs: __cmwSteps().invJobs.length, invWarm: __cmwSteps().invWarm })'));
  const { own, kit } = legKit();
  const t0 = Date.now();
  const r = await kit.warmed('true', STALL_MS, { what: 'held' });
  const took = Date.now() - t0, f = own[0];
  info.held = { r: r && r.ok, took, own };
  ok('a stalled queue: warmed() gives up (ok false) and answers with why', !!r && r.ok === false && !!r.why && r.why === f, info.held);
  ok(`a stalled queue: it gives up within ${DONE_MS} ms of its start, not at a fixed total`, took < DONE_MS, took);
  ok('a stalled queue: one failure, naming the wait, the queue as making no progress and the 1 job left',
    own.length === 1 && /^held: the warm-up queue made no progress in time \(1 job\(s\) left/.test(f.name), own);
  ok('a stalled queue: the state read twice, unchanged, the warm key the page\'s, waited at least the window',
    !!f && !!f.got && f.got.progressing === false && f.got.at.keyOk === true && f.got.later.jobs === 1 && f.got.waitedMs >= STALL_MS, f && f.got);
  await ev('(__cmwSteps({ holdInvLast: false }), 1)');
  const { own: own2, kit: kit2 } = legKit();
  const r2 = await kit2.warmed('true', WARM_MS);
  info.released = { r: r2 && r2.ok, own: own2 };
  ok('the hold released: the queue ends and warmed() is ok again', !!r2 && r2.ok === true && own2.length === 0, info.released);
}
return { pass: fails.length === 0, fails, info };
