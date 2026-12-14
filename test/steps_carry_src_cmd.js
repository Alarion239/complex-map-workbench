// The carried draws' source readback (GLR._src, 05-frames-2d-draws.js) on #3423's scene (Γ(z)^6 coloured from w₁, srcView
// cx -1 s 22.5, 1200 x 800): |H_u(sa) - w| per covered pixel, then the front sheet against a forward splat's smallest key
const fails = [], info = {};
const SP = '/tmp/claude-0/s/541614824307/scratchpad/';
await view(1200, 800, false, false);
const U = +(process.env.ZU || 0.15), T = +(process.env.ZT || 1), TAG = process.env.ZTAG || 'c';
const V0 = { cx: -1, cy: 0, s: 22.5 };
await loadView('steps', 'z3423c' + Date.now(), { v3: true, v4: true, v5: true, v6: true, shapes: [], nextId: 50, focus: 0, srcView: V0,
  steps: [{ type: 'custom', params: { expr: process.env.ZE || '\\Gamma(z)^{6}' }, on: true }], sv: { at: 0, T } });
await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${x}) < 1e-9; })()` });
  await settled({ max: 120000, until: '__cmwSteps().ready.ready && __cmwSvFixed()' });
  await ev('await new Promise((r) => setTimeout(r, 1500)), 1');
};
await hold(U);
await ev(`window.__F0 = (() => { const cv = document.querySelector('#canvasL'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); return c; })(); 1`);
let tries = 0, st = null;
for (; tries < 8; tries++) {
  await ev('GLR._src = { on: true, clear: true, miss: 0 }; 1');
  await hold(U + 1e-4); await ev('GLR._src.clear = true; GLR._src.miss = 0; 1'); await hold(U);
  st = await ev('(() => { const s = GLR._src; return { miss: s.miss, W: s.W, H: s.H, status: s.status, draws: (s.draws || []).map((d) => ({ i: d.i, L: d.L, behind: d.behind, n: d.n, key: d.key, progs: d.progs })), has: !!s.f }; })()');
  if (st.has && !st.miss && st.draws.length) break;
}
info.tries = tries; info.st = st;
info.g = await ev('(() => { const g = __cmwSteps().glide; return { u: g.u, path: g.path, fixed: __cmwSvFixed(), view: g.view, w: g.w, h: g.h }; })()');
info.val = await ev(`(() => {
  const s = GLR._src, g = __cmwSteps().glide, Hf = g.H, v = g.view, W = s.W, H = s.H, dpr = W / g.w, f = s.f;
  const by = {}, e = [], rot = [], ex = [];
  let cov = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const j = 4 * (y * W + x); if (!(f[j + 3] >= 1)) continue;
    cov++;
    const di = Math.round(f[j + 3]), sa = { re: f[j], im: f[j + 1] }, py = H - 1 - y;
    const w = { re: v.cx + ((x + 0.5) / dpr - g.w / 2) / v.s, im: v.cy - ((py + 0.5) / dpr - g.h / 2) / v.s }, h = Hf(sa);
    const d = h && Number.isFinite(h.re) ? Math.hypot(h.re - w.re, h.im - w.im) * v.s * dpr : 1e9;
    const b = by[di] || (by[di] = { n: 0, ok: 0, e: [] }); b.n++; if (d <= 0.5) b.ok++; if (b.e.length < 400000) b.e.push(d);
    e.push(d);
    if (d > 0.5 && h && Number.isFinite(h.re)) { const r = (Math.atan2(h.im, h.re) - Math.atan2(w.im, w.re)) * 180 / Math.PI, rr = ((r + 540) % 360) - 180, mr = Math.hypot(h.re, h.im) / Math.hypot(w.re, w.im); rot.push([rr, mr]); if (ex.length < 16 && (x * 7 + py * 13) % 97 === 0) ex.push({ x, py, sa: [+sa.re.toFixed(5), +sa.im.toFixed(5)], h: [+h.re.toFixed(3), +h.im.toFixed(3)], w: [+w.re.toFixed(3), +w.im.toFixed(3)], d: +d.toFixed(1), di }); }
  }
  const q = (a, p) => { if (!a.length) return null; a.sort((x, y) => x - y); return +a[Math.floor(p * (a.length - 1))].toFixed(3); };
  const out = { W, H, cov, ok: e.filter((d) => d <= 0.5).length, p50: q(e, 0.5), p90: q(e, 0.9), p99: q(e, 0.99), by: {} };
  out.share = +(out.ok / Math.max(1, cov)).toFixed(5);
  for (const k in by) out.by[k] = { n: by[k].n, share: +(by[k].ok / by[k].n).toFixed(5), p50: q(by[k].e, 0.5), p99: q(by[k].e, 0.99) };
  // the failures' rotation of arg H(sa) against arg w (deg) and modulus ratio: a histogram in 5 deg bins
  const rh = {}; for (const [r, m] of rot) { const b = Math.round(r / 5) * 5; rh[b] = (rh[b] || 0) + 1; }
  out.rotHist = rh; out.modRatio = { p10: q(rot.map((r) => r[1]), 0.1), p50: q(rot.map((r) => r[1]), 0.5), p90: q(rot.map((r) => r[1]), 0.9) };
  out.ex = ex;
  // a map of the failures (> 0.5 px) per 50 px block
  return out;
})()`, 600000);
// the grade: per covered pixel, the frame's source sa against the smallest key among its preimages (a forward splat over
// an x8 source window at the pane's resolution, each pixel's min-key sample refined by Newton to the pixel centre, and sa
// itself); wrong: key(sa) more than one step past that minimum; within one step: ambiguous (info)
const NT = 8;
await ev(`(() => { const s = GLR._src, N = s.W * s.H; window.__KP = (s.draws.find((d) => d.keyP) || {}).keyP; window.__K = (z) => Inverse.sheetKey(window.__KP, z); window.__S = { k0: new Float64Array(N).fill(Infinity), zr: new Float64Array(N), zi: new Float64Array(N) }; window.__F = new Float32Array(s.f); return 1; })()`);
info.keyP = await ev('(() => { const k = window.__KP; return k ? { win: k.win, R: k.R, rs: k.rs, sing: (k.sing || []).map((p) => [p.re, p.im, p.w]), per: k.per } : null; })()');
for (let j = 0; j < NT; j++) {
  info['row' + j] = await ev(`(() => {
    const g = __cmwSteps().glide, Hf = g.H, v = g.view, S = __S, W = ${info.st.W}, Ht = ${info.st.H}, K = __K, MW = W * ${NT}, MH = Ht * ${NT};
    const t0 = performance.now();
    for (let y = ${j} * Ht; y < (${j} + 1) * Ht; y++) for (let x = 0; x < MW; x++) {
      const z = { re: v.cx + (x + 0.5 + ${+(process.env.ZOFF || 0)} - MW / 2) / v.s, im: v.cy - (y + 0.5 + ${+(process.env.ZOFF || 0)} - MH / 2) / v.s };
      const w = Hf(z); if (!w || !Number.isFinite(w.re) || !Number.isFinite(w.im)) continue;
      const fx = Math.floor((w.re - v.cx) * v.s + W / 2), fy = Math.floor(Ht / 2 - (w.im - v.cy) * v.s);
      if (fx < 0 || fy < 0 || fx >= W || fy >= Ht) continue;
      const k = fy * W + fx, kz = K(z);
      if (kz < S.k0[k]) { S.k0[k] = kz; S.zr[k] = z.re; S.zi[k] = z.im; }
    }
    return Math.round(performance.now() - t0);
  })()`, 900000);
}
info.grade = await ev(`(() => {
  const g = __cmwSteps().glide, Hf = g.H, v = g.view, S = __S, W = ${info.st.W}, Ht = ${info.st.H}, K = __K, f = __F, ORD = Math.pow(2, -17), step = (D) => Math.round(Math.log(1 + D) / ORD);
  const newton = (z, w) => { for (let it = 0; it < 10; it++) { const q = Hf(z); if (!q || !Number.isFinite(q.re)) return null; const er = q.re - w.re, ei = q.im - w.im; if (Math.hypot(er, ei) * v.s < 0.01) return z; const h = 1e-7 * (1 + Math.hypot(z.re, z.im)), q2 = Hf({ re: z.re + h, im: z.im }); if (!q2) return null; const dr = (q2.re - q.re) / h, di = (q2.im - q.im) / h, dd = dr * dr + di * di; if (!(dd > 0)) return null; z = { re: z.re - (er * dr + ei * di) / dd, im: z.im - (ei * dr - er * di) / dd }; } return null; };
  const r = { same: 0, sameOver: 0, cov: 0, ok: 0, amb: 0, wrong: 0, noref: 0, byDraw: {}, wrongByDraw: {}, split: {}, wrongInWin: 0, cropInWin: 0, ex: [] };
  const cls = new Int8Array(W * Ht), dk = new Float32Array(W * Ht);   // 1 ok, 2 wrong, 3 ambiguous, 4 no reference
  for (let y = 0; y < Ht; y++) for (let x = 0; x < W; x++) {
    const j = 4 * ((Ht - 1 - y) * W + x); if (!(f[j + 3] >= 1)) continue;
    const k = y * W + x, di = Math.round(f[j + 3]); r.cov++; r.byDraw[di] = (r.byDraw[di] || 0) + 1;
    const sa = { re: f[j], im: f[j + 1] }, w = { re: v.cx + (x + 0.5 - W / 2) / v.s, im: v.cy - (y + 0.5 - Ht / 2) / v.s }, ks = K(sa);
    let km = ks, zm = sa;
    if (S.k0[k] < Infinity) { const z = newton({ re: S.zr[k], im: S.zi[k] }, w); if (z && K(z) < km) { km = K(z); zm = z; } }
    else r.noref++;
    const d = step(ks) - step(km), far = Math.hypot(sa.re - zm.re, sa.im - zm.im) * v.s > 2; dk[k] = d;
    if (!far) { r.same++; if (d > 1) r.sameOver++; }
    if (d <= 0 || !far) { r.ok++; cls[k] = 1; } else if (d <= 1) { r.amb++; cls[k] = 3; } else { r.wrong++; cls[k] = 2; r.wrongByDraw[di] = (r.wrongByDraw[di] || 0) + 1; const kw = __KP.win, inW = zm.re >= kw.x0 && zm.re <= kw.x1 && zm.im >= kw.y0 && zm.im <= kw.y1, saW = sa.re >= kw.x0 && sa.re <= kw.x1 && sa.im >= kw.y0 && sa.im <= kw.y1; const t = (inW ? 'front in win' : 'front out') + ' / ' + (saW ? 'shown in win' : 'shown out'); r.split[t] = (r.split[t] || 0) + 1; if (inW) { cls[k] = 5; r.wrongInWin++; if (y >= 180 && y < 340 && x >= 170 && x < 330) r.cropInWin++; } if (r.ex.length < 12 && (x * 31 + y * 17) % 53 === 0) r.ex.push({ x, y, di, sa: [+sa.re.toFixed(3), +sa.im.toFixed(3)], zm: [+zm.re.toFixed(3), +zm.im.toFixed(3)], ds: step(ks) - step(km) }); }
  }
  window.__cls = cls;
  r.crop = {}; for (let y = 180; y < 340; y++) for (let x = 170; x < 330; x++) { const c = cls[y * W + x]; r.crop[c] = (r.crop[c] || 0) + 1; }
  r.cropRef = 0; for (let y = 180; y < 340; y++) for (let x = 170; x < 330; x++) if (S.k0[y * W + x] < Infinity) r.cropRef++;
  r.wrongPx = []; for (let k = 0; k < W * Ht; k++) if (cls[k] === 5 || cls[k] === 2) r.wrongPx.push([k % W, Math.floor(k / W)]);
  const h = {}; for (let k = 0; k < W * Ht; k++) if (cls[k] === 2) { const b = Math.floor((k % W) / 50) + ',' + Math.floor(k / W / 50); h[b] = (h[b] || 0) + 1; }
  r.wrongHist = h;
  return r;
})()`, 900000);
const OV = await ev(`(() => {
  const W = ${info.st.W}, H = ${info.st.H}, cv = document.querySelector('#canvasL'), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(window.__F0, 0, 0, W, H);
  const im = g.getImageData(0, 0, W, H);
  for (let k = 0; k < W * H; k++) { const j = 4 * k; if (__cls[k] === 5) im.data.set([255, 0, 0, 255], j); else if (__cls[k] === 2) im.data.set([255, 200, 0, 255], j); else if (__cls[k] === 3) im.data.set([0, 90, 255, 255], j); else for (let ch = 0; ch < 3; ch++) im.data[j + ch] = 0.5 * im.data[j + ch] + 64; }
  g.putImageData(im, 0, 0);
  const z = document.createElement('canvas'); z.width = z.height = 640; const zg = z.getContext('2d'); zg.imageSmoothingEnabled = false; zg.drawImage(c, 170, 180, 160, 160, 0, 0, 640, 640);
  const zf = document.createElement('canvas'); zf.width = zf.height = 640; const zfg = zf.getContext('2d'); zfg.imageSmoothingEnabled = false; zfg.drawImage(window.__F0, 170, 180, 160, 160, 0, 0, 640, 640);
  return JSON.stringify({ ov: c.toDataURL('image/png'), crop: z.toDataURL('image/png'), cropF: zf.toDataURL('image/png') });
})()`, 120000);
if (typeof OV === 'string') { const o = JSON.parse(OV); for (const k of ['ov', 'crop', 'cropF']) fs.writeFileSync(`${SP}z3423c_${TAG}_${k}.png`, Buffer.from(o[k].split(',')[1], 'base64')); }
await ev('GLR._src.on = false; 1');
fs.writeFileSync(`${SP}z3423c_${TAG}_info.json`, JSON.stringify(info));
return { pass: true, fails, info };
