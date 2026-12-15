  // ---- one pipeline variant warmed at a time: warmVariant(prog, st) ----
  // Where a program's GPU pipeline is compiled at its first draw in a pipeline state (llvmpipe: a JIT on the GPU process's
  // thread; Metal and Direct3D's drivers alike), the first frame that draws it in that state waits for the compile, in its
  // copy to the pane (blit's drawImage). warmVariant makes one such variant ahead of that frame: prog drawn once into one
  // pixel of st's target, in st's state, from an empty vertex array (its three vertices at one point, so nothing is
  // rasterised and no pixel changes), followed by a fence of its own (warmFence). The promise it answers settles once the
  // GPU has run the draw, so a caller that submits the next variant only then keeps one compile in flight, and a frame
  // that has to wait for the GPU waits for that one at most.
  // prog: a linked WebGLProgram, or an entry holding one as p (an inverse entry, progs' and the static programs' alike).
  // st: { target: null (the frame's drawing buffer, multisampled) or a WebGLFramebuffer (which fixes the format),
  //       mask: [r, g, b, a] the colour write mask (default all four), blend: false | true (the frames' own,
  //       ONE / ONE_MINUS_SRC_ALPHA, resetState) | [src, dst] | [srcRGB, dstRGB, srcA, dstA],
  //       instanced: one instance through drawArraysInstanced }
  // -> a promise of true (the GPU ran it), false (no context, a lost one, no program, or the fence cap reached).
  // The GL state it touched is put back as the frames expect it (resetState, all four colour channels, no scissor, the
  // drawing buffer bound and the frame's viewport).
  const WARM_FENCE_MS = 60000;
  let warmFenceCap = WARM_FENCE_MS, warmFenceStuck = false, warmFencePending = 0, warmVariants = 0, warmFenceCaps = 0;
  function warmVariant(prog, st = {}) {
    const p = prog && typeof prog === 'object' && 'p' in prog ? prog.p : prog;
    if (!ok || lost || !gl || !p) return Promise.resolve(false);
    try {
      gl.bindFramebuffer(gl.FRAMEBUFFER, st.target || null);
      gl.useProgram(p);
      resetState();
      if (st.blend === false) gl.disable(gl.BLEND);
      else if (Array.isArray(st.blend)) { if (st.blend.length === 4) gl.blendFuncSeparate(st.blend[0], st.blend[1], st.blend[2], st.blend[3]); else gl.blendFunc(st.blend[0], st.blend[1]); }
      const m = st.mask || [true, true, true, true];
      gl.colorMask(!!m[0], !!m[1], !!m[2], !!m[3]);
      gl.enable(gl.SCISSOR_TEST); setScissor(0, 0, 1, 1);
      gl.bindVertexArray(empty());
      if (st.instanced) gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, 1); else gl.drawArrays(gl.TRIANGLES, 0, 3);
    } finally {
      gl.bindVertexArray(null);
      gl.colorMask(true, true, true, true);
      gl.disable(gl.SCISSOR_TEST);
      resetState();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(vpX, vpY, fw, fh);
    }
    warmVariants++;
    return warmFence();
  }
  // a fence after the commands issued so far, polled between tasks (gpuDone's), never waited on: -> a promise of whether
  // the GPU ran them. A lost context settles it at once (the poll reads isContextLost); a fence still unsignalled after
  // warmFenceCap ms settles false with a warning, so a hung driver leaves neither the warm queue nor the frames deferred
  // behind it (warmPending) waiting for ever. warmPending(): whether a warm fence is pending
  function warmFence() {
    warmFencePending++;
    const t0 = performance.now();
    return (warmFenceStuck ? new Promise((res) => setTimeout(() => res(false), warmFenceCap)) : gpuDone(warmFenceCap)).then((done) => {
      warmFencePending--;
      if (!done && !lost && performance.now() - t0 >= warmFenceCap - 1) { warmFenceCaps++; console.warn(`GLR.warmFence: no signal after ${Math.round(warmFenceCap)} ms (a hung driver?); the warm-up goes on`); }
      return !!done && !lost;
    });
  }
  const warmPending = () => warmFencePending > 0;
  // TEST-HOOK (dropped from the published page by build.py)
  // (tests, on the api object's: the variants warmed and the fences pending and capped since the page opened;
  // warmFenceTest({ stuck, cap }): the fences after it never signal (a hung driver's) and settle at cap ms, which also
  // replaces WARM_FENCE_MS; {} puts both back)
  const warmStats = () => ({ variants: warmVariants, pending: warmFencePending, capped: warmFenceCaps, cap: warmFenceCap });
  const warmFenceTest = (o = {}) => { warmFenceStuck = !!o.stuck; warmFenceCap = o.cap > 0 ? +o.cap : WARM_FENCE_MS; };
  // TEST-HOOK
