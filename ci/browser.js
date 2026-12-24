'use strict';
// The functional browser suites (test/*_cmd.js: the tour, constructions, touch, phone layouts, the i18n walks, export,
// sound, ...), one after another, each in its own headless Chrome: a fresh copy of the test/cdp_kit daemon whose port
// is this runner's server of dist/. Exit 1 when one fails; else 3 when one was not judged (its every timed row made no
// check: ci/browser_no_check.js's notJudged). Each suite's result goes to the log in a collapsible group; the job summary
// gets one row per suite.
//   node ci/browser.js [--shard ID] [--only REGEX] [--no-build] [--port N] [--wait] [--list] [--expect-renderer REGEX]
// --expect-renderer: the WebGL2 renderer that answers the first probe must match REGEX (as `llvmpipe`, or `Vulkan 1\.4\.318 \(llvmpipe`),
// else the run stops before any suite and exits 1, so another renderer's results are never reported as that one's.
// Suites are found by the glob, so a new one runs with no edit here (ci/browser_shards.js puts it in its catch-all
// shard); EXCLUDED (ci/browser_suites.js) lists the files that are not pass/fail suites and those that need the GPU
// machines. Speed is gated only by the perf suite on our GPU machines (gpu-gate.yml), and GitHub's machines render
// WebGL in software, so a suite's timing checks (frame budgets, BUDGET60, absolute time limits: TIMING) are reported
// with their numbers and do not fail the job; its correctness checks do. SOFTWARE lists the checks that fail only
// because those machines draw in software (each with its reason, and the evidence from the check's own detail), and
// KNOWN the failures that are understood and open (each with its reason): the summary prints both, the job does not
// fail on them.
// A run takes a lock for its worktree (.ci/browser.lock, ci/run_lock.js): it rewrites test/ci_cdp, .ci/browser and dist/, so a second
// run there would break the first. The second refuses and names the holder; --wait waits for it. A lock left by a run that was killed
// is removed, and so is the daemon it left behind.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { ROOT, PY, serve, summary, run, esc, onlyRe, noneSelected } = require('./lib');
const { SUITES, EXCLUDED, TIMING, SOFTWARE, KNOWN, HUNG_EXPECTED, PAGES, ALWAYS } = require('./browser_suites');
const { suitesOf } = require('./browser_shards');
const { VIEWS } = require('./suite_views');
const runLock = require('./run_lock');
const { noCheckOf, noCheckMarkdown, notJudged, guardLine } = require('./browser_no_check');

const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const only = opt('--only') ? onlyRe(opt('--only')) : null;
const shard = opt('--shard');
const EXPECT = opt('--expect-renderer') ? new RegExp(opt('--expect-renderer')) : null;
const gh = !!process.env.GITHUB_ACTIONS;
const OUT = path.join(ROOT, '.ci', 'browser');
const KIT = path.join(ROOT, 'test', 'cdp_kit');
// (the suites find dist/ at DIR/../../dist: the kit copy is a folder of test/, as test/cdp_kit/README.md says)
const COPY = path.join(ROOT, 'test', 'ci_cdp');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const secs = (ms) => `${(ms / 1000).toFixed(0)} s`;
let HELD = null;   // the lock this run holds (ci/run_lock.js), once main has it

// every test/*_cmd.js; -> the runs to make here, [{ file, run }] (a suite may run more than once: SUITES[f].runs; a
// shard may take some of them, 'file#label')
function selected() {
  const all = fs.readdirSync(path.join(ROOT, 'test')).filter((f) => /_cmd\.js$/.test(f)).sort();
  // (--include-excluded: the EXCLUDED files that --only names, run by hand: test/landscape_walls_cmd.js, ci/README.md)
  const suites = all.filter((f) => !EXCLUDED[f] || (only && argv.includes('--include-excluded') && only.test(f)));
  const pool = shard ? suitesOf(shard, suites) : suites, entries = pool.filter((e) => !only || only.test(e));
  const runs = [];
  for (const e of entries) {
    const [file, label] = e.split('#');
    for (const r of (SUITES[file] && SUITES[file].runs) || [{}]) if (!label || r.label === label) runs.push({ file, run: r });
  }
  return { all, runs, pool };
}

