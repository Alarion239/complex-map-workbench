  // ---- an inverse program's first draw ----
  // On a renderer that builds a draw's pipeline at its first use (llvmpipe: about 20 s for the first inverse program on a
  // cold shader cache, 1.5-3 s for the next), a program that has linked still has that build ahead of its first draw.
  // inverseCold(sts): how many of the programs of the states sts (drawInverse's arguments, as inverseWarmup counts them:
  // each state's program and its NEWT roots program) have linked and have never been drawn (P.warm unset: no frame and no
  // warm draw, warmInverse, has drawn them). A program drawn once is not counted, whatever its pipeline variants. Nothing
  // is started
  function inverseCold(sts) {
    let n = 0;
    if (!ok || lost) return n;
    for (const st of sts) {
      const { B, globe, extra } = invArgs(st, null);
      for (const pr of [invProgram(B, globe, false, extra, st.inv, st.offView), nrProgram(st, false)]) {
        const p = /** @type {any} */ (pr);
        if (p && p.state === 'ready' && !p.P.warm) n++;
      }
    }
    return n;
  }
