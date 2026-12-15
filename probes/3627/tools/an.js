// an.js PROFILE INFO_JSON [extra window start:ms ...]: aggregates the samples inside each long task (from info.g.long) that
// starts at or after the glide's first anim tick, by self function and by inclusive frames (url:line:col 1-based)
const fs = require('fs');
const [pf, inf, ...extra] = process.argv.slice(2);
const p = JSON.parse(fs.readFileSync(pf, 'utf8'));
const g = JSON.parse(fs.readFileSync(inf, 'utf8')).out.info.g;
const byId = new Map(p.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of p.nodes) for (const c of n.children || []) parent.set(c, n.id);
const ts = []; let t = p.startTime;
for (const d of p.timeDeltas) { t += d; ts.push(t); }
const name = (n) => { const c = n.callFrame; return `${c.functionName || '(anon)'} ${(c.url || '').split('/').pop()}:${c.lineNumber + 1}:${c.columnNumber + 1}`; };
// clock tie: the first sample in __cmwMarkA and in __cmwMarkB
const firstIn = (fn) => { for (let i = 0; i < p.samples.length; i++) { const n = byId.get(p.samples[i]); if (n.callFrame.functionName === fn) return ts[i]; } return null; };
const a = firstIn('__cmwMarkA'), b = firstIn('__cmwMarkB');
const offA = a / 1000 - g.markA, offB = b / 1000 - g.markB;
console.log('clock tie: offset A', offA.toFixed(2), 'B', offB.toFixed(2), 'drift ms', (offB - offA).toFixed(2));
const off = (offA + offB) / 2;
const wins = g.long.filter((l) => l.start >= g.anim - 5 && l.ms >= 300).map((l) => ({ start: l.start, ms: l.ms }));
for (const e of extra) { const [s, m] = e.split(':').map(Number); wins.push({ start: s, ms: m }); }
console.log('anim', Math.round(g.anim), 'lastMove', Math.round(g.lastMove), 'arrive', Math.round(g.arrive));
for (const w of wins) {
  const t0 = (w.start + off) * 1000, t1 = (w.start + w.ms + off) * 1000;
  const self = new Map(), incl = new Map(); let n = 0, idle = 0;
  for (let i = 0; i < p.samples.length; i++) {
    if (ts[i] < t0 || ts[i] >= t1) continue;
    const dt = (i + 1 < ts.length ? ts[i + 1] : ts[i]) - ts[i];
    n += dt;
    const node = byId.get(p.samples[i]);
    if (/^\((idle|program|garbage collector)\)$/.test(node.callFrame.functionName)) { idle += dt; }
    const k = name(node); self.set(k, (self.get(k) || 0) + dt);
    const seen = new Set();
    for (let id = node.id; id != null; id = parent.get(id)) { const kk = name(byId.get(id)); if (seen.has(kk)) continue; seen.add(kk); incl.set(kk, (incl.get(kk) || 0) + dt); }
  }
  const top = (m, k) => [...m].sort((x, y) => y[1] - x[1]).slice(0, k).map(([f, us]) => `${(us / 1000).toFixed(0).padStart(6)} ms ${(100 * us / n).toFixed(1).padStart(5)}%  ${f}`).join('\n');
  console.log(`\n=== task start ${w.start} (arrive ${w.start - Math.round(g.arrive) >= 0 ? '+' : ''}${w.start - Math.round(g.arrive)}), ${w.ms} ms; sampled ${(n / 1000).toFixed(0)} ms, idle/program/gc ${(idle / 1000).toFixed(0)} ms`);
  console.log('-- self:\n' + top(self, 18));
  console.log('-- inclusive:\n' + top(incl, 45));
}
