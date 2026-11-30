// gate.yml (#2379): it runs only by hand, and its Gate job is a verdict over this run's own jobs. No job looks up,
// reuses or waits for another run: the Gate job reads its needs' results and nothing else, no step polls or sleeps,
// and every job has a timeout (the Gate job's 5 minutes). A second run on a branch waits for the first rather than
// cancelling it. The plan job reads a run by hand's inputs only (#2740). The plan's ref and tier scripts and the Gate
// job's script run here, the jobs' results substituted. Node and bash, no YAML library.
// Run: node test/t_gate_workflow.js
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const Y = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'gate.yml'), 'utf8');
let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got !== undefined ? ' ' + JSON.stringify(got) : '')); } };

// a job's block: from "  <name>:" to the next job; the jobs' names
const JOBS = Y.slice(Y.indexOf('\njobs:\n'));
const names = [...JOBS.matchAll(/^ {2}([\w-]+):\n/gm)].map((m) => m[1]);
const job = (name) => { const m = new RegExp(`^ {2}${name}:\\n([\\s\\S]*?)(?=^ {2}[\\w-]+:\\n|(?![\\s\\S]))`, 'm').exec(JOBS); return m ? m[1] : ''; };

ok('the workflow runs only by hand: workflow_dispatch is its one trigger', /^on:\n {2}workflow_dispatch:/m.test(Y) && !/^ {2}(pull_request|pull_request_target|push|schedule|workflow_run):/m.test(Y));
ok('the jobs: plan, unit, glsl, quality, perf, browser and the Gate', JSON.stringify(names) === JSON.stringify(['plan', 'unit', 'glsl', 'quality', 'perf', 'browser', 'gate']), names);
ok('a run on a branch waits for the one before it, never cancels it', /^ {2}group: gate-\$\{\{ github\.ref \}\}\n {2}cancel-in-progress: false$/m.test(Y), (/^concurrency:[\s\S]*?\n(?=\S)/m.exec(Y) || [])[0]);

