#!/usr/bin/env node
'use strict';
// The glide-work ratchet (#2785): the work a steps-view glide does per frame may not grow beyond ci/glide_baseline.json,
// and the baseline only goes down, as ci/lint_ratchet.js and ci/layout_ratchet.js do. Frame times on software GL swing by
// more than any tolerance, so the work is counted, not timed: the glide's clock is fixed (__cmwSteps({ clock: CLOCK }):
// the same frames at the same places on any machine), render-ahead is held live (ahead cost 1: no probe, no frames drawn
// ahead), the colour layer is held at full resolution (half: false, not the frame governor's choice, #2386) and the
// background jobs are held during the measured glides (holdJobs, warmInv off: they are idle work, not the frame's); the
// warm glides and the measured ones each start once the steps view's idle job has ended with no work left (what it
// makes ahead for the glides is made before them, on any machine), and the inverse warm-up queue the warm glides
// filled is drained, its programs linked, between a first warm pair and a second (no link lands inside a measured
// glide, and the second pair leaves the programs holding the glide's uniforms, not the queue's). Per scene of
// tools/glide_perf.js (SCENES), over
// REPS measured glides 0 -> last -> 0 after the warm pairs,
// the frames on the move are counted with tools/glide_kit.js's WORK:
//   frames         the frames on the move (the fixed clock's; a steps-view scene's must equal its entry's exactly)
//   draws          WebGL draws per frame: the median (draws50) and the mean (draws)
//   verts, mpx     vertices drawn (count x instances) and the megapixels the draws' viewports cover, per frame (mean)
//   full           draws per frame that cover the whole drawing buffer (a full-screen pass each)
//   uni            uniform calls per frame
//   gp             getParameter reads per frame that go to the GPU process (a synchronous wait each; the names Chrome
//                  answers in the page, tools/glide_kit.js's PAGE_SIDE_PARAMS, and the timer poll's GPU_DISJOINT_EXT,
//                  read as often as timing results arrive, are not counted); an entry without it is 0
//   err, fbs       getError and checkFramebufferStatus calls per frame (a synchronous call to the GPU process each); an
//                  entry without them is 0
//   pass.<name>    per GPU-layer pass (GLR.<name>, drawInverse split .colour .edge .fill): its calls per frame, and the
//                  draws made inside it per frame (passDraws.<name>); a pass that makes no draw (a CPU step of the GL
//                  layer, such as the warm bar's) is reported, not gated
// No metric may rise above its entry, by any amount: under the fixed clock every gated count is the same on every run of
// a build (the scratch evaluations' sweep is held while the clock is set, #2799), so there is no tolerance; the means
// are kept to PLACES decimals, which shows one count more in a scene of up to 10,000 frames; a frame count that differs
// either way fails (the clock did not hold).
// A pass the entry lacks is a rise from 0. The entry is the renderer's (keyed by the WebGL renderer's name; a renderer
// with no entry fails, and one that could not be read never gets one).
//   node ci/glide_ratchet.js run [--dist DIR | --url URL] [--made SHA] [--scenes a,b] [--out FILE] [--check] [--prep-log FILE]
//                                 measure (a built dist/: python3 build.py; the default is this checkout's) and write
//                                 the result (default .ci/glide/result.json); --check: then check it (exit 1 on a rise);
//                                 --prep-log: also write, per scene, each measured frame's carried-colour layers as the GL
//                                 layer was asked for them, and what changed from the frame before (prepLog), to FILE;
//                                 the counts are the same with it or without it; the result's commit, which update stores as an
//                                 entry's `made`, is the one in the dist's BUILD_COMMIT (build.py writes it; the checkout's own dist/ is
//                                 ROOT/dist); --made SHA names it for a dist with no such file (and must agree with one there);
//                                 update refuses a commit that is unknown (a --dist or --url run with neither), taken from HEAD (the
//                                 own dist/ with no stamp: rebuild), or dirty (-dirty: uncommitted changes to tracked files)
//   node ci/glide_ratchet.js check RESULT.json        exit 1 when a metric rose
//   node ci/glide_ratchet.js update RESULT.json [--init] [--raise '<scene> <metric>'... --why '<reason>']
//                                 write the result as its renderer's entry: lower what went down (a PR that made a glide
//                                 lighter lowers the baseline in the same PR), each metric at the lower of the entry's
//                                 and the result's; refused while a metric rose, unless each rise is named with --raise
//                                 and its reason given with --why (stored as measured; the reason kept in the entry:
//                                 raised). --init: a renderer with no entry yet, held the same way to the lowest of the
//                                 other renderers' entries over the same setup (every other entry as it was); with
//                                 --why, an entry whose clock, reps or places are not the result's, made again as
//                                 measured (the reason kept: setup)
// The browser is the perf suite's (test/regress/perf/cdp.js), with CMW_ANGLE and CMW_CHROME_ARGS as there; locally, the
// layout shards' lavapipe environment (ci/README.md, Layout invariants).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const BASELINE = process.env.CMW_GLIDE_BASELINE || path.join(__dirname, 'glide_baseline.json');   // (the env: test/t_glide_ratchet.js)
const SCENES = ['poly', 'rat', 'def', 'defin', 'pull', 'land', 'gamma', 'zeta', 'cbsinall'];
const CLOCK = 50, REPS = 2, PLACES = 4;
// how long the steps view's idle job may take to end before the warm glides, after the first pair and before the
// measured ones, ms
const IDLE_MS = 600000;
// how the inverse warm-up queue's drain is bounded, ms: by progress, as the CDP suites' warmed() is (test/lib/wait_kit.js): its state is read every
// INV_SLICE_MS, and the wait fails after INV_STALL_MS with no progress (a job fewer, the flush done, a link fewer) or at INV_BACKSTOP_MS in all
const INV_SLICE_MS = 5000, INV_STALL_MS = 60000, INV_BACKSTOP_MS = 300000;
// how much of a scene's error is kept in its result and printed, characters: room for a failed idle wait's reading (IDLE_READ)
const ERROR_CHARS = 2000;
// what the page reads when a wait runs out, none of it changing the page: a script that reads each field on its own (a field is an expression
// of s, the steps view's state, or null where that is unavailable), so one that fails does not hide the others, as a JSON string cut to 1500 characters
const readerOf = (fields) => `(() => {
  const at = (f) => { try { return f(); } catch (e) { return 'unreadable: ' + String(e).slice(0, 60); } };
  const s = at(() => __cmwSteps());
  return JSON.stringify({
${Object.entries(fields).map(([k, v]) => `    ${k}: ${v},`).join('\n')}
  }).slice(0, 1500);
})()`;
// the idle job's state without starting it (busy: running, mesh: its meshes still to make, left: whether it has work left), the ready gauge, whether
// the view moves or animates, the programs still linking, the frame's status and the left pane's
const IDLE_READ = readerOf({
  idle: 'at(() => __cmwSvIdle())',
  moving: 's && s.moving',
  anim: 's && !!s.anim',
  pendingLinks: 'at(() => GLR.pendingLinks)',
  ready: 's && s.ready',
  frame: 'at(() => GLR.frameStatus())',
  pane: "at(() => __cmwPaneStatus('L'))",
});
// the inverse queue: the jobs queued, whether one's frame fence is pending, the programs still linking, the idle job beside it
const INV_READ = readerOf({
  jobs: 'at(() => s.invJobs ? s.invJobs.length : \'no queue hook\')',
  flushing: 'at(() => !!s.invFlushing)',
  pendingLinks: 'at(() => GLR.pendingLinks)',
  idle: 'at(() => __cmwSvIdle())',
  ready: 's && s.ready',
});
// the queue's state for the progress bound: hook: whether the build has the queue's hook (invJobs), idle: whether it has the idle job the queue runs beside
const INV_STATE = `(() => { const s = __cmwSteps(); return { hook: !!s.invJobs, idle: typeof __cmwSvIdle === 'function', jobs: s.invJobs ? s.invJobs.length : 0, flushing: !!s.invFlushing, links: GLR.pendingLinks || 0 }; })()`;
// a steps-view scene's gated metrics besides uni, gp, err, fbs and the passes
const METRICS = ['frames', 'draws50', 'full', 'draws', 'verts', 'mpx'];
const ABOUT = 'ci/glide_ratchet.js: per WebGL renderer, per glide scene, the work of a steps-view glide frame at a fixed clock (frames, draws, vertices, megapixels, full-screen draws, uniform calls, getParameter reads that go to the GPU process, getError and checkFramebufferStatus calls, and each GLR pass\'s calls and draws per frame); it only goes down';

