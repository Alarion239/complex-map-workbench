const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const info = { t: [] };
await view(1200, 800, false, false);
await ev('window.__LVWIN = ' + JSON.stringify(!!(typeof process !== 'undefined' && process.env.LVWIN)) + ', 1');
const SC = (typeof process !== 'undefined' && process.env.LVSC) || 'gamma';
const ST = { gamma: [{ type: 'gamma', params: {}, on: true }], gpow6: [{ type: 'gamma', params: {}, on: true }, { type: 'pown', params: { n: 6 }, on: true }],
  zeta: [{ type: 'add', params: { c: '0.3' }, on: true }, { type: 'recip', params: {}, on: true }, { type: 'exp', params: {}, on: true }, { type: 'zeta', params: {}, on: true }] }[SC];
const CX = SC === 'zeta' ? 0 : -0.5;
await openSteps(PORT, ST, { shapes: [], alpha: 1, srcView: { cx: CX, cy: 0, s: 60 } });
await ev("(__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1)");
info.win = await ev(`(() => { const c = document.getElementById('canvasL'), w = c.clientWidth, h = c.clientHeight, s = 60, cx = -0.5, cy = 0;
  const win = [cx - w / 2 / s, cy - h / 2 / s, cx + w / 2 / s, cy + h / 2 / s]; const r = ${JSON.stringify(!!(typeof process !== 'undefined' && process.env.LVWIN))} ? GLR.setLevels({ win, drop: true }) : null; return { w, h, win, flag: window.__LVWIN, r }; })()`);
for (let i = 0; i < 16; i++) {
  await new Promise((r) => setTimeout(r, 5000));
  info.t.push(await ev('({ s: GLR.levelsStats(), left: GLR.levelsLeft(), idle: __cmwSvIdle() })'));
}
info.flat = await ev(`(() => { const eps = GLR.levelsEps(60, 1), out = [];
  for (const L of GLR.levelsRead()) { const d = L.dev, n = L.n; let e = 0, ef = 0, c = 0, cf = 0, inf = 0, all = 0;
    const q = []; for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { e++; if (d[4 * i + k] <= eps) ef++; if (d[4 * i + k] > 1e37) inf++; q.push(d[4 * i + k]); }
      c++; const f = d[4 * i + 3] <= eps; if (f) cf++; if (f && d[4*i] <= eps && d[4*i+1] <= eps && d[4*i+2] <= eps) all++; }
    q.sort((a, b) => a - b);
    out.push({ n, eps, edgesFlat: ef / e, centresFlat: cf / c, allFlat: all / n, inf: inf / e, q: [0.1, 0.25, 0.5, 0.75, 0.9].map((p) => q[Math.floor(p * q.length)] / eps) }); }
  return out; })()`);
info.go = await ev('(__cmwSteps({ go: 1 }), 1)');
await new Promise((r) => setTimeout(r, 8000));
for (let i = 0; i < 6; i++) {
  await new Promise((r) => setTimeout(r, 5000));
  info.t.push(await ev('({ s: GLR.levelsStats(), left: GLR.levelsLeft(), idle: __cmwSvIdle ? __cmwSvIdle() : null })'));
}
const logs0 = (await logs()).filter((x) => x.t === 'EXC' || x.t === 'error' || x.t === 'log-error').slice(0, 5);
return { pass: true, fails: [], info: Object.assign(info, { logs0 }) };
