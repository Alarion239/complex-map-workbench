// ci/layout_ratchet.js (#470): a new violation key fails the check and is refused by update; --init writes the first
// baseline; a key the run does not report is itself reported as fixed and update drops it. Each run holds one entry
// per renderer (test/lib/layout_baseline.js, #2379): a run is gated against the entry of the renderer it ran on, --init
// adds or replaces only that renderer's entry, and a renderer with no entry still fails.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const LB = require('./lib/layout_baseline');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'layout-ratchet-'));
const B = path.join(dir, 'baseline.json');
let nf = 0;
const res = (label, ids, o = {}) => { const f = path.join(dir, `${label}-${nf++}.json`); fs.writeFileSync(f, JSON.stringify({ run: label, out: { info: Object.assign({ matrix: 'M1', renderer: 'lavapipe', skipped: [] }, o), report: ids.map((id) => ({ id, n: 2 })) } })); return f; };
const run = (...a) => spawnSync(process.execPath, [path.join(__dirname, '..', 'ci', 'layout_ratchet.js'), ...a], { env: Object.assign({}, process.env, { CMW_LAYOUT_BASELINE: B, GITHUB_STEP_SUMMARY: '' }), encoding: 'utf8' });
const base = () => JSON.parse(fs.readFileSync(B, 'utf8'));
const entry = (label, renderer) => LB.entries(base().runs[label]).find((e) => e.renderer === renderer);
let pass = 0, fail = 0;
const ok = (name, c, d) => { if (c) pass++; else { fail++; console.log('FAIL', name, d || ''); } };

const r1 = res('en', ['overlap a × b', 'covered c × d']);
ok('check with no baseline: the keys are new', run('check', r1).status === 1);
ok('update without --init refuses new keys', run('update', r1).status === 1 && !fs.existsSync(B));
ok('update --init writes the first baseline', run('update', '--init', r1).status === 0 && Object.keys(entry('en', 'lavapipe').rows).length === 2);
ok('the baseline\'s about says how entries are chosen', base().about === LB.ABOUT && /one entry per renderer/.test(LB.ABOUT));
ok('the same run passes the check', run('check', r1).status === 0);
const r2 = res('en', ['overlap a × b', 'covered c × d', 'clipped e']);
const c2 = run('check', r2);
ok('a new key fails the check and is named', c2.status === 1 && /NEW: clipped e/.test(c2.stdout), c2.stdout);
const r3 = res('en', ['overlap a × b']);
const c3 = run('check', r3);
ok('a key no longer seen passes and is reported as fixed', c3.status === 0 && /fixed, lower the baseline: covered c × d/.test(c3.stdout), c3.stdout);
ok('update lowers the baseline', run('update', r3).status === 0 && Object.keys(entry('en', 'lavapipe').rows).join() === 'overlap a × b');
ok('another matrix fails and asks for --init', /another matrix/.test(run('check', res('en', ['overlap a × b'], { matrix: 'M2' })).stdout));
ok('a state that opened for the baseline and did not now fails', run('check', res('en', ['overlap a × b'], { skipped: ['en classic 390 sheet edit: did not open'] })).status === 1);
// a job's log: the LAYOUT-RESULT line ci/browser.js prints (timestamps before it, as GitHub's logs have them)
const lg = path.join(dir, 'job.log');
fs.writeFileSync(lg, '2026-10-31T05:47:26.6Z ##[group]pass layout_invariants_cmd.js (en)\n2026-10-31T05:47:26.6Z LAYOUT-RESULT ' + JSON.stringify({ label: 'en', info: { matrix: 'M1', renderer: 'lavapipe', skipped: [] }, report: [{ id: 'overlap a × b', n: 3 }] }) + '\n');
ok('a job\'s log is read by its LAYOUT-RESULT line', run('check', lg).status === 0);
// (tiers on #499: --init takes in a run with no baseline or over another matrix or renderer, not new keys over the same)
ok('update --init refuses new keys over the same matrix and renderer', run('update', '--init', r2).status === 1 && !('clipped e' in entry('en', 'lavapipe').rows));
ok('update --rules takes them in (the checks changed)', run('update', '--rules', r2).status === 0 && 'clipped e' in entry('en', 'lavapipe').rows);

