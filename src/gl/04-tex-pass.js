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
  // The map cache's evaluation of mesh res at template size L (isMesh), or of lines res at template size L, into tex
  // (W x H RG32F; alloc: give it storage), one texel a point, TF_EMIT's layout (template point k of instance n at n * P
  // + k). tfRegion where floats can be drawn into is a fragment pass (TF_REGION_FS, uP negative for lines): units uMesh and
  // uTpl hold the mesh's (or the segments') and the template's textures for it, and get back what they held; any other
  // program (tfRegionPts, tfLine) is runRT's point pass
  function runPts(P, res, L, tex, W, H, alloc, isMesh) {
    const tpl = isMesh ? regionTemplate(L) : lineTemplate(L);
    if (P.name !== 'tfRegion') runRT(P, isMesh ? meshTFVAO(res, L) : lineTFVAO(res, L), tpl.P, res.n, tex, W, H, alloc);
    else {
      const mt = isMesh ? meshTexOf(res, W) : segTexOf(res, W), tt = tplTexOf(tpl), unit0 = gl.getParameter(gl.ACTIVE_TEXTURE), bound = [];
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (alloc) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, W, H, 0, gl.RG, gl.FLOAT, null);
      for (const [u, t] of [[SAMPLER_UNITS.uMesh, mt.tex], [SAMPLER_UNITS.uTpl, tt]]) { gl.activeTexture(gl.TEXTURE0 + u); bound.push([u, gl.getParameter(gl.TEXTURE_BINDING_2D)]); gl.bindTexture(gl.TEXTURE_2D, t); }
      intoTex(tex, W, H, null, () => {
        u1i(P, 'uP', isMesh ? tpl.P : -tpl.P); u1i(P, 'uRtW', W);
        gl.bindVertexArray(empty());
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
      });
      for (const [u, t] of bound) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); }
      gl.activeTexture(unit0);
    }
    // TEST-HOOK (dropped from the published page by build.py)
    // (test/steps_rt_pts_cmd.js) api._mcWords = []: each evaluation's program, L (lines': l and their L), instances, an
    // FNV-1a hash of its points' float32 words (x, y of the first P * n texels), read back, and its entry: a scratch one
    // (tmpEntry) or not
    if (api._mcWords) {
      const n = tpl.P * res.n, f = lwRead(tex, W, Math.ceil(n / W)), u = f && new Uint32Array(f.buffer);
      let h = 0x811c9dc5;
      for (let i = 0; u && i < n; i++) for (let c = 0; c < 2; c++) h = Math.imul(h ^ u[4 * i + c], 16777619) >>> 0;
      api._mcWords.push({ prog: P.name, L: isMesh ? L : 'l' + L, n: res.n, h: u ? h : null, via: res.tmp && [...res.tmp.values()].some((t) => t.tex === tex) ? 'tmp' : 'tf' });
    }
    // TEST-HOOK
  }
  // The fill's point pass of mesh res (fillPoints) into tex (W x H RGBA32F; alloc: give it storage), cleared first: P
  // points an instance, TF_EMIT's layout. fillPts where floats can be drawn into is a fragment pass (FILL_PTS_FS): units
  // uMesh and uSkipT hold the mesh's and skip's textures for it, and get back what they held; any other program
  // (fillPtsPts) is runRT's point pass on vao
  function runFill(P, res, vao, per, tex, W, H, alloc, skip) {
    if (P.name !== 'fillPts') runRT(P, vao, per, res.n, tex, W, H, alloc, true, true);
    else {
      const mt = meshTexOf(res, W), st = skipTexOf(skip, W), unit0 = gl.getParameter(gl.ACTIVE_TEXTURE), bound = [];
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (alloc) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null);
      for (const [u, t] of [[SAMPLER_UNITS.uMesh, mt.tex], [SAMPLER_UNITS.uSkipT, st]]) { gl.activeTexture(gl.TEXTURE0 + u); bound.push([u, gl.getParameter(gl.TEXTURE_BINDING_2D)]); gl.bindTexture(gl.TEXTURE_2D, t); }
      intoTex(tex, W, H, null, () => {
        u1i(P, 'uP', per); u1i(P, 'uRtW', W); u1i(P, 'uCount', per * res.n);
        gl.bindVertexArray(empty());
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
      });
      for (const [u, t] of bound) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); }
      gl.activeTexture(unit0);
    }
    // TEST-HOOK (dropped from the published page by build.py)
    // (test/steps_rt_pts_cmd.js) api._mcWords: the fill's runs as the map cache's evaluations (runPts), the four
    // words of each of the first P * n texels
    if (api._mcWords) {
      const n = per * res.n, f = lwRead(tex, W, Math.ceil(n / W)), u = f && new Uint32Array(f.buffer);
      let h = 0x811c9dc5;
      for (let i = 0; u && i < 4 * n; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0;
      api._mcWords.push({ prog: P.name, L: 'fill', n: res.n, h: u ? h : null, via: 'fill' });
    }
    // TEST-HOOK
  }
  // a skip buffer's flags (createSkip, setSkip: one float an instance) as an R32F texture W wide (the target's), row by
  // row, made once a skip and uploaded again when its flags or W change (skip.ver); freed with its mesh (destroy)
  function skipTexOf(skip, W) {
    if (skip.tex && skip.texVer === skip.ver && skip.texW === W) return skip.tex;
    const n = skip.flags.length, H = Math.max(1, Math.ceil(n / W)), d = new Float32Array(W * H);
    d.set(skip.flags);
    if (!skip.tex) skip.tex = floatTex();
    gl.bindTexture(gl.TEXTURE_2D, skip.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, W, H, 0, gl.RED, gl.FLOAT, d);
    skip.texVer = skip.ver; skip.texW = W;
    return skip.tex;
  }
  // a mesh's triangles (createMesh's instances: aAB, aC, six floats each) as an RGBA32F texture, two texels an instance,
  // row by row, W wide (the target's: the passes index both by uRtW; every target of a context is as wide, and a mesh
  // dies with its context), made once a mesh (res.ptsTex, freed by destroy) from the instances createMesh keeps for it
  // (res.inst, let go once the texture holds them)
  function meshTexOf(res, W) {
    if (res.ptsTex) return res.ptsTex;
    const n = res.n, H = Math.max(1, Math.ceil((2 * n) / W)), d = new Float32Array(W * H * 4);
    for (let k = 0; k < n; k++) for (let c = 0; c < 6; c++) d[8 * k + c] = res.inst[6 * k + c];
    res.inst = null;
    const tex = floatTex();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, d);
    return (res.ptsTex = { tex, W });
  }
  // lines' segments (createLines's: P0.xy, P1.xy, the first four of each instance's LSTRIDE floats) as an RGBA32F
  // texture, one texel an instance, row by row, W wide (the target's, as meshTexOf), made once a resource (res.ptsTex,
  // freed by destroy) from the segments createLines keeps (res.src), or, once the chain has let them go, its buffer's
  function segTexOf(res, W) {
    if (res.ptsTex) return res.ptsTex;
    const n = res.n, H = Math.max(1, Math.ceil(n / W)), d = new Float32Array(W * H * 4);
    let src = res.src;
    if (!src) { src = new Float32Array(n * LSTRIDE); gl.bindBuffer(gl.ARRAY_BUFFER, res.buf); gl.getBufferSubData(gl.ARRAY_BUFFER, 0, src); }
    for (let k = 0; k < n; k++) for (let c = 0; c < 4; c++) d[4 * k + c] = src[LSTRIDE * k + c];
    const tex = floatTex();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, d);
    return (res.ptsTex = { tex, W });
  }
  // a template's points (regionTemplate's, x, y each; lineTemplate's, t, 0) as a P x 1 RG32F texture, made once a template
  function tplTexOf(tpl) {
    if (tpl.ptsTex) return tpl.ptsTex;
    const tex = floatTex();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, tpl.P, 1, 0, gl.RG, gl.FLOAT, tpl.ptsData);
    return (tpl.ptsTex = tex);
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_rt_pts_cmd.js) tfRegionPts and fillPtsPts: the map cache's and the fill's point passes whatever rtOK
  // (TF_REGION_VS's, FILL_PTS_VS's), which tfRegionName and fillPtsName give while api._lw.rtPts is set, with tfLine
  // for the lines' cache: the passes to compare the fragment passes with
  DEFS.tfRegionPts = { chain: true, vs: () => TF_REGION_VS(true), fs: () => RT_FS, tf: 'rt' };
  DEFS.fillPtsPts = { chain: true, sheet: true, vs: () => FILL_PTS_VS, fs: () => RT4_FS, tf: 'rt' };
  // TEST-HOOK
  // the fill's point pass's program name: fillPts
  function fillPtsName() {
    // TEST-HOOK (dropped from the published page by build.py)
    if (api._lw && api._lw.rtPts) return 'fillPtsPts';
    // TEST-HOOK
    return 'fillPts';
  }
  // the map cache's program for a mesh (isMesh) or lines: tfRegion, but tfLine for lines where floats cannot be
  // drawn into (transform feedback: tfRegion's fragment pass has no target there) and where links are slow
  // (slowLinks, #3926: there tfRegion in mode 0 is linked only for a scene whose frames draw its region fills,
  // svPrestartMaps, so the lines keep a program of their own)
  const tfName = (isMesh) => (isMesh || (rtOK && !slowLinks()) ? 'tfRegion' : 'tfLine');
  // the program the map cache evaluates with: tfName's
  function tfRegionName(isMesh) {
    // TEST-HOOK (dropped from the published page by build.py)
    if (api._lw && api._lw.rtPts) return isMesh ? 'tfRegionPts' : 'tfLine';
    // TEST-HOOK
    return tfName(isMesh);
  }
