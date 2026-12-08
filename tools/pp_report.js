#!/usr/bin/env node
'use strict';
// The LINK_STATUS reads of a tools/pp_trace.js file, in time order: node tools/pp_report.js FILE [PASS] [start|glide]
// (PASS 'cold 1' or 'warm 1', default 'cold 1'). Each read: when, the program (name, its two shaders' source sizes), its own
// time (and, from a FINISH_FIRST=1 trace, the GPU drain timed before it), the link's start and the calling functions, and whether it came before the first picture, between it and the complete
// one, or after.
const r = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8'));
const side = process.argv[3] || 'cold 1', which = process.argv[4] || 'start';
const p = r.find((x) => x.label === side), S = p[which], mk = p.start.marks;
const prof = p.start.links.concat(p.glide ? p.glide.links : []);
const lk = S.lk; const byN = new Map(lk.map((l) => [l[0], l]));
const nm = (n) => { const l = byN.get(n); if (!l) return '?'; const [a, b] = l[2].split(':').slice(1).map(Number); const q = prof.find((y) => y[2] === a + b && Math.abs(y[3] - l[1]) < 40) || prof.find((y) => y[2] === a + b); return `${q ? q[0] + (q[1] ? '(inv)' : '') : 'unprofiled'} ${l[2]}${l[3] ? ' tf' : ''}`; };
const fn = (st) => st.split(' < ').map((f) => f.split(' ')[0]).filter((f) => f && !/^(finishLink|finishInv)$/.test(f)).slice(0, 3).join('<');
const DRAINED = S.pp.some((q2) => q2[7] > 0);
console.log(side, which, 'first frame', mk.firstL, 'complete', mk.doneL);
console.log('t   | link(vs:fs)                | read ms | via');
for (const x of S.pp.filter((q2) => q2[2] === 'LINK_STATUS')) {
  const l = byN.get(x[1]);
  console.log(String(x[0]).padStart(5), '|', nm(x[1]).padEnd(32), '|', String(x[4]).padStart(7), '|', DRAINED ? 'drain ' + String(x[7]).padStart(6) + ' |' : '', 'link@' + (l ? l[1] : '?'), fn(x[6]), x[0] < mk.firstL ? '[before 1st frame]' : x[0] <= mk.doneL ? '[1st..complete]' : '[after complete]');
}
const win = S.pp.filter((x) => x[2] === 'LINK_STATUS' && x[0] >= mk.firstL && x[0] <= mk.doneL);
const agg = {};
for (const x of win) { const k = fn(x[6]); (agg[k] = agg[k] || [0, 0]); agg[k][0]++; agg[k][1] += x[4]; }
console.log('window (first frame..complete) by caller:', JSON.stringify(agg));
