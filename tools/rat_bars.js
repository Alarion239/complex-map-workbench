#!/usr/bin/env node
'use strict';
// The rational ops' cost bars (#2558: the consultant's decision, comment 7899929157, and the rows reviewer's ruling on it,
// 7899940076). tools/glide_perf.js's scenes rat, rat12 and rat16 (the rationals (z^d + z)/(z^2 + 2) of degree 12 and 16,
// by Aberth's roots up to InvOps.NEWT_RAT_MAX, and the degree-2 rational), lavapipe at dpr 1 with --sync 1 on an
// otherwise idle machine, each scene alone in its own browser with a fresh profile (glide_perf's), REPS glide pairs. A
// round runs each scene warm, on a shader cache (MESA_SHADER_CACHE_DIR) the run has filled first, and rat12 and rat16
// cold, each on an empty cache of its own: with every cache empty the app still links programs while the measured glides
// play, and those frames carry the links. A run counts when the half-resolution governor drew most of its frames at half
// size (__cmwSteps().half.frames); a run it left at full size (about 4x the pixels: rat12's GPU p50 900 ms against 280) is
// run again, up to TRIES times. ROUNDS rounds, the scene order alternating; a run already in DIR that counts is kept, so
// the same command again redoes only the rest. Judged over the rounds:
// - row 4, the frame, warm: rat16's GPU p50 (gpu50) over rat12's, the median at most ROW4. The largest ratio plus 2 SD is printed
//   beside it, and a value over ROW4 is reported on #2558 before a bar is pinned from the runs;
// - the cold press: rat16's first wait (firstWait) over rat12's, cold, the median at most PRESS; up to PRESS_MAX it lands with a
//   report on #2558, over it the change is not ready;
// - the anchor, a change that slows rat12 and rat16 together (row 4's ratio cannot see it): rat12's GPU p50 over rat's, warm,
//   the median at most ANCHOR (the largest of #2558's runs plus 2 SD).
// Each round's frame-median ratio (wait50) is printed beside row 4's. Run it for a change to the RAT ops (InvOps.opRatN,
// GLSLRoots' RAT<n>), Aberth's sweep (GLSLRoots' aberthFns) or NEWT_ABERTH_IT (ci/README.md, CONTRIBUTING.md's review
// checklist). A bar is re-pinned only with a measurement posted on #2558; a change that makes rat12 faster may raise
// row 4's ratio when rat16's GPU p50 did not rise, by a paired check (at least 5 alternating pairs of rat16 on both
// builds, the median difference at most 0).
//   node tools/rat_bars.js [--rounds N] [--dist DIR] [--out DIR]    the rounds (ROUNDS by default), then the verdict
//   node tools/rat_bars.js --judge DIR                               the verdict of rounds already in DIR
// Exit 0 within the bars (the press between PRESS and PRESS_MAX too, with its report), 1 over one, 2 a setup problem.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROW4 = 1.70, PRESS = 1.70, PRESS_MAX = 2.0, ANCHOR = 7.55;
const ROUNDS = 6, REPS = 3, TRIES = 3, SCENES = ['rat', 'rat12', 'rat16'];

