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
  // how many programs asked for their half-resolution pipelines (wantHalf, wantHalfSince, a refused half draw) and do
  // not have them yet: warmInverse(true) builds them; 0 while the upsample fails to link, as then nothing builds them
  const inverseHalfCold = () => {
    let n = 0;
    if (!ok || lost) return 0;
    for (const e of progs.values()) { if (e.name === 'invUp' && e.state === 'error') return 0; if (coarseHalfWanted(e)) n++; }
    return n;
  };
  // (a test hook's) every program without its half-size pipeline, as before the first glide asked for it: the next coarse draw is refused
  function coarseCold() { for (const e of progs.values()) { e.warmHalf = false; e.warmHalfWanted = false; } }
  // (a test switch's: GLR.stSkipTest({ farOff: true }) sets it, and every far candidate counts as a near one, IX_FAR_BEND)
  let stFarSlot = null;
  // the program P's coarse uniforms for a pass: cmake, a coarse draw; else a pass of an edge (staged) that reads the last one.
  // uIxKeepT: half the reach of the stroke that reads the walk a pass keeps (st.dist keep), 0 for any other pass, -1 off
  function coarseUniforms(P, st, staged, cmake) {
    u1f(P, 'uIxKeepT', stFarSlot && stFarSlot.off ? -1 : staged && st.dist && st.dist.keep ? (st.edge.reach || 0) / 2 : 0);
    const reads = st.coarse === 'use' && staged && !!coarseOf && coarseOf.fw === fw && coarseOf.fh === fh;
    u1i(P, 'uCoarse', cmake ? 1 : reads ? 2 : 0);
    u1i(P, 'uCoarseM', reads ? 5 : 0);
    // TEST-HOOK (dropped from the published page by build.py)
    u1i(P, 'uCoarseNoFlat', reads && stTest.noFlat ? 1 : 0);
    // TEST-HOOK
    if (!reads) return;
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
    // TEST-HOOK (dropped from the published page by build.py)
    if (coarseReach) coarseReachAdd(hw, hh);
    // TEST-HOOK
    coarseOf = { fw: w, fh: h, hw, hh };
    invCoarse++;
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (GLR.coarseReached(true): from then on, each coarse draw's texels and those its band reaches (red > 0, a non-linear
  // candidate's ixNearAll among them), read back as it ends; GLR.coarseReached() -> the list; false: off)
  let coarseReach = null;
  const coarseReachLog = (on) => { if (on === undefined) return coarseReach; coarseReach = on ? [] : null; return coarseReach; };
  function coarseReachAdd(hw, hh) {
    const px = new Uint8Array(hw * hh * 4), fb = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.FRAMEBUFFER, halfFbo); gl.readPixels(0, 0, hw, hh, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    let n = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i] > 0) n++;
    coarseReach.push({ texels: hw * hh, reached: n });
  }
  // TEST-HOOK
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
