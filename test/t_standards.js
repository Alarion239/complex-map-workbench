// Unit checks of ci/standards.js, the standards check on a change's added lines (ci/README.md, Standards
// check): history words, plan labels, dropped assertions, a keydown without cancelable, the opt-out marker, scope, a clean
// change, the command line's
// exit with and without --block, and the Gate's step passing --block.
//   node test/t_standards.js
const { commentOf, assertionsOf, parseDiff, check } = require('../ci/standards.js');
let n = 0, fails = 0;
const ok = (name, c, info) => { n++; if (!c) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } };

// a one-file diff from added and removed lines
const diff = (file, added, removed = []) => parseDiff([
  `diff --git a/${file} b/${file}`, `--- a/${file}`, `+++ b/${file}`, `@@ -1,${removed.length} +1,${added.length} @@`,
  ...removed.map((l) => '-' + l), ...added.map((l) => '+' + l)].join('\n'));
const rules = (file, added, removed) => check(diff(file, added, removed)).map((f) => f.rule + ':' + f.why);

// comments are told from code and strings
ok('commentOf: a line comment', commentOf('x = 1; // the radius', 'a.js') === ' the radius');
ok('commentOf: a URL and a string are not comments', commentOf('u = "http://a/b"; s = \'// no\';', 'a.js') === '' && commentOf('fetch(`https://x`)', 'a.js') === '');
ok('commentOf: a block comment line and its star lines', commentOf('/* a note */', 'a.js') === ' a note ' && commentOf(' * text', 'a.js') === ' text');
ok('commentOf: # is a comment in Python and YAML only', commentOf('x = 1  # note', 'a.py') === ' note' && commentOf('color: "#fff"', 'a.yml') === '' && commentOf('a #b', 'a.js') === '');
ok('commentOf: an html comment', commentOf('<!-- note -->', 'a.html') === ' note -->');
ok('assertionsOf: calls, not definitions or comments', assertionsOf('ok(\'a\', 1); check(2); assert.equal(1, 1);', 'a.js') === 3 && assertionsOf('const ok = (n, c) => c; function check(x) {}', 'a.js') === 0 && assertionsOf('x(); // ok(1)', 'a.js') === 0);

// history
for (const c of ['// the map was clamped to the disc', '// used to be a table', '// now it caches the table', '// replaces the old loop', '// previously global', '// no longer uses the table',
  '// instead of the old table', '// v17 only', '// after beta.3', '// wave 14 batch', '// fixed in #552', ' * after #587']) {
  ok(`history: ${c}`, rules('src/app/x.js', [c.startsWith(' *') ? c : `const a = 1; ${c}`]).some((r) => r.startsWith('history:')), rules('src/app/x.js', [c]));
}
// `replaces` alone says what the code does now (the lines of src/ that said so); beside a word for the past it is history
const PRESENT = [
  '// «кривая, 5 точек», |Im z| < π/2), never its TeX source; MathJax replaces it once it is ready)',
  '// wait for a toast that offers Undo, so this note never replaces it',
  '// SPEC 8: a published SphereMesh valid for this view replaces the GPU draw and its fix-ups; while a rebuild runs',
  '// SPEC 8: a published SphereMesh of the globe (valid while the globe\'s radius is within 2x) replaces the lifted',
  '// a complete search replaces the in-view roots; the tracked ones outside the view are kept (they may come back)',
  '// o.state(...) replaces S\'s shapes / targets / steps through the load path (sanitizeState), o.anchor sets the GPU anchor',
];
for (const c of PRESENT) ok(`history: replaces in the present tense is clean: ${c.slice(0, 60)}`, rules('src/app/x.js', [`const a = 1; ${c}`]).length === 0, rules('src/app/x.js', [c]));
for (const c of ['// replaces the old table', '// replaces the former loop', '// replaces the classic renderer', '// replaces the legacy path', '// the filter replaces an old version',
  '// was replaced by the filter', '// used to replace the loop', '// replaces the loop (v16.4)']) {
  ok(`history: replaces beside a word for the past is history: ${c}`, rules('src/app/x.js', [`const a = 1; ${c}`]).some((r) => r.startsWith('history:')), rules('src/app/x.js', [c]));
}
// (a known limit: `previous`, `earlier`, `original` and `prior` also read in the present tense, so `replaces` beside them is not read)
for (const c of ['// each frame replaces the previous one', '// the pick replaces the earlier pick', '// the copy replaces the original in S.shapes', '// a run replaces the prior result']) {
  ok(`history: replaces beside a word that also reads in the present tense is not read: ${c}`, rules('src/app/x.js', [`const a = 1; ${c}`]).length === 0, rules('src/app/x.js', [c]));
}
ok('history: a clean comment is clean', rules('src/app/x.js', ['// clamps the radius to the unit disc', 'const knowing = 1; // known']).length === 0);
for (const c of ['// no longer than the pane', '// where it was set by the user', '// the value is now 3', '// it was a loop in the draft', '// now or never', '/** the clock */ o.now = 1;']) {
  ok(`history: descriptive wording is clean: ${c}`, rules('src/app/x.js', [c]).length === 0, rules('src/app/x.js', [c]));
}
ok('commentOf: a block comment ends at its close', commentOf('/** a */ o.now = 1;', 'a.js') === '* a ' && commentOf('f(/* a */ 1); // b', 'a.js') === ' a   b');
ok('history: a comment after a closed block comment is read', rules('src/app/x.js', ['/* a */ f(); // was removed in v16.5']).length === 1);
ok('history: code is not read (a string saying "now")', rules('src/app/x.js', ['const s = "now it was"; const w = ["v17"];']).length === 0);
ok('history: a python comment', rules('tools/x.py', ['x = 1  # used to be 2']).length === 1);

