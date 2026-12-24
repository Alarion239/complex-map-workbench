'use strict';
// The release table of program-text hashes (#4047, ci/program_hashes.json, tools/prog_hashes.js): its head holds what the source builds, so an edit
// to a program text a first visit builds (GLChain.LIB, a prestart program, the first glide's inverse program) is a deliberate one: it fails here until the
// table is regenerated, and each release records the head it shipped with, so that "did shared GLSL change this release" has an answer.
//   node test/t_program_hashes.js
const H = require('../tools/prog_hashes.js');
let fails = 0;
const ok = (name, pass, detail) => { if (!pass) { fails++; console.log('FAIL ' + name, detail === undefined ? '' : detail); } };
const table = H.read(), now = H.compute();
const rows = H.diff(table.head, now);
ok('the table\'s head matches the program texts the source builds', !rows.length,
  `${rows.length} rows differ (${rows.slice(0, 6).map((r) => `${r[0]}: ${r[1]} -> ${r[2]}`).join('; ')}${rows.length > 6 ? '; ...' : ''}). ` +
  'A program text a first visit builds changed, so returning visitors\' cached programs are lost: if that is meant, run `node tools/prog_hashes.js --write` and commit ci/program_hashes.json');
ok('the second computation gives the same hashes (the texts are deterministic)', !H.diff(now, H.compute()).length);
const scen = Object.keys(now.scenarios);
ok('the table has the default example and the Mountain King, each with prestart and glide rows', scen.length === 2 && scen.every((s) => Object.keys(now.scenarios[s].prestart).length >= 20 && Object.keys(now.scenarios[s].glide).length === 2), scen.join());
for (const [rel, e] of Object.entries(table.releases || {})) ok(`release ${rel} records its rows`, !!e.shared && !!e.scenarios && 'changedSincePrevious' in e);
const shared = H.sharedChanged(table);
if (shared.length) console.log('shared GLSL changed since the last release: ' + shared.map((r) => r[0]).join(', '));
console.log(fails ? `${fails} checks FAILED` : 'the program-text hash table matches the source');
process.exit(fails ? 1 : 0);
