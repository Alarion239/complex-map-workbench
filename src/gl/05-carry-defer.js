  // ---- the carried colour's layers, deferred: the colour once a pixel a layer ----
  // A layer of carryLayers draws every fragment behind the layer before it, each with the colour's whole chain, and the depth
  // test keeps the nearest after: a pixel the map folds over m times evaluates the chain m + (m - 1) + ... times. With defer,
  // a layer's fragments write their source points into a float target (CARRY_FS, uDefer 1: the key as the depth, as before,
  // no colour) and one pass over the layer (carryShade) evaluates dcolor(chainRange(sa)) for each covered pixel, once.
  // Off by default (the test hook __cmwSteps({ deferredColour: true }) turns it on). Known difference from the layers' own
  // colour: the shade pass takes its screen derivatives (dcolor's footprints) across a 2 x 2 quad of the layer's pixels, which
  // can hold different sheets, where a layer's own fragment has its triangle's, so pixels where sheets are dense show
  // whitened specks (mean 0.4 to 4 of 255 over a glide frame, the worst channel about 160).
  let deferOn = false, deferNow = false, deferBad = false, deferFrames = 0;
  // the source points' target of T (RG32F: sa itself, so the colour is the one the fragment would have had)
  function deferTarget(T) {
    if (T.src) return T.src;
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + KPOS_UNIT); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG32F, T.W, T.H);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const good = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    if (!good) { gl.deleteTexture(t); deferBad = true; return null; }
    return (T.src = t);
  }
  // -> the shade program of the frame's carried colour d {map, carry, dpr}, or null: the layers draw with their colour as before
  function deferProgram(d, T) {
    if (!d || !deferOn || deferBad || !rtOK || carryCauchyOn(d.carry) || !T.fbo) return null;
    const S = program('carryShade', d.map);
    return S && deferTarget(T) ? S : null;
  }
  // layer j's colour from its source points (the layer's depth, dep[j & 1], marks the pixels it covers)
  function deferShade(S, d, T, j) {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, null, 0);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T.col, 0, j);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    use(S, d.map);
    u1i(S, 'uGs', d.carry.s); u1i(S, 'uGt', d.carry.T); dcUniforms(S, d.carry, d.dpr || 1);
    gl.activeTexture(gl.TEXTURE0 + KPOS_UNIT); gl.bindTexture(gl.TEXTURE_2D, T.src); u1i(S, 'uDSrc', KPOS_UNIT);
    gl.activeTexture(gl.TEXTURE0 + KMIN_UNIT); gl.bindTexture(gl.TEXTURE_2D, T.dep[j & 1]); u1i(S, 'uDDep', KMIN_UNIT);
    gl.bindVertexArray(empty());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);
    // (the layers' programs declare these units' samplers: a texture left there that is attached would be a feedback loop)
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0 + KPOS_UNIT); gl.bindTexture(gl.TEXTURE_2D, null);
  }