// plan labels
for (const c of ['// K1 item 3', '// #620 item 2', '// step 2 of #620', '// [v17 D5] mesh']) {
  ok(`plan: ${c}`, rules('ci/x.js', [c]).some((r) => r.startsWith('plan:') || r.startsWith('history:')), rules('ci/x.js', [c]));
}
ok('plan: K1 item is a plan label', rules('ci/x.js', ['// K1 item 3']).join() === 'plan:a plan label');
// (review and verify labels, bracketed or in parentheses: the labels of a review round's findings)
for (const c of ['/* [review user-11] a definition wraps */', '/* (r3 review user-7: a chevron after the count) */', '// [verify-1] it goes first',
  '// Russian only (verify-5): a comma', '/* (r3 verify-2: x stays in the row) */', '// ([check app-5] at the foot)', '// (UX20) the key',
  '// it ends the hold (r3 review regress-1)', '// (review v16 regress-6: saved from here on)', '// (r3 review fix pass) a lit part',
  '// 27 to 38 fps orbiting, r3 review speed-1)', '/* (r3 review: the row keeps the full width) */',
  '// (review regress-7: a rebuilt panel destroys its old mount)', '// ([v16.5 fix regress-6] F(z) of the probe)']) {
  ok(`plan: a review label: ${c}`, rules('src/x.js', [c]).some((r) => r === 'plan:a review label'), rules('src/x.js', [c]));
}
for (const c of ['// a review of the user\'s settings', '// verify that the map is entire', '// check the app state, then the user', '// the UX of the strip',
  '// review step 2', '/* --user-1: a custom property */', '// a review of the panel', '// the r3 tour', '// a regression in the speed',
  '// regress to the old view', '// the speed-up of the mesh', '// as it is seen (notes/sea-song/r2 review picture-3)']) {
  ok(`plan: prose is not a review label: ${c}`, !rules('src/x.js', [c]).some((r) => r === 'plan:a review label'), rules('src/x.js', [c]));
}
ok('plan: a suite under test/ may name the review finding its rows pin', rules('test/ux165_plane_cmd.js', ['// UX52: a refused pick in the chip']).length === 0
  && rules('test/t_i18n.js', ['// verify-5: a comma between digits']).length === 0, rules('test/ux165_plane_cmd.js', ['// UX52: a refused pick in the chip']));
