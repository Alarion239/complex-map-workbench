// tr.js TRACE: the renderer main thread's tasks over 1 s and, for each, the complete events of other threads that overlap it,
// by name (self-ish: summed durations of events with no longer child counted), process/thread named
const fs = require('fs');
const raw = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const evs = raw.traceEvents || raw;
const pname = new Map(), tname = new Map();
for (const e of evs) if (e.ph === 'M') { if (e.name === 'process_name') pname.set(e.pid, e.args.name); if (e.name === 'thread_name') tname.set(e.pid + ':' + e.tid, e.args.name); }
// B/E pairs to X
const X = [], stack = new Map();
for (const e of evs) {
  if (e.ph === 'X') X.push(e);
  else if (e.ph === 'B') { const k = e.pid + ':' + e.tid; if (!stack.has(k)) stack.set(k, []); stack.get(k).push(e); }
  else if (e.ph === 'E') { const k = e.pid + ':' + e.tid, s = stack.get(k); const b = s && s.pop(); if (b) X.push(Object.assign({}, b, { ph: 'X', dur: e.ts - b.ts })); }
}
const rmain = X.filter((e) => /Renderer/.test(pname.get(e.pid) || '') && tname.get(e.pid + ':' + e.tid) === 'CrRendererMain' && e.dur > 1e6 && /RunTask|ThreadControllerImpl/.test(e.name));
console.log('renderer tasks > 1 s:', rmain.map((e) => `${e.name} ${(e.dur / 1000).toFixed(0)} ms`).join(', '));
for (const t of rmain) {
  const t0 = t.ts, t1 = t.ts + t.dur;
  const ov = X.filter((e) => e !== t && e.dur > 20000 && e.ts < t1 && e.ts + e.dur > t0 && !(e.pid === t.pid && e.tid === t.tid));
  console.log(`\n=== renderer task ${(t.dur / 1000).toFixed(0)} ms; other threads' events over 20 ms inside it:`);
  ov.sort((a, b) => a.ts - b.ts);
  for (const e of ov.slice(0, 80)) console.log(`${((e.ts - t0) / 1000).toFixed(0).padStart(6)} +${(e.dur / 1000).toFixed(0).padStart(5)} ms  ${pname.get(e.pid)}/${tname.get(e.pid + ':' + e.tid)}  [${e.cat}] ${e.name} ${e.args && Object.keys(e.args).length ? JSON.stringify(e.args).slice(0, 160) : ''}`);
  // the same thread's renderer stack: events nested in the task over 20 ms
  const own = X.filter((e) => e.pid === t.pid && e.tid === t.tid && e.ts >= t0 && e.ts + e.dur <= t1 && e.dur > 20000 && e !== t).sort((a, b) => a.ts - b.ts);
  console.log('-- renderer main, nested over 20 ms:'); for (const e of own.slice(0, 30)) console.log(`${((e.ts - t0) / 1000).toFixed(0).padStart(6)} +${(e.dur / 1000).toFixed(0).padStart(5)} ms [${e.cat}] ${e.name} ${e.args && e.args.data ? JSON.stringify(e.args.data).slice(0, 120) : ''}`);
}
