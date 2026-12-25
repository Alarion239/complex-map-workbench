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
// the release step, on a temporary table (never ci/program_hashes.json): the second release's list is [] when nothing changed and exactly the changed
// rows when one did, and a previous release's own list is never read as rows
{
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const key = Object.keys(now.scenarios['Mountain King'].glide)[0], fake = clone(now);
  fake.scenarios['Mountain King'].glide[key] = 'aaaaaaaaaaaa';
  const t = { head: clone(now), releases: {} }, order = [];
  const rec = (tag, n) => { const r = H.release(t, n, tag); order.push(r); return r; };
  ok('the first release has no list', rec('vA', now) === null && t.releases.vA.changedSincePrevious === null);
  const second = rec('vB', clone(now));
  ok('the second release, nothing changed: changedSincePrevious is []', Array.isArray(second) && !second.length, JSON.stringify(second));
  const third = rec('vC', fake);
  ok('the third release lists exactly the changed row', JSON.stringify(third) === JSON.stringify(['scenarios / Mountain King / glide / ' + key]), JSON.stringify(third));
  const fourth = rec('vD', clone(fake));
  ok('the release after a non-empty list reports no row for that list', Array.isArray(fourth) && !fourth.length, JSON.stringify(fourth));
  ok('each release stores its own rows and the head is the last', !!t.releases.vD.shared && !H.diff(t.head, fake).length);
}
// svPrestart's lists are the tool's (read from its source): every program it asks for has its rows
{
  const { names, statics } = H.prestartLists(), pre = Object.keys(now.scenarios['Mountain King'].prestart);
  ok('the prestart rows are svPrestart\'s lists', names.length > 0 && statics.length > 0 && names.every((n) => pre.includes(n + ':0') && pre.includes(n + ':1')) && statics.every((n) => pre.includes(n)) && pre.length === names.length * 2 + statics.length, pre.join());
}
const shared = H.sharedChanged(table);
if (shared.length) console.log('shared GLSL changed since the last release: ' + shared.map((r) => r[0]).join(', '));
console.log(fails ? `${fails} checks FAILED` : 'the program-text hash table matches the source');
process.exit(fails ? 1 : 0);