// (a bare plan tag beside a reference or a review word: a phase of a plan, P3b or P13, names no code)
for (const c of ['// drawing on the globes (panels.md 9, phase P3b)', '// (P13: w, or w_k with step k focused)', '// the snap net (P3b): redrawn',
  '// Clear removes both groups (P15); each row', '// (SphereMesh, SPEC 8.7, P5): the pattern', '// (the styles the relief can paint, P10)',
  '// Saturation points (P2 review): u = tanh w', '// a half-covered line; P2 app review)', '// The early stop (3.6; review P1, finding 3)',
  '  // P3b: the shapes and targets as stored']) {
  ok(`plan: a bare plan tag: ${c}`, rules('src/x.js', [c]).some((r) => r === 'plan:a plan label'), rules('src/x.js', [c]));
}
ok('plan: a suite under test/ may name the phase its rows pin', rules('test/p3_review_cmd.js', ['// P3 review checks of the globe']).length === 0);
// (points and matrix entries named P0, P1 are names, not plan tags)
for (const c of ['// p3 = (P0, P1), p4 = (P2, P3)', '// (Q1 = -P1, Q2 = -P2)', '// the rotation about P0 x P1', '// P0.xy, P1.xy (relative)',
  '// (P0 is the heights\' program)', '// as the arg goes P0 → P1: [{i, dir, u}]', '// the map P1 draws: a start']) {
  ok(`plan: a point name is not a plan tag: ${c}`, rules('src/x.js', [c]).length === 0, rules('src/x.js', [c]));
}
ok('plan: a single cite of a decision issue is fine', rules('src/x.js', ['// see #620 for the decision', '// the chain limit (issue #234)']).length === 0);

// dropped assertions
ok('asserts: fewer assertions in a test file', rules('test/t_a.js', ['ok(1);'], ['ok(1);', 'ok(2);', 'check(3);']).join() === 'asserts:3 assertions removed, 1 added');
ok('asserts: the same or more is fine', rules('test/t_a.js', ['ok(1);', 'ok(2);'], ['ok(1);']).length === 0);
ok('asserts: a browser suite counts too', rules('test/x_cmd.js', [], ['check("a", 1);']).join() === 'asserts:1 assertions removed, 0 added');
ok('asserts: a moved assertion nets zero', rules('test/t_a.js', ['ok(1);'], ['ok(1);']).length === 0);
ok('asserts: other files are not counted', rules('test/lib/x.js', [], ['ok(1);']).length === 0 && rules('src/x.js', [], ['ok(1);']).length === 0);
ok('asserts: a deleted test file', (() => {
  const f = parseDiff(['diff --git a/test/t_a.js b/test/t_a.js', '--- a/test/t_a.js', '+++ /dev/null', '@@ -1,2 +0,0 @@', '-ok(1);', '-ok(2);'].join('\n'));
  return check(f).map((x) => x.why).join() === '2 assertions removed, 0 added (file deleted)';
})());

