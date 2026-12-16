// Scratch (#3677): rvC's x1/4 slit frame: [Cayley, Gamma], one disc on z (c 0.3 + 0.2i, r 0.6), Inside regions, srcView
// (0, 0, 22.5), held at x 1.975; the paper pixels in the pane, and a PNG.
const info = {};
const { hold, grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const XS = JSON.parse(process.env.ZZ_XS || '[1.975]');
await view(1200, 800, false, false);
const ns = 'zz3677s' + Date.now();
const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, nextId: 50, focus: 0, homAll: true, srcView: { cx: 0, cy: 0, s: +(process.env.ZZ_S || 22.5) },
  shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.6, ci: 0, visible: true }],
  steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'gamma', params: {}, on: true }] };
await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
await adopted();
await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'in', surf: 'plane', go: 2, now: true }), 1`);
await settled({ max: 180000, until: '__cmwSteps().ready && __cmwSteps().ready.ready && __cmwSteps().invWarm' });
info.shapes = await ev('__cmwShapes().shapes.map((s) => [s.type, s.id])');
{ const url = await ev("document.getElementById('canvasL').toDataURL('image/png')");
  fs.writeFileSync(`${process.env.ZZ_PNGDIR}/slit_rest_${process.env.ZZ_TAG || 'run'}.png`, Buffer.from(url.split(',')[1], 'base64')); }
if (process.env.ZZ_REV) { await settled({ max: 300000, until: '__cmwGlideRev().key > 0 && !!__cmwGlideRev().cur' }); info.rev = await ev('(() => { const t = __cmwGlideRev(); return { key: t.key, cells: t.cur && t.cur.cells }; })()'); }
if (process.env.ZZ_SV) await ev(`__cmwSteps(${process.env.ZZ_SV}), 1`);
if (process.env.ZZ_PROBE) await ev(`window.__svCarryProbe = ${process.env.ZZ_PROBE}; 1`);
if (process.env.ZZ_LREF) {
  await ev(`__cmwHideStrokes(true), __cmwSteps({ bare: true }), __cmwSteps({ park: 0 }), 1`);
  await settled({ max: 180000, until: '__cmwSteps().x === 0 && !__cmwSteps().moving && __cmwSteps().invWarm' });
  await sleep(800);
  await ev(`window.__zzGrab = () => { const cv = document.querySelector('#canvasL'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); return { W: c.width, H: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; }; window.__zzP = __zzGrab(); 1`);
  const x = XS[0];
  await hold(x); await grab('F'); await sleep(400);
  info.lref = await ev(`(() => {
    const F = __zzGrab(), P = window.__zzP, g = __cmwSteps().glide, H = g.H, v = g.view, C = (a, b) => ({ re: a, im: b }), W = F.W, dpr = W / g.w;
    const kk = __cmwSvKey(g.b, g.u), prep = { win: kk.win, R: kk.R, rs: kk.rs, sing: kk.sing.map((p) => Object.assign(C(p[0], p[1]), p[2] == null ? {} : { w: p[2] })), per: kk.per && C(kk.per[0], kk.per[1]) };
    const key = (z) => Inverse.sheetKey(prep, z);
    const s2w = (x, y) => C(v.cx + (x / dpr - g.w / 2) / v.s, v.cy - (y / dpr - g.h / 2) / v.s);
    const cx = 0.3, cy = 0.2, r = 0.6, seeds = [];
    for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) seeds.push(C(cx - r + (i + 0.5) * 2 * r / 24, cy - r + (j + 0.5) * 2 * r / 24));
    const solve = (w, z) => { for (let it = 0; it < 50 && z; it++) { const f = H(z), h = 1e-7 * (1 + Math.hypot(z.re, z.im)), f2 = H(C(z.re + h, z.im)); const d = C((f2.re - f.re) / h, (f2.im - f.im) / h), dd = d.re * d.re + d.im * d.im, rr = C(f.re - w.re, f.im - w.im); if (!(dd > 0) || !isFinite(dd)) return null; let st = C((rr.re * d.re + rr.im * d.im) / dd, (rr.im * d.re - rr.re * d.im) / dd); const sl = Math.hypot(st.re, st.im), mx = 0.2; if (sl > mx) st = C(st.re * mx / sl, st.im * mx / sl); z = C(z.re - st.re, z.im - st.im); if (sl < 1e-13) break; } if (!z) return null; const f = H(z); return Math.hypot(f.re - w.re, f.im - w.im) <= 1e-9 * (1 + Math.hypot(w.re, w.im)) ? z : null; };
    const pix = (D, x, y) => { const i = 4 * (Math.round(y) * W + Math.round(x)); return [D[i], D[i + 1], D[i + 2]]; };
    const out = [];
    for (let py = 250; py <= 370; py += 4) for (let px = 460; px <= 700; px += 4) {
      const X = px * dpr, Y = py * dpr, w = s2w(X + 0.5, Y + 0.5), roots = [];
      for (const s0 of seeds) { const z = solve(w, s0); if (!z || Math.hypot(z.re - cx, z.im - cy) >= r) continue; if (roots.some((q) => Math.hypot(q.z.re - z.re, q.z.im - z.im) < 1e-6)) continue; const k = key(z); roots.push({ z, k, D: k, lam: null }); }
      const lay = roots.length ? Inverse.order(roots) : [];
      const fr = lay[0];
      const ref = fr ? pix(P.d, ((fr.z.re - v.cx) * v.s + g.w / 2) * dpr, (g.h / 2 - (fr.z.im - v.cy) * v.s) * dpr) : null;
      out.push([px, py, pix(F.d, X, Y), ref, roots.length, fr ? [+fr.z.re.toFixed(4), +fr.z.im.toFixed(4)] : null]);
    }
    return { path: g.path, u: g.u, out };
  })()`, 600000);
}
if (process.env.ZZ_GIREF) {
  const { GI_REF } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
  const loopA = 'for (let py = 4; py < Ht - 4; py += step) for (let px = 4; px < W - 4; px += step) {';
  if (!GI_REF.includes(loopA)) return { pass: false, fails: ['GI_REF loop not found'], info };
  const REF = GI_REF.replace(loopA, 'const BX = window.__giBox || [4, 4, W - 4, Ht - 4]; for (let py = BX[1]; py < BX[3]; py += step) for (let px = BX[0]; px < BX[2]; px += step) {');
  await ev(`window.__gi = {}; window.__giGrab = () => { const cv = document.querySelector('#canvasL'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); return { W: c.width, H: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
${REF}
1`);
  await ev(`__cmwSteps({ bare: true }), __cmwSteps({ T: +(process.env.ZZ_T || 0) }), __cmwSteps({ park: +(process.env.ZZ_PARK0 || 0) }), 1`);
  await settled({ max: 180000, until: '__cmwSteps().x === ' + (process.env.ZZ_PARK0 || 0) + ' && !__cmwSteps().moving && __cmwSteps().invWarm' });
  await sleep(800);
  await ev('window.__gi.p0 = __giGrab(), 1');
  const x = XS[0];
  await hold(x); await grab('F'); await sleep(400);
  await ev(`(() => { const F = __giGrab(), g0 = __cmwSteps().glide, C = (a, b) => ({ re: a, im: b }), kk = __cmwSvKey(g0.b, g0.u); const prep = { win: kk.win, R: kk.R, rs: kk.rs, sing: kk.sing.map((p) => Object.assign(C(p[0], p[1]), p[2] == null ? {} : { w: p[2] })), per: kk.per && C(kk.per[0], kk.per[1]) }; F.g = Object.assign({}, g0, { key: (z) => Inverse.sheetKey(prep, z) }); window.__gi.F = F; return 1; })()`);
  const url = await ev("document.getElementById('canvasL').toDataURL('image/png')");
  fs.writeFileSync(`${process.env.ZZ_PNGDIR}/giref_F_${process.env.ZZ_TAG || 'run'}.png`, Buffer.from(url.split(',')[1], 'base64'));
  info.giref = {};
  for (const [nm, box] of Object.entries(JSON.parse(process.env.ZZ_GIREF))) {
    info.giref[nm] = await ev(`window.__giSeeds = [16, 12], window.__giBox = ${JSON.stringify(box)}, __giRef(window.__gi.p0, window.__gi.F, 6, 2)`, 600000);
  }
}
for (const x of XS) {
  if (process.env.ZZ_PLACE) { const t0 = Date.now(); await ev(`__cmwSteps({ x: ${x} }), 1`); const h = await settled({ max: 600000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && __cmwSvFixed() && GLR.pendingLinks === 0` }); info['place' + x] = { ok: h.ok, ms: Date.now() - t0 }; await sleep(1500); await grab('F'); } else { await hold(x); await grab('F'); }
  const g = await ev('(() => { const g = __cmwSteps().glide; return g ? { u: +g.u.toFixed(4), path: g.path, reason: g.reason || null } : null; })()');
  const url = await ev("document.getElementById('canvasL').toDataURL('image/png')");
  fs.writeFileSync(`${process.env.ZZ_PNGDIR}/slit_${x}_${process.env.ZZ_TAG || 'run'}.png`, Buffer.from(url.split(',')[1], 'base64'));
  if (process.env.ZZ_SRC) {
    await ev('GLR._srcRead = { on: true, clear: true, miss: 0 }; 1');
    await hold(x + 1e-4); await ev('GLR._srcRead.miss = 0; 1'); await hold(x);
    info['src' + x] = await ev(`(() => { const s = GLR._srcRead; if (!s || !s.f) return null; const W = s.W, H = s.H, f = s.f, dpr = W / 848;
      const at = (cx, cy) => { const px = Math.round(cx * dpr), py = H - 1 - Math.round(cy * dpr), i = 4 * (py * W + px); return [cx, cy, +f[i].toFixed(4), +f[i + 1].toFixed(4), +f[i + 2].toFixed(5), f[i + 3]]; };
      const row = [], col = [];
      for (let cx = 460; cx <= 700; cx += 10) row.push(at(cx, 300));
      for (let cy = 250; cy <= 360; cy += 8) col.push(at(575, cy));
      return { miss: s.miss, W, H, draws: (s.draws || []).map((d) => [d.i, d.L, d.n, d.progs.join('+')]), row, col }; })()`);
    await ev('GLR._srcRead.on = false; 1');
  }
  info['x' + x] = { g, zz: await ev('window.__zzL2Stats ? __zzL2Stats() : null') };
}
return { pass: true, fails: [], info };
