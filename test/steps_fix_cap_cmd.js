// The steps view's fix-up capped by the view (#3924, fixCapped in 02-gpu-regions.js): a piece the midpoint test would
// split is kept whole when it draws no pixel of the view's box, or when its image fits in one device pixel and the map
// has no critical point (holomorphic chains) or fold (chains with a conjugate) in or beside it. Each scene at rest on its
// last plane with the colour of plane z (T 0), at dpr 1 and 2, capped against the same fix-up uncapped
// (__cmwSteps({ fixCap: false }), the test hook's slot):
// - pieces and evaluations: the capped fix-up's extra pieces and the map's evaluations at most their measured values
//   (BAR.pieces, BAR.evals: deterministic), and its evaluations at most the uncapped one's;
// - the frame: the pane's pixels, capped against uncapped, none over 8 levels apart outside the exempt set (pixels within
//   1.5 device px of the image of a critical point or a fold of the chain: EXEMPT), and the exempt set's at most BAR.ex;
//   the carried draws' source readback (GLR._srcRead), the drawn point the same preimage capped and uncapped (no sheet
//   change: within 1e-3 of the uncapped one relative to 1 + |z|) outside the exempt set;
// - s360, whose fix-up the cap shrinks: the rest frame's redraw (a frame asked for, two animation frames, gl.finish),
//   capped against uncapped in six alternating pairs: the median of capped minus uncapped below 0, and the capped redraw's
//   median at most BAR.ms (the largest of six runs' medians plus 75 ms, rounded down to 5 ms); judged where ci/perf_busy.js's
//   guard reads the machine quiet from the pairs' start (a quiet wait first) to their end (sectionGuard: foreign CPU where
//   /proc is, else the 1-min load), else in noCheck.
// Scenes: s360 ([z^5 + z, then Cayley], s 360, bare; critical points the four roots of 5z^4 + 1); poly (glide_perf's,
// [z^2, then z + 0.2 z̄]: the critical point 0 of z^2, no fold: z + 0.2 z̄'s Jacobian is 0.96 everywhere); z2 (z^2 alone at
// s 110: its critical point 0, sub-pixel pieces around it); fold (z + 0.5 z̄^2 at s 40: its Jacobian 1 - |z|^2 changes sign
// on |z| = 1, the fold, whose image is e^{it} + 0.5 e^{-2it}).
// The rows on llvmpipe or a renderer name that cannot be read; elsewhere their readings in noCheck.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const PNG = process.mainModule.require(path.join(DIR, 'png.js'));
// (the guard under which the redraw's rows are judged, and the wait for a quiet machine: ci/perf_busy.js's; -> the guard's
// reading at the wait's end)
const BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js')), QUIET_MS = 60000;
const quietLoad = async () => +(await BUSY.guardWait({ maxWaitMs: QUIET_MS, pollMs: 1000, sleep })).after.toFixed(2);
const RDY = "(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready) && GLR.pendingLinks === 0 && __cmwSvFixed(); })()";
const RENDERER = "(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()";
// (the rest frame's redraw: one asked for, two animation frames, the GPU finished)
const REDRAW = "new Promise((res) => { const t0 = performance.now(); __cmwSteps({ bare: __cmwSteps().paint === 'bare' }); requestAnimationFrame(() => requestAnimationFrame(() => { GLR.gl.finish(); res(performance.now() - t0); })); })";
const cm = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], ca = (a, b) => [a[0] + b[0], a[1] + b[1]], cs = (a, b) => [a[0] - b[0], a[1] - b[1]];
const cd = (a, b) => { const q = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / q, (a[1] * b[0] - a[0] * b[1]) / q]; };
const cayley = (u) => cd(cs(u, [0, 1]), ca(u, [0, 1]));
const POLY = { type: 'pown', params: { n: 2 }, on: true }, ZB = { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true };
// (each scene: its state, whether bare, and the images of its critical points and folds, as points in w)
const SCENES = {
  s360: { state: { alpha: 1, shapes: [], steps: [{ type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true }, { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }], srcView: { cx: 0, cy: 0, s: 360 }, homAll: true }, bare: true,
    exempt: () => [45, 135, 225, 315].map((g) => { const r = Math.pow(0.2, 0.25), z = [r * Math.cos(g * Math.PI / 180), r * Math.sin(g * Math.PI / 180)], z2 = cm(z, z); return cayley(ca(cm(cm(z2, z2), z), z)); }) },
  poly: { state: { v3: true, v4: true, v5: true, nextId: 50, focus: 0, targets: [], pattern: 'checker', lines: true, unit: true, snap: true, alpha: 0.85, outline: true, sheets: false, shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }], steps: [POLY, ZB], srcView: { cx: 0, cy: 0, s: 110 } }, exempt: () => [[0, 0]] },
  crit: { state: { alpha: 1, shapes: [], steps: [{ type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true }, { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }], srcView: { cx: 0, cy: 0, s: 30 }, homAll: true }, bare: true,
    exempt: () => SCENES.s360.exempt() },
  fold: { state: { alpha: 1, shapes: [], steps: [{ type: 'custom', params: { expr: 'z+0.5\\overline{z}^2', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 10 }, homAll: true }, bare: true,
    exempt: () => Array.from({ length: 4000 }, (_, i) => { const t = 2 * Math.PI * i / 4000; return [Math.cos(t) + 0.5 * Math.cos(2 * t), Math.sin(t) - 0.5 * Math.sin(2 * t)]; }) },
};
// (the bars, by scene and dpr, over six head runs: pieces and evaluations of the capped fix-up, the same in each, at that value;
// ex, the exempt set's pixels over 8 levels, 0 in each (the share rule's 2 L); ms, the capped redraw's median, the largest of
// the six plus 75 ms rounded down to 5 ms (138.1 at dpr 1, 311.7 at dpr 2; uncapped, the pairs' medians 19.7 to 35.9 and
// 24.6 to 51 ms longer))
const BAR = {
  's360 1': { pieces: 57216, evals: 136457, ex: 0, ms: 210 }, 's360 2': { pieces: 81634, evals: 136985, ex: 0, ms: 385 },
  'poly 1': { pieces: 8016, evals: 49065, ex: 0 }, 'poly 2': { pieces: 18172, evals: 76901, ex: 0 },
  'crit 1': { pieces: 34892, evals: 126012, ex: 0 }, 'crit 2': { pieces: 38316, evals: 129495, ex: 0 },
  'fold 1': { pieces: 9942, evals: 51630, ex: 0 }, 'fold 2': { pieces: 18986, evals: 71814, ex: 0 },
};
const med = (a) => { const t = a.slice().sort((p, q) => p - q); return t.length ? t[t.length >> 1] : null; };
// (the pane's pixels and the carried draws' source readback, once two copies agree across the page's next two frames at rest)
const SIG = '(() => { const s = GLR._srcRead; if (!s.f) return null; let h = 0; for (let i = 0; i < s.f.length; i += 97) h = (h * 31 + (s.f[i] * 1e6 | 0)) | 0; return h + ":" + s.draws.length; })()';
const frame = async () => {
  await ev('GLR._srcRead = { on: true, clear: true, miss: 0 }; __cmwSteps({ bare: __cmwSteps().paint === "bare" }); 1');
  for (let k = 0; k < 6; k++) {
    await settled({ max: 60000, until: RDY });
    if (!(await ev('GLR._srcRead.miss')) && (await ev('!!GLR._srcRead.f'))) break;
    await ev('GLR._srcRead.miss = 0; GLR._srcRead.clear = true; __cmwSteps({ bare: __cmwSteps().paint === "bare" }); 1');
  }
  let f = null;
  for (let k = 0; k < 20 && !f; k++) {
    const a = await ev(SIG);
    await settled({ max: 20000, until: RDY });
    await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
    if (a && a === (await ev(SIG))) f = await ev('(() => { const s = GLR._srcRead; return { W: s.W, H: s.H, miss: s.miss, f: Array.from(s.f) }; })()');
  }
  await ev('GLR._srcRead.on = false; 1');
  const r = await ev("(() => { const r = document.getElementById('canvasL').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()");
  const s = await send('Page.captureScreenshot', { format: 'png', clip: { x: r.x, y: r.y, width: r.w, height: r.h, scale: 1 } });
  return { png: PNG(Buffer.from(s.data, 'base64')), src: f };
};
let renderer = null;
for (const dpr of [1, 2]) for (const name of Object.keys(SCENES)) {
  const S = SCENES[name], tag = `${name}, dpr ${dpr}`, key = `${name} ${dpr}`, B = BAR[key];
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: dpr, mobile: false });
  await loadView('steps', 'fixcap' + name + dpr + Date.now(), S.state, { lang: 'en' });
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')" });
  await ev(`__cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', go: __cmwSteps().planes.length - 1, now: true${S.bare ? ', bare: true' : ''} }), 1`);
  await settled({ max: 120000, until: RDY });
  await ev('__cmwSteps({ T: 0, fixCap: true }), 1');
  const up = await settled({ max: 180000, until: RDY });
  if (!ok(`${tag}: the frame comes to rest with its fix-up`, up.ok, up)) continue;
  if (renderer === null) { renderer = String(await ev(RENDERER)); info.renderer = renderer; }
  const capStats = await ev('__cmwSvFixStats()'), cap = await frame();
  await ev('__cmwSteps({ fixCap: false }), 1'); await settled({ max: 180000, until: RDY });
  const offStats = await ev('__cmwSvFixStats()'), off = await frame();
  const r = info[tag] = { kind: capStats.kind, cap: capStats, off: offStats, view: await ev('__cmwCards().main.view') };
  if (!ok(`${tag}: both frames and readbacks are taken`, cap.png && off.png && cap.src && off.src && cap.png.w === off.png.w, { cap: !!cap.src, off: !!off.src })) continue;
  // (the exempt set: device pixels within 1.5 of the image of a critical point or fold)
  const W = cap.png.w, H = cap.png.h, v = r.view, sc = v.s * dpr, ex = new Uint8Array(W * H);
  for (const [x, y] of S.exempt()) {
    const px = W / 2 + (x - v.cx) * sc, py = H / 2 - (y - v.cy) * sc;
    for (let j = Math.floor(py - 2); j <= py + 2; j++) for (let i = Math.floor(px - 2); i <= px + 2; i++) if (i >= 0 && j >= 0 && i < W && j < H && Math.hypot(i + 0.5 - px, j + 0.5 - py) <= 1.5) ex[j * W + i] = 1;
  }
  let over = 0, overEx = 0, flips = 0, flipsEx = 0;
  const places = [];
  for (let p = 0; p < W * H; p++) {
    const a = cap.png.data, b = off.png.data, ch = cap.png.ch;
    let d = 0;
    for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(a[p * ch + c] - b[p * ch + c]));
    if (d > 8) { if (ex[p]) { overEx++; if (places.length < 20) places.push([p % W, (p / W) | 0, d]); } else over++; }
  }
  const SW = cap.src.W, SH = cap.src.H, F1 = cap.src.f, F0 = off.src.f;
  if (!ok(`${tag}: the readback and the pane's pixels are the same size`, SW === W && SH === H && off.src.W === SW, [SW, SH, W, H])) continue;
  for (let p = 0; p < SW * SH; p++) {
    const fi = 4 * p, row = SH - 1 - Math.floor(p / SW), q = row * W + (p % SW);
    if (!(F1[fi + 3] > 0) || !(F0[fi + 3] > 0)) continue;
    const dz = Math.hypot(F1[fi] - F0[fi], F1[fi + 1] - F0[fi + 1]) / (1 + Math.hypot(F0[fi], F0[fi + 1]));
    if (dz > 1e-3) { if (ex[q]) flipsEx++; else flips++; }
  }
  Object.assign(r, { over, overEx, places, flips, flipsEx });
  // (s360: the redraw, capped against uncapped, six alternating pairs)
  if (name === 's360') {
    const pairs = [], on = [], l0 = await quietLoad();
    for (let k = 0; k < 6; k++) {
      const m = {};
      for (const c of [true, false]) { await ev(`__cmwSteps({ fixCap: ${c} }), 1`); await settled({ max: 180000, until: RDY }); m[c] = await ev(REDRAW); }
      pairs.push(+(m.true - m.false).toFixed(1)); on.push(+m.true.toFixed(1));
    }
    const g = BUSY.sectionGuard({ timed: !renderer || /llvmpipe/.test(renderer) });
    Object.assign(r, { pairs, pairMed: med(pairs), ms: med(on), guard: { wait: l0, section: g.note, quiet: g.quiet, why: g.why } });
  }
  await ev('__cmwSteps({ fixCap: true }), 1');
  const judged = !renderer || /llvmpipe/.test(renderer);
  ok(`${tag}: the chain's kind for the cap is known`, !!capStats.kind, r.kind);
  ok(`${tag}: the capped fix-up makes no more evaluations than the uncapped one`, capStats.evals <= offStats.evals, [capStats.evals, offStats.evals]);
  ok(`${tag}: no pixel over 8 levels from the uncapped frame outside 1.5 px of a critical point's or fold's image`, over === 0, r);
  ok(`${tag}: no drawn point on another preimage than the uncapped frame's outside 1.5 px of a critical point's or fold's image`, flips === 0, r);
  if (!judged) { noCheck.push(`${tag}: pieces ${capStats.pieces}, evaluations ${capStats.evals}, exempt pixels ${overEx}${r.ms != null ? `, redraw ${r.ms} ms, pair median ${r.pairMed}` : ''}, not judged (${renderer})`); continue; }
  ok(`${tag}: at most ${B.pieces} pieces in the fix-up's extra mesh`, capStats.pieces <= B.pieces, r);
  ok(`${tag}: at most ${B.evals} evaluations of the map`, capStats.evals <= B.evals, r);
  ok(`${tag}: at most ${B.ex} exempt pixels over 8 levels`, overEx <= B.ex, r);
  if (name === 's360' && r.guard.quiet) {
    ok(`${tag}: the rest redraw is faster capped, the median of six pairs below 0`, r.pairMed < 0, r);
    ok(`${tag}: the capped rest redraw's median at most ${B.ms} ms`, r.ms <= B.ms, r);
  } else if (name === 's360') noCheck.push(`${tag}: redraw pairs ${r.pairs.join(', ')} ms, not judged (${r.guard.why})`);
}
await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
return { pass: fails.length === 0, fails, noCheck, info, guard: BUSY.guardTally() };