// a deleted suite is retired by a ledger line with a reason and its lines dropped from what runs (ci/retired_suites.js)
{
  const del = (f, n = 2) => [`diff --git a/test/${f} b/test/${f}`, `--- a/test/${f}`, '+++ /dev/null', `@@ -1,${n} +0,0 @@`, ...Array.from({ length: n }, (_, i) => `-ok(${i});`)];
  const edit = (file, removed, added) => [`diff --git a/${file} b/${file}`, `--- a/${file}`, `+++ b/${file}`, `@@ -1,${removed.length} +1,${added.length} @@`,
    ...removed.map((l) => '-' + l), ...added.map((l) => '+' + l)];
  const ledger = (lines) => edit('ci/retired_suites.js', [], lines);
  const views = edit('ci/suite_views.js', ["  'x_cmd.js': classic('why'),"], []);
  const shards = edit('ci/browser_shards.js', ["  { id: 'a', suites: ['y_cmd.js', 'x_cmd.js#part', 'z_cmd.js'] },"], ["  { id: 'a', suites: ['y_cmd.js', 'z_cmd.js'] },"]);
  const excluded = edit('ci/browser_suites.js', ["  'x_cmd.js': 'a benchmark, no verdict',"], []);
  const timing = edit('ci/browser_suites.js', ["  'x_cmd.js': [t(/fast/)],"], []);
  const why = (lines) => check(parseDiff(lines.join('\n'))).map((x) => x.rule + ':' + x.why);
  const REASON = "  'x_cmd.js': 'the classic transport it drove is gone (#994); the steps view has y_cmd',";
  ok('retired: a deleted suite with no ledger line is a finding', why([...del('x_cmd.js'), ...views, ...shards]).join() === 'asserts:2 assertions removed, 0 added (file deleted)');
  ok('retired: a ledger line and the suite dropped from views and shards: no finding', why([...del('x_cmd.js'), ...ledger([REASON]), ...views, ...shards]).length === 0, why([...del('x_cmd.js'), ...ledger([REASON]), ...views, ...shards]));
  ok('retired: a ledger line and the suite dropped from EXCLUDED: no finding', why([...del('x_cmd.js'), ...ledger([REASON]), ...excluded]).length === 0);
  ok('retired: still in a shard list, it is a finding', why([...del('x_cmd.js'), ...ledger([REASON]), ...views]).join() === 'asserts:2 assertions removed, 0 added (file deleted)');
  ok('retired: a dropped TIMING entry is not a drop from what runs', why([...del('x_cmd.js'), ...ledger([REASON]), ...timing]).length === 1);
  ok('retired: a ledger line with no reason does not retire it', why([...del('x_cmd.js'), ...ledger(["  'x_cmd.js': '',"]), ...views, ...shards]).length === 1);
  ok('retired: a ledger line for a file the change keeps is a finding', why([...ledger([REASON])]).join() === 'retired:names test/x_cmd.js, which this change does not delete');
  // (a unit test runs because it exists: its ledger line alone retires it)
  const UNIT = "  't_x.js': 'it tested the classic transport, gone in #994',";
  ok('retired: a deleted unit test with a ledger line: no finding', why([...del('t_x.js'), ...ledger([UNIT])]).length === 0, why([...del('t_x.js'), ...ledger([UNIT])]));
  ok('retired: a deleted unit test with no ledger line is a finding', why([...del('t_x.js')]).join() === 'asserts:2 assertions removed, 0 added (file deleted)');
  // (a suite the base's shard lists never named ran in the catch-all shard: dropped from the views, it is gone)
  const base = (text) => (f) => (f === 'ci/browser_shards.js' ? text : null);
  const whyB = (lines, text) => check(parseDiff(lines.join('\n')), base(text)).map((x) => x.rule + ':' + x.why);
  const SHARDS_BASE = "const SHARDS = [{ id: 'a', suites: ['y_cmd.js', 'z_cmd.js'] }, { id: 'new', rest: true, suites: [] }];";
  ok('retired: a catch-all suite dropped from the views, with a ledger line: no finding', whyB([...del('x_cmd.js'), ...ledger([REASON]), ...views], SHARDS_BASE).length === 0, whyB([...del('x_cmd.js'), ...ledger([REASON]), ...views], SHARDS_BASE));
  ok('retired: a suite a base shard line names must leave it', whyB([...del('x_cmd.js'), ...ledger([REASON]), ...views], "const SHARDS = [{ id: 'a', suites: ['x_cmd.js'] }];").length === 1);
  ok('retired: with no base to read, a catch-all suite still needs a shard line dropped', why([...del('x_cmd.js'), ...ledger([REASON]), ...views]).length === 1);
  // (a suite born and retired inside the diff's range, as in a wave's diff: absent at its base and at its head, so its ledger
  // line is no finding and retires nothing)
  const at = (texts) => (f) => (f in texts ? texts[f] : null);
  const whyAt = (lines, texts) => check(parseDiff(lines.join('\n')), at(texts)).map((x) => x.rule + ':' + x.why);
  ok('retired: a ledger line for a suite absent at the base and not added by the diff: no finding', whyAt([...ledger([REASON])], {}).length === 0, whyAt([...ledger([REASON])], {}));
  ok('… and for a unit test', whyAt([...ledger([UNIT])], {}).length === 0, whyAt([...ledger([UNIT])], {}));
  const add = (f) => [`diff --git a/test/${f} b/test/${f}`, 'new file mode 100644', '--- /dev/null', `+++ b/test/${f}`, '@@ -0,0 +1,1 @@', '+ok(0);'];
  ok('retired: a ledger line for a suite the diff adds (kept at the head) is a finding', whyAt([...add('x_cmd.js'), ...ledger([REASON])], {}).join() === 'retired:names test/x_cmd.js, which this change does not delete', whyAt([...add('x_cmd.js'), ...ledger([REASON])], {}));
  ok('retired: a ledger line for a suite at the base that the diff does not delete is a finding', whyAt([...ledger([REASON])], { 'test/x_cmd.js': 'ok(0);' }).join() === 'retired:names test/x_cmd.js, which this change does not delete', whyAt([...ledger([REASON])], { 'test/x_cmd.js': 'ok(0);' }));
  ok('retired: another deleted suite is still counted', why([...del('x_cmd.js'), ...del('w_cmd.js', 1), ...ledger([REASON]), ...views, ...shards]).join() === 'asserts:1 assertions removed, 0 added (file deleted)');
  // (a suite name's "+" and "(" are literal in the patterns that look for its lines)
  {
    const N = 'a+b(c)_cmd.js', R = `  '${N}': 'the classic transport it drove is gone (#994); the steps view has y_cmd',`;
    const v = edit('ci/suite_views.js', [`  '${N}': classic('why'),`], []);
    const sh = edit('ci/browser_shards.js', [`  { id: 'a', suites: ['y_cmd.js', '${N}#part', 'z_cmd.js'] },`], ["  { id: 'a', suites: ['y_cmd.js', 'z_cmd.js'] },"]);
    ok('retired: a name with "+" and "(" is matched literally in views and shards', why([...del(N), ...ledger([R]), ...v, ...sh]).length === 0, why([...del(N), ...ledger([R]), ...v, ...sh]));
    ok('retired: a name with "+" and "(" still in a shard list is a finding', why([...del(N), ...ledger([R]), ...v]).length === 1);
  }
  // (a deleted suite that git pairs with a new suite as a rename, in a diff that holds both: the old name is deleted, and the new
  // suite's lines are its own)
  const ren = (from, to) => [`diff --git a/test/${from} b/test/${to}`, 'similarity index 50%', `rename from test/${from}`, `rename to test/${to}`,
    `--- a/test/${from}`, `+++ b/test/${to}`, '@@ -1,2 +1,1 @@', '-ok(0);', '-ok(1);', '+ok(9);'];
  ok('retired: a ledger line for a suite git reads as renamed into a new one, dropped from views and shards: no finding',
    why([...ren('x_cmd.js', 'steps_x_cmd.js'), ...ledger([REASON]), ...views, ...shards]).length === 0, why([...ren('x_cmd.js', 'steps_x_cmd.js'), ...ledger([REASON]), ...views, ...shards]));
  ok('retired: a suite git reads as renamed, with no ledger line, is still counted', why([...ren('x_cmd.js', 'steps_x_cmd.js'), ...views, ...shards]).join() === 'asserts:2 assertions removed, 1 added');
}
// the ledger names no file that is still in test/
{
  const fs = require('fs'), path = require('path');
  const { RETIRED } = require('../ci/retired_suites.js');
  const kept = Object.keys(RETIRED).filter((f) => fs.existsSync(path.join(__dirname, f)));
  ok('ci/retired_suites.js names no file still in test/', kept.length === 0, kept);
  ok('ci/retired_suites.js: every entry has a reason', Object.values(RETIRED).every((r) => typeof r === 'string' && r.trim().length > 10));
}

