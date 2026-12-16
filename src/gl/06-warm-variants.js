  // ---- one pipeline variant warmed: warmVariant(prog, st) ----
  // Where a program's GPU pipeline is compiled at its first draw in a pipeline state (llvmpipe: a JIT on the GPU process's
  // thread; Metal's and Direct3D's drivers alike), the first frame that draws it in that state waits for the compile, in
  // its copy to the pane (blit's drawImage). warmVariant makes one such variant ahead of that frame: prog drawn once into
  // one pixel of st's target, in st's state, from an empty vertex array (its three vertices at one point, so nothing is
  // rasterised and no pixel changes).
  // prog: a linked WebGLProgram, or an entry holding one as p (an inverse entry, progs' and the static programs' alike).
  // st: { target: null (the frame's drawing buffer) or a WebGLFramebuffer (which fixes the format), mask: [r, g, b, a] the
  //       colour write mask (default all four), blend: false | true (the frames' own, ONE / ONE_MINUS_SRC_ALPHA,
  //       resetState) | [src, dst] | [srcRGB, dstRGB, srcA, dstA], fence: false for a draw its caller fences itself }
  // -> a promise of true once the GPU has run the draw (gpuDone's fence; true at once with fence false), false with no
  // context, a lost one or no program. An inverse entry drawn into the drawing buffer is warm (e.warm), as warmInverse's
  // draw leaves it: a live frame draws it then, its pipeline in this state built.
  // The GL state it touched is put back as the frames expect it (resetState, all four colour channels, no scissor, the
  // drawing buffer bound and the frame's viewport).
  const WARM_VARIANT_MS = 60000;
  function warmVariant(prog, st = {}) {
    const p = prog && typeof prog === 'object' && 'p' in prog ? prog.p : prog;
    if (!ok || lost || !gl || !p) return Promise.resolve(false);
    try {
      gl.bindFramebuffer(gl.FRAMEBUFFER, st.target || null);
      gl.useProgram(p);
      resetState();
      const b = st.blend ?? true;
      if (b === false) gl.disable(gl.BLEND);
      else if (Array.isArray(b)) { if (b.length >= 4) gl.blendFuncSeparate(b[0], b[1], b[2], b[3]); else gl.blendFunc(b[0], b[1]); }
      const m = st.mask || [true, true, true, true];
      colorMask(m[0], m[1], m[2], m[3]);
      gl.enable(gl.SCISSOR_TEST); setScissor(0, 0, 1, 1);
      gl.bindVertexArray(empty());
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } finally {
      gl.bindVertexArray(null);
      colorMask(true, true, true, true);
      gl.disable(gl.SCISSOR_TEST);
      resetState();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(vpX, vpY, fw, fh);
    }
    if (prog !== p && prog.inv && !st.target) prog.warm = true;
    return st.fence === false ? Promise.resolve(true) : gpuDone(WARM_VARIANT_MS);
  }
  // a static program the warm-up draws (spec: { name }, DEFS' name), asked for as no pane's (offView): its link started
  // where it has not been, read where links are not run in the background (no KHR_parallel_shader_compile: at once) ->
  // the program once it has linked, else null
  const warmProg = (spec) => (ok && !lost && spec && DEFS[spec.name] && !DEFS[spec.name].chain ? getProg(spec.name, null, true, null, true) : null);
