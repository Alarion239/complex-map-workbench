// Unit checks of ci/perf_busy.js, the loaded-machine guard of the paired perf gate and of the browser suites' timed rows
// (ci/README.md, Perf on a loaded machine): the wait for a quiet machine (a fake load source and clock, so it runs
// anywhere), the foreign-CPU guard on a fake /proc (a directory of the test's own: the tree walk, a late fork, an exited
// child, a reaped child's cutime, a burner outside the tree), the platform switch to the load guard, the tally a suite
// returns, the tally of attempts that started quiet, and the exit code of a shard whose failures were all BUSY.
//   node test/t_perf_busy.js
const fs = require('fs'), os = require('os'), path = require('path');
const { defaultLoadMax, quietWait, watchLoad, sectionLoad, attemptTally, shardExit, guardKind, guardWait, sectionGuard, guardTally,
  foreignMeter, FOREIGN_MAX } = require('../ci/perf_busy.js');
const { notJudged } = require('../ci/browser_no_check.js');
let n = 0, fails = 0;
const ok = (name, c, info) => {
  n++;
  if (!c) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); }
};

// a machine whose 1-minute load follows `loads` (the last value stays), a clock that only sleep() moves
function machine(loads) {
  const m = { t: 0, reads: 0, slept: [], logs: [], tops: 0 };
  m.load = () => loads[Math.min(m.reads++, loads.length - 1)];
  m.clock = () => m.t;
  m.sleep = async (ms) => { m.slept.push(ms); m.t += ms; };
  m.top = () => { m.tops++; return '99.0 com.example.build'; };
  m.log = (l) => m.logs.push(l);
  return m;
}
const noTicks = () => () => {};   // a watch's timer that never fires: the section is read at its two ends only
const wait = (m, extra) => quietWait(Object.assign(
  { load: m.load, clock: m.clock, sleep: m.sleep, top: m.top, log: m.log, limit: 4.5, pollMs: 1000, maxWaitMs: 10000,
    every: noTicks },
  extra));

// a section's watch with a timer the test fires by hand: tick() is one sample interval of the section
function timer() {
  const t = { fns: [], stopped: 0, ms: [] };
  t.every = (fn, ms) => { t.fns.push(fn); t.ms.push(ms); return () => { t.stopped++; }; };
  t.tick = () => t.fns[t.fns.length - 1]();
  return t;
}
// run #3970's section (fm8: 3.74 at the start, a lint run in between, 3.17 at the end; limit 4) and read what the end reads
async function lintInBetween(every) {
  const m = machine([3.74, 3.9, 5.2, 4.6, 3.17]);
  const t = timer();
  const r = await wait(m, { limit: 4, every: every || t.every });
  // the section: a sample per interval while it runs (the watch's own timer), then the suite's reading at its end
  if (!every) { t.tick(); t.tick(); t.tick(); }
  return { r, end: sectionLoad(), m, t };
}


