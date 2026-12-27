'use strict';
// The loaded-machine guard of the paired perf gate (ci/perf_shard.js; ci/README.md, Perf on a loaded machine): a
// reading taken while something else runs on the machine says nothing about the code, so each pass waits for a quiet
// machine, and what still ran busy is marked BUSY by test/regress/compare_perf.py and counted by no verdict.
//   defaultLoadMax(cores)    -> the 1-minute load above which a machine is busy: max(4, 0.45 x cores), as in run.js
//   topProcesses()           -> the busiest processes at the time of the call, as text (ps; macOS and Linux forms), ''
//                               when ps fails
//   quietWait(opts)          -> waits until the 1-minute load is under `limit`, at most `maxWaitMs`; logs the load
//                               before and after and, when busy, the busiest processes; resolves { before, after,
//                               waitedMs, quiet }, and starts the timed section's watch (sectionLoad). opts: limit,
//                               and the ones with defaults: load() (os.loadavg()[0]), maxWaitMs (5 min), pollMs (5 s),
//                               sleep(ms), clock() (ms), top(), log(line), sampleMs (1 s), every(fn, ms) (setInterval)
//   sectionLoad()            -> the largest 1-minute load read since the last quietWait returned: its `after`, a
//                               sample every sampleMs while the section ran, and one now. A section judged quiet at its
//                               start and its end alone misses a busy spell between them (a lint run: #3970), so a
//                               suite reads this at the end of its timed section where it read the load
//   watchLoad(opts)          -> the watch itself: { peak, sample(), stop() }; opts: from (the first reading), load(),
//                               sampleMs, every(fn, ms) -> stop()
//   attemptTally(perPass, m) -> { n, fails } for metric m over the rows of each pass (compare_perf.py's rows): the
//                               passes that measured it and did not start busy, and those where it FAILED
//   shardExit(fails, busy)   -> the shard's exit code: 1 when a metric failed, 3 when nothing counted as failed but a
//                               FAIL is BUSY (invalid: machine busy), 0 otherwise
// The guard of the browser suites' timed rows: which guard judges is the platform's (guardKind), and a suite reads it
// at the end of each judged section, the stretch from guardWait's return to that reading.
//   guardKind(root)          -> 'foreign' where /proc/stat is readable (Linux), else 'load' (mac-gpu, Windows)
//   guardWait(opts)          -> waits for a quiet machine and starts the judged section. The load guard: quietWait under
//                               the 1-minute load limit (opts.limit, defaultLoadMax by default). The foreign-CPU guard:
//                               reads foreign cores since the last section's reading when that spans a poll, else over a
//                               poll (pollMs), then over each poll until under FOREIGN_MAX, at most maxWaitMs. Requiring
//                               the module starts no meter: the first guardWait polls, and each sectionGuard starts the
//                               meter the next guardWait reads.
//                               Resolves { guard, before, after, waitedMs, quiet }. opts as quietWait's, and proc
//                               ({ root, roots, hz }, the foreign meter's; null takes the load guard anywhere)
//   sectionGuard(opts)       -> reads the section up to now: { guard, quiet, foreign (cores, null under the load guard),
//                               load (the 1-minute load's peak, kept beside foreign cores to compare the two), limit,
//                               why (a noCheck line's reason, which names the guard), note (the reading, judged or not) }.
//                               opts.timed (default true): false where the row's bar does not hold on this renderer;
//                               such a reading is not tallied. opts.startOnly: the load guard judges the section's first
//                               reading alone, at or under its limit (steps_standin_zoom's gross rows). opts.busy: the
//                               section reads busy whatever the guard reads (a hand check of a suite's noCheck path)
//   guardTally()             -> { guard, limit, read, judged, readings }: the timed readings since the daemon started. A
//                               suite returns it as `guard`, and ci/browser.js reports a suite whose every reading went
//                               to noCheck as not judged (ci/browser_no_check.js's notJudged), never as a pass
//   foreignMeter(opts)       -> { sample(), read(), members() }: foreign cores since the meter was made (below). opts:
//                               root ('/proc'), roots ([process.pid]), hz (getconf CLK_TCK), clock() (ms)
//   FOREIGN_MAX              -> the foreign cores at and over which a section is busy (its calibration: ci/README.md,
//                               Perf on a loaded machine)
//
// The 1-minute-load guard (quietWait, sectionLoad) still judges steps_glide_all_skip, steps_rest_reach,
// steps_glide_far_marks, steps_pre_retry, steps_rest_front and steps_sphere_copies_mask (on the integration head, not on
// this branch); they return no `guard` reading, so notJudged never sees them (follow-up: #4210).
//
// Foreign cores. On the 4-core llvmpipe runner the suite's own llvmpipe threads lift the 1-minute load to 2.4-3.1 on a
// quiet machine, so the load cannot tell quiet from disturbed (#4068). Foreign cores are the CPU spent outside the
// suite's own process tree over the section:
//   foreign = (Δ busy jiffies of /proc/stat - Δ jiffies of the own tree) / (Δ wall seconds x HZ)
// Busy is user, nice, system, irq and softirq: idle, iowait and steal are not busy, and guest and guest_nice are inside
// user and nice already. Some irq and softirq time is the tree's own (the CDP pipe, the page's requests), so foreign
// reads a little high; it is not corrected.
// The own tree: the roots (the daemon that runs the suite) and every descendant (Chrome and its processes), walked again
// by ppid at every sample, since Chrome forks late. A member counts utime + stime + cutime + cstime (the time of the
// children it has reaped) less what it had when the section began (0 for one born in it). One that exits counts as of
// its last sample; once a member has reaped it, all of its time is in that parent's cutime + cstime, so it then counts
// only less its base. A member stays one when its parent exits.
const os = require('os');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const MAX_WAIT_MS = 5 * 60 * 1000;
const POLL_MS = 5000;
const TOP_LINES = 8;