ok('asserts: a split moves assertions to a new file', (() => {
  const f = parseDiff(['diff --git a/test/t_a.js b/test/t_a.js', '--- a/test/t_a.js', '+++ b/test/t_a.js', '@@ -1,2 +1,0 @@', '-ok(1);', '-ok(2);',
    'diff --git a/test/t_b.js b/test/t_b.js', '--- /dev/null', '+++ b/test/t_b.js', '@@ -0,0 +1,2 @@', '+ok(1);', '+ok(2);'].join('\n'));
  return check(f).length === 0;
})());

ok('asserts: a gain in an existing file does not hide a loss', (() => {
  const f = parseDiff(['diff --git a/test/t_a.js b/test/t_a.js', '--- a/test/t_a.js', '+++ b/test/t_a.js', '@@ -1 +0,0 @@', '-ok(1);',
    'diff --git a/test/t_b.js b/test/t_b.js', '--- a/test/t_b.js', '+++ b/test/t_b.js', '@@ -0,0 +1 @@', '+ok(1);'].join('\n'));
  return check(f).map((x) => x.file).join() === 'test/t_a.js';
})());
ok('asserts: a partly moved split names the rest', (() => {
  const f = parseDiff(['diff --git a/test/t_a.js b/test/t_a.js', '--- a/test/t_a.js', '+++ b/test/t_a.js', '@@ -1,2 +0,0 @@', '-ok(1);', '-ok(2);',
    'diff --git a/test/t_b.js b/test/t_b.js', '--- /dev/null', '+++ b/test/t_b.js', '@@ -0,0 +1 @@', '+ok(1);'].join('\n'));
  return check(f).map((x) => x.why).join() === '2 assertions removed, 0 added; 1 of them moved to a new file';
})());

