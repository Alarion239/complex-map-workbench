'use strict';
// node test/t_size_budget.js : the file-size budget (issue #20, #2230; eslint.config.js's SIZE_BUDGET, CONTRIBUTING.md).
// Each entry names a file that exists and that ESLint lints (an ignored file is counted by nothing), holds it at error
// severity (max-lines past its limit is an error, so the lint ratchet fails a change that grows the file past it), and
// does not rise above its number on any branch this one starts from: the pull request's base (GITHUB_BASE_REF, when
// set), the integration branch and main (BASES; a base that is not there or has no SIZE_BUDGET has nothing to
// compare). One exception, the budget's one reset (RESET below): against a base whose t_size_budget.js has no RESET,
// an entry may rise to its number in RESET and no further; once the base has RESET, RESET may not change and every
// raise fails. The rules (judge) are also run on made-up bases, so a later raise is shown failing. Notes only, so that
// a change elsewhere that shrinks a file never fails here: a number above its file's size (lower it to the size) and a
// file under the 1,500-line aim (drop it from SIZE_BUDGET).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { Linter, ESLint } = require('eslint');

// the budget's one reset (#2230, option B, Alexander's answer of 30 Nov 2026): each entry at its file's size on the
// integration head when growth past an entry became an error (max-lines' count)
const RESET = {
  'src/glsl.js': 2847,
  'src/app/19-steps-view.js': 2579,
  'src/inverse.js': 1735,
};

