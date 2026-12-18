// --only that selects nothing fails (#3809): ci/browser.js, ci/unit.js, ci/gate.js and ci/glsl.js each exit non-zero when their
// --only selects none of what they would run, with a line naming the pattern and how many there were to choose from, so a run that
// ran nothing does not pass. A comma at the top level of a pattern separates alternatives ('a,b' is 'a|b'), in each of them the same
// way: ci/lib.js onlyRe, which leaves a comma inside (), [] or {}, or escaped, to the regular expression. A pattern that selects
// keeps working as before. Nothing is built or run: browser.js lists (--list), gate.js prints its steps (--print), unit.js and
// glsl.js stop before their first test or page.
// Run: node test/t_only_select.js
'use strict';
const path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got !== undefined ? ' ' + JSON.stringify(got) : '')); } };
// a script of ci/ with these arguments: its exit code and what it printed (a run cut at 120 s reads as status null)
const ci = (script, args) => {
  const r = spawnSync(process.execPath, [path.join('ci', script), ...args], { cwd: ROOT, encoding: 'utf8', timeout: 120000, env: Object.assign({}, process.env, { GITHUB_ACTIONS: '', GITHUB_STEP_SUMMARY: '' }) });
  return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
};
const NONE = 'zz_nomatch_3809';
const names = (r, pat) => r.status !== 0 && r.status !== null && new RegExp(`--only "${pat}" selects none of the \\d+ `).test(r.out);
const lines = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean);

// ci/lib.js onlyRe: commas at the top level separate alternatives; others belong to the expression
let onlyRe = null;
try { ({ onlyRe } = require('../ci/lib')); } catch (e) { /* (an older ci/lib.js) */ }
ok('ci/lib.js has onlyRe', typeof onlyRe === 'function', typeof onlyRe);
if (typeof onlyRe === 'function') {
  ok('onlyRe: a comma list is an alternation', onlyRe('a_cmd.js,b_cmd.js').test('b_cmd.js') && onlyRe('a_cmd.js,b_cmd.js').test('a_cmd.js') && !onlyRe('a_cmd.js,b_cmd.js').test('a_cmd.js,b_cmd.js'));
  ok('onlyRe: anchors stay with their alternative', onlyRe('^t_zp\\.js$,^t_warm\\.js$').test('t_warm.js') && !onlyRe('^t_zp\\.js$,^t_warm\\.js$').test('xt_warm.js'));
  ok('onlyRe: a comma in {m,n}, in [...], in (...) or escaped is the expression\'s', onlyRe('^a{1,3}$').test('aa') && onlyRe('^[,]$').test(',') && onlyRe('^(a,b)$').test('a,b') && onlyRe('^a\\,b$').test('a,b'));
  ok('onlyRe: no pattern, none', onlyRe(null) === null && onlyRe(undefined) === null);
}

// ci/browser.js
{
  const r = ci('browser.js', ['--only', NONE, '--list']);
  ok('browser.js: an --only that selects no suite exits non-zero, naming the pattern and the count', names(r, NONE), r);
  const two = ci('browser.js', ['--only', '^steps_view_cmd\\.js$,^steps_head_cmd\\.js$', '--list']);
  ok('browser.js: a comma list selects the suites it names', two.status === 0 && JSON.stringify(lines(two.out).sort()) === JSON.stringify(['steps_head_cmd.js', 'steps_view_cmd.js']), two);
  const one = ci('browser.js', ['--only', '^steps_view_cmd\\.js$', '--list']);
  ok('browser.js: a pattern that selects runs as before', one.status === 0 && JSON.stringify(lines(one.out)) === JSON.stringify(['steps_view_cmd.js']), one);
}
// ci/unit.js
{
  const r = ci('unit.js', ['--only', NONE]);
  ok('unit.js: an --only that selects no test exits non-zero, naming the pattern and the count', names(r, NONE), r);
  const two = ci('unit.js', ['--only', '^t_zp\\.js$,^t_warm\\.js$']);
  const ran = lines(two.out).filter((l) => /^== (pass|FAIL) t_/.test(l)).map((l) => l.split(' ')[2]).sort();
  ok('unit.js: a comma list runs the tests it names', two.status === 0 && JSON.stringify(ran) === JSON.stringify(['t_warm.js', 't_zp.js']), { status: two.status, ran });
}
// ci/gate.js
{
  const r = ci('gate.js', ['--ref', 'HEAD', '--print', '--only', NONE]);
  ok('gate.js: an --only that selects no step exits non-zero, naming the pattern and the count', names(r, NONE), r);
  const two = ci('gate.js', ['--ref', 'HEAD', '--print', '--only', '^unit$,^shards$']);
  const ids = lines(two.out).filter((l) => /^[a-z][\w:-]*$/.test(l));
  ok('gate.js: a comma list selects the steps it names', two.status === 0 && JSON.stringify(ids.sort()) === JSON.stringify(['shards', 'unit']), { status: two.status, ids });
}
// ci/glsl.js (its --only names pages: glsl, adv, inverse, dh)
{
  const r = ci('glsl.js', ['--only', NONE]);
  ok('glsl.js: an --only that names no page exits non-zero, naming it and the count', names(r, NONE), { status: r.status, out: r.out.slice(0, 400) });
}

console.log(`t_only_select: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
