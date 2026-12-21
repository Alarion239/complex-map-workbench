#!/usr/bin/env node
'use strict';
// The rational ops' cost bars (#2558: the consultant's decisions 7899929157 and 7905421666, and the rows reviewer's rulings
// 7899940076 and 7905441159). tools/glide_perf.js's scenes rat, rat12 and rat16 (the rationals (z^d + z)/(z^2 + 2) of degree 12 and 16,
// by Aberth's roots up to InvOps.NEWT_RAT_MAX, and the degree-2 rational), lavapipe at dpr 1 with --sync 1 on an
// otherwise idle machine, each scene alone in its own browser with a fresh profile (glide_perf's), REPS glide pairs. A
// round runs each scene warm, on a shader cache (MESA_SHADER_CACHE_DIR) filled first by a run of each scene, and rat12
// and rat16 cold, each on an empty cache of its own; ROUNDS rounds, the scene order alternating.
// A run counts when the half-resolution governor drew most of its frames at half size (__cmwSteps().half.frames). A run
// it left at full size (about 4x the pixels: rat12's GPU p50 900 ms against 280; #3966) or a glide_perf failure is a
// miss, kept beside the round's files as <run>.miss<N>.json, and the run is tried again, TRIES tries in all; when they
// run out the tool stops with exit 2 and prints the command that resumes it. A resume (the same command, the same
// --out) keeps the runs that count and the misses, and gives each unfinished run TRIES fresh tries. A directory that
// keeps its misses holds MARK, written when a run starts in a directory with no rounds; one without it predates
// miss-keeping (a resume into it leaves it unmarked), and the verdict says its misses are not recorded.
// The verdict takes exactly ROUNDS rounds, or 2 x ROUNDS pooled from two directories (the press's one re-measure):
// - row 4, the frame, warm: rat16's GPU p50 (gpu50) over rat12's, the median of the rounds at most ROW4. A round over
//   ROW4_ROUND is reported on #2558 and does not fail; the largest round plus 2 SD is printed as a record;
// - the cold press: the median of rat16's cold first waits (firstWait) over the median of rat12's, the ratio of medians.
//   At most PRESS green; up to PRESS_MAX it lands with a report on #2558 (the round table and both medians); over it the
//   change is not ready, and may be measured once more and judged on both sets pooled. Both medians print beside
//   PRESS_LAST, the last pair posted on #2558, and rat16's over PRESS_ABS is reported there too. While PRESS_NOTE is set
//   the press verdict prints it (provisional: rat16's cold first wait spreads 1735 to 5430 ms over #2558's runs, with no
//   trend in time, and its cause is not found);
// - the anchor, a change that slows rat12 and rat16 together (row 4's ratio cannot see it): rat12's GPU p50 over rat's,
//   warm, the median at most ANCHOR.
// A bar on the median of n rounds is the median + 3 x the median's spread (1.2533 SD / sqrt n), rounded up to 0.01, and
// the verdict prints that bound for row 4 and the anchor. ANCHOR from #2558's six rounds: 5.9735 + 3 x 1.2533 x 0.5352 /
// sqrt 6 = 6.795, so 6.80; row 4's bound is 1.69, under the consultant's 1.70.
// It also prints the governor's misses, a line each, over MISSES per ROUNDS rounds failing (#3966, the governor's fix,
// sets MISSES to 0), and each counted run with more than FULL_NOTE full-size frames. Run it for a change to the RAT ops
// (InvOps.opRatN, GLSLRoots' RAT<n>), Aberth's sweep (GLSLRoots' aberthFns) or NEWT_ABERTH_IT (ci/README.md,
// CONTRIBUTING.md's review checklist). A bar is re-pinned only with a measurement posted on #2558; a change that makes
// rat12 faster may raise row 4's ratio when rat16's GPU p50 did not rise, by a paired check (at least 5 alternating pairs
// of rat16 on both builds, the median difference at most 0).
//   node tools/rat_bars.js [--rounds N] [--dist DIR] [--out DIR]    the rounds (ROUNDS by default), then the verdict
//   node tools/rat_bars.js --judge DIR[,DIR2]                        the verdict of rounds already made, pooled
// Exit 0 within the bars (reports included), 1 over one or over the misses, 2 a setup problem, a run out of tries or a
// round count the verdict does not take.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROW4 = 1.70, ROW4_ROUND = 1.78, PRESS = 1.70, PRESS_MAX = 2.0, PRESS_ABS = 4475, PRESS_LAST = [3032, 3601], ANCHOR = 6.80;
const PRESS_NOTE = 'provisional: the cause of rat16\'s cold spread is not found (#2558)';
const ROUNDS = 6, REPS = 3, TRIES = 3, MISSES = 8, FULL_NOTE = 2, SCENES = ['rat', 'rat12', 'rat16'], MARK = 'misses.kept';