// a keydown built in test/ without cancelable (the kit's key() and escIn(css) press keys as a person does)
const KD = "await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`);";   // standards-ok: the keydown rule's own test, a planted line
ok('keydown: a keydown without cancelable in a suite is found', rules('test/a_cmd.js', [KD]).some((r) => r.startsWith('keydown:')), rules('test/a_cmd.js', [KD]));
ok('keydown: in a helper under test/ and with double quotes too', rules('test/lib/h.js', ['const k = () => new KeyboardEvent("keydown", { key: k });']).length === 1);   // standards-ok: the keydown rule's own test, a planted line
ok('keydown: a keydown that says cancelable (true, or false on purpose) is clean', rules('test/a_cmd.js', [KD.replace('bubbles: true', 'bubbles: true, cancelable: true'), KD.replace('bubbles: true', 'bubbles: true, cancelable: false')]).length === 0);
ok('keydown: the kit\'s presses are clean', rules('test/a_cmd.js', ["await key('Escape');", "await escIn('.pop.menu');"]).length === 0);
ok('keydown: a line opted out with a reason is clean', rules('test/a_cmd.js', [KD + ' // standards-ok: the control row shows what a non-cancelable dispatch does']).length === 0);
ok('keydown: a keydown named in a comment is not read', rules('test/a_cmd.js', ["await key('Escape');   // a new KeyboardEvent('keydown') would not be cancelable"]).length === 0);   // standards-ok: the keydown rule's own test, a planted line
ok('keydown: outside test/ it is not read', rules('src/app/x.js', ["el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));"]).length === 0);   // standards-ok: the keydown rule's own test, a planted line
ok('keydown: another event type is not read', rules('test/a_cmd.js', ["el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));"]).length === 0);
ok('keydown: two keydowns on a line are read one by one (one cancelable, one not: found)', rules('test/a_cmd.js', ["a.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));"]).length === 1);   // standards-ok: the keydown rule's own test, a planted line
ok('keydown: two keydowns on a line, both cancelable, are clean', rules('test/a_cmd.js', ["a.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));"]).length === 0);
ok('keydown: an event type held in a variable counts as a keydown (found without cancelable)', rules('test/a_cmd.js', ['const press = (t, k) => document.dispatchEvent(new KeyboardEvent(t, { key: k }));']).length === 1);   // standards-ok: the keydown rule's own test, a planted line
ok('keydown: an event type in a variable with cancelable is clean', rules('test/a_cmd.js', ['const press = (t, k) => document.dispatchEvent(new KeyboardEvent(t, { key: k, cancelable: true }));']).length === 0);