// per renderer (#2379): CI's lavapipe and a local one each have an entry, and a run is gated against its own
const ci = JSON.stringify(entry('en', 'lavapipe'));   // (rows: overlap a × b, covered c × d, clipped e)
const other = run('check', res('en', ['overlap a × b'], { renderer: 'local lavapipe' }));
ok('a renderer with no entry fails the check, and says which renderers have one and how it differs from them', other.status === 1 && /no entry for this renderer \(local lavapipe\).*lavapipe.*differs from them by: GONE covered c × d; GONE clipped e/.test(other.stdout), other.stdout);
const same3 = ['overlap a × b', 'covered c × d', 'clipped e'];
ok('update without --init refuses a renderer with no entry', run('update', res('en', same3, { renderer: 'local lavapipe' })).status === 1 && !entry('en', 'local lavapipe'));
ok('--rules without --init does not write a new renderer\'s first entry', run('update', '--rules', res('en', [...same3, 'clipped n'], { renderer: 'local lavapipe' })).status === 1 && !entry('en', 'local lavapipe'));
ok('--init refuses a new renderer over another matrix than the other entries\'', run('update', '--init', res('en', same3, { renderer: 'local lavapipe', matrix: 'M2' })).status === 1 && !entry('en', 'local lavapipe'));
const loc = res('en', ['overlap a × b', 'covered c × d', 'clipped f'], { renderer: 'local lavapipe' });
const u1 = run('update', '--init', loc);
ok('--init refuses a new renderer whose keys differ from the others\', and lists each difference', u1.status === 1 && /NEW clipped f; GONE clipped e/.test(u1.stderr) && !entry('en', 'local lavapipe'), u1.stderr);
ok('--own naming only some of the differences is refused', run('update', '--init', '--own', 'NEW clipped f', '--why', 'r', loc).status === 1 && !entry('en', 'local lavapipe'));
ok('--own naming them all without --why is refused', run('update', '--init', '--own', 'NEW clipped f', '--own', 'GONE clipped e', loc).status === 1 && !entry('en', 'local lavapipe'));
ok('--own naming a difference the run does not have is refused', run('update', '--init', '--own', 'NEW clipped f', '--own', 'GONE clipped e', '--own', 'NEW clipped z', '--why', 'r', loc).status === 1 && !entry('en', 'local lavapipe'));
const u2 = run('update', '--init', '--own', 'NEW clipped f', '--own', 'GONE clipped e', '--why', 'the font\'s metrics', loc);
ok('--init with each difference named and a reason adds that renderer\'s entry, the names and reason kept in it', u2.status === 0 && Object.keys(entry('en', 'local lavapipe').rows).sort().join() === 'clipped f,covered c × d,overlap a × b' && JSON.stringify(entry('en', 'local lavapipe').own) === JSON.stringify({ why: 'the font\'s metrics', keys: ['GONE clipped e', 'NEW clipped f'] }), u2.stderr);
ok('the first renderer\'s entry is unchanged, and still first', JSON.stringify(entry('en', 'lavapipe')) === ci && base().runs.en[0].renderer === 'lavapipe');
ok('a local run is gated against its own entry: its keys pass', run('check', res('en', ['overlap a × b', 'covered c × d', 'clipped f'], { renderer: 'local lavapipe' })).status === 0);
const locNew = run('check', res('en', ['overlap a × b', 'covered c × d', 'clipped f', 'clipped e'], { renderer: 'local lavapipe' }));
ok('a local run with a key its entry lacks fails, though the other renderer\'s entry has it', locNew.status === 1 && /NEW: clipped e/.test(locNew.stdout), locNew.stdout);
ok('a run on the first renderer is still gated against its own entry', run('check', res('en', same3)).status === 0 && run('check', res('en', ['overlap a × b', 'clipped f'])).status === 1);
ok('a third renderer with no entry still fails', run('check', res('en', same3, { renderer: 'Apple M2' })).status === 1);
ok('lowering one renderer\'s entry leaves the other alone', run('update', res('en', ['overlap a × b', 'clipped f'], { renderer: 'local lavapipe' })).status === 0 && Object.keys(entry('en', 'local lavapipe').rows).sort().join() === 'clipped f,overlap a × b' && JSON.stringify(entry('en', 'lavapipe')) === ci);
ok('--init over the same renderer and matrix still refuses new keys', run('update', '--init', res('en', ['overlap a × b', 'clipped g'], { renderer: 'local lavapipe' })).status === 1 && !('clipped g' in entry('en', 'local lavapipe').rows));
ok('--rules without --init does not write an entry over another matrix', run('update', '--rules', res('en', ['clipped h'], { renderer: 'local lavapipe', matrix: 'M2' })).status === 1 && entry('en', 'local lavapipe').matrix === 'M1');
ok('--init over another matrix replaces only that renderer\'s entry', run('update', '--init', res('en', ['clipped h'], { renderer: 'local lavapipe', matrix: 'M2' })).status === 0 && entry('en', 'local lavapipe').matrix === 'M2' && JSON.stringify(entry('en', 'lavapipe')) === ci && base().runs.en.length === 2);

