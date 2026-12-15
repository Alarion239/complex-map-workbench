// ci/suite_reach.js, the map of the suites that reach each part of the app and the GL (#3577), and ci/impact.js's use of
// it: the source map's decoding, a function's file (a split file's line to its part), what counts as a file reached (a
// function that ran, not a module's body or the closure around a split file's parts, nor one that spans two files), the
// cap, the map's checks, and the plan: the map only adds suites; a broad file or one with no entry has its row's areas.
// Run: node test/t_suite_reach.js
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const R = require('../ci/suite_reach');
const { select } = require('../ci/impact');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got !== undefined ? ' ' + JSON.stringify(got) : '')); } };

// a source map's VLQ, written here: segments [column, source, line, 0] per generated line, as deltas
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const vlq = (n) => { let v = n < 0 ? (-n << 1) | 1 : n << 1, s = ''; do { let d = v & 31; v >>>= 5; if (v) d |= 32; s += B64[d]; } while (v); return s; };
function encode(lines) {
  let src = 0, line = 0, col = 0;
  return lines.map((segs) => { let c0 = 0; return segs.map(([c, s, l]) => { const out = vlq(c - c0) + vlq(s - src) + vlq(l - line) + vlq(-col); c0 = c; src = s; line = l; col = 0; return out; }).join(','); }).join(';');
}
ok('decodeMappings reads what encode wrote', JSON.stringify(R.decodeMappings(encode([[[0, 0, 0], [4, 1, 7]], [], [[2, 1, 9]]]))) === JSON.stringify([[[0, 0, 0], [4, 1, 7]], [], [[2, 1, 9]]]));

// the builder's fixture: a bundle of two files, a.js (its body a function, as a module written as an IIFE is) and b.js
const BUNDLE = [
  '(() => {',                          // 0  the bundle's own closure
  '  const A = (() => {',              // 1  a.js line 0: a.js's body
  '    function a1() { return 1; }',   // 2  a.js line 1
  '    function a2() { return 2; }',   // 3  a.js line 2
  '    return { a1, a2 };',            // 4  a.js line 3
  '  })();',                           // 5  a.js line 4
  '  function b1() { return 3; }',     // 6  b.js line 0
  '  function b2() {',                 // 7  b.js line 1
  '    return 4; }',                   // 8  b.js line 2
  '})();',                             // 9
].join('\n');
const MAP = { version: 3, sources: ['../src/a.js', '../src/b.js'], mappings: encode([[], [[0, 0, 0]], [[0, 0, 1]], [[0, 0, 2]], [[0, 0, 3]], [[0, 0, 4]], [[0, 1, 0]], [[0, 1, 1]], [[0, 1, 2]], []]) };
const loc = R.locator(MAP, BUNDLE);
const fileOf = MAP.sources.map((s) => () => s.replace('../', ''));
const offOf = (line, text) => BUNDLE.split('\n').slice(0, line).join('\n').length + (line ? 1 : 0) + BUNDLE.split('\n')[line].indexOf(text);
const fn = (line, text, endLine, endText) => [offOf(line, text), offOf(endLine, endText) + endText.length];
const OUTER = [0, BUNDLE.length], A_BODY = fn(1, '(() => {', 5, '})'), A1 = fn(2, 'function a1', 2, '}'), B1 = fn(6, 'function b1', 6, '}'), SPAN = fn(4, 'return', 6, '3; }');
const OFF = 7;   // (the bundle's offset in the page's script)
const at = (fns) => [...R.reachedFiles(fns.map(([a, b]) => [a + OFF, b + OFF]), OFF, loc, fileOf)].sort();
ok('a module\'s body alone is not a reach: a.js\'s body and the bundle\'s closure ran, nothing reached', at([OUTER, A_BODY]).length === 0, at([OUTER, A_BODY]));
ok('a function of a.js that ran reaches a.js', JSON.stringify(at([OUTER, A_BODY, A1])) === '["src/a.js"]', at([OUTER, A_BODY, A1]));
ok('a function of b.js reaches b.js', JSON.stringify(at([B1])) === '["src/b.js"]');
ok('a function that starts in one file and ends in another reaches neither', at([SPAN]).length === 0, at([SPAN]));
ok('a function before the bundle (another script\'s part) is left out', at([[-5, -1]]).length === 0);

