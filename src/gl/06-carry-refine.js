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
  // A carried frame's refinement: each carried grid (the box's, the pole patches', the far rings') is refined as the
  // rest grid is (landRefine), in its places' program (landCarryTFr, carryRf): its levels from the carried point's chord
  // error at the fitted scale, then the refined cells' vertex records group by group, which landCarry draws (uRef 1)
  // where the base draw leaves their cells (uRefOn). Every screen frame of a carried state is refined, a glide's frames
  // as they move too, so the frame the glide stops on is the one it moved through (#2985). The levels come back from
  // the GPU: in a frame whose carried state has moved since the last one, the last levels read, whatever place they were
  // made at, a frame or two behind (rfPoll), while this place's are read back fenced; a frame whose state stands, and a
  // glide's end (u 0 or 1), reads its own at once (readScratch), so a stop, a hold or an arrival draws exact levels. A
  // frame's redraws draw what was built (rkey). While the camera moves the fitted scale stands, so an orbit or a zoom
  // draws the refinement as built; once the camera stands still it is built again at the new scale. The refinement's
  // textures are kept from state to state (written in place, rfApply) and freed in the first screen frame of a
  // Landscape with no carried grids (carryRfDrop: a plane at rest, All sheets), and when the Landscape leaves the pane
  // (landRelease). Not an export's or a figure's frame (rf.full): those draw the base grids and free nothing.
  // carryRfStats: the levels passes made, and with trace on, the glide place and grid of each (the tests' __cmwLandRf)
  const carryRfStats = { passes: 0, trace: null, pending: false };
  let carryRfLast = null;
  // grid o (N points a side; polar: a patch, null the box's) of the carried frame st, in the carried state held (its key
  // without the scale): with run, its refinement made or advanced, at most cap evaluations; late: the levels may be an
  // earlier place's (the state moves), else they are this place's. o.rfCur: its refinement is built for this frame's
  // scale (o.rfExact: from this place's levels); o.rfOn: a refinement of this carried state has cells to draw (at an
  // earlier scale while the camera moves or a new one is built); o.rfLv: their levels as drawn (rfPlan's, Lx + 8 Ly, 4
  // cells a texel, Mq x M). Returns the evaluations its vertices took
  function carryRefine(st, o, N, mode, H, mu, aspect, polar, rf, run, cap, held, late) {
    // (the chain's own program, never an earlier version's, whose vertices would be another surface's; while it links,
    // in the background, the grid is drawn unrefined and looked at again)
    const c = st.carry, P = run ? program('landCarryTFr', c.map, true) : null;
    o.rfCur = false;
    o.rfOn = !!(o.rf && o.rf.groups.length && held != null && o.rfStill === held);
    if (!P) { if (run) rfLater(); return 0; }
    const M = N - 1, Mq = (M + 3) >> 2, sb = c.src || st.box, b = st.box;
    const pk = polar ? [...polar, polar.dup ? polar.dup.join(',') : '', polar.walls ? [...polar.walls.d, polar.walls.e, polar.walls.b].join(',') : '', polar.seam ? [...polar.seam, polar.seam.end].join(',') : ''].join(',') : (c.polar || []).filter((p) => p.seam).map((p) => p.join(',')).join(';');
    const key = [P.ch.key, P.ch.hash, mapKeyOf(mapIn(P, c.map)), sb.x0, sb.x1, sb.y0, sb.y1, b.x0, b.x1, b.y0, b.y1, aspect[0], aspect[1], pk, N, mode, H, mu, landHComp, c.s, c.T, c.hT, c.lim, rf.pxW, rf.minPx].join('|');
    if (o.rkey === key && o.rf && (o.rfExact || late)) { o.rfCur = true; o.rfOn = o.rf.groups.length > 0; return 0; }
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
    // (the levels: of this key once read; else a pass, unless one is in flight for this key or, late, for any. Read at
    // once (a pass in flight dropped) when the program has run before, else read back fenced, the grid unrefined until
    // they land, as at a chain's first Landscape, whose pipelines compile in the GPU process (rfWarmed); late, the last
    // ones read stand in meanwhile)
    lvTake(o);
    if (o.lvKey !== key) {
      const got = lvReady(o, late ? null : key);
      if (got && got.length === Mq * M * 4) { o.lvRaw = got; o.lvKey = o.rbGot; }
    }
    const sync = !late && !!P.rfWarm;
    if (o.lvKey !== key && !(o.rbFence && (late || o.rbFor === key))) {
      if (!o.lvTmp) { gl.activeTexture(gl.TEXTURE15); o.lvTmp = floatTex(); }
      setUp(1);
      gl.activeTexture(gl.TEXTURE15);
      runTF(P, empty(), gl.POINTS, Mq * M, 0, Mq * M * 16, o.lvTmp, Mq, M, gl.RGBA32F, gl.RGBA);
      if (sync && o.rbFence) { gl.deleteSync(o.rbFence); o.rbFence = null; o.rbData = null; }
      const now = lvFetch(o, key, Mq * M * 4, sync, [P]);
      if (now) { o.lvRaw = now; o.lvKey = key; }
      carryRfStats.passes++;
      if (carryRfStats.trace) carryRfStats.trace.push({ u: c.u, N, polar: !!polar, late });
    }
    if (!o.lvRaw || o.lvRaw.length !== Mq * M * 4 || (o.lvKey !== key && !late)) { if (!late) rfPoll(); return 0; }
    // (a vertex record is two texels; its normal takes 4 evaluations besides its own)
    const nv = (lx, ly) => ((1 << lx) + 1) * ((1 << ly) + 1);
    // (the plan and its textures as they stand when the levels and the budget are the ones they were made from)
    const capQ = Math.max(cap, 0), same = o.rfPlanOf === o.lvRaw && o.rfPlanCap === capQ && o.rf;
    const plan = same ? o.rfPlan : rfPlan(o.lvRaw, M, (lx, ly) => 6 * nv(lx, ly), (lx, ly, n) => Math.ceil(2 * n * nv(lx, ly) / RF_W), capQ, true, 0);
    const r = same ? o.rf : rfApply(o, plan);
    o.rfPlan = plan; o.rfPlanOf = o.lvRaw; o.rfPlanCap = capQ;
    for (const g of r.groups) {
      const nvg = g.n * nv(g.L[0], g.L[1]);
      setUp(2);
      u2i(P, 'uL', g.L[0], g.L[1]); u1i(P, 'uGE', g.E); u1i(P, 'uTot', nvg);
      gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, o.lvTex);
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, o.lstTex);
      runTFRows(P, 2 * nvg, o.rfTex, RF_W, g.y0);
    }
    o.rf = r; o.rkey = key; o.rfExact = o.lvKey === key; o.rfLv = plan.lv; o.rfCur = true; o.rfOn = r.groups.length > 0;
    return r.evals;
  }
  // A screen frame of a Landscape with no carried grids to draw (a plane at rest, All sheets): the carried grids'
  // refinement goes, its textures with it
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
  // frame: rf.full, st.card): its grids refined, the box hd's first, then the far rings and the pole patches pp, within
  // RF_REST evaluations in all, from late levels while its carried state moves. g: { N, mode, H, mu, aspect, box, off
  // (the tests' noCarryRf) }. Returns each refined grid's levels as drawn, named as landKeptTris names them (the hook's
  // render3D.carried.rf)
  function carryRefineFrame(st, rf, hd, farPatches, pp, g) {
    const c = st.carry, grids = [[hd, hd.N, null], ...farPatches.map((p) => [p.o, p.N, p.polar]), ...pp.map((p) => [p.o, p.N, p.polar])];
    // (the carried state held, without the scale, which an orbit or a zoom changes; moved: another than the last
    // screen frame's, and not a glide's end)
    const held = rf && !rf.full && !st.card && !g.off ? JSON.stringify([cur.key, cur.hash, mapKeyOf(c.map), c.s, c.T, c.hT, c.u, c.lim, c.src || null, g.box, c.polar || [], c.far || [], g.N, g.mode, g.H, g.mu, landHComp]) : null;
    const late = held != null && held !== carryRfLast && c.u > 0 && c.u < 1;
    if (held != null) carryRfLast = held;
    let cap = RF_REST;
    for (const [o, n, polar] of grids) {
      cap -= carryRefine(st, o, n, g.mode, g.H, g.mu, g.aspect, polar, rf, held != null, cap, held, late);
      if (o.rfCur) o.rfStill = held;
    }
    // (pending: a frame whose refinement is not all built yet, or not from its own levels)
    carryRfStats.pending = held != null && grids.some(([o]) => !o.rfCur || !o.rfExact);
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
      drawGroups(Pc, o.rf.groups);
      u1i(Pc, 'uRef', 0); u1i(Pc, 'uRefOn', 0);
    };
    return { refOn, drawRefined };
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
