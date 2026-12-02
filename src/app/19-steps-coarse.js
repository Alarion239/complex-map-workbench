  // ---------------- the band of a region pulled back, drawn by a coarse mask and a pass over the pixels it reaches ----------------
  // A pulled-back region's band (svStagedLayer, and the strokes of the plane the glide reaches) is one full-size inverse pass per
  // region: the pass walks the tiling's inverse chain at every pixel, though the band is a few pixels wide. Drawn at a fraction of the
  // size (GLR.drawInverse's coarse 'make': SV_COARSE_K times smaller each way, the band widened by SV_COARSE_PX full px (its width in coarse px) so that any pixel
  // of the full-size band is within reach of a texel that has it) it says where the band can be, and the pass at full size ('use')
  // walks only those pixels: elsewhere it is the region's fill from the coarse draw, so the band keeps the rest picture's
  // sharpness. A program whose half-size pipeline is not built yet draws the band whole, and is warmed at a quiet moment
  // (scheduleWarm); SV.coarse false (a test hook's) draws every band whole
  const SV_COARSE_K = 4, SV_COARSE_PX = 8;
  // whether the bands of pane's frame are drawn by the mask: not in a half-resolution pane (svHalfPane's), which is small already
  const svCoarseOn = (pane) => SV.coarse !== false && !pane.half;
  // arg (GLR.drawInverse's) of a region's band with the coarse draw made first, when on: -> arg, as a 'use' draw if it was made
  function svCoarseBand(on, arg) {
    const e = arg.edge;
    if (!on || !e) return arg;
    // (the coarse draw measures the band in its own pixels: the half width in full px plus SV_COARSE_PX, over SV_COARSE_K, is its width)
    const mask = { width: 2 * (Math.max(e.width, e.casing ? e.casing.width : 0) / 2 + SV_COARSE_PX) / SV_COARSE_K, alpha: 1, color: [1, 0, 0], tint: [0, 1, 0, 1] };
    if (GLR.drawInverse(Object.assign({}, arg, { edge: mask, coarse: 'make', coarseK: SV_COARSE_K })) === 'drawn') return Object.assign({}, arg, { coarse: 'use' });
    if (GLR.inverseColdWaiting) scheduleWarm(interacting() ? 100 : 0);
    return arg;
  }