const ROOT = path.join(__dirname, '..');
// the branches whose budget this one may not exceed: a pull request's base in CI, then the integration branch (where
// pull requests go: CLAUDE.md, section 2) and main; each is judged, so a raise that one of them would let through
// (main's table lacking an entry, or a RESET main does not have yet) still fails against the other
const BASES = (env) => [...new Set([env.GITHUB_BASE_REF && `origin/${env.GITHUB_BASE_REF}`, 'origin/claude/funny-darwin-l5uis3', 'origin/main'].filter(Boolean))];
const AIM = 1500;
const tableOf = (name) => (text) => {
  const m = new RegExp(`const ${name} = \\{([\\s\\S]*?)\\n\\};`).exec(text || '');
  return m ? Object.fromEntries([...m[1].matchAll(/'([^']+)': (\d+)/g)].map((x) => [x[1], +x[2]])) : null;
};
const budgetOf = tableOf('SIZE_BUDGET'), resetOf = tableOf('RESET');

// the rules, on the budget now and at the base (was), with this file's RESET and the base's (wasReset, null when the
// base has none): -> the failures
function judge(now, was, reset, wasReset) {
  const out = [];
  if (!was) return out;
  if (wasReset && JSON.stringify(reset) !== JSON.stringify(wasReset)) out.push(`RESET changed since the base (base ${JSON.stringify(wasReset)}, now ${JSON.stringify(reset)}): it may not change`);
  for (const [file, max] of Object.entries(now)) {
    if (was[file] == null) continue;
    const allowed = !wasReset && reset && reset[file] != null ? Math.max(was[file], reset[file]) : was[file];
    if (max > allowed) out.push(`${file}: its limit rises (base ${was[file]}${allowed !== was[file] ? `, the reset's ${allowed}` : ''}, now ${max})`);
  }
  return out;
}

// max-lines' count of a file: blank and comment lines left out
const linter = new Linter();
const sizeOf = (file) => {
  const msgs = linter.verify(fs.readFileSync(path.join(ROOT, file), 'utf8'), { languageOptions: { ecmaVersion: 'latest', sourceType: 'module' }, rules: { 'max-lines': ['warn', { max: 1, skipBlankLines: true, skipComments: true }] } });
  const m = msgs.find((x) => x.ruleId === 'max-lines');
  return m ? +/\((\d+)\)/.exec(m.message)[1] : 1;
};
const git = (...a) => { try { return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) { return null; } };

(async () => {
  let bad = 0, n = 0;
  const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };

  // the rules on made-up bases (B: the budget, R: RESET); the real table is judged against the real bases below
  const B = (g, s) => ({ 'src/glsl.js': g, 'src/app/19-steps-view.js': s });
  const R = B(2855, 2864);
  check('judge: the reset PR (a base before RESET) may raise an entry to its RESET number', judge(B(2855, 2864), B(2150, 2887), R, null).length === 0);
  check('judge: ... and no further', judge(B(2856, 2864), B(2150, 2887), R, null).length === 1);
  check('judge: a later raise (the base has RESET) fails, though under its RESET number', judge(B(2855, 2864), B(2800, 2864), R, R).length === 1);
  check('judge: a later raise of one line fails', judge(B(2856, 2864), B(2855, 2864), R, R).length === 1);
  check('judge: a later change to RESET fails', judge(B(2855, 2864), B(2855, 2864), B(2900, 2864), R).some((f) => /RESET changed/.test(f)));
  check('judge: raising RESET and the entry together, later, fails', judge(B(2900, 2864), B(2855, 2864), B(2900, 2864), R).length === 2);
  check('judge: lowering an entry passes', judge(B(2700, 2864), B(2855, 2864), R, R).length === 0);
  check('judge: an entry the base did not have passes (a file newly over the aim)', judge(Object.assign(B(2855, 2864), { 'src/x.js': 1600 }), B(2855, 2864), R, R).length === 0);
  check('judge: a file RESET does not name may not rise against a base before RESET', judge(Object.assign(B(2855, 2864), { 'src/x.js': 1700 }), Object.assign(B(2150, 2887), { 'src/x.js': 1600 }), R, null).length === 1);
  check('judge: a base without SIZE_BUDGET has nothing to compare', judge(B(9999, 9999), null, R, null).length === 0);
  // (a base whose table lacks the file's entry, or has no RESET yet, lets a raise through; judged against a base that
  // has both as well, it fails)
  const main = { 'src/tour.js': 2582, 'src/glsl.js': 2150 };
  const both = (now) => [...judge(now, main, R, null), ...judge(now, B(2855, 2864), R, R)];
  check('judge: a raise main\'s table cannot see passes against main alone', judge(B(2855, 2887), main, R, null).length === 0);
  check('judge: ... and fails against the integration branch as well', both(B(2855, 2887)).length === 1);
  check('judge: the budget as it is passes against both', both(B(2855, 2864)).length === 0);
  check('the bases: the PR\'s base when set, then the integration branch and main', JSON.stringify(BASES({ GITHUB_BASE_REF: 'x' })) === JSON.stringify(['origin/x', 'origin/claude/funny-darwin-l5uis3', 'origin/main']) && JSON.stringify(BASES({})) === JSON.stringify(['origin/claude/funny-darwin-l5uis3', 'origin/main']));

  // the budget now
  const config = fs.readFileSync(path.join(ROOT, 'eslint.config.js'), 'utf8');
  const now = budgetOf(config);
  check('eslint.config.js has a SIZE_BUDGET', !!now);
  check('RESET names only files of SIZE_BUDGET\'s', !!now && Object.keys(RESET).every((f) => f in now), JSON.stringify(RESET));
  const eslint = new ESLint({ cwd: ROOT });
  // (an entry for a file ESLint ignores would hold nothing: the file has to be linted to be counted)
  const linted = async (es, file) => !(await es.isPathIgnored(path.join(ROOT, file)));
  const hidden = new ESLint({ cwd: ROOT, overrideConfig: { ignores: ['test/regress/perf/run.js'] } });
  check('a file the config ignores fails the linted row (the real config with run.js ignored)', !(await linted(hidden, 'test/regress/perf/run.js')) && await linted(eslint, 'test/regress/perf/run.js'));
  // the perf runner's node scripts (test/regress/perf/scripts.js) are linted, so max-lines counts them against the aim
  // like every other linted file
  const PERF = 'test/regress/perf';
  const perf = require('./regress/perf/scripts').runnerScripts().map((f) => `${PERF}/${f}`);
  check('the perf runner has its node scripts (run.js among them)', perf.includes(`${PERF}/run.js`) && perf.length > 1, JSON.stringify(perf));
  for (const file of perf) {
    const rule = (((await eslint.calculateConfigForFile(path.join(ROOT, file))) || {}).rules || {})['max-lines'] || [];
    check(`${file} is linted and max-lines counts it`, await linted(eslint, file) && !!rule[1] && rule[1].max >= 1, JSON.stringify(rule));
  }
  for (const [file, max] of Object.entries(now || {})) {
    const exists = fs.existsSync(path.join(ROOT, file));
    check(`${file} exists`, exists);
    if (!exists) continue;
    check(`${file} is linted (ESLint does not ignore it)`, await linted(eslint, file));
    const rule = (((await eslint.calculateConfigForFile(path.join(ROOT, file))) || {}).rules || {})['max-lines'] || [];
    check(`${file}: max-lines at its limit, an error past it`, [2, 'error'].includes(rule[0]) && rule[1] && rule[1].max === max, JSON.stringify(rule));
    const size = sizeOf(file);
    check(`${file}: ${size} lines, within its limit ${max}`, size <= max);
    if (size <= AIM) console.log(`note: ${file} is ${size} lines, under the ${AIM}-line aim: drop it from SIZE_BUDGET`);
    else if (size < max) console.log(`note: ${file} is ${size} lines, under its limit ${max}: lower the limit to ${size}`);
  }
  // growth past the aim is an error, so the lint ratchet (which counts errors) fails it: the real config on made-up growth
  // (lines of code put before a file's text). A split file's part is measured on its own text; the file under the aim and
  // the file within its SIZE_BUDGET entry are not red
  const maxLinesErrors = async (file, extra) => {
    const [r] = await eslint.lintText('void 0;\n'.repeat(extra) + fs.readFileSync(path.join(ROOT, file), 'utf8'), { filePath: path.join(ROOT, file) });
    return r.messages.filter((m) => m.ruleId === 'max-lines' && m.severity === 2);
  };
  const PART = 'src/gl/07-inverse-api.js';
  // (a part is a function body: its count is made on its text parsed as commonjs, as the config's size check does)
  const partSize = (file) => {
    const m = linter.verify(fs.readFileSync(path.join(ROOT, file), 'utf8'), { languageOptions: { sourceType: 'commonjs' }, rules: { 'max-lines': ['warn', { max: 1, skipBlankLines: true, skipComments: true }] } }).find((x) => x.ruleId === 'max-lines');
    return m ? +/\((\d+)\)/.exec(m.message)[1] : 1;
  };
  check(`${PART} as it is is under the aim (no max-lines error)`, (await maxLinesErrors(PART, 0)).length === 0);
  check(`${PART} grown past ${AIM} counted lines is a max-lines error`, (await maxLinesErrors(PART, AIM - partSize(PART) + 1)).length === 1);
  check(`${PART} grown to exactly ${AIM} counted lines is not red`, (await maxLinesErrors(PART, AIM - partSize(PART))).length === 0);
  check('src/parse.js (a single file with no entry) grown past the aim is a max-lines error', (await maxLinesErrors('src/parse.js', AIM)).length === 1);
  check('src/inverse.js (over the aim, within its entry) is not red as it is', (await maxLinesErrors('src/inverse.js', 0)).length === 0);
  check('src/inverse.js grown past its entry is a max-lines error', (await maxLinesErrors('src/inverse.js', (now || {})['src/inverse.js'] - sizeOf('src/inverse.js') + 1)).length === 1);
  // against each base's numbers
  for (const ref of BASES(process.env)) {
    const base = git('merge-base', 'HEAD', ref);
    const was = base ? budgetOf(git('show', `${base}:eslint.config.js`)) : null;
    const wasReset = base ? resetOf(git('show', `${base}:test/t_size_budget.js`)) : null;
    if (!was) console.log(`no SIZE_BUDGET at ${ref}${base ? ' ' + base.slice(0, 7) : ' (not found)'}: nothing to compare`);
    else if (!wasReset) console.log(`${ref} ${base.slice(0, 7)} has no RESET: an entry may rise to its RESET number there`);
    for (const f of judge(now || {}, was, RESET, wasReset)) check(`against ${ref}: ${f}`, false);
  }
  console.log(`${n - bad}/${n} passed`);
  process.exit(bad ? 1 : 0);
})();