// a fake /proc: /stat's first line and each process's /<pid>/stat, rewritten by write(); a clock the test moves. HZ 100,
// so a core busy for one second is 100 jiffies. busy() adds jiffies to /stat: user, system, irq and softirq are busy,
// iowait and steal are not (each grows by as much again, and must not count)
function fakeProc() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fakeproc-'));
  const P = { root, t: 0, cpu: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], ps: new Map() };
  P.clock = () => P.t;
  P.busy = (j) => { P.cpu[0] += j / 2; P.cpu[2] += j / 4; P.cpu[5] += j / 8; P.cpu[6] += j / 8; P.cpu[4] += j; P.cpu[7] += j; };
  // a process: its comm holds spaces and parentheses, as Chrome's do; v = [utime, stime, cutime, cstime]
  P.proc = (pid, ppid, start, v) => P.ps.set(pid, { ppid, start, v: v.slice() });
  P.run = (pid, j) => { const x = P.ps.get(pid); x.v[0] += j; P.busy(j); };
  P.reap = (pid) => { const c = P.ps.get(pid), p = P.ps.get(c.ppid); p.v[2] += c.v[0] + c.v[2]; p.v[3] += c.v[1] + c.v[3]; P.ps.delete(pid); };
  P.write = () => {
    fs.writeFileSync(path.join(root, 'stat'), `cpu  ${P.cpu.join(' ')}\ncpu0 0 0 0 0 0 0 0 0 0 0\n`);
    for (const d of fs.readdirSync(root)) if (/^\d+$/.test(d) && !P.ps.has(+d)) fs.rmSync(path.join(root, d), { recursive: true });
    for (const [pid, x] of P.ps) {
      fs.mkdirSync(path.join(root, String(pid)), { recursive: true });
      const f = ['S', x.ppid, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...x.v, 20, 0, 1, 0, x.start, 0, 0];
      fs.writeFileSync(path.join(root, String(pid), 'stat'), `${pid} (chrome (gpu) x) ${f.join(' ')}\n`);
    }
  };
  P.meter = () => { P.write(); return foreignMeter({ root, roots: [100], hz: 100, clock: P.clock }); };
  // one second: each [pid, jiffies] runs, then the meter samples
  P.second = (m, runs) => { for (const [pid, j] of runs) P.run(pid, j); P.t += 1000; P.write(); m.sample(); };
  P.read = (m) => { P.write(); return +m.read().toFixed(3); };
  return P;
}
// the suite's tree: the daemon (100), Chrome (101) and its GPU process (102), which has run before the section; init (1)
// and a process of another session (200, a burner when it runs)
function machineTree() {
  const P = fakeProc();
  P.proc(1, 0, 1, [0, 0, 0, 0]);
  P.proc(100, 1, 10, [500, 100, 40, 10]);
  P.proc(101, 100, 20, [900, 300, 0, 0]);
  P.proc(102, 101, 30, [4000, 700, 0, 0]);
  P.proc(200, 1, 5, [0, 0, 0, 0]);
  return P;
}
(async () => {
  ok('defaultLoadMax: max(4, 0.45 x cores): 4.5 on the 10-core Mac, 4 on 4 cores',
    defaultLoadMax(10) === 4.5 && defaultLoadMax(4) === 4 && defaultLoadMax(32) === 14.4);

  // a quiet machine: no wait, the load is logged once, no process list
  let m = machine([1.2]);
  let r = await wait(m);
  ok('quiet: returns at once',
    r.quiet && r.waitedMs === 0 && m.slept.length === 0 && r.before === 1.2 && r.after === 1.2, r);
  ok('quiet: logs the load before, not the processes',
    m.logs.length === 1 && /before the pass: 1\.2/.test(m.logs[0]) && m.tops === 0, m.logs);

  // a busy machine that calms down: waits poll by poll, logs the load before and after and the busiest processes
  m = machine([75.8, 75.8, 40, 12, 3.1]);
  r = await wait(m);
  ok('busy then quiet: waits until the load is under the limit',
    r.quiet && r.before === 75.8 && r.after === 3.1 && m.slept.length === 3, { r, slept: m.slept });
  ok('busy then quiet: logs before, the busiest processes and after',
    /before the pass: 75\.8/.test(m.logs[0]) && /busiest processes/.test(m.logs[1]) &&
    m.logs[1].includes('com.example.build') && /after waiting 3 s: 3\.1/.test(m.logs[2]) && m.logs.length === 3, m.logs);

  // a machine that never calms down: gives up after maxWaitMs, says so, and lists the processes again
  m = machine([30]);
  r = await wait(m);
  ok('never quiet: stops at the limit of the wait',
    !r.quiet && r.waitedMs === 10000 && m.slept.length === 10, { r, slept: m.slept.length });
  ok('never quiet: says the units that start busy are marked',
    m.logs.some((l) => /still over 4\.5.*BUSY/.test(l)) && m.tops === 2, m.logs);

  // the limit is strict: a load equal to it is busy
  m = machine([4.5, 4.5, 4.4]);
  r = await wait(m);
  ok('a load equal to the limit is busy', r.before === 4.5 && r.quiet && m.slept.length === 1, { r, slept: m.slept });

  // a section's watch (#3970): the load is read during the section, so a busy spell in between marks it loaded
  let q = await lintInBetween();
  ok('a section: quiet at its start, a lint run in between, quiet again at its end: the end reading is the peak, over the limit',
    q.r.quiet && q.r.after === 3.74 && q.end === 5.2 && q.end >= 4, q);
  ok('a section: the peak is the largest sample, not the last', (() => {
    const w = watchLoad({ from: 3.74, load: (() => { const l = [5.2, 4.6, 3.17]; return () => l.shift(); })(), every: (fn) => { fn(); fn(); fn(); return () => {}; } });
    return w.peak === 5.2;
  })(), 'peak');
  ok('a section: sampled every sampleMs, 1 s by default', q.t.ms[0] === 1000 &&
    (await (async () => { const t = timer(); await wait(machine([1]), { every: t.every, sampleMs: 250 }); return t.ms[0] === 250; })()), q.t.ms);
  ok('a section that stayed quiet reads under the limit',
    await (async () => { const m = machine([3.1, 3.4, 3.2, 3.3]); const t = timer(); await wait(m, { limit: 4, every: t.every }); t.tick(); t.tick(); return sectionLoad() < 4; })());
  // the next quietWait begins a new section: the watch of the last one stops and its peak is not carried over
  const t2 = timer();
  await wait(machine([2.0]), { limit: 4, every: t2.every });
  ok('a section: the next quietWait stops the last watch and starts its own', t2.stopped === 0 && t2.fns.length === 1, t2);
  await wait(machine([1.0]), { limit: 4, every: t2.every });
  ok('a section: the next quietWait stops the last watch and its peak is not carried over', t2.stopped === 1 && sectionLoad() === 1.0, { stopped: t2.stopped, now: sectionLoad() });
  // the mutant that reads the section at its two ends only (no sample in between): the fm8 section reads as quiet (3.17 under
  // the limit), so the row above, which needs the peak over the limit, is red on it
  const mu = await lintInBetween(noTicks);
  ok('mutant: reading the section at its two ends only judges the lint run quiet (3.74 and 3.17 under 4), so the row above goes red',
    mu.r.after < 4 && mu.end < 4 && !(mu.end >= 4), mu);


  // the foreign-CPU guard on a fake /proc
  {
    // the own tree alone, 2.5 cores of it (llvmpipe's threads) over 4 s, a burner idle: foreign 0
    let P = machineTree(), m = P.meter();
    for (let i = 0; i < 4; i++) P.second(m, [[102, 200], [101, 30], [100, 20]]);
    let f = P.read(m);
    ok('foreign: the own tree alone, 2.5 cores of it, reads 0 foreign (the tree\'s own load is not foreign)', f === 0, f);
    ok('foreign: the tree is the root and every descendant, walked by ppid; init and another session\'s process are not in it',
      JSON.stringify(m.members().sort()) === '[100,101,102]', m.members());

    // a burner outside the tree, one core: foreign 1
    P = machineTree(); m = P.meter();
    for (let i = 0; i < 4; i++) P.second(m, [[102, 200], [200, 100]]);
    f = P.read(m);
    ok('foreign: a 1-core burner outside the tree beside 2 cores of the tree reads 1 foreign core', f === 1, f);

    // a late fork: Chrome starts a renderer (103) after the section began, and it works 1.5 cores: still 0 foreign
    P = machineTree(); m = P.meter();
    P.second(m, [[102, 100]]);
    P.proc(103, 101, 400, [0, 0, 0, 0]);
    for (let i = 0; i < 3; i++) P.second(m, [[103, 150], [102, 100]]);
    f = P.read(m);
    ok('foreign: a process Chrome forks after the section began is in the tree from the next sample: 0 foreign', f === 0 && m.members().includes(103), { f, members: m.members() });

    // a child that forks and works between two samples, then is reaped by its member parent before the next: its time
    // is in the parent's cutime + cstime alone
    P = machineTree(); m = P.meter();
    P.second(m, [[102, 100]]);
    P.proc(104, 101, 500, [0, 0, 0, 0]); P.run(104, 80); P.reap(104);
    P.second(m, [[102, 100]]);
    f = P.read(m);
    ok('foreign: a child that lived and was reaped between two samples counts through its parent\'s cutime: 0 foreign', f === 0, f);

    // a child that ran before the section, works in it, and exits and is reaped after its last sample: its time after
    // that sample is in its parent's cutime, its time before the section is not counted
    P = machineTree(); m = P.meter();
    P.second(m, [[102, 100]]);
    P.second(m, [[102, 100]]);
    P.run(102, 70); P.reap(102);
    P.second(m, []);
    P.second(m, [[101, 50]]);
    f = P.read(m);
    ok('foreign: a child that ran before the section and is reaped mid-section by a member: only its time in the section counts, 0 foreign', f === 0, f);

    // a member whose parent exited (it goes to init), then exits: reaped by init, it counts as of its last sample, and
    // its time after that sample reads foreign (a slight overestimate of foreign: the safe side)
    P = machineTree(); m = P.meter();
    P.proc(105, 102, 600, [0, 0, 0, 0]);
    P.second(m, [[105, 100]]);
    P.ps.get(105).ppid = 1;
    P.second(m, [[105, 100]]);
    P.run(105, 40); P.reap(105);
    P.second(m, []);
    f = P.read(m);
    ok('foreign: an orphan reaped by init counts as of its last sample: what it ran after reads foreign, 40 jiffies over 3 s', f === +(40 / 300).toFixed(3), f);

    // iowait and steal grow as much as busy and are not busy (fakeProc adds them): the burner reads 1, not 3
    ok('foreign: iowait and steal are not busy (they grew with every jiffy above and nothing read them)', P.cpu[4] > 0 && P.cpu[7] > 0);

    // the platform switch: /proc/stat on the fake root is the foreign guard; a root without it is the load guard
    ok('guardKind: a root with /stat takes the foreign-CPU guard, one without takes the load guard (mac-gpu, Windows)',
      guardKind(P.root) === 'foreign' && guardKind(path.join(P.root, 'none')) === 'load');

    // guardWait and sectionGuard on the fake /proc: a burner at the start is waited out; the section judged on foreign
    // cores, with the 1-min load (high: the tree's own) kept beside them
    P = machineTree();
    let burn = 3;
    const sleepP = async (ms) => { P.run(102, 250); if (burn-- > 0) P.run(200, 100); P.t += ms; P.write(); };
    P.write();
    const w = await guardWait({ proc: { root: P.root, roots: [100], hz: 100 }, clock: P.clock, sleep: sleepP, pollMs: 1000, maxWaitMs: 10000,
      load: () => 4.2, every: noTicks });
    for (let i = 0; i < 3; i++) await sleepP(1000);
    let g = sectionGuard();
    ok('guardWait (foreign): waits while a burner runs, until a poll reads under FOREIGN_MAX', w.guard === 'foreign' && w.before === 1 && w.after === 0 && w.quiet && w.waitedMs === 4000, w);
    ok('sectionGuard (foreign): 2.5 cores of the tree and a 1-min load of 4.2, over the load guard\'s limit on 4 cores (4): quiet, on foreign 0',
      g.guard === 'foreign' && g.quiet && g.foreign === 0 && g.load === 4.2 && 4.2 >= defaultLoadMax(4) && g.limit === FOREIGN_MAX && /foreign CPU 0 cores/.test(g.note), g);
    // one burner core through the section: busy, and the noCheck line names the guard, the reading and the limit
    await guardWait({ proc: { root: P.root, roots: [100], hz: 100 }, clock: P.clock, sleep: sleepP, pollMs: 1000, maxWaitMs: 10000, load: () => 4.2, every: noTicks });
    for (let i = 0; i < 3; i++) { P.run(200, 100); await sleepP(1000); }
    g = sectionGuard();
    ok('sectionGuard (foreign): a 1-core burner in the section: busy, and the line names the foreign-CPU guard, the reading and the limit',
      !g.quiet && g.foreign === 1 && /^the foreign-CPU guard: foreign CPU 1 cores over the section \(limit [\d.]+\), 1-min load 4\.2, not under the limit$/.test(g.why), g);
    // a reading for a row whose bar does not hold on this renderer is not tallied
    sectionGuard({ timed: false });
    let t = guardTally();
    ok('guardTally: the timed readings, judged or not, each with its foreign cores and load', t.guard === 'foreign' && t.read === 2 && t.judged === 1
      && t.readings[0].quiet && !t.readings[1].quiet && t.readings[1].foreign === 1 && t.readings[1].load === 4.2, t);
    ok('notJudged: a suite with one of its two readings judged is judged', !notJudged({ guard: t }));
    ok('notJudged: a suite whose every timed reading went to noCheck is not judged (never a pass on an empty sample)',
      notJudged({ guard: { guard: 'foreign', read: 2, judged: 0, readings: [] } }));
    ok('notJudged: a suite with no timed reading (another renderer, or no guard) is not reported as not judged',
      !notJudged({ guard: { read: 0, judged: 0 } }) && !notJudged({ pass: true }) && !notJudged(null));

    // the wait reads the machine since the last section's reading: quiet since then, the section starts at once (no
    // sleep: a scene that holds its page for its wait must not sit a poll first); busy since then, it polls
    let slept = 0;
    const sleepQ = async (ms) => { slept += ms; P.run(102, 250); P.t += ms; P.write(); };
    for (let i = 0; i < 2; i++) { P.run(102, 250); P.t += 1000; }
    P.write();
    let pw = await guardWait({ proc: { root: P.root, roots: [100], hz: 100 }, clock: P.clock, sleep: sleepQ, pollMs: 1000, maxWaitMs: 10000, load: () => 4.2, every: noTicks });
    ok('guardWait (foreign): quiet since the last section\'s reading (2 s, the tree alone): the section starts at once, no poll slept',
      pw.quiet && pw.before === 0 && pw.waitedMs === 0 && slept === 0, { pw, slept });
    sectionGuard({ timed: false });
    for (let i = 0; i < 2; i++) { P.run(102, 250); P.run(200, 100); P.t += 1000; }
    P.write();
    pw = await guardWait({ proc: { root: P.root, roots: [100], hz: 100 }, clock: P.clock, sleep: sleepQ, pollMs: 1000, maxWaitMs: 10000, load: () => 4.2, every: noTicks });
    ok('guardWait (foreign): a burner since the last section\'s reading: it polls until a poll reads quiet',
      pw.quiet && pw.before === 1 && pw.after === 0 && slept === 1000 && pw.waitedMs === 1000, { pw, slept });

    // the load guard, where there is no /proc: quietWait under the load limit and the section's peak, unchanged
    const lm = machine([4.6, 4.6, 4.2, 4.2, 4.7]);
    const lw = await guardWait({ proc: { root: path.join(P.root, 'none') }, load: lm.load, clock: lm.clock, sleep: lm.sleep, top: lm.top, limit: 4.5, pollMs: 1000, maxWaitMs: 10000, every: noTicks });
    g = sectionGuard();
    ok('guardWait (load): no /proc takes the load guard, quietWait under its limit (4.5 on the 10-core Mac)', lw.guard === 'load' && lw.before === 4.6 && lw.after === 4.2 && lw.quiet && lw.waitedMs === 1000, lw);
    ok('sectionGuard (load): judged on the section\'s peak load, the line names the load guard', g.guard === 'load' && g.foreign === null && !g.quiet && g.load === 4.7
      && /^the load guard: 1-min load 4\.7 over the section \(limit 4\.5\)/.test(g.why), g);
    const lm2 = machine([4.4, 4.6]);
    await guardWait({ proc: null, load: lm2.load, clock: lm2.clock, sleep: lm2.sleep, top: lm2.top, limit: 4.5, every: noTicks });
    g = sectionGuard({ startOnly: true });
    ok('sectionGuard (load, startOnly): judged on the section\'s first reading alone, at or under the limit', g.quiet && /4\.4 at the section's start/.test(g.note), g);
    g = sectionGuard({ busy: true });
    ok('sectionGuard (busy): a caller that reads the section as busy gets no check, and the line says so', !g.quiet && /read as busy by the caller/.test(g.why), g);
    fs.rmSync(P.root, { recursive: true, force: true });
  }

  // the attempts of a metric: a pass that started busy (BUSY) is none, a pass that did not measure it is none
  const row = (metric, status) => ({ metric, status });
  const perPass = [[row('a.f', 'BUSY'), row('b.f', 'FAIL')], [row('a.f', 'FAIL')],
    [row('a.f', 'PASS'), row('b.f', 'FAIL')], [row('a.f', 'FAIL')]];
  ok('attemptTally: BUSY passes are no attempts',
    JSON.stringify(attemptTally(perPass, 'a.f')) === '{"n":3,"fails":2}', attemptTally(perPass, 'a.f'));
  ok('attemptTally: a pass without the metric is none',
    JSON.stringify(attemptTally(perPass, 'b.f')) === '{"n":2,"fails":2}', attemptTally(perPass, 'b.f'));
  ok('attemptTally: no pass has it', JSON.stringify(attemptTally(perPass, 'c.f')) === '{"n":0,"fails":0}');

  // the exit code: a counted failure is 1 (red is red), BUSY failures alone are 3 (invalid), nothing is 0
  ok('shardExit: a clean red', shardExit(1, 0) === 1 && shardExit(2, 3) === 1);
  ok('shardExit: only BUSY failures is invalid: machine busy (3)', shardExit(0, 2) === 3);
  ok('shardExit: nothing failed', shardExit(0, 0) === 0);

  console.log(`${n - fails}/${n} passed`);
  process.exit(fails ? 1 : 0);
})();
