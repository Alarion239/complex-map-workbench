  // The Landscape carry's parts of drawLandscape (06-draws-3d.js): a seam's band, and the refinement of a still frame
  // (its shaders: 03-carry-refine.js) with what the carried draw calls for it
  // a seam's band (st.carry.copies' band): the part of the carried box sb within SEAM_CELLS cells of the principal grid
  // (N points a side) of the ray from 0 at angle deg (0, 90, 180 or 270), where every surface's cells tear; on a grid
  // of SEAM_N points a side. null when the ray misses sb
  const SEAM_N = 96, SEAM_CELLS = 3;
  function seamBand(sb, deg, N) {
    const d = SEAM_CELLS * Math.max(sb.x1 - sb.x0, sb.y1 - sb.y0) / (N - 1);
    const r = { 0: [-d, sb.x1, -d, d], 90: [-d, d, -d, sb.y1], 180: [sb.x0, d, -d, d], 270: [-d, d, sb.y0, d] }[deg];
    if (!r) return null;
    const b = { x0: Math.max(sb.x0, r[0]), x1: Math.min(sb.x1, r[1]), y0: Math.max(sb.y0, r[2]), y1: Math.min(sb.y1, r[3]) };
    return b.x1 > b.x0 && b.y1 > b.y0 ? b : null;
  }
  // A still carried frame's refinement: each carried grid (the box's, the pole patches', the far rings') is
  // refined as the rest grid is (landRefine), in its places' program (landCarryTFr, carryRf): its levels from the
  // carried point's chord error at the fitted scale, read back fenced (a frame or two later, rfPoll), then the refined
  // cells' vertex records group by group, which landCarry draws (uRef 1) where the base draw leaves their cells
  // (uRefOn). Only a frame that has stood still CARRY_STILL_MS is refined (carryStill): the same carried state and
  // scale, and nothing moving, so a glide's frames, played or dragged, never run a pass, and a held, parked or arrived
  // one is refined once, its redraws drawing what was built (rkey). A grid's refinement is held while its carried state
  // stands (o.rfStill, the state without the scale): an orbit or a zoom draws it, and once the camera stands still it is
  // built again at the new scale. It is freed in the first screen frame of another carried state, or of a Landscape with
  // no carried grids (carryRfDrop: a plane at rest, All sheets), and when the Landscape leaves the pane (landRelease).
  // Not an export's or a figure's frame (rf.full): those draw the base grids and free nothing. carryRfStats: the levels
  // passes made, and with trace on, the glide place and grid of each (the tests' __cmwLandRf)
  // (longer than a pause in a scrub that goes on, so stopping and going neither refines nor frees on each pause: what
  // shows and the memory held change once, when the thread has stopped)
  const CARRY_STILL_MS = 350;
  let carryStillKey = null, carryStillT = 0;
  const carryRfStats = { passes: 0, trace: null, pending: false };
  // (true once the frame's carried state, key, has stood CARRY_STILL_MS; else a redraw is asked for: while moving, soon;
  // still, when the wait is over, so the still frame is not drawn again before it can be refined: the redraw the
  // motion's frames asked for, sooner, is dropped)
  function carryStill(key, rf) {
    const now = performance.now();
    if (key !== carryStillKey) { carryStillKey = key; carryStillT = now; }
    if (rf.motion) { rfLater(); return false; }
    if (now - carryStillT < CARRY_STILL_MS) { rfLater(Math.ceil(CARRY_STILL_MS - (now - carryStillT)) + 1, true); return false; }
    return true;
  }
  // grid o (N points a side; polar: a patch, null the box's) of the carried frame st, in the carried state held (its key
  // without the scale): with run, its refinement made or advanced, at most cap evaluations. o.rfCur: its refinement is
  // built for this frame's scale; o.rfOn: a refinement of this carried state has cells to draw (at an earlier scale while
  // the camera moves or a new one is built); o.rfLv: their levels as drawn (rfPlan's, Lx + 8 Ly, 4 cells a texel, Mq x M).
  // Returns the evaluations its vertices took
  function carryRefine(st, o, N, mode, H, mu, aspect, polar, rf, run, cap, held) {
    // (the chain's own program, never an earlier version's, whose vertices would be another surface's; while it links,
    // in the background, the grid is drawn unrefined and looked at again)
    const c = st.carry, P = run ? program('landCarryTFr', c.map, true) : null;
    o.rfCur = false;
    o.rfOn = !!(o.rf && o.rf.groups.length && held != null && o.rfStill === held);
    if (!P) { if (run) rfLater(); return 0; }
    const M = N - 1, Mq = (M + 3) >> 2, sb = c.src || st.box, b = st.box;
    const pk = polar ? [...polar, polar.dup ? polar.dup.join(',') : '', polar.walls ? [...polar.walls.d, polar.walls.e, polar.walls.b].join(',') : '', polar.seam ? [...polar.seam, polar.seam.end].join(',') : ''].join(',') : (c.polar || []).filter((p) => p.seam).map((p) => p.join(',')).join(';');
    const key = [P.ch.key, P.ch.hash, mapKeyOf(mapIn(P, c.map)), sb.x0, sb.x1, sb.y0, sb.y1, b.x0, b.x1, b.y0, b.y1, aspect[0], aspect[1], pk, N, mode, H, mu, landHComp, c.s, c.T, c.hT, c.lim, rf.pxW, rf.minPx].join('|');
    if (o.rkey === key && o.rf) { o.rfCur = true; o.rfOn = o.rf.groups.length > 0; return 0; }
    const setUp = (pass) => {
      use(P, c.map);
      u1i(P, 'uN', N);
      u4f(P, 'uSrc', sb.x0, sb.y0, sb.x1 - sb.x0, sb.y1 - sb.y0);
      polarUniforms(P, polar, true); wallUniforms(P, polar, N);
      heightUniforms(P, mode, mu, H);
      u1i(P, 'uGs', c.s); u1i(P, 'uGt', c.hT == null ? c.T : c.hT);
      u4f(P, 'uBox', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); u2f(P, 'uAspect', aspect[0], aspect[1]);
      u1f(P, 'uLim', c.lim); u1f(P, 'uStep', carryStep(mode, H, P.ch.info, c));
      discUniforms(P, c.polar); u4f(P, 'uDup', ...((polar && polar.dup) || [0, 0, 0, 0])); u1i(P, 'uGap', gapOf(polar, N));
      u1i(P, 'uM', M); u1i(P, 'uCuts', 0); u1f(P, 'uPxW', rf.pxW); u1f(P, 'uMinPx', rf.minPx); u1i(P, 'uLat', 1); u1i(P, 'uPass', pass);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, o.tex1);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, o.tex2);
    };
    // (the levels: of this key once read, else a pass, unless this key's is in flight)
    lvTake(o);
    if (o.lvKey !== key) {
      const got = lvReady(o, key);
      if (got && got.length === Mq * M * 4) { o.lvRaw = got; o.lvKey = key; }
      else {
        if (o.rbFor === key && o.rbFence) { rfPoll(); return 0; }
        if (!o.lvTmp) { gl.activeTexture(gl.TEXTURE15); o.lvTmp = floatTex(); }
        setUp(1);
        gl.activeTexture(gl.TEXTURE15);
        runTF(P, empty(), gl.POINTS, Mq * M, 0, Mq * M * 16, o.lvTmp, Mq, M, gl.RGBA32F, gl.RGBA);
        lvFetch(o, key, Mq * M * 4, false, [P]);
        carryRfStats.passes++;
        if (carryRfStats.trace) carryRfStats.trace.push({ u: c.u, N, polar: !!polar });
        return 0;
      }
    }
    // (a vertex record is two texels; its normal takes 4 evaluations besides its own)
    const nv = (lx, ly) => ((1 << lx) + 1) * ((1 << ly) + 1);
    const plan = rfPlan(o.lvRaw, M, (lx, ly) => 6 * nv(lx, ly), (lx, ly, n) => Math.ceil(2 * n * nv(lx, ly) / RF_W), Math.max(cap, 0), true, 0);
    const r = rfApply(o, plan);
    for (const g of r.groups) {
      const nvg = g.n * nv(g.L[0], g.L[1]);
      setUp(2);
      u2i(P, 'uL', g.L[0], g.L[1]); u1i(P, 'uGE', g.E); u1i(P, 'uTot', nvg);
      gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, o.lvTex);
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, o.lstTex);
      runTFRows(P, 2 * nvg, o.rfTex, RF_W, g.y0);
    }
    o.rf = r; o.rkey = key; o.rfLv = plan.lv; o.rfCur = true; o.rfOn = r.groups.length > 0;
    carrySplitWant(o, c.lim, carryStep(mode, H, P.ch.info, c));
    return r.evals;
  }
  // A screen frame of a Landscape with no carried grids to draw (a plane at rest, All sheets): the carried grids'
  // refinement goes, as it would in another carried state's first frame
  function carryRfDrop() {
    carryRfStats.pending = false;
    for (const o of [landC, ...landPP]) if (o && o.rfStill != null) { rfFree(o); o.rfStill = null; }
  }
  // the GL bytes the carried grids' refinement holds: the levels, the list, the vertex records, the levels pass's
  // target and its read-back buffer (the tests' __cmwLandRf)
  function carryRfBytes() {
    let n = 0;
    for (const o of [landC, ...landPP]) {
      if (!o) continue;
      const M = (o.N || 1) - 1, Mq = (M + 3) >> 2;
      if (o.lvTex && o.lvDim) n += ((o.lvDim + 3) >> 2) * o.lvDim * 16;
      if (o.lstTex) n += 1024 * (o.lstRows || 0) * 4;
      if (o.rfTex) n += RF_W * (o.rfRows || 0) * 16;
      if (o.lvTmp) n += Mq * M * 16;
      if (o.rbBuf) n += o.rbBytes || 0;
    }
    return n;
  }
  // a carried frame st's refinement (drawLandscape, on the screen only, not an export's, a figure's or a stage card's
  // frame: rf.full, st.card): once it stands still (carryStill) its grids refined, the box hd's first, then the far rings
  // and the pole patches pp, within RF_REST evaluations in all. g: { N, mode, H, mu, aspect, box, off (the tests'
  // noCarryRf) }. Returns each refined grid's levels as drawn, named as landKeptTris names them (the hook's
  // render3D.carried.rf)
  function carryRefineFrame(st, rf, hd, farPatches, pp, g) {
    const c = st.carry, grids = [[hd, hd.N, null], ...farPatches.map((p) => [p.o, p.N, p.polar]), ...pp.map((p) => [p.o, p.N, p.polar])];
    // (the carried state held, without the scale, which an orbit or a zoom changes; the still wait's, with it)
    const held = rf && !rf.full && !st.card && !g.off ? JSON.stringify([cur.key, cur.hash, mapKeyOf(c.map), c.s, c.T, c.hT, c.u, c.lim, c.src || null, g.box, c.polar || [], c.far || [], g.N, g.mode, g.H, g.mu, landHComp]) : null;
    const stillKey = held != null ? held + '|' + rf.pxW : null;
    const run = stillKey != null && carryStill(stillKey, rf);
    let cap = RF_REST;
    for (const [o, n, polar] of grids) {
      // (a grid's refinement is held while its carried state stands and freed in the first screen frame of another:
      // up to ~40 MB with twelve pole patches, sv.land_bytes; an export's frame keeps it)
      if (held != null && o.rfStill != null && o.rfStill !== held) { rfFree(o); o.rfStill = null; }
      cap -= carryRefine(st, o, n, g.mode, g.H, g.mu, g.aspect, polar, rf, run, cap, held);
      if (o.rfCur) o.rfStill = held;
    }
    // (pending: a still frame whose refinement is not all built yet)
    carryRfStats.pending = stillKey != null && grids.some(([o]) => !o.rfCur);
    const named = [['box', hd], ...farPatches.map((p, k) => ['far' + k, p.o]), ...pp.map((p, k) => ['pole' + k, p.o])];
    return Object.fromEntries(named.filter(([, o]) => o.rfOn).map(([name, o]) => [name, { M: o.N - 1, lv: o.rfLv, drop: o.rf.drop, want: o.rf.want }]));
  }
  // the carried draw's refined cells, in landCarry's program Pc (drawLandscape's relief): refOn(o, n) before a grid's
  // base cells, so the base draw leaves its refined cells (uRefOn), and drawRefined(o) after them, its groups' sub-cells
  // (uRef 1), with the same state as its base cells, so the stencil, the depth offset and the pass's layer are theirs
  function carryRefDraw(Pc) {
    const refOn = (o, n) => {
      u1i(Pc, 'uRefOn', o.rfOn ? 1 : 0);
      if (!o.rfOn) return;
      u1i(Pc, 'uM', n - 1);
      gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, o.lvTex);
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, o.lstTex);
      gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, o.rfTex);
    };
    const drawRefined = (o) => {
      if (!o.rfOn) return;
      let split = !!(o.sp && o.sp.parts && o.sp.key === o.rkey);
      // TEST-HOOK (dropped from the published page by build.py)
      // (test/steps_land_split_cmd.js, tools/land_split_held.js) api._lw.noSplit: every refined cell drawn one instance a
      // triangle, as with no split (and no split made for a refinement built meanwhile, carrySplitWant)
      if (api._lw && api._lw.noSplit) split = false;
      // TEST-HOOK
      if (split) drawSplit(Pc, o); else drawGroups(Pc, o.rf.groups);
      u1i(Pc, 'uRef', 0); u1i(Pc, 'uRefOn', 0);
    };
    return { refOn, drawRefined };
  }
  // A refined grid's split (o.sp): its cells sorted into the clean, none of whose triangles the refined draw leaves out
  // (rfCut), and the others. Its pass (landCarrySplit, CARRY_SPLIT_VS) runs after the frame that built the refinement, in
  // idle tasks, one grid's each, and is read back fenced, polled with timeout 0 (carrySplitStep), so that frame and any
  // frame before the read draw every cell one instance a triangle (drawGroups) and none waits for it. Once read, every redraw of that
  // refinement (an orbit, a zoom: lim and step are the carried state's, which the refinement's key holds) draws a group's
  // clean cells with shared vertices, one instance a cell over the level's index pattern (uRef 2, splitIndex), and its
  // others one instance a triangle (uRef 3), each cell from the split's list (o.sp.tex, uSl: each group's clean cells, then
  // each group's others; the draw reads no vertex attribute, as the base draw). sp: {key: the refinement's (o.rkey), lim,
  // step, parts: per group {c0, nc, d0, nd} once read};
  // carryRfStats.split: the splits read and the CPU ms of the last one's lists (the tests' __cmwLandRf)
  DEFS.landCarrySplit = { chain: false, vs: () => CARRY_SPLIT_VS(), fs: () => TF_FS, tf: true };
  carryRfStats.split = { made: 0, ms: 0, cells: 0, dirty: 0 };
  // (splitT: the next step asked for, {idle, id}: an idle task's, which runs a grid's pass, or a timer's, which reads)
  let splitT = null, splitVao = null;
  const SPLIT_IDLE_MS = 500;   // (an idle task's latest start, as the page may not idle)
  const splitIdx = new Map();
  function splitLater(idle) {
    if (splitT || typeof setTimeout !== 'function') return;
    splitT = idle && typeof requestIdleCallback === 'function' ? { idle: true, id: requestIdleCallback(carrySplitStep, { timeout: SPLIT_IDLE_MS }) } : { idle: false, id: setTimeout(carrySplitStep, idle ? 0 : 24) };
  }
  function splitCancel() {
    if (splitT && splitT.idle) cancelIdleCallback(splitT.id); else if (splitT) clearTimeout(splitT.id);
    splitT = null;
  }
  function carrySplitWant(o, lim, step) {
    splitFree(o);
    if (!o.rf.groups.length || o.rf.groups.length > CARRY_SPLIT_GROUPS) return;
    // TEST-HOOK (dropped from the published page by build.py)
    if (api._lw && api._lw.noSplit) return;
    // TEST-HOOK
    o.sp = { key: o.rkey, lim, step, parts: null };
    splitLater(true);
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_land_split_cmd.js) the splits' GL objects held (the index patterns, the vertex array, the grids' lists):
  // {n, dead: those not of the current context}
  carryRfStats.splitLive = () => {
    const live = [...splitIdx.values()].map((b) => gl.isBuffer(b)).concat(splitVao ? [gl.isVertexArray(splitVao)] : []);
    for (const o of [landC, ...landPP]) if (o && o.sp && o.sp.tex) live.push(gl.isTexture(o.sp.tex));
    return { n: live.length, dead: live.filter((x) => !x).length };
  };
  // TEST-HOOK
  // A restored context (webglcontextrestored): the splits' GL objects went with the lost one, so they are forgotten, not
  // deleted, and a grid's next refinement makes its split again
  function carrySplitRestore() {
    splitCancel();
    splitIdx.clear();
    splitVao = null;
    for (const o of [landC, ...landPP]) if (o) o.sp = null;
  }
  // (with the grid's other refinement objects, rfFree)
  function splitFree(o) {
    if (!o.sp) return;
    if (o.sp.tex) gl.deleteTexture(o.sp.tex);
    if (o.sp.rbBuf) gl.deleteBuffer(o.sp.rbBuf);
    if (o.sp.rbFence) gl.deleteSync(o.sp.rbFence);
    o.sp = null;
  }
  // (one grid's pass a step, so that an input just after a refined frame waits behind one grid's at most; the reads of
  // those passed, polled)
  function carrySplitStep() {
    splitT = null;
    if (!gl || lost) return;
    let passed = false, toPass = false, toRead = false;
    for (const o of [landC, ...landPP]) {
      const sp = o && o.sp;
      if (!sp || sp.parts || sp.key !== o.rkey || !o.rf || !o.rfTex) continue;
      if (sp.rbFence) {
        if (lvTake(sp)) splitMake(o, sp); else toRead = true;
      } else if (passed) toPass = true;
      else {
        // (no fence after it: its program still links)
        splitPass(o, sp);
        passed = true;
        if (sp.rbFence) toRead = true; else toPass = true;
      }
    }
    if (toPass) splitLater(true); else if (toRead) splitLater(false);
  }
  // (none while its program links, in the background, started here and not in a frame: it is looked at again)
  function splitPass(o, sp) {
    prestart(['landCarrySplit']);
    const P = program('landCarrySplit'), gs = o.rf.groups;
    if (!P) return;
    const gc = [0];
    for (const g of gs) gc.push(gc[gc.length - 1] + g.n);
    use(P);
    u1f(P, 'uLim', sp.lim); u1f(P, 'uStep', sp.step); u1i(P, 'uGN', gs.length);
    gl.uniform2iv(P.loc.uGL, new Int32Array(gs.flatMap((g) => g.L)));
    u1iv(P, 'uGT', new Int32Array(gs.map((g) => g.y0 * RF_W))); u1iv(P, 'uGC', new Int32Array(gc));
    gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, o.rfTex);
    runTF(P, empty(), gl.POINTS, gc[gs.length], 0, gc[gs.length] * 16, null);
    lvFetch(sp, sp.key, 4 * gc[gs.length], false, [P], false);
  }
  // (the lists from the pass's read: 1 in a cell's first float where it has a triangle left out)
  function splitMake(o, sp) {
    const t0 = performance.now(), d = sp.rbData, gs = o.rf.groups, clean = [], dirty = [];
    gl.deleteBuffer(sp.rbBuf); sp.rbBuf = sp.rbData = null;
    let i = 0, odd = false;
    // TEST-HOOK (dropped from the published page by build.py)
    // (test/steps_land_split_cmd.js) api._lw.splitOdd: every other cell drawn one instance a triangle as well, so that a
    // frame draws both kinds whatever its cells
    odd = !!(api._lw && api._lw.splitOdd);
    // TEST-HOOK
    sp.parts = gs.map((g) => {
      const c0 = clean.length, d0 = dirty.length;
      for (let e = 0; e < g.n; e++, i++) (d[4 * i] > 0.5 || (odd && i % 2) ? dirty : clean).push(e);
      return { c0, nc: clean.length - c0, d0, nd: dirty.length - d0 };
    });
    sp.nClean = clean.length;
    // (1024 entries a row, as the refined list's)
    const rows = Math.ceil(i / 1024), list = new Float32Array(1024 * rows);
    list.set(clean); list.set(dirty, clean.length);
    gl.activeTexture(gl.TEXTURE15); sp.tex = floatTex();
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 1024, rows, 0, gl.RED, gl.FLOAT, list);
    Object.assign(carryRfStats.split, { made: carryRfStats.split.made + 1, ms: performance.now() - t0, cells: i, dirty: dirty.length });
  }
  // a cell's two triangles a sub-cell at levels (lx, ly), over its (2^lx + 1)(2^ly + 1) records, in the order of
  // drawGroups' instances (carryRefinedVS's rfTri); bound to the vertex array bound (drawSplit's)
  function splitIndex(lx, ly) {
    const k = lx + 8 * ly;
    if (splitIdx.has(k)) return splitIdx.get(k);
    const nx = 1 << lx, ny = 1 << ly, a = [], at = (i, j) => j * (nx + 1) + i;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) a.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(a), gl.STATIC_DRAW);
    splitIdx.set(k, b);
    return b;
  }
  // grid o's refined cells by its split, in program P, with the state drawGroups' would have
  function drawSplit(P, o) {
    const sp = o.sp;
    // (a vertex array of its own for the index patterns, as the bound one's element buffer is not to change)
    if (!splitVao) splitVao = gl.createVertexArray();
    gl.bindVertexArray(splitVao);
    gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uSl); gl.bindTexture(gl.TEXTURE_2D, sp.tex);
    o.rf.groups.forEach((g, k) => {
      const p = sp.parts[k], per = 2 << (g.L[0] + g.L[1]);
      u2i(P, 'uL', g.L[0], g.L[1]); u1i(P, 'uRefE', g.E); u1i(P, 'uRefT', g.y0 * RF_W);
      if (p.nc) {
        u1i(P, 'uRef', 2); u1i(P, 'uSlB', p.c0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, splitIndex(g.L[0], g.L[1]));
        gl.drawElementsInstanced(gl.TRIANGLES, 3 * per, gl.UNSIGNED_SHORT, 0, p.nc);
      }
      if (p.nd) {
        u1i(P, 'uRef', 3); u1i(P, 'uSlB', sp.nClean + p.d0);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, p.nd * per);
      }
    });
    gl.bindVertexArray(empty());
  }
  // a refined grid's groups, instanced into program P (uRef 1), the carry's and the rest frame's alike: for each group its
  // level (uL), its edge rule (uRefE) and the row of its records in the refined texture (uRefT: its y0 rows of o.t texels),
  // then its g.n cells of two triangles at that level, o.copies times over, o.verts vertices to an instance (3, or the
  // clipped cell's 9); o.each(g) sets what a group takes besides, before its draw
  function drawGroups(P, groups, o = {}) {
    const { t = RF_W, verts = 3, copies = 1, each } = o;
    for (const g of groups) {
      u1i(P, 'uRef', 1); u2i(P, 'uL', g.L[0], g.L[1]); u1i(P, 'uRefE', g.E); u1i(P, 'uRefT', g.y0 * t);
      if (each) each(g);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, verts, g.n * 2 * (1 << g.L[0]) * (1 << g.L[1]) * copies);
    }
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_land_rf_edge_cmd.js) each refined carried grid's refined vertices on its first and last column at its
  // base points, against the base normal there (uT2, LAND_CARRY_NRM_VS): {box | pole k (landPP's slot k) | far k: {n: how
  // many, max: the largest angle between the two normals, degrees}}
  function carryRfEdge() {
    const out = {};
    [landC, ...landPP].forEach((o, i) => {
      if (!o || !o.rfOn || !o.rf || !o.rfTex || !o.tex2) return;
      const N = o.N, M = N - 1, nrm = lwRead(o.tex2, N, N), rec = lwRead(o.rfTex, RF_W, o.rfRows);
      if (!nrm || !rec) return;
      let n = 0, max = 0;
      for (const g of o.rf.groups) {
        const nv = ((1 << g.L[0]) + 1) * ((1 << g.L[1]) + 1);
        for (let v = 0; v < g.n * nv; v++) {
          const t = 4 * (g.y0 * RF_W + 2 * v), gx = rec[t + 3] - 1, gy = rec[t + 7];
          if (rec[t + 3] < 0.5 || (gx !== 0 && gx !== 16 * M) || gy % 16 !== 0) continue;
          const b = 4 * ((gy / 16) * N + gx / 16), d = rec[t + 4] * nrm[b] + rec[t + 5] * nrm[b + 1] + rec[t + 6] * nrm[b + 2];
          n++; max = Math.max(max, Math.acos(Math.max(-1, Math.min(1, d))) * 180 / Math.PI);
        }
      }
      out[i === 0 ? 'box' : i <= CARRY_POLES ? 'pole' + (i - 1) : 'far' + (i - 1 - CARRY_POLES)] = { n, max };
    });
    return out;
  }
  // TEST-HOOK
