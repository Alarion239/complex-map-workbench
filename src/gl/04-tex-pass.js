  // ---------------- passes drawn into a float texture (the map caches, the carried grids' passes) ----------------
  // (maskRGB, maskA: the frame's write mask (writeMask))
  let rtFbo = null, maskRGB = true, maskA = true;
  // the colour write mask as last set: every pass sets it through colorMask, and a pass that changes it for a
  // while reads it back from here (gl.getParameter would wait on the GPU process); a new context's is all channels
  let cmNow = [true, true, true, true];
  function colorMask(r, g, b, a) { cmNow = [!!r, !!g, !!b, !!a]; gl.colorMask(r, g, b, a); }
  // the scissor box as last set, likewise: every pass sets it through setScissor, and scissorBox() reads it (a read of
  // SCISSOR_BOX waits for the GPU process too, #3183); the box a context starts with is read from GL once (scissorNow null)
  let scissorNow = null;
  function setScissor(x, y, w, h) { scissorNow = [x, y, w, h]; gl.scissor(x, y, w, h); }
  const scissorBox = () => scissorNow || (scissorNow = Array.from(gl.getParameter(gl.SCISSOR_BOX)));
  const RT_ZERO = new Float32Array(4);
  // draw() drawn into tex (W x H, its storage given) through rtFbo: blending, depth, culling and the scissor are off for
  // it and every channel is written, whatever write mask is set (a pass of the relief's layers writes depth alone, and a
  // copy's grids are made in it); then fbAfter is bound, and the pane's viewport, these switches and the write mask set
  // before it are restored
  function intoTex(tex, W, H, fbAfter, draw) {
    if (!rtFbo) rtFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const caps = [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST].filter((c) => gl.isEnabled(c));
    for (const c of caps) gl.disable(c);
    const mask = cmNow;
    colorMask(true, true, true, true);
    gl.viewport(0, 0, W, H);
    draw();
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbAfter);
    gl.viewport(vpX, vpY, fw, fh);
    for (const c of caps) gl.enable(c);
    colorMask(mask[0], mask[1], mask[2], mask[3]);
  }
  // The map-cache pass without transform feedback: count x instances points of program P (current, uniforms set),
  // each drawn as one pixel into its texel of tex (W x H, RG32F); the pane's framebuffer after it.
  // alloc false: tex already has W x H RG32F storage (a reused scratch texture)
  // (rgba: RGBA32F storage; clear: tex is cleared to 0 first, for a pass whose points with nothing to write are not
  // drawn, the fill's point pass)
  function runRT(P, vao, count, instances, tex, W, H, alloc = true, rgba = false, clear = false) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (alloc) gl.texImage2D(gl.TEXTURE_2D, 0, rgba ? gl.RGBA32F : gl.RG32F, W, H, 0, rgba ? gl.RGBA : gl.RG, gl.FLOAT, null);
    intoTex(tex, W, H, null, () => {
      u1i(P, 'uP', count); u1i(P, 'uRtW', W); u2f(P, 'uRtSz', W, H);
      if (clear) gl.clearBufferfv(gl.COLOR, 0, RT_ZERO);
      gl.bindVertexArray(vao);
      if (instances > 0) gl.drawArraysInstanced(gl.POINTS, 0, count, instances);
      else gl.drawArrays(gl.POINTS, 0, count);
      gl.bindVertexArray(null);
    });
  }
  // A fragment pass of the current program (QUAD_VS, its uniforms set) into tex, given W x H RGBA32F storage (as runTF
  // gives its texture each pass): one full-pane triangle, one pixel a texel; the framebuffer bound before it after it
  function runFrag(tex, W, H) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null);
    intoTex(tex, W, H, gl.getParameter(gl.FRAMEBUFFER_BINDING), () => {
      gl.bindVertexArray(empty());
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    });
  }