// a split file's lines to its parts, as test/src_text.js joins them (src/app.js: src/app/wrap.js around src/app/NN-*.js);
// the sources are relative to the map's directory, as esbuild writes them for prep's .ci/suite_reach/bundle-test.js.map
{
  const base = path.join(ROOT, '.ci', 'suite_reach');
  const f = R.fileOfLine(['../../src/app.js', '../../src/cx.js'], base)[0], g = R.fileOfLine(['../../src/cx.js'], base)[0];
  ok('a source is read against the map\'s directory', R.fileOfLine(['../src/cx.js'], path.join(ROOT, 'dist'))[0](0) === 'src/cx.js' && g(0) === 'src/cx.js');
  const wrap = fs.readFileSync(path.join(ROOT, 'src/app/wrap.js'), 'utf8').replace(/\r\n/g, '\n');
  const before = wrap.slice(0, /^.*@parts.*\n/m.exec(wrap).index).split('\n').length - 1;
  const first = fs.readdirSync(path.join(ROOT, 'src/app')).filter((n) => /^\d\d-.*\.js$/.test(n)).sort()[0];
  const n0 = fs.readFileSync(path.join(ROOT, 'src/app', first), 'utf8').split('\n').length - 1;
  ok('a split file: a line of its wrap is wrap.js', f(0) === 'src/app/wrap.js');
  ok('a split file: the first part\'s first and last lines are that part', f(before) === `src/app/${first}` && f(before + n0 - 1) === `src/app/${first}`, [f(before), f(before + n0 - 1)]);
  ok('a split file: the next line is the next part', f(before + n0) !== `src/app/${first}` && /^src\/app\/\d\d-/.test(f(before + n0)), f(before + n0));
  ok('a file of its own is itself', g(123) === 'src/cx.js');
}

// the inversion: the covered files only, sorted, each suite list sorted; past the cap, broad
{
  const per = { 'x_cmd.js': new Set(['src/app/19-a.js', 'src/cx.js']), 'w_cmd.js': new Set(['src/app/19-a.js', 'src/gl/03-b.js']) };
  const m = R.invert(per, 60);
  ok('invert: the covered files, sorted, each its suites sorted', JSON.stringify(m) === JSON.stringify({ 'src/app/19-a.js': ['w_cmd.js', 'x_cmd.js'], 'src/gl/03-b.js': ['w_cmd.js'] }), m);
  ok('invert: past the cap, broad', R.invert(per, 1)['src/app/19-a.js'] === 'broad' && Array.isArray(R.invert(per, 1)['src/gl/03-b.js']));
  const withLoad = R.invert(per, 60, new Set(['src/app/19-a.js', 'src/app/20-c.js']));
  ok('invert: a file the plain load reached and no suite beyond it is load; one a suite reached beyond it keeps its suites', withLoad['src/app/20-c.js'] === 'load' && JSON.stringify(withLoad['src/app/19-a.js']) === '["w_cmd.js","x_cmd.js"]', withLoad);
}

// the plain load's functions are subtracted: a suite that ran only what the load ran reaches nothing; one more function
// of b.js reaches b.js (derive filters a suite's functions by the load's before reachedFiles)
{
  const load = [OUTER, A_BODY, A1], suite = [OUTER, A_BODY, A1, B1];
  const base = new Set(load.map(String)), beyond = (fns) => fns.filter((r) => !base.has(String(r)));
  ok('the load subtracted: the same functions reach nothing', at(beyond(load)).length === 0);
  ok('the load subtracted: a function beyond it reaches its file only', JSON.stringify(at(beyond(suite))) === '["src/b.js"]', at(beyond(suite)));
}

