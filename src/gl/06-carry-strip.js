  // ---------------- the carried colour's strips along a cut's lips: the program and the draw (03-carry-strip.js) ----------------
  DEFS.carryStrip = { chain: true, vs: () => CARRY_STRIP_VS(), fs: () => UTIL + DCOLOR + CARRY_STRIP_FS() };
  // The strips of one sheet's carried meshes (svCarryStrip): st { map, view, dpr, carry (svCarryStyle's), key (the sheet
  // key, as the meshes'), th (the source cut's angle, radians), r: [r0, r1] (the lip's |z|), n (segments a lip), lim (the
  // longest segment's place, device px), depth (carryDraw's: the strips share the meshes' depth, after them, so a strip's
  // fragment is kept only where its point is in front of what the sheet's meshes drew there), sides (the lips drawn, by
  // uStripSide: both, [1, -1], when left out), band (side -> the device px about the lip's image a lip's strip is kept within, 0:
  // the whole quad: uStripBand), aa (the seam's pixels by the strip's cover: in a layer its alpha, which the layers' composite
  // reads, CARRY_LAYERS_FS; drawn into the frame, blended over it) }. False while the program links
  function drawCarryStrip(st) {
    const P = program('carryStrip', st.map);
    if (!P) return false;
    const k = st.key && st.key.win && (peelOn || resOn || gl.getParameter(gl.FRAMEBUFFER_BINDING) === null) ? st.key : null;
    use(P, st.map);
    view2D(P, st.view, st.dpr || 1, null);
    keyUniforms(P, k);
    u1i(P, 'uGs', st.carry.s); u1i(P, 'uGt', st.carry.T); dcUniforms(P, st.carry, st.dpr || 1);
    u1f(P, 'uStripTh', st.th); u2f(P, 'uStripR', st.r[0], st.r[1]); u1i(P, 'uStripN', st.n); u1f(P, 'uStripLim', st.lim);
    gl.bindVertexArray(empty());
    carryDraw(k, st.depth, () => {
      const blend = st.aa && !peelOn;
      if (blend) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
      // (the frame's blend is premultiplied over, which the draws after the strip find again; carryDraw re-enables it)
      try { for (const side of st.sides || [1, -1]) { u1f(P, 'uStripSide', st.aa ? 2 * side : side); u1f(P, 'uStripBand', st.band ? st.band(side) : 0); gl.drawArrays(gl.TRIANGLES, 0, 6 * st.n); } } finally { if (blend) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    });
    gl.bindVertexArray(null);
    return true;
  }
  // the meshes' yield to the strips (LIP_YIELD_AT) of program Q: lip { th (the cut's angle, radians), sides (uLipYield.z's
  // bits), px (the width, device px) }, or none
  function lipUniforms(Q, lip) {
    if (lip && lip.sides) u4f(Q, 'uLipYield', Math.cos(lip.th), Math.sin(lip.th), lip.sides, lip.px);
    else u4f(Q, 'uLipYield', 0, 0, 0, 0);
  }
