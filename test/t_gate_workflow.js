// gate.yml (#2379): it runs only by hand, and its Gate job is a verdict over this run's own jobs. No job looks up,
// reuses or waits for another run: the Gate job reads its needs' results and nothing else, no step polls or sleeps,
// and every job has a timeout (the Gate job's 5 minutes). A second run on a branch waits for the first rather than
// cancelling it. The Gate job's script runs here with the jobs' results substituted. Node and bash, no YAML library.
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

console.log(`t_gate_workflow: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
