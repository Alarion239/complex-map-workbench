// node snapdiff.js A.json B.json: per matching x, pixels that differ and the largest channel difference
const fs = require('fs');
const [A, B] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const byX = new Map(B.map((s) => [s.seg + ' ' + s.x, s]));
let tot = 0, totDiff = 0, worst = 0;
for (const a of A) {
  const b = byX.get(a.seg + ' ' + a.x); if (!b) { console.log('no match', a.seg, a.x); continue; }
  const pa = Buffer.from(a.b64, 'base64'), pb = Buffer.from(b.b64, 'base64');
  let n = 0, mx = 0, n2 = 0;
  for (let i = 0; i < pa.length; i += 4) { let d = 0; for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(pa[i + c] - pb[i + c])); if (d) n++; if (d > 2) n2++; mx = Math.max(mx, d); }
  tot += pa.length / 4; totDiff += n; worst = Math.max(worst, mx);
  console.log(`${a.seg} x=${a.x} ${a.w}x${a.h}: ${n} px differ (${n2} by >2), max ${mx}`);
}
console.log(`total ${totDiff}/${tot} px differ, max ${worst}`);