// a renderer that could not be read (none, empty, or the suite's 'unknown': no WebGL2) never has an entry and never passes
const before = fs.readFileSync(B, 'utf8');
for (const r of [null, '', 'unknown']) {
  const f = res('en', same3, { renderer: r });
  ok(`renderer ${JSON.stringify(r)}: the check fails`, run('check', f).status === 1);
  ok(`renderer ${JSON.stringify(r)}: update --init, --rules and both are refused, nothing written`, ['--init', '--rules'].every((fl) => run('update', fl, f).status === 1) && run('update', '--init', '--rules', f).status === 1 && fs.readFileSync(B, 'utf8') === before);
}
const raw = path.join(dir, 'raw.json');
fs.writeFileSync(raw, JSON.stringify({ run: 'en', out: { info: { matrix: 'M1', skipped: [] }, report: [] } }));
ok('a result with no renderer at all fails the check and is not written', run('check', raw).status === 1 && run('update', '--init', raw).status === 1 && fs.readFileSync(B, 'utf8') === before);
// (an 'unknown' entry written by hand into the baseline is never matched)
const handB = JSON.parse(before); handB.runs.en.push({ matrix: 'M1', renderer: 'unknown', skipped: [], rows: { 'overlap a × b': 1 } }); fs.writeFileSync(B, JSON.stringify(handB));
ok('an \'unknown\' entry in the baseline does not let an \'unknown\' run pass', run('check', res('en', ['overlap a × b'], { renderer: 'unknown' })).status === 1);
fs.writeFileSync(B, before);
ok('a run the baseline has no entry for fails the check even with no rows', run('check', res('de', [])).status === 1);

const r4 = res('ru', ['overlap a × b']);
ok('another run is its own row of the baseline', run('check', r4).status === 1);
ok('update --init writes a new run beside the others', run('update', '--init', r4).status === 0 && Object.keys(base().runs).join() === 'en,ru');
ok('a new renderer with exactly the other entries\' keys and states needs no --own', run('update', '--init', res('ru', ['overlap a × b'], { renderer: 'Apple M2' })).status === 0 && entry('ru', 'Apple M2') && !entry('ru', 'Apple M2').own);