// the means' rounding: PLACES decimals, so one count more in a scene of up to 10,000 frames still shows (1/144 per frame
// is 0.0069); an entry made before places were recorded has 2
const round = (x) => Math.round(x * 10 ** PLACES) / 10 ** PLACES;
// what a result is measured under: the clock, the reps and the means' places; an entry over another setup is not compared
const setupOf = (o) => ({ clock: o.clock, reps: o.reps, places: o.places || 2 });
const sameSetup = (a, b) => JSON.stringify(setupOf(a)) === JSON.stringify(setupOf(b));
const median = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
const knownRenderer = (r) => typeof r === 'string' && r.trim() !== '' && r.trim() !== 'unknown';

// the frames of a scene (WORK's records) -> its metrics
function summarize(frames) {
  const n = frames.length, mean = (f) => (n ? round(frames.reduce((s, x) => s + f(x), 0) / n) : 0);
  const names = (k) => [...new Set(frames.flatMap((x) => Object.keys(x[k])))].sort();
  const m = { frames: n, draws: mean((x) => x.draws), draws50: median(frames.map((x) => x.draws)), verts: mean((x) => x.verts), mpx: mean((x) => x.px / 1e6), full: mean((x) => x.full), uni: mean((x) => x.uni), gp: mean((x) => x.gp || 0), err: mean((x) => x.err || 0), fbs: mean((x) => x.fbs || 0), pass: {}, passDraws: {} };
  for (const k of names('pass')) m.pass[k] = mean((x) => x.pass[k] || 0);
  for (const k of names('passDraws')) m.passDraws[k] = mean((x) => x.passDraws[k] || 0);
  return m;
}

