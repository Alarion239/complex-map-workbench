  // ---------------- the Landscape's warm frame (a part of the Landscape's draw, 06-draws-3d.js) ----------------
  // GLR.drawLandWarm(st): drawLandscape's frame st drawn once into the GL canvas, so its programs' first draws (which build
  // their pipelines) are made at rest, before a glide needs them (the steps view's svWarmLand). It draws on grids of its own:
  // the carried grids (landC, landPP's slots, landCopies' sets) and the sheets' (landS) stand aside for fresh ones during
  // the frame and come back after it, and the fresh ones are freed. It is not refined (refine false: no levels pass, no
  // still wait, no redraw asked for), and the records the frame writes for the screen are put back as they were: the
  // pane's draw time and chain (landPane), the carried refinement's pending flag and its still wait's call (carryRfAgain),
  // the jump rule, the frame's pending and refining flags. The copies' cull (landCull) then holds no pieces: the frame's
  // were its own grids, freed, and the rest frame's flags are drawn again by the next carried frame (GLR.landCull reads
  // none until then). Where floats can be drawn into (rtOK) the floor's outlines are drawn with no cache key, so drawLines
  // evaluates them in each line resource's scratch slot (tmpEntry), with the programs the glide draws them with (tfLine,
  // lineFC), and the map cache's entries (tfEntry, a few a resource, the oldest out first) stay the glide's. Elsewhere
  // there is no scratch slot (drawLines would take lineFM, which the glide never draws), so they keep their key, and the
  // warm frame's entry takes a place in the map cache as a glide frame's would. A carried frame whose programs are not
  // ready draws nothing (it would draw its stand-in, or plane s's own surface into the rest grids' cache). ->
  // drawLandscape's info, or null
  function drawLandWarm(st) {
    if (!ok || (st.carry && !carryReady(st.carry.map))) return null;
    const keep = { c: landC, s: landS, pp: landPP.splice(0), copies: landCopies.splice(0), jump: carryJump, t: landPane.t, key: landPane.key, pending: carryRfStats.pending, again: carryRfAgain, fp: framePending, fr: frameRefining };
    landC = landS = null;
    try {
      return drawLandscape(Object.assign({}, st, { refine: false, outlines: (st.outlines || []).map((o) => o && Object.assign({}, o, { cacheKey: rtOK ? null : o.cacheKey })) }));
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
      carryJump = keep.jump;
      landPane.t = keep.t;
      landPane.key = keep.key;
      carryRfStats.pending = keep.pending;
      carryRfAgain = keep.again;
      framePending = keep.fp; frameRefining = keep.fr;
      cullDrop();
    }
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // GLR.mapCacheKeys(): the map cache's entries' keys (tfEntry's and the stand-ins'), least recently used first
  function mapCacheKeys() { return [...cacheAll.keys()].map((e) => e.key); }
  // TEST-HOOK