// an entry written as one object (the format before entries per renderer) is that run's one entry
fs.writeFileSync(B, JSON.stringify({ runs: { it: { matrix: 'M1', renderer: 'lavapipe', skipped: [], rows: { 'clipped x': 4 } } } }));
ok('a one-object run is read as its one entry', run('check', res('it', ['clipped x'])).status === 0 && run('check', res('it', ['clipped x'], { renderer: 'local lavapipe' })).status === 1);
ok('--init on another renderer turns it into a list of two, the first unchanged', run('update', '--init', res('it', ['clipped x'], { renderer: 'local lavapipe' })).status === 0 && base().runs.it.length === 2 && base().runs.it[0].rows['clipped x'] === 4);

// the module the suite and the ratchet share: each kind of result
const BL = { runs: { en: [{ matrix: 'M1', renderer: 'R1', skipped: ['s1'], rows: { a: 1, b: 1 } }, { matrix: 'M1', renderer: 'R2', skipped: [], rows: { a: 1 } }] } };
const rr = (renderer, rows, o = {}) => Object.assign({ matrix: 'M1', renderer, skipped: [], rows }, o);
ok('compare: no entry for the label', LB.compare(BL, 'ru', rr('R1', {})).kind === 'no-run' && LB.compare(null, 'en', rr('R1', {})).kind === 'no-run');
const nr = LB.compare(BL, 'en', rr('R3', { a: 1 }));
ok('compare: no entry for the renderer, with the renderers that have one', nr.kind === 'no-renderer' && nr.renderers.join() === 'R1,R2', nr);
const m = LB.compare(BL, 'en', rr('R2', { a: 1 }, { matrix: 'M2' }));
ok('compare: that renderer\'s entry over another matrix', m.kind === 'matrix' && m.entry.renderer === 'R2', m);
const s2 = LB.compare(BL, 'en', rr('R2', { a: 1, b: 1 }));
ok('compare: a key the run\'s own renderer lacks is added, though another renderer has it', s2.kind === 'same' && s2.added.join() === 'b' && !s2.fixed.length, s2);
const s1 = LB.compare(BL, 'en', rr('R1', { a: 1 }));
ok('compare: a key the run did not see is fixed; a state that no longer opens is lost', s1.kind === 'same' && s1.fixed.join() === 'b' && !s1.added.length && !s1.lost.length && LB.compare(BL, 'en', rr('R2', { a: 1 }, { skipped: ['s1'] })).lost.join() === 's1');
const p = LB.put(BL, 'en', rr('R2', { c: 1 }));
ok('put: replaces the renderer\'s entry in place, leaves the other and the input alone', p.en.length === 2 && p.en[0] === BL.runs.en[0] && p.en[1].rows.c === 1 && BL.runs.en[1].rows.a === 1);
ok('compare: a renderer that could not be read is never matched', [null, '', ' ', 'unknown'].every((r) => LB.compare({ runs: { en: [{ matrix: 'M1', renderer: r, skipped: [], rows: {} }] } }, 'en', rr(r, {})).kind === 'bad-renderer'));
ok('put: a renderer that could not be read is refused', [null, '', 'unknown'].every((r) => { try { LB.put(BL, 'en', rr(r, {})); return false; } catch (e) { return /could not be read/.test(e.message); } }));
const nd = LB.compare(BL, 'en', rr('R3', { a: 1, c: 1 }, { skipped: ['s2'] }));
ok('compare: a new renderer\'s differences from every other entry, without repeats', nd.sameMatrix && JSON.stringify(nd.diffs) === JSON.stringify(['NEW c', 'GONE b', 'skipped: s2', 'opened: s1']), nd.diffs);
ok('compare: a new renderer over another matrix than the others', LB.compare(BL, 'en', rr('R3', {}, { matrix: 'M2' })).sameMatrix === false);
ok('put: a new renderer goes after the others', LB.put(BL, 'en', rr('R3', {})).en.map((e) => e.renderer).join() === 'R1,R2,R3');

fs.rmSync(dir, { recursive: true, force: true });
console.log(`t_layout_ratchet: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
