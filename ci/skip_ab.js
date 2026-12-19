'use strict';
// The staged exclusion's frame with it on, a base build against this checkout's (#3745: the reduced far members make both of
// test/steps_staged_skip_cmd.js's ratio frames cheaper, the one with the exclusion off the more, so its ratio rows read a cheaper
// denominator; this is the frame a person sees):
//   node ci/skip_ab.js [--base REF] [--pairs N] [--out FILE] [--in FILE]... [--keep]
// REF defaults to origin/claude/funny-darwin-l5uis3, N to 5. Builds REF in a worktree (this checkout's copy of the suite, KIT, in
// it, so both record the same) and the working tree, then runs the suite in each by turns, the base first, N pairs, on this host.
// Each run records, per held frame's place (scene, dpr and x), the longest frame callback with the exclusion off and on (info.ms)
// and, where the place has a ratio row, whether its load guard judged it (judged: ci/perf_busy.js's). --out writes the pairs so far after each pair, and
// --in adds the pairs of an earlier run's --out (the same base and head), so that the pairs a rule needs can span runs.
// The rule, per place of PLACES: the median over the pairs counted of (head - base) of the on frame's ms is at most MAX_MS, over
// at least the place's count of pairs; a pair either run's guard did not judge at the place is left out (a run recorded before
// judged: one whose noCheck names the place). Also printed: per place, the
// runs whose on frame is the longer of the two, and each head run's ratio (on / off) where the guard judged it. Exit 1 on a fail.
// verdict(pairs) is the rule, exported for test/t_skip_ab_verdict.js; the run is the module's main.
// Needs the browser setup of ci/README.md (CHROME_BIN, CMW_ANGLE, CMW_CHROME_ARGS).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { ROOT } = require('./lib');

const MAX_MS = 75, MIN_PAIRS = 5, SUITE = 'steps_staged_skip_cmd.js';
// The places judged and the pairs each needs: the suite's ratio rows' (RATIO), and ∛z then exp at x 1.25, dpr 2, whose on frame
// read slower in 6 pairs at #3772's head (median +164 ms, its frames noisy: the on frame the longer in 4 of the base's 6), at 12
const PLACES = {
  '∛z then sin, x 1.05, dpr 1': MIN_PAIRS, '∛z then sin, x 1.5, dpr 1': MIN_PAIRS,
  '∛z then sin, x 1.05, dpr 2': MIN_PAIRS, '∛z then sin, x 1.5, dpr 2': MIN_PAIRS,
  '∛z then exp, x 1.25, dpr 2': 12,
};
// Files the run needs in a tree that predates them.
const KIT = ['test/' + SUITE, 'ci/suite_views.js', 'ci/browser_shards.js'];
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
// (whether run's guard did not judge place at: its judged false, or, recorded without one, a noCheck entry naming it)
const unchecked = (run, at) => {
  const m = run.ms && run.ms[at];
  return m && m.judged !== undefined ? !m.judged : (run.noCheck || []).some((s) => s.startsWith(at + ':'));
};
// pairs: [{ base, head }], each a run's { ms: { place: { off, on } }, noCheck: [names] }; places: { place: pairs needed }
// -> { code, lines, places }
function verdict(pairs, places = PLACES) {
  const out = {}, lines = [];
  let code = 0;
  for (const [at, need] of Object.entries(places)) {
    const p = out[at] = { d: [], left: 0, need, onLonger: { base: 0, head: 0 } };
    for (const { base, head } of pairs) {
      for (const [k, r] of [['base', base], ['head', head]]) if (r.ms && r.ms[at] && r.ms[at].on > r.ms[at].off) p.onLonger[k]++;
      if (!base.ms || !base.ms[at] || !head.ms || !head.ms[at] || unchecked(base, at) || unchecked(head, at)) { p.left++; continue; }
      p.d.push(+(head.ms[at].on - base.ms[at].on).toFixed(1));
    }
    p.median = p.d.length ? median(p.d) : null;
    const ok = p.d.length >= need && p.median <= MAX_MS;
    if (!ok) code = 1;
    lines.push(`${ok ? 'ok  ' : 'FAIL'} ${at}: the on frame, head - base, ms ${p.d.join(' ')}; median ${p.median == null ? '-' : +p.median.toFixed(1)} (at most ${MAX_MS}), ${p.d.length} pairs counted (at least ${need})${p.left ? `, ${p.left} left out` : ''}; the on frame the longer in ${p.onLonger.base} base and ${p.onLonger.head} head runs of ${pairs.length}`);
  }
  return { code, lines, places: out };
}
// (each head run's ratio, on / off, at place at, where its guard judged it)
const ratios = (pairs, at) => pairs.filter(({ head }) => head.ms && head.ms[at] && !unchecked(head, at)).map(({ head }) => +(head.ms[at].on / head.ms[at].off).toFixed(3));

function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
  const BASE = opt('--base', 'origin/claude/funny-darwin-l5uis3'), N = +opt('--pairs', MIN_PAIRS), OUT = opt('--out', null);
  const pairs = argv.flatMap((a, i) => (a === '--in' ? JSON.parse(fs.readFileSync(argv[i + 1], 'utf8')) : []));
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
      const res = { ms: (o.info && o.info.ms) || {}, noCheck: o.noCheck || [] };
      console.log(`${name}: ${Object.keys(PLACES).map((k) => `${k} ${res.ms[k] ? `${res.ms[k].off}/${res.ms[k].on}` : '-'}`).join('; ')}${res.noCheck.length ? `; noCheck ${res.noCheck.length}` : ''}${drawn ? ` (${drawn.trim()})` : ''}`);
      return res;
    };
    const n0 = pairs.length;
    for (let i = 1; i <= N; i++) {
      pairs.push({ base: run(`base ${n0 + i}`, base), head: run(`head ${n0 + i}`, ROOT) });
      if (OUT) fs.writeFileSync(OUT, JSON.stringify(pairs));
    }
    const v = verdict(pairs);
    for (const l of v.lines) console.log(l);
    for (const at of Object.keys(PLACES)) console.log(`the head's ratio (on / off) at ${at}, where judged: ${ratios(pairs, at).join(' ')}`);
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

module.exports = { verdict, median, ratios, MAX_MS, MIN_PAIRS, PLACES };
if (require.main === module) main();
