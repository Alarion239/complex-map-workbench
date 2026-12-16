// Scratch (#3677, not committed): the lens frame's colour against a CPU truth. [Cayley, Gamma], the disc 0.3+0.2i r 0.6,
// Inside regions, bare, strokes hidden; P: the frame parked at plane 0; F: the glide frame held at x. At sample pixels w:
// every z in the disc with H(z) = w (H: the glide record's map from plane 0), the front one by the glide's sheet key, its
// colour P's pixel at z; against F's pixel at w.
const info = {};
const { hold, grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const X = +(process.env.ZZ_X || 1.98), S = +(process.env.ZZ_S || 90);
await view(1200, 800, false, false);
const PS = +(process.env.ZZ_PS || 1500), PCY = +(process.env.ZZ_PCY || -0.1);
let PURL = null, PV = null;
if (PS) {
  const ns1 = 'zz3677lp' + Date.now();
  const st1 = { v3: true, v4: true, v5: true, v6: true, alpha: 1, nextId: 50, focus: 0, homAll: true, srcView: { cx: 0, cy: PCY, s: PS },
    shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.6, ci: 0, visible: true }],
    steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'gamma', params: {}, on: true }] };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns1}', ${JSON.stringify(JSON.stringify(st1))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns1}&lang=en&view=steps`);
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('paths', false), __cmwHideStrokes(true), __cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true, bare: true }), 1`);
  await settled({ max: 180000, until: '__cmwSteps().ready && __cmwSteps().ready.ready' });
  await sleep(2000);
  PV = await ev('__cmwSteps().win');
  PURL = await ev("document.getElementById('canvasL').toDataURL('image/png')");
  fs.writeFileSync(`${process.env.ZZ_PNGDIR}/l_Pzoom.png`, Buffer.from(PURL.split(',')[1], 'base64'));
}
const ns = 'zz3677l' + Date.now();
const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, nextId: 50, focus: 0, homAll: true, srcView: { cx: 0, cy: 0, s: S },
  shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.6, ci: 0, visible: true }],
  steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'gamma', params: {}, on: true }] };
await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
await adopted();
await ev(`__cmwSet('paths', false), __cmwHideStrokes(true), __cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true, bare: true }), 1`);
await settled({ max: 180000, until: '__cmwSteps().ready && __cmwSteps().ready.ready' });
await ev(`window.__zzGrab = () => { const cv = document.querySelector('#canvasL'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); return { W: c.width, H: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; }; 1`);
info.T = await ev('__cmwSteps().T');
await sleep(1500);
if (PURL) {
  await ev(`window.__zzPv = ${JSON.stringify(PV)}; new Promise((res) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); window.__zzP = { W: c.width, H: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; res(1); }; im.src = ${JSON.stringify(PURL)}; })`);
} else await ev('window.__zzP = __zzGrab(), window.__zzPv = Object.assign({}, __cmwSteps().win), 1');
info.Pv = await ev('window.__zzPv');
for (const [tag, path] of [['P', 'p0']]) { const url = await ev("document.getElementById('canvasL').toDataURL('image/png')"); fs.writeFileSync(`${process.env.ZZ_PNGDIR}/l_${tag}.png`, Buffer.from(url.split(',')[1], 'base64')); }
await hold(X); await grab('F'); await sleep(400);
{ const url = await ev("document.getElementById('canvasL').toDataURL('image/png')"); fs.writeFileSync(`${process.env.ZZ_PNGDIR}/l_F.png`, Buffer.from(url.split(',')[1], 'base64')); }
info.res = await ev(`(() => {
  const F = __zzGrab(), P = window.__zzP, g = __cmwSteps().glide, H = g.H, v = g.view, C = (a, b) => ({ re: a, im: b }), W = F.W, dpr = W / g.w;
  const kk = __cmwSvKey(g.b, g.u), prep = { win: kk.win, R: kk.R, rs: kk.rs, sing: kk.sing.map((p) => Object.assign(C(p[0], p[1]), p[2] == null ? {} : { w: p[2] })), per: kk.per && C(kk.per[0], kk.per[1]) };
  const key = (z) => Inverse.sheetKey(prep, z);
  const pv = window.__zzPv ? { cx: window.__zzPv[0], cy: window.__zzPv[1], s: window.__zzPv[2] } : v;
  const s2w = (x, y) => C(v.cx + (x / dpr - g.w / 2) / v.s, v.cy - (y / dpr - g.h / 2) / v.s);
  const cx0 = 0.3, cy0 = 0.2, r0 = 0.6, seeds = [];
  for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) seeds.push(C(cx0 - r0 + (i + 0.5) * 2 * r0 / 20, cy0 - r0 + (j + 0.5) * 2 * r0 / 20));
  const solve = (w, z) => { for (let it = 0; it < 50 && z; it++) { const f = H(z), h = 1e-7 * (1 + Math.hypot(z.re, z.im)), f2 = H(C(z.re + h, z.im)); const d = C((f2.re - f.re) / h, (f2.im - f.im) / h), dd = d.re * d.re + d.im * d.im, rr = C(f.re - w.re, f.im - w.im); if (!(dd > 0) || !isFinite(dd)) return null; let s = C((rr.re * d.re + rr.im * d.im) / dd, (rr.im * d.re - rr.re * d.im) / dd); const sl = Math.hypot(s.re, s.im); if (sl > 0.2) s = C(s.re * 0.2 / sl, s.im * 0.2 / sl); z = C(z.re - s.re, z.im - s.im); if (sl < 1e-13) break; } if (!z) return null; const f = H(z); return Math.hypot(f.re - w.re, f.im - w.im) <= 1e-9 * (1 + Math.hypot(w.re, w.im)) ? z : null; };
  const pix = (D, x, y, WW = W) => { const i = 4 * (Math.round(y) * WW + Math.round(x)); return [D[i], D[i + 1], D[i + 2]]; };
  const at = (px, py) => {
    const w = s2w(px * dpr + 0.5, py * dpr + 0.5), roots = [];
    for (const s0 of seeds) { const z = solve(w, s0); if (!z || Math.hypot(z.re - cx0, z.im - cy0) >= r0) continue; if (roots.some((q) => Math.hypot(q.z.re - z.re, q.z.im - z.im) < 1e-6)) continue; const k = key(z); roots.push({ z, k, D: k, lam: null }); }
    const lay = roots.length ? Inverse.order(roots) : [], fr = lay[0];
    const zp = fr ? [((fr.z.re - pv.cx) * pv.s + g.w / 2) * dpr, (g.h / 2 - (fr.z.im - pv.cy) * pv.s) * dpr] : null;
    return { px, py, w: [+w.re.toFixed(4), +w.im.toFixed(4)], n: roots.length, z: fr ? [+fr.z.re.toFixed(4), +fr.z.im.toFixed(4)] : null, zp: zp && zp.map((q) => +q.toFixed(1)), F: pix(F.d, px * dpr, py * dpr), P: zp && zp[0] >= 0 && zp[1] >= 0 && zp[0] < P.W && zp[1] < P.H ? pix(P.d, zp[0], zp[1], P.W) : null };
  };
  const far = [[150, 150], [150, 470], [700, 150], [700, 470], [420, 120], [420, 520]].map(([a, b]) => at(a, b));
  const lens = [[540, 300], [560, 310], [600, 320]].map(([a, b]) => at(a, b));
  const box = []; for (let py = 250; py <= 370; py += 3) for (let px = 450; px <= 710; px += 3) { const q = at(px, py); box.push([px, py, q.F, q.P, q.n]); }
  return { glide: { b: g.b, u: g.u, path: g.path, view: v, w: g.w, h: g.h }, pv, far, lens, box };
})()`, 600000);
return { pass: true, fails: [], info };
