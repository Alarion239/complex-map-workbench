  // ---------------- the Landscape's warm frame (a part of the Landscape's draw, 06-draws-3d.js) ----------------
  // GLR.drawLandWarm(st): drawLandscape's frame st drawn once into the GL canvas, so its programs' first draws (which build
  // their pipelines) are made at rest, before a glide needs them (the steps view's svWarmLand). It draws on grids of its own:
  // the carried grids (landC, landPP's slots, landCopies' sets) and the sheets' (landS) stand aside for fresh ones during
  // the frame and come back after it, and the fresh ones are freed. It is not refined (refine false: no levels pass, no
  // still wait, no redraw asked for), and the records the frame writes for the screen are put back as they were: the
  // pane's draw time and chain (landPane), the carried refinement's pending flag, the jump rule, the frame's pending and
  // refining flags. A carried frame whose programs are not ready draws nothing (it would draw its stand-in, or plane s's
  // own surface into the rest grids' cache). -> drawLandscape's info, or null
  function drawLandWarm(st) {
    if (!ok || (st.carry && !carryReady(st.carry.map))) return null;
    const keep = { c: landC, s: landS, pp: landPP.splice(0), copies: landCopies.splice(0), jump: carryJump, t: landPane.t, key: landPane.key, pending: carryRfStats.pending, fp: framePending, fr: frameRefining };
    landC = landS = null;
    try {
      return drawLandscape(Object.assign({}, st, { refine: false }));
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
  // a landscape record's GPU objects freed: its refinement's, read-back's and scratch textures (rfFree), its heights,
  // normals and edges
  function landFree(l) {
    rfFree(l);
    for (const t of [l.tex1, l.tex2, ...l.edges]) gl.deleteTexture(t);
  }
  // ---------------- a play's target built ahead (#3483) ----------------
  // GLR.landAhead(st): one pass of plane b's frame at rest (st, render3D's for plane b, the play's target) made into a
  // record of its own, landAheadRec { key, N, step, done, land }, beside the pane's (lands): the heights, each edge pass,
  // the normals (landHeights' passes), then the levels' pass strip by strip and its fence (landRefine's strip). Nothing is
  // drawn, the pane's record is not touched, and the GL state the pass sets is put back (glKept). When the frame on plane
  // b asks landHeights for those heights, a whole record is taken as the pane's (landAheadTake: the pane's old one freed,
  // so two of a grid size are held at most) and the arrival frame reads the levels and builds the refinement's groups
  // from them; a record not whole by then is dropped and the frame builds its own, as with none. Another key (another
  // target, heights or camera), GLR.landAheadDrop (the play stopped) and a restored context drop it.
  // split (1 or 2): the levels' strips made half as tall, twice as many passes (a record begun at another split is begun
  // again). Where timer queries exist (tq()), each pass's GPU time is measured, GLR.landAheadTimes.
  // -> { step, done, timed (its GPU time to come in GLR.landAheadTimes) }, or null (the pane's record already holds
  // those heights, or the frame was not one to build ahead: All sheets, a carried frame, no programs yet)
  let landAheadRec = null;
  const landAheadQs = [];
  function landAhead(st, split = 1) {
    if (!ok || st.sheets || st.carry) return null;
    const keep = { t: landPane.t, key: landPane.key, jump: carryJump, fp: framePending, fr: frameRefining, last: lastLand };
    const g = glKept(), q = tq() && !tqActive ? gl.createQuery() : null;
    if (q) gl.beginQuery(tqExt.TIME_ELAPSED_EXT, q);
    try {
      drawLandscape(Object.assign({}, st, { ahead: split, motion: false, full: false, standIn: null }));
    } finally {
      if (q) { gl.endQuery(tqExt.TIME_ELAPSED_EXT); landAheadQs.push(q); if (landAheadQs.length > 8) gl.deleteQuery(landAheadQs.shift()); }
      glKept(g);
      landPane.t = keep.t; landPane.key = keep.key; carryJump = keep.jump; framePending = keep.fp; frameRefining = keep.fr; lastLand = keep.last;
    }
    return landAheadRec ? { step: landAheadRec.step, done: landAheadRec.done, timed: !!q } : null;
  }
  // the GPU times (ms) of the passes built ahead whose queries are done, in order (NaN for a disjoint one: no time read);
  // [] with no timer queries. forget: the queries still out dropped with their times
  function landAheadTimes(forget = false) {
    const out = [];
    if (forget) { landAheadQs.splice(0).forEach((q) => gl.deleteQuery(q)); return out; }
    let disjoint = null;
    while (landAheadQs.length && gl.getQueryParameter(landAheadQs[0], gl.QUERY_RESULT_AVAILABLE)) {
      if (disjoint === null) disjoint = gl.getParameter(tqExt.GPU_DISJOINT_EXT);
      const q = landAheadQs.shift(), ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
      gl.deleteQuery(q);
      out.push(disjoint ? NaN : ns / 1e6);
    }
    return out;
  }
  // landHeights' part for st.ahead (the split): the record for key (another key's or split's is dropped; none when the
  // pane's record has these heights already), its next pass made: 'h' the heights, an edge direction, 'n' the normals,
  // then the levels' strips and their fence (refine(land, strip) -> 'more' | 'done')
  function landAheadPass(st, key, N, cuts, heights, edges, normals, refine) {
    const shown = lands.get(N), split = st.ahead;
    if (shown && shown.key === key) { landAheadDrop(); return; }
    if (landAheadRec && (landAheadRec.key !== key || landAheadRec.N !== N || landAheadRec.split !== split)) landAheadDrop();
    if (!landAheadRec) landAheadRec = { key, N, split, step: 0, done: false, land: { N, tex1: floatTex(), tex2: floatTex(), edges: [floatTex(), floatTex(), floatTex()] } };
    const A = landAheadRec, passes = ['h', ...(cuts > 0 ? [0, 1, 2] : []), 'n'], p = passes[A.step];
    if (A.done) return;
    if (p === 'h') heights(A.land);
    else if (p === 'n') normals(A.land);
    else if (p != null) edges(A.land, [p]);
    else if (refine(A.land, A.step - passes.length) !== 'more') A.done = true;
    A.step++;
  }
  // the record built ahead for these heights, when whole, taken as the pane's (lands, lastLand) -> true; one not whole
  // for them is dropped (the frame builds its own) -> false
  function landAheadTake(N, key) {
    const A = landAheadRec;
    if (!A || A.key !== key || A.N !== N) return false;
    landAheadRec = null;
    if (!A.done) { landFree(A.land); return false; }
    const old = lands.get(N);
    if (old) landFree(old);
    lands.set(N, A.land);
    lastLand = A.land;
    return true;
  }
  function landAheadDrop() {
    if (landAheadRec) landFree(landAheadRec.land);
    landAheadRec = null;
  }
  // the GL state a pass of landAhead sets, read (g null -> the state) and put back (g): the program, the vertex array,
  // the buffers bound, the active unit and the 2D textures of the units landHeights and landRefine bind
  const GL_KEPT_UNITS = [2, 3, 5, 6, 7, 8, 9, 11, 12, 13, 15];
  function glKept(g) {
    if (!g) {
      const unit = gl.getParameter(gl.ACTIVE_TEXTURE);
      const tex = GL_KEPT_UNITS.map((u) => { gl.activeTexture(gl.TEXTURE0 + u); return gl.getParameter(gl.TEXTURE_BINDING_2D); });
      gl.activeTexture(unit);
      return { unit, prog: gl.getParameter(gl.CURRENT_PROGRAM), vao: gl.getParameter(gl.VERTEX_ARRAY_BINDING), arr: gl.getParameter(gl.ARRAY_BUFFER_BINDING), tex };
    }
    GL_KEPT_UNITS.forEach((u, i) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, g.tex[i]); });
    gl.useProgram(g.prog); gl.bindVertexArray(g.vao); gl.bindBuffer(gl.ARRAY_BUFFER, g.arr);
    gl.activeTexture(g.unit);
  }
