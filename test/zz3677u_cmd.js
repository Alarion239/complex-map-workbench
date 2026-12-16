// Scratch (#3677, not committed): the reached state's coverage against a CPU truth. The default page (the strip |Im z| < pi/2;
// steps exp, Mobius) with a typed formula as step 1, Inside regions, dpr from the run; at each x of ZZ_XS the frame held,
// then on a grid of pixels the truth: every z with H(z) = w (Newton from a seed grid over the strip's part near the origin,
// and from w's neighbours' roots), covered when some root lies in the strip. Frame covered = the pixel is not paper.
// holes: truth covered, frame paper; shards: truth not covered, frame coloured; each away from the truth's own edge
// (a pixel whose 8 neighbours at the grid step disagree is not counted: the 1 px band)
const info = {};
const { hold, grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const SCENES = JSON.parse(process.env.ZZ_SCENES || '["tan(z)/z"]'), XS = JSON.parse(process.env.ZZ_XS || '[0.5,1.5,2.5]'), STEP = +(process.env.ZZ_STEP || 6);
await view(1200, 800, false, false);
for (const expr of SCENES) {
  const ns = 'zz3677u' + Date.now();
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await ev(`__cmwAddStep('custom', { expr: ${JSON.stringify(expr)} }, 0), 1`); await settled({ max: 60000 });
  await adopted();
  if (process.env.ZZ_SV) await ev(`(${process.env.ZZ_SV}), 1`);
  await ev(`__cmwSet('paths', false), __cmwHideStrokes(true), __cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true, bare: true }), __cmwSteps({ T: 0 }), 1`);
  await settled({ max: 240000, until: '__cmwSteps().ready && __cmwSteps().ready.ready' });
  for (const x of XS) {
    await hold(x); await grab('F'); await sleep(300);
    const url = await ev("document.getElementById('canvasL').toDataURL('image/png')");
    fs.writeFileSync(`${process.env.ZZ_PNGDIR}/u_${expr.replace(/[^a-z0-9]/gi, '_')}_${x}_${process.env.ZZ_TAG || 'run'}.png`, Buffer.from(url.split(',')[1], 'base64'));
    info[expr + '@' + x] = await ev(`(() => {
      const g = __cmwSteps().glide, H = g.H, v = g.view, C = (a, b) => ({ re: a, im: b });
      const cv = document.querySelector('#canvasL'), c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const cx = c2.getContext('2d'); cx.drawImage(cv, 0, 0);
      const W = c2.width, Ht = c2.height, D = cx.getImageData(0, 0, W, Ht).data, dpr = W / g.w;
      const sh = (__cmwShapes().shapes || [])[0], ph = __cmwLook(sh.id, 'L').plane, paper = [1, 3, 5].map((i) => parseInt(ph.slice(i, i + 2), 16));
      const isPaper = (X, Y) => { const i = 4 * (Y * W + X); return Math.max(Math.abs(D[i] - paper[0]), Math.abs(D[i + 1] - paper[1]), Math.abs(D[i + 2] - paper[2])) <= 6; };
      const s2w = (X, Y) => C(v.cx + (X / dpr - g.w / 2) / v.s, v.cy - (Y / dpr - g.h / 2) / v.s);
      const kw = __cmwSvKey(g.b, g.u).win, KW = window.__zzWin || kw;
      const inR = (z) => Math.abs(z.im) < Math.PI / 2 && z.re >= KW.x0 && z.re <= KW.x1 && z.im >= KW.y0 && z.im <= KW.y1;
      const seeds = []; for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) seeds.push(C(KW.x0 + (KW.x1 - KW.x0) * (i + 0.5) / 10, Math.max(KW.y0, -Math.PI / 2) + (Math.min(KW.y1, Math.PI / 2) - Math.max(KW.y0, -Math.PI / 2)) * (j + 0.5) / 5));
      const solve = (w, z) => { for (let it = 0; it < 60 && z; it++) { const f = H(z); if (!f || !isFinite(f.re) || !isFinite(f.im)) return null; const h = 1e-7 * (1 + Math.hypot(z.re, z.im)), f2 = H(C(z.re + h, z.im)); const d = C((f2.re - f.re) / h, (f2.im - f.im) / h), dd = d.re * d.re + d.im * d.im, r = C(f.re - w.re, f.im - w.im); if (!(dd > 0) || !isFinite(dd)) return null; let st = C((r.re * d.re + r.im * d.im) / dd, (r.im * d.re - r.re * d.im) / dd); const sl = Math.hypot(st.re, st.im); if (sl > 0.5) st = C(st.re * 0.5 / sl, st.im * 0.5 / sl); z = C(z.re - st.re, z.im - st.im); if (sl < 1e-12 * (1 + Math.hypot(z.re, z.im))) break; } if (!z) return null; const f = H(z); return f && Math.hypot(f.re - w.re, f.im - w.im) <= 1e-8 * (1 + Math.hypot(w.re, w.im)) ? z : null; };
      const NX = Math.floor((W - 8) / ${STEP}), NY = Math.floor((Ht - 8) / ${STEP}), T = new Int8Array(NX * NY), Fm = new Int8Array(NX * NY);
      let prev = [];
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        const X = 4 + i * ${STEP}, Y = 4 + j * ${STEP}, w = s2w(X + 0.5, Y + 0.5);
        let cov = 0; const found = [];
        for (const s0 of prev.concat(seeds)) { const z = solve(w, s0); if (!z) continue; found.push(z); if (inR(z)) { cov = 1; break; } }
        prev = found.slice(0, 4);
        T[j * NX + i] = cov; Fm[j * NX + i] = isPaper(X, Y) ? 0 : 1;
      }
      let n = 0, holes = 0, shards = 0, edge = 0, cov = 0, nR = 0, holesR = 0, shardsR = 0;
      for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) {
        const t = T[j * NX + i]; let mixed = false;
        for (let dj = -1; dj <= 1 && !mixed; dj++) for (let di = -1; di <= 1; di++) if (T[(j + dj) * NX + i + di] !== t) { mixed = true; break; }
        if (mixed) { edge++; continue; }
        n++; cov += t; const f = Fm[j * NX + i];
        if (t && !f) holes++; else if (!t && f) shards++;
        if (i > NX / 2) { nR++; if (t && !f) holesR++; else if (!t && f) shardsR++; }
      }
      return { win: [KW.x0, KW.y0, KW.x1, KW.y1].map((q) => +q.toFixed(3)), path: g.path, u: g.u, reason: g.reason || null, n, cov, edge, holes, shards, holesPct: +(100 * holes / n).toFixed(2), right: [nR, holesR, shardsR], shardsPct: +(100 * shards / n).toFixed(2) };
    })()`, 900000);
  }
}
return { pass: true, fails: [], info };