const SAMPLE_MS = 1000;

const defaultLoadMax = (cores) => Math.max(4, cores * 0.45);

// a repeating call that never keeps the process alive
const everyMs = (fn, ms) => {
  const t = setInterval(fn, ms);
  if (t.unref) t.unref();
  return () => clearInterval(t);
};

function watchLoad({ from, load = () => os.loadavg()[0], sampleMs = SAMPLE_MS, every = everyMs } = {}) {
  const w = { peak: from === undefined ? load() : from };
  w.sample = () => (w.peak = Math.max(w.peak, load()));
  w.stop = every(w.sample, sampleMs);
  return w;
}

// the watch of the section that began when the last quietWait returned
let section = null;

function sectionLoad() {
  return section ? section.sample() : os.loadavg()[0];
}

function topProcesses() {
  // macOS: ps -r sorts by CPU; Linux (procps): --sort=-pcpu
  for (const sort of ['-r', '--sort=-pcpu']) {
    const r = spawnSync('ps', ['-Ao', 'pcpu,comm', sort], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout) return r.stdout.split('\n').slice(0, TOP_LINES).join('\n');
  }
  return '';
}

async function quietWait({ load = () => os.loadavg()[0], limit, maxWaitMs = MAX_WAIT_MS, pollMs = POLL_MS,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)), clock = Date.now, top = topProcesses, log = console.log,
  sampleMs = SAMPLE_MS, every = everyMs }) {
  const t0 = clock(), before = load();
  const begin = (after) => {
    if (section) section.stop();
    section = watchLoad({ from: after, load, sampleMs, every });
  };
  log(`load before the pass: ${before.toFixed(1)} (quiet under ${limit})`);
  if (before < limit) { begin(before); return { before, after: before, waitedMs: 0, quiet: true }; }
  log(`busy; the busiest processes:\n${top()}`);
  while (load() >= limit && clock() - t0 < maxWaitMs) await sleep(pollMs);
  const after = load(), waitedMs = clock() - t0, quiet = after < limit;
  const still = quiet ? '' : ` (still over ${limit}; the units that start busy are marked BUSY)`;
  log(`load after waiting ${(waitedMs / 1000).toFixed(0)} s: ${after.toFixed(1)}${still}`);
  if (!quiet) log(`the busiest processes:\n${top()}`);
  begin(after);
  return { before, after, waitedMs, quiet };
}

