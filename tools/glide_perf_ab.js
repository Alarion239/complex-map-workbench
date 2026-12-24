#!/usr/bin/env node
'use strict';
// Glide frame times of two builds, paired (#4027): tools/glide_perf.js run on a reference build (A) and this one (B), in
// rounds of three fresh browsers, A, B and A again (B between its two A runs, so that a drift of the machine over a round
// moves both sides alike), so that each round holds an A/B pair and an A/A pair read on the same quiet machine. For a change that may cost GPU time in a glide's
// frames (a pass drawn with blending, which reads the target on every sample).
//
//   node tools/glide_perf_ab.js [--ref COMMIT | --ref-dist DIR] [--dist DIR] [--scenes a,b] [--rounds N] [--reps N]
//                               [--dpr N] [--out FILE]
//
// --ref COMMIT  side A, built in a worktree under .ci/ (ci/reference.js); default origin/claude/funny-darwin-l5uis3.
//               --ref-dist DIR: a built one instead
// --dist DIR    side B (default the checkout's dist/: python3 build.py first)
// --scenes      tools/glide_perf.js's scenes (default pull,def)
// --rounds N    rounds of A, B, A (default 5); --reps, --dpr: glide_perf's (default 3 and 1), --sync 1 throughout
// --out FILE    every run's frame ms per scene, the pairs, the verdict and the 1/5/15-minute load at start and end, as JSON
// A run's number per scene is its frame ms: the median over every frame its measured glides drew of the main thread's ms
// plus the 1-px sync's (glide_perf's seq). Per round, the A/B difference is B minus the mean of the round's two A runs, and
// the A/A difference is the second A run minus the first. The rule, per scene: the median A/B difference is at most
// 2 x the sample SD of the A/A differences, over at least MIN_ROUNDS rounds with no run in error. Exit 1 on a fail, 2 on a
// setup problem. verdict(rounds) is the rule, exported for test/t_glide_perf_ab.js; the run is the module's main.
// Its timings are only comparable on a quiet machine (glide_perf's header): run nothing else on it meanwhile.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const MIN_ROUNDS = 5, SD_TIMES = 2;

const median = (l) => { const s = l.slice().sort((a, b) => a - b), h = s.length >> 1; return s.length ? (s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2) : NaN; };
const sd = (l) => { if (l.length < 2) return NaN; const m = l.reduce((a, b) => a + b, 0) / l.length; return Math.sqrt(l.reduce((a, x) => a + (x - m) * (x - m), 0) / (l.length - 1)); };
// a glide_perf --out file's frame ms for scene key: null when the scene failed or drew no frame
const frameMs = (res, key) => {
  const s = res && res[key];
  const all = s && !s.error && Array.isArray(s.seq) ? s.seq.flat() : [];
  return all.length ? median(all) : null;
};
// the rule over rounds [{ a1, b, a2 }] of one scene (frame ms, null for a run in error) -> { pass, ab, aa, sd, n, why }
function verdict(rounds) {
  const ok = rounds.filter((r) => [r.a1, r.b, r.a2].every((x) => typeof x === 'number' && x === x));
  const ab = ok.map((r) => r.b - (r.a1 + r.a2) / 2), aa = ok.map((r) => r.a2 - r.a1);
  const out = { n: ok.length, ab: median(ab), sd: sd(aa), aa };
  if (ok.length < rounds.length) return Object.assign(out, { pass: false, why: `${rounds.length - ok.length} round(s) with a run in error` });
  if (ok.length < MIN_ROUNDS) return Object.assign(out, { pass: false, why: `${ok.length} rounds, fewer than ${MIN_ROUNDS}` });
  const pass = out.ab <= SD_TIMES * out.sd;
  return Object.assign(out, { pass, why: pass ? '' : `the median A/B difference ${out.ab.toFixed(2)} ms is over ${SD_TIMES} x the A/A SD ${out.sd.toFixed(2)} ms` });
}
// one glide_perf run of dist -> its --out JSON (null when it wrote none)
function perfRun(dist, label, o, tmp) {
  const out = path.join(tmp, `${label}.json`);
  const args = [path.join(ROOT, 'tools', 'glide_perf.js'), '--dist', dist, '--scenes', o.scenes.join(), '--reps', String(o.reps), '--dpr', String(o.dpr), '--sync', '1', '--label', label, '--out', out];
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 26 });
  process.stdout.write(r.stdout || '');
  return fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
}
function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const o = { scenes: opt('scenes', 'pull,def').split(','), reps: +opt('reps', '3'), dpr: +opt('dpr', '1') };
  const P = require('./glide_perf.js');
  for (const s of o.scenes) if (!P.RUNS[s]) throw new Error(`no scene ${s}`);
  const nRounds = +opt('rounds', '5');
  const distB = path.resolve(opt('dist', path.join(ROOT, 'dist')));
  const distA = opt('ref-dist', null) ? path.resolve(opt('ref-dist')) : require('../ci/reference.js').buildReference(opt('ref', 'origin/claude/funny-darwin-l5uis3')).dist;
  for (const d of [distA, distB]) if (!fs.existsSync(path.join(d, 'test.html'))) throw new Error(`no test.html in ${d}: run python3 build.py`);
  const load0 = os.loadavg();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'glide_perf_ab-'));
  const rounds = Object.fromEntries(o.scenes.map((s) => [s, []]));
  for (let i = 0; i < nRounds; i++) {
    const a1 = perfRun(distA, `A${i}a`, o, tmp), b = perfRun(distB, `B${i}`, o, tmp), a2 = perfRun(distA, `A${i}b`, o, tmp);
    for (const s of o.scenes) rounds[s].push({ a1: frameMs(a1, s), b: frameMs(b, s), a2: frameMs(a2, s) });
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  let bad = 0;
  const res = { meta: { distA, distB, rounds: nRounds, reps: o.reps, dpr: o.dpr, load: { start: load0, end: os.loadavg() } }, scenes: {} };
  for (const s of o.scenes) {
    const v = res.scenes[s] = Object.assign(verdict(rounds[s]), { rounds: rounds[s] });
    if (!v.pass) bad++;
    console.log(`${v.pass ? 'PASS' : 'FAIL'} ${s}: median A/B ${v.ab.toFixed(2)} ms, A/A SD ${v.sd.toFixed(2)} ms over ${v.n} rounds${v.why ? ` (${v.why})` : ''}`);
  }
  if (opt('out', null)) fs.writeFileSync(opt('out'), JSON.stringify(res, null, 1));
  process.exit(bad ? 1 : 0);
}
module.exports = { verdict, frameMs, MIN_ROUNDS, SD_TIMES };
if (require.main === module) { try { main(); } catch (e) { console.error(e); process.exit(2); } }
