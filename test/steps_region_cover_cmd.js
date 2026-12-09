// The steps view's glide of one step Inside regions through a Newton op with neither seeds nor every root (Γ's, ζ's):
// the frame, drawn by the inverse pass, covers the region's whole image (#3380). The cover's truth is the regions'
// image itself, which takes no Newton step: points z on a grid of COVER_N × COVER_N per device pixel of the pane's
// scale, kept where a region's level is positive (Region.levelOf, the regions on plane z), each mapped by the frame's
// own map (the glide record's H, H_u after the steps before it) to its pixel. Each region is sampled over its bounding
// box (Region.bboxOf); a region with none, over the window grown by COVER_FAR of its size on each side, so preimages
// outside the window whose image lands in it are counted too (the result's whole says whether every region was sampled
// whole). A pixel at least COVER_IN px from any pixel no point lands on is the image's for certain; COVER_IN keeps the
// image's rim, whose pixels the colour's antialiasing may leave nearly paper, out of the count. Where the map expands a
// source pixel past COVER_N px, the points leave gaps and the pixels about them drop out of the count: that loses
// sensitivity there and never counts a covered pixel bare. A counted pixel left on the paper (the plane's colour outside
// the regions, within PAPER_TOL in each channel) is one the inverse pass missed; a pixel it colours from a preimage
// other than the front one is a colour fault, not a bare one, and is the colour rows' to find. Inside regions, bare,
// colour from z, the glide held at u = 0.5:
// - z + 3 then Γ, a disc of radius 0.9 about 0 (steps_glide_rev's scene): Γ's glide from w₁ to w₂, by Newton's method
//   (REV serves only a glide from z); the disc is sampled whole;
// - the zeta example: ζ's glide from z, Newton's method from the ladder's seeds and the pole member; the strip
//   0 < Re z < 1 has no box, and its points up to Im z ≈ 44 (the window's top and one window height over it) are sampled.
// For each: at least COVER_MIN pixels are the image's for certain, and at most COVER_MAX of them are on the paper.
// Control: the same count on the frame with a BLOCK × BLOCK device px square inside the image painted the paper's
// colour, about the image's deepest pixel, finds at least that square's BLOCK² pixels bare: a missed patch is counted.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const BASE = `http://localhost:${PORT}`;
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const COVER_N = 8, COVER_IN = 3, PAPER_TOL = 12, COVER_MIN = 3000, COVER_MAX = 20, BLOCK = 24, COVER_FAR = 1;
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
const ready = () => settled({
  max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR && !!document.querySelector("#svStrip")',
});
// the frame at thread place x once the inverse pass drew it there, and its record
const at = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  const there = `Math.abs(${Math.floor(x)} + g.u - ${x}) < 1e-9 && g.path === 'inverse'`;
  await settled({ max: 300000, until: `(() => { const g = __cmwSteps().glide; return !!g && ${there}; })() && ${DRAWN}` });
  return ev(`(() => {
    const g = __cmwSteps().glide;
    return g ? { b: g.b, u: g.u, path: g.path, reason: g.reason, ops: g.ops } : null;
  })()`);
};
// the cover of the frame on the left pane now: { cov: the image's pixels for certain, bare: those on the paper, at: a
// pixel in the image's interior (the centre of the control's square), deep: its distance in px to the image's edge,
// whole: whether every region was sampled whole (each has a bounding box), ms }; block: the control's square at at,
// painted the paper's colour in a copy of the frame before counting, which reuses the points' pixels of the call before
const COVER = (block = null) => ev(`(() => {
  const t0 = performance.now(), g = __cmwSteps().glide, v = g.view, c = document.getElementById('canvasL');
  const W = c.width, Ht = c.height, dpr = W / g.w, N = ${COVER_N}, FAR = ${COVER_FAR};
  const k = document.createElement('canvas'); k.width = W; k.height = Ht; const kx = k.getContext('2d'); kx.drawImage(c, 0, 0);
  const all = __cmwShapes().shapes || [], ph = __cmwLook(all[0].id, 'L').plane;
  const paper = [1, 3, 5].map((i) => parseInt(ph.slice(i, i + 2), 16));
  const B = ${JSON.stringify(block)};
  if (B) { kx.fillStyle = ph; kx.fillRect(B.x - ${BLOCK / 2}, B.y - ${BLOCK / 2}, ${BLOCK}, ${BLOCK}); }
  const F = kx.getImageData(0, 0, W, Ht).data;
  // (device px of the pane, from plane z and back)
  const px = (re) => ((re - v.cx) * v.s + g.w / 2) * dpr, py = (im) => (g.h / 2 - (im - v.cy) * v.s) * dpr;
  const zAt = (X, Y) => ({ re: v.cx + (X / dpr - g.w / 2) / v.s, im: v.cy - (Y / dpr - g.h / 2) / v.s });
  let hit = B && window.__cmwCoverHit, whole = !!window.__cmwCoverWhole;
  if (!hit) {
    hit = new Uint8Array(W * Ht); whole = true;
    const areas = all.filter((q) => q.visible !== false && !(q.stage > 0)
      && Region.KINDS[q.kind] && Region.KINDS[q.kind].type === 'area');
    for (const q of areas) {
      const L = Region.levelOf(q), bb = Region.bboxOf(q), inn = (X, Y) => L(zAt(X, Y)) > 0;
      if (!bb) whole = false;
      // the px sampled: the region's box, or, for a region with none, the window grown by FAR of its size on each side
      const X0 = bb ? Math.floor(px(bb.x0)) : -FAR * W, X1 = bb ? Math.ceil(px(bb.x1)) : (FAR + 1) * W;
      const Y0 = bb ? Math.floor(py(bb.y1)) : -FAR * Ht, Y1 = bb ? Math.ceil(py(bb.y0)) : (FAR + 1) * Ht;
      for (let Y = Y0; Y < Y1; Y++) for (let X = X0; X < X1; X++) {
        // (a px none of whose corners or centre is in the region goes unsampled: a sliver it holds only drops pixels
        // from the count)
        if (!(inn(X + 0.5, Y + 0.5) || inn(X, Y) || inn(X + 1, Y) || inn(X, Y + 1) || inn(X + 1, Y + 1))) continue;
        for (let j = 0; j < N * N; j++) {
          const z = zAt(X + ((j % N) + 0.5) / N, Y + (Math.floor(j / N) + 0.5) / N);
          if (!(L(z) > 0)) continue;
          const w = g.H(z);
          if (!w || !isFinite(w.re) || !isFinite(w.im)) continue;
          const x = Math.floor(px(w.re)), y = Math.floor(py(w.im));
          if (x >= 0 && y >= 0 && x < W && y < Ht) hit[y * W + x] = 1;
        }
      }
    }
    window.__cmwCoverHit = hit; window.__cmwCoverWhole = whole;
  }
  // (each pixel's distance in px to the nearest pixel no point lands on, the chessboard metric, the pane's edge counted
  // as one: two passes)
  const D = new Int32Array(W * Ht);
  for (let i = 0; i < W * Ht; i++) D[i] = hit[i] ? 1 << 20 : 0;
  for (let y = 0; y < Ht; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!D[i]) continue;
    let m = x === 0 || y === 0 ? 1 : D[i];
    if (x > 0) m = Math.min(m, D[i - 1] + 1);
    if (y > 0) {
      m = Math.min(m, D[i - W] + 1);
      if (x > 0) m = Math.min(m, D[i - W - 1] + 1);
      if (x < W - 1) m = Math.min(m, D[i - W + 1] + 1);
    }
    D[i] = m;
  }
  for (let y = Ht - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; if (!D[i]) continue;
    let m = x === W - 1 || y === Ht - 1 ? 1 : D[i];
    if (x < W - 1) m = Math.min(m, D[i + 1] + 1);
    if (y < Ht - 1) {
      m = Math.min(m, D[i + W] + 1);
      if (x < W - 1) m = Math.min(m, D[i + W + 1] + 1);
      if (x > 0) m = Math.min(m, D[i + W - 1] + 1);
    }
    D[i] = m;
  }
  let cov = 0, bare = 0, at = null, deep = 0;
  for (let i = 0; i < W * Ht; i++) {
    if (D[i] <= ${COVER_IN}) continue;
    cov++;
    if (D[i] > deep) { deep = D[i]; at = { x: i % W, y: Math.floor(i / W) }; }
    const off = Math.max(Math.abs(F[4 * i] - paper[0]), Math.abs(F[4 * i + 1] - paper[1]), Math.abs(F[4 * i + 2] - paper[2]));
    if (off <= ${PAPER_TOL}) bare++;
  }
  return { cov, bare, at, deep, whole, ms: Math.round(performance.now() - t0) };
})()`, 600000);

