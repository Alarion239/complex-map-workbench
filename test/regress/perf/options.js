'use strict';
// The perf runner's options (run.js; its usage is at its head) and the paths and log the runner's modules share.
const os = require('os');
const path = require('path');

const HERE = __dirname;
const ROOT = path.resolve(HERE, '..', '..', '..');
const DIST = path.join(ROOT, 'dist');

// ---------------- options ----------------
const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : def; };
const flag = (name) => argv.includes('--' + name);
const QUICK = flag('quick');
// opt-in units (a separate runner: swiftshader.ratio drives its own CPU-rendered browser for ~1.5 min) run only with
// --swiftshader or when --only names them; a full run without them records them in meta.optInSkipped, and
// compare_perf.py reports their baseline metrics as SKIP instead of missing
const WITH_OPT_IN = flag('swiftshader');
const REPS = Math.max(1, parseInt(opt('reps', QUICK ? '2' : '3'), 10));
// --quick (~3 min): the units the sphere-meshing work can move (unbounded regions, zoom/pan settle, the Max mesh,
// the region sphere, example loads, a per-frame map change, the probe's search), plus the costliest per-pixel inverse case of
// SPEC 12.5 (z^i of H at dpr 2), 2 reps. The full suite runs at phase gates.
const QUICK_UNITS = new Set(['mesh', 'image.default.m240', 'image.logUHP.m240', 'image.logUHP.m1920', 'image.chain4.m240', 'sphere.logUHP', 'examples', 'scrub', 'hover.default', 'image.ziH.m240.dpr2']);
// Timings are only comparable on a quiet machine: before every unit the runner waits (up to LOAD_WAIT_S) for the
// 1-minute load average to drop under LOAD_MAX, and records the units that started busy (meta.busyUnits); this is the
// perf runner's guard on every platform (the browser suites' timed rows read ci/perf_busy.js's sectionGuard). With
// --require-quiet (baseline recording) a busy machine aborts the run instead. A unit is cut off after UNIT_TIMEOUT_S
// (the browser is relaunched), so a stalled machine cannot hold the suite for 25 minutes.
const LOAD_MAX = Number(opt('load-max', String(Math.max(4, os.cpus().length * 0.45))));
const LOAD_WAIT_S = Number(opt('load-wait', '90'));
const REQUIRE_QUIET = flag('require-quiet');
const UNIT_TIMEOUT_S = Number(opt('unit-timeout', '180'));
// a throttled machine (mac-gpu with its display asleep: runs 41264000039 and 41268369131, where every frame waited on a
// ~45-50 ms cadence and every timing came out 2-3x on both sides) measures nothing worth comparing: before each unit, and
// after the last, the median rAF interval of an idle page; over RAF_MAX ms the run fails, naming the cause (run.js exit 5),
// instead of reporting numbers. --raf-max 0: no check
const RAF_MAX = Number(opt('raf-max', '20'));
// --ab DIR: a PAIRED run. DIR is the dist/ of the reference app (run.sh --paired builds it from a source snapshot);
// every unit runs on the reference and on the current app back to back in the same browser, alternating which goes
// first, so both see the same machine state (a busy machine slows both alike instead of failing the comparison).
// Which side goes first is fixed per unit (by its id: a re-run of some units keeps each unit's order); --ab-flip
// swaps it, so a confirmation re-run can cancel what going first or second costs on a machine.
// The reference results go to --ab-out (default: OUT with -base before .json); compare OUT against them.
const AB_DIST = opt('ab', '') ? path.resolve(opt('ab')) : null;
const AB_FLIP = flag('ab-flip');
const refFirst = (id) => ([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 2 === 0) !== AB_FLIP;
const abOut = () => path.resolve(opt('ab-out', OUT.replace(/\.json$/, '') + '-base.json'));
const OUT = path.resolve(opt('out', path.join(HERE, 'results', 'latest.json')));
const ONLY = opt('only', '') ? new RegExp(opt('only')) : null;
const SKIP = opt('skip', '') ? new RegExp(opt('skip')) : null;
let BASE_OPT = opt('base', 'http://localhost:8793/');   // (the URL the options name; run.js's BASE is where the app is served, once main() has served dist/)
if (!BASE_OPT.endsWith('/')) BASE_OPT += '/';
const QUIET_MS = 600;       // settled = no draw and no LED change for this long, no LED busy, no program pending
const SETTLE_TIMEOUT = Number(opt('settle-timeout', '20000'));   // (CI on software rendering: longer, ci/perf_shard.js)
const MESHES = [240, 480, 1920];
const VIEW_W = 1440, VIEW_H = 900;

const log = (...a) => console.error('[perf]', ...a);

module.exports = { HERE, ROOT, DIST, argv, opt, flag, QUICK, WITH_OPT_IN, REPS, QUICK_UNITS, LOAD_MAX, LOAD_WAIT_S, REQUIRE_QUIET, UNIT_TIMEOUT_S, RAF_MAX, AB_DIST, AB_FLIP, refFirst, abOut, OUT, ONLY, SKIP, BASE_OPT, QUIET_MS, SETTLE_TIMEOUT, MESHES, VIEW_W, VIEW_H, log };
