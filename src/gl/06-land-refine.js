  // ---- adaptive refinement (REFINE; notes/landscape-walls/r2/AS-BUILT.md) ----
  // The levels come from the GPU (a pass of the height program); they are read back (a quarter of a float per cell)
  // and listed here, grouped by level, worst first within the budget; the refined vertices are a third pass of the
  // same program, and each level's sub-cells one instanced draw. The budget (evaluations of the chain) is the design's
  // capacity: while something moves the levels are capped (the walls stay closed, a little coarser) and the full
  // refinement follows when it stops (rfLater). A figure, a film or an export is always refined in full.
  const RF_W = 2048;                       // the refined textures' width in texels
  // evaluations of the chain at rest / while moving (the base passes are ~0.4 M, or 2.6 M for two sheets); at rest the
  // refined textures stay under ~40 MB
  const RF_REST = 6e6, RF_MOVE = 1.2e6;
  // All sheets at rest: built over several frames (sheetRefine), at most RF_FRAME evaluations each, RF_REST_S in all
  // (the user's case, sin sqrt z with All sheets at t = 0.2, needs about 13 M at the default mesh and 17 M at Max; its
  // refined texture is then ~70 to 90 MB, 128 bytes per sub-cell and sheet)
  const RF_REST_S = 18e6, RF_FRAME = 3e6;
  // the moving budget for a pane mesh of N vertices per side: RF_MOVE up to 256 cells, then falling with the cells'
  // count, since the base passes take the frame's GPU time as the mesh grows (at Max they take nearly all of it: the
  // refinement then made the GPU fall behind, and each read of the levels waited for it)
  const rfMove = (N) => RF_MOVE * Math.min(1, (256 / Math.max(N - 1, 1)) * (256 / Math.max(N - 1, 1)));
  let rfTimer = 0, rfDue = 0;
  // a mesh entry's refinement objects (textures, read-back buffer and fence), freed with it (a dropped
  // mesh would leave them to the garbage collector, ~100 MB at Max)
  function rfFree(o) {
    if (!o) return;
    for (const k of ['lvTex', 'lstTex', 'rfTex', 'latTex', 'ptsTex', 'evTex', 'lvTmp']) if (o[k]) { gl.deleteTexture(o[k]); o[k] = null; }
    if (o.nb) { rfFree(o.nb); o.nb = null; }
    if (o.bd) { rfFree(o.bd); o.bd = null; }
    splitFree(o);
    if (o.rbBuf) { gl.deleteBuffer(o.rbBuf); o.rbBuf = null; }
    if (o.rbFence) { gl.deleteSync(o.rbFence); o.rbFence = null; }
    o.rf = null; o.lvKey = o.rkey = o.rbFor = null; o.lvRaw = o.rfLv = null; o.rfRows = 0; o.rfRaw = o.rbData = null; o.lvDim = o.lstRows = 0;
  }
  // a redraw ms from now (default 180): one already asked for sooner stands, one asked for later comes forward; exact: at
  // that time, the one asked for before dropped (the redraw that draws a still carried frame's refinement once built,
  // carryBuildSwap)
  function rfLater(ms = 180, exact = false) {
    frameRefining = true;
    if (typeof setTimeout !== 'function') return;
    const due = performance.now() + ms;
    if (rfTimer && rfDue <= due && !exact) return;
    if (rfTimer) clearTimeout(rfTimer);
    rfDue = due;
    rfTimer = setTimeout(() => { rfTimer = 0; if (api.onReady) api.onReady({ main: true }); }, ms);
  }
  // the redraw asked for dropped (a still carried frame whose refinement is built between frames, carryBuildFrame: the
  // build's end redraws)
  function rfLaterDrop() {
    if (rfTimer) clearTimeout(rfTimer);
    rfTimer = 0;
  }
  // The levels are read back synchronously only while something moves and every program of the frame has run before
  // (each read then waits for its own passes only). Otherwise, as at a new chain's first Landscape, whose Metal
  // pipelines compile in the GPU process, a synchronous read would hold the page until they have: the levels are
  // copied aside with a fence, the surface is drawn unrefined, and the refinement follows a frame or two later (rfPoll)
  let pollTimer = 0;
  function rfPoll() {
    frameRefining = true;
    if (pollTimer || typeof setTimeout !== 'function') return;
    pollTimer = setTimeout(() => { pollTimer = 0; if (api.onReady) api.onReady({ main: true }); }, 24);
  }
  // The refinement's programs have no chain: they compile once per page. Each one's first draw completes its Metal side
  // in the GPU process, which holds every frame meanwhile (spec 8.7: several in one frame held it for 100-250 ms, and a
  // formula's first Landscape, with its surface's own programs, is where they first came): they are taken into use one
  // per frame at least 48 ms apart, each by a draw that writes nothing, and not in the frame that first draws the
  // surface's own program. Until then the surface is drawn unrefined
  // (they link in the background, started together once the surface has been drawn: a static program's first use
  // otherwise links it on the main thread, 30 to 280 ms for landLv at a cold open)
  const RF_PROGS = ['landLv', 'landRP', 'landRA', 'landR', 'landB'];
  let rfWarmT = -1e9, rfWarmAll = false;
  function rfWarmed(Lp) {
    if (rfWarmAll) return true;
    if (!Lp || !Lp.drawnOnce) { rfPoll(); return false; }
    prestart(RF_PROGS);
    for (const name of RF_PROGS) {
      const e = progs.get(name + '|static');
      if (e && e.state === 'pending' && pcExt && !gl.getProgramParameter(e.p, pcExt.COMPLETION_STATUS_KHR)) { rfPoll(); return false; }
      const P = program(name);
      if (!P) { rfPoll(); return false; }   // (still linking, in the background)
      if (P.warm) continue;
      if (performance.now() - rfWarmT < 48) { rfPoll(); return false; }
      use(P);
      if (name === 'landR' || name === 'landB') {
        // (a triangle with all its corners at the origin of clip space: no fragment)
        uM4(P, 'uMVP', new Float32Array(16));
        gl.bindVertexArray(empty());
        if (name === 'landB') gl.drawArrays(gl.TRIANGLES, 0, 3); else gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, 1);
        gl.bindVertexArray(null);
      } else {
        u1i(P, 'uM', 1); u1i(P, 'uTot', 0); u1i(P, 'uCuts', -1);
        gl.activeTexture(gl.TEXTURE15);
        if (!rfWarmTex) rfWarmTex = floatTex();
        runTF(P, empty(), gl.POINTS, 1, 0, 16, rfWarmTex, 1, 1, gl.RGBA32F, gl.RGBA);
      }
      P.warm = true; rfWarmT = performance.now();
      rfPoll();
      return false;
    }
    rfWarmAll = true;
    return true;
  }
  let rfWarmTex = null;
  // o: the mesh entry; n floats of the scratch buffer; progs: the programs this frame's passes used; returns the levels
  // or null (pending); ask: a redraw is asked for to read them (rfPoll), else the caller polls (carrySplit)
  // The read-back buffer of o for one read, bytes long: a fresh one each time (a kept one, written again
  // after its read, makes Chrome warn that its shadow copy was discarded on every read, and the reads take 30 to 50 ms
  // at the Max mesh instead of under 1)
  function rbOf(o, bytes) {
    if (o.rbBuf) gl.deleteBuffer(o.rbBuf);
    o.rbBuf = gl.createBuffer(); o.rbBytes = bytes;
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, o.rbBuf);
    gl.bufferData(gl.COPY_WRITE_BUFFER, bytes, gl.STREAM_READ);
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    return o.rbBuf;
  }
  function lvFetch(o, rkey, n, sync, progs, ask = true) {
    if (sync) return readScratch(n);
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, rbOf(o, 4 * n));
    gl.bindBuffer(gl.COPY_READ_BUFFER, scratch);
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, 4 * n);
    gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    if (o.rbFence) gl.deleteSync(o.rbFence);
    o.rbFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    o.rbFor = rkey; o.rbN = n; o.rbProgs = progs; o.rbT = performance.now();
    if (ask) rfPoll();
    return null;
  }
  // Reads the fenced levels of o when the GPU has them (-> true): into o.rbData, for o.rbDataFor
  // (force: a figure, a film or an export; getBufferSubData then waits for the GPU)
  function lvTake(o, force) {
    if (!o || !o.rbFence) return false;
    const st = force ? gl.ALREADY_SIGNALED : gl.clientWaitSync(o.rbFence, 0, 0);
    if (st !== gl.ALREADY_SIGNALED && st !== gl.CONDITION_SATISFIED) return false;
    // (read before the fence is deleted: the read is then known complete)
    const out = new Float32Array(o.rbN);
    gl.bindBuffer(gl.COPY_READ_BUFFER, o.rbBuf);
    gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, out);
    gl.bindBuffer(gl.COPY_READ_BUFFER, null);
    gl.deleteSync(o.rbFence); o.rbFence = null;
    for (const P of o.rbProgs || []) if (P) P.rfWarm = true;
    o.rbData = out; o.rbDataFor = o.rbFor;
    return true;
  }
  // The levels in flight are read when the GPU has done the last Landscape frame's work (lvTail, a fence at its end),
  // at the start of a frame or between frames (lvIdle, polled): getBufferSubData waits for the GPU process to work
  // through what is queued before it, and read in the middle of a frame, or before the GPU had finished the one
  // before, a read at the Max mesh while playing takes 1.6 ms in the median and 9 to 30 ms one time in ten (the
  // frames that run over the vsync)
  let lvTail = null, lvIdleT = 0, lvIdleN = 0;
  // (a read waits for the GPU's idle moment at most LV_LATE ms after its pass: under load that moment can be missed
  // frame after frame, and the levels then stood still while the walls moved)
  const LV_LATE = 60;
  function lvCollect() {
    // (no read in flight: the tail fence goes)
    if (lvTail && !lvInFlight()) { gl.deleteSync(lvTail); lvTail = null; }
    if (lvTail) {
      const st = gl.clientWaitSync(lvTail, 0, 0);
      if (st !== gl.ALREADY_SIGNALED && st !== gl.CONDITION_SATISFIED) {
        const now = performance.now();
        for (const o of [...lands.values(), landS]) if (o && o.rbFence && now - (o.rbT || 0) > LV_LATE) lvTake(o);
        lvIdleArm();
        return;
      }
      gl.deleteSync(lvTail); lvTail = null;
    }
    for (const o of lands.values()) lvTake(o);
    lvTake(landS);
  }
  const lvInFlight = () => { for (const o of lands.values()) if (o.rbFence) return true; return !!(landS && landS.rbFence); };
  function lvIdleArm() {
    if (lvIdleT || typeof setTimeout !== 'function') return;
    lvIdleT = setTimeout(() => { lvIdleT = 0; if (!gl || lost || !lvInFlight()) return; lvCollect(); if (lvInFlight() && ++lvIdleN < 64) lvIdleArm(); else lvIdleN = 0; }, 3);
  }
  // (at the end of a Landscape frame that has levels in flight: the GPU is done with it when this fence signals)
  function lvTailMark() {
    if (!lvInFlight()) return;
    if (lvTail) gl.deleteSync(lvTail);
    lvTail = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    lvIdleN = 0; lvIdleArm();
  }
  // the fenced levels for rkey (any key: null), once read (null while pending)
  function lvReady(o, rkey) {
    if (!o.rbData || (rkey !== null && o.rbDataFor !== rkey)) { if (o.rbFence) rfPoll(); return null; }
    const out = o.rbData;
    o.rbGot = o.rbDataFor; o.rbData = null;
    return out;
  }
  // (through a buffer of its own, fenced and waited for: the scratch buffer, which every pass writes, is never read)
  let rdBuf = null;
  function readScratch(n) {
    const out = new Float32Array(n);
    // (a fresh buffer each time, as in lvFetch: a READ buffer written again before Chrome saw its read loses its shadow)
    if (rdBuf) gl.deleteBuffer(rdBuf);
    rdBuf = gl.createBuffer();
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, rdBuf); gl.bufferData(gl.COPY_WRITE_BUFFER, 4 * n, gl.STREAM_READ);
    gl.bindBuffer(gl.COPY_READ_BUFFER, scratch);
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, 4 * n);
    gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    gl.clientWaitSync(f, gl.SYNC_FLUSH_COMMANDS_BIT, 0);
    gl.deleteSync(f);
    gl.bindBuffer(gl.COPY_READ_BUFFER, rdBuf);
    gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, out, 0, n);
    gl.bindBuffer(gl.COPY_READ_BUFFER, null);
    return out;
  }
  // a transform-feedback pass of count points into rows y0.. of tex (W wide, already allocated)
  function runTFRows(P, count, tex, W, y0) {
    const rows = Math.ceil(count / W), bytes = rows * W * 16;
    if (!tfObj) tfObj = gl.createTransformFeedback();
    if (!scratch || scratchBytes < bytes) {
      if (scratch) gl.deleteBuffer(scratch);
      scratch = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, scratch);
      gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_COPY);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      scratchBytes = bytes;
    }
    gl.bindVertexArray(empty());
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tfObj);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, scratch);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, rows * W);
    gl.endTransformFeedback();
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, scratch);
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, W, rows, gl.RGBA, gl.FLOAT, 0);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  }
  // The refined cells, grouped by their levels (Lx, Ly): lvRaw the levels read back (Lx + 8 Ly, 4 cells per texel,
  // Mq x M); cost(Lx, Ly) the evaluations of one such cell, rowsOf(Lx, Ly, n) the rows n such cells take; cap the
  // budget: the levels drop by D (both directions) until the cost fits, and at rest (fill) the rest of the budget raises
  // whole groups back. rfPlan lists them (no GL: it also runs between frames, as soon as the levels are read, lvTake);
  // rfApply uploads the levels and the list (entries grouped, groups in order) and returns the groups {L: [Lx, Ly], n,
  // E (first entry), y0 (first row)}
  let nzK = new Int32Array(0), nzV = new Uint8Array(0), cutC = new Uint8Array(0);
  // dil (the principal surface while something moves, a number of cells): the unrefined cells within dil cells of a
  // refined one, across its wall (not a cell left to the cut rule), are refined to level 1 across the wall. The levels
  // come a frame or two late and from the cheaper estimate, and a wall that moves into a cell they still call
  // flat is drawn with the base cells' chords and F at the fragment (no facetW there, see LAND_FS): a sawtooth.
  // Level 1 costs 30 evaluations a cell
  function rfPlan(lvRaw, M, cost, rowsOf, cap, fill, dil) {
    const Mq = (M + 3) >> 2, len = lvRaw.length;
    // (one pass over the cells, the non-zero ones kept: a Map per cell takes 1.3 ms a build at the Max mesh, and
    // two passes over the 262 144 cells 1.5)
    if (nzK.length < len) { nzK = new Int32Array(len); nzV = new Uint8Array(len); }
    if (dil && cutC.length < len) cutC = new Uint8Array(len);
    if (dil) cutC.fill(0, 0, len);
    const u = new Uint32Array(lvRaw.buffer, lvRaw.byteOffset, len);
    const cnt = new Float64Array(64);
    let nn = 0;
    for (let k = 0; k < len; k++) if (u[k]) { const v = lvRaw[k] | 0; if (v > 0 && v < 64) { cnt[v]++; nzK[nn] = k; nzV[nn++] = v; } else if (dil && v === 64) cutC[k] = 1; }
    const codes = [];
    for (let v = 1; v < 64; v++) if (cnt[v]) codes.push(v);
    // (over the budget, every cell drops by the same d levels in both directions, so the chord error grows by the
    // same factor 4^d everywhere: a top cap would leave the steepest cells 16 times over and the rest exact)
    const capOf = (v, d) => Math.max((v & 7) - d, 0) + 8 * Math.max((v >> 3) - d, 0);
    const costOf = (w) => (w ? cost(w & 7, w >> 3) : 0);
    const total = (d) => { let c = 0; for (const v of codes) c += cnt[v] * costOf(capOf(v, d)); return c; };
    let D = 0;
    while (D < 4 && total(D) > cap) D++;
    const Lc = 4 - D;
    // (then what the drop left of the budget goes back to whole groups of equal wanted levels, a level at a time, the
    // steepest first: one drop is 4 times the cost, so it leaves up to three quarters of the budget unspent, and a finer
    // mesh, which wants a level less everywhere, could end with fewer evaluations than the default. At
    // rest only (fill): the moving budget keeps the uniform drop it was measured with)
    const fin = new Int32Array(64);
    for (const v of codes) fin[v] = capOf(v, D);
    let spent = total(D);
    const steep = codes.slice().sort((a, b) => Math.max(b & 7, b >> 3) - Math.max(a & 7, a >> 3) || ((b & 7) + (b >> 3)) - ((a & 7) + (a >> 3)) || a - b);
    for (let d = D - 1; fill && d >= 0; d--) {
      for (const v of steep) {
        const w0 = fin[v], w1 = capOf(v, d);
        if (w0 !== capOf(v, d + 1) || w1 === w0) continue;
        const up = cnt[v] * (costOf(w1) - costOf(w0));
        if (spent + up <= cap) { fin[v] = w1; spent += up; }
      }
    }
    const capped = codes.some((v) => fin[v] !== v);
    // (the levels uploaded: the cut rule's cells, 64 in the read-back, are 0 there)
    const lv = new Float32Array(len);
    for (let q = 0; q < nn; q++) lv[nzK[q]] = fin[nzV[q]];
    const gcnt = new Float64Array(64);
    for (const v of codes) if (fin[v]) gcnt[fin[v]] += cnt[v];
    let nx = 0;
    const ext = dil ? [] : null;
    if (dil) {
      // (dil cells out, across the wall: an x wall (Lx > 0) moves along x, a y wall along y)
      const S4 = 4 * Mq, vis = new Uint8Array(len);
      let front = [];
      // (from the walls, cells at level 2 or more: a level 1 cell's chord error unrefined is under a pixel)
      for (let q = 0; q < nn; q++) { const w = fin[nzV[q]]; if (Math.max(w & 7, w >> 3) >= 2) { front.push(nzK[q], ((w & 7) ? 1 : 0) + 8 * ((w >> 3) ? 1 : 0)); vis[nzK[q]] = 1; } }
      for (let step = 0; step < dil && front.length; step++) {
        const next = [];
        for (let f = 0; f < front.length; f += 2) {
          const k = front[f], add = front[f + 1], j = (k / S4) | 0, i = k - S4 * j;
          for (let d = 0; d < 4; d++) {
            if (d < 2 ? !(add & 7) : !(add >> 3)) continue;
            const ii = i + (d === 0 ? 1 : d === 1 ? -1 : 0), jj = j + (d === 2 ? 1 : d === 3 ? -1 : 0);
            if (ii < 0 || jj < 0 || ii >= M || jj >= M) continue;
            const kk = S4 * jj + ii;
            // (through the refined cells around the wall too: the fill-in counts from the wall itself)
            if (vis[kk] || cutC[kk]) continue;
            vis[kk] = 1;
            next.push(kk, add);
            if (lv[kk]) continue;
            lv[kk] = add; gcnt[add]++; ext.push(kk); nx++;
            spent += costOf(add);
          }
        }
        front = next;
      }
    }
    const groups = [];
    for (let v = 1; v < 64; v++) if (gcnt[v]) groups.push({ v, L: [v & 7, v >> 3], n: gcnt[v] });
    let e = 0, y = 0;
    const at = new Int32Array(64);
    for (const g of groups) { g.E = e; g.y0 = y; at[g.v] = e; e += g.n; y += rowsOf(g.L[0], g.L[1], g.n); }
    const rows = Math.max(1, Math.ceil(e / 1024));
    const list = new Float32Array(rows * 1024);
    // (the cells in row-major order: k = 4 j Mq + i; then the ones filled in, dil)
    for (let q = 0; q < nn; q++) {
      const w = fin[nzV[q]];
      if (!w) continue;
      const k = nzK[q], j = (k / (4 * Mq)) | 0, i = k - 4 * Mq * j;
      list[at[w]++] = j * M + i;
    }
    if (ext) for (const k of ext) { const w = lv[k], j = (k / (4 * Mq)) | 0, i = k - 4 * Mq * j; list[at[w]++] = j * M + i; }
    return { M, Mq, lv, list, lrows: rows, groups, entries: e, rows: y, capped, Lc, drop: D, evals: spent, need: total(0), filled: nx, want: codes.map((v) => (v & 7) + '' + (v >> 3) + ':' + cnt[v]).join(' ') };
  }
  function rfApply(o, p) {
    const { M, Mq, lv, list, lrows: rows, rows: y } = p;
    // (never upload levels of another grid's size: drawn unrefined instead)
    if (lv.length !== Mq * M * 4 || list.length < 1024 * rows) return { groups: [], entries: 0, rows: 0, capped: true, Lc: 0, drop: 0, evals: 0, need: 0, want: '', filled: 0 };
    if (!o.lvTex) { gl.activeTexture(gl.TEXTURE15); o.lvTex = floatTex(); o.lstTex = floatTex(); o.rfTex = floatTex(); }
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, o.lvTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    // (the same sizes as the last build: written in place)
    if (o.lvDim === M) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, Mq, M, gl.RGBA, gl.FLOAT, lv);
    else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, Mq, M, 0, gl.RGBA, gl.FLOAT, lv); o.lvDim = M; }
    gl.bindTexture(gl.TEXTURE_2D, o.lstTex);
    if (o.lstRows === rows) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, rows, gl.RED, gl.FLOAT, list);
    else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 1024, rows, 0, gl.RED, gl.FLOAT, list); o.lstRows = rows; }
    // (the refined texture: one allocation for all the groups' rows)
    if (y > 0) {
      gl.bindTexture(gl.TEXTURE_2D, o.rfTex);
      if (o.rfRows !== y) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, RF_W, y, 0, gl.RGBA, gl.FLOAT, null); o.rfRows = y; }
    }
    const { groups, entries, capped, Lc, drop, evals, need, want, filled } = p;
    return { groups, entries, rows: y, capped, Lc, drop, evals, need, want, filled };
  }
  function rfBuild(o, lvRaw, M, cost, rowsOf, cap, fill, dil) {
    return rfApply(o, rfPlan(lvRaw, M, cost, rowsOf, cap, fill, dil));
  }
  // the principal surface's refinement for the heights in land (rf: {pxW, motion, full, minPx}): the lattice's heights
  // (the chain pass on the grid of quarter cells), the levels (landLv), read back and listed (rfBuild); per group, the
  // points to evaluate (landRP), the chain pass on them, the vertex records (landRA)
  function landRefine(st, land, P0, N, mode, H, mu, aspect, rf) {
    const M = N - 1, Mq = (M + 3) >> 2, b = st.box;
    if (!rf || !(land.cuts >= 0)) { land.rf = null; return; }
    // (programs without the chain: they compile once per page, in the background; drawn unrefined until they land)
    if (!rfWarmed(rf.Lp)) { if (land.rfFor !== land.key) land.rf = null; return; }
    const PL = program('landLv'), PP = program('landRP'), PA = program('landRA'), P1 = P0;
    if (!PL || !PP || !PA) { land.rf = null; return; }
    const rkey = land.key + '|' + rf.pxW.toPrecision(3) + '|' + rf.minPx;
    const move = rf.motion && !rf.full;
    // (moving: the levels from the half cells, capped to the budget; at rest the quarter cells' lattice, in full: a
    // mesh built while moving is rebuilt when it stops, rfLater)
    // (uLat: 1 at rest, the quarter cells; moving, 0 the half cells, 2 over 256 cells the base heights only)
    const lat = !move, lmode = lat ? 1 : (M > 256 ? 2 : 0), lk = rkey + ['|c', '|L', '|b'][lmode];
    if (land.rkey === rkey && land.rf && (move || !land.rf.partial)) return;
    // (moving with the heights unchanged, as in an orbit or a zoom: the mesh built at rest stays)
    if (move && land.rf && !land.rf.partial && land.rfFor === land.key) return;
    // (moving with new heights over 256 cells, as the sheets: the base mesh, its steep triangles with facetW (landB),
    // refined when it stops. The levels' read-back waits 40 to 100 ms for the GPU process in every moving frame that
    // takes one, 4 to 8 a second at the Max mesh (hitches of 92 to 252 ms), and the levels come too
    // late for walls that move 15 to 20 cells between two reads)
    if (move && M > 256) { if (land.rfFor !== land.key) land.rf = null; rfLater(); return; }
    const common = (P) => {
      u1i(P, 'uM', M); u4f(P, 'uBox', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); u2f(P, 'uAspect', aspect[0], aspect[1]);
      u1f(P, 'uPxW', rf.pxW); u1f(P, 'uCellW', 2 * Math.max(aspect[0], aspect[1]) / M); u1f(P, 'uMinPx', rf.minPx);
      u1i(P, 'uLat', lmode); u1i(P, 'uCuts', land.cuts);
    };
    const chain = (pass, n) => {
      use(P1, st.map);
      u1i(P1, 'uN', n); u4f(P1, 'uBox', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
      heightUniforms(P1, mode, mu, H); u1i(P1, 'uPass', pass);
    };
    gl.activeTexture(gl.TEXTURE15);
    for (const k of ['lvTex', 'lstTex', 'rfTex', 'latTex', 'ptsTex', 'evTex']) if (!land[k]) land[k] = floatTex();
    for (let d = 0; d < 3; d++) { gl.activeTexture(gl.TEXTURE5 + d); gl.bindTexture(gl.TEXTURE_2D, land.edges[d]); }
    if (land.lvKey !== lk) {
      // the fenced levels of this key, or while something moves of any earlier one (a frame or two late: never read
      // synchronously while moving, which would hold the CPU until the GPU had drained; a cell that
      // holds a jump counts as level 0, REFINE)
      const got = lvReady(land, move ? null : lk);
      // (a read of another grid's levels is dropped)
      if (got && got.length === Mq * M * 4) { land.lvRaw = got; land.lvKey = land.rbGot; land.lvM = M; }
      // (a new pass once the one in flight has been read, lvCollect; meanwhile the list stands and its vertices follow
      // the heights)
      if (land.lvKey !== lk && !land.rbFence) {
        // The levels' pass: the lattice (the chain on the grid of quarter cells, of half cells while moving) in strips
        // of whole cells, each under ~8 MB, then the levels of the strip's cells, copied into the read-back buffer
        // (the whole lattice would be 67 MB at Max, and the shared scratch buffer would grow to match)
        const s = lat ? 4 : 2, sN = s * M + 1;
        const cs = Math.max(1, Math.min(M, Math.floor((8 * 1024 * 1024 / (16 * sN) - 1) / s)));
        rbOf(land, Mq * M * 16);
        if (!land.lvTmp) { gl.activeTexture(gl.TEXTURE15); land.lvTmp = floatTex(); }
        for (let j0 = 0; j0 < M; j0 += lmode === 2 ? M : cs) {
          if (lmode === 2) {
            use(PL); common(PL); u1i(PL, 'uJ0', 0);
            gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, land.tex1);
            gl.activeTexture(gl.TEXTURE15);
            runTF(PL, empty(), gl.POINTS, Mq * M, 0, Mq * M * 16, land.lvTmp, Mq, M, gl.RGBA32F, gl.RGBA);
            gl.bindBuffer(gl.COPY_READ_BUFFER, scratch); gl.bindBuffer(gl.COPY_WRITE_BUFFER, land.rbBuf);
            gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, M * Mq * 16);
            gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
            continue;
          }
          const nr = Math.min(cs, M - j0), R = s * nr + 1;
          chain(0, sN);
          u4f(P1, 'uBox', b.x0, b.y0 + (b.y1 - b.y0) * j0 / M, b.x1 - b.x0, b.y1 - b.y0);
          gl.activeTexture(gl.TEXTURE15);
          runTF(P1, empty(), gl.POINTS, R * sN, 0, R * sN * 16, land.latTex, sN, R, gl.RGBA32F, gl.RGBA);
          use(PL); common(PL); u1i(PL, 'uJ0', j0);
          gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, land.latTex);
          gl.activeTexture(gl.TEXTURE15);
          runTF(PL, empty(), gl.POINTS, Mq * nr, 0, Mq * nr * 16, land.lvTmp, Mq, nr, gl.RGBA32F, gl.RGBA);
          gl.bindBuffer(gl.COPY_READ_BUFFER, scratch); gl.bindBuffer(gl.COPY_WRITE_BUFFER, land.rbBuf);
          gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, j0 * Mq * 16, nr * Mq * 16);
          gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
        }
        // (a figure, a film or an export: waited for; else fenced, picked up a frame or two later, rfPoll)
        if (land.rbFence) gl.deleteSync(land.rbFence);
        land.rbFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        land.rbFor = lk; land.rbN = Mq * M * 4; land.rbProgs = null; land.rbT = performance.now();
        if (rf.full) {
          lvTake(land, true);
          const lv = lvReady(land, lk);
          if (lv) { land.lvRaw = lv; land.lvKey = lk; land.lvM = M; }
        } else rfPoll();
      }
      if (land.lvKey !== lk && !(move && land.lvRaw && land.lvM === M)) { if (land.rfFor !== land.key) land.rf = null; return; }
    }
    // (a vertex record is two texels; its normal takes 4 evaluations besides its own)
    const nv = (lx, ly) => ((1 << lx) + 1) * ((1 << ly) + 1);
    // (moving, with the levels it was built from: the list stands, only its vertices are evaluated again for these
    // heights; the levels are read and listed again when the next ones land, a frame or two later)
    const cap = move ? rfMove(N) : RF_REST;
    const r = move && land.rf && land.rfRaw === land.lvRaw && land.rfCap === cap ? land.rf
      : rfBuild(land, land.lvRaw, M, (lx, ly) => 5 * nv(lx, ly), (lx, ly, n) => Math.ceil(2 * n * nv(lx, ly) / RF_W), cap, !move,
        // (moving: about 8 px either side of a wall, 2 to 4 cells, a wall playing at 1x moved that far between reads;
        // none over 256 cells: at Fine and Max even one cell holds the frame's p95 1 to 3 ms over the base's)
        !move || M > 256 ? 0 : Math.max(2, Math.min(4, Math.ceil(8 / Math.max(rf.pxW * 2 * Math.max(aspect[0], aspect[1]) / M, 0.5)))));
    land.rfRaw = land.lvRaw; land.rfCap = cap;
    for (const g of r.groups) {
      const nvg = g.n * nv(g.L[0], g.L[1]), rowsP = Math.ceil(5 * nvg / RF_W);
      const grp = (P) => { common(P); u2i(P, 'uL', g.L[0], g.L[1]); u1i(P, 'uGE', g.E); u1i(P, 'uTot', nvg); };
      gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, land.lvTex);
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, land.lstTex);
      use(PP); grp(PP);
      gl.activeTexture(gl.TEXTURE15);
      runTF(PP, empty(), gl.POINTS, rowsP * RF_W, 0, rowsP * RF_W * 16, land.ptsTex, RF_W, rowsP, gl.RGBA32F, gl.RGBA);
      chain(1, N);
      gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_2D, land.ptsTex);
      gl.activeTexture(gl.TEXTURE15);
      runTF(P1, empty(), gl.POINTS, rowsP * RF_W, 0, rowsP * RF_W * 16, land.evTex, RF_W, rowsP, gl.RGBA32F, gl.RGBA);
      use(PA); grp(PA);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, land.tex1);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, land.tex2);
      gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, land.evTex);
      runTFRows(PA, 2 * nvg, land.rfTex, RF_W, g.y0);
    }
    // (built while moving, capped or from the cheaper levels: rebuilt in full when it stops)
    r.partial = move && (r.capped || !lat);
    land.rf = r; land.rkey = rkey; land.rfFor = land.key;
    if (r.partial) rfLater();
    // (at rest, built: the passes' scratch textures go, the lattice's, the points' and their values, up to ~30 MB at
    // the Max mesh after a play; they are made again when something moves)
    if (!move && !rf.full) freeScratch(land);
  }
  // The pane's Landscape is not on the screen (the app calls this from each frame of the left pane that draws another view):
  // its refinement goes with its textures and buffers, ~47 MB after a play at the default mesh against the heights' 8 MB,
  // and the carried grids' (carryRefine).
  // The heights stay; the refinement is built again, as at a first open, when Landscape comes back. The
  // stage cards' small grid (64) is left alone
  function landRelease() {
    for (const [n, l] of lands) if (n !== 64 && (l.lvTex || l.rbBuf)) { rfFree(l); freeScratch(l); }
    if (landS && (landS.lvTex || landS.rbBuf)) { rfFree(landS); freeScratch(landS); }
    carryBuildEnd();
    for (const o of [landC, ...landPP]) if (o && (o.lvTex || o.rbBuf || o.bd)) rfFree(o);
  }
  function freeScratch(o) {
    for (const k of ['latTex', 'ptsTex', 'evTex', 'lvTmp']) if (o[k]) { gl.deleteTexture(o[k]); o[k] = null; }
  }
