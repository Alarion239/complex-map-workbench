// tr2.js TRACE: inside each GPU-main ContextVk::finishImpl over 300 ms: every event on any GPU-process thread, by name, summed
const fs = require('fs');
const raw = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const evs = raw.traceEvents || raw;
const pname = new Map(), tname = new Map();
for (const e of evs) if (e.ph === 'M') { if (e.name === 'process_name') pname.set(e.pid, e.args.name); if (e.name === 'thread_name') tname.set(e.pid + ':' + e.tid, e.args.name); }
const X = [], stack = new Map();
for (const e of evs) {
  if (e.ph === 'X') X.push(e);
  else if (e.ph === 'B') { const k = e.pid + ':' + e.tid; if (!stack.has(k)) stack.set(k, []); stack.get(k).push(e); }
  else if (e.ph === 'E') { const k = e.pid + ':' + e.tid, s = stack.get(k); const b = s && s.pop(); if (b) X.push(Object.assign({}, b, { ph: 'X', dur: e.ts - b.ts })); }
}
const fin = X.filter((e) => e.name === 'ContextVk::finishImpl' && e.dur > 300000).sort((a, b) => a.ts - b.ts);
const gpuPid = fin.length && fin[0].pid;
console.log('GPU threads:', [...tname].filter(([k]) => +k.split(':')[0] === gpuPid).map(([, v]) => v).join(', '));
for (const f of fin) {
  const t0 = f.ts, t1 = f.ts + f.dur;
  console.log(`\n=== finishImpl at ${((f.ts - fin[0].ts) / 1000).toFixed(0)} ms, ${(f.dur / 1000).toFixed(0)} ms`);
  const by = new Map();
  for (const e of X) if (e.pid === gpuPid && e.ts >= t0 - 1 && e.ts + (e.dur || 0) <= t1 + 1 && e !== f) {
    const k = `${tname.get(e.pid + ':' + e.tid)} | ${e.name}`; const v = by.get(k) || { n: 0, us: 0 }; v.n++; v.us += e.dur || 0; by.set(k, v);
  }
  for (const [k, v] of [...by].sort((a, b) => b[1].us - a[1].us).slice(0, 25)) console.log(`${(v.us / 1000).toFixed(1).padStart(8)} ms  n=${v.n}  ${k}`);
  // what came right before: the 2 s before the finish on the GPU main thread, gpu.angle events by name
  const by2 = new Map();
  for (const e of X) if (e.pid === gpuPid && e.tid === f.tid && /angle/.test(e.cat) && e.ts >= t0 - 2e6 && e.ts < t0) { const v = by2.get(e.name) || { n: 0, us: 0 }; v.n++; v.us += e.dur || 0; by2.set(e.name, v); }
  console.log('-- gpu.angle on GPU main in the 2 s before it:'); for (const [k, v] of [...by2].sort((a, b) => b[1].us - a[1].us).slice(0, 15)) console.log(`${(v.us / 1000).toFixed(1).padStart(8)} ms  n=${v.n}  ${k}`);
}