// the frames of a scene with WORK's why lists -> the prep log: { frames, prepFrames, prepCalls, changes: [{ i, prep, pre,
// stand, changed }] } for each frame whose layers differ from the frame before's (the first frame is listed whole).
// A frame's layers: each carryPrep's mesh with the state it was asked with (prep: 'm<id> n<points> L<l> ...: <what it
// chose>, <draws> draws'), the meshes drawn pre-mapped (pre) and the stand-ins looked up (stand). changed says how:
// a mesh prepared that was drawn pre-mapped the frame before (was pre), or not drawn at all (new), a mesh no longer
// prepared (now pre, or gone), a mesh prepared again in the same frame (its layers retried), a field of its state, or a mesh drawn
// pre-mapped that was not drawn the frame before (pre, new) or is no longer drawn (pre, gone)
function prepLog(frames) {
  const field = (e) => `L${e.L}${e.peel ? ' peel' : ''}${e.skip ? ' skip' : ''}${e.sc ? ` sc${e.sc}` : ''}${e.depth ? ` ${e.depth}` : ''}: ${e.got}`;
  const out = { frames: frames.length, prepFrames: 0, prepCalls: 0, changes: [] };
  let prev = null;
  frames.forEach((fr, i) => {
    const w = fr.why || [], preps = w.filter((e) => e.k === 'prep'), pres = w.filter((e) => e.k === 'pre');
    if (preps.length) { out.prepFrames++; out.prepCalls += preps.length; }
    const now = new Map(), times = new Map();
    for (const e of preps) { times.set(e.m, (times.get(e.m) || 0) + 1); if (!now.has(e.m)) now.set(e.m, field(e)); }
    const preNow = new Set(pres.map((e) => e.m));
    const sig = JSON.stringify([[...now], [...times].filter(([, t]) => t > 1), [...preNow].sort()]);
    if (prev && sig === prev.sig) return;
    const changed = [];
    if (prev) {
      for (const [m, f] of now) {
        if (!prev.now.has(m)) changed.push(`+m${m} ${prev.pre.has(m) ? 'was pre' : 'new'}`);
        else if (prev.now.get(m) !== f) changed.push(`m${m} ${prev.now.get(m)} -> ${f}`);
      }
      for (const m of prev.now.keys()) if (!now.has(m)) changed.push(`-m${m} ${preNow.has(m) ? 'now pre' : 'gone'}`);
      for (const [m, t] of times) if (t > 1 && (prev.times.get(m) || 0) !== t) changed.push(`m${m} prepared ${t} times`);
      for (const m of preNow) if (!prev.pre.has(m) && !prev.now.has(m)) changed.push(`+m${m} pre, new`);
      for (const m of prev.pre) if (!preNow.has(m) && !now.has(m)) changed.push(`-m${m} pre, gone`);
    }
    out.changes.push({ i, prep: preps.map((e) => `m${e.m} n${e.n} ${field(e)}, ${e.draws} draws`),
      pre: pres.map((e) => `m${e.m}${e.drawn ? '' : ' (not drawn)'}`), stand: w.filter((e) => e.k === 'stand').map((e) => `b${e.b} ${e.got}`), changed });
    prev = { sig, now, times, pre: preNow };
  });
  return out;
}