// nothing reads or waits for another run
ok('no job reads the Actions API (no gh api, no actions: read)', !/\bgh api\b/.test(Y) && !/actions: read/.test(Y) && !/GH_TOKEN/.test(Y));
ok('no other run is reused (no mirror, no tier none, no ci/gate_run_of.sh)', !/mirror_|MIRROR|tier none|tier=none|gate_run_of/.test(Y));
ok('ci/gate_run_of.sh is gone', !fs.existsSync(path.join(ROOT, 'ci', 'gate_run_of.sh')));
ok('no step polls or sleeps', !/\bsleep\b/.test(JOBS) && !/^\s*(while|until)\b/m.test(JOBS) && !/\bfor \w+ in \$\(seq/.test(JOBS));
for (const n of names) ok(`job ${n} has a timeout`, /\n {4}timeout-minutes: \S/.test(job(n)), job(n).slice(0, 120));
const gate = job('gate');
ok('the Gate job is named Gate (the required check)', /^ {4}name: Gate$/m.test(gate));
ok('the Gate job takes at most 5 minutes', /\n {4}timeout-minutes: 5\n/.test(gate), (/timeout-minutes: .*/.exec(gate) || [])[0]);
ok('the Gate job needs exactly this run\'s other jobs, and runs whatever they did', /\n {4}needs: \[plan, unit, glsl, quality, perf, browser\]\n/.test(gate) && /\n {4}if: always\(\)\n/.test(gate));
ok('the unit tests run on every run (no condition, no needs)', !/\n {4}(if|needs):/.test(job('unit')));

// the Gate job's script, with each job's result and the plan's selection substituted
const m = /run: \|\n([\s\S]*)$/.exec(gate);
const script = m ? m[1].split('\n').map((l) => l.slice(10)).join('\n') : '';
ok('the Gate job\'s script is found', /needs\.plan\.result/.test(script), script.slice(0, 80));
const verdict = (results, sel = {}) => {
  const code = script.replace(/\$\{\{ needs\.(\w+)\.result \}\}/g, (_, j) => results[j] || 'success');
  const sum = path.join(require('os').tmpdir(), `gate-wf-${process.pid}-${pass + fail}.md`);
  const r = spawnSync('bash', ['-c', code], { encoding: 'utf8', env: Object.assign({}, process.env, { TIER: 'T2', WHY: 'x', BROWSER: '["smoke"]', GITHUB_STEP_SUMMARY: sum, SEL_GLSL: 'true', SEL_QUALITY: 'true', SEL_BROWSER: 'true' }, sel) });
  fs.rmSync(sum, { force: true });
  return r;
};
ok('Gate: every job passed: pass', verdict({}).status === 0, verdict({}));
ok('Gate: perf skipped (the GPU machines gate speed): pass', verdict({ perf: 'skipped' }).status === 0);
ok('Gate: a job the plan did not choose, skipped: pass', verdict({ glsl: 'skipped' }, { SEL_GLSL: 'false' }).status === 0);
ok('Gate: a job the plan chose, skipped: fail', verdict({ glsl: 'skipped' }).status === 1);
for (const j of ['plan', 'unit', 'glsl', 'quality', 'perf', 'browser']) {
  ok(`Gate: ${j} failed: fail`, verdict({ [j]: 'failure' }).status === 1);
  ok(`Gate: ${j} cancelled: fail`, verdict({ [j]: 'cancelled' }).status === 1);
}
ok('Gate: the unit tests skipped: fail', verdict({ unit: 'skipped' }).status === 1);

// the plan job (#2740): a run by hand is its only event, so it reads no pull request's or push's field; the reference
// is the input, else the previous commit on main or the merge base with main; every job runs, and the GLSL pages every
// chain on Windows unless the glsl input is core
const plan = job('plan');
ok('the plan reads no event but a run by hand (no github.event.*, no event_name, no labels)', !/github\.event\b|github\.event_name|labels\.\*/.test(plan), (/github\.event\S*/.exec(plan) || [])[0]);
const step = (id) => { const sm = new RegExp(`- id: ${id}\\n[\\s\\S]*?\\n( +)run: \\|\\n([\\s\\S]*?)(?=\\n {0,6}\\S|\\n*(?![\\s\\S]))`).exec(plan); return sm ? sm[2].split('\n').map((l) => l.slice(sm[1].length + 2)).join('\n') : ''; };
const sh = (code, env) => { const out = path.join(require('os').tmpdir(), `gate-wf-o-${process.pid}-${pass + fail}`); fs.writeFileSync(out, '');
  const r = spawnSync('bash', ['-c', code], { cwd: ROOT, encoding: 'utf8', env: Object.assign({}, process.env, env, { GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: '/dev/null' }) });
  const o = fs.readFileSync(out, 'utf8'); fs.rmSync(out, { force: true }); return Object.assign(r, { out: o }); };
const tier = step('tier');
ok('the tier step is found', /ci\/impact\.js/.test(tier), plan.slice(0, 80));
const tierArgs = (glsl) => sh(`node() { printf '%s\\n' "$@"; }; ${tier}`, { GLSL_INPUT: glsl, REF: 'abc' }).stdout.trim().split('\n');
ok('tier: the whole gate, a run by hand, every chain on Windows (glsl all)', JSON.stringify(tierArgs('all')) === JSON.stringify(['ci/impact.js', '--ref', 'abc', '--github', '--full', 'a run by hand', '--glsl-deep', 'a run by hand']), tierArgs('all'));
ok('tier: glsl core leaves --glsl-deep out', JSON.stringify(tierArgs('core')) === JSON.stringify(['ci/impact.js', '--ref', 'abc', '--github', '--full', 'a run by hand']), tierArgs('core'));
const ref = step('ref');
ok('the ref step is found, and reads the input through env (not spliced into the script)', /git merge-base origin\/main HEAD/.test(ref) && /REFERENCE: \$\{\{ inputs\.reference \}\}/.test(plan) && !/inputs\.reference/.test(ref), ref.slice(0, 80));
const refOf = (input, onMain) => { const r = sh(ref.replace('${{ github.ref }}', onMain ? 'refs/heads/main' : 'refs/heads/x'), { REFERENCE: input }); return (/reference=(\w+)/.exec(r.out) || [])[1]; };
const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
ok('ref: the input reference, resolved to its commit', refOf('HEAD~2', false) === git('rev-parse', 'HEAD~2'));
ok('ref: empty on main: the previous commit', refOf('', true) === git('rev-parse', 'HEAD~1'));
const mb = git('merge-base', 'origin/main', 'HEAD');
// (a clone without origin/main has no merge base to compare with: the row fails and says so, never passes unchecked)
ok('ref: empty on another branch: the merge base with main', !!mb && refOf('', false) === mb, mb || 'origin/main is missing here: git fetch origin main');

console.log(`t_gate_workflow: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