const FOREIGN_MAX = 0.25;
const PROC = '/proc';

const guardKind = (root = PROC) => (fs.existsSync(path.join(root, 'stat')) ? 'foreign' : 'load');

let HZ = null;
const clockTicks = () => {
  if (HZ === null) {
    const r = spawnSync('getconf', ['CLK_TCK'], { encoding: 'utf8' });
    HZ = (r.status === 0 && +r.stdout) || 100;
  }
  return HZ;
};

// /proc/stat's busy jiffies over all cores, and each process's { ppid, start, v: utime + stime + cutime + cstime }
function procBusy(root) {
  const f = fs.readFileSync(path.join(root, 'stat'), 'utf8').split('\n')[0].trim().split(/\s+/).slice(1).map(Number);
  return f[0] + f[1] + f[2] + f[5] + f[6];
}
function procTable(root) {
  const t = new Map();
  for (const d of fs.readdirSync(root)) {
    if (!/^\d+$/.test(d)) continue;
    let s;
    try { s = fs.readFileSync(path.join(root, d, 'stat'), 'utf8'); } catch (e) { continue; }
    // (the fields after the command's closing parenthesis: the command may hold spaces and parentheses)
    const f = s.slice(s.lastIndexOf(')') + 2).trim().split(/\s+/);
    t.set(+d, { ppid: +f[1], start: +f[19], v: +f[11] + +f[12] + +f[13] + +f[14] });
  }
  return t;
}

// the own tree's jiffies since its first sample
function ownTree(read, roots) {
  const m = new Map();
  let first = true, gone = 0;
  const sample = () => {
    const t = read();
    const ended = [...m.keys()].filter((pid) => { const p = t.get(pid); return !p || p.start !== m.get(pid).start; });
    for (const pid of ended) {
      const x = m.get(pid);
      gone += m.has(x.ppid) ? -x.base : x.v - x.base;
    }
    for (const pid of ended) m.delete(pid);
    for (const [pid, x] of m) { const p = t.get(pid); x.v = p.v; x.ppid = p.ppid; }
    const add = (pid, p) => m.set(pid, { start: p.start, ppid: p.ppid, base: first ? p.v : 0, v: p.v });
    for (const r of roots) if (!m.has(r) && t.has(r) && first) add(r, t.get(r));
    for (let grew = true; grew;) {
      grew = false;
      for (const [pid, p] of t) if (!m.has(pid) && m.has(p.ppid)) { add(pid, p); grew = true; }
    }
    first = false;
  };
  const own = () => { let s = gone; for (const x of m.values()) s += x.v - x.base; return s; };
  return { sample, own, members: () => [...m.keys()] };
}

function foreignMeter({ root = PROC, roots = [process.pid], hz = clockTicks(), clock = Date.now } = {}) {
  const tree = ownTree(() => procTable(root), roots);
  const t0 = clock(), b0 = procBusy(root);
  tree.sample();
  return {
    sample: tree.sample,
    members: tree.members,
    read() {
      tree.sample();
      const s = (clock() - t0) / 1000;
      return s > 0 ? (procBusy(root) - b0 - tree.own()) / (hz * s) : 0;
    },
  };
}

