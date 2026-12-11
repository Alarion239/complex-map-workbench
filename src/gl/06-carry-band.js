  // ---- the carried relief's band at the cut (drawLandscape's relief) ----
  // A carried surface tears across its multivalued step's cut, a ray from 0 on an axis of plane s (svSeamCut, the copies'
  // cut), and the jump rule leaves out the cells that cross it: on the box's grid a slit a box cell wide whose banks
  // follow the cells, a staircase where the surface is steep. Every surface the glide draws (the principal and each
  // sheet's copy; the seams draw their own band, seamBand) draws the cells about the cut on tiles of BAND_N points a side
  // instead, each tile a box cell along the ray between its points and a share of the band's width across it, with the
  // surface's own cut and the jump rule, so the slit and its banks follow cells that small across the cut. The band's
  // rectangle (cutRect) lies on the box's grid lines, BAND_CELLS cells either side of the ray and past its end at 0,
  // so every box cell the cut crosses lies inside it, at least a cell from its sides within the box. The box leaves out
  // its cells inside the rectangle shrunk by a cell on those sides (uCutR, keptTri), so it still draws the ring of cells
  // between the two, under the band: the band is drawn BAND_OFF nearer (polygon offset, toward the pass's kept side),
  // so it is what shows there, whatever the box's chords' heights, and the box beneath closes any gap at the band's edge
  // The seams (svGlideSeams), which fill that slit, then reach BAND_SEAM of the band's cells across either side of the
  // ray and past its end (cutRect's seam, seamBand): a seam lies in a sheet's place past the slit, drawn opaque under that
  // sheet's fading copy, where a wider band would show as steps along the cut
  const BAND_N = 17, BAND_CELLS = 3, BAND_OFF = [1, 4], BAND_SEAM = 2;
  // (the first of the band's tiles' slots in a grid set's patch textures: landPP's, landCopies' pp, after the far rings')
  const BAND_SLOT = CARRY_POLES + 2;
  // the band about the ray from 0 at angle deg (0, 90, 180 or 270 degrees) over the box sb on its grid of N points a side,
  // its tiles at n points a side: {r: the rectangle's grid lines [i0, j0, i1, j1], skip: the cells the box leaves out,
  // [i0, j0, i1, j1] (i0 <= i < i1, j0 <= j < j1), tiles: their boxes in plane s, seam: the seams' half width in box
  // cells, BAND_SEAM of the tiles' cells across}; null when the ray misses sb
  function cutRect(sb, deg, N, n = BAND_N) {
    const M = N - 1, dx = (sb.x1 - sb.x0) / M, dy = (sb.y1 - sb.y0) / M, ix = -sb.x0 / dx, jy = -sb.y0 / dy, d = BAND_CELLS;
    const ax = Math.round(jy), ay = Math.round(ix);
    const r = ({ 0: [Math.floor(ix) - d, ax - d, M, ax + d], 180: [0, ax - d, Math.ceil(ix) + d, ax + d], 90: [ay - d, Math.floor(jy) - d, ay + d, M], 270: [ay - d, 0, ay + d, Math.ceil(jy) + d] }[deg] || []).map((v) => Math.max(0, Math.min(M, v)));
    if (r.length < 4 || r[2] <= r[0] || r[3] <= r[1]) return null;
    const skip = [r[0] > 0 ? r[0] + 1 : 0, r[1] > 0 ? r[1] + 1 : 0, r[2] < M ? r[2] - 1 : M, r[3] < M ? r[3] - 1 : M];
    // (along the ray, tiles of n - 1 cells, each overlapping the one before by a cell: their shared columns, each tile's
    // own, are not the same to the last bit, and a pixel between the two would show what is behind; the last one moved
    // back to end at the rectangle's end; one shorter tile when the rectangle is shorter)
    const k = deg % 180 === 0 ? 0 : 1, a0 = r[k], a1 = r[k + 2], len = n - 1, tiles = [];
    for (let s = a0; s === a0 || s + 1 < a1; s += len - 1) {
      const t0 = Math.max(a0, Math.min(s, a1 - len)), t1 = Math.min(a1, t0 + len), q = k === 0 ? [t0, r[1], t1, r[3]] : [r[0], t0, r[2], t1];
      tiles.push({ x0: sb.x0 + q[0] * dx, y0: sb.y0 + q[1] * dy, x1: sb.x0 + q[2] * dx, y1: sb.y0 + q[3] * dy });
    }
    return { r, skip, tiles, n, seam: BAND_SEAM * (k === 0 ? r[3] - r[1] : r[2] - r[0]) / (n - 1) };
  }
  // the band of frame st (its carry's copies' cut: the angle every copy carries, the seams or none): cutRect over its box
  // sb, or null (no copies with a cut, or
  // dbg.noBand: a test's, the box's own cells at the cut and the seams at SEAM_CELLS). dbg.bandOff: a test's, the box's
  // own cells at the cut with the seams at the band's width (off: no tiles); dbg.bandFull: a test's, the box leaving out
  // the whole rectangle (no ring under the band); dbg.bandN: a test's points a side. info.band: the frame's band for the
  // tests (render3D.carried.band)
  function carryCut(st, sb, N, dbg, info) {
    const cp = (st.carry.copies || []).find((c) => c.cut != null), cut = cp && !dbg.noBand ? cutRect(sb, cp.cut, N, dbg.bandN || BAND_N) : null;
    if (cut && dbg.bandOff) cut.off = true;
    if (cut && dbg.bandFull) cut.skip = cut.r.slice();
    info.band = cut ? { r: cut.r, skip: cut.skip, tiles: cut.off ? 0 : cut.tiles.length, n: cut.n, seam: cut.seam } : null;
    return cut;
  }
  // a surface's band tiles' heights (carryHeights over each tile, with the frame's jump rule) into the grid set's slots
  function bandHeights(st, cut, slots, mode, H, mu, aspect) {
    return cut && !cut.off ? cut.tiles.map((t, k) => carryHeights(Object.assign({}, st, { carry: Object.assign({}, st.carry, { src: t }) }), cut.n, mode, H, mu, aspect, null, slots[BAND_SLOT + k] || (slots[BAND_SLOT + k] = {}), carryJump)) : [];
  }
  // a surface's box cells with program P, set up for its box sb: box, their draw, which binds the box's textures and
  // sets its points a side, after the band's tiles (cut, their heights hs) when there is one, the box then leaving out the
  // cells under them (uCutR: none without a band). base: the polygon offset the box is drawn at (null: none); po: the
  // pass's side (drawLandscape's relief: 1, or -1 in the farthest surface's pass). Each tile is drawn over its own box
  // (uSrc), unrefined, and the box's is set back after them, which the patches drawn after it read
  function bandCells(P, sb, cut, hs, box, base, po) {
    if (cut && hs.length) {
      u4f(P, 'uCutR', 0, 0, 0, 0);
      u1i(P, 'uRefOn', 0);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset((base ? base[0] : 0) - po * BAND_OFF[0], (base ? base[1] : 0) - po * BAND_OFF[1]);
      hs.forEach((h, k) => {
        const t = cut.tiles[k];
        u4f(P, 'uSrc', t.x0, t.y0, t.x1 - t.x0, t.y1 - t.y0);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, h.tex1);
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, h.tex2);
        u1i(P, 'uN', cut.n);
        gl.drawArrays(gl.TRIANGLES, 0, 6 * (cut.n - 1) * (cut.n - 1));
      });
      if (base) gl.polygonOffset(base[0], base[1]);
      else gl.disable(gl.POLYGON_OFFSET_FILL);
      u4f(P, 'uSrc', sb.x0, sb.y0, sb.x1 - sb.x0, sb.y1 - sb.y0);
    }
    u4f(P, 'uCutR', ...(cut && hs.length ? cut.skip : [0, 0, 0, 0]));
    box();
  }
  // a grid's cells with the carried kit K (drawLandscape's kitOf), its refined cells too (carryRefDraw: o, the principal
  // surface's box grid)
  function refinedCells(P, o, K) {
    K.refOn(o, o.N);
    gridCells(P, o);
    K.drawRefined(o);
  }
