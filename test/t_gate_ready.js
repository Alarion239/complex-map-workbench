// gate.yml, a pull request marked ready for review (#379, #2379). Into another branch than main its run is in its PR's
// concurrency group and cancels nothing: behind a run of the PR still going (its push's run) it is pending, on no
// runner, until that run ends. Then the job ready looks for the newest other Gate run of this PR on the same commit:
// only one that completed and passed is reused (the plan's tier none, the unit job skipped, and the Gate job checking
// that attempt again once, with no waiting); failed, cancelled, still going or none, the run is the usual one, so a
// green Gate never stands on a commit before a gate passed there and no job polls another run. Into main (a wave PR) it
// is never short-circuited. Node and bash (jq for the stubbed gh), no YAML library. Run: node test/t_gate_ready.js
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const Y = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'gate.yml'), 'utf8');
let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got !== undefined ? ' ' + JSON.stringify(got) : '')); } };
const READY = "github.event.action == 'ready_for_review' && github.event.pull_request.base.ref != 'main'";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-ready-'));
// a gh on the PATH (the scripts call ci/gate_run_of.sh, a child process): the body is bash
const stubs = (name, body) => { const d = path.join(dir, 'bin' + name); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'gh'), '#!/usr/bin/env bash\n' + body + '\n', { mode: 0o755 }); return d; };
const GH_JQ = 'q=; while [ $# -gt 0 ]; do [ "$1" = --jq ] && q="$2"; shift; done; jq -r "$q" "$H"';

