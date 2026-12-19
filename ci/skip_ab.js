'use strict';
// The staged exclusion's frame with it on, a base build against this checkout's (#3745: the reduced far members make both of
// test/steps_staged_skip_cmd.js's ratio frames cheaper, the one with the exclusion off the more, so its ratio rows read a cheaper
// denominator; this is the frame a person sees):
//   node ci/skip_ab.js [--base REF] [--pairs N] [--keep]      REF defaults to origin/claude/funny-darwin-l5uis3, N to MIN_PAIRS
// Builds REF in a worktree (this checkout's copy of the suite, KIT, in it, so both record the same) and the working tree, then runs
// the suite in each by turns, the base first, N pairs, on this host. Each run records, per ratio row's place (dpr and x), the
// longest frame callback with the exclusion off and on (info.ms). A run that made no check of a place (its noCheck: the load or
// the renderer, ci/perf_busy.js's guard) leaves that pair out for the place. Per place, the median over the pairs counted of
// (head - base) of the on frame's ms must be at most MAX_MS, with at least MIN_PAIRS pairs counted; exit 1 otherwise.
// verdict(pairs) is the rule, exported for test/t_skip_ab_verdict.js; the run is the module's main.
// Needs the browser setup of ci/README.md (CHROME_BIN, CMW_ANGLE, CMW_CHROME_ARGS).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { ROOT } = require('./lib');

const MAX_MS = 75, MIN_PAIRS = 5, SUITE = 'steps_staged_skip_cmd.js';
// Files the run needs in a tree that predates them.
const KIT = ['test/' + SUITE, 'ci/suite_views.js', 'ci/browser_shards.js'];
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
// pairs: [{ base, head }], each a run's { ms: { place: { off, on } }, noCheck: [names] } -> { code, lines, places }
function verdict(pairs) {
  const places = {}, lines = [];
  const unchecked = (run, at) => (run.noCheck || []).some((s) => s.startsWith(at + ':'));
  for (const { base, head } of pairs) {
    for (const at of Object.keys(base.ms || {})) {
      const p = places[at] || (places[at] = { d: [], left: 0 });
      if (!head.ms || !head.ms[at] || unchecked(base, at) || unchecked(head, at)) { p.left++; continue; }
      p.d.push(+(head.ms[at].on - base.ms[at].on).toFixed(1));
    }
  }
  let code = Object.keys(places).length ? 0 : 1;
  if (!Object.keys(places).length) lines.push('no place timed: the base recorded none');
  for (const [at, p] of Object.entries(places)) {
    const m = p.d.length ? median(p.d) : null, ok = p.d.length >= MIN_PAIRS && m <= MAX_MS;
    if (!ok) code = 1;
    lines.push(`${ok ? 'ok  ' : 'FAIL'} ${at}: the on frame, head - base, ms ${p.d.join(' ')}; median ${m == null ? '-' : m} (at most ${MAX_MS}), ${p.d.length} pairs counted (at least ${MIN_PAIRS})${p.left ? `, ${p.left} left out` : ''}`);
    p.median = m;
  }
  return { code, lines, places };
}

function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
  const BASE = opt('--base', 'origin/claude/funny-darwin-l5uis3'), N = +opt('--pairs', MIN_PAIRS);
  const sh = (cmd, args, cwd) => {
    const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
    return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || '') };
  };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'skip_ab-')), base = path.join(tmp, 'base');
  let code = 1;
  try {
    const w = sh('git', ['worktree', 'add', '--detach', base, BASE], ROOT);
    if (!w.ok) throw new Error('worktree ' + BASE + ': ' + w.out);
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(base, 'node_modules'));
    for (const f of KIT) fs.copyFileSync(path.join(ROOT, f), path.join(base, f));
    for (const dir of [base, ROOT]) if (!sh('python3', ['build.py'], dir).ok) throw new Error(dir + ': build failed');
    // (one run of the suite in dir -> its { ms, noCheck }, the renderer's line logged)
    const run = (name, dir) => {
      const r = sh('node', ['ci/browser.js', '--no-build', '--only', '^' + SUITE.replace(/\./g, '\\.') + '$'], dir);
      const drawn = r.out.split('\n').find((l) => /drawn by:/.test(l));
      const f = path.join(dir, '.ci', 'browser', SUITE + '.json');
      if (!fs.existsSync(f)) throw new Error(name + ': no result\n' + r.out.slice(-2000));
      let o = JSON.parse(fs.readFileSync(f, 'utf8')).out;
      if (typeof o === 'string') o = JSON.parse(o);
      const ms = (o.info && o.info.ms) || {};
      console.log(`${name}: ${Object.entries(ms).map(([k, v]) => `${k} ${v.off}/${v.on}`).join('; ')}${drawn ? ` (${drawn.trim()})` : ''}`);
      return { ms, noCheck: o.noCheck || [] };
    };
    const pairs = [];
    for (let i = 1; i <= N; i++) pairs.push({ base: run(`base ${i}`, base), head: run(`head ${i}`, ROOT) });
    const v = verdict(pairs);
    for (const l of v.lines) console.log(l);
    code = v.code;
    console.log(code ? 'FAIL' : 'PASS: the frame with the exclusion on is no slower than the base\'s at any place');
  } finally {
    if (!argv.includes('--keep')) {
      sh('git', ['worktree', 'remove', '--force', base], ROOT);
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  process.exit(code);
}

module.exports = { verdict, median, MAX_MS, MIN_PAIRS };
if (require.main === module) main();
