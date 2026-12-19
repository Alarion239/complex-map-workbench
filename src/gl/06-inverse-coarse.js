  // ---- a coarse draw of an edge-only pass (drawInverse's st.coarse) ----
  // st.coarse 'make': the pass into the half target at 1 / st.coarseK of the frame's size, with no upsample after it: its red is the
  // band's reach (uCoarse 1: a pixel with a non-linear candidate included) and its green the fill. st.coarse 'use': the pass at
  // the frame's size reads that draw (uCoarse 2) and walks only the pixels the band can reach. coarseOf: the frame and target sizes
  // of the last coarse draw (a 'use' draw of another frame size draws whole), invCoarse: the coarse draws made (tests)
  let coarseOf = null, invCoarse = 0;
  // whether a coarse draw is refused now: the program has no half-size pipeline yet (the program asks for it, GLR.warmInverse builds
  // it at a quiet moment) or the pass is scissored
  function coarseRefused(P, st) {
    if (!P.warmHalf) P.warmHalfWanted = true;
    return !P.warmHalf || !!st.scissor;
  }
  // a program that asked for its half-size pipeline and is not a chain's own (warmable): warmed for that pipeline alone
  const coarseHalfWanted = (e) => !!e.warmHalfWanted && !e.warmHalf && !!e.p && e.state === 'ready';
  // (a test hook's) every program without its half-size pipeline, as before the first glide asked for it: the next coarse draw is refused
  function coarseCold() { for (const e of progs.values()) { e.warmHalf = false; e.warmHalfWanted = false; } }
  // the program P's coarse uniforms for a pass: cmake, a coarse draw (a walk cull's with st.walkCull); else a pass of an edge
  // (staged) or a culled pass (cull) that reads the last one
  function coarseUniforms(P, st, staged, cmake, cull) {
    const reads = ((st.coarse === 'use' && staged) || cull) && !!coarseOf && coarseOf.fw === fw && coarseOf.fh === fh;
    u1i(P, 'uCoarse', cmake ? (st.walkCull ? 5 : 1) : reads ? (cull ? 6 : 2) : 0);
    u1i(P, 'uCoarseM', reads || P.loc.uWalkCut ? 5 : 0);
    if (cmake && st.walkCull) u1f(P, 'uWalkCut', 0.5 - walkCullM);
    if (reads && cull) invWalkCull++;
    if (!reads) { walkCullStill(P); return; }
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, halfTex);
    u2f(P, 'uCoarseSz', coarseOf.hw / halfW, coarseOf.hh / halfH);
  }
  // (the caller's colour write mask and blending, an alpha-only mask pass's among them, are not the coarse draw's: all four channels, as drawn)
  let coarseState = null;
  function coarseBind(hw, hh, P) {
    coarseState = { mask: cmNow, blend: gl.isEnabled(gl.BLEND) };
    colorMask(true, true, true, true);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, halfTarget(hw, hh));
    gl.viewport(0, 0, hw, hh);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    u4f(P, 'uVp', 0, 0, hw, hh);
  }
  // the frame's target, viewport and scissor back after a coarse draw
  function coarseDone(w, h, hw, hh, scOn, prevSc) {
    colorMask(...coarseState.mask);
    if (coarseState.blend) gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(vpX, vpY, w, h);
    if (scOn) { gl.enable(gl.SCISSOR_TEST); setScissor(...prevSc); }
    coarseOf = { fw: w, fh: h, hw, hh };
    invCoarse++;
  }
  // ---- the carried colour pass under Inside regions, culled by a coarse draw (#3892) ----
  // A carried colour pass that is not the whole plane's walks every pixel of the pane, though under Inside regions most hold
  // no region. A coarse draw of the same walk first (st.coarse 'make' with st.walkCull, WALK_CULL_K times smaller each way)
  // marks the texels where a candidate's coverage before the clamp passes 0.5 - walkCullM (walkCullM in coarse px); the pass
  // then walks only the pixels with a marked texel less than a texel from them along both axes (its four samples half a texel
  // about the pixel) and draws none at the others, as its walk does there (02-glsl-inverse.js, uCoarse 5 and 6). A pixel is
  // covered where min(s, lvl) > -0.5 px for one of its candidates, both distances in the draw's own px; the nearest texel
  // centre, always sampled, lies within 0.53 coarse px of the pixel, so a margin of 0.66 reaches the pixel from that texel
  // alone (1: twice the largest need a glide's frames showed, #3892). Not culled: a scissored, staged,
  // half-resolution, saturated, REPT or globe draw, an edge's. A program without its half-size pipeline draws whole, and
  // the cull does not ask for that pipeline: the half-resolution frames and the steps view's jobs do (wantHalf,
  // wantHalfSince), whose warm the Play gate counts, so a first visit and a first press wait for nothing new (#3892).
  // walkCullOn false (GLR.setWalkCull: the kill switch, and the tests' frames drawn whole) walks every pixel,
  // GLR.setWalkCull's m sets walkCullM; invWalkCull: the culled draws (tests)
  let walkCullOn = true, walkCullM = 1, invWalkCull = 0;
  // A culled pass reads its coarse draw on unit 5, and a software renderer (llvmpipe) builds its program again for a texture there that
  // the program's other draws did not have: some seconds a 60 KB program, in the first glide's frame or a first visit's (#3892). So
  // every draw of a program that can cull, its warm draw's too (warmDraw), holds a texture of the same kind there: the coarse draw's
  // own when it reads it, else walkCullTex, 1 x 1 (a coarse draw, which draws into halfTex, never reads it)
  let walkCullTex = null;
  function walkCullStill(P) {
    if (!P.loc.uWalkCut) return;
    if (!walkCullTex) {
      walkCullTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, walkCullTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    u1i(P, 'uCoarseM', 5);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, walkCullTex);
  }
  const WALK_CULL_K = 4;
  const walkCullWants = (st, extra, staged, globe, isRept, half, sat) => walkCullOn && !!extra && !!extra.carry && !extra.whole
    && !staged && !globe && !isRept && !half && !sat && !st.scissor && !st.coarse && !st.halfPre && !st.edge;
  // ---- one walk for two looks of a shape's band (drawInverse's st.dist) ----
  // st.dist {keep}: the pass walks once into the float target distTex (uEdgeOnly 2: each pixel's nearest boundary and deepest fill),
  // draws its own band from it (uCoarse 3) and keeps it with the walk it came from (distOf, until the frame's end); st.dist {use}: a
  // later draw of the same walk (the same shape, plane, view, size, plan objects and look's opacities, and a glide's ties: tieW,
  // tieRot) draws its band from that target alone, and any other walks its band itself. So do a dashed band (its line on or off by
  // each candidate's arc), a scissored, half-size, saturating, REPT or globe draw, and a renderer that cannot draw into a float
  // target (rtOK, the target's completeness; GLR.setBandWalkTarget(false) as if it could not, for tests). The target is on texture
  // unit 6 only for its own draw (distDone unbinds it: a NEWT program samples unit 6 too). The target is RG32F, 8 bytes a pixel of
  // the frame: a half float would round a distance near the band by up to 1/256 px, a level of the band's coverage. A pixel with
  // a rough candidate (#2898: its band and fill in their own bucket) holds the kept walk's own look instead, marked negative
  // (02-glsl-inverse.js, uEdgeOnly 2); a use walks it (uCoarse 4). distKeeps, distUses: the draws each way (tests)
  let distTex = null, distFbo = null, distW = 0, distH = 0, distOf = null, distKeeps = 0, distUses = 0, distOK = true, distOn = true;
  // -> the target's framebuffer at w x h, or null when it is not complete
  function distTarget(w, h) {
    if (!distFbo || distW !== w || distH !== h) {
      if (distTex) gl.deleteTexture(distTex);
      if (distFbo) gl.deleteFramebuffer(distFbo);
      distW = w; distH = h; distOf = null;
      distTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, distTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, w, h, 0, gl.RG, gl.FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      distFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, distFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, distTex, 0);
      distOK = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, null);
    }
    return distOK && distOn ? distFbo : null;
  }
  // the target freed (GLR.bandWalkFree: the pane resized, the steps view off the plane), or forgotten with its context (del false); the
  // next kept walk makes it again
  function distFree(del = true) {
    if (del && distTex) gl.deleteTexture(distTex);
    if (del && distFbo) gl.deleteFramebuffer(distFbo);
    distTex = distFbo = distOf = null; distW = distH = 0; distOK = true;
  }
  // the walk a band of draw st is drawn from, to compare a kept one with
  const distSig = (st, rec, fw, fh) => [st.shape, rec.stage, st.view.cx, st.view.cy, st.view.s, st.dpr, fw, fh, st.map, st.plan, st.prep, st.inv, st.carry && st.carry.s, st.nr, st.grow, st.look && st.look.alpha, st.look && st.look.alphaOwn, st.tieW || 0, st.tieRot ? st.tieRot.join() : ''];
  // whether draw st (GLR.drawInverse's) would find the walk kept as its own: GLR.bandWalkHas, so a band that would not draws its mask first
  const distHas = (st) => { const rec = pack && pack.recs.get(st.shapeId ?? (st.shape && st.shape.id)); return !!(rec && distOf) && distSig(st, rec, fw, fh).every((x, i) => x === distOf[i]); };
  // before draw st's pass (program P, uniforms set, at uVp vp): its walk into distTex when it keeps one, and the band from distTex
  // (uCoarse 3 for its own band, 4 for another look, which walks the pixels the keep marked) when it has one of its walk
  // -> whether the pass draws from distTex
  function distPass(P, st, rec, fw, fh, vp) {
    const sig = distSig(st, rec, fw, fh);
    if (st.dist.keep) {
      const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING), view = gl.getParameter(gl.VIEWPORT), mask = cmNow, blend = gl.isEnabled(gl.BLEND);
      const target = distTarget(fw, fh);
      if (!target) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); distOf = null; return false; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, fw, fh); colorMask(true, true, true, true); gl.disable(gl.BLEND);
      u4f(P, 'uVp', 0, 0, fw, fh); u1i(P, 'uEdgeOnly', 2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(...view); colorMask(...mask); if (blend) gl.enable(gl.BLEND);
      u4f(P, 'uVp', ...vp); u1i(P, 'uEdgeOnly', 1);
      distOf = sig; distKeeps++;
    } else if (!distOf || sig.some((x, i) => x !== distOf[i])) return false;
    else distUses++;
    u1i(P, 'uCoarse', st.dist.keep ? 3 : 4); u1i(P, 'uCoarseM', 6);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, distTex);
    return true;
  }
  // the kept walk's target read back (tests): its pixels marked (a rough candidate's: negative) and all of them
  function distMarked() {
    if (!distTex || !distOK) return null;
    const px = new Float32Array(distW * distH * 4), fb = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.FRAMEBUFFER, distFbo); gl.readPixels(0, 0, distW, distH, gl.RGBA, gl.FLOAT, px); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    let n = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i] < 0) n++;
    return { marked: n, px: distW * distH };
  }
  // after a pass that drew from the target (distPass true): unit 6 free again
  function distDone() { gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, null); }
