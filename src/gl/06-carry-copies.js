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
  // without one, and at their own points for the principal sheet's seam with none, whose pair, the principal surface,
  // draws them so (carryKeep's uSeamPair)}. A seam's band, drawn where the surfaces leave the slit along the cut, reaches
  // past the branch point, where its own turned cut runs: its triangles across that cut close the slit's tip, so the
  // jump rule leaves it whole. part: carryHeights' passes (1: the heights alone, for the cull, 06-carry-cull.js); each
  // grid's nrm() runs its normals pass after them. tiles: a paired seam's tiles (seamTiles), its heights pass's
  function copyHeights(st, sc, cp, i, n, band, pp, farPatches, mode, H, mu, aspect, { part = 3, tiles = null } = {}) {
    const tex = landCopies[i] || (landCopies[i] = { box: {}, pp: [] });
    const grid = (s, m, polar, o, jump, t = null) => Object.assign(carryHeights(s, m, mode, H, mu, aspect, polar, o, jump, { part, tiles: t }), { nrm: () => carryHeights(s, m, mode, H, mu, aspect, polar, o, jump, { part: 2 }) });
    const patchN = (p, k, m, t = null) => ({ polar: p.polar, N: m, o: grid(st, m, p.polar, tex.pp[k] || (tex.pp[k] = {}), carryJump, t) });
    const patch = (p, k) => patchN(p, k, Math.round(p.N * COPY_PATCH));
    const seamFar = (p, k) => {
      const t = tiles && tiles.far[k], q = cp.pair === 0 && cp.band == null ? patchN(p, CARRY_POLES + k, p.N, t) : t ? patchN(p, CARRY_POLES + k, Math.round(p.N * COPY_PATCH), t) : patch(p, CARRY_POLES + k), cols = cp.band == null ? [0, q.N - 2] : seamCols(p.polar, q.N, cp.band);
      return cols ? Object.assign(q, { polar: Object.assign(p.polar.slice(), p.polar, { cols }) }) : null;
    };
    return {
      o: grid(sc, n, null, tex.box, band ? CARRY_NO_JUMP : carryJump, tiles && tiles.box),
      pp: cp.seam ? [] : pp.map(patch),
      far: cp.seam ? farPatches.map(seamFar).filter(Boolean) : farPatches.map((p, k) => patch(p, CARRY_POLES + k)),
      tiles,
    };
  }
  const TILE_PARK = 26;   // (the unit active while the seams' tile passes render: one no program samples, SAMPLER_UNITS)
  // a paired seam's tiles (#3264, carryTiles): where its pair pr ({o, far}, pairOf) tears at a cut, and their
  // neighbourhoods, one texel a tile of SEAM_TILE x SEAM_TILE cells, its box's grid's and each far patch's (whose columns
  // close round), in landCopies[i]'s tile textures; {box, far: [{tex, wrap, fault, n, list}]}: n the tiles a side, list
  // the live tiles' list (seamTileLists), its texture kept with the tiles', fault a test's (carryTiles' uTilesFault, 0
  // none). Null until both passes link, or where floats cannot be drawn into: the seam then draws its whole grids. Each
  // pass renders with TILE_PARK active, so its target is bound on no unit it samples
  function seamTiles(pr, i, fault) {
    const PT = program('landSeamTiles'), PN = program('landSeamNear');
    if (!PT || !PN || !rtOK) return null;
    const tex = landCopies[i] || (landCopies[i] = { box: {}, pp: [] }), store = tex.tiles || (tex.tiles = { box: [floatTex(), floatTex()], far: [] });
    const one = (o, wrap, ts) => {
      const [marks, t] = ts;
      const n = Math.ceil((o.N - 1) / SEAM_TILE);
      use(PT);
      u1i(PT, 'uN', o.N); u1i(PT, 'uTilesWrap', wrap ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uPT2); gl.bindTexture(gl.TEXTURE_2D, o.tex2);
      gl.activeTexture(gl.TEXTURE0 + TILE_PARK);
      runFrag(marks, n, n);
      use(PN);
      u1i(PN, 'uTilesWrap', wrap ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uPT2); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uSeamTiles); gl.bindTexture(gl.TEXTURE_2D, marks);
      gl.activeTexture(gl.TEXTURE0 + TILE_PARK);
      runFrag(t, n, n);
      gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uSeamTiles); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0 + TILE_PARK);
      return { tex: t, wrap, fault, n, list: ts.list || (ts.list = { tex: gl.createTexture(), n: 0 }) };
    };
    return { box: one(pr.o, false, store.box), far: pr.far.map((q, k) => one(q.o, true, store.far[k] || (store.far[k] = [floatTex(), floatTex()]))) };
  }
  // the live tiles of a frame's seams (#3346): every grid of every seam's tiles (seamTiles' {box, far}, in tiles, each
  // {tex, wrap, fault, n, list}) packed into one float texture, a grid a band of rows, by blits, and read back once, the frame's
  // one read; each grid's marked tiles (r) then listed on an RG32I texture, one row of a texel a tile (its list: {tex, n})
  // for the seam's instanced draw (carryTiles' uTileInst). A grid with no marked tile lists none (n 0): the seam draws
  // nothing there
  const tilePack = { tex: null, fb: null, rb: null, w: 0, h: 0 };
  function seamTileLists(tiles) {
    const grids = [];
    for (const t of tiles) if (t) { grids.push(t.box); for (const f of t.far) grids.push(f); }
    if (!grids.length) return;
    const sz = (g) => g.n || 0;
    const W = Math.max(...grids.map(sz)), H = grids.reduce((a, g) => a + sz(g), 0);
    if (!W || !H) return;
    if (!tilePack.tex || tilePack.w !== W || tilePack.h !== H) {
      if (!tilePack.tex) { tilePack.tex = floatTex(); tilePack.fb = gl.createFramebuffer(); tilePack.rb = gl.createFramebuffer(); }
      gl.activeTexture(gl.TEXTURE0 + TILE_PARK);
      gl.bindTexture(gl.TEXTURE_2D, tilePack.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null);
      Object.assign(tilePack, { w: W, h: H });
    }
    const drawFb = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), readFb = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tilePack.fb);
    gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tilePack.tex, 0);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, tilePack.rb);
    let y = 0;
    for (const g of grids) {
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g.tex, 0);
      gl.blitFramebuffer(0, 0, g.n, g.n, 0, y, g.n, y + g.n, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      y += g.n;
    }
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, tilePack.fb);
    const px = new Float32Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, px);
    gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, drawFb); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, readFb);
    y = 0;
    for (const g of grids) {
      const marked = [];
      for (let ty = 0; ty < g.n; ty++) for (let tx = 0; tx < g.n; tx++) if (px[4 * ((y + ty) * W + tx)] > 0.5) marked.push(tx, ty);
      y += g.n;
      const list = g.list;
      list.n = marked.length / 2;
      if (list.n) {
        gl.activeTexture(gl.TEXTURE0 + TILE_PARK);
        gl.bindTexture(gl.TEXTURE_2D, list.tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32I, list.n, 1, 0, gl.RG_INTEGER, gl.INT, new Int32Array(marked));
      }
    }
  }
  // a program's tile uniforms (carryTiles) for the tiles t ({tex, wrap, fault}, seamTiles) on SAMPLER_UNITS.uSeamTiles, or none (null);
  // the active unit stays as it was, as a pass that follows binds its target there
  function tileUniforms(P, t) {
    u1i(P, 'uTilesOn', t ? 1 : 0);
    const was = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uSeamTiles); gl.bindTexture(gl.TEXTURE_2D, t ? t.tex : null);
    gl.activeTexture(was);
    if (t) { u1i(P, 'uTilesWrap', t.wrap ? 1 : 0); u1i(P, 'uTilesFault', t.fault); }
  }
  // a frame's paired seams (#3234), each against its pair's own draw: [{seam, pair, n, agree}], agree when the seam read
  // its pair's tears from the textures the pair drew with (its box's grid and its far patches') and its own grids are
  // the pair's sizes, as pairTears reads the pair's texels at the seam's own cells. used[i]: seam copy i's {pair, use,
  // own}; drawnAs[k]: sheet copy k's textures, drawnAs.principal the principal surface's
  function seamPairs(used, drawnAs, nSeam) {
    const sizes = (a, b) => a.n === b.n && a.farN.length === b.farN.length && a.farN.every((n, k) => n === b.farN[k]);
    const same = (a, b) => !!b && sizes(a, b) && a.tex === b.tex && a.far.length === b.far.length && a.far.every((t, k) => t === b.far[k]);
    return used.map((u, i) => u && { seam: i, pair: u.pair, n: u.use.n, agree: same(u.use, u.pair === 0 ? drawnAs.principal : drawnAs[nSeam + u.pair - 1]) && sizes(u.own, u.use) }).filter(Boolean);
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
    gl.enable(gl.STENCIL_TEST); gl.stencilMask(0xff); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT);
    gl.stencilFunc(gl.ALWAYS, 1, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    marked(P, cells);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(f, u);
    for (const p of ps) if (!p.polar.hole) marked(P, () => drawPatch(p));
    // (bit 0 clear passes, or every fragment when layered; REPLACE writes the reference's bit 1 alone, through the mask)
    gl.stencilMask(0x02); gl.stencilFunc(layered ? gl.ALWAYS : gl.EQUAL, 2, 0x01); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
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
    if (pass !== 'colour') { if (h.pp.length || h.far.length) patched(cells, h.pp, h.far, f, u); else cells(); return; }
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
