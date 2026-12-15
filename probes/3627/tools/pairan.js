// pairan.js DIR SCOPE SCENE: the per-pair metrics of pair.sh's runs, and the medians and paired differences (F - B)
const fs = require('fs'), [dir, S, SC] = process.argv.slice(2);
const runs = {};
for (const f of fs.readdirSync(dir)) { const m = new RegExp(`^${S}_${SC}_(\\d+)_([BF])\\.json$`).exec(f); if (!m) continue; const j = JSON.parse(fs.readFileSync(dir + '/' + f, 'utf8')); (runs[m[1]] = runs[m[1]] || {})[m[2]] = j.out ? j.out.info : { error: j.error }; }
const met = (i) => {
  if (!i || i.error) return null;
  if (SC === 'ready') return { ready: i.readyAt };
  const g = i.g; if (!g || g.arrive == null) return null;
  const A = g.arrive, L = g.long || [];
  const inMove = L.filter((l) => g.ticks.some((t) => t >= l.start && t <= l.start + l.ms)).map((l) => l.ms);
  const win3 = L.filter((l) => l.start > g.lastMove && l.start <= A + 500).map((l) => l.ms);
  const rest10 = L.filter((l) => l.start > A + 500 && l.start <= A + 10000).map((l) => l.ms);
  const big = L.filter((l) => l.start >= A && l.start <= A + 10000 && l.ms >= 200);
  const fadeEnd = (g.hand || []).filter((h) => h[0] <= A + 10000).reduce((m, h) => Math.max(m, h[0]), 0);
  const settled = Math.max(g.rest || A, fadeEnd, ...big.map((l) => l.start + l.ms));
  return { anim: Math.round(g.anim - g.press), settled: Math.round(settled - g.press), ticks: g.ticks.length, moveMax: Math.max(0, ...inMove), win3: Math.max(0, ...win3), rest10: Math.max(0, ...rest10), ready: g.ready, gating: g.gating };
};
const keys = Object.keys(runs).sort((a, b) => a - b), rows = [];
for (const k of keys) rows.push({ k, B: met(runs[k].B), F: met(runs[k].F) });
const med = (a) => { const b = a.filter((x) => x != null).sort((x, y) => x - y); return b.length ? (b.length % 2 ? b[(b.length - 1) / 2] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2) : null; };
const fields = SC === 'ready' ? ['ready'] : ['anim', 'settled', 'ticks', 'moveMax', 'win3', 'rest10'];
console.log(`${S} ${SC}: ${rows.length} pairs`);
console.log(['pair', ...fields.flatMap((f) => [f + ' B', f + ' F'])].join('\t'));
for (const r of rows) console.log([r.k, ...fields.flatMap((f) => [r.B ? r.B[f] : '-', r.F ? r.F[f] : '-'])].join('\t'));
for (const f of fields) {
  const d = rows.filter((r) => r.B && r.F).map((r) => r.F[f] - r.B[f]);
  console.log(`${f}: median B ${med(rows.map((r) => r.B && r.B[f]))}, F ${med(rows.map((r) => r.F && r.F[f]))}; paired Δ median ${med(d)}; F better by ≥ 500 in ${d.filter((x) => x <= -500).length}/${d.length}, worse by ≥ 500 in ${d.filter((x) => x >= 500).length}/${d.length}`);
}
if (SC !== 'ready') for (const a of ['B', 'F']) console.log(`${a}: runs with a task ≥ 1 s in the moving frames or window (iii): ${rows.filter((r) => r[a] && (r[a].moveMax >= 1000 || r[a].win3 >= 1000)).length}/${rows.filter((r) => r[a]).length}; at rest (≥ 1 s, +0.5..10 s): ${rows.filter((r) => r[a] && r[a].rest10 >= 1000).length}; ≥ 200 ms at rest: ${rows.filter((r) => r[a] && r[a].rest10 >= 200).length}`);