// the daemon and everything it started (Chrome): its own process group on POSIX, taskkill /T on Windows
// (POSIX: also after the daemon exited, its Chrome may still be in the group)
function killTree(child) {
  try {
    if (process.platform !== 'win32') process.kill(-child.pid, 'SIGKILL');
    else if (child.exitCode == null) require('child_process').spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
  } catch (e) { /* gone */ }
}

// waits for one of the files (or the daemon's exit, or the time limit); -> the file found, 'exit' or 'timeout'
async function waitFor(files, child, ms) {
  const t0 = Date.now();
  for (;;) {
    for (const f of files) if (fs.existsSync(f)) return f;
    if (child.exitCode != null || child.signalCode != null) return 'exit';
    if (Date.now() - t0 > ms) return 'timeout';
    await sleep(200);
  }
}

// the renderer, asked once, of the first run's own Chrome (before its suite), so a browser job needs no separate
// gpu_probe.js start: the same JSON in the log, the same line in the summary, and no WebGL2 fails
// the job with the same error. -> null until asked, then { webgl2, renderer, vendor, parallelCompile }
let PROBE = null;
// the renderer the daemons' Chrome is started with (test/cdp_kit/renderer.js: CI's lavapipe where the machine has it), said once; the
// probe below says which one answered
let RENDERER = require('../test/cdp_kit/renderer.js').resolveRenderer();
const rendererLine = () => `renderer: ANGLE ${RENDERER.angle}, chosen by ${RENDERER.source === 'CMW_ANGLE' ? 'CMW_ANGLE' : RENDERER.source === 'platform' ? 'the platform' : RENDERER.source === 'lavapipe' ? 'default: lavapipe found, as in CI' : 'default: no lavapipe'}`;
const { isSoftwareGL } = require('../test/lib/software_gl');
const PROBE_JS = `return await ev(\`(() => { const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return { webgl2: false };
  const e = gl.getExtension('WEBGL_debug_renderer_info');
  return { webgl2: true, renderer: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), vendor: e ? gl.getParameter(e.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    parallelCompile: !!gl.getExtension('KHR_parallel_shader_compile'), floatTargets: !!gl.getExtension('EXT_color_buffer_float'), maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE) }; })()\`);`;