// a job's block: from "  <name>:" to the next job; a step's run script (unindented)
const job = (name) => { const m = new RegExp(`^ {2}${name}:\\n([\\s\\S]*?)(?=^ {2}[\\w-]+:\\n|(?![\\s\\S]))`, 'm').exec(Y); return m ? m[1] : ''; };
const script = (block, id) => {
  const m = new RegExp(`- id: ${id}\\n[\\s\\S]*?\\n( +)run: \\|\\n([\\s\\S]*?)(?=\\n {0,8}\\S|\\n*(?![\\s\\S]))`).exec(block);
  return m ? m[2].split('\n').map((l) => l.slice(m[1].length + 2)).join('\n') : '';
};
// bash with these env and stubs; -> { status, stdout, out (GITHUB_OUTPUT as an object), sum }
let n = 0;
const bash = (code, env) => {
  const out = path.join(dir, 'o' + n), sum = path.join(dir, 's' + ++n);
  fs.writeFileSync(out, ''); fs.writeFileSync(sum, '');
  const r = spawnSync('bash', ['-c', code], { cwd: path.join(__dirname, '..'), env: Object.assign({}, process.env, { PATH: (env.STUBS ? env.STUBS + path.delimiter : '') + process.env.PATH }, env, { GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: sum }), encoding: 'utf8' });
  const o = Object.fromEntries(fs.readFileSync(out, 'utf8').trim().split('\n').filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
  return { status: r.status, stdout: r.stdout + r.stderr, out: o, sum: fs.readFileSync(sum, 'utf8') };
};

ok('the workflow runs only by hand: workflow_dispatch is its one trigger', /^on:\n {2}workflow_dispatch:/m.test(Y) && !/^ {2}(pull_request|push|schedule):/m.test(Y));
const group = (/^ {2}group: (.*)$/m.exec(Y) || [])[1] || '';
const cancelIn = (/^ {2}cancel-in-progress: (.*)$/m.exec(Y) || [])[1] || '';
// (#2379: in the PR's own group a ready run waits, pending and on no runner, for the PR's run still going, and then finds
// it completed; were it in a group of its own it would start at once and find that run still going)
ok('a ready-for-review run is in its PR\'s concurrency group', group === "gate-${{ github.event.pull_request.number || github.ref }}", group);
ok('a ready-for-review run into another branch cancels nothing (it waits for the run still going)', cancelIn === `\${{ github.event_name == 'pull_request' && !(${READY}) }}`, cancelIn);
const ready = job('ready');
ok('the job ready looks only on a ready-for-review run into another branch', ready.includes(`if: ${READY}`));
ok('the job ready may read the Gate runs (actions: read)', /permissions:\n\s+actions: read/.test(ready));
ok('both steps look the run up in one script (ci/gate_run_of.sh)', (ready.match(/ci\/gate_run_of\.sh "/g) || []).length === 2 && !/gate\.yml\/runs/.test(ready));
ok('the plan and the unit job wait for it', /needs: ready/.test(job('plan')) && /needs: ready\n\s+if: needs\.ready\.outputs\.mirror == ''/.test(job('unit')));

// the job ready's look-up, with gh stubbed by jq over a run history
const look = script(ready, 'look');
ok('the look-up script is found', /gate_run_of/.test(look), look.slice(0, 80));
const hist = (runs) => { const f = path.join(dir, 'h' + ++n + '.json'); fs.writeFileSync(f, JSON.stringify({ workflow_runs: runs })); return f; };
const run = (id, status, conclusion, t, prs = [7], attempt = 1) => ({ id, run_attempt: attempt, status, conclusion, created_at: `2026-10-30T0${t}:00:00Z`, pull_requests: prs.map((number) => ({ number })) });
const mirror = (runs) => bash(look, { STUBS: stubs('jq', GH_JQ), H: hist(runs), GITHUB_RUN_ID: '99', GITHUB_REPOSITORY: 'o/r', HEAD_SHA: 'abc', PR: '7' });
const cases = [
  ['the push run passed: mirrored', [run(5, 'completed', 'success', 1)], '5'],
  // (#2379: only a completed proof is reused; a run still going is never waited for by a job)
  ['the newest run still running: no mirror (the usual run)', [run(5, 'completed', 'success', 1), run(6, 'in_progress', null, 2)], ''],
  ['queued: no mirror', [run(6, 'queued', null, 2)], ''],
  ['waiting (an approval): no mirror', [run(6, 'waiting', null, 2)], ''],
  ['requested: no mirror', [run(6, 'requested', null, 2)], ''],
  ['completed with no conclusion yet: no mirror', [run(6, 'completed', null, 2)], ''],
  ['skipped: no mirror', [run(6, 'completed', 'skipped', 2)], ''],
  ['timed out: no mirror', [run(6, 'completed', 'timed_out', 2)], ''],
  ['failed: no mirror', [run(6, 'completed', 'failure', 2)], ''],
  ['cancelled: no mirror', [run(6, 'completed', 'cancelled', 2)], ''],
  ['no other run: no mirror', [], ''],
  ['a passing run of another PR on the commit does not count', [run(5, 'completed', 'success', 1, [8])], ''],
  ['an empty pull_requests field does not count', [run(5, 'completed', 'success', 1, [])], ''],
  ['its own run is left out', [run(5, 'completed', 'success', 1), run(99, 'in_progress', null, 3)], '5'],
  ['a newer failure over an older pass: no mirror', [run(5, 'completed', 'success', 1), run(6, 'completed', 'failure', 2)], ''],
];
for (const [name, runs, want] of cases) { const r = mirror(runs); ok(`ready: ${name}`, r.status === 0 && r.out.mirror === want, r); }
// (the carried attempt: a run that passed is pinned to the attempt that passed, so a re-run of it after the carry cannot
// change this PR's verdict; one still going is not, so a re-run of its failed jobs can still carry it)
const pinned = mirror([run(5, 'completed', 'success', 1, [7], 2)]);
ok('ready: a passed run pins its attempt (mirror_attempt)', pinned.out.mirror === '5' && pinned.out.mirror_attempt === '2', pinned);
const going = mirror([run(6, 'in_progress', null, 2, [7], 1)]);
ok('ready: a run still going is neither mirrored nor pinned, and the summary says this run gates the commit', going.out.mirror === '' && !going.out.mirror_attempt && /6 1 in_progress.*this run gates it/.test(going.sum), going);
const ofRun = (runs) => bash('ci/gate_run_of.sh abc 7', { STUBS: stubs('jq', GH_JQ), H: hist(runs), GITHUB_RUN_ID: '99', GITHUB_REPOSITORY: 'o/r' });
const line = ofRun([run(5, 'completed', 'success', 1, [7], 3)]);
ok('gate_run_of.sh prints the run, its attempt, status and conclusion', line.status === 0 && line.stdout.trim() === '5 3 completed success', line);
for (const [st, co] of [['in_progress', null], ['queued', null], ['waiting', null], ['completed', 'failure'], ['completed', 'cancelled']]) {
  const r = ofRun([run(5, st, co, 1, [7], 2)]);
  ok(`gate_run_of.sh: a run ${st} ${co || ''} is no proof (exit 1)`, r.status === 1 && r.stdout.trim() === `5 2 ${st} ${co || ''}`.trim(), r);
}
ok('gate_run_of.sh: no run is no proof (exit 1)', ofRun([]).status === 1 && ofRun([]).stdout.trim() === 'none');
const broken = bash(look, { STUBS: stubs('fail', 'exit 1'), GITHUB_RUN_ID: '99', GITHUB_REPOSITORY: 'o/r', HEAD_SHA: 'abc', PR: '7' });
ok('ready: a failed look-up gives no mirror (the usual run)', broken.status === 0 && broken.out.mirror === '', broken);

// the plan's tier step: a mirror writes the empty plan and stops before ci/impact.js; none plans as usual
const tier = script(job('plan'), 'tier').replace(/\$\{\{ github\.event_name \}\}/g, 'pull_request');
ok('the tier step is found', /impact\.js/.test(tier));
const tenv = { BASE: 'claude/x', DRAFT: 'false', REF: 'abc', FULL_LABEL: 'false', DEEP_LABEL: 'false', GLSL_INPUT: '', MIRROR_PR: '7', PR: '7' };
const a = bash(`node() { echo IMPACT; }; ${tier}`, Object.assign({ MIRROR: '5' }, tenv));
ok('mirror: the step succeeds without ci/impact.js', a.status === 0 && !a.stdout.includes('IMPACT'), a);
ok('mirror: tier none, no job selected', a.out.tier === 'none' && a.out.glsl === '[]' && a.out.quality === '[]' && a.out.browser === '[]' && a.out.perf === 'false', a.out);
ok('mirror: the summary names the run', /run 5 .*nothing to re-run/.test(a.sum), a.sum);
const b = bash(`node() { echo IMPACT; }; ${tier}`, Object.assign({ MIRROR: '' }, tenv));
ok('no mirror: the step plans with ci/impact.js', b.stdout.includes('IMPACT') && b.out.tier !== 'none', b);

const st = bash(`node() { echo IMPACT; }; ${tier}`, Object.assign({}, tenv, { MIRROR: '9', MIRROR_PR: '12' }));
ok('stacked: the summary names the PR above', st.out.tier === 'none' && /stacked under #12: run 9 of #12/.test(st.sum), st);

// the job ready's cover step (#787): the top of a stack, by the compare API; the switch GATE_STACK_SKIP
const cover = script(ready, 'cover');
ok('the cover step is found and runs on a pull request into another branch only', /compare\//.test(cover) && /id: cover\n\s+if: github\.event_name == 'pull_request' && github\.event\.pull_request\.base\.ref != 'main'/.test(ready));
// (open PRs: [number, head sha, compare of this head to it: [status, ahead_by]]; runs: by head sha -> run list)
const stack = (prs, runsBySha, env = {}) => {
  const d = path.join(dir, 'k' + ++n); fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, 'pulls.json'), JSON.stringify(prs.map(([number, sha]) => ({ number, head: { sha } }))));
  for (const [, sha, status, ahead] of prs) fs.writeFileSync(path.join(d, 'cmp_' + sha + '.json'), JSON.stringify({ status, ahead_by: ahead }));
  for (const [sha, runs] of Object.entries(runsBySha)) fs.writeFileSync(path.join(d, 'runs_' + sha + '.json'), JSON.stringify({ workflow_runs: runs }));
  const stub = stubs('stack' + n, 'p=; q=; while [ $# -gt 0 ]; do case "$1" in --jq) q="$2"; shift;; api|--paginate) ;; *) [ -z "$p" ] && p="$1";; esac; shift; done; ' +
    'case "$p" in *compare/*) f="$D/cmp_${p##*...}.json";; *pulls\\?*) f="$D/pulls.json";; *head_sha=*) s="${p#*head_sha=}"; f="$D/runs_${s%%&*}.json";; *) exit 1;; esac; [ -f "$f" ] || exit 1; jq -r "$q" "$f"');
  return bash(cover, Object.assign({ STUBS: stub, D: d, GITHUB_RUN_ID: '99', GITHUB_REPOSITORY: 'o/r', HEAD_SHA: 'low', PR: '7', BASE: 'integ', SWITCH: 'on' }, env));
};
const prs = [[7, 'low', 'identical', 0], [8, 'mid', 'ahead', 2], [9, 'top', 'ahead', 5], [10, 'side', 'diverged', 0]];
const run2 = (id, status, conclusion, t = 1) => run(id, status, conclusion, t, [9]);
let c = stack(prs, { top: [run2(50, 'completed', 'success')] });
ok('cover: a passing run of the top gates it; mirror, its PR, head and attempt', c.status === 0 && c.out.mirror === '50' && c.out.mirror_pr === '9' && c.out.mirror_sha === 'top' && c.out.mirror_attempt === '1', c);
// (a run of the top that is still going is not carried: a push to the top cancels it, and this run's tier would then be
// skipped with no verdict to carry)
c = stack(prs, { top: [run2(50, 'in_progress', null)] });
ok('cover: a run of the top still in progress: the usual run, and the summary says why', c.status === 0 && !c.out.mirror && /no passing Gate run on it yet \(50 1 in_progress/.test(c.sum), c);
c = stack(prs, { top: [run2(50, 'queued', null)] });
ok('cover: a queued run of the top: the usual run', c.status === 0 && !c.out.mirror, c);
c = stack(prs, { top: [run2(50, 'completed', 'success', 1), run2(51, 'in_progress', null, 2)] });
ok('cover: the newest run of the top still going, an older one passed: the usual run (the newest decides)', !c.out.mirror, c);
c = stack(prs, { top: [run2(50, 'completed', 'failure')] });
ok('cover: a failed run of the top: the usual run', c.status === 0 && !c.out.mirror, c);
c = stack(prs, { top: [run2(50, 'completed', 'cancelled')] });
ok('cover: a cancelled run of the top: the usual run', !c.out.mirror, c);
c = stack(prs, {});
ok('cover: no run of the top yet: the usual run', !c.out.mirror && /no passing Gate run/.test(c.sum), c);
c = stack(prs, { top: [run(50, 'completed', 'success', 1, [4])] });
ok('cover: a run of another PR on that commit does not count', !c.out.mirror, c);
c = stack([[7, 'low', 'identical', 0], [10, 'side', 'diverged', 0], [11, 'behind', 'behind', 0]], { side: [run2(50, 'completed', 'success')] });
ok('cover: no open PR contains this head: the usual run', !c.out.mirror && /No open pull request/.test(c.sum), c);
c = stack(prs, { top: [run2(50, 'completed', 'success')] }, { SWITCH: '' });
ok('cover: the switch off only reports', c.status === 0 && !c.out.mirror && /Report only .*#9 contains this head and run 50/.test(c.sum), c);
c = stack(prs, { top: [run2(50, 'in_progress', null)] }, { PR: 'x' });
ok('cover: a bad PR number does nothing', c.status === 0 && !c.out.mirror, c);
const brokenCover = bash(cover, { STUBS: stubs('fail', 'exit 1'), GITHUB_RUN_ID: '99', GITHUB_REPOSITORY: 'o/r', HEAD_SHA: 'low', PR: '7', BASE: 'integ', SWITCH: 'on' });
ok('cover: failed look-ups give the usual run', brokenCover.status === 0 && !brokenCover.out.mirror, brokenCover);
ok('the ready job and the plan pass the carried attempt on', /mirror_attempt: \$\{\{ steps\.look\.outputs\.mirror_attempt \|\| steps\.cover\.outputs\.mirror_attempt \}\}/.test(ready) && /mirror_attempt: \$\{\{ needs\.ready\.outputs\.mirror_attempt \}\}/.test(job('plan')));
ok('the ready job passes the mirrored PR and head on', /mirror_pr:/.test(ready) && /mirror_sha:/.test(ready) && /mirror_pr: \$\{\{ needs\.ready\.outputs\.mirror_pr \}\}/.test(job('plan')));

// the Gate job: tier none checks the mirrored run again
const gate = job('gate');
ok('the Gate job may read the runs (actions: read)', /permissions:\n\s+contents: read\n\s+actions: read/.test(gate));
const g = /run: \|\n([\s\S]*)$/.exec(gate);
const gscript = g ? g[1].split('\n').map((l) => l.slice(10)).join('\n').replace(/\$\{\{ needs\.\w+\.result \}\}/g, 'skipped').replace('[ "skipped" = success ] || { echo "::error::plan', '[ "success" = success ] || { echo "::error::plan') : '';
// (replies: the look-ups in turn, the last one repeated; sleep stubbed; a reply 'ERR' is a failed look-up)
const check = (...replies) => checkAt('', ...replies);
// (attempt: the carried attempt, MIRROR_ATTEMPT; the URLs gh was asked for are kept in $U)
const checkAt = (attempt, ...replies) => { const f = path.join(dir, 'r' + ++n), u = f + '.urls'; fs.writeFileSync(f, replies.join('\n') + '\n'); fs.writeFileSync(u, '');
  const r = bash(`sleep() { :; }; gh() { echo "$2" >> "$U"; local r; r=$(head -n 1 "$R"); [ "$(wc -l < "$R")" -gt 1 ] && sed -i 1d "$R"; [ "$r" = ERR ] && return 1; echo "$r"; }; ${gscript}`,
    { R: f, U: u, TIER: 'none', MIRROR: '5', MIRROR_ATTEMPT: attempt, PR: '7', HEAD_SHA: 'abc', GITHUB_REPOSITORY: 'o/r', SEL_GLSL: 'false', SEL_QUALITY: 'false', SEL_BROWSER: 'false' });
  return Object.assign(r, { urls: fs.readFileSync(u, 'utf8').trim().split('\n').filter(Boolean) }); };
{
  // a carried attempt: the Gate job reads that attempt, so the run's newest attempt (a re-run after the carry) is not it
  const p = checkAt('2', 'completed success abc true');
  ok('Gate: a pinned attempt is read by its attempts URL', p.status === 0 && p.urls.length === 1 && p.urls[0] === 'repos/o/r/actions/runs/5/attempts/2', p);
}
ok('Gate: a passing mirrored attempt of this PR on this commit passes', checkAt('1', 'completed success abc true').status === 0, checkAt('1', 'completed success abc true'));
ok('Gate: a mirrored attempt that did not pass fails', checkAt('1', 'completed failure abc true').status === 1);
ok('Gate: a mirrored attempt on another commit (a changed head) fails', checkAt('1', 'completed success def true').status === 1);
ok('Gate: a mirrored attempt of another PR fails', checkAt('1', 'completed success abc false').status === 1);
// (#2379: the Gate job reads the carried attempt once and never waits: a run still going, or with no pinned attempt, fails
// at once; a look-up that fails is tried 3 times, then fails, and a re-run of this run looks again)
ok('Gate: a mirrored run still going fails at once (no waiting)', (() => { const r = checkAt('1', 'in_progress  abc true', 'completed success abc true'); return r.status === 1 && r.urls.length === 1; })());
ok('Gate: a carry with no pinned attempt fails', (() => { const r = check('completed success abc true'); return r.status === 1 && r.urls.length === 0 && /no pinned attempt/.test(r.stdout); })());
ok('Gate: a cancelled mirrored attempt fails', checkAt('1', 'completed cancelled abc true').status === 1);
ok('Gate: a look-up that keeps failing fails after 3 tries', (() => { const r = checkAt('1', 'ERR'); return r.status === 1 && r.urls.length === 3; })());
ok('Gate: one failed look-up is tried again', (() => { const r = checkAt('1', 'ERR', 'completed success abc true'); return r.status === 0 && r.urls.length === 2; })());
ok('Gate: no polling loop and no long sleep in the Gate job', !/\bwhile\b/.test(gate) && !/sleep (?:[2-9]\d|\d{3})/.test(gate), gate.slice(0, 200));
ok('Gate: the job takes at most 5 minutes in every tier', /\n {4}timeout-minutes: 5\n/.test(gate), (/timeout-minutes: .*/.exec(gate) || [])[0]);

fs.rmSync(dir, { recursive: true, force: true });
console.log(`t_gate_ready: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