const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const med = (a) => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
const sd = (a) => { const m = a.reduce((s, x) => s + x, 0) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
const r2 = (x) => Math.round(x * 100) / 100;
// a median-judged row's bound: the median + 3 x the median's spread, rounded up to 0.01
const bound = (a) => Math.ceil((med(a) + 3 * 1.2533 * sd(a) / Math.sqrt(a.length)) * 100 - 1e-9) / 100;
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const missesOf = (dir, name) => fs.readdirSync(dir).filter((f) => f.startsWith(`${name}.miss`) && f.endsWith('.json'));

// why the run in file does not count, or null when it does: drawn mostly at half size, with GPU timings
function reason(file, scene) {
  const j = read(file), s = j[scene];
  if (j.runError) return `run error: ${j.runError}`;
  if (!s || s.error || !(s.gpu50 > 0)) return `run error: ${s ? s.error || 'no GPU timings' : 'no result'}`;
  const h = (s.probe && s.probe.half) || {}, f = h.frames || { half: 0, full: 0 }, g = h.guard || {};
  return f.half > f.full ? null : `governor did not engage: guard.level ${g.level}, half ${g.half}, frames {half ${f.half}, full ${f.full}}, GPU p50 ${s.gpu50}`;
}
// the run's file kept as its next miss
function keepMiss(dir, name) {
  const n = missesOf(dir, name).length + 1;
  fs.renameSync(path.join(dir, `${name}.json`), path.join(dir, `${name}.miss${n}.json`));
}
// glide_perf runs of scene into dir/name.json until one counts, at most TRIES; shared the warm cache, or null for an empty
// one each. False when the tries ran out
function run(dir, name, scene, shared, dist, label) {
  const file = path.join(dir, `${name}.json`), whys = [];
  if (fs.existsSync(file) && !reason(file, scene)) return true;
  for (let t = 1; t <= TRIES; t++) {
    if (fs.existsSync(file)) keepMiss(dir, name);
    const cache = shared || fs.mkdtempSync(path.join(os.tmpdir(), 'rat_bars-mesa-'));
    try {
      execFileSync(process.execPath, [path.join(__dirname, 'glide_perf.js'), '--scenes', scene, '--reps', String(REPS), '--sync', '1',
        '--label', label, '--out', file, ...(dist ? ['--dist', dist] : [])],
      { stdio: 'inherit', env: Object.assign({}, process.env, { MESA_SHADER_CACHE_DIR: cache }) });
    } catch (e) {
      fs.writeFileSync(file, JSON.stringify({ runError: e.status != null ? `glide_perf exited ${e.status}` : String(e.message || e).split('\n')[0].slice(0, 300) }));
    } finally {
      if (!shared) fs.rmSync(cache, { recursive: true, force: true });
    }
    const why = reason(file, scene);
    if (!why) return true;
    whys.push(why);
    console.log(`rat_bars: ${label} ${scene}, try ${t} of ${TRIES}: ${why}`);
  }
  keepMiss(dir, name);
  console.error(`rat_bars: ${label} ${scene} has no counted run in ${TRIES} tries:\n${whys.map((w, i) => `  try ${i + 1}: ${w}`).join('\n')}`);
  return false;
}
// n rounds into dir: a new fill of the shared cache, a run of each scene, then each round's scenes warm on it and rat12
// and rat16 cold, each on an empty cache, the order alternating. False when a run ran out of tries
function measure(dir, n, dist) {
  fs.mkdirSync(dir, { recursive: true });
  if (fs.existsSync(path.join(dir, MARK)) || !fs.readdirSync(dir).some((f) => /^(fill|warm|cold)\d/.test(f))) {
    fs.writeFileSync(path.join(dir, MARK), 'tools/rat_bars.js keeps every miss in this directory as <run>.missN.json\n');
  } else console.log(`rat_bars: ${dir} holds rounds from before miss-keeping; it stays unmarked, and its misses read not recorded`);
  const shared = fs.mkdtempSync(path.join(os.tmpdir(), 'rat_bars-mesa-'));
  let fill = 1;
  while (fs.readdirSync(dir).some((f) => f.startsWith(`fill${fill}_`))) fill++;
  try {
    for (const scene of SCENES) if (!run(dir, `fill${fill}_${scene}`, scene, shared, dist, `rat_bars fill ${fill}`)) return false;
    for (let k = 1; k <= n; k++) {
      for (const scene of k % 2 ? SCENES : SCENES.slice().reverse()) if (!run(dir, `warm${k}_${scene}`, scene, shared, dist, `rat_bars warm ${k}`)) return false;
      for (const scene of k % 2 ? ['rat12', 'rat16'] : ['rat16', 'rat12']) if (!run(dir, `cold${k}_${scene}`, scene, null, dist, `rat_bars cold ${k}`)) return false;
    }
    return true;
  } finally {
    fs.rmSync(shared, { recursive: true, force: true });
  }
}

function judge(dirs) {
  const rows = [], misses = [], partial = [], unkept = [];
  let runs = 0, kept = 0;
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) { console.error(`rat_bars: no directory ${dir}`); return 2; }
    const marked = fs.existsSync(path.join(dir, MARK)), rows0 = rows.length;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
      const m = /^(fill\d+|warm\d+|cold\d+)_(\w+?)(?:\.miss(\d+))?\.json$/.exec(f);
      if (!m) continue;
      if (marked) runs++;
      if (m[3]) misses.push(`  ${path.basename(dir)} ${m[1]} ${m[2]}, miss ${m[3]}: ${reason(path.join(dir, f), m[2]) || 'counts (kept as a miss)'}`);
      else if (!reason(path.join(dir, f), m[2])) {
        const fr = read(path.join(dir, f))[m[2]].probe.half.frames;
        if (fr.full > FULL_NOTE) partial.push(`  ${path.basename(dir)} ${m[1]} ${m[2]}: frames {half ${fr.half}, full ${fr.full}}`);
      }
    }
    for (let k = 1; fs.existsSync(path.join(dir, `warm${k}_rat.json`)); k++) {
      const r = {}, c = {};
      for (const [scene, cold, into] of [...SCENES.map((x) => [x, false, r]), ['rat12', true, c], ['rat16', true, c]]) {
        const file = path.join(dir, `${cold ? 'cold' : 'warm'}${k}_${scene}.json`);
        const why = fs.existsSync(file) ? reason(file, scene) : 'not run';
        if (why) { console.error(`rat_bars: ${dir} round ${k} has no counted ${cold ? 'cold' : 'warm'} run of ${scene} (${why})`); return 2; }
        const j = read(file);
        if (j.meta.dpr !== 1 || !j.meta.sync) { console.error(`rat_bars: ${file} is not dpr 1 with --sync 1`); return 2; }
        into[scene] = j[scene]; r.renderer = j.meta.renderer;
      }
      rows.push({ k: rows.length + 1, row4: r.rat16.gpu50 / r.rat12.gpu50, frame: r.rat16.wait50 / r.rat12.wait50, c12: c.rat12.firstWait,
        c16: c.rat16.firstWait, anchor: r.rat12.gpu50 / r.rat.gpu50, renderer: r.renderer });
    }
    if (marked) kept += rows.length - rows0;
    else unkept.push(dir);
  }
  for (const r of rows) {
    console.log(`round ${r.k}: row 4 (GPU p50) ${r2(r.row4)}x, frame median ${r2(r.frame)}x, cold first wait rat12 ${Math.round(r.c12)} ms, rat16 ${Math.round(r.c16)} ms (${r2(r.c16 / r.c12)}x), anchor ${r2(r.anchor)}x`);
  }
  if (rows.length !== ROUNDS && rows.length !== 2 * ROUNDS) {
    console.error(`rat_bars: ${rows.length} rounds; the verdict takes exactly ${ROUNDS}, or ${2 * ROUNDS} pooled`);
    return 2;
  }
  const of = (key) => rows.map((r) => r[key]);
  let bad = false;
  const row4 = med(of('row4')), m12 = med(of('c12')), m16 = med(of('c16')), press = m16 / m12, anchor = med(of('anchor'));
  if (row4 > ROW4) bad = true;
  console.log(`row 4, rat16 / rat12 GPU p50: median of ${rows.length} rounds ${r2(row4)}x (frame median ${r2(med(of('frame')))}x), bar ${ROW4}x: ${row4 > ROW4 ? 'OVER' : 'within'}; record: median + 3 spreads ${bound(of('row4'))}x, largest + 2 SD ${r2(Math.max(...of('row4')) + 2 * sd(of('row4')))}x`);
  for (const r of rows) if (r.row4 > ROW4_ROUND) console.log(`  round ${r.k}'s row 4 ${r2(r.row4)}x is over ${ROW4_ROUND}x: report it on #2558`);
  if (press > PRESS_MAX) bad = true;
  console.log(`cold press, ratio of medians: rat16 ${Math.round(m16)} ms / rat12 ${Math.round(m12)} ms = ${r2(press)}x (last posted ${PRESS_LAST[1]} / ${PRESS_LAST[0]} ms), bar ${PRESS}x: ${press <= PRESS ? 'green' : press <= PRESS_MAX ? `over, up to ${PRESS_MAX}x: lands with a report on #2558 (the round table and both medians)` : `OVER ${PRESS_MAX}x: not ready (the table on #2558; one pooled re-measure of ${ROUNDS} more rounds)`}${PRESS_NOTE ? `, ${PRESS_NOTE}` : ''}`);
  if (m16 > PRESS_ABS) console.log(`  rat16's cold median ${Math.round(m16)} ms is over ${PRESS_ABS} ms: report on #2558`);
  if (anchor > ANCHOR) bad = true;
  console.log(`anchor, rat12 / rat GPU p50: median ${r2(anchor)}x, bar ${ANCHOR}x: ${anchor > ANCHOR ? 'OVER' : 'within'}; record: median + 3 spreads ${bound(of('anchor'))}x`);
  const cap = MISSES * kept / ROUNDS, none = 'not recorded (this directory predates miss-keeping)';
  if (misses.length > cap) bad = true;
  if (unkept.length === dirs.length) console.log(`governor misses: ${none}`);
  else {
    console.log(`governor misses: ${misses.length} of ${runs} runs (#3966)${misses.length > cap ? `, over ${cap}: FAIL` : ''}${unkept.length ? `; ${unkept.join(', ')}: ${none}` : ''}`);
  }
  for (const m of misses) console.log(m);
  console.log(`counted runs with more than ${FULL_NOTE} full-size frames: ${partial.length}`);
  for (const p of partial) console.log(p);
  console.log(`renderer: ${[...new Set(rows.map((r) => r.renderer))].join('; ')}`);
  return bad ? 1 : 0;
}

function main() {
  if (argv.includes('--judge')) return judge(String(opt('--judge')).split(','));
  const dir = path.resolve(opt('--out', fs.mkdtempSync(path.join(os.tmpdir(), 'rat_bars-'))));
  const dist = opt('--dist'), n = Number(opt('--rounds', ROUNDS));
  const resume = `node tools/rat_bars.js --rounds ${n} --out ${dir}${dist ? ` --dist ${dist}` : ''}`;
  console.log(`rat_bars: rounds into ${dir}; to resume: ${resume}`);
  if (!measure(dir, n, dist)) { console.error(`rat_bars: stopped; to resume: ${resume}`); return 2; }
  return judge([dir]);
}
process.exitCode = main();
