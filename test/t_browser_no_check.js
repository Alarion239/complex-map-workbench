// ci/browser_no_check.js: a suite's `noCheck` rows (rows that made no check because the runner was late) are read from its result and
// listed in ci/browser.js's summary. A suite's `skipped` (tour_phone's and tour_audit's "step skipped" log lines, which a normal run has)
// is not one of them. A suite whose every timed reading of its guard went to noCheck is not judged (notJudged), and its guard
// goes to the log in one line (guardLine). Run: node test/t_browser_no_check.js
'use strict';
const { noCheckOf, noCheckMarkdown, notJudged, guardLine } = require('../ci/browser_no_check');
let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got !== undefined ? ' ' + JSON.stringify(got) : '')); } };
const esc = (s) => String(s).replace(/\|/g, '\\|'), short = (v, n = 300) => (String(v).length > n ? String(v).slice(0, n) + '…' : String(v));

ok('a result with a noCheck list gives its rows', JSON.stringify(noCheckOf({ pass: 5, of: 5, noCheck: ['x: the 400 ms block', 'key: the wheel'] })) === '["x: the 400 ms block","key: the wheel"]');
ok('a result with an empty list has none', noCheckOf({ noCheck: [] }).length === 0);
for (const [what, out] of [['no noCheck', { pass: 1, of: 1 }], ['a noCheck that is not a list', { noCheck: 'x' }], ['null', null], ['undefined', undefined], ['a number', 3]]) ok(`${what}: none`, noCheckOf(out).length === 0, out);
ok('a row that is not a string is read as its text', noCheckOf({ noCheck: [3] })[0] === '3');
const objRows = noCheckOf({ noCheck: [{ name: 's: ready, cold', why: 'no cache', got: { readyMs: 12 } }, { name: 's: bar', why: 'no bar' }, { name: 's: bare' }, { a: 1 }, 'plain'] });
ok('an object row prints as its name, why and got', objRows[0] === 's: ready, cold: no cache (got {"readyMs":12})', objRows[0]);
ok('an object row without got or without why drops that part', objRows[1] === 's: bar: no bar' && objRows[2] === 's: bare', objRows);
ok('an object of an unknown shape prints as its JSON', objRows[3] === '{"a":1}', objRows[3]);
ok('a string row is unchanged', objRows[4] === 'plain');
ok('no row reads "[object Object]"', !objRows.some((r) => /\[object Object\]/.test(r)), objRows);
ok('a suite\'s own `skipped` (the tour\'s "step skipped" log lines) is not read', noCheckOf({ pass: 1, of: 1, skipped: ['[tour] step skipped: c3'] }).length === 0);

ok('nothing without a check: no lines in the summary', noCheckMarkdown([], esc, short).length === 0);
const md = noCheckMarkdown([{ name: 'tour_auto_cmd.js', row: 'x: the 400 ms block | the poll was late' }, { name: 'tour_auto_classic_cmd.js', row: 'key: the wheel' }], esc, short).join('\n');
ok('the summary names each suite and row', /`tour_auto_cmd\.js`/.test(md) && /`tour_auto_classic_cmd\.js`/.test(md) && /key: the wheel/.test(md), md);
ok('a "|" in a row does not break the table', /the 400 ms block \\\| the poll was late/.test(md), md);
ok('the list is in one details block that says they are not failures', (md.match(/<details>/g) || []).length === 1 && /not failures/.test(md), md);
const long = noCheckMarkdown([{ name: 'a_cmd.js', row: 'r'.repeat(500) }], esc, short).join('\n');
ok('a long row is cut', long.length < 800 && /…/.test(long), long.length);

const G = (judged, readings) => ({ guard: { guard: 'foreign', limit: 0.5, read: readings.length, judged, readings } });
const busy = G(0, [{ foreign: 1.02, load: 4.1, quiet: false }, { foreign: 0.98, load: 4.3, quiet: false }]);
ok('a suite whose every timed reading went to noCheck is not judged', notJudged(busy));
ok('a suite with one timed reading judged is judged', !notJudged(G(1, [{ foreign: 0.1, load: 2.9, quiet: true }, { foreign: 0.9, load: 3, quiet: false }])));
ok('a suite with no timed reading, or no guard, is not "not judged"', !notJudged(G(0, [])) && !notJudged({ pass: 1, of: 1 }) && !notJudged(null));
const gl = guardLine(busy);
ok('the guard\'s line names the guard, the limit, the readings judged and each reading', /foreign-CPU guard/.test(gl) && /under 0\.5/.test(gl) && /0 of 2 readings judged/.test(gl)
  && /1\.02 \(load 4\.1\) busy, 0\.98 \(load 4\.3\) busy/.test(gl), gl);
ok('the load guard\'s line', /load guard, 1-min load under 4\.5; 1 of 1 readings judged: 3\.2$/.test(guardLine({ guard: { guard: 'load', limit: 4.5, read: 1, judged: 1, readings: [{ foreign: null, load: 3.2, quiet: true }] } })));
ok('no guard, no line', guardLine({ pass: 1 }) === '' && guardLine(G(0, [])) === '');

console.log(`t_browser_no_check: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
