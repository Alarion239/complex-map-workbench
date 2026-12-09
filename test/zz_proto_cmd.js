// PROTOTYPE #3386 stills and timings (scratch, not for commit)
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const BASE = `http://localhost:${PORT}`;
const info = {}, shots = {};
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
await view(1440, 900, false, false);
const ex = exampleNames().indexOf('Zeros of the zeta function');
const MODES = [{ name: 'today', k: null }, { name: 'window', k: 0 }, { name: 'pm1', k: 1 }];
const goX = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  await settled({ max: 300000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
};
// the left pane with, for a scoped mode, the scope's top and bottom edge (Im z = y0 - k h, y1 + k h over the strip)
// pushed through window.__pH, dashed, on an overlay
const grab = async (name, k) => {
  const r = await ev(`(() => {
    const c = document.getElementById('canvasL'), b = c.getBoundingClientRect(), g = __cmwSteps().glide, v = __cmwLandViews().src;
    const K = ${JSON.stringify(k)}, H = window.__pH;
    let o = null;
    if (K != null && H) {
      o = document.createElement('canvas'); o.width = c.width; o.height = c.height;
      Object.assign(o.style, { position: 'fixed', left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(o);
      const x = o.getContext('2d'), dpr = c.width / g.w, h = g.h / v.s, y0 = v.cy - h / 2 - K * h, y1 = v.cy + h / 2 + K * h;
      x.setLineDash([9, 6]); x.lineWidth = 3 * dpr; x.strokeStyle = '#111';
      for (const Y of [y0, y1]) {
        x.beginPath(); let pen = false;
        for (let i = 1; i < 4000; i++) {
          const w = H({ re: i / 4000, im: Y });
          if (!w || !isFinite(w.re) || !isFinite(w.im)) { pen = false; continue; }
          const X = ((w.re - v.cx) * v.s + g.w / 2) * dpr, YY = (g.h / 2 - (w.im - v.cy) * v.s) * dpr;
          if (Math.abs(X) > 1e5 || Math.abs(YY) > 1e5) { pen = false; continue; }
          if (pen) x.lineTo(X, YY); else x.moveTo(X, YY); pen = true;
        }
        x.stroke();
      }
      window.__pO = o;
    }
    return { x: b.left, y: b.top, width: b.width, height: b.height, view: v, src: __cmwLandViews().src };
  })()`);
  await sleep(150);
  const s = await send('Page.captureScreenshot', { format: 'png', clip: { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 } });
  await ev('(() => { if (window.__pO) { window.__pO.remove(); window.__pO = null; } return 1; })()');
  fs.writeFileSync(`${DIR}/../proto_${name}.png`, Buffer.from(s.data, 'base64'));
  return { view: r.view, src: r.src };
};
for (const m of MODES) {
  const inj = m.k == null ? null : await send('Page.addScriptToEvaluateOnNewDocument', { source: `globalThis.__protoScope3386 = { k: ${m.k} };` });
  try {
    await go(`${BASE}/test.html?ns=proto${m.name}${Date.now()}&lang=en&view=steps`);
    await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR && !!document.querySelector("#svStrip")' });
    info[m.name] = { scope: await ev('JSON.stringify(globalThis.__protoScope3386 || null)') };
    await ev(`__cmwExample(${ex}), 1`);
    await adopted();
    await ev(`__cmwSteps({ scope: 'in', T: 0 }), 1`);
    await settled({ max: 180000, until: `__cmwSteps().ready.ready && GLR.pendingLinks === 0 && __cmwSteps().scope === 'in'` });
    info[m.name].path = await ev('(() => { const g = __cmwSteps().glide; return g && { path: g.path, ops: g.ops }; })()');
    // stills
    for (const u of [0.25, 0.5, 0.75]) {
      await goX(u);
      await ev('(window.__pH = __cmwSteps().glide.H, 1)');
      info[m.name]['u' + u] = await grab(`${m.name}_u${u}`, m.k);
      await ev(`__cmwSteps({ bare: true }), 1`); await settled({ max: 300000, until: `${DRAWN}` }); await sleep(300); await settled({ max: 300000, until: `${DRAWN}` });
      for (const K of [0, 1]) info[m.name]['cover' + K + '_' + u] = await ev(`(() => {
        const g = __cmwSteps().glide, v = g.view, c = document.getElementById('canvasL'), W = c.width, Ht = c.height, dpr = W / g.w, N = 8;
        const k = document.createElement('canvas'); k.width = W; k.height = Ht; const kx = k.getContext('2d'); kx.drawImage(c, 0, 0);
        const F = kx.getImageData(0, 0, W, Ht).data, sh = __cmwShapes().shapes[0], ph = __cmwLook(sh.id, 'L').plane, paper = [1, 3, 5].map((i) => parseInt(ph.slice(i, i + 2), 16));
        const L = Region.levelOf(sh), h = g.h / v.s, y0 = v.cy - h / 2 - ${K} * h, y1 = v.cy + h / 2 + ${K} * h;
        const px = (re) => ((re - v.cx) * v.s + g.w / 2) * dpr, py = (im) => (g.h / 2 - (im - v.cy) * v.s) * dpr;
        const zAt = (X, Y) => ({ re: v.cx + (X / dpr - g.w / 2) / v.s, im: v.cy - (Y / dpr - g.h / 2) / v.s });
        const hit = new Uint8Array(W * Ht);
        for (let Y = Math.floor(py(y1)); Y < Math.ceil(py(y0)); Y++) for (let X = 0; X < W; X++) {
          if (!(L(zAt(X + 0.5, Y + 0.5)) > 0 || L(zAt(X, Y)) > 0 || L(zAt(X + 1, Y + 1)) > 0)) continue;
          for (let j = 0; j < N * N; j++) {
            const z = zAt(X + ((j % N) + 0.5) / N, Y + (Math.floor(j / N) + 0.5) / N);
            if (!(L(z) > 0) || z.im < y0 || z.im > y1) continue;
            const w = g.H(z); if (!w) continue;
            const x = Math.floor(px(w.re)), y = Math.floor(py(w.im));
            if (x >= 0 && y >= 0 && x < W && y < Ht) hit[y * W + x] = 1;
          }
        }
        const D = new Int32Array(W * Ht); for (let i = 0; i < W * Ht; i++) D[i] = hit[i] ? 1 << 20 : 0;
        for (let y = 0; y < Ht; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!D[i]) continue; let m = x === 0 || y === 0 ? 1 : D[i]; if (x > 0) m = Math.min(m, D[i - 1] + 1); if (y > 0) { m = Math.min(m, D[i - W] + 1); if (x > 0) m = Math.min(m, D[i - W - 1] + 1); if (x < W - 1) m = Math.min(m, D[i - W + 1] + 1); } D[i] = m; }
        for (let y = Ht - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!D[i]) continue; let m = x === W - 1 || y === Ht - 1 ? 1 : D[i]; if (x < W - 1) m = Math.min(m, D[i + 1] + 1); if (y < Ht - 1) { m = Math.min(m, D[i + W] + 1); if (x < W - 1) m = Math.min(m, D[i + W + 1] + 1); if (x > 0) m = Math.min(m, D[i + W - 1] + 1); } D[i] = m; }
        let cov = 0, bare = 0;
        for (let i = 0; i < W * Ht; i++) { if (D[i] <= 3) continue; cov++; if (Math.max(Math.abs(F[4 * i] - paper[0]), Math.abs(F[4 * i + 1] - paper[1]), Math.abs(F[4 * i + 2] - paper[2])) <= 12) bare++; }
        return { cov, bare };
      })()`);
      await ev(`__cmwSteps({ bare: false }), 1`); await settled({ max: 300000, until: `${DRAWN}` }); await sleep(300); await settled({ max: 300000, until: `${DRAWN}` });
    }
    await goX(0.999);
    await ev('(window.__pH = __cmwSteps().glide.H, 1)');
    await ev(`__cmwSteps({ go: 1, now: true }), 1`);
    await settled({ max: 300000, until: `__cmwSteps().stage === 1 && ${DRAWN}` });
    info[m.name].rest = await grab(`${m.name}_rest`, m.k);
    await ev('__cmwLandViews({ zoom: 1 / 3 }), 1');
    await sleep(500);
    await settled({ max: 300000, until: `${DRAWN}` });
    info[m.name].restZoom = await grab(`${m.name}_restzoom`, m.k);
    await ev('__cmwLandViews({ zoom: 3 }), 1');
    // zoomed out: a third of the scale, at u .5 (the source window, and so the scope, grows with it)
    await goX(0.5);
    await ev('__cmwLandViews({ zoom: 1 / 3 }), 1');
    await settled({ max: 300000, until: `${DRAWN}` });
    await sleep(500);
    await settled({ max: 300000, until: `${DRAWN}` });
    await ev('(window.__pH = __cmwSteps().glide.H, 1)');
    info[m.name].zoom = await grab(`${m.name}_zoom`, m.k);
  } finally {
    if (inj) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.identifier });
  }
}
return { pass: true, info };