// a scene's gated metrics (a pass: when it makes a draw)
function keysOf(m) {
  return [...METRICS, 'uni', 'gp', 'err', 'fbs', ...Object.keys(m.pass).filter((k) => m.passDraws[k] > 0).map((k) => `pass.${k}`), ...Object.keys(m.passDraws).map((k) => `passDraws.${k}`)];
}
const valueOf = (m, key) => { if (!m) return undefined; const [a, b] = key.split(/\.(.*)/s); return b !== undefined ? (m[a] || {})[b] : m[a]; };
const setValue = (m, key, v) => { const [a, b] = key.split(/\.(.*)/s); if (b === undefined) m[a] = v; else { m[a] = m[a] || {}; if (v) m[a][b] = v; else delete m[a][b]; } };
// the gated metrics of a scene's entry (was) and a result's (now): the keys of either
const gatedKeys = (was, now) => [...new Set([...keysOf(was), ...keysOf(now)])];
const own = (o, k) => !!o && Object.hasOwn(o, k);

// a result against the baseline -> { kind: 'bad-renderer' | 'no-entry' | 'setup' | 'same', rises: [{ scene, key, was, now }],
// lowered: [...], missing: [scenes the result lacks], errors: [scene: error] }
function compare(base, res) {
  if (!knownRenderer(res.renderer)) return { kind: 'bad-renderer', rises: [], lowered: [], missing: [], errors: [] };
  const entry = base && own(base.renderers, res.renderer) ? base.renderers[res.renderer] : null;
  if (!entry) return { kind: 'no-entry', renderers: Object.keys((base && base.renderers) || {}), rises: [], lowered: [], missing: [], errors: [] };
  if (!sameSetup(res, entry)) return { kind: 'setup', rises: [], lowered: [], missing: [], errors: [] };
  const rises = [], lowered = [], missing = [], errors = [];
  for (const [scene, was] of Object.entries(entry.scenes)) {
    const now = res.scenes[scene];
    if (!now) { missing.push(scene); continue; }
    if (now.error) { errors.push(`${scene}: ${now.error}`); continue; }
    for (const key of gatedKeys(was, now)) {
      const a = valueOf(was, key) || 0, b = valueOf(now, key) || 0;
      // (frames: the fixed clock's count, equal or the clock did not hold)
      if (key === 'frames' ? b !== a : b > a + 1e-9) rises.push({ scene, key, was: a, now: b });
      else if (b < a && key !== 'frames') lowered.push({ scene, key, was: a, now: b });
    }
  }
  return { kind: 'same', rises, lowered, missing, errors };
}

// the scene update stores: each gated metric at the lower of the entry's and the result's, unless it is a raise named with
// --raise (named: a set of '<scene> <metric>');
// what is not gated (a pass that makes no draw) as measured
function keep(scene, was, now, named) {
  if (!was || !now || now.error) return now;
  const out = JSON.parse(JSON.stringify(now));
  for (const key of gatedKeys(was, now)) if (!named.has(`${scene} ${key}`)) setValue(out, key, Math.min(valueOf(was, key) || 0, valueOf(now, key) || 0));
  return out;
}

// the entry a new renderer's result is held to: the lowest of the other renderers' entries over the same clock and reps,
// metric by metric (the work is the app's, the same on any renderer), or null when there is none
function refEntry(renderers, res) {
  const same = Object.keys(renderers).filter((r) => r !== res.renderer && sameSetup(renderers[r], res)).map((r) => renderers[r]);
  if (!same.length) return null;
  const scenes = {};
  for (const e of same) {
    for (const [scene, m] of Object.entries(e.scenes)) scenes[scene] = scenes[scene] ? keep(scene, scenes[scene], m, new Set()) : m;
  }
  return Object.assign(setupOf(res), { scenes });
}