// the map's checks
{
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const good = { head, renderer: 'x', cap: 60, suites: 2, files: { 'src/app/19-steps-poles.js': ['steps_mesh_tie_cmd.js'], 'src/gl/03-carry-strip.js': 'broad' } };
  ok('check: a sound map', R.problems(good).length === 0, R.problems(good));
  const bad = (files, extra = {}) => R.problems(Object.assign({}, good, { files }, extra));
  ok('check: a file outside src/app and src/gl', bad({ 'src/cx.js': ['steps_mesh_tie_cmd.js'] }).some((p) => /not a file of/.test(p)));
  ok('check: a part that does not exist', bad({ 'src/app/99-gone.js': ['steps_mesh_tie_cmd.js'] }).some((p) => /not a file of/.test(p)));
  ok('check: a suite that does not exist', bad({ 'src/app/19-steps-poles.js': ['nope_cmd.js'] }).some((p) => /is not a suite/.test(p)));
  ok('check: unsorted files', bad({ 'src/gl/03-carry-strip.js': 'broad', 'src/app/19-steps-poles.js': ['steps_mesh_tie_cmd.js'] }).some((p) => /not sorted/.test(p)));
  ok('check: no head', bad(good.files, { head: '' }).some((p) => /no head/.test(p)));
  ok('check: load is an entry', bad({ 'src/app/19-steps-poles.js': 'load' }).length === 0);
  ok('check: an unrun list of suites', bad(good.files, { unrun: ['export_hint_room_cmd.js', 'steps_mesh_tie_cmd.js'] }).length === 0);
  ok('check: an unrun suite that does not exist', bad(good.files, { unrun: ['nope_cmd.js'] }).some((p) => /unrun: nope_cmd\.js is not a suite/.test(p)));
  ok('check: an unsorted unrun list', bad(good.files, { unrun: ['steps_mesh_tie_cmd.js', 'export_hint_room_cmd.js'] }).some((p) => /unrun suites are not a sorted list/.test(p)));
}