function reportProbe(info) {
  const software = !info.webgl2 || isSoftwareGL(info.renderer, info.vendor);
  const machine = `${require('os').platform()} ${require('os').arch()} · ${(require('os').cpus()[0] || {}).model} · ${require('os').cpus().length} cores`;
  const flags = [`--use-angle=${RENDERER.angle}`, ...RENDERER.args, process.env.CMW_CHROME_ARGS].filter(Boolean).join(' ');
  console.log(`${rendererLine()}; drawn by: ${info.webgl2 ? info.renderer : 'no WebGL2'}`);
  if (RENDERER.warning) console.log(`warning: ${RENDERER.warning}`);
  // (lavapipe chosen and another renderer drew, with a container's Chrome wrapper variable set: named, as the kit cannot undo it)
  const away = require('../test/cdp_kit/renderer.js').drawnAway(process.env, RENDERER.angle, info.webgl2 ? info.renderer : null);
  if (away) { console.log(`warning: ${away}`); summary(`**Warning:** ${esc(away)}  \n`); }
  console.log(JSON.stringify(Object.assign({ software, machine }, info, { flags }), null, 1));
  if (RENDERER.warning) summary(`**Warning:** ${esc(RENDERER.warning)}  \n`);
  summary(`**WebGL2:** ${info.webgl2 ? esc(info.renderer) : 'none'}${software ? ' (software rendering)' : ''} · parallel compile ${info.parallelCompile ? 'yes' : 'no'}  \n${esc(machine)} · \`${esc(flags)}\`\n`);
}
// one run of one suite in a fresh daemon; -> { out (its return value), error, log, ms } (noWebgl2: the job's first
// daemon has no WebGL2, and nothing else runs)
async function runOne(file, run, port) {
  fs.rmSync(COPY, { recursive: true, force: true });
  fs.cpSync(KIT, COPY, { recursive: true, filter: (s) => !/[\\/](q|shots|chprof-[^\\/]*)$/.test(s) });
  // the suites read the port from the copy's cdpd.js (/localhost:(\d+)/), and its load() opens it
  const daemon = path.join(COPY, 'cdpd.js');
  fs.writeFileSync(daemon, fs.readFileSync(daemon, 'utf8').replace(/localhost:8793/g, `localhost:${port}`));
  const env = Object.assign({}, process.env, {
    // the suites that take the server from the environment (sound_*: CMW_PORT; export: CMW_BASE)
    CMW_PORT: String(port), CMW_BASE: `http://localhost:${port}/`,
    // every page opens in the steps view (pin_view.js), except those of a suite tagged classic(why) or port(...) in
    // ci/suite_views.js, which stay on the classic views until the steps view has what they test
    CMW_VIEW: VIEWS[file] && VIEWS[file].view !== 'steps' ? 'classic' : (process.env.CMW_VIEW || ''),
  }, run.env || {});
  // (CMW_COVERAGE: a directory where each run's daemon writes the functions it ran, as <file>[#label].json.part, which the
  // run's verdict keeps or removes: ci/suite_reach.js)
  if (process.env.CMW_COVERAGE) env.CMW_COVERAGE_OUT = coverageOf(file, run) + '.part';
  const t0 = Date.now();
  const child = spawn(process.execPath, [daemon], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32' });
  if (HELD) HELD.daemon(child.pid, daemon);
  let log = '';
  child.stdout.on('data', (d) => { log += d; });
  child.stderr.on('data', (d) => { log += d; });
  const Q = path.join(COPY, 'q'), FATAL = path.join(Q, 'FATAL');
  try {
    const up = await waitFor([path.join(Q, 'READY'), FATAL], child, 90 * 1000);
    if (!up.endsWith('READY')) return { error: `the daemon did not start (${up === 'exit' ? `exit ${child.exitCode != null ? child.exitCode : child.signalCode}` : path.basename(up)})`, log: log + readIf(FATAL), ms: Date.now() - t0 };
    if (!PROBE) {
      fs.writeFileSync(path.join(Q, '0.tmp'), PROBE_JS);
      fs.renameSync(path.join(Q, '0.tmp'), path.join(Q, '0.js'));
      const got = await waitFor([path.join(Q, '0.out'), FATAL], child, 60 * 1000);
      let info = null;
      try { info = got.endsWith('0.out') ? JSON.parse(fs.readFileSync(got, 'utf8')) : null; } catch (e) { info = null; }
      PROBE = info && typeof info === 'object' && !info.__daemonError ? info : { webgl2: false };
      reportProbe(PROBE);
      if (!PROBE.webgl2) return { noWebgl2: true, error: 'no WebGL2 in headless Chrome', log: log + readIf(FATAL), ms: Date.now() - t0 };
      if (EXPECT && !EXPECT.test(PROBE.renderer)) return { wrongRenderer: PROBE.renderer, error: `drawn by ${PROBE.renderer}, not ${EXPECT}`, log, ms: Date.now() - t0 };
    }
    const body = fs.readFileSync(path.join(ROOT, 'test', file), 'utf8');
    // (a preamble on the suite's first line keeps its line numbers)
    fs.writeFileSync(path.join(Q, '1.tmp'), (run.preamble ? run.preamble.replace(/\n/g, ' ') + ' ' : '') + body);
    fs.renameSync(path.join(Q, '1.tmp'), path.join(Q, '1.js'));
    const done = await waitFor([path.join(Q, '1.out'), FATAL], child, (run.timeoutMin || 30) * 60 * 1000);
    const ms = Date.now() - t0;
    if (done === 'timeout') return { error: `no result after ${run.timeoutMin || 30} min`, log, ms };
    if (!done.endsWith('1.out')) return { error: `the daemon stopped (${path.basename(done)})`, log: log + readIf(FATAL), ms };
    let out;
    try { out = JSON.parse(fs.readFileSync(done, 'utf8')); } catch (e) { return { error: `the result is not JSON: ${e.message}`, log, ms }; }
    return { out, log, ms };
  } finally {
    try { fs.writeFileSync(path.join(Q, 'QUIT'), ''); } catch (e) { /* no queue: the daemon never got that far */ }
    await waitFor([], child, 5000);
    killTree(child);
    if (HELD) HELD.daemon(null);
    keepShots(file, run);
    fs.rmSync(COPY, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  }
}
const readIf = (f) => (fs.existsSync(f) ? '\n' + fs.readFileSync(f, 'utf8') : '');
// (a run's coverage file under CMW_COVERAGE)
const coverageOf = (file, r) => path.join(path.resolve(process.env.CMW_COVERAGE), require('./suite_reach').coverageName(file, r.label));
const shotsDir = (file, run) => path.join(OUT, 'shots', file.replace(/\.js$/, '') + (run.label ? '-' + run.label.replace(/[^\w.-]+/g, '_') : ''));
function keepShots(file, run) {
  const s = path.join(COPY, 'shots');
  if (!fs.existsSync(s)) return;
  const d = shotsDir(file, run);
  fs.rmSync(d, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(d), { recursive: true });
  fs.renameSync(s, d);
}

// the checks that failed, from a suite's return value ({ pass, fails: [{ name, got }] }, fails as [name, false, detail]
// or names with the details in info, { ok }, { pass, of }); null when it has no verdict this runner can read
function failures(out) {
  if (out == null || typeof out !== 'object' || Array.isArray(out)) return null;
  if (out.__daemonError) return [{ name: 'the suite threw', detail: out.__daemonError }];
  // (#1328) answers the kit could not give as data that the suite did not read: a page exception, a wait that ran out
  const kit = Array.isArray(out.kitFaults) && out.kitFaults.length ? [{ name: 'the kit answered a page exception or a wait that ran out, and the suite read on', detail: out.kitFaults }] : [];
  // (a suite whose fails are names keeps each check's detail in out.info[name]: the release smokes)
  const info = out.info && typeof out.info === 'object' && !Array.isArray(out.info) ? out.info : {};
  const item = (f) => (Array.isArray(f) ? { name: String(f[0]), detail: f[2] } : typeof f === 'string' ? { name: f, detail: info[f] }
    : { name: String(f.name || f.check || f.msg || JSON.stringify(f)), detail: f.got !== undefined ? f.got : f.info !== undefined ? f.info : f.detail });
  const list = Array.isArray(out.fails) ? out.fails.map(item) : Array.isArray(out.failed) ? out.failed.map(item) : null;
  const verdict = typeof out.pass === 'boolean' ? out.pass : typeof out.ok === 'boolean' ? out.ok
    : typeof out.pass === 'number' && typeof out.of === 'number' ? out.pass === out.of : list ? !list.length : null;
  if (verdict == null) return null;
  if (list && list.length) return list.concat(kit);
  if (verdict && kit.length) return kit;
  return verdict ? [] : [{ name: typeof out.pass === 'number' ? `${out.pass} of ${out.of} checks passed` : 'the suite says it failed', detail: out }];
}
// the entry of a list (TIMING, SOFTWARE, KNOWN) that a failed check matches: by name, and, when the entry has a
// `measured` predicate, only when the check's detail shows that cause
const matches = (list, f) => (list || []).find((k) => {
  if (!k.re.test(f.name)) return false;
  try { return !k.measured || !!k.measured(f.detail); } catch (e) { return false; }
});
// a timing check that missed its budget (and, when it asserts more, whose other part held)
const isTiming = (file, f) => /BUDGET60/.test(f.name) || !!matches(TIMING[file], f);
const short = (v, n = 300) => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s === undefined ? '' : s.length > n ? s.slice(0, n) + '…' : s; };

async function main() {
  const { all, runs, pool } = selected();
  // (an --only that selects nothing fails; a shard with no suites is a success, the shard matrix leaves those out)
  if (only && !runs.length) return noneSelected('ci/browser.js', opt('--only'), pool.length, shard ? `suites of shard ${shard}` : 'suites');
  if (argv.includes('--list')) { for (const x of runs) console.log(x.file + (x.run.label ? '#' + x.run.label : '')); return 0; }
  if (!runs.length) { summary(`### Browser suites${shard ? ' (' + shard + ')' : ''}: none selected\n`); return 0; }
  HELD = await runLock.acquire(path.join(ROOT, '.ci', 'browser.lock'), { wait: argv.includes('--wait') });
  if (!argv.includes('--no-build') && run(PY, ['build.py']) !== 0) throw new Error('build failed');
  // the extra pages some suites open (old versions of the app, built from their commits; the published page as served)
  const dist = path.join(ROOT, 'dist');
  for (const p of new Set([...ALWAYS, ...runs.flatMap((x) => (SUITES[x.file] && SUITES[x.file].pages) || [])])) PAGES[p](dist, p);
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve(dist, Number(opt('--port', 0)));
  const port = srv.server.address().port;
  console.log(`dist/ at ${srv.base}; ${runs.length} run(s)${shard ? ` of shard ${shard}` : ''}`);
  const rows = [], timing = [], soft = [], known = [], noCheck = [], notes = [], hungLoads = [];
  let failed = 0, n = 0, unjudged = 0;
  const t00 = Date.now();
  try {
    for (const { file, run: r } of runs) {
      const cfg = SUITES[file] || {};
      n++;
      const name = file + (r.label ? ` (${r.label})` : '');
      let res = await runOne(file, Object.assign({ timeoutMin: cfg.timeoutMin }, r), port);
      // (lavapipe was found and chosen, but Chrome has no WebGL2 with the Vulkan flags here: the run goes on with SwiftShader, once)
      if (res.noWebgl2 && RENDERER.source === 'lavapipe') {
        console.log('warning: Chrome has no WebGL2 through lavapipe on this machine; the suites run with SwiftShader (CMW_ANGLE=swiftshader), which CI does not use');
        process.env.CMW_ANGLE = 'swiftshader';
        RENDERER = require('../test/cdp_kit/renderer.js').resolveRenderer();
        PROBE = null;
        res = await runOne(file, Object.assign({ timeoutMin: cfg.timeoutMin }, r), port);
      }
      // (gpu_probe.js's error and exit code: the suites never run on a Chrome without WebGL2)
      if (res.noWebgl2) { console.error('::error title=No WebGL2::headless Chrome has no WebGL2 on this machine'); return 1; }
      if (res.wrongRenderer) { console.error(`::error title=Another renderer::drawn by ${res.wrongRenderer}, not --expect-renderer ${EXPECT}: no suite was run`); return 1; }
      const fl = res.error ? [{ name: res.error }] : (res.out && res.out.__daemonError ? failures(res.out) : cfg.verdict ? cfg.verdict(res.out) : failures(res.out))
        || [{ name: 'no verdict in the result (fails, ok, or pass/of)', detail: res.out }];
      const t = fl.filter((f) => isTiming(file, f));
      const sw = fl.filter((f) => !t.includes(f) && matches(SOFTWARE[file], f));
      const k = fl.filter((f) => !t.includes(f) && !sw.includes(f) && matches(KNOWN[file], f));
      const hard = fl.filter((f) => !t.includes(f) && !sw.includes(f) && !k.includes(f));
      for (const f of t) timing.push({ name, f });
      for (const f of sw) soft.push({ name, f, why: matches(SOFTWARE[file], f).why });
      for (const f of k) known.push({ name, f, why: matches(KNOWN[file], f).why });
      const nc = noCheckOf(res.out);
      // (a wait that went on the page's own state with its document still loading: H.settled's hung, the command file's kitHung)
      const hungOf = res.out && Array.isArray(res.out.kitHung) ? res.out.kitHung.map(String) : [];
      for (const h of hungOf) hungLoads.push({ name, h, expected: !!HUNG_EXPECTED[file] });
      for (const row of nc) noCheck.push({ name, row });
      const ok = !hard.length;
      const nj = ok && notJudged(res.out);
      if (!ok) failed++;
      if (nj) unjudged++;
      if (process.env.CMW_COVERAGE) require('./suite_reach').settleCoverage(coverageOf(file, r), ok);
      // (a passing suite's screenshots are not kept, unless it reports with them: SUITES[f].keepShots)
      if (ok && !(SUITES[file] && SUITES[file].keepShots)) fs.rmSync(shotsDir(file, r), { recursive: true, force: true });
      fs.writeFileSync(path.join(OUT, name.replace(/[^\w.-]+/g, '_') + '.json'), JSON.stringify({ file, run: r.label, ms: res.ms, error: res.error, out: res.out }, null, 1));
      const head = `${!ok ? 'FAIL' : nj ? 'NOT JUDGED' : 'pass'} ${name} (${secs(res.ms)})${t.length ? `, ${t.length} timing` : ''}${sw.length ? `, ${sw.length} software` : ''}${k.length ? `, ${k.length} known` : ''}${nc.length ? `, ${nc.length} no check` : ''}`;
      console.log(gh ? `::group::${head}` : `== ${head}`);
      if (res.out && res.out.pass != null && res.out.of != null) console.log(`${res.out.pass} of ${res.out.of}`);
      if (guardLine(res.out)) console.log(`  ${guardLine(res.out)}${nj ? ' (not judged: every timed row made no check)' : ''}`);
      // (a suite that reports, SUITES[f].logLine: its result in one line of the log, readable with the job's log alone)
      if (res.out && SUITES[file] && SUITES[file].logLine) { try { console.log(SUITES[file].logLine(res.out)); } catch (e) { console.log(`logLine: ${e.message}`); } }
      // (and SUITES[f].note: a line for the job's summary, e.g. the layout rows a PR fixed, to lower the baseline)
      if (res.out && SUITES[file] && SUITES[file].note) { try { const nt = SUITES[file].note(res.out); if (nt) notes.push(`- \`${name}\`: ${nt}`); } catch (e) { /* no note */ } }
      for (const f of hard) console.log(`  FAIL ${f.name}${f.detail !== undefined ? ': ' + short(f.detail, 2000) : ''}`);
      for (const f of t) console.log(`  timing (not gated) ${f.name}: ${short(f.detail, 600)}`);
      for (const f of sw) console.log(`  software renderer (not gated here) ${f.name}: ${short(f.detail, 600)}`);
      for (const f of k) console.log(`  known ${f.name}: ${short(f.detail, 600)}`);
      for (const row of nc) console.log(`  no check (the runner was late for it, not a failure) ${row}`);
      for (const h of hungOf) console.log(`  document still loading (${HUNG_EXPECTED[file] ? 'expected' : 'NOT expected'}; not gated): ${h}`);
      if (!ok && res.log) console.log('-- daemon log --\n' + res.log.slice(-4000));
      if (!ok && res.out && res.out.logs) console.log('-- page console --\n' + short(res.out.logs, 4000));
      if (gh) console.log('::endgroup::');
      if (!ok && gh) console.log(`::error title=${name} failed::${esc(short(hard[0].name + (hard[0].detail !== undefined ? ': ' + short(hard[0].detail, 200) : ''), 300))}`);
      if (t.length && gh) console.log(`::warning title=${name}: timing (not gated)::${esc(short(t.map((f) => f.name).join('; '), 300))}`);
      if (nc.length && gh) console.log(`::warning title=${name}: rows made no check::${esc(short(nc.join('; '), 300))}`);
      if (hungOf.length && !HUNG_EXPECTED[file] && gh) console.log(`::warning title=${name}: the document was still loading during a wait::${esc(short(hungOf.join('; '), 300))}`);
      const res1 = nj ? 'not judged: every timed row made no check' : res.out && typeof res.out.pass === 'number' && typeof res.out.of === 'number' ? `${res.out.pass}/${res.out.of}` : ok ? 'pass' : '';
      rows.push(`| ${nj ? '⏸️' : ok ? (t.length || sw.length || k.length || nc.length ? '✅⚠️' : '✅') : '❌'} | \`${name}\` | ${secs(res.ms)} | ${esc(short([res1, ...hard.slice(0, 3).map((f) => f.name)].filter(Boolean).join('; '), 240))} | ${t.length || ''} | ${sw.length || ''} | ${k.length || ''} |`);
    }
  } finally { srv.server.close(); }
  const md = [`### Browser suites${shard ? ` (${shard})` : ''}: ${n - failed - unjudged} of ${n} passed${unjudged ? `, ${unjudged} not judged` : ''}, ${secs(Date.now() - t00)}`, '',
    `${process.platform}${process.env.CMW_ANGLE ? ', ' + process.env.CMW_ANGLE : ''}. Timing checks are reported, not gated (speed is gated on the GPU machines).`, '',
    '| | suite | time | result | timing | software | known |', '|---|---|---|---|---|---|---|', ...rows, ''];
  if (timing.length) md.push('<details><summary>Timing checks that missed their budget (not gated)</summary>', '', '| suite | check | measured |', '|---|---|---|',
    ...timing.map((x) => `| \`${x.name}\` | ${esc(short(x.f.name, 160))} | ${esc(short(x.f.detail, 240))} |`), '', '</details>', '');
  if (soft.length) md.push('<details><summary>Checks that fail only on the software renderer (listed in ci/browser_suites.js SOFTWARE, not gated here)</summary>', '',
    '| suite | check | why | detail |', '|---|---|---|---|',
    ...soft.map((x) => `| \`${x.name}\` | ${esc(short(x.f.name, 160))} | ${esc(x.why)} | ${esc(short(x.f.detail, 200))} |`), '', '</details>', '');
  if (known.length) md.push('**Known failures (listed in ci/browser_suites.js, not gated):**', '', '| suite | check | why |', '|---|---|---|',
    ...known.map((x) => `| \`${x.name}\` | ${esc(short(x.f.name, 160))} | ${esc(x.why)} |`), '');
  md.push(...noCheckMarkdown(noCheck, esc, short));
  const ex = all.filter((f) => EXCLUDED[f]);
  if (notes.length) md.push(...notes, '');
  md.push(`<details><summary>Not run here (${ex.length} files: ci/browser_suites.js EXCLUDED)</summary>`, '', ...ex.map((f) => `- \`${f}\`: ${esc(EXCLUDED[f])}`), '', '</details>', '');
  // (a wait that went on the page's own state with its document still loading: the suites that hold a request on purpose, HUNG_EXPECTED, in one
  // collapsed line; every other under its own heading)
  const hungSay = (l) => l.map((x) => `- \`${x.name}\`: ${esc(short(x.h, 300))}`);
  const hungOther = hungLoads.filter((x) => !x.expected), hungExp = hungLoads.filter((x) => x.expected);
  if (hungOther.length) md.push(`**Suites whose run waited with the document still loading and are not in ci/browser_suites.js HUNG_EXPECTED (${hungOther.length}; not gated: the wait went on the page's own state):**`, '', ...hungSay(hungOther), '');
  if (hungExp.length) md.push(`<details><summary>${hungExp.length} expected waits with the document still loading (${[...new Set(hungExp.map((x) => x.name))].map((n) => `\`${n}\``).join(', ')}: HUNG_EXPECTED)</summary>`, '', ...hungSay(hungExp), '', '</details>', '');
  summary(md.join('\n'));
  // (3: nothing failed, but a suite was not judged: invalid, a run to repeat)
  return failed ? 1 : unjudged ? 3 : 0;
}
main().then((rc) => process.exit(rc), (e) => { console.error(e); summary(`### Browser suites: setup problem\n\n\`${esc(String(e.message || e))}\`\n`); process.exit(2); });
