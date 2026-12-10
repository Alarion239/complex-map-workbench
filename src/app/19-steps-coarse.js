  // ---------------- the band of a region pulled back, drawn by a coarse mask and a pass over the pixels it reaches ----------------
  // A pulled-back region's band (svStagedLayer, and the strokes of the plane the glide reaches) is one full-size inverse pass per
  // region: the pass walks the tiling's inverse chain at every pixel, though the band is a few pixels wide. Drawn at a fraction of the
  // size (GLR.drawInverse's coarse 'make': SV_COARSE_K times smaller each way, the band widened by a few full px (svCoarseBand; its width in coarse px) so that any pixel
  // of the full-size band is within reach of a texel that has it) it says where the band can be, and the pass at full size ('use')
  // walks only those pixels: elsewhere it is the region's fill from the coarse draw, so the band keeps the rest picture's
  // sharpness. A program whose half-size pipeline is not built yet draws the band whole, and is warmed at a quiet moment
  // (scheduleWarm); SV.coarse false (a test hook's) draws every band whole
  const SV_COARSE_K = 4, SV_COARSE_PX = 4;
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
  function svBandKeep(pane, x, e, g = svBetween()) {
    if (!svOneWalk() || g.b !== shapeStage(x) || (kindType(x) === 'area' && Region.isOpen(x))) return e;
    const st = shapeStroke(x, pane.dpr, { plane: shapeStage(x) });
    return Object.assign(e, { walk: 'keep', reach: Math.max(st.width, st.casing ? st.casing.width : 0) });
  }
  // arg (GLR.drawInverse's) of a region's band with the coarse draw made first, when on: -> arg, as a 'use' draw if it was made
  function svCoarseBand(on, arg) {
    const e = arg.edge;
    if (!e) return arg;
    // (e.walk, svBandKeep's: 'use', the band drawn from the walk kept when it is this band's own, GLR.bandWalkHas, else as any band;
    // 'keep', its walk kept)
    if (e.walk === 'use' && GLR.bandWalkHas && GLR.bandWalkHas(arg)) return Object.assign({}, arg, { dist: { use: true } });
    if (e.walk === 'keep') arg = Object.assign({}, arg, { dist: { keep: true } });
    if (!on) return arg;
    // (the coarse draw measures the band in its own pixels: the half width w / 2 in full px plus the widening P, over
    // K = SV_COARSE_K, is its width. A texel's centre lies within (K - 1) / sqrt 2 px of each full-size pixel the gate reads
    // it for and the coarse draw's own edge adds K / 2 px, so the margin P + K / 2 - 0.5 - (K - 1) / sqrt 2 must cover the
    // footprint distance's error, which grows with the band's reach: for K = 4, P = max(SV_COARSE_PX, w / 4 + 2) (#2765);
    // SV.coarsePx a test hook's)
    const w = Math.max(e.width, e.casing ? e.casing.width : 0, e.reach || 0);
    const mask = { width: 2 * (w / 2 + (SV.coarsePx ?? Math.max(SV_COARSE_PX, w / 4 + 2))) / SV_COARSE_K, alpha: 1, color: [1, 0, 0], tint: [0, 1, 0, 1] };
    if (GLR.drawInverse(Object.assign({}, arg, { edge: mask, coarse: 'make', coarseK: SV_COARSE_K, dist: null })) === 'drawn') return Object.assign({}, arg, { coarse: 'use' });
    if (GLR.inverseColdWaiting) scheduleWarm(interacting() ? 100 : 0);
    return arg;
  }
