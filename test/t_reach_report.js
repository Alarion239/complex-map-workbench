// ci/reach_report.js (#3557): the suites no train ran after a change in their reach, from the trains' records. On made-up
// commits and floors, and on test/fixtures/train_records.txt (the records of the trains that landed last before a gate).
// Run: node test/t_reach_report.js
'use strict';
const fs = require('fs');
const path = require('path');
const { parseRecords, stale, report } = require('../ci/reach_report.js');

let n = 0, fails = 0;
const ok = (name, c, info) => { n++; if (!c) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } };

// the records
const recs = parseRecords(fs.readFileSync(path.join(__dirname, 'fixtures', 'train_records.txt'), 'utf8'));
ok('records: one a train, comments left out', recs.length === 7 && recs[0].train === '31bc' && recs[0].sha === '204864e6f', recs.map((r) => r.train));
ok('records: a train\'s suites by name', recs[0].suites.size === 51 && recs[0].suites.has('steps_glide_rev') && recs[6].suites.has('steps_cut_specks'), recs[0].suites.size);
ok('records: a suite given as its file or with a part is read by name', parseRecords('t1 abc1234 test/x_cmd.js y_cmd.js#dpr1 z')[0].suites.has('x') && parseRecords('t1 abc1234 y_cmd.js#dpr1')[0].suites.has('y'));
let threw = false;
try { parseRecords('t1'); } catch (e) { threw = true; }
ok('records: a line with no landed sha is refused', threw);
// (a sha shorter than 7 characters could be the prefix of more than one commit; a word that is not hex is no sha)
const refused = (line) => { try { parseRecords(line); return null; } catch (e) { return e.message; } };
ok('records: a landed sha of fewer than 7 hex characters is refused, naming the line', /at least 7/.test(refused('t1 abc12 s1') || '') && /t1 abc12 s1/.test(refused('t1 abc12 s1') || ''), refused('t1 abc12 s1'));
ok('records: a landed sha that is not hex is refused', !!refused('t1 steps_glide_rev s1'));

// made-up changes: A B C D, oldest first; train t1 landed at B and ran s1; t2 landed at D and ran s3
const C = (sha, subject) => ({ sha, subject });
const commits = [C('aaaa1111', 'A'), C('bbbb2222', 'B'), C('cccc3333', 'C'), C('dddd4444', 'D')];
const floors = { aaaa1111: ['s1_cmd.js', 's2_cmd.js#p'], bbbb2222: [], cccc3333: ['s1_cmd.js'], dddd4444: ['s3_cmd.js'] };
const rows = stale(commits, (sha) => floors[sha], parseRecords('t1 bbbb222 s1\nt2 dddd4444 s3'));
const row = (s) => rows.find((r) => r.suite === s);
ok('stale: a suite a change reached after the train that last ran it, with that train and the change', !!row('s1') && row('s1').last.train === 't1' && row('s1').changes.map((c) => c.subject).join() === 'C', row('s1'));
ok('stale: a suite no record lists, from the base: every change that reached it', !!row('s2') && row('s2').last === null && row('s2').changes.map((c) => c.subject).join() === 'A', row('s2'));
ok('stale: a suite run at the change that reached it is not listed', !row('s3'), rows.map((r) => r.suite));
ok('stale: an uppercase record sha is read as git\'s lowercase one: it clears s1 as the lowercase sha does', !stale(commits, (sha) => floors[sha], parseRecords('t1 CCCC333 s1')).some((r) => r.suite === 's1') && !stale(commits, (sha) => floors[sha], parseRecords('t1 cccc333 s1')).some((r) => r.suite === 's1'));
ok('stale: a record whose sha is not in the range counts for nothing', stale(commits, (sha) => floors[sha], parseRecords('t9 ffff000 s1')).find((r) => r.suite === 's1').last === null);
ok('report: a row a suite, its last run and the changes', /\| s1 \| t1 \(bbbb222\) \| cccc3333 C \|/.test(report(rows, 'x')) && /not recorded since the base/.test(report(rows, 'x')), report(rows, 'x'));
ok('report: none to list says so', /Every suite a change reached was run/.test(report([], 'x')));

// #3557's case: a suite red at the gate was reached by the change that broke it and run by no train after it (the
// fixture's trains that ran them, 31bg to 31bl, landed after the gate's head)
{
  const W = [C('35e642010', 'trial 31bb2: merge #3419'), C('1d69de2ad', 'trial 31bb2: merge #3342'), C('4e06f9eab', 'trial 31bc: merge #3491'), C('204864e6f', 'train 31bc landed')];
  const reached = { '35e642010': ['steps_cut_specks_cmd.js'], '1d69de2ad': ['warm_bar_cmd.js'], '4e06f9eab': ['steps_mesh_tie_cmd.js', 'steps_pole_seed_cmd.js'], '204864e6f': [] };
  const r = stale(W, (sha) => reached[sha], recs).map((x) => x.suite);
  ok('#3557: steps_cut_specks, warm_bar and steps_mesh_tie are listed; steps_pole_seed, which 31bc ran, is not', ['steps_cut_specks', 'warm_bar', 'steps_mesh_tie'].every((s) => r.includes(s)) && !r.includes('steps_pole_seed'), r);
}

console.log(`${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