// the baseline after `update` with a result -> { next, refuse: [why not], compare }
function apply(base, res, o = {}) {
  const renderers = (base && base.renderers) || {};
  const c = compare(base, res), refuse = [], raise = o.raise || [];
  const prev = own(renderers, res.renderer) ? renderers[res.renderer] : null;
  // (the entry the result is held to: its own; a new renderer's, the others'; none when the setup changed)
  let ref = c.kind === 'same' ? prev : null, cc = c;
  if (c.kind === 'bad-renderer') refuse.push(`the renderer could not be read (${JSON.stringify(res.renderer)}): no entry is made for it`);
  else if (c.kind === 'no-entry' && !o.init) refuse.push(`no entry for this renderer (${res.renderer}): --init`);
  else if (c.kind === 'setup' && !(o.init && o.why)) refuse.push(`the result's clock, reps or places (${JSON.stringify(setupOf(res))}) are not its entry's (${JSON.stringify(setupOf(prev))}): measure with ci/glide_ratchet.js run, or, when the setup is meant to change, make the entry again with --init --why '<reason>'`);
  else if (c.kind === 'no-entry') { ref = refEntry(renderers, res); if (ref) cc = compare({ renderers: { [res.renderer]: ref } }, res); }
  const names = cc.kind === 'same' ? cc.rises.map((x) => `${x.scene} ${x.key}`) : [];
  if (cc.kind === 'same') {
    if (cc.missing.length || cc.errors.length) refuse.push(`scenes that did not run: ${[...cc.missing, ...cc.errors].join('; ')}`);
    const unnamed = names.filter((n) => !raise.includes(n));
    const against = ref === prev ? '' : ' (against the other renderers\' entries: the work is the same on any renderer)';
    if (unnamed.length) refuse.push(`these rose${against}: ${cc.rises.filter((x) => unnamed.includes(`${x.scene} ${x.key}`)).map((x) => `${x.scene} ${x.key} ${x.was} -> ${x.now}`).join('; ')}: make the glide lighter, or, when the work is meant, name each with --raise '<scene> <metric>' and give --why '<reason>'`);
    else if (names.length && !o.why) refuse.push('--raise needs --why \'<reason>\'');
  } else if (c.kind !== 'bad-renderer') {
    const bad = Object.entries(res.scenes).filter(([, m]) => m.error).map(([k, m]) => `${k}: ${m.error}`);
    if (bad.length) refuse.push(`scenes that did not run: ${bad.join('; ')}`);
  }
  // (an entry is made at the commit its dist was built from, which only a clean stamp or a --made on a dist with none says)
  if (res.commitFrom === 'unknown') {
    refuse.push('the result\'s commit is unknown (a --dist or --url run with no BUILD_COMMIT): '
      + 'measure again with --made <sha>, the commit the dist was built from');
  } else if (res.commitFrom === 'head') {
    refuse.push('the dist has no BUILD_COMMIT, so its commit is not known (HEAD is only where the checkout\'s own dist/ was built): '
      + 'rebuild it with python3 build.py, or measure again with --made <sha>');
  } else if (res.commitFrom === 'stamp-dirty') {
    refuse.push('the dist was built from a tree with uncommitted changes to tracked files (BUILD_COMMIT ends in -dirty), '
      + 'which is made at no commit: commit them, rebuild and measure again');
  } else if (!res.commit) {
    refuse.push('the result has no commit: measure again with --made <sha>');
  }
  const stray = raise.filter((n) => !names.includes(n));
  if (stray.length) refuse.push(`--raise names no rise: ${stray.join('; ')}`);
  const named = new Set(names), scenes = {};
  for (const [scene, now] of Object.entries(res.scenes)) scenes[scene] = keep(scene, ref && ref.scenes[scene], now, named);
  const entry = Object.assign(setupOf(res), { made: res.commit || null, scenes });
  const raised = [...((prev && prev.raised) || []), ...(names.length ? [{ keys: names, why: o.why, made: res.commit || null }] : [])];
  if (raised.length) entry.raised = raised;
  if (c.kind === 'setup') entry.setup = [...(prev.setup || []), { was: setupOf(prev), why: o.why, made: res.commit || null }];
  else if (prev && prev.setup) entry.setup = prev.setup;
  const next = { about: ABOUT, renderers: Object.assign({}, renderers) };
  if (!refuse.length) next.renderers[res.renderer] = entry;
  return { next, refuse, compare: c };
}