// opt-out, scope, generated files
ok('opt-out: a marker with a reason skips its line', rules('src/x.js', ['// now it caches the table (standards-ok: the word is the subject)']).length === 0 && rules('src/x.js', ['// now it caches the table // standards-ok: a quote']).length === 0);
ok('opt-out: a marker without a reason is a finding', rules('src/x.js', ['// was here standards-ok:']).join() === 'marker:standards-ok: needs a reason');
ok('opt-out: a marker in a test file allows its assertion drop', rules('test/t_a.js', ['// standards-ok: folded into t_b.js'], ['ok(1);', 'ok(2);']).length === 0);
ok('scope: only src, ci, test and tools', rules('notes/x.md', ['// was now']).length === 0 && rules('README.md', ['// was now']).length === 0);
ok('scope: generated files are ignored', rules('src/i18n_ru.js', ['// was now']).length === 0 && rules('src/seasong.js', ['// was']).length === 0 && rules('src/cyr.js', ['// was']).length === 0);
ok('scope: json and markdown carry no comments', rules('tools/it_table.json', ['"x": "was now"']).length === 0 && rules('test/README.md', ['was now']).length === 0);

// a clean change
ok('clean: a typical change has no findings', check(diff('src/app/x.js', ['// clamps r to [0, 1]; the unit disc', 'const r = Math.min(1, r0);'])).length === 0 && check(diff('test/t_x.js', ['ok("a", 1);', 'ok("b", 2);'], ['ok("a", 1);'])).length === 0);
// line numbers
ok('findings carry the line of the added line', check(parseDiff(['diff --git a/src/x.js b/src/x.js', '--- a/src/x.js', '+++ b/src/x.js', '@@ -5,0 +7,2 @@', '+const a = 1;', '+// now it caches the table'].join('\n')))[0].line === 8);

// a version in a path or a file name is a name, not a label (a comment that cites notes/constructions-v16/SPEC.md); the
// label itself is still found
ok('history: a version in a path is no label', rules('src/app/x.js', ['// the model (notes/constructions-v16/SPEC.md 20.2)', '// the snapshot in notes/v16.2-candidate/src', '// see SPEC-v17.md', '// as notes/v16-user5/SHEETS-DESIGN.md has it', '// the sound_v152 fixture']).length === 0);
// (a point release, the release series' own name and a label after a hyphen are labels too)
const LABELS = ['// as in v16.5', '// (v16)', '// since v17.0-beta.3', '// v17.x keeps it', '// v16.5.1 changed this', '// the pre-v16 behaviour', '// until v16.2. The rest'];
ok('history: a version label alone is still found', LABELS.every((l) => rules('src/app/x.js', [l]).length === 1), LABELS.filter((l) => rules('src/app/x.js', [l]).length !== 1));

// the command line: findings exit 1 only with --block (a scratch git repository holding ci/standards.js and ci/lib.js,
// a commit, then an added test-file comment with a history word); a clean diff exits 0 with --block too
{
  const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-std-'));
  const run = (cmd, args) => spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', env: Object.assign({}, process.env, { GITHUB_ACTIONS: '', GITHUB_STEP_SUMMARY: '' }) });
  try {
    fs.mkdirSync(path.join(dir, 'ci')); fs.mkdirSync(path.join(dir, 'test'));
    for (const f of ['standards.js', 'lib.js']) fs.copyFileSync(path.join(__dirname, '..', 'ci', f), path.join(dir, 'ci', f));
    fs.writeFileSync(path.join(dir, 'test', 't_x.js'), 'ok(1);\n');
    for (const a of [['init', '-q'], ['add', '.'], ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'base']]) run('git', a);
    const cli = (...a) => run(process.execPath, ['ci/standards.js', '--ref', 'HEAD', ...a]).status;
    const clean = [cli(), cli('--block')];
    fs.writeFileSync(path.join(dir, 'test', 't_x.js'), 'ok(1);\n// the table was removed\n');
    const found = [cli(), cli('--block')];
    ok('the command line: a clean diff exits 0, with --block too', clean[0] === 0 && clean[1] === 0, clean);
    ok('the command line: a finding exits 0 without --block, 1 with it', found[0] === 0 && found[1] === 1, found);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// the Gate's Plan job runs the check blocking (.github/workflows/gate.yml: its standards step passes --block)
{
  const yml = require('fs').readFileSync(require('path').join(__dirname, '..', '.github', 'workflows', 'gate.yml'), 'utf8');
  const step = yml.split('\n').filter((l) => /node ci\/standards\.js/.test(l));
  ok('the Gate: its one standards step passes --block', step.length === 1 && /--block\b/.test(step[0]), step);
}

console.log(`${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
