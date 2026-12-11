  // ---------------- the band of a region pulled back, drawn by a coarse mask and a pass over the pixels it reaches ----------------
  // A pulled-back region's band (svStagedLayer, and the strokes of the plane the glide reaches) is one full-size inverse pass per
  // region: the pass walks the tiling's inverse chain at every pixel, though the band is a few pixels wide. Drawn at a fraction of the
  // size (GLR.drawInverse's coarse 'make': SV_COARSE_K times smaller each way, the band widened by a few full px (svCoarseBand; its width in coarse px) so that any pixel
  // of the full-size band is within reach of a texel that has it) it says where the band can be, and the pass at full size ('use')
  // walks only those pixels: elsewhere it is the region's fill from the coarse draw, so the band keeps the rest picture's
  // sharpness. A program whose half-size pipeline is not built yet draws the band whole, and is warmed at a quiet moment
  // (scheduleWarm); SV.coarse false (a test hook's) draws every band whole
  const SV_COARSE_K = 4, SV_COARSE_PX = 4, SV_MASK_PMAX = 8;
  // whether the bands of pane's frame are drawn by the mask (a half-resolution pane's too, svHalfPane's: its bands are
  // walked at its own size)
  const svCoarseOn = () => SV.coarse !== false;
  // A region of the plane a glide reaches is banded twice a frame by the inverse pass, by the same walk: the pulled-back layer's band
  // (svStagedLayer, at 1 - u) and its stroke, which the outline pass draws later over everything before it (svOutlines, at u, in
  // S.shapes order). The layer's band keeps its walk (GLR.drawInverse's st.dist: each pixel's nearest boundary and deepest fill, under a
  // mask as wide as the stroke's) and the stroke draws from it at its own place in the frame. An open region's dashed stroke, hidden
  // strokes and SV.oneWalk false (a test hook's) walk each band
  const svOneWalk = () => SV.oneWalk !== false && !hideStrokes;
  // (the kept walk's target is the pane's size: a resize of the pane frees it, GLR.bandWalkFree, and the next kept walk makes it again)
  if (typeof ResizeObserver === 'function' && $('canvasL')) new ResizeObserver(() => { if (GLR.bandWalkFree) GLR.bandWalkFree(); }).observe($('canvasL'));
  // band e (svStagedLayer's) of region x in pane: marked to keep its walk where the outline pass strokes x from it (x on the plane the
  // glide reaches at g, svBetween's, its stroke solid), and as wide in its mask as that stroke
  // (in a half-resolution pane, svHalfPane's, at a device pixel ratio of SV_HALF_EDGES_DPR or more: its coarse mask kept
  // too, e.keepMask {key, reach: the stroke's reach in the full pane's px}, for the stroke the full pane draws over it,
  // svCoarseBand; SV.maskShare false, a test hook's, keeps none)
  function svBandKeep(pane, x, e, g = svBetween()) {
    if (!svOneWalk() || g.b !== shapeStage(x) || (kindType(x) === 'area' && Region.isOpen(x))) return e;
    const reach = (q) => Math.max(q.width, q.casing ? q.casing.width : 0);
    const st = shapeStroke(x, pane.dpr, { plane: shapeStage(x) });
    const full = pane.half && SV.maskShare !== false ? Object.getPrototypeOf(pane) : null, sf = full && shapeStroke(x, full.dpr, { plane: shapeStage(x) });
    const km = full ? { keepMask: { key: svMaskKey(full, x), reach: reach(sf) } } : {};
    return Object.assign(e, { walk: 'keep', reach: reach(st) }, km);
  }
  // the key of region x's coarse mask kept in pane (the full pane, at its camera and size, for the current chain at the
  // glide's place)
  const svMaskKey = (pane, x) => {
    const v = pane.view;
    return [x.id, shapeStage(x), chainSig[nSteps()], SV.g.x, pane.pw, pane.ph, v.cx, v.cy, v.s].join('|');
  };
  // The kept mask's reader: the stroke over the full pane reads the mask the half pane's band made, at r = 2 full px a half px,
  // so a texel is K_f = r K full px. The mask marks (red) the points whose estimated distance from the boundary is within
  // r (w / 2 + P) + K_f / 2 full px (its half width, and the coarse draw's own edge of half a texel), with w the band's reach in
  // half px, made at least the stroke's reach over r. A stroke pixel p lies within s / 2 + 0.5 full px of the boundary (s its
  // reach, and its edge's half pixel) and within (K_f - 1) / sqrt 2 of the centre of the texel the gate reads for it, so p is
  // caught when the estimate errs by less than m = r P + K_f / 2 - 0.5 - (K_f - 1) / sqrt 2 full px. The estimate's error where
  // the map does not bend past IX_BEND across a texel (a pixel where it does is marked whatever its distance) is at most
  // e = IX_BEND / 2 d_c^2 coarse px, K_f times that in full px, at the mask's reach d_c = (w / 2 + P) / K + 0.5 coarse px
  // (#2765).
  // svMaskMargin(w, P) -> whether m covers e at r = 2
  const SV_MASK_R = 2, SV_IX_BEND = 0.25;
  function svMaskMargin(w, P) {
    const Kf = SV_MASK_R * SV_COARSE_K, dc = (w / 2 + P) / SV_COARSE_K + 0.5;
    return SV_MASK_R * P + Kf / 2 - 0.5 - (Kf - 1) / Math.SQRT2 >= SV_IX_BEND / 2 * dc * dc * Kf;
  }
  // arg (GLR.drawInverse's) of a region's band with the coarse draw made first, when on: -> arg, as a 'use' draw if it was made
  function svCoarseBand(on, arg) {
    const e = arg.edge;
    if (!e) return arg;
    // (e.walk, svBandKeep's: 'use', the band drawn from the walk kept when it is this band's own, GLR.bandWalkHas, else as any band;
    // 'keep', its walk kept)
    if (e.walk === 'use' && GLR.bandWalkHas && GLR.bandWalkHas(arg)) return Object.assign({}, arg, { dist: { use: true } });
    // (a stroke whose band's coarse mask the half pane kept: drawn over the pixels that mask reaches, no mask of its own)
    if (on && e.maskKey && GLR.coarseMaskHas && GLR.coarseMaskHas(e.maskKey)) {
      return Object.assign({}, arg, { coarse: 'use', coarseFrom: e.maskKey });
    }
    if (e.walk === 'keep') arg = Object.assign({}, arg, { dist: { keep: true } });
    if (!on) return arg;
    // (the coarse draw measures the band in its own pixels: the half width w / 2 in full px plus the widening P, over
    // K = SV_COARSE_K, is its width. A texel's centre lies within (K - 1) / sqrt 2 px of each full-size pixel the gate reads
    // it for and the coarse draw's own edge adds K / 2 px, so the margin P + K / 2 - 0.5 - (K - 1) / sqrt 2 must cover the
    // footprint distance's error, which grows with the band's reach: for K = 4, P = max(SV_COARSE_PX, w / 4 + 2) (#2765);
    // SV.coarsePx a test hook's)
    // (a mask kept for the full pane's stroke, e.keepMask: its reach at least the stroke's over SV_MASK_R, and P grown by half px
    // until svMaskMargin holds, up to SV_MASK_PMAX; past that it is not kept, and the stroke makes its own)
    const km = e.keepMask, w = Math.max(e.width, e.casing ? e.casing.width : 0, e.reach || 0, km ? km.reach / SV_MASK_R : 0);
    let P = SV.coarsePx ?? Math.max(SV_COARSE_PX, w / 4 + 2), keep = null;
    if (km && SV.coarsePx == null) {
      while (P <= SV_MASK_PMAX && !svMaskMargin(w, P)) P += 0.5;
      if (P <= SV_MASK_PMAX) keep = km.key; else P = Math.max(SV_COARSE_PX, w / 4 + 2);
    }
    const mask = { width: 2 * (w / 2 + P) / SV_COARSE_K, alpha: 1, color: [1, 0, 0], tint: [0, 1, 0, 1] };
    const make = Object.assign({}, arg, { edge: mask, coarse: 'make', coarseK: SV_COARSE_K, dist: null });
    if (keep) make.coarseKeep = keep;
    const made = GLR.drawInverse(make);
    if (made === 'drawn') return Object.assign({}, arg, { coarse: 'use' });
    if (GLR.inverseColdWaiting) scheduleWarm(interacting() ? 100 : 0);
    return arg;
  }