// the judged section's guard: { kind, limit, meter (foreign), start (the load guard's first reading), proc, clock }, and
// the tally
let guard = null;
const tally = { guard: null, limit: null, read: 0, judged: 0, readings: [] };
// the foreign meter since the last section's reading: { key (its proc options), t, meter }, null before the first
// section's reading. guardWait reads it, so a machine quiet since then starts the section at once, as quietWait does: a
// poll of its own would put a second's sleep before every section, and a scene that holds its page for its wait moves on
// in it. The first guardWait has none and polls
let pre = null;
const preMeter = (proc, clock) => {
  pre = { key: JSON.stringify(proc || {}), t: clock(), meter: foreignMeter(Object.assign({ clock }, proc)) };
};

async function guardWait(o = {}) {
  const { maxWaitMs = MAX_WAIT_MS, pollMs = POLL_MS, sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    clock = Date.now, load = () => os.loadavg()[0], sampleMs = SAMPLE_MS, every = everyMs, proc } = o;
  if (proc === null || guardKind(proc && proc.root) === 'load') {
    const limit = o.limit === undefined ? defaultLoadMax(os.cpus().length) : o.limit;
    const r = await quietWait(Object.assign({ log: () => {} }, o, { limit }));
    guard = { kind: 'load', limit, start: r.after };
    return Object.assign({ guard: 'load' }, r);
  }
  const limit = FOREIGN_MAX, meter = () => foreignMeter(Object.assign({ clock }, proc));
  const t0 = clock(), poll = async () => { const m = meter(); await sleep(pollMs); return +m.read().toFixed(3); };
  // (the reading since the last section's, when it spans a poll at least; else a poll)
  const since = pre && pre.key === JSON.stringify(proc || {}) && t0 - pre.t >= pollMs;
  const before = since ? +pre.meter.read().toFixed(3) : await poll();
  let after = before;
  while (after >= limit && clock() - t0 < maxWaitMs) after = await poll();
  const m = meter();
  if (section) section.stop();
  section = watchLoad({ load: () => { m.sample(); return load(); }, sampleMs, every });
  guard = { kind: 'foreign', limit, meter: m, proc, clock };
  return { guard: 'foreign', before, after, waitedMs: clock() - t0, quiet: after < limit };
}

function sectionGuard({ timed = true, startOnly = false, busy = false } = {}) {
  if (!guard) guard = { kind: 'load', limit: defaultLoadMax(os.cpus().length), start: os.loadavg()[0] };
  const load = +sectionLoad().toFixed(2), { kind, limit } = guard;
  const foreign = kind === 'foreign' ? +guard.meter.read().toFixed(2) : null;
  if (kind === 'foreign') preMeter(guard.proc, guard.clock);
  const quiet = !busy && (kind === 'foreign' ? foreign < limit : startOnly ? guard.start <= limit : load < limit);
  const note = kind === 'foreign' ? `foreign CPU ${foreign} cores over the section (limit ${limit}), 1-min load ${load}`
    : `1-min load ${startOnly ? `${+guard.start.toFixed(2)} at the section's start` : `${load} over the section`} (limit ${limit})`;
  const why = `${kind === 'foreign' ? 'the foreign-CPU guard' : 'the load guard'}: ${note}, ${busy ? 'read as busy by the caller' : 'not under the limit'}`;
  if (timed) {
    Object.assign(tally, { guard: kind, limit });
    tally.read++;
    if (quiet) tally.judged++;
    tally.readings.push({ foreign, load, quiet });
  }
  return { guard: kind, quiet, foreign, load, limit, why, note };
}

const guardTally = () => JSON.parse(JSON.stringify(tally));

function attemptTally(perPass, metric) {
  let n = 0, fails = 0;
  for (const rows of perPass) {
    const r = rows.find((x) => x.metric === metric);
    if (!r || r.status === 'BUSY') continue;
    n++;
    if (r.status === 'FAIL') fails++;
  }
  return { n, fails };
}

const shardExit = (fails, busy) => (fails ? 1 : busy ? 3 : 0);

module.exports = { defaultLoadMax, topProcesses, quietWait, watchLoad, sectionLoad, attemptTally, shardExit, guardKind,
  guardWait, sectionGuard, guardTally, foreignMeter, FOREIGN_MAX };