const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const med = (a) => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
const sd = (a) => { const m = a.reduce((s, x) => s + x, 0) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
const r2 = (x) => Math.round(x * 100) / 100;
const fileOf = (dir, k, scene, cold) => path.join(dir, `${cold ? 'cold' : 'warm'}${k}_${scene}.json`);

// the scene's result in file when the run counts (drawn mostly at half size), else null
function counted(file, scene) {
  if (!fs.existsSync(file)) return null;
  const s = JSON.parse(fs.readFileSync(file, 'utf8'))[scene], f = s && s.probe && s.probe.half && s.probe.half.frames;
  return s && !s.error && s.gpu50 > 0 && f && f.half > f.full ? s : null;
}
// glide_perf runs of scene into file until one counts, at most TRIES; shared the warm cache, or null for an empty one each
function run(scene, file, shared, dist, label) {
  for (let t = 1; t <= TRIES && !counted(file, scene); t++) {
    if (fs.existsSync(file)) console.log(`rat_bars: ${label} ${scene} drew at full size (the half-resolution governor did not take it), again`);
    const cache = shared || fs.mkdtempSync(path.join(os.tmpdir(), 'rat_bars-mesa-'));
    execFileSync(process.execPath, [path.join(__dirname, 'glide_perf.js'), '--scenes', scene, '--reps', String(REPS), '--sync', '1',
      '--label', label, '--out', file, ...(dist ? ['--dist', dist] : [])],
    { stdio: 'inherit', env: Object.assign({}, process.env, { MESA_SHADER_CACHE_DIR: cache }) });
    if (!shared) fs.rmSync(cache, { recursive: true, force: true });
  }
}
// n rounds into dir: the shared cache filled by a new run of each scene, then each round's scenes warm on it and rat12 and
// rat16 cold, each on an empty cache, the order alternating
function measure(dir, n, dist) {
  fs.mkdirSync(dir, { recursive: true });
  const shared = fs.mkdtempSync(path.join(os.tmpdir(), 'rat_bars-mesa-'));
  for (const scene of SCENES) {
    fs.rmSync(path.join(dir, `fill_${scene}.json`), { force: true });
    run(scene, path.join(dir, `fill_${scene}.json`), shared, dist, 'rat_bars fill');
  }
  for (let k = 1; k <= n; k++) {
    for (const scene of k % 2 ? SCENES : SCENES.slice().reverse()) run(scene, fileOf(dir, k, scene, false), shared, dist, `rat_bars warm ${k}`);
    for (const scene of k % 2 ? ['rat12', 'rat16'] : ['rat16', 'rat12']) run(scene, fileOf(dir, k, scene, true), null, dist, `rat_bars cold ${k}`);
  }
  fs.rmSync(shared, { recursive: true, force: true });
}

function judge(dir) {
  const rows = [];
  for (let k = 1; fs.existsSync(fileOf(dir, k, SCENES[0], false)); k++) {
    const r = {}, c = {};
    for (const [scene, cold, into] of [...SCENES.map((x) => [x, false, r]), ['rat12', true, c], ['rat16', true, c]]) {
      const j = JSON.parse(fs.readFileSync(fileOf(dir, k, scene, cold), 'utf8')), s = counted(fileOf(dir, k, scene, cold), scene);
      if (!s) { console.error(`rat_bars: round ${k} has no ${cold ? 'cold' : 'warm'} result for ${scene} drawn at half size`); return 2; }
      if (j.meta.dpr !== 1 || !j.meta.sync) { console.error(`rat_bars: round ${k}'s ${scene} is not dpr 1 with --sync 1`); return 2; }
      into[scene] = s; r.renderer = j.meta.renderer;
    }
    rows.push({ k, row4: r.rat16.gpu50 / r.rat12.gpu50, frame: r.rat16.wait50 / r.rat12.wait50, press: c.rat16.firstWait / c.rat12.firstWait,
      anchor: r.rat12.gpu50 / r.rat.gpu50, renderer: r.renderer });
  }
  if (rows.length < 2) { console.error(`rat_bars: ${rows.length} rounds in ${dir}`); return 2; }
  for (const r of rows) console.log(`round ${r.k}: row 4 (GPU p50) ${r2(r.row4)}x, frame median ${r2(r.frame)}x, cold press ${r2(r.press)}x, anchor ${r2(r.anchor)}x`);
  const of = (key) => rows.map((r) => r[key]), top = (key) => Math.max(...of(key)) + 2 * sd(of(key));
  let bad = false;
  const row4 = med(of('row4')), press = med(of('press')), anchor = med(of('anchor'));
  if (row4 > ROW4) bad = true;
  console.log(`row 4, rat16 / rat12 GPU p50: median ${r2(row4)}x of ${rows.length} rounds (frame median ${r2(med(of('frame')))}x), bar ${ROW4}x: ${row4 > ROW4 ? 'OVER' : 'within'}; largest + 2 SD ${r2(top('row4'))}x${top('row4') > ROW4 ? ': over the bar, report it on #2558' : ''}`);
  if (press > PRESS_MAX) bad = true;
  console.log(`cold press, rat16 / rat12 first wait: median ${r2(press)}x, bar ${PRESS}x: ${press <= PRESS ? 'within' : press <= PRESS_MAX ? `over, up to ${PRESS_MAX}x: lands with a report on #2558` : `OVER ${PRESS_MAX}x: not ready`}; range ${r2(Math.min(...of('press')))}–${r2(Math.max(...of('press')))}x`);
  if (ANCHOR != null && anchor > ANCHOR) bad = true;
  console.log(`anchor, rat12 / rat GPU p50: median ${r2(anchor)}x, largest + 2 SD ${r2(top('anchor'))}x, bar ${ANCHOR == null ? 'not pinned' : ANCHOR + 'x'}: ${ANCHOR == null ? 'recorded' : anchor > ANCHOR ? 'OVER' : 'within'}`);
  console.log(`renderer: ${[...new Set(rows.map((r) => r.renderer))].join('; ')}`);
  return bad ? 1 : 0;
}

function main() {
  if (argv.includes('--judge')) return judge(opt('--judge'));
  const dir = opt('--out', fs.mkdtempSync(path.join(os.tmpdir(), 'rat_bars-')));
  measure(dir, Number(opt('--rounds', ROUNDS)), opt('--dist'));
  return judge(dir);
}
process.exitCode = main();
