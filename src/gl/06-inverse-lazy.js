  // ---- the carried colour's lazy variant, an upgrade made at rest (IX_LAZY, #3623) ----
  // The lazy variant is an upgrade (#3623): its larger shader's first draw is a slower pipeline build, so a carried key
  // (carryBase) draws eagerly until warmLazy has linked and first-drawn the lazy variant of each of its eager programs
  // (lazyOn), at a quiet moment the app picks after the page is ready. extra.lazy: warmLazy's own ask for that variant.
  // The whole plane's variant alone (Everywhere): under Inside regions a pixel shades one candidate at most, so the
  // lazy variant's bookkeeping would cost it about 3 % (#3402, 7870708022)
  let lazyShade = true, lazyDraws = 0;
  // the id of inverse program (inv, B, globe) with the carried variant extra, under the formula bundle of the shapes packed
  // last: invProgram's key, and the one its readers ask by
  const invIdFor = (inv, B, globe, extra) => invProgKey(inv, B, globe, extraKey(extra) + (pack ? pack.formsKey : ''));
  const lazyOn = new Set();
  const carryBase = (extra) => carryVar(extra) + (extra.lean ? 'lean' : '') + ':' + cur.key;
  const lazyOf = (extra) => lazyShade && !extra.staged && !!extra.whole && (!!extra.lazy || lazyOn.has(carryBase(extra)));
  // the lazy variants of the current chain's carried programs that draw eagerly, linked off the panes (offView: a landing
  // redraws nothing), then each given its first draw, and its half-resolution one where the eager program has it, as
  // warmInverse does. Only programs a pane has drawn have one: a program linked for no pane yet (e.offView, the scope not
  // shown's warm-up) has no lazy variant until a pane draws it. A carried key draws lazily once each of its eager programs
  // that a pane has drawn has its lazy variant (lazyOn). The app calls it at rest after the page is ready, so no glide
  // changes variant before its end. -> how many keys still wait for a link
  function warmLazy() {
    if (!ok || lost || !lazyShade) return 0;
    const seen = new Set(), wait = new Set(), bad = new Set(), was = lazyGlState();
    try { lazyWarmAll(seen, wait, bad); } finally { lazyGlState(was); }
    for (const b of seen) if (!wait.has(b) && !bad.has(b)) lazyOn.add(b);
    return wait.size;
  }
  // (warmLazy leaves the GL state as it found it, as GLR.warmColorPlot does: no frame follows it to set its own; the blend
  // function is the frames' own, ONE, ONE_MINUS_SRC_ALPHA): no argument, the state read; was, that state put back
  function lazyGlState(was) {
    const on = [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.POLYGON_OFFSET_FILL, gl.SCISSOR_TEST], P = (n) => gl.getParameter(n);
    if (!was) {
      return { prog: P(gl.CURRENT_PROGRAM), vao: P(gl.VERTEX_ARRAY_BINDING), on: on.map((c) => gl.isEnabled(c)),
        fb: P(gl.FRAMEBUFFER_BINDING), vp: Array.from(P(gl.VIEWPORT)), box: scissorBox().slice(), depth: P(gl.DEPTH_WRITEMASK) };
    }
    on.forEach((c, i) => { if (was.on[i]) gl.enable(c); else gl.disable(c); });
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(was.depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, was.fb); gl.viewport(was.vp[0], was.vp[1], was.vp[2], was.vp[3]);
    setScissor(was.box[0], was.box[1], was.box[2], was.box[3]);
    gl.bindVertexArray(was.vao); gl.useProgram(was.prog);
    return was;
  }
  function lazyWarmAll(seen, wait, bad) {
    for (const e of [...progs.values()]) {
      const z = e.lz;
      if (!z || z.lazy || !z.extra.whole || e.chainKey !== cur.key || e.state === 'error' || e.offView) continue;
      const base = carryBase(z.extra);
      if (lazyOn.has(base)) continue;
      seen.add(base);
      const ask = Object.assign({}, z.extra, { lazy: true });
      const pr = e.state === 'ready' ? invProgram(z.B, z.globe, true, ask, z.invOv, true) : { state: 'pending' };
      if (pr.state !== 'ready') { (pr.state === 'pending' ? wait : bad).add(base); continue; }
      if (!pr.P.warm) { warmDraw(pr.P, false); pr.P.warm = true; }
      if (e.warmHalf && !pr.P.warmHalf && warmUpsample()) { warmDraw(pr.P, true); pr.P.warmHalf = true; }
    }
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (tests, #3937) the program id inverse state st names under the shapes packed last, as inverseWarmup reads it:
  // the id Play's gauge counts, for a row that compares it with the ids a frame draws
  function invIdOf(st) {
    const { B, globe, extra } = invArgs(st, null);
    const info = st.inv && cur.info ? Object.assign({}, cur.info, { inverse: st.inv }) : cur.info;
    const inv = info && info.inverse;
    return inv && inv.ok ? invIdFor(inv, B, globe, extra) : null;
  }
  // TEST-HOOK
