  // ---- the carried relief's copies of the other sheets (drawLandscape's relief, st.carry.copies) ----
  // the polygon offset the copies are drawn at, behind the principal surface; and their patches' points a side, a share
  // of the principal surface's (a copy's patches cost about a tenth of a sheets-off glide's frame on lavapipe at the
  // principal's points, under half that at half of them). In a pass of the relief's layers a copy's patches and seams
  // lie at its cells' offset (COPY_OFF: a factor of LAND_PEEL_SLOPE and 32 units, inside LAND_PEEL's margin of uPeelS
  // times fwidth and 5e-7), so where they lie on the principal surface they are one layer with it at every pixel
  const COPY_OFF = [4, 32], COPY_PATCH = 0.5;
  // the least alpha the fading copies are drawn at, of n copies: under it they are all left out, depth and colour passes
  // and all. A premultiplied blend moves a channel by at most 255 times its alpha in levels, and copies that overlap
  // switch off together, so n of them under 1 / (510 n) move a pixel by under half a level
  const copyAlphaMin = (n) => 1 / (510 * Math.max(1, n));
  // under this alpha the fading copies are faint: drawn without their depth pass and with their box's grid at half
  // its points a side. Without the depth pass the stencil lets the first copy drawn at a pixel blend there, not the
  // nearest, and a coarser grid moves where a copy's edges fall, but a blend at alpha moves a channel by at most 255
  // alpha levels, here 2 (#3263): above about 2 levels a coarse grid's error, along straight edges, would read as
  // facets
  const COPY_FAINT_ALPHA = 2 / 255;
  // under this alpha the fading copies are coarse: both their passes draw their box's grid at half its points a side
  // (and the faint copies' one pass). Their depth pass still finds the nearest copy and the stencil blends it once,
  // so a pixel moves against the full grid's only where the coarser grid moves which copy covers it, or whether one
  // does (the copies' silhouettes, the curves where two cross in depth, the edges from a branch point), there by one
  // blend, at most 255 alpha levels and one for rounding; the eyes chose 32/255 in motion, where those edges lie within
  // 2 px of the full grid's (#3381)
  const COPY_COARSE_ALPHA = 32 / 255;
  // the columns of a far patch (polar [x, y, r0, r1] of N points a side, CARRY_Z: column i at the angle -2 pi i / (N - 1)
  // about (x, y), or at wallTheta's angle on a ring with walls, polar.walls) that the ray from 0 at angle deg (degrees)
  // crosses in the ring r0 to r1, SEAM_COLS more on each side: [first, last] of its N - 1 cells' columns (first > last
  // wraps round through 0); null when the ray misses the ring, all of it when the columns go round
  const SEAM_COLS = 2;
  function seamCols(polar, N, deg) {
    const [x, y, r0, r1] = polar, dx = Math.cos(deg * Math.PI / 180), dy = Math.sin(deg * Math.PI / 180);
    const b = dx * x + dy * y, disc = b * b - (x * x + y * y - r1 * r1);
    if (!(disc > 0)) return null;
    const t0 = Math.max(0, b - Math.sqrt(disc)), t1 = b + Math.sqrt(disc), M = N - 1, TAU = 2 * Math.PI, at = [];
    const walled = polar.walls && wallLayoutOf(polar.walls, N) ? polar.walls : null;
    // (the column position of the angle a, in cells from column 0: on a ring with walls, in the cell whose angles hold it)
    const col = (a) => {
      if (!walled) return ((((-a / TAU) % 1) + 1) % 1) * M;
      for (let i = 0; i < M; i++) {
        const hi = wallTheta(walled, i, N), lo = wallTheta(walled, i + 1, N), span = (((hi - lo) % TAU) + TAU) % TAU, off = (((a - lo) % TAU) + TAU) % TAU;
        if (off <= span) return i + 1 - off / (span || 1);
      }
      return 0;
    };
    for (let k = 0; k <= 64 && t1 > t0; k++) {
      const t = t0 + (t1 - t0) * k / 64, ex = t * dx - x, ey = t * dy - y;
      if (Math.hypot(ex, ey) >= r0) at.push(col(Math.atan2(ey, ex)) / M);
    }
    if (!at.length) return null;
    const d = at.map((u) => ((u - at[0] + 1.5) % 1) - 0.5), lo = at[0] + Math.min(...d), hi = at[0] + Math.max(...d);
    const c0 = Math.floor(lo * M) - SEAM_COLS, c1 = Math.ceil(hi * M) + SEAM_COLS;
    if (c1 - c0 >= M - 1) return [0, M - 1];
    return [((c0 % M) + M) % M, ((c1 % M) + M) % M];
  }
  // copy i's heights (cp: st.carry.copies' entry, drawn on its combo; sc: the carry over its box, the band's for a seam
  // with one, on a grid of n points a side) and its patches', in landCopies' textures: {o: its box's grid; pp: the pole
  // and branch point patches pp at COPY_PATCH of their points, none for a seam; far: the far patches farPatches at that
  // share, or a seam's about the cut's ray alone, where the sheets' far patches tear (seamCols), with a band, whole
  // without one}. A seam's band, drawn where the surfaces leave the slit along the cut, reaches past the branch point,
  // where its own turned cut runs: its triangles across that cut close the slit's tip, so the jump rule leaves it whole.
  // part: carryHeights' passes (1: the heights alone, for the cull, 06-carry-cull.js); each grid's nrm() runs its normals
  // pass after them
  function copyHeights(st, sc, cp, i, n, band, pp, farPatches, mode, H, mu, aspect, part = 3) {
    const tex = landCopies[i] || (landCopies[i] = { box: {}, pp: [] });
    const grid = (s, m, polar, o, jump) => Object.assign(carryHeights(s, m, mode, H, mu, aspect, polar, o, jump, part), { nrm: () => carryHeights(s, m, mode, H, mu, aspect, polar, o, jump, 2) });
    const patch = (p, k) => { const m = Math.round(p.N * COPY_PATCH); return { polar: p.polar, N: m, o: grid(st, m, p.polar, tex.pp[k] || (tex.pp[k] = {}), carryJump) }; };
    const seamFar = (p, k) => {
      const q = patch(p, CARRY_POLES + k), cols = cp.band == null ? [0, q.N - 2] : seamCols(p.polar, q.N, cp.band);
      return cols ? Object.assign(q, { polar: Object.assign(p.polar.slice(), p.polar, { cols }) }) : null;
    };
    return {
      o: grid(sc, n, null, tex.box, band ? CARRY_NO_JUMP : carryJump),
      pp: cp.seam ? [] : pp.map(patch),
      far: cp.seam ? farPatches.map(seamFar).filter(Boolean) : farPatches.map((p, k) => patch(p, CARRY_POLES + k)),
    };
  }
  // the carried relief's sides drawn by cover at opacity 1 (uClipCov 1, alpha to coverage, and carryOpaqueA's pass after
  // it): false, the off switch, keeps or drops a fragment at the box's sides (uClipCov 0) and draws no alpha pass
  const CARRY_OPAQUE_A = true;
  // carryMark: 0x80 while the carried relief at opacity 1 is drawn by alpha to coverage (drawLandscape), else 0. Every
  // opaque carried draw then writes that stencil bit in the samples it covers (with alpha to coverage, those its
  // fragment's cover keeps), the patches' and far rings' tests read the bits below it (0x7f), and their clears keep it,
  // so that carryOpaqueA can set the alpha of exactly those samples to 1 after the last of them
  let carryMark = 0;
  // whether the canvas has a stencil (its context's attributes, read once a context): carryMark needs one
  let stencilGl = null, stencilOn = false;
  function canvasStencil() {
    if (stencilGl !== gl) { stencilGl = gl; stencilOn = !!(gl.getContextAttributes() || {}).stencil; }
    return stencilOn;
  }
  // whether the carried relief at opacity 1 draws its sides by cover: CARRY_OPAQUE_A on a canvas with a stencil
  const carryCover = () => CARRY_OPAQUE_A && canvasStencil();
  // cells drawn without patches: the mark alone, every fragment passing
  function markCells(cells) {
    if (!carryMark) { cells(); return; }
    gl.enable(gl.STENCIL_TEST); gl.stencilMask(carryMark); gl.stencilFunc(gl.ALWAYS, carryMark, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    cells();
    gl.disable(gl.STENCIL_TEST);
  }
  // px either side of carryOpaqueA's rect past the box's projection: a fragment within half a pixel past a side keeps
  // its cover, and a pixel's samples lie within it
  const OPAQUE_A_PAD = 2;
  // the window rect [x, y, w, h] (device px, the pane's viewport, inside the scissor where it is on) over the projection
  // by MVP M of the box the carried draws are clipped at (carryDepth: |x| <= aspect[0], |y| <= aspect[1]) between the
  // heights -1.25 H and 1.25 H (the carried heights' bound, HEIGHT's clamp with uHClip 0), grown by OPAQUE_A_PAD; every
  // sample a carried draw marks lies in it. null: a corner at or behind the eye, the whole frame
  function opaqueRect(M, aspect, H) {
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (let k = 0; k < 8; k++) {
      const x = k & 1 ? aspect[0] : -aspect[0], y = k & 2 ? aspect[1] : -aspect[1], z = (k & 4 ? 1.25 : -1.25) * H;
      const w = M[3] * x + M[7] * y + M[11] * z + M[15];
      if (!(w > 1e-6)) return null;
      const u = (M[0] * x + M[4] * y + M[8] * z + M[12]) / w, v = (M[1] * x + M[5] * y + M[9] * z + M[13]) / w;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const at = (n, o, s) => Math.min(o + s, Math.max(o, o + (n + 1) * 0.5 * s));
    let x0 = Math.floor(at(u0, vpX, fw)) - OPAQUE_A_PAD, y0 = Math.floor(at(v0, vpY, fh)) - OPAQUE_A_PAD;
    let x1 = Math.ceil(at(u1, vpX, fw)) + OPAQUE_A_PAD, y1 = Math.ceil(at(v1, vpY, fh)) + OPAQUE_A_PAD;
    const c = gl.isEnabled(gl.SCISSOR_TEST) ? scissorBox() : [vpX, vpY, fw, fh];
    x0 = Math.max(x0, c[0]); y0 = Math.max(y0, c[1]); x1 = Math.min(x1, c[0] + c[2]); y1 = Math.min(y1, c[1] + c[3]);
    return [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)];
  }
  // after the last opaque carried draw, before anything blended: alpha 1 in the samples carryMark's bit marks (program
  // Q, landOpaqueA, a full-frame triangle in the viewport and scissor of opaqueRect(M, aspect, H), none when that rect is
  // empty), where alpha to coverage wrote the fragment's cover as the alpha; the canvas is premultiplied, and a sample
  // the surface covers is opaque. The pane's viewport and the scissor in place are restored. Answers the rect drawn,
  // null for the whole frame
  function carryOpaqueA(Q, M, aspect, H) {
    let r = opaqueRect(M, aspect, H);
    // TEST-HOOK (dropped from the published page by build.py)
    // (api._lw.opaqueFull: the pass over the whole frame, unscissored, steps_land_clip_edge's reference for the rect)
    if (api._lw && api._lw.opaqueFull) r = null;
    // TEST-HOOK
    if (r && (r[2] === 0 || r[3] === 0)) return r;
    const cut = r && { on: gl.isEnabled(gl.SCISSOR_TEST), box: scissorBox().slice() };
    if (r) { gl.viewport(r[0], r[1], r[2], r[3]); gl.enable(gl.SCISSOR_TEST); setScissor(r[0], r[1], r[2], r[3]); }
    use(Q);
    gl.enable(gl.STENCIL_TEST); gl.stencilMask(0); gl.stencilFunc(gl.EQUAL, carryMark, carryMark);
    gl.disable(gl.BLEND); gl.depthFunc(gl.ALWAYS); gl.depthMask(false); colorMask(false, false, false, maskA);
    gl.bindVertexArray(empty());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    colorMask(maskRGB, maskRGB, maskRGB, maskA); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.stencilMask(0xff); gl.disable(gl.STENCIL_TEST);
    if (cut) { gl.viewport(vpX, vpY, fw, fh); setScissor(...cut.box); if (!cut.on) gl.disable(gl.SCISSOR_TEST); }
    return r;
  }
  // one carried surface with program P: its box's cells (cells, drawn by the function), then its patches ps (pole and
  // branch point patches) and fs (far patches), each drawn by drawPatch, at the polygon offset (f, u) behind them. The
  // stencil marks the pixels the box's cells and the pole patches drew (bit 0), so a branch point's patch (polar.hole,
  // svLandPatches) draws only where they left a hole, marking its own (bit 1), and a far patch only where none of them
  // drew: its coarse cells carry copies of what they cover too, for a periodic map; the outer ring leaves out its gap
  // column's cells, which span the strip of its copies (uGap), where they would stand out past the surface they copy.
  // marked(P, f): the relief's pass's draw that marks the stencil also for the fragments a pass of the layers drops;
  // far: the far patches' draw in place of drawFarRings' without its alone pass (the principal surface's, drawFarRings
  // with it). In a pass of the relief's layers (layered) a branch point's patch draws by depth alone, behind the box's
  // cells by the offset (f, u): the stencil's hole is the screen's, not the surface's, and where the box's cells lie in
  // front of the patch's points (its throat behind the funnel's front wall) it would leave those points out of every
  // layer, which the layers show through (#3045)
  function stencilPatches(marked, P, drawPatch, cells, ps, fs, f, u, far = null, layered = false) {
    // (the clear keeps bit 7, carryMark's; every draw here writes it with its own bits)
    gl.enable(gl.STENCIL_TEST); gl.stencilMask(0x7f); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT);
    gl.stencilMask(0x7f | carryMark); gl.stencilFunc(gl.ALWAYS, 1 | carryMark, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    marked(P, cells);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(f, u);
    for (const p of ps) if (!p.polar.hole) marked(P, () => drawPatch(p));
    // (bit 0 clear passes, or every fragment when layered; REPLACE writes the reference's bit 1 alone, through the mask)
    gl.stencilMask(0x02 | carryMark); gl.stencilFunc(layered ? gl.ALWAYS : gl.EQUAL, 2 | carryMark, 0x01); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    for (const p of ps) if (p.polar.hole) marked(P, () => drawPatch(p));
    if (far) far();
    else drawFarRings(P, null, fs, drawPatch, { noAlone: true });
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.STENCIL_TEST);
  }
  // a copy's surface in pass ('opaque', 'depth' or 'colour'), its heights h (copyHeights) and box's cells (cells, drawn
  // by the function): its cells, then its patches at the polygon offset (f, u) behind them, in the stencil's order
  // (patched: stencilPatches) at full alpha and for the depth; under the colour pass's own stencil, which lets each pixel
  // blend once, in the same order, so a patch blends only where the copy's cells did not
  function copySurface(pass, patched, drawPatch, cells, h, f, u) {
    if (pass !== 'colour') { if (h.pp.length || h.far.length) patched(cells, h.pp, h.far, f, u); else markCells(cells); return; }
    cells();
    gl.polygonOffset(f, u);
    for (const p of h.pp) if (!p.polar.hole) drawPatch(p);
    for (const p of h.pp) if (p.polar.hole) drawPatch(p);
    for (const p of h.far) drawPatch(p);
  }
  // a patch's columns (polar.cols [first, last], a seam's far patch about the cut's ray: seamCols) for program P's
  // uColOn, uCol0 and uCol1 (keptTri, carryKeep); none: every column
  function colUniforms(P, polar) {
    const cl = polar && polar.cols;
    u1i(P, 'uColOn', cl ? 1 : 0);
    if (cl) { u1i(P, 'uCol0', cl[0]); u1i(P, 'uCol1', cl[1]); }
  }