// the plan: a map only adds suites; a broad file and one with no entry have their row's areas, and say so
{
  const F = 'src/gl/03-carry-strip.js';
  const none = select([F], { reach: null });
  const withMap = select([F], { reach: { cap: 60, files: { [F]: ['steps_mesh_tie_cmd.js', 'steps_glide_strip_cmd.js'] } } });
  const inShard = (p, s) => p.browser.some((id) => require('../ci/browser_shards').suitesOf(id).some((r) => r.replace(/#.*/, '') === s));
  ok('plan: the map adds its suites, by name or through a shard already selected', ['steps_mesh_tie_cmd.js', 'steps_glide_strip_cmd.js'].every((s) => withMap.suites.includes(s) || inShard(withMap, s)), withMap.suites);
  ok('plan: the map removes no shard', none.browser.every((id) => withMap.browser.includes(id)));
  const noEntry = select([F], { reach: { cap: 60, files: {} } }), broad = select([F], { reach: { cap: 60, files: { [F]: 'broad' } } });
  ok('plan: no entry: the row\'s shards, nothing named, said', JSON.stringify(noEntry.browser) === JSON.stringify(none.browser) && noEntry.suites.length === none.suites.length && noEntry.reasons.some((r) => /no entry in ci\/suite_reach\.json/.test(r.effect)));
  ok('plan: broad: the row\'s shards, nothing named, said', JSON.stringify(broad.browser) === JSON.stringify(none.browser) && broad.suites.length === none.suites.length && broad.reasons.some((r) => /broad/.test(r.effect)));
  const loadOnly = select([F], { reach: { cap: 60, files: { [F]: 'load' } } });
  ok('plan: load: the row\'s shards, nothing named, said', JSON.stringify(loadOnly.browser) === JSON.stringify(none.browser) && loadOnly.suites.length === none.suites.length && loadOnly.reasons.some((r) => /load \(only what every page runs/.test(r.effect)));
  ok('plan: a file outside src/app and src/gl does not read the map', select(['src/cx.js'], { reach: { cap: 60, files: { 'src/cx.js': ['steps_mesh_tie_cmd.js'] } } }).suites.every((s) => s !== 'steps_mesh_tie_cmd.js'));
}

// a run's coverage once its verdict is known: a failed run leaves none, so run --missing runs its suite again; a suite
// counts as done only when each of its runs has a file
{
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'suite-reach-'));
  const put = (n) => fs.writeFileSync(path.join(dir, n), '{"scripts":[]}');
  put('a_cmd.json.part'); R.settleCoverage(path.join(dir, 'a_cmd.json'), false);
  put('b_cmd.json.part'); R.settleCoverage(path.join(dir, 'b_cmd.json'), true);
  ok('a failed run leaves no coverage file', !fs.existsSync(path.join(dir, 'a_cmd.json')) && !fs.existsSync(path.join(dir, 'a_cmd.json.part')));
  ok('a passing run keeps its coverage under its own name', fs.existsSync(path.join(dir, 'b_cmd.json')) && !fs.existsSync(path.join(dir, 'b_cmd.json.part')));
  put('y_cmd#one.json');
  const runs = { 'a_cmd.js': ['a_cmd.json'], 'b_cmd.js': ['b_cmd.json'], 'y_cmd.js': ['y_cmd#one.json', 'y_cmd#two.json'] };
  ok('--missing: the failed suite runs again, and so does a suite one of whose runs has no file', JSON.stringify(R.missingSuites(dir, runs)) === JSON.stringify(['a_cmd.js', 'y_cmd.js']), R.missingSuites(dir, runs));
  fs.rmSync(dir, { recursive: true, force: true });
  ok('a run\'s coverage name carries its label', R.coverageName('steps_glide_look_cmd.js', 'dpr 2') === 'steps_glide_look_cmd#dpr_2.json' && R.coverageName('zp_cmd.js') === 'zp_cmd.json');
  const look = R.viewsRuns()['steps_glide_look_cmd.js'] || [];
  ok('the views runs: a suite with labelled runs has a name for each', look.length >= 2 && look.every((n) => /^steps_glide_look_cmd#[\w.-]+\.json$/.test(n)), look);
  const src = fs.readFileSync(path.join(ROOT, 'ci', 'browser.js'), 'utf8');
  ok('browser.js has the daemon write <name>.part and settles it on the run\'s verdict', /CMW_COVERAGE_OUT = coverageOf\(file, run\) \+ '\.part'/.test(src) && /const ok = !hard\.length;[\s\S]{0,160}settleCoverage\(coverageOf\(file, r\), ok\)/.test(src));
}

// the map checked in
{
  const m = R.load();
  ok('ci/suite_reach.json is present and sound', !!m && R.problems(m).length === 0, m ? R.problems(m).slice(0, 5) : 'missing');
  // (real paths against the built map: a rebuild that moves one of these says so here)
  const why = (f) => select([f]).reasons.map((r) => r.effect).join();
  const span = select(['src/app/03-span-paths.js']);
  ok('the built map: 03-span-paths (a core row) adds the Landscape glide-span suite, which no shard of its row runs', (span.suites || []).includes('steps_land_glide_span_cmd.js') && !span.browser.includes('views-2b') && /ci\/suite_reach\.json: \d+ suites/.test(why('src/app/03-span-paths.js')), [span.suites, span.browser]);
  ok('the built map: 19-steps-warm, which most suites reach, is broad: its row\'s areas', /suite_reach\.json: broad/.test(why('src/app/19-steps-warm.js')) && (select(['src/app/19-steps-warm.js']).suites || []).length === 0);
  ok('the built map: 19-steps-cut-hold, which only the plain load reaches, is load: its row\'s areas', /suite_reach\.json: load/.test(why('src/app/19-steps-cut-hold.js')));
  ok('the built map: 01-state-glsl-2d is broad, so its row names steps_cut_specks', m.files['src/gl/01-state-glsl-2d.js'] === 'broad' && select(['src/gl/01-state-glsl-2d.js']).suites.includes('steps_cut_specks_cmd.js'));
}

console.log(`t_suite_reach: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
