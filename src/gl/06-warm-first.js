  // ---- an inverse program's first draw, fenced ----
  // On a renderer that builds a draw's pipeline at its first use (llvmpipe: about 20 s for the first inverse program on a
  // cold shader cache, 1.5-3 s for the next), a program that has linked still has that build ahead of it: its first draw
  // runs it on the GPU. firstDrawn(P) marks the program drawn (P.warm) and, the first time, puts a fence after that draw
  // (P.warmSync); firstDrawCold(P) is whether the program is still cold: never drawn, or its first draw's fence not yet
  // signalled (read with no wait; the fence is let go once it has)
  function firstDrawn(P) {
    P.warm = true;
    if (P.warmSync !== undefined) return;
    try {
      P.warmSync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    } catch (e) {
      P.warmSync = null;
    }
  }
  function firstDrawCold(P) {
    if (!P.warm) return true;
    const s = P.warmSync;
    if (!s) return false;
    // (a fence of a context since lost reads null, not unsignalled: let go, as one that has signalled)
    let unsignalled = false;
    try { unsignalled = gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.UNSIGNALED; } catch (e) { unsignalled = false; }
    if (unsignalled) return true;
    try { gl.deleteSync(s); } catch (e) { /* lost with its context */ }
    P.warmSync = null;
    return false;
  }
  // How many of the programs of the states sts (drawInverse's arguments, as inverseWarmup counts them: each state's
  // program and its NEWT roots program) have linked and are still cold (firstDrawCold): {undrawn, unfenced}, undrawn
  // never drawn, unfenced drawn with the first draw's fence not yet signalled. Nothing is started
  function inverseCold(sts) {
    const n = { undrawn: 0, unfenced: 0 };
    if (!ok || lost) return n;
    const add = (pr) => {
      if (!pr || pr.state !== 'ready' || !firstDrawCold(pr.P)) return;
      if (pr.P.warm) n.unfenced++;
      else n.undrawn++;
    };
    for (const st of sts) {
      const { B, globe, extra } = invArgs(st, null);
      add(/** @type {any} */ (invProgram(B, globe, false, extra, st.inv, st.offView)));
      add(/** @type {any} */ (nrProgram(st, false)));
    }
    return n;
  }