const report = (c, res) => {
  if (c.kind === 'bad-renderer') return [`the renderer could not be read (${JSON.stringify(res.renderer)})`];
  if (c.kind === 'no-entry') return [`no entry for this renderer (${res.renderer}); the entries are for: ${c.renderers.join('; ') || 'none'}`];
  if (c.kind === 'setup') return [`the result's clock, reps or places are not its entry's`];
  return [
    ...c.rises.map((x) => `ROSE ${x.scene} ${x.key}: ${x.was} -> ${x.now}`),
    ...c.missing.map((s) => `did not run: ${s}`), ...c.errors.map((e) => `error: ${e}`),
    ...c.lowered.map((x) => `lower the baseline: ${x.scene} ${x.key} ${x.was} -> ${x.now}`),
  ];
};

// The commit an entry is `made` at: the commit the measured dist was built from. The sha on the one line of its BUILD_COMMIT (build.py
// writes it: HEAD's sha, and -dirty after it where a tracked file differed from HEAD) when that file is there (the checkout's own dist/
// is ROOT/dist); a --made <sha> beside a stamp must agree with it (one a prefix of the other); a dist with no stamp takes --made; else the
// checkout's HEAD for the checkout's own dist/ ('head'), and nothing ('unknown') for another dist or a --url.
// -> { commit, from: 'stamp' | 'stamp-dirty' | 'flag' | 'head' | 'unknown' } or { error }
const SHA = /^[0-9a-f]{7,40}$/i, STAMP = /^([0-9a-f]{7,40})(-dirty)?$/i;
function madeCommit({ made, stamp, ownDist, head }) {
  if (made != null && !SHA.test(made)) return { error: `--made ${JSON.stringify(made)} is no commit (7 to 40 hex digits)` };
  if (stamp != null) {
    const t = stamp.trim(), m = STAMP.exec(t);
    if (!m) return { error: `BUILD_COMMIT is no commit (7 to 40 hex digits, then -dirty or nothing): ${JSON.stringify(t.slice(0, 60))}` };
    const sha = m[1].toLowerCase();
    if (made != null && !sha.startsWith(made.toLowerCase()) && !made.toLowerCase().startsWith(sha)) {
      return { error: `--made ${made} is not the commit the dist records (BUILD_COMMIT: ${t}): `
        + 'the stamp is the dist\'s own record, --made is for a dist without one' };
    }
    return { commit: m[1], from: m[2] ? 'stamp-dirty' : 'stamp' };
  }
  if (made != null) return { commit: made, from: 'flag' };
  return ownDist ? { commit: head, from: 'head' } : { commit: null, from: 'unknown' };
}
// madeCommit for the run's options (dist: a directory, url: a served page, made: --made, head: the checkout's HEAD, root: the checkout)
function commitOf({ dist, url, made, head, root = ROOT }) {
  const dir = dist || (url ? null : path.join(root, 'dist')), file = dir ? path.join(dir, 'BUILD_COMMIT') : null;
  const stamp = file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  return madeCommit({ made, stamp, ownDist: !dist && !url, head });
}

// the result before its scenes: the setup it was measured at and the commit it is made at (madeCommit's)
const resultOf = (renderer, made) => ({ renderer, clock: CLOCK, reps: REPS, places: PLACES, commit: made.commit, commitFrom: made.from, scenes: {} });
// the options of `run` from the command line
function runOptions(argv) {
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const scenes = opt('scenes', SCENES.join(',')).split(',');
  // (a --made with no value after it is the empty string: madeCommit refuses it as it does any other that is no sha)
  const made = argv.includes('--made') ? (opt('made', null) ?? '') : null;
  return { dist: opt('dist', null), url: opt('url', null), made, scenes, prepLog: opt('prep-log', null) };
}