await view(1440, 900, false, false);
const SCENES = [
  { name: 'z + 3 then Γ', x: 1.5, open: async () => {
    await loadView('steps', 'cover3' + Date.now(), {
      shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }],
      steps: [{ type: 'mobius', params: { a: '1', b: '3', c: '0', d: '1' }, on: true }, { type: 'gamma', params: {}, on: true }],
      srcView: { cx: 2.5, cy: 0, s: 90 },
    });
    await ready();
  } },
  { name: 'the zeta example', x: 0.5, open: async () => {
    const ex = exampleNames().indexOf('Zeros of the zeta function');
    ok('the zeta example is found', ex >= 0, ex);
    await go(`${BASE}/test.html?ns=coverz${Date.now()}&lang=en&view=steps`);
    await ready();
    await ev(`__cmwExample(${ex}), 1`);
    await adopted();
  } },
];
for (const s of SCENES) {
  await s.open();
  await ev(`__cmwSteps({ bare: true, scope: 'in', T: 0 }), 1`);
  await settled({
    max: 180000, until: `__cmwSteps().ready.ready && GLR.pendingLinks === 0 && __cmwSteps().scope === 'in'`,
  });
  const g = await at(s.x);
  ok(`${s.name}, u = 0.5: the frame is the inverse pass's, by Newton's method`,
    !!g && g.path === 'inverse' && (g.ops || []).includes('NEWT'), g);
  const c = await COVER();
  const k = c.at ? await COVER(c.at) : null;
  info[s.name] = { g, c, control: k };
  ok(`${s.name}, u = 0.5: at least ${COVER_MIN} pixels are the regions' image for certain`, c.cov >= COVER_MIN, c);
  ok(`${s.name}, u = 0.5: the inverse pass leaves at most ${COVER_MAX} of them on the paper`, c.bare <= COVER_MAX, c);
  ok(`${s.name}: control: a ${BLOCK} px square of the image painted over is counted bare`,
    !!k && c.deep > BLOCK / 2 + COVER_IN && k.bare >= BLOCK * BLOCK, { c, k });
}

return { pass: fails.length === 0, fails, info };
