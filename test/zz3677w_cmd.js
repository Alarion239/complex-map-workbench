// Scratch (#3677 round, not committed): a frame against the colour truth of the region's part inside the source window
// W (clipWin). Scene (ZZ_SCENE): 'strip' = the default page with ZZ_EXPR as step 1 (R: |Im z| < pi/2), or 'disc' = [Cayley,
// Gamma] with the disc 0.3+0.2i r 0.6 (R: the disc; the bounded control). Inside regions, bare, strokes hidden, paths off.
// P: plane 0 at rest; F: step 2's glide held at x (ZZ_XS). At sample px w (every ZZ_STEP css px): every z in R n W with
// H(z) = w (Newton from a seed grid over R n W and the previous samples' roots), the front one by the glide's sheet key;
// T covered when there is one. Rows: holes (T covered, F paper), shards (T not covered, F coloured), colour (the largest
// channel difference of F against P at the front root), each away from T's edge (a sample whose 1 px neighbours' T differ
// is the band). Check: on a 10 % subsample the roots again from a seed grid twice as dense; a sample whose root set
// differs leaves the rows (info). Flip: F at x against F at x + 0.01, the share past 32 levels (held_frames' compare).
const info = {};
const { hold, grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const SCENE = process.env.ZZ_SCENE || 'strip', EXPR = process.env.ZZ_EXPR || 'tan(z)/z', XS = JSON.parse(process.env.ZZ_XS || '[1.5,2.5]');
const STEP = +(process.env.ZZ_STEP || 4), DPR = +(process.env.ZZ_DPR || 1), FLIP = process.env.ZZ_FLIP === '1', TAG = process.env.ZZ_TAG || 'run';
await view(1200, 800, false, false);
await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: DPR, mobile: false });
const ns = 'zz3677w' + Date.now();
if (SCENE === 'disc') {
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, nextId: 50, focus: 0, homAll: true, srcView: { cx: 0, cy: 0, s: 90 },
    shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.6, ci: 0, visible: true }],
    steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'gamma', params: {}, on: true }] };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
}
await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
if (SCENE === 'strip') { await ev(`__cmwAddStep('custom', { expr: ${JSON.stringify(EXPR)} }, 0), 1`); await settled({ max: 60000 }); }
await adopted();
if (process.env.ZZ_SV) await ev(`(${process.env.ZZ_SV}), 1`);
await ev(`__cmwSet('paths', false), __cmwHideStrokes(true), __cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true, bare: true }), __cmwSteps({ T: 0 }), 1`);
await settled({ max: 240000, until: '__cmwSteps().ready && __cmwSteps().ready.ready' });
await ev(`window.__zzGrab = () => { const cv = document.querySelector('#canvasL'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); return { W: c.width, H: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; }; 1`);
await sleep(1500);
await ev('window.__zzP = __zzGrab(), window.__zzPv = Object.assign({}, __cmwSteps().win), 1');
info.Pv = await ev('window.__zzPv');
info.W = await ev('__cmwClipWin().win'); info.clip = await ev('__cmwClipWin()');
const png = async (name) => { const url = await ev("document.getElementById('canvasL').toDataURL('image/png')"); fs.writeFileSync(`${process.env.ZZ_PNGDIR}/${name}.png`, Buffer.from(url.split(',')[1], 'base64')); };
await png(`w_${SCENE}_${EXPR.replace(/[^a-z0-9]/gi, '_')}_P_d${DPR}_${TAG}`);
for (const x of XS) {
  const key = `${SCENE === 'disc' ? 'disc' : EXPR} x ${x} dpr ${DPR}`, row = {};
  if (FLIP) { await hold(+(x + 0.01).toFixed(4)); await grab('B'); }
  const t0 = Date.now(); await hold(x); row.holdMs = Date.now() - t0; await grab('F'); await sleep(400);
  await png(`w_${SCENE}_${EXPR.replace(/[^a-z0-9]/gi, '_')}_x${x}_d${DPR}_${TAG}`);
  if (FLIP) row.flip = await compare('F', 'B');
  row.res = await ev(`(() => {
    const F = __zzGrab(), P = window.__zzP, g = __cmwSteps().glide, H = g.H, v = g.view, C = (a, b) => ({ re: a, im: b }), Wd = F.W, Hd = F.H, dpr = Wd / g.w;
    const kk = __cmwSvKey(g.b, g.u), prep = { win: kk.win, R: kk.R, rs: kk.rs, sing: kk.sing.map((p) => Object.assign(C(p[0], p[1]), p[2] == null ? {} : { w: p[2] })), per: kk.per && C(kk.per[0], kk.per[1]) };
    const key = (z) => Inverse.sheetKey(prep, z);
    const pv = window.__zzPv ? { cx: window.__zzPv[0], cy: window.__zzPv[1], s: window.__zzPv[2] } : v;
    const Wn = ${JSON.stringify(info.W)} || { x0: -4, x1: 4, y0: -4, y1: 4 };
    const disc = ${SCENE === 'disc'}, inR = disc ? (z) => Math.hypot(z.re - 0.3, z.im - 0.2) < 0.6 : (z) => Math.abs(z.im) < Math.PI / 2;
    const inW = (z) => z.re >= Wn.x0 && z.re <= Wn.x1 && z.im >= Wn.y0 && z.im <= Wn.y1, inRW = (z) => inR(z) && inW(z);
    const bx = disc ? { x0: -0.3, x1: 0.9, y0: -0.4, y1: 0.8 } : { x0: Wn.x0, x1: Wn.x1, y0: Math.max(Wn.y0, -Math.PI / 2), y1: Math.min(Wn.y1, Math.PI / 2) };
    const grid = (n, m) => { const s = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) s.push(C(bx.x0 + (bx.x1 - bx.x0) * (i + 0.5) / n, bx.y0 + (bx.y1 - bx.y0) * (j + 0.5) / m)); return s; };
    const S1 = grid(16, 8), S2 = grid(32, 16);
    const solve = (w, z) => {
      for (let it = 0; it < 50 && z; it++) {
        const f = H(z); if (!f || !isFinite(f.re) || !isFinite(f.im)) return null;
        const h = 1e-7 * (1 + Math.hypot(z.re, z.im)), f2 = H(C(z.re + h, z.im)); if (!f2) return null;
        const d = C((f2.re - f.re) / h, (f2.im - f.im) / h), dd = d.re * d.re + d.im * d.im, r = C(f.re - w.re, f.im - w.im);
        if (!(dd > 0)) return null;
        const st = C((r.re * d.re + r.im * d.im) / dd, (r.im * d.re - r.re * d.im) / dd), sm = Math.hypot(st.re, st.im);
        z = C(z.re - st.re, z.im - st.im);
        if (sm < 1e-12 * (1 + Math.hypot(z.re, z.im))) { const f3 = H(z); return f3 && Math.hypot(f3.re - w.re, f3.im - w.im) < 1e-8 * (1 + Math.hypot(w.re, w.im)) ? z : null; }
        if (Math.hypot(z.re, z.im) > 1e6) return null;
      }
      return null;
    };
    const s2w = (X, Y) => C(v.cx + (X / dpr - g.w / 2) / v.s, v.cy - (Y / dpr - g.h / 2) / v.s);
    const rootsAt = (w, seeds, near) => {
      const out = [];
      for (const s0 of near.concat(seeds)) { const z = solve(w, s0); if (!z || !inRW(z)) continue; if (out.some((q) => Math.hypot(q.re - z.re, q.im - z.im) < 1e-6 * (1 + Math.hypot(z.re, z.im)))) continue; out.push(z); }
      return out;
    };
    const sh = (__cmwShapes().shapes || [])[0], ph = __cmwLook(sh.id, 'L').plane, paper = [1, 3, 5].map((i) => parseInt(ph.slice(i, i + 2), 16));
    const pixF = (X, Y) => { const i = 4 * (Y * Wd + X); return [F.d[i], F.d[i + 1], F.d[i + 2]]; };
    const isPaper = (c) => Math.max(Math.abs(c[0] - paper[0]), Math.abs(c[1] - paper[1]), Math.abs(c[2] - paper[2])) <= 6;
    // (P's pixels within 1 px of the root's place: the colour compared is the nearest of them, a 1 px tolerance of place)
    const pixP = (z) => { const X0 = Math.round(((z.re - pv.cx) * pv.s + g.w / 2) * dpr), Y0 = Math.round((g.h / 2 - (z.im - pv.cy) * pv.s) * dpr), o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = X0 + dx, Y = Y0 + dy; if (X < 0 || Y < 0 || X >= P.W || Y >= P.H) continue; const i = 4 * (Y * P.W + X); o.push([P.d[i], P.d[i + 1], P.d[i + 2]]); } return o.length ? o : null; };
    const ST = Math.round(${STEP} * dpr), NX = Math.floor((Wd - 4) / ST), NY = Math.floor((Hd - 4) / ST);
    const POLES = ${process.env.ZZ_POLES || '[]'};
    const out = { hd: [], hz: [], cd: [], samples: 0, band: 0, chk: 0, chkDiff: 0, cov: 0, holes: 0, shards: 0, col: 0, colD: [], exH: [], exS: [], exC: [], exK: [] };
    let prev = [];
    const RS = new Array(NX * NY), OK = new Uint8Array(NX * NY).fill(1);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const X = 2 + i * ST, Y = 2 + j * ST, w = s2w(X + 0.5, Y + 0.5);
      const rs = rootsAt(w, S1, prev); if (rs.length) prev = rs.slice(0, 4);
      RS[j * NX + i] = rs; out.samples++;
      if ((i * 7 + j * 13) % 10 === 0) {
        out.chk++;
        const r2 = rootsAt(w, S2, rs);
        const same = r2.length === rs.length && r2.every((a) => rs.some((b) => Math.hypot(a.re - b.re, a.im - b.im) < 1e-5 * (1 + Math.hypot(a.re, a.im))));
        if (!same) { out.chkDiff++; OK[j * NX + i] = 0; if (out.exK.length < 8) out.exK.push([X, Y, rs.length, r2.length]); }
      }
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      if (!OK[j * NX + i]) continue;
      const X = 2 + i * ST, Y = 2 + j * ST, rs = RS[j * NX + i], cov = rs.length > 0;
      // (the band: where a grid neighbour's T differs, the 1 px neighbours' T is solved; one that differs puts the sample in it)
      let near = false;
      for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < NX && jj < NY && (RS[jj * NX + ii].length > 0) !== cov) near = true; }
      if (near) {
        let edge = false;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) { if ((rootsAt(s2w(X + dx + 0.5, Y + dy + 0.5), S1, rs).length > 0) !== cov) { edge = true; break; } }
        if (edge) { out.band++; continue; }
      }
      const c = pixF(X, Y), pap = isPaper(c);
      if (cov) {
        out.cov++;
        if (pap) {
          out.holes++; if (out.exH.length < 8) out.exH.push([X, Y]);
          // (where the hole's preimages lie: every root's distance to the nearest pole of ZZ_POLES, and the roots, for the crops)
          const dp = Math.min(...rs.map((z) => Math.min(...POLES.map((q) => Math.hypot(z.re - q[0], z.im - q[1])))));
          out.hd.push(dp); if (out.hz.length < 40000) out.hz.push([X, Y, ...rs.slice(0, 3).flatMap((z) => [+z.re.toFixed(4), +z.im.toFixed(4)])]);
          continue;
        }
        if (POLES.length) out.cd.push(Math.min(...rs.map((z) => Math.min(...POLES.map((q) => Math.hypot(z.re - q[0], z.im - q[1]))))));
        const lay = Inverse.order(rs.map((z) => { const k = key(z); return { z, k, D: k, lam: null }; })), pc = pixP(lay[0].z);
        if (!pc) continue;
        const d = Math.min(...pc.map((q) => Math.max(Math.abs(c[0] - q[0]), Math.abs(c[1] - q[1]), Math.abs(c[2] - q[2]))));
        if (d > 32 && out.exC.length < 8) out.exC.push([X, Y, d]);
        out.col++; out.colD.push(d);
      } else if (!pap) { out.shards++; if (out.exS.length < 8) out.exS.push([X, Y]); }
    }
    const D = out.colD.sort((a, b) => a - b), q = (p) => D.length ? D[Math.min(D.length - 1, Math.floor(p * D.length))] : null;
    out.p50 = q(0.5); out.p99 = q(0.99); out.max = D.length ? D[D.length - 1] : null;
    out.hist = [2, 4, 8, 16, 32, 64].map((t) => [t, D.filter((d) => d > t).length]);
    const fh = new Array(256).fill(0); for (const d of D) fh[Math.min(255, d)]++; out.fh = fh.join(',');
    delete out.colD;
    const bins = [0.05, 0.1, 0.25, 0.5, 1, 2, 1e9], hb = (A) => bins.map((t, i) => A.filter((d) => d < t && (i === 0 || d >= bins[i - 1])).length);
    out.holeDist = hb(out.hd); out.drawnDist = hb(out.cd); out.bins = bins; delete out.hd; delete out.cd;
    return { glide: { b: g.b, u: g.u, path: g.path, why: g.why || null }, ...out };
  })()`, 1800000);
  info[key] = row;
}
return { pass: true, fails: [], info };
