// The sheets a stand-in frame and its linked frame show, against the exact sheet key (#3842): a page script that, at each
// pixel of rings about the image of z = infinity (w = 1), finds the front sheet three ways and counts where each is wrong.
// An expression for eval, as exact_key_ref.js is: `const { SCRIPT } = eval(fs.readFileSync(path.join(DIR, '..', 'lib',
// 'standin_sheets.js'), 'utf8'))`; SCRIPT defines window.__ssh = { raster, analyze } and needs exact_key_ref.js's SCRIPT
// (window.__xkr) defined first.
// - raster(meshes, W, H, K) -> at(x, y): the stand-in's front source point at pane pixel (x, y), rasterizing the published
//   finer meshes as the GPU draws them (meshes: [{ view: {cx, cy, s, W, H}, d }], each one's publication d, SphereMesh's
//   pos (three vertices of two floats per triangle, about origin), attr (four floats per vertex), cart, origin and n): each
//   covering triangle's source point interpolated as PRE_SRC does (the polar pattern coordinates (ln |z|, arg z) 16 / tau,
//   z itself (cart 1) or u = 1/z (cart 2)), the front one by the stepped key, then the tie order (exact_key_ref.js's key),
//   a far leaf's (cart's FAR_BIT, 4) behind every other; null where no triangle covers it;
// - analyze(o): o = { S, L, W, H (the settled stand-in frame and the linked one, RGBA bytes), view (the pane's mesh view:
//   cx, cy, s in device px), F, K (exact_key_ref.js's chain and key), meshes, sr (GLR._srcRead's {f, W, H}: the linked
//   frame's source point per pixel, row 0 at the bottom, the pane's frame in its bottom-left W x H as the GL canvas
//   holds it; null: none), rings (radii in device px from w = 1, the last Infinity), step (the last ring's pixels taken
//   every step-th, in x and y), box (optional [x0, x1, y0, y1], device px, inclusive: its pixels' counts again in
//   out.box, {n, amb, standWrong, colour}) }. Per ring:
//   n (pixels judged), amb (the exact front ambiguous under float32: left out of every other count), standWrong (the
//   raster's sheet not the exact front's), linkedWrong (the readback's nearest preimage not the exact front's), linkedOff
//   (no readback there, or a source point no nearer one preimage than a quarter of the next), uncl (the stand-in's colour
//   matching no preimage's within COL_D, the hue table built from the linked frame's pixels by their readback's arg z),
//   disagree (the raster's sheet not the one the stand-in's colour shows: the raster's tie to the drawn frame), colour
//   (the colour's sheet not the exact front's, info). With no readback, linkedWrong, uncl and disagree are null.
(() => {
  const SCRIPT = `(() => {
  const TAU = 2 * Math.PI, FAR_BIT = 4, CELL = 8, COL_D = 45;
  function raster(meshes, W, H, K) {
    const X = window.__xkr, NX = Math.ceil(W / CELL), NY = Math.ceil(H / CELL), grid = Array.from({ length: NX * NY }, () => []), tris = [];
    for (const m of meshes) {
      const d = m.d, mv = m.view, o = d.origin;
      const px = (k, j) => [(o[0] + d.pos[k * 6 + 2 * j] - mv.cx) * mv.s + mv.W / 2, (mv.cy - (o[1] + d.pos[k * 6 + 2 * j + 1])) * mv.s + mv.H / 2];
      for (let k = 0; k < d.n; k++) {
        const a = px(k, 0), b = px(k, 1), c = px(k, 2);
        const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.floor(Math.max(a[0], b[0], c[0])));
        const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H - 1, Math.floor(Math.max(a[1], b[1], c[1])));
        if (x0 > x1 || y0 > y1) continue;
        const id = tris.length; tris.push({ d, k, a, b, c });
        for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) grid[cy * NX + cx].push(id);
      }
    }
    return (x, y) => {
      let best = null, bd = Infinity;
      for (const id of grid[Math.floor(y / CELL) * NX + Math.floor(x / CELL)] || []) {
        const T = tris[id], a = T.a, b = T.b, c = T.c;
        const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
        if (!(Math.abs(den) > 0)) continue;
        const l0 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den, l1 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den, l2 = 1 - l0 - l1;
        if (l0 < -1e-9 || l1 < -1e-9 || l2 < -1e-9) continue;
        const at = T.d.attr, k = T.k, cart = T.d.cart[k];
        const P0 = l0 * at[k * 12 + 2] + l1 * at[k * 12 + 6] + l2 * at[k * 12 + 10], P1 = l0 * at[k * 12 + 3] + l1 * at[k * 12 + 7] + l2 * at[k * 12 + 11];
        let zx, zy;
        if ((cart & 3) === 1) { zx = P0; zy = P1; }
        else if ((cart & 3) === 2) { const q = P0 * P0 + P1 * P1; zx = q > 1e-30 ? P0 / q : 1e15; zy = q > 1e-30 ? -P1 / q : 0; }
        else { const r = Math.exp(Math.max(-80, Math.min(80, P0 * TAU / 16))), t = P1 * TAU / 16; zx = r * Math.cos(t); zy = r * Math.sin(t); }
        let dep = 1e30;
        if (!(cart & FAR_BIT)) { const q = X.key(zx, zy, K); dep = q.step + q.tie; }
        if (dep < bd) { bd = dep; best = [zx, zy]; }
      }
      return best;
    };
  }
  function analyze(o) {
    const X = window.__xkr, { S, L, W, H, view: v, F, K, sr, rings } = o, step = o.step || 4;
    const tx = W / 2 + (1 - v.cx) * v.s, ty = H / 2 + v.cy * v.s, at = raster(o.meshes, W, H, K), R = () => rings.map(() => 0), has = !!sr;
    const out = { n: R(), amb: R(), standWrong: R(), linkedWrong: has ? R() : null, linkedOff: has ? R() : null, uncl: has ? R() : null, disagree: has ? R() : null, colour: has ? R() : null, tip: [tx, ty], box: o.box ? { n: 0, amb: 0, standWrong: 0, colour: has ? 0 : null } : null };
    const inBox = (P) => !!o.box && P.x >= o.box[0] && P.x <= o.box[1] && P.y >= o.box[2] && P.y <= o.box[3];
    const pix = [], tab = new Float64Array(360 * 4);
    const deg = (x, y) => ((Math.round(Math.atan2(y, x) * 180 / Math.PI) % 360) + 360) % 360;
    for (let y = 0; y < H; y++) {
      let seed = null;
      for (let x = 0; x < W; x++) {
        const ring = rings.findIndex((q) => Math.hypot(x + 0.5 - tx, y + 0.5 - ty) <= q);
        if (ring === rings.length - 1 && (x % step || y % step)) continue;
        const zs = X.preimages(F, v.cx + (x + 0.5 - W / 2) / v.s, v.cy - (y + 0.5 - H / 2) / v.s, seed);
        if (!zs) continue;
        seed = zs;
        const P = { x, y, ring, zs, fr: X.front(zs, K), li: -1, okL: false };
        if (has) {
          const j = 4 * ((H - 1 - y) * sr.W + x);
          if (sr.f[j + 3] >= 1) {
            const [li, ld, l2] = X.nearest(zs, sr.f[j], sr.f[j + 1]);
            P.li = li; P.okL = ld < 0.25 * l2;
            if (P.okL) { const b = deg(sr.f[j], sr.f[j + 1]), i4 = 4 * (y * W + x); for (let q = 0; q < 3; q++) tab[4 * b + q] += L[i4 + q]; tab[4 * b + 3]++; }
          }
        }
        pix.push(P);
      }
    }
    for (let b = 0; b < 360; b++) if (tab[4 * b + 3] > 0) for (let q = 0; q < 3; q++) tab[4 * b + q] /= tab[4 * b + 3];
    const col = (zx, zy) => { const b = deg(zx, zy); for (let d = 0; d < 8; d++) for (const e of [b + d, b - d]) { const q = ((e % 360) + 360) % 360; if (tab[4 * q + 3] > 0) return [tab[4 * q], tab[4 * q + 1], tab[4 * q + 2]]; } return null; };
    for (const P of pix) {
      const r = P.ring, bx = inBox(P) ? out.box : null;
      out.n[r]++; if (bx) bx.n++;
      if (P.fr.ambiguous) { out.amb[r]++; if (bx) bx.amb++; continue; }
      const sp = at(P.x + 0.5, P.y + 0.5), si = sp ? X.nearest(P.zs, sp[0], sp[1])[0] : -1;
      if (si !== P.fr.i) { out.standWrong[r]++; if (bx) bx.standWrong++; }
      if (!has) continue;
      if (!P.okL) out.linkedOff[r]++; else if (P.li !== P.fr.i) out.linkedWrong[r]++;
      const i4 = 4 * (P.y * W + P.x);
      let ci = -1, cd = Infinity;
      for (let k = 0; k < P.zs.length / 2; k++) { const c = col(P.zs[2 * k], P.zs[2 * k + 1]); if (!c) continue; const d = Math.abs(S[i4] - c[0]) + Math.abs(S[i4 + 1] - c[1]) + Math.abs(S[i4 + 2] - c[2]); if (d < cd) { cd = d; ci = k; } }
      if (ci < 0 || cd > COL_D) { out.uncl[r]++; continue; }
      if (ci !== si) out.disagree[r]++;
      if (ci !== P.fr.i) { out.colour[r]++; if (bx) bx.colour++; }
    }
    return out;
  }
  window.__ssh = { raster, analyze };
})();`;
  return { SCRIPT };
})()
