#!/usr/bin/env node
'use strict';
// The steps view's half-resolution governor replayed on recorded glides (#2976): the readings a glide_perf run kept
// (--out, perFrame: each glide's readings, frame by frame: tools/glide_perf.js) go through the app's own cost guard
// (GLR.CostGuard, src/gl/07-inverse-api.js) with the glides' options (STEPS_GUARD, 19-steps-half.js's svHalfGuard), once as
// shipped and once per candidate window ({ d, w }: d over among the last w readings at the level also halve).
//
//   node tools/guard_replay.js FILE.json [FILE.json ...] [--window d/w,d/w,...] [--json]
//
// FILE      a glide_perf --out JSON from a build with the governor's log (#2978); runs with every glide live
//           (--setup '__cmwSteps({ ahead: { cost: 1 } })', as Mac Rows A, U and W), so the guard's floor is 0
// --window  the candidate windows (default 3/12,3/24,4/24,6/48)
// --json    the results as JSON instead of the table
//
// One line per file and scene: the readings and the share over (an interval over 1.5 frames of 60 Hz: a missed vsync), the
// longest run of readings over; where the recorded run first drew at half resolution (glide.reading, or never); whether
// the guard as shipped, replayed, gives every recorded level (a check of the replay itself: 'same', or the readings it
// differs at); and where each candidate first halves. A recorded reading after the replay's first change of level was taken
// at the level the recorded run drew, not the one the candidate would have: only the first halving is read from it.
const fs = require('fs');
const path = require('path');

// (svHalfGuard's options: test/t_guard_replay.js checks them against 19-steps-half.js)
const STEPS_GUARD = { budget: 14, exit: 8, maxLevel: 1, probeMs: 16000, probeMax: 128000 };
const PANE = 'svHalf', KEY = 'replay', GLIDE_GAP_MS = 1000, STREAK = 3;
const DEFAULT_WINDOWS = '3/12,3/24,4/24,6/48';

// the guard's level after each reading of glides ([{ reads: [{ t, int, gpu, level }] }]), with opts: each glide a motion
// burst GLIDE_GAP_MS after the one before, each reading fed as svHalfOn feeds it, then the floor (0) -> [{ g, i, level,
// rec }] (g: the glide, i: the reading in it, rec: the recorded level)
function replay(CostGuard, glides, opts) {
  const guard = CostGuard(opts), out = [];
  let t0 = 0;
  // (glide_perf's warm glides, which perFrame leaves out, may have left the guard at half resolution, or on the way to it: a
  // probe of full resolution that the first reading ends, or a streak it completes. The replay starts at the higher of the
  // first reading's levels, raised by STREAK readings far over)
  const first = glides.find((g) => g && g.reads && g.reads.length), r0 = first ? first.reads[0] : null;
  const lv0 = r0 ? Math.max(r0.lv || 0, r0.level || 0) : 0;
  for (let k = 0; k < STREAK * lv0; k++) guard.frame(PANE, { key: KEY, motion: true, inverse: true, gpuMs: null, intervalMs: 1000, t: -GLIDE_GAP_MS });
  glides.forEach((gl, g) => {
    const reads = (gl && gl.reads) || [];
    guard.burst(PANE, t0);
    let end = 0;
    reads.forEach((r, i) => {
      const t = t0 + r.t;
      guard.frame(PANE, { key: KEY, motion: true, inverse: true, gpuMs: r.gpu ?? null, intervalMs: r.int, t });
      guard.setFloor(PANE, 0, t);
      out.push({ g, i, level: guard.state(PANE).level, rec: r.level });
      end = r.t;
    });
    t0 += end + GLIDE_GAP_MS;
  });
  return out;
}
// the first reading of a replay (or of the recorded run, rec) at half resolution -> 'glide.reading', or null
function firstHalf(steps, rec = false) {
  const s = steps.find((x) => (rec ? x.rec : x.level) >= 1);
  return s ? `${s.g}.${s.i}` : null;
}
// a scene's readings in a glide_perf JSON: its perFrame glides that have the governor's log
function sceneGlides(json) {
  const out = {};
  for (const [name, sc] of Object.entries(json)) {
    if (name === 'meta' || !sc || !Array.isArray(sc.perFrame)) continue;
    const glides = sc.perFrame.filter((g) => Array.isArray(g.reads));
    if (glides.length) out[name] = glides;
  }
  return out;
}
// one scene's line: its readings, the recorded and replayed first halvings, each window's
function sceneRow(CostGuard, glides, windows) {
  const reads = glides.flatMap((g) => g.reads), n = reads.length, overs = reads.filter((r) => r.over).length;
  let run = 0, longest = 0;
  for (const r of reads) { run = r.over ? run + 1 : 0; longest = Math.max(longest, run); }
  const shipped = replay(CostGuard, glides, STEPS_GUARD);
  const differ = shipped.filter((s) => s.level !== s.rec).map((s) => `${s.g}.${s.i}`);
  const win = {};
  for (const w of windows) win[`${w.d}/${w.w}`] = firstHalf(replay(CostGuard, glides, Object.assign({}, STEPS_GUARD, { window: w })));
  return { readings: n, over: n ? overs / n : 0, longestOver: longest, recorded: firstHalf(shipped, true), shipped: differ.length ? differ : 'same', windows: win };
}
function parseWindows(s) {
  return s.split(',').map((x) => { const [d, w] = x.split('/').map(Number); if (!(d > 0 && w >= d)) throw new Error(`guard_replay: a window is d/w with 0 < d <= w, not ${x}`); return { d, w }; });
}
function main(argv) {
  const files = [], opt = { windows: DEFAULT_WINDOWS, json: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--window') opt.windows = argv[++i];
    else if (argv[i] === '--json') opt.json = true;
    else files.push(argv[i]);
  }
  if (!files.length) throw new Error('guard_replay: name at least one glide_perf --out JSON');
  const ctx = require(path.join(__dirname, '..', 'test', 'lib', 'gl_vm')).loadGL(), { GLR } = ctx;
  // (the guard's notes on the console, one per raise, say nothing a row does not)
  ctx.console.info = () => {};
  const windows = parseWindows(opt.windows), out = {};
  for (const f of files) {
    const scenes = sceneGlides(JSON.parse(fs.readFileSync(f, 'utf8')));
    if (!Object.keys(scenes).length) console.error(`guard_replay: ${f} has no perFrame readings (a build before #2978, or glide_perf without --out)`);
    for (const [name, glides] of Object.entries(scenes)) out[`${path.basename(f)} ${name}`] = sceneRow(GLR.CostGuard, glides, windows);
  }
  if (opt.json) { console.log(JSON.stringify(out, null, 1)); return; }
  for (const [k, r] of Object.entries(out)) {
    const w = Object.entries(r.windows).map(([n, v]) => `${n} ${v ?? 'never'}`).join(' | ');
    console.log(`${k}: ${r.readings} readings, ${(100 * r.over).toFixed(0)} % over, longest run ${r.longestOver} | recorded half from ${r.recorded ?? 'never'}, shipped replay ${r.shipped === 'same' ? 'same' : `differs at ${r.shipped.slice(0, 4).join(', ')}`} || ${w}`);
  }
}
module.exports = { STEPS_GUARD, replay, firstHalf, sceneGlides, sceneRow, parseWindows };
if (require.main === module) main(process.argv.slice(2));
