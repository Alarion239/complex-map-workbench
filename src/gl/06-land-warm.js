  // ---------------- the Landscape's warm frame (a part of the Landscape's draw, 06-draws-3d.js) ----------------
  // GLR.drawLandWarm(st): drawLandscape's frame st drawn once into the GL canvas, so its programs' first draws (which build
  // their pipelines) are made at rest, before a glide needs them (the steps view's svWarmLand). It draws on grids of its own:
  // the carried grids (landC, landPP's slots, landCopies' sets) and the sheets' (landS) stand aside for fresh ones during
  // the frame and come back after it, and the fresh ones are freed. It is not refined (refine false: no levels pass, no
  // still wait, no redraw asked for), and the records the frame writes for the screen are put back as they were: the
  // pane's draw time and chain (landPane), the carried refinement's pending flag, the jump rule, the frame's pending and
  // refining flags. The floor's outlines are drawn with no cache key, so drawLines evaluates them in each line
  // resource's scratch slot (tmpEntry), with the same programs, and the map cache's entries (tfEntry, a few a resource,
  // the oldest out first) stay the glide's. A carried frame whose programs are not ready draws nothing (it would draw
  // its stand-in, or plane s's own surface into the rest grids' cache). -> drawLandscape's info, or null
  function drawLandWarm(st) {
    if (!ok || (st.carry && !carryReady(st.carry.map))) return null;
    const keep = { c: landC, s: landS, pp: landPP.splice(0), copies: landCopies.splice(0), jump: carryJump, t: landPane.t, key: landPane.key, pending: carryRfStats.pending, fp: framePending, fr: frameRefining };
    landC = landS = null;
    try {
      return drawLandscape(Object.assign({}, st, { refine: false, outlines: (st.outlines || []).map((o) => o && Object.assign({}, o, { cacheKey: null })) }));
    } finally {
      const free = (o) => {
        if (!o) return;
        if (o.box) { free(o.box); o.pp.forEach(free); return; }
        for (const t of [o.tex1, o.tex2]) if (t) gl.deleteTexture(t);
        rfFree(o); freeScratch(o);
      };
      for (const o of [landC, landS, ...landPP, ...landCopies]) free(o);
      landC = keep.c; landS = keep.s;
      landPP.splice(0, landPP.length, ...keep.pp); landCopies.splice(0, landCopies.length, ...keep.copies);
      carryJump = keep.jump; landPane.t = keep.t; landPane.key = keep.key; carryRfStats.pending = keep.pending;
      framePending = keep.fp; frameRefining = keep.fr;
    }
  }
