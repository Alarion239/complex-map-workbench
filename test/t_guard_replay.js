// tools/guard_replay.js (#2976): the steps view's half-resolution governor replayed on recorded glides.
// (a) its guard options are the glides' own (19-steps-half.js's svHalfGuard, their constants read from the sources);
// (b) the guard as shipped, replayed on a glide_perf run recorded on lavapipe (test/fixtures/guard_reads_lavapipe.json:
//     poly, def and gamma at dpr 1, --sync 0, every glide live), gives every level the run recorded;
// (c) made-up lag readings: a missed vsync (33.3 ms) every third frame among 16.7 ms ones never halves as shipped and halves
//     with a window of 3 in 12 at the 3rd over; one every 40th halves with no window of the defaults; a window counts the
//     readings of one level only;
// (d) a glide without the log (reads null) is left out, a JSON without perFrame gives no scene, a window is d/w with
//     0 < d <= w.
// Run: node test/t_guard_replay.js
const fs = require('fs'), path = require('path');
const { STEPS_GUARD, replay, firstHalf, sceneGlides, sceneRow, parseWindows } = require('../tools/guard_replay.js');
const { GLR } = require('./lib/gl_vm').loadGL();
let checks = 0, failed = 0;
const check = (name, cond, got) => { checks++; if (!cond) { failed++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const quiet = (fn) => { const c = GLR.CostGuard; return (...a) => { const info = console.info; console.info = () => {}; try { return fn(c, ...a); } finally { console.info = info; } }; };
const run = quiet(replay), row = quiet(sceneRow);
const src = (f) => fs.readFileSync(path.join(__dirname, '..', 'src', 'app', f), 'utf8');

// (a)
{
  const half = src('19-steps-half.js'), ahead = src('19-steps-ahead.js');
  const m = /const svHalfGuard = GLR\.CostGuard \? GLR\.CostGuard\((\{[^}]*\})\)/.exec(half);
  const num = (text, name) => { const r = new RegExp(`\\b${name} = ([0-9.]+)`).exec(text); return r ? Number(r[1]) : NaN; };
  const consts = { AHEAD_MS: num(ahead, 'AHEAD_MS'), SV_HALF_PROBE_MS: num(half, 'SV_HALF_PROBE_MS'), SV_HALF_PROBE_MAX: num(half, 'SV_HALF_PROBE_MAX') };
  const opts = m ? Object.fromEntries(m[1].slice(1, -1).split(',').map((kv) => kv.split(':').map((x) => x.trim())).map(([k, v]) => [k, v in consts ? consts[v] : Number(v)])) : null;
  check('(a) the tool\'s guard options are svHalfGuard\'s', !!opts && JSON.stringify(opts) === JSON.stringify(STEPS_GUARD), { opts, STEPS_GUARD });
}
// (b)
{
  const json = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'guard_reads_lavapipe.json'), 'utf8'));
  const scenes = sceneGlides(json);
  check('(b) the recording has the three scenes, each with readings', ['poly', 'def', 'gamma'].every((k) => scenes[k] && scenes[k].some((g) => g.reads.length > 0)), Object.keys(scenes));
  for (const [name, glides] of Object.entries(scenes)) {
    const steps = run(glides, STEPS_GUARD), differ = steps.filter((s) => s.level !== s.rec);
    check(`(b) ${name}: the guard as shipped, replayed, gives every recorded level (${steps.length} readings)`, steps.length > 0 && differ.length === 0, differ.slice(0, 4));
  }
}
// (c)
{
  const lag = (n, every, glides = 1) => Array.from({ length: glides }, () => ({ reads: Array.from({ length: n }, (_, i) => ({ t: 16.7 * i, int: i % every === 0 ? 33.3 : 16.7, gpu: null, over: i % every === 0, lv: 0, level: 0 })) }));
  const third = lag(40, 3), fortieth = lag(80, 40, 3);
  check('(c) a missed vsync every third frame: never halved as shipped', firstHalf(run(third, STEPS_GUARD)) === null);
  check('(c) … halved with a window of 3 in 12 at the 3rd over (reading 6)', firstHalf(run(third, Object.assign({}, STEPS_GUARD, { window: { d: 3, w: 12 } }))) === '0.6');
  const r = row(fortieth, parseWindows('3/12,3/24,4/24,6/48'));
  check('(c) a missed vsync every 40th frame: no window of the defaults halves it', Object.values(r.windows).every((v) => v === null), r.windows);
  check('(c) the row counts the readings, the share over and the longest run', r.readings === 240 && Math.abs(r.over - 6 / 240) < 1e-9 && r.longestOver === 1, r);
  // (a window counts one level's readings: at level 1 the 3rd over of a window of 3 in 12 can raise no further, maxLevel 1)
  const steps = run(lag(60, 3), Object.assign({}, STEPS_GUARD, { window: { d: 3, w: 12 } }));
  check('(c) halved, it stays at half resolution (maxLevel 1)', steps.slice(6).every((s) => s.level === 1), steps.map((s) => s.level).join(''));
}
// (d)
{
  const scenes = sceneGlides({ meta: {}, a: { perFrame: [{ reads: null }, { reads: [{ t: 0, int: 16.7, gpu: null, level: 0 }] }] }, b: { perFrame: [{ reads: null }] }, c: {} });
  check('(d) glides without the log are left out, and a scene with none', Object.keys(scenes).join() === 'a' && scenes.a.length === 1, scenes);
  let threw = 0;
  for (const bad of ['0/12', '13/12', 'x']) { try { parseWindows(bad); } catch (e) { threw++; } }
  check('(d) a window is d/w with 0 < d <= w', threw === 3 && JSON.stringify(parseWindows('3/24')) === '[{"d":3,"w":24}]', threw);
}
console.log(failed ? `guard_replay: ${failed} of ${checks} checks FAILED` : `guard_replay: ${checks} checks passed`);
process.exit(failed ? 1 : 0);