// measures the scenes on a built page -> the result
async function measure(o) {
  const P = require('../tools/glide_perf.js');
  const { COUNT, WORK } = require('../tools/glide_kit.js');
  const { launch } = require('../test/regress/perf/cdp.js');
  const INJECT = fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8');
  let head = null;
  try { head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { /* no git */ }
  const made = commitOf({ dist: o.dist, url: o.url, made: o.made, head });
  if (made.error) throw new Error(made.error);
  const { base, close } = await P.pageBase(o);
  const B = await launch({ inject: COUNT + '\n' + WORK + '\n' + INJECT, dpr: 1, kit: true });
  const renderer = await B.renderer('unknown');
  const res = resultOf(renderer, made);
  try {
    for (const key of o.scenes) {
      try {
        const go = await P.stepsScene(B, base, key);
        // (the fixed clock, render-ahead held live and the colour layer at full resolution: options a build without them
        // ignores)
        await B.ev(`__cmwSteps({ ahead: { cost: 1 }, clock: ${CLOCK}, half: false }), 1`);
        await P.settle(B);
        // (the steps view's idle job ended with no work left, started where it has some, as a frame of the view would
        // start it: what it makes ahead for the glides near the thread (the preimage grids, ring sizes and meshes, which
        // the ready gauge does not wait for) is made before the warm glides, and what the warm glides left to it before
        // the measured ones, not inside them on a machine that gave it less time; a job that has not ended after IDLE_MS
        // fails the scene, its error saying which scene, how long the wait took and what the page read last, IDLE_READ)
        const waitFailed = async (read, what, t0) => {
          const seen = await B.ev(read).catch((x) => 'unreadable: ' + String(x).slice(0, 80));
          throw new Error(`${what} (scene ${key}, waited ${Date.now() - t0} ms; the page read last: ${seen})`);
        };
        // (a condition awaited up to ms; on running out the scene fails with what, the time waited and what the page reads, in one shape for each wait)
        const waitOr = async (cond, ms, read, what) => {
          const t0 = Date.now();
          try { await B.until(cond, ms, 250); } catch (e) { await waitFailed(read, what, t0); }
        };
        const idleEnded = (when) => waitOr('(() => { const i = __cmwSvIdle({ watch: true }); return !i.busy && !i.left; })()', IDLE_MS, IDLE_READ,
          `the steps view's idle job did not end in ${IDLE_MS} ms ${when}`);
        // (the inverse warm-up queue drained, its programs linked, as the idle job's end: a band link asked for at queue time would otherwise land
        // inside a measured glide; bounded by progress (INV_SLICE_MS, INV_STALL_MS, INV_BACKSTOP_MS) and failing in the shape of waitOr, INV_READ;
        // a build without the queue's hook is recorded in the scene's invWait, and fails the scene where it has the idle job the queue runs beside;
        // returns what the scene's result records)
        const invDrained = async (when) => {
          const t0 = Date.now();
          let cur = await B.ev(INV_STATE);
          if (!cur.hook) {
            if (cur.idle) await waitFailed(INV_READ, `the inverse queue's hook is missing ${when}`, t0);
            return 'no queue hook';
          }
          const start = cur.jobs;
          let best = cur, last = t0;
          while (cur.jobs || cur.flushing || cur.links) {
            const now = Date.now();
            if (now - last >= INV_STALL_MS) await waitFailed(INV_READ, `the inverse queue made no progress in ${INV_STALL_MS} ms ${when}`, t0);
            if (now - t0 >= INV_BACKSTOP_MS) await waitFailed(INV_READ, `the inverse queue did not drain in ${INV_BACKSTOP_MS} ms ${when}`, t0);
            await new Promise((r) => setTimeout(r, INV_SLICE_MS));
            cur = await B.ev(INV_STATE);
            // (progress: fewer jobs, the flush done, fewer links; a queue made again with its count not falling is none)
            if (cur.jobs < best.jobs || (best.flushing && !cur.flushing) || cur.links < best.links) last = Date.now();
            best = { jobs: Math.min(best.jobs, cur.jobs), flushing: cur.flushing, links: Math.min(best.links, cur.links) };
          }
          return `${Date.now() - t0} ms from ${start} jobs`;
        };
        await idleEnded('before the warm glides');
        const glide = async (to) => { await go(to); await B.until(`!(${P.MOVING})`, 120000, 16); await P.settle(B, 10000); };
        await glide('last'); await glide(0);
        await B.until('(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()', 90000, 250).catch(() => {});
        await idleEnded('after the warm glides');
        const invWait = await invDrained('after the warm glides');
        // (a second warm pair: the queue's warm-up draws go through the glide's programs with other uniform values
        // (a stage, an edge, a target size), which each program holds (uHeld) in an order that varies from run to run;
        // the pair draws the glide's own values again, so the measured glides start from them, the programs the queue
        // linked still linked; it queues the inverse jobs again, held below)
        await glide('last'); await glide(0);
        await idleEnded('before the measured glides');
        // (the jobs held for the measured glides; the Play gate, which would wait for them, off: the chain is ready)
        await B.ev('__cmwSteps({ holdJobs: true, warmInv: false, gate: false }), 1');
        await P.settle(B);
        await B.ev('__gw.passes()');
        await B.ev(`__gw.start(() => ${P.MOVING}, { why: ${!!o.prepLog} })`);
        for (let i = 0; i < REPS; i++) { await glide('last'); await glide(0); }
        const frames = await B.ev('__gw.stop()');
        await B.ev('__cmwSteps({ holdJobs: false, warmInv: true, gate: true }), 1');
        res.scenes[key] = summarize(frames);
        res.scenes[key].invWait = invWait;
        if (o.prepLog) o.prepLog[key] = prepLog(frames);
        const m = res.scenes[key];
        console.log(`${key}: ${m.frames} frames; draws ${m.draws} (median ${m.draws50}), verts ${m.verts}, ${m.mpx} Mpx, full ${m.full}, uniforms ${m.uni}, GPU-process reads ${m.gp}, getError ${m.err}, checkFramebufferStatus ${m.fbs}; passes ${Object.entries(m.pass).map(([k, v]) => `${k} ${v}`).join(', ')}`);
      } catch (e) {
        res.scenes[key] = { error: String(e).slice(0, ERROR_CHARS) };
        console.log(`${key}: ERROR ${String(e).slice(0, ERROR_CHARS)}`);
      }
    }
  } finally {
    await B.close();
    close();
  }
  return res;
}

async function main(argv) {
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const mode = argv[0];
  const base = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : { renderers: {} };
  if (mode === 'run') {
    const ro = runOptions(argv);
    const logFile = ro.prepLog, log = logFile ? {} : null;
    const res = await measure(Object.assign({}, ro, { prepLog: log }));
    if (logFile) {
      fs.mkdirSync(path.dirname(path.resolve(logFile)), { recursive: true });
      fs.writeFileSync(logFile, JSON.stringify({ renderer: res.renderer, commit: res.commit, scenes: log }, null, 1) + '\n');
      for (const [k, l] of Object.entries(log)) console.log(`${k}: carryPrep in ${l.prepFrames} of ${l.frames} frames (${l.prepCalls} calls), ${l.changes.length} changes of layers`);
      console.log(`prep log: ${logFile}`);
    }
    const out = opt('out', path.join(ROOT, '.ci', 'glide', 'result.json'));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(res, null, 1) + '\n');
    console.log(`result: ${out} (${res.renderer})`);
    if (!argv.includes('--check')) return 0;
    argv = ['check', out];
  }
  if (argv[0] === 'check' || mode === 'update') {
    // (the result: the first argument that is not a flag or a flag's value)
    const file = argv.slice(1).find((x, i, a) => !x.startsWith('--') && !['--raise', '--why'].includes(a[i - 1]));
    if (!file) { console.error('usage: node ci/glide_ratchet.js check|update RESULT.json'); return 2; }
    const res = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (argv[0] === 'check') {
      const c = compare(base, res), lines = report(c, res);
      console.log(lines.length ? lines.join('\n') : 'every scene at its entry');
      const bad = c.kind !== 'same' || c.rises.length || c.missing.length || c.errors.length;
      if (bad) console.error('glide ratchet: the glide work rose (make it lighter, or, when meant, update --raise with --why), or this renderer has no entry, or a scene did not run');
      return bad ? 1 : 0;
    }
    const raise = [];
    for (let i = 0; i < argv.length; i++) if (argv[i] === '--raise') raise.push(argv[i + 1]);
    const { next, refuse, compare: c } = apply(base, res, { init: argv.includes('--init'), raise, why: opt('why', null) });
    console.log(report(c, res).join('\n'));
    if (refuse.length) { console.error(`refusing to write the baseline:\n${refuse.map((r) => `  ${r}`).join('\n')}`); return 1; }
    fs.writeFileSync(BASELINE, JSON.stringify(next, null, 1) + '\n');
    console.log('baseline written');
    return 0;
  }
  console.error("usage: node ci/glide_ratchet.js run [--dist DIR] [--scenes a,b] [--out FILE] [--check] [--prep-log FILE] | check RESULT.json | update RESULT.json [--init] [--raise '<scene> <metric>'... --why '<reason>']");
  return 2;
}

module.exports = {
  madeCommit, commitOf, resultOf, runOptions, SCENES, CLOCK, REPS, PLACES, METRICS, ABOUT, summarize, prepLog, compare, apply, report, knownRenderer,
};
if (require.main === module) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e); process.exit(2); });
